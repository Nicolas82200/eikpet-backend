-- Rappels recurrents reels du carnet de sante (3.4) : jusqu'ici recurrenceMonths etait transitoire
-- (il calculait une seule prochaine echeance puis etait oublie). On le stocke pour que le rappel
-- se reprogramme indefiniment, et on autorise un intervalle en jours (anti-puce ~30j) ou en mois.
ALTER TABLE health_entries
  ADD COLUMN recurrence_interval SMALLINT UNSIGNED NULL AFTER next_reminder_date,
  ADD COLUMN recurrence_unit ENUM('jour', 'mois') NULL AFTER recurrence_interval;

-- Antiparasitaire externe (puces/tiques) : absent de l'enum d'origine, demande explicitement.
ALTER TABLE health_entries
  MODIFY COLUMN type ENUM(
    'vaccin', 'vermifuge', 'antiparasitaire', 'rdv_veto',
    'osteo', 'dentiste_equin', 'marechal', 'autre'
  ) NOT NULL;

-- L'anti-doublon de notification etait unique par (entree, offset) : il bloquait le 2e cycle
-- d'une entree recurrente. On le rend unique par cycle en ajoutant la date d'echeance visee.
ALTER TABLE reminder_notifications
  ADD COLUMN reminder_date DATE NOT NULL DEFAULT '1970-01-01' AFTER offset_days;

ALTER TABLE reminder_notifications
  DROP INDEX uq_reminder_notification,
  ADD UNIQUE KEY uq_reminder_notification (health_entry_id, offset_days, reminder_date);
