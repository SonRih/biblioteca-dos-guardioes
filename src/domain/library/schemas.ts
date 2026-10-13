import { z } from 'zod';

import { HOLD_REASONS, TRACKING_MODES, USER_GAME_STATUSES, type PartialDate } from './types';

const CURRENT_YEAR = new Date().getFullYear();

/** Ano opcional (string de formulário). Vazio = sem data. */
const yearField = z
  .string()
  .trim()
  .refine((value) => value === '' || /^\d{4}$/.test(value), 'Use um ano com 4 dígitos.')
  .refine(
    (value) => value === '' || (Number(value) >= 1950 && Number(value) <= CURRENT_YEAR + 5),
    `Ano entre 1950 e ${String(CURRENT_YEAR + 5)}.`,
  );

const monthField = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === '' || (/^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= 12),
    'Mês de 1 a 12.',
  );

/** Ano + mês opcionais → data parcial normalizada (doc 04 §2.4). */
export function toPartialDate(year: string, month: string): PartialDate {
  const y = year.trim();
  const m = month.trim();
  if (!y) {
    return { date: null, precision: 'UNKNOWN' };
  }
  if (!m) {
    return { date: `${y}-01-01`, precision: 'YEAR' };
  }
  return { date: `${y}-${m.padStart(2, '0')}-01`, precision: 'MONTH' };
}

/** URL de imagem opcional: só https (CHECK do banco). */
const imageUrlField = z
  .string()
  .trim()
  .max(2048, 'Endereço longo demais.')
  .refine((value) => value === '' || /^https:\/\/[^\s]+$/i.test(value), 'Use um endereço https://');

export const manualGameFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Informe o título.')
      .max(300, 'O título pode ter no máximo 300 caracteres.'),
    releaseYear: yearField,
    releaseMonth: monthField,
    coverUrl: imageUrlField,
    bannerUrl: imageUrlField,
  })
  .refine((data) => data.releaseMonth === '' || data.releaseYear !== '', {
    message: 'Informe o ano junto com o mês.',
    path: ['releaseMonth'],
  });

export type ManualGameFormValues = z.input<typeof manualGameFormSchema>;

export const addToLibraryFormSchema = z
  .object({
    status: z.enum(USER_GAME_STATUSES),
    holdReason: z.enum(HOLD_REASONS).nullable(),
    trackingMode: z.enum(TRACKING_MODES),
    completionYear: yearField,
  })
  .refine((data) => (data.status === 'ON_HOLD') === (data.holdReason !== null), {
    message: 'Escolha o motivo da pausa.',
    path: ['holdReason'],
  });
