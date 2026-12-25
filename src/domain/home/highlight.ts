import type { LibraryItem } from '../library/library';
import { inRange, type WishlistItem } from '../wishlist/wishlist';

/**
 * "Destaque do dia" do Início (pedido do dono, 23/12): um cartão que sempre tem algo a mostrar.
 * A escolha do dia é estável (mesmo dia, mesmo destaque); "sortear outro" é sorteio de verdade
 * (`drawHighlight`), sem repetir até passar por todos. Nada aqui muda dados.
 */
export type Highlight =
  | { kind: 'wishlist-price'; item: WishlistItem }
  | { kind: 'wishlist'; item: WishlistItem }
  | { kind: 'backlog'; item: LibraryItem; waitingDays: number }
  | { kind: 'record'; item: LibraryItem }
  | { kind: 'empty' };

/** Hash estável de texto (FNV-1a), para sortear o mesmo item o dia inteiro. */
export function dayHash(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function pickOfDay<T>(items: T[], today: string): T | null {
  if (items.length === 0) return null;
  return items[dayHash(today) % items.length] ?? null;
}

const daysBetween = (from: string, to: string) =>
  Math.max(
    0,
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000),
  );

function backlogHighlight(item: LibraryItem, today: string): Highlight {
  return {
    kind: 'backlog',
    item,
    waitingDays: daysBetween(item.statusChangedAt.slice(0, 10), today),
  };
}

export function dailyHighlight(
  library: LibraryItem[],
  wishlist: WishlistItem[],
  today: string,
): Highlight {
  const wanted = wishlist.filter((item) => item.converted === null);
  // Oferta na faixa de preço vale mais que qualquer sugestão.
  const deal = wanted.find((item) => inRange(item));
  if (deal) return { kind: 'wishlist-price', item: deal };

  const backlog = library.filter((item) => item.status === 'BACKLOG');
  // Alterna entre wishlist e fila quando há as duas.
  if (wanted.length > 0 && (backlog.length === 0 || dayHash(today) % 3 === 0)) {
    const item = pickOfDay(wanted, today);
    if (item) return { kind: 'wishlist', item };
  }
  const next = pickOfDay(backlog, today);
  if (next) return backlogHighlight(next, today);
  const record = [...library].sort((a, b) => b.playtimeSeconds - a.playtimeSeconds)[0];
  if (record && record.playtimeSeconds > 0) return { kind: 'record', item: record };
  return { kind: 'empty' };
}

/** Quem é o destaque, para não sortear de novo logo em seguida. */
export function highlightId(highlight: Highlight): string | null {
  switch (highlight.kind) {
    case 'wishlist-price':
    case 'wishlist':
      return `w:${highlight.item.id}`;
    case 'backlog':
    case 'record':
      return `l:${highlight.item.userGameId}`;
    case 'empty':
      return null;
  }
}

/**
 * Sorteio (pedido do dono, 25/12): qualquer jogo da fila ou da lista de desejos, ao acaso e sem
 * repetir quem já saiu. Quando todos saíram, começa de novo, sem repetir o último.
 */
export function drawHighlight(
  library: LibraryItem[],
  wishlist: WishlistItem[],
  today: string,
  seen: readonly string[],
  random: () => number = Math.random,
): Highlight | null {
  const pool: Highlight[] = [
    ...library
      .filter((item) => item.status === 'BACKLOG')
      .map((item) => backlogHighlight(item, today)),
    ...wishlist
      .filter((item) => item.converted === null)
      .map((item): Highlight => ({ kind: 'wishlist', item })),
  ];
  const without = (ids: readonly (string | undefined)[]) =>
    pool.filter((highlight) => !ids.includes(highlightId(highlight) ?? undefined));
  const fresh = without(seen);
  const candidates = fresh.length > 0 ? fresh : without(seen.slice(-1));
  return candidates[Math.floor(random() * candidates.length)] ?? null;
}
