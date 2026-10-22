import { vi } from 'vitest';

import type { WishlistPort } from '../../domain/ports/wishlist-port';
import type { WishlistItem } from '../../domain/wishlist/wishlist';

export function wishlistItem(overrides: Partial<WishlistItem> = {}): WishlistItem {
  return {
    id: 'wish-1',
    gameId: 'game-silksong',
    title: 'Hollow Knight: Silksong',
    coverUrl: null,
    firstRelease: { date: '2025-09-04', precision: 'DAY' },
    priority: 1,
    note: null,
    lowestPrice: null,
    acceptMin: 15,
    acceptMax: 20,
    currentPrice: { amount: 18.9, checkedAt: '2026-10-20T12:00:00Z' },
    currency: 'BRL',
    platformId: null,
    visibility: 'PRIVATE',
    converted: null,
    createdAt: '2026-10-01T12:00:00Z',
    ...overrides,
  };
}

/** Wishlist em memória com a semântica das RPCs (unicidade, "Comprei" idempotente). */
export function createFakeWishlist(initial: WishlistItem[] = []) {
  let items = initial.map((item) => ({ ...item }));
  const wishlist = {
    listMine: vi.fn(() => Promise.resolve(items.map((item) => ({ ...item })))),
    add: vi.fn<WishlistPort['add']>((id, gameId, input) => {
      items.unshift(
        wishlistItem({
          id,
          gameId,
          title: `Jogo ${gameId}`,
          priority: input.priority,
          note: input.note,
          acceptMin: input.acceptMin,
          acceptMax: input.acceptMax,
          currentPrice:
            input.currentPrice === null ? null : { amount: input.currentPrice, checkedAt: null },
          lowestPrice: null,
          platformId: input.platformId,
        }),
      );
      return Promise.resolve();
    }),
    update: vi.fn<WishlistPort['update']>((id, input) => {
      items = items.map((item) =>
        item.id === id
          ? {
              ...item,
              priority: input.priority,
              acceptMin: input.acceptMin,
              acceptMax: input.acceptMax,
              currentPrice:
                input.currentPrice === null
                  ? null
                  : { amount: input.currentPrice, checkedAt: null },
            }
          : item,
      );
      return Promise.resolve();
    }),
    trash: vi.fn<WishlistPort['trash']>((id) => {
      items = items.filter((item) => item.id !== id);
      return Promise.resolve(`lote-${id}`);
    }),
    convert: vi.fn<WishlistPort['convert']>((id, userGameId, options) => {
      const item = items.find((candidate) => candidate.id === id);
      if (item?.converted) {
        return Promise.resolve(item.converted.userGameId ?? userGameId);
      }
      items = items.map((candidate) =>
        candidate.id === id
          ? {
              ...candidate,
              converted: {
                at: '2026-10-25T12:00:00Z',
                userGameId,
                paidAmount: options.paidAmount,
              },
            }
          : candidate,
      );
      return Promise.resolve(userGameId);
    }),
  } satisfies WishlistPort;
  return { wishlist };
}
