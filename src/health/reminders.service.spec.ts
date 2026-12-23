import { RemindersService } from './reminders.service';

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

describe('RemindersService', () => {
  const service = new RemindersService();

  describe('calculateNextReminderDate', () => {
    it('renvoie null sans recurrence', () => {
      expect(
        service.calculateNextReminderDate(new Date('2026-01-01')),
      ).toBeNull();
    });

    it('ajoute le nombre de mois demande', () => {
      const next = service.calculateNextReminderDate(new Date('2026-01-01'), 3);
      expect(next?.toISOString().slice(0, 10)).toBe('2026-04-01');
    });

    it('ajoute un intervalle en jours (antiparasitaire mensuel)', () => {
      const next = service.calculateNextReminderDate(
        new Date('2026-01-20'),
        30,
        'jour',
      );
      expect(next?.toISOString().slice(0, 10)).toBe('2026-02-19');
    });

    it('reste en UTC en franchissant une fin de mois courte', () => {
      const next = service.calculateNextReminderDate(
        new Date('2026-01-31'),
        1,
        'mois',
      );
      // Fevrier n'a pas de 31 : JS deborde sur le 3 mars, comportement attendu et stable.
      expect(next?.toISOString().slice(0, 10)).toBe('2026-03-03');
    });
  });

  describe('advanceReminderDate', () => {
    it('renvoie la prochaine echeance apres la date de reference', () => {
      const next = service.advanceReminderDate(
        new Date('2026-01-01'),
        3,
        'mois',
        new Date('2026-01-01'),
      );
      expect(next?.toISOString().slice(0, 10)).toBe('2026-04-01');
    });

    it('rattrape plusieurs cycles manques sans prendre de retard', () => {
      // Rappel du 1er janvier, tous les 3 mois, mais le cron n'a pas tourne depuis 10 mois.
      const next = service.advanceReminderDate(
        new Date('2026-01-01'),
        3,
        'mois',
        new Date('2026-10-15'),
      );
      expect(next?.toISOString().slice(0, 10)).toBe('2027-01-01');
    });

    it('rattrape aussi un intervalle en jours', () => {
      const next = service.advanceReminderDate(
        new Date('2026-01-01'),
        30,
        'jour',
        new Date('2026-03-05'),
      );
      // 01-01 +30j = 01-31, +30j = 03-02 (encore avant le 05), +30j = 04-01.
      expect(next?.toISOString().slice(0, 10)).toBe('2026-04-01');
    });

    it('renvoie null sans recurrence', () => {
      expect(
        service.advanceReminderDate(
          new Date('2026-01-01'),
          0,
          'mois',
          new Date(),
        ),
      ).toBeNull();
    });
  });

  describe('getSuggestedVaccinationSchedule', () => {
    const birthDate = '2026-01-01';
    const now = new Date('2026-03-01'); // ~8-9 semaines apres la naissance

    it('renvoie le protocole en 3 injections + 1er rappel pour un chiot', () => {
      const schedule = service.getSuggestedVaccinationSchedule(
        'Chien',
        birthDate,
        now,
      );
      expect(schedule).toHaveLength(4);
      expect(schedule![0].targetDate).toBe(addDaysIso(birthDate, 8 * 7));
      expect(schedule![1].targetDate).toBe(addDaysIso(birthDate, 12 * 7));
      expect(schedule![2].targetDate).toBe(addDaysIso(birthDate, 16 * 7));
      expect(schedule![3].label).toBe('Premier rappel annuel');
      expect(schedule![3].targetDate).toBe(
        addDaysIso(birthDate, (16 + 52) * 7),
      );
    });

    it('renvoie le protocole pour un chaton (espece insensible a la casse)', () => {
      const schedule = service.getSuggestedVaccinationSchedule(
        'chat',
        birthDate,
        now,
      );
      expect(schedule).toHaveLength(4);
      expect(schedule![0].label).toContain('chaton');
    });

    it('renvoie null pour une espece hors chien/chat', () => {
      expect(
        service.getSuggestedVaccinationSchedule('Cheval', birthDate, now),
      ).toBeNull();
    });

    it('renvoie null sans date de naissance', () => {
      expect(
        service.getSuggestedVaccinationSchedule('Chien', null, now),
      ).toBeNull();
    });

    it('renvoie null pour un chien deja adulte', () => {
      const adultNow = new Date('2027-01-01');
      expect(
        service.getSuggestedVaccinationSchedule('Chien', birthDate, adultNow),
      ).toBeNull();
    });
  });
});
