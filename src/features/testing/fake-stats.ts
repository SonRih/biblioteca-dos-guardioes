import type { GiftItem } from '../../domain/stats/gift';
import type { Retrospective } from '../../domain/stats/retrospective';
import type { Franchise, FranchiseGame } from '../../domain/stats/franchises';
import { vi } from 'vitest';

import type { StatsPort } from '../../domain/ports/stats-port';
import type {
  BacklogStats,
  CompletionStats,
  Distribution,
  Heatmap,
  Milestones,
  Overview,
  PlaytimeStats,
  Ranking,
  YearRecap,
} from '../../domain/stats/types';

export function overviewFixture(overrides: Partial<Overview> = {}): Overview {
  return {
    library: {
      total: 17,
      by_status: { PLAYING: 6, BACKLOG: 6, COMPLETED: 4, ON_HOLD: 1 },
      added_in_period: 3,
    },
    playtime: {
      sessions_seconds: 40 * 3600,
      session_count: 25,
      approx_seconds: 2 * 3600,
      lifetime_seconds: null,
      declared_seconds: null,
    },
    completions: {
      total: 3,
      unique_games: 3,
      first: 2,
      replays: 1,
      coop: 1,
      outside: { unknown: 1, partial: 1 },
    },
    ...overrides,
  };
}

export function playtimeFixture(overrides: Partial<PlaytimeStats> = {}): PlaytimeStats {
  return {
    bucket: 'month',
    series: [
      { start: '2026-01-01', seconds: 10 * 3600, sessions: 6, approx_seconds: 0 },
      { start: '2026-02-01', seconds: 30 * 3600, sessions: 19, approx_seconds: 7200 },
    ],
    total_seconds: 40 * 3600,
    approx_seconds: 7200,
    session_count: 25,
    avg_session_seconds: 5760,
    longest_session_seconds: 4 * 3600,
    by_weekday: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      seconds: weekday >= 6 ? 10 * 3600 : 4 * 3600,
    })),
    by_hour: [
      { hour: 21, seconds: 20 * 3600 },
      { hour: 23, seconds: 5 * 3600 },
    ],
    sessions_without_start: 20,
    ...overrides,
  };
}

export function completionsFixture(overrides: Partial<CompletionStats> = {}): CompletionStats {
  return {
    bucket: 'month',
    series: [
      {
        start: '2026-03-01',
        total: 2,
        first: 1,
        replays: 1,
        coop: 1,
        duration_seconds: 22_800,
        with_duration: 1,
      },
      {
        start: '2026-06-01',
        total: 1,
        first: 1,
        replays: 0,
        coop: 0,
        duration_seconds: 18_000,
        with_duration: 1,
      },
    ],
    total: 3,
    unique_games: 3,
    first: 2,
    replays: 1,
    by_kind: { MAIN: 2, FULL: 1 },
    by_mode: { SOLO: 2, COOP_ONLINE: 1 },
    by_platform: [{ platform_id: 'p-steam', name: 'Steam', count: 3 }],
    avg_duration_seconds: 20 * 3600,
    with_duration: 2,
    by_difficulty: [
      { key: 'normal', label: 'Normal', count: 2 },
      { key: 'dificil', label: 'Difícil', count: 1 },
    ],
    without_difficulty: 0,
    avg_rating: 8.5,
    outside: { unknown: 1, partial: 0, not_in_series: 0 },
    companions: [{ name: 'Bruno', count: 1, companion_id: 'c-bruno' }],
    ...overrides,
  };
}

export function distributionFixture(overrides: Partial<Distribution> = {}): Distribution {
  return {
    dimension: 'genre',
    measure: 'games',
    games: 4,
    total: 4,
    multi_membership: true,
    items: [
      { key: 'g-tiro', label: 'Tiro', value: 3, games: 3 },
      { key: 'g-aventura', label: 'Aventura', value: 2, games: 2 },
      { key: null, label: null, value: 1, games: 1 },
    ],
    ...overrides,
  };
}

export function heatmapFixture(overrides: Partial<Heatmap> = {}): Heatmap {
  return {
    year: 2026,
    days: [
      { date: '2026-01-05', events: 1, minutes: 90, by_type: { SESSION: 1 }, completed: [] },
      {
        date: '2026-01-06',
        events: 3,
        minutes: 120,
        by_type: { SESSION: 2, COMPLETION: 1 },
        completed: [{ user_game_id: 'ug-aw', title: 'Alan Wake' }],
      },
    ],
    active_days: 2,
    total_minutes: 210,
    longest_streak: 2,
    excluded: { imports: 4, partial: 1 },
    ...overrides,
  };
}

