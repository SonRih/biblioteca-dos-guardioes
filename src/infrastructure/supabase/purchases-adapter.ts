import { z } from 'zod';

import { LibraryFailure } from '../../domain/library/types';
import type { PurchasesPort } from '../../domain/ports/purchases-port';
import type { CostStats, Purchase } from '../../domain/purchases/purchases';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

const money = z.coerce.number();

const rankingSchema = z.array(
  z.object({
    user_game_id: z.string(),
    title: z.string(),
    cover_url: z.string().nullable(),
    spent: money,
    seconds: z.number(),
    cost_per_hour: money,
  }),
);

const statsSchema = z.object({
  currency: z.string(),
  total_spent: money,
  lifetime_spent: money,
  undated_spent: money,
  by_year: z.array(z.object({ year: z.number(), spent: money })),
  average_cost_per_hour: money.nullable(),
  counted_games: z.number(),
  free_games: z.number(),
  little_time_games: z.number(),
  other_currency_purchases: z.number(),
  best: rankingSchema,
  worst: rankingSchema,
});

const ranking = (rows: z.infer<typeof rankingSchema>) =>
  rows.map((row) => ({
    userGameId: row.user_game_id,
    title: row.title,
    coverUrl: row.cover_url,
    spent: row.spent,
    seconds: row.seconds,
    costPerHour: row.cost_per_hour,
  }));

/** Compras (ADR-053): a RLS só deixa o dono ler; escrita por grants de coluna e lixeira. */
export function createSupabasePurchasesAdapter(client: AppSupabaseClient): PurchasesPort {
  return {
    async listForGame(userGameId) {
      const { data } = await run(() =>
        client
          .from('game_purchases')
          .select(
            'id, user_game_id, platform_id, store, amount, currency, purchased_on, purchased_precision, note, created_at',
          )
          .eq('user_game_id', userGameId)
          .is('deleted_at', null)
          .order('purchased_on', { ascending: true, nullsFirst: false })
          .order('created_at'),
      );
      return (data ?? []).map((row): Purchase => ({
        id: row.id,
        userGameId: row.user_game_id,
        platformId: row.platform_id,
        store: row.store,
        amount: row.amount,
        currency: row.currency,
        purchasedOn: { date: row.purchased_on, precision: row.purchased_precision },
        note: row.note,
        createdAt: row.created_at,
      }));
    },

    async listPricedGameIds() {
      const { data } = await run(() =>
        client.from('game_purchases').select('user_game_id').is('deleted_at', null),
      );
      return [...new Set((data ?? []).map((row) => row.user_game_id))];
    },

    async save(purchaseId, userGameId, input, isNew) {
      const fields = {
        platform_id: input.platformId,
        store: input.store,
        amount: input.amount,
        currency: input.currency,
        purchased_on: input.purchasedOn.date,
        purchased_precision: input.purchasedOn.precision,
        note: input.note,
      };
      await run(() =>
        isNew
          ? client.from('game_purchases').insert({
              id: purchaseId,
              user_game_id: userGameId,
              client_created_at: new Date().toISOString(),
              ...fields,
            })
          : client.from('game_purchases').update(fields).eq('id', purchaseId),
      );
    },

    async trash(purchaseId) {
      const { data } = await run(() =>
        client.rpc('trash_item', { p_entity: 'purchase', p_id: purchaseId }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },

    async costStats(period) {
      const { data } = await run(() =>
        client.rpc('stats_cost_per_hour', period ? { p_from: period.from, p_to: period.to } : {}),
      );
      const parsed = statsSchema.parse(data);
      const stats: CostStats = {
        currency: parsed.currency,
        totalSpent: parsed.total_spent,
        lifetimeSpent: parsed.lifetime_spent,
        undatedSpent: parsed.undated_spent,
        byYear: parsed.by_year,
        averageCostPerHour: parsed.average_cost_per_hour,
        countedGames: parsed.counted_games,
        freeGames: parsed.free_games,
        littleTimeGames: parsed.little_time_games,
        otherCurrencyPurchases: parsed.other_currency_purchases,
        best: ranking(parsed.best),
        worst: ranking(parsed.worst),
      };
      return stats;
    },
  };
}
