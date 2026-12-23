import {
  IsIn,
  IsInt,
  IsISO8601,
  Max,
  Min,
  IsMilitaryTime,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

const TYPES = [
  'vaccin',
  'vermifuge',
  'antiparasitaire',
  'rdv_veto',
  'osteo',
  'dentiste_equin',
  'marechal',
  'autre',
] as const;

export class CreateHealthEntryDto {
  @IsIn(TYPES)
  type!: (typeof TYPES)[number];

  @IsOptional()
  @IsString()
  customTypeLabel?: string;

  @IsISO8601()
  scheduledDate!: string;

  @IsOptional()
  @IsMilitaryTime()
  scheduledTime?: string;

  @IsOptional()
  @IsIn(['prevu', 'fait'])
  status?: 'prevu' | 'fait';

  @IsOptional()
  @IsString()
  report?: string;

  @IsOptional()
  @IsNumber()
  price?: number;

  /**
   * Rappel recurrent : repete l'echeance tous les N `recurrenceUnit` (ex: 3 + 'mois' pour un
   * vermifuge trimestriel, 30 + 'jour' pour un antiparasitaire). Omis = echeance ponctuelle.
   */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  recurrenceInterval?: number;

  @IsOptional()
  @IsIn(['jour', 'mois'])
  recurrenceUnit?: 'jour' | 'mois';

  @IsOptional()
  @IsISO8601()
  nextReminderDate?: string;
}
