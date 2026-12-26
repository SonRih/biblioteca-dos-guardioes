import { z } from 'zod';

/**
 * Resultados das RPCs de estatística (doc 18 §6). O JSON vem do banco e é
 * validado aqui antes de chegar à UI. Números grandes chegam como number.
 */
const count = z.number().int().nonnegative();
const seconds = z.number().nonnegative();
const precision = z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']);

export const overviewSchema = z.object({
  library: z.object({
    total: count,
    by_status: z.record(z.string(), count),
    added_in_period: count,
  }),
  playtime: z.object({
    sessions_seconds: seconds,
    session_count: count,
    approx_seconds: seconds,
    lifetime_seconds: seconds.nullable(),
    declared_seconds: seconds.nullable(),
  }),
  completions: z.object({
    total: count,
    unique_games: count,
    first: count,
    replays: count,
    coop: count,
    outside: z.object({ unknown: count, partial: count }),
  }),
});
export type Overview = z.infer<typeof overviewSchema>;

export const playtimeSchema = z.object({
  bucket: z.enum(['day', 'week', 'month', 'year']),
  series: z.array(
    z.object({ start: z.string(), seconds, sessions: count, approx_seconds: seconds }),
  ),
  total_seconds: seconds,
  approx_seconds: seconds,
  session_count: count,
  avg_session_seconds: seconds,
  longest_session_seconds: seconds,
  by_weekday: z.array(z.object({ weekday: z.number().int().min(1).max(7), seconds })),
  by_hour: z.array(z.object({ hour: z.number().int().min(0).max(23), seconds })),
  sessions_without_start: count,
});
export type PlaytimeStats = z.infer<typeof playtimeSchema>;

export const completionsSchema = z.object({
  bucket: z.enum(['month', 'year']),
  series: z.array(
    z.object({
      start: z.string(),
      total: count,
      first: count,
      replays: count,
      coop: count,
      /** Soma do tempo para zerar das conclusões do mês (14.2C; nunca distribuído por dia). */
      duration_seconds: seconds.default(0),
      with_duration: count.default(0),
    }),
  ),
  total: count,
  unique_games: count,
  first: count,
  replays: count,
  by_kind: z.record(z.string(), count),
  by_mode: z.record(z.string(), count),
  by_platform: z.array(
    z.object({ platform_id: z.string().nullable(), name: z.string().nullable(), count }),
  ),
  avg_duration_seconds: seconds.nullable(),
  with_duration: count,
  /** Por dificuldade (14.3A, regra 32): chave sem maiúsculas e acentos; rótulo = grafia mais usada. */
  by_difficulty: z.array(z.object({ key: z.string(), label: z.string(), count })).default([]),
  without_difficulty: count.default(0),
  avg_rating: z.number().nullable(),
  outside: z.object({ unknown: count, partial: count, not_in_series: count }),
  companions: z.array(z.object({ name: z.string(), count, companion_id: z.string().nullish() })),
});
export type CompletionStats = z.infer<typeof completionsSchema>;

/** Conclusões por plataforma: o console específico ou a família (Fase 13B, ADR-067). */
export const completionPlatformsSchema = z.array(
  z.object({
    platform_id: z.string().nullable(),
    name: z.string().nullable(),
    count,
    /** Tempo para zerar somado (14.3D) e família/slug para o ícone genérico do console. */
    duration_seconds: seconds.default(0),
    with_duration: count.default(0),
    slug: z.string().nullish(),
    family: z.string().nullish(),
  }),
);

/** Anos lado a lado (14.3D, doc 18 regra 33): um cartão por ano; as sem data à parte. */
const yearCard = z.object({
  completions: count,
  games: count,
  duration_seconds: seconds,
  with_duration: count,
  coop: count,
  full: count,
});
export const completionYearsSchema = z.object({
  years: z.array(yearCard.extend({ year: z.number().int() })),
  undated: yearCard.nullable(),
});
export type CompletionYears = z.infer<typeof completionYearsSchema>;
export type CompletionPlatformDetail = 'specific' | 'family';
export type CompletionPlatforms = z.infer<typeof completionPlatformsSchema>;

export const DIMENSIONS = [
  'genre',
  'platform',
  'platform_family',
  'release_decade',
  'status',
  'tracking_mode',
] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export const MEASURES = ['games', 'played', 'completions', 'playtime'] as const;
export type Measure = (typeof MEASURES)[number];

export const distributionSchema = z.object({
  dimension: z.enum(DIMENSIONS),
  measure: z.enum(MEASURES),
  games: count,
  total: seconds,
  multi_membership: z.boolean(),
  items: z.array(
    z.object({
      key: z.string().nullable(),
      label: z.string().nullable(),
      value: seconds,
      games: count,
    }),
  ),
});
export type Distribution = z.infer<typeof distributionSchema>;

export const RANKINGS = [
  'top_games_by_time',
  'top_genres_by_time',
  'top_platforms_by_time',
  'top_companions',
  'most_replayed',
] as const;
export type RankingKind = (typeof RANKINGS)[number];

