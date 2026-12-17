import { vi } from 'vitest';

import type { PricesPort } from '../../domain/ports/prices-port';
import type {
  CatalogPrice,
  LibraryValue,
  MissingPriceItem,
  MissingPrices,
  RefreshOutcome,
  ValueItem,
} from '../../domain/prices/types';

const READING = { games: 0, cost: 0, seconds: 0, estimated: 0, perHour: null };

export function libraryValue(overrides: Partial<LibraryValue> = {}): LibraryValue {
  return {
    currency: 'BRL',
    games: 0,
    played: 0,
    hours: { total: 0, paid: 0, free: 0, unknown: 0, demo: 0, other: 0 },
    demos: 0,
    others: 0,
    valueCurrent: 0,
    valueCurrentKnown: 0,
    valueLow: 0,
    valueLowKnown: 0,
    valueLowFallback: 0,
    paidTotal: 0,
    paidKnown: 0,
    otherCurrencyGames: 0,
    averagePriceAll: null,
    averagePricePaid: null,
    costKnown: 0,
    costEstimated: 0,
    costPerHour: { all: READING, paid: READING, played: READING },
    byPlatform: [],
    itemsTotal: 0,
    items: [],
    ...overrides,
  };
}

export function valueItem(overrides: Partial<ValueItem> = {}): ValueItem {
  return {
    userGameId: 'ug-1',
    title: 'Jogo',
    coverUrl: null,
    product: 'GAME',
    cost: 50,
    basis: 'PAID',
    seconds: 36000,
    rating: null,
    costPerHour: 5,
    kind: 'COUNTED',
    platforms: ['Steam'],
    ...overrides,
  };
}

export function missingItem(overrides: Partial<MissingPriceItem> = {}): MissingPriceItem {
  return {
    userGameId: 'ug-1',
    title: 'Jogo',
    coverUrl: null,
    seconds: 3600,
    isFree: false,
    suggested: null,
    suggestedBasis: null,
    platforms: ['Steam'],
    ...overrides,
  };
}

export function catalogPrice(overrides: Partial<CatalogPrice> = {}): CatalogPrice {
  return { steam: null, best: null, low: null, store: null, appType: 'GAME', ...overrides };
}

interface Options {
  value?: LibraryValue | ((platformId: string | null) => LibraryValue);
  missing?: MissingPrices;
  catalog?: Record<string, CatalogPrice>;
  /** Respostas sucessivas de `refresh`; a última se repete. */
  refresh?: RefreshOutcome[];
}

/** Preços em memória: leitura configurável e atualização simulada. */
export function createFakePrices(options: Options = {}) {
  const outcomes = options.refresh ?? [{ status: 'ok', updated: 0, remaining: 0, limited: false }];
  let call = 0;
  const prices = {
    libraryValue: vi.fn((platformId: string | null) => {
      const value = options.value ?? libraryValue();
      return Promise.resolve(typeof value === 'function' ? value(platformId) : value);
    }),
    missingPrices: vi.fn(() =>
      Promise.resolve(options.missing ?? { currency: 'BRL', total: 0, items: [] }),
    ),
    catalogPrices: vi.fn((gameIds: string[]) => {
      const result: Record<string, CatalogPrice> = {};
      for (const id of gameIds) {
        const price = options.catalog?.[id];
        if (price) {
          result[id] = price;
        }
      }
      return Promise.resolve(result);
    }),
    refresh: vi.fn(() => {
      const outcome = outcomes[Math.min(call, outcomes.length - 1)] ?? outcomes[0];
      call += 1;
      return Promise.resolve(
        outcome ?? { status: 'ok' as const, updated: 0, remaining: 0, limited: false },
      );
    }),
  } satisfies PricesPort;
  return { prices };
}
