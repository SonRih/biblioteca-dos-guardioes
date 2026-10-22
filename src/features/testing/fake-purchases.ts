import { vi } from 'vitest';

import type { PurchasesPort } from '../../domain/ports/purchases-port';
import type { CostStats, Purchase } from '../../domain/purchases/purchases';

export function purchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: 'compra-1',
    userGameId: 'ug-div2',
    platformId: null,
    store: 'Steam',
    amount: 49.9,
    currency: 'BRL',
    purchasedOn: { date: '2023-03-10', precision: 'DAY' },
    note: null,
    createdAt: '2023-03-10T12:00:00Z',
    ...overrides,
  };
}

export const EMPTY_COST_STATS: CostStats = {
  currency: 'BRL',
  totalSpent: 0,
  lifetimeSpent: 0,
  undatedSpent: 0,
  byYear: [],
  averageCostPerHour: null,
  countedGames: 0,
  freeGames: 0,
  littleTimeGames: 0,
  otherCurrencyPurchases: 0,
  best: [],
  worst: [],
};

/** Compras em memória, só do próprio usuário, com lixeira por lote. */
export function createFakePurchases(initial: Purchase[] = [], stats: CostStats = EMPTY_COST_STATS) {
  let items = initial.map((item) => ({ ...item }));
  const purchases = {
    listForGame: vi.fn((userGameId: string) =>
      Promise.resolve(items.filter((item) => item.userGameId === userGameId)),
    ),
    listPricedGameIds: vi.fn(() =>
      Promise.resolve([...new Set(items.map((item) => item.userGameId))]),
    ),
    save: vi.fn<PurchasesPort['save']>((purchaseId, userGameId, input, isNew) => {
      if (isNew) {
        items.push({ id: purchaseId, userGameId, ...input, createdAt: new Date().toISOString() });
      } else {
        items = items.map((item) => (item.id === purchaseId ? { ...item, ...input } : item));
      }
      return Promise.resolve();
    }),
    trash: vi.fn<PurchasesPort['trash']>((purchaseId) => {
      items = items.filter((item) => item.id !== purchaseId);
      return Promise.resolve(`lote-${purchaseId}`);
    }),
    costStats: vi.fn<PurchasesPort['costStats']>(() => Promise.resolve(stats)),
  } satisfies PurchasesPort;
  return { purchases };
}
