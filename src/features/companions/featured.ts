import type { Companion } from '../../domain/companions/types';

/**
 * O destaque é automático (pedido do dono, 23/12): quem tem mais jogos zerados juntos, no total;
 * empate decide por conclusões e pelos últimos 12 meses. Fixar outro continua possível.
 */
export function featuredHero(items: readonly Companion[]): Companion | null {
  const pinned = items.find((item) => item.pinned);
  if (pinned) return pinned;
  const candidates = items.filter((item) => item.gamesCount > 0);
  return (
    [...candidates].sort(
      (a, b) =>
        b.gamesCount - a.gamesCount ||
        b.completionsCount - a.completionsCount ||
        b.gamesLast12m - a.gamesLast12m,
    )[0] ?? null
  );
}