const backlog: BacklogStats = {
  period: { from: '2025-01-01', to: '2026-12-31' },
  series: [
    { at: '2026-01-31', backlog: 7 },
    { at: '2026-02-28', backlog: 6 },
  ],
  backlog_now: 6,
  backlog_avg_age_days: 120,
  paused: [{ reason: 'WAITING_GROUP', count: 1, avg_days: 40 }],
  paused_games: [
    {
      user_game_id: 'ug-bl2',
      title: 'Borderlands 2',
      reason: 'WAITING_GROUP',
      since: '2026-09-01',
    },
  ],
  dropped: [{ month: '2026-02-01', count: 1 }],
  funnel: { backlog: 10, playing: 8, completed: 4 },
};

const milestones: Milestones = {
  completion_counts: [
    { number: 1, title: 'Alan Wake', cover_url: null, date: '2012-01-01', precision: 'YEAR' },
  ],
  first_coop: { title: 'Alan Wake', date: '2024-03-01', precision: 'MONTH' },
  longest_session: { title: 'The Division 2', date: '2026-02-10', seconds: 4 * 3600 },
  first_per_platform: [{ platform: 'Steam', title: 'Alan Wake', date: '2012-05-01' }],
  game_milestones: [
    {
      title: 'Counter-Strike 2',
      moment: 'Cheguei a 15.000',
      date: '2026-09-01',
      precision: 'MONTH',
    },
  ],
};

export function rankingFixture(kind: Ranking['kind']): Ranking {
  return kind === 'top_games_by_time' || kind === 'most_replayed'
    ? {
        kind,
        items: [
          { user_game_id: 'ug-div2', title: 'The Division 2', cover_url: null, value: 30 * 3600 },
          { user_game_id: 'ug-cs2', title: 'Counter-Strike 2', cover_url: null, value: 10 * 3600 },
        ],
      }
    : kind === 'top_companions'
      ? { kind, items: [{ name: 'Bruno', count: 1 }] }
      : { kind, items: [{ key: 'k1', label: 'Tiro', value: 20 * 3600 }] };
}

