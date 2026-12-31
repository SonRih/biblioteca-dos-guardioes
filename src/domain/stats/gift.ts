import { z } from 'zod';

import { known } from '../known';
import { PRIZE_TYPES, raritySchema, type EventPrize } from '../wardrobe/wardrobe';

/**
 * Baú do ano (ADR-091): o servidor decide o estilo, as metas, o tamanho do baú e os prêmios; aqui
 * ficam só o contrato e os textos. Os campos novos têm padrão para a resposta anterior à migration.
 */
export const giftItemSchema = z.object({
  id: z.string(),
  key: z.string(),
  type: z.enum(PRIZE_TYPES),
  name: z.string(),
  asset_ref: z.string().nullable(),
  rarity: raritySchema.nullable().catch(null).default(null),
  /** Menor baú que traz este prêmio (1 a 4). */
  tier: z.number().int().default(1),
  owned: z.boolean().default(false),
});
export type GiftItem = z.infer<typeof giftItemSchema>;

/** O prêmio do baú, como os dos outros presentes. */
export const chestPrize = ({ id, type, name, asset_ref, rarity, owned }: GiftItem): EventPrize => ({
  id,
  type,
  name,
  assetRef: asset_ref,
  rarity,
  owned,
  unique: true,
});

const goalSchema = z.object({
  key: z.string(),
  kind: z.enum(['PLAY', 'LOG']),
  value: z.number(),
  target: z.number(),
  done: z.boolean(),
});
export type GiftGoal = z.infer<typeof goalSchema>;

export const yearGiftSchema = z.object({
  year: z.number().int(),
  opens_on: z.string(),
  closes_on: z.string(),
  window_open: z.boolean(),
  eligible: z.boolean(),
  claimed: z.boolean(),
  style: z
    .enum(['EXPLORADOR', 'ESPECIALISTA', 'CONQUISTADOR', 'COMPANHEIRO', 'GUARDIAO'])
    .nullable()
    .default(null),
  tier: z.number().int().min(1).max(4).nullable().default(null),
  /** Quantas metas cada baú pede (posição 0 = madeira). */
  tier_goals: z.array(z.number().int()).default([]),
  goals: z.array(goalSchema).default([]),
  items: known(giftItemSchema),
  locked: known(giftItemSchema).default([]),
});
export type YearGift = z.infer<typeof yearGiftSchema>;

export const CHEST_NAMES = ['madeira', 'prata', 'ouro', 'lendário'] as const;

/** "Baú de prata", "Baú lendário"; sem tamanho (servidor antigo), só "Baú do ano". */
export function chestName(tier: number | null): string {
  const name = tier === null ? undefined : CHEST_NAMES[tier - 1];
  if (!name) {
    return 'Baú do ano';
  }
  return tier === 4 ? 'Baú lendário' : `Baú de ${name}`;
}

const GOAL_LABELS: Record<string, string> = {
  GAMES_3: 'Zerar 3 jogos',
  GAMES_10: 'Zerar 10 jogos',
  HOURS_50: 'Jogar 50 horas',
  HOURS_150: 'Jogar 150 horas',
  SESSIONS_10: 'Registrar 10 sessões',
  RATINGS_3: 'Dar nota a 3 jogos zerados',
  MOMENTS_3: 'Guardar 3 momentos',
  CAPTURES_3: 'Guardar 3 capturas',
};

/** Metas que esta versão do app sabe explicar. */
export function knownGoals(gift: YearGift): (GiftGoal & { label: string })[] {
  return gift.goals.flatMap((goal) => {
    const label = GOAL_LABELS[goal.key];
    return label ? [{ ...goal, label }] : [];
  });
}

/** Ainda há algo para tirar do baú? (o servidor antigo só dizia "já resgatado") */
export function giftPending(gift: YearGift): boolean {
  return gift.tier === null ? !gift.claimed : gift.items.some((item) => !item.owned);
}

/** O próximo baú: quantas metas faltam e o que ele acrescenta. */
export function nextChest(
  gift: YearGift,
): { tier: number; missing: number; items: GiftItem[] } | null {
  if (gift.tier === null || gift.tier >= 4) {
    return null;
  }
  const tier = gift.tier + 1;
  const done = gift.goals.filter((goal) => goal.done).length;
  const items = gift.locked.filter((item) => item.tier === tier);
  const missing = (gift.tier_goals[tier - 1] ?? 0) - done;
  return items.length > 0 && missing > 0 ? { tier, missing, items } : null;
}

/** O que falta para o próximo baú; vazio no lendário e no servidor antigo. */
export function nextChestText(gift: YearGift): string | null {
  const next = nextChest(gift);
  if (!next) {
    return null;
  }
  const goals = next.missing === 1 ? 'Falta 1 meta' : `Faltam ${String(next.missing)} metas`;
  const names = new Intl.ListFormat('pt-BR').format(next.items.map((item) => item.name));
  return `${goals} para o ${chestName(next.tier).toLowerCase()}, que traz ${names}.`;
}