export const rankingSchema = z.object({
  kind: z.enum(RANKINGS),
  items: z.array(
    z.object({
      user_game_id: z.string().optional(),
      title: z.string().optional(),
      cover_url: z.string().nullable().optional(),
      key: z.string().nullable().optional(),
      label: z.string().nullable().optional(),
      name: z.string().optional(),
      value: seconds.optional(),
      count: count.optional(),
    }),
  ),
});
export type Ranking = z.infer<typeof rankingSchema>;

/**
 * "Total por jogo (lojas + sessões)" (Fase 13D, doc 18 regra 20): jogos jogados no período, cada
 * um com o total acumulado e a última vez jogado. Nunca são horas do período.
 */
export const gameTotalsSchema = z.object({
  games: count,
  total_seconds: seconds,
  items: z.array(
    z.object({
      user_game_id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      total_seconds: seconds,
      last_played_on: z.string().nullable(),
      reason: z.enum(['SESSION', 'INTERVAL', 'LAST_PLAYED']).nullable(),
    }),
  ),
});
export type GameTotals = z.infer<typeof gameTotalsSchema>;

export const backlogSchema = z.object({
  period: z.object({ from: z.string(), to: z.string() }),
  series: z.array(z.object({ at: z.string(), backlog: count })),
  backlog_now: count,
  backlog_avg_age_days: z.number().nullable(),
  paused: z.array(
    z.object({ reason: z.string().nullable(), count, avg_days: z.number().nullable() }),
  ),
  paused_games: z.array(
    z.object({
      user_game_id: z.string(),
      title: z.string(),
      reason: z.string().nullable(),
      since: z.string(),
    }),
  ),
  dropped: z.array(z.object({ month: z.string(), count })),
  funnel: z.object({ backlog: count, playing: count, completed: count }),
});
export type BacklogStats = z.infer<typeof backlogSchema>;

export const heatmapSchema = z.object({
  year: z.number().int(),
  days: z.array(
    z.object({
      date: z.string(),
      events: count,
      minutes: seconds.nullable(),
      by_type: z.record(z.string(), count),
      /** Jogos zerados no dia, de qualquer origem (14.2C): "Zerou Alan Wake". */
      completed: z.array(z.object({ user_game_id: z.string(), title: z.string() })).default([]),
    }),
  ),
  active_days: count,
  total_minutes: seconds,
  longest_streak: count,
  excluded: z.object({ imports: count, partial: count }),
});
export type Heatmap = z.infer<typeof heatmapSchema>;

/** A lista de jogos por trás de um número das conclusões (14.2C, doc 18 regra 31). */
export const COMPLETION_GAME_GROUPS = [
  'total',
  'first',
  'replays',
  'coop',
  'kind',
  'mode',
  'platform',
  'platform_family',
  'companion',
  'difficulty',
  'year',
] as const;
export type CompletionGameGroup = (typeof COMPLETION_GAME_GROUPS)[number];

export const completionGamesSchema = z.object({
  group: z.enum(COMPLETION_GAME_GROUPS),
  key: z.string().nullable(),
  completions: count,
  games: count,
  items: z.array(
    z.object({
      user_game_id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      count,
      last_on: z.string().nullable(),
    }),
  ),
});
export type CompletionGames = z.infer<typeof completionGamesSchema>;

const dated = z.object({ date: z.string().nullable(), precision: precision.optional() });

export const milestonesSchema = z.object({
  completion_counts: z.array(
    dated.extend({ number: count, title: z.string(), cover_url: z.string().nullable() }),
  ),
  first_coop: dated.extend({ title: z.string() }).nullable(),
  longest_session: z.object({ title: z.string(), date: z.string(), seconds }).nullable(),
  first_per_platform: z.array(
    z.object({ platform: z.string(), title: z.string(), date: z.string() }),
  ),
  game_milestones: z.array(dated.extend({ title: z.string(), moment: z.string().nullable() })),
});
export type Milestones = z.infer<typeof milestonesSchema>;

/**
 * `top_*` só conta tempo medido (sessões e integrações) e alimenta o estilo do ano. `year_*` é o que as
 * telas mostram (ADR-101): em cada jogo, o maior entre o tempo medido e o tempo até zerar no ano.
 */
export const yearRecapSchema = z
  .object({
    year: z.number().int(),
    overview: overviewSchema,
    previous: overviewSchema,
    completions: completionsSchema,
    playtime: playtimeSchema,
    top_games: rankingSchema.shape.items,
    top_genres: rankingSchema.shape.items,
    activity: heatmapSchema.omit({ days: true }),
    // Resposta guardada no aparelho antes da ADR-101 não traz estes três.
    year_games: rankingSchema.shape.items.optional(),
    year_genres: rankingSchema.shape.items.optional(),
    year_seconds: seconds.optional(),
  })
  .transform((recap) => ({
    ...recap,
    year_games: recap.year_games ?? recap.top_games,
    year_genres: recap.year_genres ?? recap.top_genres,
    year_seconds:
      recap.year_seconds ??
      recap.overview.playtime.sessions_seconds + recap.overview.playtime.approx_seconds,
  }));
export type YearRecap = z.infer<typeof yearRecapSchema>;
