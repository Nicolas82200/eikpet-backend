import type { HealthEntryType } from '../health/repositories/health-entries.repository';

/**
 * Echeanciers de rappel communs a tous les types d'echeance (J-7, J-3, J-1, jour J).
 * Source unique : ne pas redefinir ces decalages ailleurs (cf. CLAUDE.md). Le pendant
 * mobile, pour les rappels locaux, vit dans mobile/src/notifications/reminderMessages.ts.
 */
export const REMINDER_OFFSETS: readonly number[] = [7, 3, 1, 0];

/** Groupe nominal designant l'echeance, accorde pour s'inserer dans les phrases ci-dessous. */
const SUBJECTS: Record<HealthEntryType, string> = {
  vaccin: 'Le vaccin',
  vermifuge: 'Le vermifuge',
  antiparasitaire: "L'anti-puces / tiques",
  rdv_veto: 'Le rendez-vous veterinaire',
  osteo: "La seance d'osteopathie",
  dentiste_equin: 'Le passage du dentiste equin',
  marechal: 'Le passage du marechal-ferrant',
  autre: "L'echeance",
};

const TITLES: Record<HealthEntryType, string> = {
  vaccin: 'Vaccin a faire',
  vermifuge: 'Vermifuge a donner',
  antiparasitaire: 'Anti-puces / tiques',
  rdv_veto: 'Rendez-vous veterinaire',
  osteo: 'Osteopathie',
  dentiste_equin: 'Dentiste equin',
  marechal: 'Marechal-ferrant',
  autre: 'Rappel sante',
};

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

export interface ReminderNotification {
  title: string;
  body: string;
}

/**
 * Message de rappel d'une echeance du carnet de sante. `daysUntil` negatif = echeance
 * depassee (le cron n'a pas tourne, ou l'utilisateur n'a rien marque comme fait).
 */
export function buildHealthReminderNotification(
  entry: {
    type: HealthEntryType;
    customTypeLabel: string | null;
    animalName: string;
  },
  daysUntil: number,
): ReminderNotification {
  const { type, customTypeLabel, animalName } = entry;
  const subject = customTypeLabel?.trim()
    ? `${SUBJECTS[type]} (${customTypeLabel.trim()})`
    : SUBJECTS[type];
  const title = `${TITLES[type]} — ${animalName}`;

  if (daysUntil < 0) {
    return {
      title,
      body: `${subject} de ${animalName} est en retard de ${plural(-daysUntil, 'jour')}.`,
    };
  }
  if (daysUntil === 0) {
    return { title, body: `${subject} de ${animalName}, c'est aujourd'hui.` };
  }
  if (daysUntil === 1) {
    return { title, body: `${subject} de ${animalName}, c'est demain.` };
  }
  return {
    title,
    body: `${subject} de ${animalName} est prevu dans ${plural(daysUntil, 'jour')}.`,
  };
}