/** StatsPort em memória com dados fixos; os testes trocam o retorno quando precisam. */
export function createFakeStats() {
  const stats = {
    overview: vi.fn<StatsPort['overview']>(() => Promise.resolve(overviewFixture())),
    playtime: vi.fn<StatsPort['playtime']>((_query, bucket) =>
      Promise.resolve(playtimeFixture({ bucket })),
    ),
    completions: vi.fn<StatsPort['completions']>((_query, bucket) =>
      Promise.resolve(completionsFixture({ bucket })),
    ),
    completionPlatforms: vi.fn<StatsPort['completionPlatforms']>((_query, detail) =>
      Promise.resolve(
        detail === 'family'
          ? [
              {
                platform_id: 'p-pc',
                name: 'PC',
                count: 3,
                duration_seconds: 0,
                with_duration: 0,
                family: 'pc',
              },
            ]
          : [
              {
                platform_id: 'p-steam',
                name: 'Steam',
                count: 3,
                duration_seconds: 20 * 3600,
                with_duration: 2,
                slug: 'steam',
                family: 'pc',
              },
              {
                platform_id: 'p-ps2',
                name: 'PS2',
                count: 2,
                duration_seconds: 15 * 3600,
                with_duration: 2,
                slug: 'ps2',
                family: 'playstation',
              },
              {
                platform_id: 'p-ds',
                name: 'DS',
                count: 1,
                duration_seconds: 0,
                with_duration: 0,
                slug: 'ds',
                family: 'nintendo',
              },
            ],
      ),
    ),
    completionYears: vi.fn<StatsPort['completionYears']>(() =>
      Promise.resolve({
        years: [
          {
            year: 2026,
            completions: 12,
            games: 11,
            duration_seconds: 90 * 3600,
            with_duration: 10,
            coop: 5,
            full: 2,
          },
          {
            year: 2025,
            completions: 30,
            games: 28,
            duration_seconds: 300 * 3600,
            with_duration: 25,
            coop: 12,
            full: 4,
          },
        ],
        undated: {
          completions: 3,
          games: 3,
          duration_seconds: 0,
          with_duration: 0,
          coop: 0,
          full: 0,
        },
      }),
    ),
    completionGames: vi.fn<StatsPort['completionGames']>((_query, group, key) =>
      Promise.resolve({
        group,
        key,
        completions: 2,
        games: 2,
        items: [
          {
            user_game_id: 'ug-aw',
            title: 'Alan Wake',
            cover_url: null,
            count: 1,
            last_on: '2026-01-31',
          },
          {
            user_game_id: 'ug-jc3',
            title: 'Just Cause 3',
            cover_url: null,
            count: 1,
            last_on: '2026-01-26',
          },
        ],
      }),
    ),
    distribution: vi.fn<StatsPort['distribution']>((_query, dimension, measure) =>
      Promise.resolve(distributionFixture({ dimension, measure })),
    ),
    rankings: vi.fn<StatsPort['rankings']>((_query, kind) => Promise.resolve(rankingFixture(kind))),
    gameTotals: vi.fn<StatsPort['gameTotals']>(() =>
      Promise.resolve({
        games: 2,
        total_seconds: 219_600,
        items: [
          {
            user_game_id: 'ug-bl2',
            title: 'Borderlands 2',
            cover_url: null,
            total_seconds: 172_800,
            last_played_on: '2026-12-01',
            reason: 'LAST_PLAYED' as const,
          },
          {
            user_game_id: 'ug-jc3',
            title: 'Just Cause 3',
            cover_url: null,
            total_seconds: 46_800,
            last_played_on: '2026-05-10',
            reason: 'SESSION' as const,
          },
        ],
      }),
    ),
    backlog: vi.fn<StatsPort['backlog']>(() => Promise.resolve(backlog)),
    heatmap: vi.fn<StatsPort['heatmap']>((year) => Promise.resolve(heatmapFixture({ year }))),
    milestones: vi.fn<StatsPort['milestones']>(() => Promise.resolve(milestones)),
    yearRecap: vi.fn<StatsPort['yearRecap']>((year): Promise<YearRecap> =>
      Promise.resolve({
        year,
        overview: overviewFixture(),
        previous: overviewFixture({
          completions: { ...overviewFixture().completions, total: 1 },
        }),
        completions: completionsFixture(),
        playtime: playtimeFixture(),
        top_games: rankingFixture('top_games_by_time').items,
        top_genres: rankingFixture('top_genres_by_time').items,
        year_games: rankingFixture('top_games_by_time').items,
        year_genres: rankingFixture('top_genres_by_time').items,
        year_seconds:
          overviewFixture().playtime.sessions_seconds + overviewFixture().playtime.approx_seconds,
        activity: {
          year,
          active_days: 40,
          total_minutes: 3000,
          longest_streak: 5,
          excluded: { imports: 0, partial: 2 },
        },
      }),
    ),
    franchises: vi.fn<StatsPort['franchises']>(() => Promise.resolve(franchisesFixture())),
    franchiseGames: vi.fn<StatsPort['franchiseGames']>(() =>
      Promise.resolve(franchiseGamesFixture()),
    ),
    setFranchiseGame: vi.fn<StatsPort['setFranchiseGame']>(() => Promise.resolve()),
    resetFranchise: vi.fn<StatsPort['resetFranchise']>(() => Promise.resolve()),
    retrospective: vi.fn<StatsPort['retrospective']>((year): Promise<Retrospective> =>
      Promise.resolve(retrospectiveFixture(year)),
    ),
  } satisfies StatsPort;
  return { stats };
}

/** Retrospectiva de exemplo (ADR-087): presente aberto, elegível e ainda não resgatado. */
function giftItem(
  tier: number,
  type: GiftItem['type'],
  name: string,
  assetRef: string | null,
): GiftItem {
  return {
    id: `g-${name}`,
    key: name,
    type,
    name,
    asset_ref: assetRef,
    rarity: null,
    tier,
    owned: false,
  };
}

