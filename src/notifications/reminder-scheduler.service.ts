import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { HealthEntriesRepository } from '../health/repositories/health-entries.repository';
import { RemindersService } from '../health/reminders.service';
import { ReminderNotificationsRepository } from './reminder-notifications.repository';
import { PushTokensRepository } from './push-tokens.repository';
import { FcmService } from './fcm.service';
import {
  REMINDER_OFFSETS,
  buildHealthReminderNotification,
} from './reminder-messages';

const MS_PER_DAY = 86_400_000;

@Injectable()
export class ReminderSchedulerService {
  private readonly logger = new Logger(ReminderSchedulerService.name);

  constructor(
    private readonly healthEntriesRepository: HealthEntriesRepository,
    private readonly reminderNotificationsRepository: ReminderNotificationsRepository,
    private readonly pushTokensRepository: PushTokensRepository,
    private readonly fcmService: FcmService,
    private readonly remindersService: RemindersService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async sendDueReminders(): Promise<void> {
    const entries =
      await this.healthEntriesRepository.findAllWithUpcomingReminders();
    const today = startOfDay(new Date());

    for (const entry of entries) {
      const reminderDate = startOfDay(new Date(entry.nextReminderDate!));
      const daysUntil = Math.round(
        (reminderDate.getTime() - today.getTime()) / MS_PER_DAY,
      );
      // Une echeance ratee (cron arrete, serveur redemarre) est notifiee au prochain
      // passage plutot que silencieusement sautee.
      const isOverdue = daysUntil < 0;
      if (!isOverdue && !REMINDER_OFFSETS.includes(daysUntil)) {
        continue;
      }

      const offsetKey = isOverdue ? 0 : daysUntil;
      const isoReminderDate = entry.nextReminderDate!.slice(0, 10);
      const alreadySent =
        await this.reminderNotificationsRepository.hasBeenSent(
          entry.id,
          offsetKey,
          isoReminderDate,
        );
      if (alreadySent) {
        continue;
      }

      const tokens = await this.pushTokensRepository.listForHousehold(
        entry.householdId,
      );
      const { title, body } = buildHealthReminderNotification(entry, daysUntil);
      await this.fcmService.sendToTokens(tokens, title, body);
      await this.reminderNotificationsRepository.markSent(
        entry.id,
        offsetKey,
        isoReminderDate,
      );
      this.logger.log(
        `Rappel envoye pour l'entree ${entry.id} (${isOverdue ? 'en retard' : `J-${daysUntil}`})`,
      );

      if (daysUntil <= 0) {
        await this.rescheduleRecurringEntry(entry, reminderDate, today);
      }
    }
  }

  /**
   * Coeur du rappel recurrent : une fois l'echeance passee, on repousse next_reminder_date
   * d'un intervalle pour que la notification revienne au cycle suivant (vermifuge tous les
   * 3 mois, antiparasitaire tous les 30 jours...). Sans recurrence, l'entree ne sonne qu'une fois.
   */
  private async rescheduleRecurringEntry(
    entry: {
      id: number;
      recurrenceInterval: number | null;
      recurrenceUnit: 'jour' | 'mois' | null;
    },
    reminderDate: Date,
    today: Date,
  ): Promise<void> {
    if (!entry.recurrenceInterval) {
      return;
    }
    const next = this.remindersService.advanceReminderDate(
      reminderDate,
      entry.recurrenceInterval,
      entry.recurrenceUnit ?? 'mois',
      today,
    );
    if (!next) {
      return;
    }
    await this.healthEntriesRepository.update(entry.id, {
      nextReminderDate: next.toISOString().slice(0, 10),
    });
  }
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
