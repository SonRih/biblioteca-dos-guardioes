import type { PostgrestError } from '@supabase/supabase-js';

import { LibraryFailure, type RelatedGame } from '../../domain/library/types';
import type { LibraryPort } from '../../domain/ports/library-port';
import type { AppSupabaseClient } from './client';

export function toLibraryFailure(error: unknown): LibraryFailure {
  if (error instanceof LibraryFailure) {
    return error;
  }
  if (error instanceof TypeError) {
    return new LibraryFailure('network');
  }
  const { code } = (error ?? {}) as Partial<PostgrestError>;
  if (code === '23505') {
    return new LibraryFailure('already_in_library');
  }
  if (code === '23503' || code === 'P0002') {
    return new LibraryFailure('not_found');
  }
  if (code === '23514' || code === '22023' || code === '22P02') {
    return new LibraryFailure('invalid_input');
  }
  return new LibraryFailure('unknown');
}

async function run<R extends { error: unknown }>(operation: () => PromiseLike<R>): Promise<R> {
  let result: R;
  try {
    result = await operation();
  } catch (error) {
    throw toLibraryFailure(error);
  }
  if (result.error) {
    throw toLibraryFailure(result.error);
  }
  return result;
}

export function createSupabaseLibraryAdapter(client: AppSupabaseClient): LibraryPort {
  return {
    async searchGames(query) {
      const { data } = await run(() => client.rpc('search_games', { p_query: query, p_limit: 20 }));
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.title,
        firstRelease: { date: row.first_release_on, precision: row.first_release_precision },
        coverUrl: row.cover_url,
        trackingHint: row.tracking_hint,
        isManual: row.is_manual,
        userGameId: row.user_game_id,
        related: Array.isArray(row.related) ? (row.related as unknown as RelatedGame[]) : [],
      }));
    },

    async listPlatforms() {
      const { data } = await run(() =>
        client.from('platforms').select('id, slug, name').is('parent_id', null).order('sort_order'),
      );
      return data ?? [];
    },

    async listGenres() {
      const { data } = await run(() =>
        client.from('genres').select('id, slug, name').order('name'),
      );
      return data ?? [];
    },

    async createManualGame(gameId, input) {
      await run(() =>
        client.rpc('create_manual_game', {
          p_game_id: gameId,
          p_title: input.title,
          p_first_release_on: input.firstRelease.date ?? undefined,
          p_first_release_precision: input.firstRelease.precision,
          p_cover_url: input.coverUrl ?? undefined,
          p_banner_url: input.bannerUrl ?? undefined,
          p_tracking_hint: input.trackingHint ?? undefined,
          p_genre_ids: input.genreIds,
          p_platform_ids: input.platformIds,
          p_primary_genre_id: input.primaryGenreId ?? undefined,
        }),
      );
    },

    async addToLibrary(userGameId, completionId, input) {
      const { data } = await run(() =>
        client.rpc('add_to_library', {
          p_user_game_id: userGameId,
          p_game_id: input.gameId,
          p_status: input.status,
          p_hold_reason: input.holdReason ?? undefined,
          p_tracking_mode: input.trackingMode,
          p_platform_ids: input.platformIds,
          p_visibility: input.visibility ?? undefined,
          p_completion_id: completionId ?? undefined,
          p_completed_on: input.completion?.date ?? undefined,
          p_completed_precision: input.completion?.precision ?? 'UNKNOWN',
        }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data.id;
    },
  };
}
