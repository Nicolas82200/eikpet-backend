import { Inject, Injectable } from '@nestjs/common';
import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { DATABASE_POOL } from '../../database/database.constants';

export type HealthEntryType =
  | 'vaccin'
  | 'vermifuge'
  | 'antiparasitaire'
  | 'rdv_veto'
  | 'osteo'
  | 'dentiste_equin'
  | 'marechal'
  | 'autre';

export type HealthEntryStatus = 'prevu' | 'fait';

export type RecurrenceUnit = 'jour' | 'mois';

export interface HealthEntry {
  id: number;
  animalId: number;
  type: HealthEntryType;
  customTypeLabel: string | null;
  scheduledDate: string;
  scheduledTime: string | null;
  status: HealthEntryStatus;
  report: string | null;
  price: number | null;
  nextReminderDate: string | null;
  /** null = echeance ponctuelle. Sinon le rappel se reprogramme tous les N jours/mois. */
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
}

export interface HealthEntryInput {
  type: HealthEntryType;
  customTypeLabel?: string | null;
  scheduledDate: string;
  scheduledTime?: string | null;
  status?: HealthEntryStatus;
  report?: string | null;
  price?: number | null;
  nextReminderDate?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
}

const SELECT_FIELDS = `
  id, animal_id AS animalId, type, custom_type_label AS customTypeLabel,
  scheduled_date AS scheduledDate, scheduled_time AS scheduledTime, status, report, price,
  next_reminder_date AS nextReminderDate,
  recurrence_interval AS recurrenceInterval, recurrence_unit AS recurrenceUnit
`;

