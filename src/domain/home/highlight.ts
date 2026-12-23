import type { LibraryItem } from '../library/library';
import { inRange, type WishlistItem } from '../wishlist/wishlist';

/**
 * "Destaque do dia" do Início (pedido do dono, 23/12): um cartão que sempre tem algo a mostrar.
 * A escolha muda uma vez por dia (mesmo dia, mesmo destaque) e o "sortear outro" só avança a
 * semente. Nada aqui muda dados: é leitura da biblioteca e da wishlist.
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

export function pickOfDay<T>(items: T[], today: string, seed = 0): T | null {
  if (items.length === 0) return null;
  return items[(dayHash(today) + seed) % items.length] ?? null;
}

const daysBetween = (from: string, to: string) =>
  Math.max(
    0,
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000),
  );

export function dailyHighlight(
  library: LibraryItem[],
  wishlist: WishlistItem[],
  today: string,
  seed = 0,
): Highlight {
  const wanted = wishlist.filter((item) => item.converted === null);
  // Só no primeiro sorteio: oferta na faixa de preço vale mais que qualquer sugestão.
  const deal = seed === 0 ? wanted.find((item) => inRange(item)) : undefined;
  if (deal) return { kind: 'wishlist-price', item: deal };

  const backlog = library.filter((item) => item.status === 'BACKLOG');
  // Alterna entre wishlist e fila quando há as duas; a semente avança dentro de cada lista.
  const useWishlist =
    wanted.length > 0 && (backlog.length === 0 || (dayHash(today) + seed) % 3 === 0);
  if (useWishlist) {
    const item = pickOfDay(wanted, today, seed);
    if (item) return { kind: 'wishlist', item };
  }
  const next = pickOfDay(backlog, today, seed);
  if (next) {
    return {
      kind: 'backlog',
      item: next,
      waitingDays: daysBetween(next.statusChangedAt.slice(0, 10), today),
    };
  }
  const record = [...library].sort((a, b) => b.playtimeSeconds - a.playtimeSeconds)[0];
  if (record && record.playtimeSeconds > 0) return { kind: 'record', item: record };
  return { kind: 'empty' };
}
