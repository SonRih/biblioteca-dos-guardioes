import { z } from 'zod';

import type { StatsPort } from '../../domain/ports/stats-port';
import type { StatsQuery } from '../../domain/stats/filters';
import { retrospectiveSchema } from '../../domain/stats/retrospective';
import { franchiseGameSchema, franchisesSchema } from '../../domain/stats/franchises';
import {
  backlogSchema,
  completionGamesSchema,
  completionPlatformsSchema,
  completionYearsSchema,
  completionsSchema,
  gameTotalsSchema,
  distributionSchema,
  heatmapSchema,
  milestonesSchema,
  overviewSchema,
  playtimeSchema,
  rankingSchema,
  yearRecapSchema,
} from '../../domain/stats/types';
import { LibraryFailure } from '../../domain/library/types';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

/** Parâmetros comuns (doc 18 §6); omitidos valem o padrão da RPC. */
function common(query: StatsQuery, userId?: string) {
  return {
    ...(userId && { p_user_id: userId }),
    ...(query.period && { p_from: query.period.from, p_to: query.period.to }),
    ...(query.platformId && { p_platform_id: query.platformId }),
    ...(query.genreId && { p_genre_id: query.genreId }),
    ...(query.status && { p_status: query.status }),
    ...(query.trackingMode && { p_tracking_mode: query.trackingMode }),
    p_include_imports: query.includeImports,
  };
}

/** JSON do banco → tipo do domínio; formato inesperado vira falha, não dado errado. */
function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new LibraryFailure('unknown', 'resposta de estatística inesperada');
  }
  return parsed.data;
}

export function createSupabaseStatsAdapter(client: AppSupabaseClient): StatsPort {
  return {
    async overview(query, userId) {
      const { data } = await run(() => client.rpc('stats_overview', common(query, userId)));
      return parse(overviewSchema, data);
    },
    async playtime(query, bucket, userId) {
      const { data } = await run(() =>
        client.rpc('stats_playtime', { p_bucket: bucket, ...common(query, userId) }),
      );
      return parse(playtimeSchema, data);
    },
    async completions(query, bucket, userId) {
      const { data } = await run(() =>
        client.rpc('stats_completions', { p_bucket: bucket, ...common(query, userId) }),
      );
      return parse(completionsSchema, data);
    },
    async completionPlatforms(query, detail, userId) {
      const { data } = await run(() =>
        client.rpc('stats_completions_platforms', { p_detail: detail, ...common(query, userId) }),
      );
      return parse(completionPlatformsSchema, data);
    },
    async completionYears(query, userId) {
      // Sem período: a faixa é a vida toda, ano a ano (os demais filtros valem).
      const args = common({ ...query, period: null }, userId);
      const { data } = await run(() => client.rpc('stats_completion_years', args));
      return parse(completionYearsSchema, data);
    },
    async completionGames(query, group, key, userId) {
      const { data } = await run(() =>
        client.rpc('stats_completion_games', {
          p_group: group,
          ...(key !== null && { p_key: key }),
          ...common(query, userId),
        }),
      );
      return parse(completionGamesSchema, data);
    },
    async distribution(query, dimension, measure, primaryGenreOnly = false) {
      const { data } = await run(() =>
        client.rpc('stats_distribution', {
          p_dimension: dimension,
          p_measure: measure,
          p_primary_genre_only: primaryGenreOnly,
          ...common(query),
        }),
      );
      return parse(distributionSchema, data);
    },
    async rankings(query, kind, limit = 10) {
      const { data } = await run(() =>
        client.rpc('stats_rankings', { p_kind: kind, p_limit: limit, ...common(query) }),
      );
      return parse(rankingSchema, data);
    },
    async gameTotals(query, limit = 50, userId) {
      const { data } = await run(() =>
        client.rpc('stats_game_totals', { p_limit: limit, ...common(query, userId) }),
      );
      return parse(gameTotalsSchema, data);
    },
    async backlog(query) {
      const { data } = await run(() =>
        client.rpc('stats_backlog', {
          ...(query.period && { p_from: query.period.from, p_to: query.period.to }),
          ...(query.platformId && { p_platform_id: query.platformId }),
          ...(query.genreId && { p_genre_id: query.genreId }),
          ...(query.trackingMode && { p_tracking_mode: query.trackingMode }),
        }),
      );
      return parse(backlogSchema, data);
    },
    async heatmap(year, includeImports, userId) {
      const { data } = await run(() =>
        client.rpc('activity_heatmap', {
          p_year: year,
          p_include_imports: includeImports,
          ...(userId && { p_user_id: userId }),
        }),
      );
      return parse(heatmapSchema, data);
    },
    async milestones() {
      const { data } = await run(() => client.rpc('journey_milestones', {}));
      return parse(milestonesSchema, data);
    },
    async yearRecap(year, userId) {
      const { data } = await run(() =>
        client.rpc('year_recap', { p_year: year, ...(userId && { p_user_id: userId }) }),
      );
      return parse(yearRecapSchema, data);
    },
    async franchises() {
      const { data } = await run(() => client.rpc('my_franchises'));
      return parse(franchisesSchema, data);
    },
    async franchiseGames(franchiseId) {
      const { data } = await run(() => client.rpc('franchise_games', { p_franchise: franchiseId }));
      return parse(franchiseGameSchema.array(), data);
    },
    async setFranchiseGame(franchiseId, game, inside) {
      await run(() =>
        client.rpc('set_franchise_game', {
          p_franchise: franchiseId,
          p_in: inside,
          p_igdb_game_id: game.igdbGameId === null ? undefined : Number(game.igdbGameId),
          p_game_id: game.gameId ?? undefined,
        }),
      );
    },
    async resetFranchise(franchiseId) {
      await run(() => client.rpc('reset_franchise', { p_franchise: franchiseId }));
    },
    async retrospective(year) {
      const { data } = await run(() => client.rpc('year_retrospective', { p_year: year }));
      // Capturas são privadas: troca o caminho do arquivo por uma URL assinada de 1 h.
      const raw = rawCaptures.safeParse(data);
      const rows = raw.success ? raw.data.captures.items : [];
      const paths = rows.map((row) => row.thumb_path ?? row.storage_path);
      const signed = new Map<string, string>();
      if (paths.length > 0) {
        const { data: urls } = await run(() =>
          client.storage.from(CAPTURE_BUCKET).createSignedUrls(paths, CAPTURE_URL_TTL_SECONDS),
        );
        for (const item of urls ?? []) {
          if (item.path && item.signedUrl) {
            signed.set(item.path, item.signedUrl);
          }
        }
      }
      const retro = parse(retrospectiveSchema, data);
      return {
        ...retro,
        captures: {
          ...retro.captures,
          items: retro.captures.items.map((item, index) => {
            const row = rows[index];
            return {
              ...item,
              url: row ? (signed.get(row.thumb_path ?? row.storage_path) ?? null) : null,
            };
          }),
        },
      };
    },
  };
}

const CAPTURE_BUCKET = 'captures';
const CAPTURE_URL_TTL_SECONDS = 3600;

/** Só os caminhos das capturas da retrospectiva, antes de virarem URL. */
const rawCaptures = z.object({
  captures: z.object({
    items: z.array(z.object({ storage_path: z.string(), thumb_path: z.string().nullable() })),
  }),
});