@Injectable()
export class HealthEntriesRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /**
   * sinceDate limite le carnet aux entrees planifiees a partir de cette date (plan gratuit :
   * 12 derniers mois, cf. PlanLimitsService.getHealthHistoryFloorDate). null = pas de filtre.
   */
  async findByAnimal(
    animalId: number,
    sinceDate?: string | null,
  ): Promise<HealthEntry[]> {
    if (sinceDate) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT ${SELECT_FIELDS} FROM health_entries
         WHERE animal_id = ? AND scheduled_date >= ?
         ORDER BY scheduled_date DESC`,
        [animalId, sinceDate],
      );
      return rows as HealthEntry[];
    }
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ${SELECT_FIELDS} FROM health_entries WHERE animal_id = ? ORDER BY scheduled_date DESC`,
      [animalId],
    );
    return rows as HealthEntry[];
  }

  async findById(id: number): Promise<HealthEntry | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ${SELECT_FIELDS} FROM health_entries WHERE id = ?`,
      [id],
    );
    return (rows[0] as HealthEntry) ?? null;
  }

  async create(
    animalId: number,
    input: HealthEntryInput,
  ): Promise<HealthEntry> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO health_entries
        (animal_id, type, custom_type_label, scheduled_date, scheduled_time, status, report, price,
         next_reminder_date, recurrence_interval, recurrence_unit)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        animalId,
        input.type,
        input.customTypeLabel ?? null,
        input.scheduledDate,
        input.scheduledTime ?? null,
        input.status ?? 'prevu',
        input.report ?? null,
        input.price ?? null,
        input.nextReminderDate ?? null,
        input.recurrenceInterval ?? null,
        input.recurrenceUnit ?? null,
      ],
    );
    return (await this.findById(result.insertId))!;
  }

  async update(
    id: number,
    input: Partial<HealthEntryInput>,
  ): Promise<HealthEntry | null> {
    const columnMap: Record<string, string> = {
      type: 'type',
      customTypeLabel: 'custom_type_label',
      scheduledDate: 'scheduled_date',
      scheduledTime: 'scheduled_time',
      status: 'status',
      report: 'report',
      price: 'price',
      nextReminderDate: 'next_reminder_date',
      recurrenceInterval: 'recurrence_interval',
      recurrenceUnit: 'recurrence_unit',
    };
    const fields: string[] = [];
    const values: unknown[] = [];
    for (const [key, column] of Object.entries(columnMap)) {
      if (key in input) {
        fields.push(`${column} = ?`);
        values.push((input as Record<string, unknown>)[key]);
      }
    }
    if (fields.length === 0) {
      return this.findById(id);
    }
    values.push(id);
    await this.pool.query(
      `UPDATE health_entries SET ${fields.join(', ')} WHERE id = ?`,
      values,
    );
    return this.findById(id);
  }

  async delete(id: number): Promise<void> {
    await this.pool.query('DELETE FROM health_entries WHERE id = ?', [id]);
  }

  /** Utilise par le scheduler de notifications : toutes les entrees avec un rappel a venir, tous foyers confondus. */
  async findAllWithUpcomingReminders(): Promise<
    (HealthEntry & { householdId: number; animalName: string })[]
  > {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT
         he.id, he.animal_id AS animalId, he.type, he.custom_type_label AS customTypeLabel,
         he.scheduled_date AS scheduledDate, he.scheduled_time AS scheduledTime, he.status, he.report, he.price,
         he.next_reminder_date AS nextReminderDate, he.recurrence_interval AS recurrenceInterval,
         he.recurrence_unit AS recurrenceUnit, a.household_id AS householdId, a.name AS animalName
       FROM health_entries he
       JOIN animals a ON a.id = he.animal_id
       WHERE he.next_reminder_date IS NOT NULL`,
    );
    return rows as (HealthEntry & {
      householdId: number;
      animalName: string;
    })[];
  }

  /** 3.7 Comptes-rendus : historique consolide des entrees ayant un compte-rendu texte renseigne. */
  async findWithReportByAnimal(animalId: number): Promise<HealthEntry[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ${SELECT_FIELDS} FROM health_entries
       WHERE animal_id = ? AND report IS NOT NULL AND report != ''
       ORDER BY scheduled_date DESC`,
      [animalId],
    );
    return rows as HealthEntry[];
  }

  /** 3.9 Budget : total des prix du carnet de sante pour un animal. */
  async sumPriceForAnimal(animalId: number): Promise<number> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT COALESCE(SUM(price), 0) AS total FROM health_entries WHERE animal_id = ?',
      [animalId],
    );
    return Number((rows[0] as { total: number }).total);
  }

  /** 3.9 Budget : total des prix du carnet de sante, tous animaux d'un foyer. */
  async sumPriceForHousehold(householdId: number): Promise<number> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(he.price), 0) AS total
       FROM health_entries he
       JOIN animals a ON a.id = he.animal_id
       WHERE a.household_id = ?`,
      [householdId],
    );
    return Number((rows[0] as { total: number }).total);
  }

  /** 3.9 Budget : repartition par type d'entree pour un animal (vaccin, rdv_veto...). */
  async sumPriceByTypeForAnimal(
    animalId: number,
  ): Promise<{ type: HealthEntryType; total: number }[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT type, COALESCE(SUM(price), 0) AS total
       FROM health_entries
       WHERE animal_id = ? AND price IS NOT NULL
       GROUP BY type`,
      [animalId],
    );
    return rows.map((r) => ({
      type: r.type as HealthEntryType,
      total: Number(r.total),
    }));
  }

  async findUpcomingForHousehold(
    householdId: number,
  ): Promise<(HealthEntry & { animalName: string })[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT
         he.id, he.animal_id AS animalId, he.type, he.custom_type_label AS customTypeLabel,
         he.scheduled_date AS scheduledDate, he.scheduled_time AS scheduledTime, he.status, he.report, he.price,
         he.next_reminder_date AS nextReminderDate, he.recurrence_interval AS recurrenceInterval,
         he.recurrence_unit AS recurrenceUnit, a.name AS animalName
       FROM health_entries he
       JOIN animals a ON a.id = he.animal_id
       WHERE a.household_id = ? AND (he.next_reminder_date IS NOT NULL OR he.status = 'prevu')
       ORDER BY COALESCE(he.next_reminder_date, he.scheduled_date) ASC`,
      [householdId],
    );
    return rows as (HealthEntry & { animalName: string })[];
  }
}
