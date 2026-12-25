import { itemRating, type LibraryItem } from './library';

export interface ProfileShowcase {
  /** Missão atual ou, sem ela, o jogo em andamento com atividade mais recente. */
  playing: LibraryItem | null;
  /** O favorito com a maior nota (10+ na frente). */
  favorite: LibraryItem | null;
  /** O mais bem avaliado que ainda não apareceu: 10+ ou nota 9 para cima. */
  unforgettable: LibraryItem | null;
  /** Outros favoritos, sem repetir os de cima. */
  others: LibraryItem[];
}

const byLove = (a: LibraryItem, b: LibraryItem) =>
  Number(b.masterpiece ?? false) - Number(a.masterpiece ?? false) ||
  (itemRating(b) ?? 0) - (itemRating(a) ?? 0) ||
  b.playtimeSeconds - a.playtimeSeconds ||
  a.title.localeCompare(b.title, 'pt-BR');

/**
 * Vitrine de jogos do perfil (ADR-090): só com o que a pessoa já declarou (missão atual, favoritos
 * e notas). Um jogo ocupa um lugar só.
 */
export function profileShowcase(items: readonly LibraryItem[], others = 8): ProfileShowcase {
  const playing =
    items.find((item) => item.featuredSlot === 1) ??
    items
      .filter((item) => item.status === 'PLAYING')
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))[0] ??
    null;
  const free = (used: (LibraryItem | null)[]) => (item: LibraryItem) =>
    !used.some((other) => other?.userGameId === item.userGameId);
  const favorites = items.filter((item) => item.favorite).sort(byLove);
  const favorite = favorites.find(free([playing])) ?? null;
  const unforgettable =
    items
      .filter((item) => (item.masterpiece ?? false) || (itemRating(item) ?? 0) >= 9)
      .filter(free([playing, favorite]))
      .sort(byLove)[0] ?? null;
  return {
    playing,
    favorite,
    unforgettable,
    others: favorites.filter(free([playing, favorite, unforgettable])).slice(0, others),
  };
}
