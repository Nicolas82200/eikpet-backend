import {
  REMINDER_OFFSETS,
  buildHealthReminderNotification,
} from './reminder-messages';

function body(
  type: Parameters<typeof buildHealthReminderNotification>[0]['type'],
  daysUntil: number,
  customTypeLabel: string | null = null,
): string {
  return buildHealthReminderNotification(
    { type, customTypeLabel, animalName: 'Rex' },
    daysUntil,
  ).body;
}

describe('reminder-messages', () => {
  it('couvre J-7, J-3, J-1 et le jour J', () => {
    expect([...REMINDER_OFFSETS]).toEqual([7, 3, 1, 0]);
  });

  describe('buildHealthReminderNotification', () => {
    it('formule le compte a rebours selon la proximite', () => {
      expect(body('vermifuge', 7)).toBe(
        'Le vermifuge de Rex est prevu dans 7 jours.',
      );
      expect(body('vermifuge', 1)).toBe("Le vermifuge de Rex, c'est demain.");
      expect(body('vermifuge', 0)).toBe(
        "Le vermifuge de Rex, c'est aujourd'hui.",
      );
      expect(body('vermifuge', -2)).toBe(
        'Le vermifuge de Rex est en retard de 2 jours.',
      );
    });

    it('accorde le singulier a un jour de retard', () => {
      expect(body('vaccin', -1)).toBe(
        'Le vaccin de Rex est en retard de 1 jour.',
      );
    });

    it('utilise un sujet different par type', () => {
      expect(body('antiparasitaire', 3)).toBe(
        "L'anti-puces / tiques de Rex est prevu dans 3 jours.",
      );
      expect(body('marechal', 3)).toBe(
        'Le passage du marechal-ferrant de Rex est prevu dans 3 jours.',
      );
    });

    it('insere la precision saisie par l utilisateur', () => {
      expect(body('vaccin', 3, 'Rage')).toBe(
        'Le vaccin (Rage) de Rex est prevu dans 3 jours.',
      );
    });

    it('titre la notification avec le type et l animal', () => {
      expect(
        buildHealthReminderNotification(
          { type: 'antiparasitaire', customTypeLabel: null, animalName: 'Rex' },
          3,
        ).title,
      ).toBe('Anti-puces / tiques — Rex');
    });
  });
});
