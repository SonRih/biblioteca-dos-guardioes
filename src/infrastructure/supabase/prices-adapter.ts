import { z } from 'zod';

import { LibraryFailure } from '../../domain/library/types';
import type { PricesPort } from '../../domain/ports/prices-port';
import {
  CATALOG_PRICE_BATCH,
  type CatalogPrice,
  type CostReading,
  type LibraryValue,
} from '../../domain/prices/types';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

const money = z.coerce.number();
const nullableMoney = money.nullable();
const basis = z.enum(['PAID', 'FREE', 'LOW', 'CURRENT', 'NONE']);

const reading = z.object({
  games: z.number(),
  cost: money,
  seconds: z.number(),
  estimated: z.number(),
  per_hour: nullableMoney,
});
const emptyReading = { games: 0, cost: 0, seconds: 0, estimated: 0, per_hour: null };

const valueSchema = z.object({
  currency: z.string(),
  games: z.number(),
  played: z.number(),
  hours: z.object({
    total: z.number(),
    paid: z.number(),
    free: z.number(),
    unknown: z.number(),
    demo: z.number(),
    other: z.number(),
  }),
  demos: z.number(),
  others: z.number(),
  value_current: money,
  value_current_known: z.number(),
  value_low: money,
  value_low_known: z.number(),
  value_low_fallback: z.number(),
  paid_total: money,
  paid_known: z.number(),
  other_currency_games: z.number(),
  average_price_all: nullableMoney,
  average_price_paid: nullableMoney,
  cost_known: z.number(),
  cost_estimated: z.number(),
  cost_per_hour: z.object({
    all: reading.default(emptyReading),
    paid: reading.default(emptyReading),
    played: reading.default(emptyReading),
  }),
  by_platform: z.array(
    z.object({
      platform_id: z.string().nullable(),
      name: z.string(),
      games: z.number(),
      played: z.number(),
      seconds: z.number(),
      value_current: money,
      value_low: money,
      paid: money,
      cost_per_hour: nullableMoney,
    }),
  ),
  items_total: z.number(),
  items: z.array(
    z.object({
      user_game_id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      product: z.enum(['GAME', 'DEMO', 'OTHER']),
      cost: nullableMoney,
      basis,
      seconds: z.number(),
      rating: z.number().nullable(),
      cost_per_hour: nullableMoney,
      kind: z.enum(['COUNTED', 'FREE', 'LITTLE_TIME', 'NO_PRICE', 'DEMO', 'OTHER']),
      platforms: z.array(z.string()),
    }),
  ),
});

const missingSchema = z.object({
  currency: z.string(),
  total: z.number(),
  items: z.array(
    z.object({
      user_game_id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      seconds: z.number(),
      is_free: z.boolean(),
      suggested: nullableMoney,
      suggested_basis: z.enum(['LOW', 'CURRENT']).nullable(),
      platforms: z.array(z.string()),
    }),
  ),
});

