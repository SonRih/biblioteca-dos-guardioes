import type { Collection } from '../../domain/collections/collections';
import { LibraryFailure } from '../../domain/library/types';
import type { CollectionsPort } from '../../domain/ports/collections-port';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

/**
 * Listas pessoais (ADR-047). A RLS deixa ler listas visíveis de outras
 * pessoas: `listMine` filtra pelo dono. Escritas por grants de coluna e RPCs.
 */
export function createSupabaseCollectionsAdapter(client: AppSupabaseClient): CollectionsPort {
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
          .from('collections')
          .select(
            'id, name, description, visibility, sort_order, cover_user_game_id, created_at, entries:collection_games(user_game_id, position, deleted_at)',
          )
          .eq('user_id', userId)
          .is('deleted_at', null)
          .order('sort_order')
          .order('created_at'),
      );
      return (data ?? []).map((row): Collection => ({
        id: row.id,
        name: row.name,
        description: row.description,
        visibility: row.visibility,
        sortOrder: row.sort_order,
        coverUserGameId: row.cover_user_game_id,
        userGameIds: row.entries
          .filter((entry) => entry.deleted_at === null)
          .sort((a, b) => a.position - b.position)
          .map((entry) => entry.user_game_id),
        createdAt: row.created_at,
      }));
    },

    async create(collectionId, input, sortOrder) {
      const userId = await currentUserId();
      await run(() =>
        client.from('collections').insert({
          id: collectionId,
          user_id: userId,
          name: input.name,
          description: input.description,
          sort_order: sortOrder,
          client_created_at: new Date().toISOString(),
        }),
      );
    },

    async update(collectionId, changes) {
      await run(() =>
        client
          .from('collections')
          .update({
            ...(changes.name !== undefined && { name: changes.name }),
            ...(changes.description !== undefined && { description: changes.description }),
            ...(changes.visibility !== undefined && { visibility: changes.visibility }),
            ...(changes.coverUserGameId !== undefined && {
              cover_user_game_id: changes.coverUserGameId,
            }),
          })
          .eq('id', collectionId),
      );
    },

    async trash(collectionId) {
      const { data } = await run(() =>
        client.rpc('trash_collection', { p_collection_id: collectionId }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },

    async addGame(collectionId, userGameId, entryId) {
      await run(() =>
        client.rpc('add_to_collection', {
          p_entry_id: entryId,
          p_collection_id: collectionId,
          p_user_game_id: userGameId,
        }),
      );
    },

    async removeGame(collectionId, userGameId) {
      const { data } = await run(() =>
        client.rpc('remove_from_collection', {
          p_collection_id: collectionId,
          p_user_game_id: userGameId,
        }),
      );
      return data ?? null;
    },

    async reorder(collectionId, userGameIds) {
      await run(() =>
        client.rpc('reorder_collection', {
          p_collection_id: collectionId,
          p_user_game_ids: userGameIds,
        }),
      );
    },

    async listWanted() {
      const { data } = await run(() =>
        client
          .from('collection_wanted')
          .select('id, collection_id, game_id, game:games(title, cover_url, first_release_on)')
          .order('created_at'),
      );
      return (data ?? []).map((row) => ({
        id: row.id,
        collectionId: row.collection_id,
        gameId: row.game_id,
        title: row.game.title,
        coverUrl: row.game.cover_url,
        year: row.game.first_release_on ? Number(row.game.first_release_on.slice(0, 4)) : null,
      }));
    },

    async addWanted(collectionId, gameId) {
      await run(() =>
        client
          .from('collection_wanted')
          .upsert(
            { collection_id: collectionId, game_id: gameId },
            { onConflict: 'collection_id,game_id', ignoreDuplicates: true },
          ),
      );
    },

    async removeWanted(id) {
      await run(() => client.from('collection_wanted').delete().eq('id', id));
    },
  };
}