export function retrospectiveFixture(
  year: number,
  overrides: Partial<Retrospective> = {},
): Retrospective {
  return {
    recap: {
      year,
      overview: overviewFixture(),
      previous: overviewFixture(),
      completions: completionsFixture(),
      playtime: playtimeFixture(),
      top_games: rankingFixture('top_games_by_time').items,
      top_genres: rankingFixture('top_genres_by_time').items,
      year_games: rankingFixture('top_games_by_time').items,
      year_genres: rankingFixture('top_genres_by_time').items,
      year_seconds:
        overviewFixture().playtime.sessions_seconds + overviewFixture().playtime.approx_seconds,
      activity: {
        year,
        active_days: 40,
        total_minutes: 3000,
        longest_streak: 5,
        excluded: { imports: 0, partial: 0 },
      },
    },
    longest_completion: {
      user_game_id: 'ug-rdr2',
      title: 'Red Dead Redemption 2',
      cover_url: null,
      seconds: 60 * 3600,
      completed_on: `${String(year)}-08-10`,
    },
    longest_open_ended: {
      user_game_id: 'ug-gta',
      title: 'GTA Online',
      cover_url: null,
      value: 20 * 3600,
    },
    best_rated: [
      { user_game_id: 'ug-mafia', title: 'Mafia', cover_url: null, rating: 10, masterpiece: true },
      {
        user_game_id: 'ug-alan',
        title: 'Alan Wake',
        cover_url: null,
        rating: 9,
        masterpiece: false,
      },
    ],
    captures: {
      total: 12,
      items: [
        {
          id: 'cap-1',
          caption: 'Pôr do sol',
          title: 'Red Dead Redemption 2',
          taken_on: `${String(year)}-08-01`,
          url: null,
        },
      ],
    },
    gift: {
      year,
      opens_on: `${String(year)}-12-15`,
      closes_on: `${String(year + 1)}-01-31`,
      window_open: true,
      eligible: true,
      claimed: false,
      style: 'ESPECIALISTA',
      tier: 2,
      tier_goals: [0, 3, 5, 7],
      goals: [
        { key: 'GAMES_3', kind: 'PLAY', value: 3, target: 3, done: true },
        { key: 'GAMES_10', kind: 'PLAY', value: 3, target: 10, done: false },
        { key: 'HOURS_50', kind: 'PLAY', value: 96, target: 50, done: true },
        { key: 'HOURS_150', kind: 'PLAY', value: 96, target: 150, done: false },
        { key: 'SESSIONS_10', kind: 'LOG', value: 4, target: 10, done: false },
        { key: 'RATINGS_3', kind: 'LOG', value: 3, target: 3, done: true },
        { key: 'MOMENTS_3', kind: 'LOG', value: 1, target: 3, done: false },
        { key: 'CAPTURES_3', kind: 'LOG', value: 0, target: 3, done: false },
      ],
      items: [
        giftItem(1, 'TITLE', 'Especialista de 2026', null),
        giftItem(2, 'AVATAR_BORDER', 'Moldura Mostrador Solar 2026', 'border-2026-especialista'),
      ],
      locked: [
        giftItem(3, 'PROFILE_BANNER', 'Banner Grande Ampulheta 2026', 'banner-2026-especialista'),
        giftItem(4, 'AVATAR_BORDER', 'Moldura Eclipse 2026', 'border-retro-2026'),
      ],
    },
    ...overrides,
  };
}

/** Os jogos de Dead Rising: um zerado, um na fila e um que a pessoa não tem (ADR-110). */
export function franchiseGamesFixture(): FranchiseGame[] {
  const base = {
    cover_url: null,
    banner_url: null,
    genres: ['Ação', 'Aventura'],
    platforms: ['PC', 'Xbox 360'],
    developers: ['Capcom'],
    publishers: ['Capcom'],
    summary: null,
    user_game_id: null,
    own_title: null,
    status: null,
    completed: false,
    wished: false,
    game_id: null,
    added: false,
    hidden: false,
  };
  return [
    {
      ...base,
      igdb_game_id: '1',
      title: 'Dead Rising',
      release_year: 2006,
      released_on: '2006-08-08',
      user_game_id: 'ug-dr1',
      own_title: 'Dead Rising',
      status: 'COMPLETED',
      completed: true,
    },
    {
      ...base,
      igdb_game_id: '2',
      title: 'Dead Rising 2',
      release_year: 2010,
      released_on: '2010-09-24',
      user_game_id: 'ug-dr2',
      own_title: 'Dead Rising 2: Deluxe Edition',
      status: 'BACKLOG',
    },
    {
      ...base,
      igdb_game_id: '3',
      title: 'Dead Rising 3',
      release_year: 2013,
      released_on: '2013-11-22',
      summary: 'An open world zombie game.',
    },
  ];
}

/** Duas franquias de exemplo (ADR-088): uma com lista do IGDB, outra só com o jogo do usuário. */
export function franchisesFixture(): Franchise[] {
  return [
    {
      id: 'f-dr',
      name: 'Dead Rising',
      kind: 'FRANCHISE',
      publishers: ['Capcom'],
      edited: false,
      members: [
        {
          igdb_game_id: '1',
          title: 'Dead Rising',
          release_year: 2006,
          cover_url: null,
          user_game_id: 'ug-dr1',
          status: 'COMPLETED',
          completed: true,
        },
        {
          igdb_game_id: '2',
          title: 'Dead Rising 2',
          release_year: 2010,
          cover_url: null,
          user_game_id: 'ug-dr2',
          status: 'BACKLOG',
          completed: false,
        },
        {
          igdb_game_id: '3',
          title: 'Dead Rising 4',
          release_year: 2016,
          cover_url: null,
          user_game_id: null,
          status: null,
          completed: false,
        },
      ],
    },
    {
      id: 'f-ac',
      name: "Assassin's Creed",
      kind: 'FRANCHISE',
      publishers: ['Ubisoft'],
      edited: false,
      members: [
        {
          igdb_game_id: '10',
          title: "Assassin's Creed Unity",
          release_year: 2014,
          cover_url: null,
          user_game_id: 'ug-acu',
          status: 'COMPLETED',
          completed: true,
        },
      ],
    },
  ];
}
