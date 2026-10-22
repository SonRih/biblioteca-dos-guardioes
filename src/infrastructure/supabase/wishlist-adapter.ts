import { LibraryFailure } from '../../domain/library/types';
import type { WishlistPort } from '../../domain/ports/wishlist-port';
import type { WishlistInput, WishlistItem } from '../../domain/wishlist/wishlist';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

const toNumber = (value: number | string | null) => (value === null ? null : Number(value));

/** Colunas editáveis a partir do formulário (preços só manuais, ADR-034). */
function columns(input: WishlistInput) {
  return {
    priority: input.priority,
    note: input.note,
    accept_price_min: input.acceptMin,
    accept_price_max: input.acceptMax,
    current_price_amount: input.currentPrice,
    lowest_price_amount: input.lowestPrice,
    lowest_price_on: input.lowestPrice === null ? null : input.lowestOn,
    lowest_price_store: input.lowestPrice === null ? null : input.lowestStore,
    platform_id: input.platformId,
  };
}

/**
 * Wishlist (ADR-048). A RLS deixa ler itens visíveis de outras pessoas:
 * `listMine` filtra pelo dono. "Comprei" e lixeira só por RPC.
 */
export function createSupabaseWishlistAdapter(client: AppSupabaseClient): WishlistPort {
  const currentUserId = async () => {
    const { data } = await client.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) {
      throw new LibraryFailure('rejected');
    }
    return userId;
  };

  return {
    async listMine() {
      const userId = await currentUserId();
      const { data } = await run(() =>
        client
          .from('wishlist_items')
          .select(
            'id, game_id, priority, note, lowest_price_amount, lowest_price_on, lowest_price_store, accept_price_min, accept_price_max, current_price_amount, current_price_checked_at, currency, platform_id, visibility, converted_at, converted_user_game_id, paid_amount, created_at, game:games(title, cover_url, first_release_on, first_release_precision)',
          )
          .eq('user_id', userId)
          .is('deleted_at', null)
          .order('created_at', { ascending: false }),
      );
      return (data ?? []).map((row): WishlistItem => {
        const lowest = toNumber(row.lowest_price_amount);
        const current = toNumber(row.current_price_amount);
        return {
          id: row.id,
          gameId: row.game_id,
          title: row.game.title,
          coverUrl: row.game.cover_url,
          firstRelease: {
            date: row.game.first_release_on,
            precision: row.game.first_release_precision,
          },
          priority: row.priority as 1 | 2 | 3 | null,
          note: row.note,
          lowestPrice:
            lowest === null
              ? null
              : { amount: lowest, on: row.lowest_price_on, store: row.lowest_price_store },
          acceptMin: toNumber(row.accept_price_min),
          acceptMax: toNumber(row.accept_price_max),
          currentPrice:
            current === null ? null : { amount: current, checkedAt: row.current_price_checked_at },
          currency: row.currency,
          platformId: row.platform_id,
          visibility: row.visibility,
          converted: row.converted_at
            ? {
                at: row.converted_at,
                userGameId: row.converted_user_game_id,
                paidAmount: toNumber(row.paid_amount),
              }
            : null,
          createdAt: row.created_at,
        };
      });
    },

    async add(itemId, gameId, input) {
      const userId = await currentUserId();
      await run(() =>
        client.from('wishlist_items').insert({
          id: itemId,
          user_id: userId,
          game_id: gameId,
          ...columns(input),
          current_price_checked_at: input.currentPrice === null ? null : new Date().toISOString(),
          client_created_at: new Date().toISOString(),
        }),
      );
    },

    async update(itemId, input, priceChecked) {
      await run(() =>
        client
          .from('wishlist_items')
          .update({
            ...columns(input),
            ...(priceChecked && {
              current_price_checked_at:
                input.currentPrice === null ? null : new Date().toISOString(),
            }),
          })
          .eq('id', itemId),
      );
    },

    async trash(itemId) {
      const { data } = await run(() => client.rpc('trash_wishlist_item', { p_item_id: itemId }));
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },

    async convert(itemId, userGameId, options) {
      const { data } = await run(() =>
        client.rpc('convert_wishlist_item', {
          p_item_id: itemId,
          p_user_game_id: userGameId,
          p_status: options.status,
          ...(options.platformId && { p_platform_id: options.platformId }),
          ...(options.paidAmount !== null && { p_paid_amount: options.paidAmount }),
        }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },
  };
}