const httpsOrNull = z
  .string()
  .regex(/^https:\/\//)
  .nullable()
  .optional()
  .catch(null);

const catalogSchema = z.record(
  z.string(),
  z.object({
    steam: z
      .object({
        amount: money,
        regular: nullableMoney.optional(),
        discount: z.number().nullable().optional(),
        is_free: z.boolean(),
        url: httpsOrNull,
        observed_at: z.string(),
      })
      .nullable(),
    best: z
      .object({
        amount: money,
        regular: nullableMoney.optional(),
        discount: z.number().nullable().optional(),
        store: z.string(),
        source: z.enum(['STEAM', 'ITAD']),
        url: httpsOrNull,
        observed_at: z.string(),
      })
      .nullable(),
    low: z
      .object({
        amount: money,
        store: z.string().nullable(),
        on: z.string().nullable(),
        observed_at: z.string(),
      })
      .nullable(),
    store: z
      .object({
        developers: z.array(z.string()),
        publishers: z.array(z.string()),
        windows: z.boolean().nullable(),
        mac: z.boolean().nullable(),
        linux: z.boolean().nullable(),
        is_free: z.boolean().nullable(),
        itad_url: httpsOrNull,
        steam_checked_at: z.string().nullable(),
        itad_checked_at: z.string().nullable(),
      })
      .nullable(),
    app_type: z.enum(['GAME', 'DEMO', 'PROGRAM', 'DLC', 'SOUNDTRACK', 'OTHER']),
  }),
);

const refreshSchema = z.union([
  z.object({
    status: z.literal('ok'),
    updated: z.number(),
    remaining: z.number(),
    limited: z.boolean(),
  }),
  z.object({
    status: z.literal('error'),
    code: z.enum(['rate_limited', 'not_configured', 'source_unavailable']),
  }),
]);

const toReading = (row: z.infer<typeof reading>): CostReading => ({
  games: row.games,
  cost: row.cost,
  seconds: row.seconds,
  estimated: row.estimated,
  perHour: row.per_hour,
});

function toCatalogPrice(row: z.infer<typeof catalogSchema>[string]): CatalogPrice {
  return {
    steam: row.steam && {
      amount: row.steam.amount,
      regular: row.steam.regular ?? null,
      discount: row.steam.discount ?? null,
      isFree: row.steam.is_free,
      url: row.steam.url ?? null,
      observedAt: row.steam.observed_at,
    },
    best: row.best && {
      amount: row.best.amount,
      regular: row.best.regular ?? null,
      discount: row.best.discount ?? null,
      store: row.best.store,
      source: row.best.source,
      url: row.best.url ?? null,
      observedAt: row.best.observed_at,
    },
    low: row.low && {
      amount: row.low.amount,
      store: row.low.store,
      on: row.low.on,
      observedAt: row.low.observed_at,
    },
    store: row.store && {
      developers: row.store.developers,
      publishers: row.store.publishers,
      windows: row.store.windows,
      mac: row.store.mac,
      linux: row.store.linux,
      isFree: row.store.is_free,
      itadUrl: row.store.itad_url ?? null,
      steamCheckedAt: row.store.steam_checked_at,
      itadCheckedAt: row.store.itad_checked_at,
    },
    appType: row.app_type,
  };
}

/** Preços e valor (ADR-069): leitura por RPC (RLS do dono) e atualização pela Edge Function. */
export function createSupabasePricesAdapter(client: AppSupabaseClient): PricesPort {
  return {
    async libraryValue(platformId) {
      const { data } = await run(() =>
        client.rpc('stats_library_value', platformId ? { p_platform_id: platformId } : {}),
      );
      const v = valueSchema.parse(data);
      const result: LibraryValue = {
        currency: v.currency,
        games: v.games,
        played: v.played,
        hours: v.hours,
        demos: v.demos,
        others: v.others,
        valueCurrent: v.value_current,
        valueCurrentKnown: v.value_current_known,
        valueLow: v.value_low,
        valueLowKnown: v.value_low_known,
        valueLowFallback: v.value_low_fallback,
        paidTotal: v.paid_total,
        paidKnown: v.paid_known,
        otherCurrencyGames: v.other_currency_games,
        averagePriceAll: v.average_price_all,
        averagePricePaid: v.average_price_paid,
        costKnown: v.cost_known,
        costEstimated: v.cost_estimated,
        costPerHour: {
          all: toReading(v.cost_per_hour.all),
          paid: toReading(v.cost_per_hour.paid),
          played: toReading(v.cost_per_hour.played),
        },
        byPlatform: v.by_platform.map((row) => ({
          platformId: row.platform_id,
          name: row.name,
          games: row.games,
          played: row.played,
          seconds: row.seconds,
          valueCurrent: row.value_current,
          valueLow: row.value_low,
          paid: row.paid,
          costPerHour: row.cost_per_hour,
        })),
        itemsTotal: v.items_total,
        items: v.items.map((row) => ({
          userGameId: row.user_game_id,
          title: row.title,
          coverUrl: row.cover_url,
          product: row.product,
          cost: row.cost,
          basis: row.basis,
          seconds: row.seconds,
          rating: row.rating,
          costPerHour: row.cost_per_hour,
          kind: row.kind,
          platforms: row.platforms,
        })),
      };
      return result;
    },

    async missingPrices(platformId, limit, offset) {
      const { data } = await run(() =>
        client.rpc('library_missing_prices', {
          ...(platformId ? { p_platform_id: platformId } : {}),
          p_limit: limit,
          p_offset: offset,
        }),
      );
      const m = missingSchema.parse(data);
      return {
        currency: m.currency,
        total: m.total,
        items: m.items.map((row) => ({
          userGameId: row.user_game_id,
          title: row.title,
          coverUrl: row.cover_url,
          seconds: row.seconds,
          isFree: row.is_free,
          suggested: row.suggested,
          suggestedBasis: row.suggested_basis,
          platforms: row.platforms,
        })),
      };
    },

    async catalogPrices(gameIds) {
      const unique = [...new Set(gameIds)];
      const result: Record<string, CatalogPrice> = {};
      for (let start = 0; start < unique.length; start += CATALOG_PRICE_BATCH) {
        const { data } = await run(() =>
          client.rpc('catalog_prices', {
            p_game_ids: unique.slice(start, start + CATALOG_PRICE_BATCH),
          }),
        );
        for (const [id, row] of Object.entries(catalogSchema.parse(data))) {
          result[id] = toCatalogPrice(row);
        }
      }
      return result;
    },

    async refresh(scope, force) {
      let response: { data: unknown; error: unknown };
      try {
        response = await client.functions.invoke('prices-refresh', {
          method: 'POST',
          body: { scope, force },
        });
      } catch {
        throw new LibraryFailure('network');
      }
      if (response.error) {
        throw new LibraryFailure('network');
      }
      const parsed = refreshSchema.safeParse(response.data);
      if (!parsed.success) {
        throw new LibraryFailure('unknown');
      }
      return parsed.data;
    },
  };
}
