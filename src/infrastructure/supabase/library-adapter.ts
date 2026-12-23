import type { PostgrestError } from '@supabase/supabase-js';

import { LibraryFailure, type Platform, type RelatedGame } from '../../domain/library/types';
import type { LibraryItem } from '../../domain/library/library';
import type { LibraryPort } from '../../domain/ports/library-port';
import { isNetworkFailure } from '../offline/network';
import type { AppSupabaseClient } from './client';

/** Biblioteca em páginas de 500 (14.3C); 40 páginas = 20 mil jogos, muito além do esperado. */
const LIBRARY_PAGE = 500;
const LIBRARY_MAX_PAGES = 40;

export function toLibraryFailure(error: unknown): LibraryFailure {
  if (error instanceof LibraryFailure) {
    return error;
  }
  if (error instanceof TypeError) {
    return new LibraryFailure('network');
  }
  const { code, message } = (error ?? {}) as Partial<PostgrestError>;
  // supabase-js devolve a falha de rede como erro comum, não como exceção.
  if (!code && typeof message === 'string' && isNetworkFailure(error)) {
    return new LibraryFailure('network');
  }
  if (code === '23505') {
    return new LibraryFailure('already_in_library');
  }
  if (code === '23503' || code === 'P0002') {
    return new LibraryFailure('not_found');
  }
  if (code === '23514' || code === '22023' || code === '22P02') {
    return new LibraryFailure('invalid_input');
  }
  if (code === '42501') {
    return new LibraryFailure('forbidden');
  }
  if (code === 'P0001') {
    return new LibraryFailure('rejected');
  }
  return new LibraryFailure('unknown');
}

export async function run<R extends { error: unknown }>(
  operation: () => PromiseLike<R>,
): Promise<R> {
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
  const libraryPage = async (after?: { created_at: string; user_game_id: string }) =>
    (
      await run(() =>
        client.rpc('my_library', {
          p_limit: LIBRARY_PAGE,
          ...(after && { p_after_created_at: after.created_at, p_after_id: after.user_game_id }),
        }),
      )
    ).data;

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
        client
          .from('platforms')
          .select('id, slug, name, kind, parent_id, owner_user_id')
          .order('sort_order')
          .order('name'),
      );
      return (data ?? []).map((row): Platform => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        kind: row.kind,
        parentId: row.parent_id,
        custom: row.owner_user_id !== null,
      }));
    },

    async createCustomPlatform(id, name) {
      const { data } = await run(() =>
        client.rpc('create_custom_platform', { p_id: id, p_name: name }),
      );
      if (typeof data !== 'string') {
        throw new LibraryFailure('unknown');
      }
      return data;
    },

    async renameCustomPlatform(id, name) {
      await run(() => client.rpc('rename_custom_platform', { p_id: id, p_name: name }));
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

    async listMyLibrary() {
      // Páginas de até 500 (14.3C): o PostgREST corta respostas em 1.000 linhas, e nenhuma tela pede
      // mais de 500 de uma vez. A próxima página começa depois da última (created_at, id).
      const rows: NonNullable<Awaited<ReturnType<typeof libraryPage>>> = [];
      let after: { created_at: string; user_game_id: string } | undefined;
      for (let page = 0; page < LIBRARY_MAX_PAGES; page += 1) {
        const data = (await libraryPage(after)) ?? [];
        rows.push(...data);
        after = data.length === LIBRARY_PAGE ? data[data.length - 1] : undefined;
        if (!after) break;
      }
      return rows.map((row): LibraryItem => ({
        userGameId: row.user_game_id,
        gameId: row.game_id,
        title: row.title,
        coverUrl: row.cover_url,
        bannerUrl: row.banner_url,
        firstRelease: { date: row.first_release_on, precision: row.first_release_precision },
        isManual: row.is_manual,
        status: row.status,
        holdReason: row.hold_reason,
        statusNote: row.status_note,
        statusChangedAt: row.status_changed_at,
        trackingMode: row.tracking_mode,
        featuredSlot: row.featured_slot,
        favorite: row.favorite,
        rating: row.rating,
        completionRatingAvg: row.completion_rating_avg,
        completionRatingCount: row.completion_rating_count,
        progressPercent: row.progress_percent,
        visibility: row.visibility,
        platformIds: row.platform_ids,
        genreIds: row.genre_ids,
        completionCount: row.completion_count,
        playtimeSeconds: row.playtime_seconds,
        lastSessionOn: row.last_session_on,
        lastActivityAt: row.last_activity_at,
        createdAt: row.created_at,
        lastCompletedOn: row.last_completed_on,
        masterpiece: row.masterpiece,
      }));
    },

    async setStatus(userGameId, eventId, status, holdReason, when) {
      await run(() =>
        client.rpc('set_status', {
          p_user_game_id: userGameId,
          p_status: status,
          p_event_id: eventId,
          p_hold_reason: holdReason ?? undefined,
          p_local_date: when?.date ?? undefined,
          p_date_precision: when?.precision ?? 'DAY',
        }),
      );
    },

    async completeGame(userGameId, completionId, completedOn) {
      await run(() =>
        client.rpc('complete_game', {
          p_user_game_id: userGameId,
          p_completion_id: completionId,
          p_date_precision: completedOn.precision,
          p_completed_on: completedOn.date ?? undefined,
        }),
      );
    },

    async setFavorite(userGameId, favorite) {
      await run(() => client.from('user_games').update({ favorite }).eq('id', userGameId));
    },

    async setGamesVisibility(userGameIds, visibility) {
      let changed = 0;
      // O servidor aceita até 500 por chamada.
      for (let start = 0; start < userGameIds.length; start += 500) {
        const { data } = await run(() =>
          client.rpc('set_games_visibility', {
            p_user_game_ids: userGameIds.slice(start, start + 500),
            p_visibility: visibility,
          }),
        );
        changed += typeof data === 'number' ? data : 0;
      }
      return changed;
    },

    async setFeatured(userGameId, slot) {
      // Sem p_slot (padrão nulo) o jogo sai dos destaques.
      await run(() =>
        client.rpc(
          'set_featured',
          slot === null
            ? { p_user_game_id: userGameId }
            : { p_user_game_id: userGameId, p_slot: slot },
        ),
      );
    },

    async trash(userGameId) {
      const { data } = await run(() =>
        client.rpc('trash_item', { p_entity: 'user_game', p_id: userGameId }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },
  };
}
