/**
 * Nível de parceria do herói (Fase 14.4C, ADR-080, doc 18 regra 35): faixas pela
 * quantidade de JOGOS DIFERENTES zerados juntos. Zerar o mesmo jogo de novo com a
 * mesma pessoa conta uma vez (o replay continua na história e nos números).
 * Derivado e recalculável: não gera XP, medalha nem notificação.
 */
export const PARTNERSHIP_TIERS = [
  { min: 1, label: 'Conhecido' },
  { min: 3, label: 'Companheiro' },
  { min: 8, label: 'Parceiro de batalha' },
  { min: 15, label: 'Aliado lendário' },
  { min: 30, label: 'Irmão de jornada' },
] as const;

export type PartnershipTier = (typeof PARTNERSHIP_TIERS)[number];

export interface PartnershipLevel {
  games: number;
  /** `null` antes do primeiro jogo zerado junto. */
  tier: PartnershipTier | null;
  next: PartnershipTier | null;
  /** Jogos que faltam para a próxima faixa (0 na última). */
  missing: number;
  /** 0–1: quanto do caminho entre a faixa atual e a próxima já foi feito. */
  progress: number;
}

export function partnershipLevel(games: number): PartnershipLevel {
  const count = Math.max(0, Math.floor(games));
  let index = -1;
  PARTNERSHIP_TIERS.forEach((tier, position) => {
    if (count >= tier.min) index = position;
  });
  const tier = index >= 0 ? (PARTNERSHIP_TIERS[index] ?? null) : null;
  const next = PARTNERSHIP_TIERS[index + 1] ?? null;
  if (!next) {
    return { games: count, tier, next: null, missing: 0, progress: 1 };
  }
  const floor = tier?.min ?? 0;
  return {
    games: count,
    tier,
    next,
    missing: next.min - count,
    progress: (count - floor) / (next.min - floor),
  };
}

/** "faltam 2 jogos zerados juntos" / "falta 1 jogo zerado junto". */
export function missingLabel(missing: number): string {
  return missing === 1
    ? 'falta 1 jogo zerado junto'
    : `faltam ${String(missing)} jogos zerados juntos`;
}

/** Posição do nível, de 1 a 5; 0 antes do primeiro. */
export function partnershipRank(games: number): number {
  const { tier } = partnershipLevel(games);
  return tier ? PARTNERSHIP_TIERS.findIndex((item) => item.label === tier.label) + 1 : 0;
}
