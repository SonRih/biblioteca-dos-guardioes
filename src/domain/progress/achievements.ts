/**
 * Medalhas da plataforma (ADR-051). Não são conquistas do jogo (doc 07).
 * O servidor avalia e desbloqueia; o cliente só lê e apresenta.
 */

export const ACHIEVEMENT_TIERS = ['BRONZE', 'SILVER', 'GOLD'] as const;
export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];

export const TIER_LABELS: Record<AchievementTier, string> = {
  BRONZE: 'Bronze',
  SILVER: 'Prata',
  GOLD: 'Ouro',
};

export interface AchievementTierState {
  tier: AchievementTier;
  threshold: number;
  unlockedAt: string | null;
  /** Id do desbloqueio (para a vitrine); `null` se ainda não obtido. */
  unlockId: string | null;
}

export interface Achievement {
  key: string;
  category: string;
  name: string;
  /** Texto com `{n}` e `{singular|plural}` (ADR-051 §1). */
  description: string;
  icon: string;
  /** Valor atual do critério (pode ser menor que um tier já obtido). */
  value: number;
  tiers: AchievementTierState[];
}

/** "Zerou {n} {jogo|jogos}" com n = 1 → "Zerou 1 jogo". */
export function describeTier(template: string, n: number): string {
  return template
    .replace(/\{([^|{}]+)\|([^|{}]+)\}/g, (_, one: string, many: string) => (n === 1 ? one : many))
    .replace('{n}', n.toLocaleString('pt-BR'));
}

/** Maior tier obtido, ou `null`. */
export function currentTier(achievement: Achievement): AchievementTierState | null {
  return achievement.tiers.filter((tier) => tier.unlockedAt !== null).at(-1) ?? null;
}

/** Tiers obtidos abaixo do atual, do menor para o maior: o histórico da medalha. */
export function earlierTiers(achievement: Achievement): AchievementTierState[] {
  return achievement.tiers.filter((tier) => tier.unlockedAt !== null).slice(0, -1);
}

/** Próximo tier por obter, ou `null` com todos obtidos. */
export function nextTier(achievement: Achievement): AchievementTierState | null {
  return achievement.tiers.find((tier) => tier.unlockedAt === null) ?? null;
}

/** Progresso até o próximo tier ("7 de 10"); `null` com todos obtidos. */
export function tierProgress(
  achievement: Achievement,
): { value: number; threshold: number; percent: number } | null {
  const next = nextTier(achievement);
  if (!next) {
    return null;
  }
  const value = Math.min(achievement.value, next.threshold);
  return { value, threshold: next.threshold, percent: Math.floor((value / next.threshold) * 100) };
}

/** Separa obtidas e por obter, na ordem do catálogo. */
export function sortAchievements(list: Achievement[]): {
  earned: Achievement[];
  pending: Achievement[];
} {
  return {
    earned: list.filter((item) => currentTier(item) !== null),
    pending: list.filter((item) => currentTier(item) === null),
  };
}
