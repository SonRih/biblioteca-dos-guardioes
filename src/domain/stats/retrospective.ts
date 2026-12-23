import { z } from 'zod';

import { yearRecapSchema } from './types';

/**
 * Retrospectiva do ano (Fase 15.1, ADR-087): o resumo do ano + destaques e o presente da edição.
 * Tudo vem do servidor; o cliente só decide qual ano mostrar.
 */
const gameRef = z.object({
  user_game_id: z.string(),
  title: z.string(),
  cover_url: z.string().nullable(),
});

export const giftItemSchema = z.object({
  id: z.string(),
  key: z.string(),
  type: z.enum(['TITLE', 'AVATAR_BORDER', 'PROFILE_BANNER']),
  name: z.string(),
  asset_ref: z.string().nullable(),
});

export const yearGiftSchema = z.object({
  year: z.number().int(),
  opens_on: z.string(),
  closes_on: z.string(),
  window_open: z.boolean(),
  eligible: z.boolean(),
  claimed: z.boolean(),
  items: z.array(giftItemSchema),
});
export type YearGift = z.infer<typeof yearGiftSchema>;

export const retrospectiveSchema = z.object({
  recap: yearRecapSchema,
  longest_completion: gameRef
    .extend({ seconds: z.number(), completed_on: z.string().nullable() })
    .nullable(),
  longest_open_ended: gameRef
    .extend({ value: z.number() })
    .nullish()
    .transform((v) => v ?? null),
  best_rated: z.array(
    gameRef.extend({ rating: z.number(), masterpiece: z.boolean().default(false) }),
  ),
  captures: z.object({
    total: z.number().int(),
    items: z.array(
      z.object({
        id: z.string(),
        caption: z.string().nullable(),
        title: z.string(),
        taken_on: z.string().nullable(),
        /** URL assinada (o adaptador troca o caminho privado por uma URL de 1 h). */
        url: z.string().nullable().default(null),
      }),
    ),
  }),
  gift: yearGiftSchema,
});
export type Retrospective = z.infer<typeof retrospectiveSchema>;

/**
 * Qual retrospectiva mostrar hoje: a do ano corrente a partir de 15/12; antes disso, a do ano
 * anterior (em janeiro ainda é a janela do presente do ano que acabou).
 */
export function retroYearFor(today: string): number {
  const year = Number(today.slice(0, 4));
  return today.slice(5) >= '12-15' ? year : year - 1;
}

/** A janela do presente (15/12 a 31/01) está aberta para este ano? */
export function retroWindowOpen(year: number, today: string): boolean {
  return today >= `${String(year)}-12-15` && today <= `${String(year + 1)}-01-31`;
}
