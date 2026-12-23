import { LibraryFailure } from '../../domain/library/types';
import type { GameDetail, PlaytimeEntry } from '../../domain/game/types';
import type { GamePort } from '../../domain/ports/game-port';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

export function createSupabaseGameAdapter(client: AppSupabaseClient): GamePort {
  return {
    async getDetail(userGameId) {
      const [game, platforms, note, history, merges, playtime] = await Promise.all([
        run(() =>
          client
            .from('user_games')
            .select(
              'review, excluded_playtime_sources, forced_playtime_sources, game:games(summary, refs:game_external_refs(source, url), catalog_platforms:game_platforms(platform_id))',
            )
            .eq('id', userGameId)
            .is('deleted_at', null)
            .maybeSingle(),
        ),
        run(() =>
          client
            .from('user_game_platforms')
            .select('id, platform_id')
            .eq('user_game_id', userGameId)
            .is('deleted_at', null),
        ),
        run(() =>
          client
            .from('user_game_private_notes')
            .select('id, body')
            .eq('user_game_id', userGameId)
            .is('deleted_at', null)
            .maybeSingle(),
        ),
        run(() =>
          client
            .from('user_game_status_events')
            .select(
              'id, from_status, to_status, hold_reason, note, occurred_at, local_date, date_precision',
            )
            .eq('user_game_id', userGameId)
            .order('occurred_at', { ascending: false })
            .limit(100),
        ),
        run(() =>
          client
            .from('game_merges')
            .select('id, kind, from_game_id, to_game_id, merged_at, reverted_at')
            .eq('kept_user_game_id', userGameId)
            .order('merged_at', { ascending: false }),
        ),
        run(() => client.rpc('playtime_breakdown', { p_user_game_ids: [userGameId] })),
      ]);
      if (!game.data) {
        throw new LibraryFailure('not_found');
      }

      // Títulos dos jogos de origem (manuais do dono ou do catálogo, na troca).
      const fromIds = [...new Set((merges.data ?? []).map((merge) => merge.from_game_id))];
      const titles = new Map<string, string>();
      if (fromIds.length > 0) {
        const { data } = await run(() =>
          client.from('games').select('id, title').in('id', fromIds),
        );
        for (const row of data ?? []) {
          titles.set(row.id, row.title);
        }
      }

      const detail: GameDetail = {
        userGameId,
        summary: game.data.game.summary,
        // Só fontes que o app conhece; o link vai para a página do jogo na fonte (atribuição).
        externalLinks: game.data.game.refs.flatMap((ref) =>
          ref.source === 'IGDB' ? [{ source: 'IGDB' as const, url: ref.url }] : [],
        ),
        review: game.data.review,
        excludedSources: game.data.excluded_playtime_sources,
        forcedSources: game.data.forced_playtime_sources,
        platforms: (platforms.data ?? []).map((row) => ({
          id: row.id,
          platformId: row.platform_id,
        })),
        catalogPlatformIds: game.data.game.catalog_platforms.map((row) => row.platform_id),
        note: note.data ? { id: note.data.id, body: note.data.body } : null,
        history: (history.data ?? []).map((row) => ({
          id: row.id,
          fromStatus: row.from_status,
          toStatus: row.to_status,
          holdReason: row.hold_reason,
          note: row.note,
          occurredAt: row.occurred_at,
          localDate: row.local_date,
          datePrecision: row.date_precision,
        })),
        merges: (merges.data ?? []).map((row) => ({
          id: row.id,
          kind: row.kind === 'RELINK' ? ('RELINK' as const) : ('MERGE' as const),
          fromGameId: row.from_game_id,
          fromTitle: titles.get(row.from_game_id) ?? null,
          toGameId: row.to_game_id,
          mergedAt: row.merged_at,
          revertedAt: row.reverted_at,
        })),
        playtime: (playtime.data ?? []).map((row): PlaytimeEntry => ({
          source: row.source as PlaytimeEntry['source'],
          totalSeconds: row.total_seconds,
          asOf: row.as_of,
          included: row.included,
          autoExcluded: row.auto_excluded,
        })),
      };
      return detail;
    },

    async update(userGameId, changes) {
      await run(() =>
        client
          .from('user_games')
          .update({
            ...(changes.trackingMode !== undefined && { tracking_mode: changes.trackingMode }),
            ...(changes.visibility !== undefined && { visibility: changes.visibility }),
            ...(changes.rating !== undefined && { rating: changes.rating }),
            ...(changes.masterpiece !== undefined && { masterpiece: changes.masterpiece }),
            ...(changes.progressPercent !== undefined && {
              progress_percent: changes.progressPercent,
            }),
            ...(changes.review !== undefined && { review: changes.review }),
            ...(changes.excludedSources !== undefined && {
              excluded_playtime_sources: changes.excludedSources,
            }),
            ...(changes.forcedSources !== undefined && {
              forced_playtime_sources: changes.forcedSources,
            }),
          })
          .eq('id', userGameId),
      );
    },

    async saveNote(userGameId, noteId, body, exists) {
      await run(() =>
        exists
          ? client.from('user_game_private_notes').update({ body }).eq('id', noteId)
          : client
              .from('user_game_private_notes')
              .insert({ id: noteId, user_game_id: userGameId, body }),
      );
    },

    async addPlatform(userGameId, linkId, platformId) {
      await run(() =>
        client
          .from('user_game_platforms')
          .insert({ id: linkId, user_game_id: userGameId, platform_id: platformId }),
      );
    },

    async removePlatform(linkId) {
      const { data } = await run(() =>
        client.rpc('trash_item', { p_entity: 'user_game_platform', p_id: linkId }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },

    async setManualPlaytime(userGameId, snapshotId, totalSeconds) {
      await run(() =>
        client.rpc('set_manual_playtime', {
          p_user_game_id: userGameId,
          p_snapshot_id: snapshotId,
          p_total_seconds: totalSeconds,
        }),
      );
    },

    async mergeIntoCatalog(mergeId, fromGameId, toGameId, keepUserGameId) {
      await run(() =>
        client.rpc(
          'merge_game',
          keepUserGameId
            ? {
                p_merge_id: mergeId,
                p_from_game_id: fromGameId,
                p_to_game_id: toGameId,
                p_keep_user_game_id: keepUserGameId,
              }
            : { p_merge_id: mergeId, p_from_game_id: fromGameId, p_to_game_id: toGameId },
        ),
      );
    },

    async revertMerge(mergeId) {
      await run(() => client.rpc('revert_merge', { p_merge_id: mergeId }));
    },

    async relinkGame(relinkId, userGameId, toGameId) {
      await run(() =>
        client.rpc('relink_game', {
          p_relink_id: relinkId,
          p_user_game_id: userGameId,
          p_to_game_id: toGameId,
        }),
      );
    },
  };
}
