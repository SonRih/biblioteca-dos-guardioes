import { skipToken, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';

import {
  parseStatsFilters,
  queryOf,
  type StatsFilters,
  type StatsQuery,
} from '../../domain/stats/filters';
import { previousPeriod } from '../../domain/stats/period';
import type {
  CompletionGameGroup,
  Dimension,
  Measure,
  RankingKind,
} from '../../domain/stats/types';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { useUserClock } from '../journey/use-journey';

/**
 * Chave do doc 18 §7.5: ['stats', viewerId, userId, rpc, params]. Mutações da
 * jornada e da biblioteca invalidam ['stats', viewerId].
 */
export const statsKey = (viewerId: string, userId: string | null, rpc: string, params: unknown) =>
  ['stats', viewerId, userId ?? viewerId, rpc, params] as const;

/** Estatísticas mudam pouco entre cliques; o banco é a verdade. */
const STALE = 60_000;

/** Filtros da URL + período efetivo (padrão: ano corrente no fuso do usuário). */
export function useStatsFilters() {
  const [params, setParams] = useSearchParams();
  const { today } = useUserClock();
  const filters = parseStatsFilters(params);
  const query = queryOf(filters, today);
  const setFilters = (changes: Partial<StatsFilters>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (!value) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    setParams(next, { replace: true });
  };
  return { filters, query, setFilters, today, compare: filters.comparar === '1' };
}

/** Mesma consulta no período anterior equivalente (comparativo). */
export function previousQuery(query: StatsQuery): StatsQuery | null {
  return query.period ? { ...query, period: previousPeriod(query.period) } : null;
}

export function useOverview(query: StatsQuery | null, userId: string | null = null) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, userId, 'overview', query),
    queryFn: query ? () => stats.overview(query, userId ?? undefined) : skipToken,
    staleTime: STALE,
  });
}

export function usePlaytimeStats(query: StatsQuery, bucket: 'day' | 'week' | 'month' | 'year') {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'playtime', { query, bucket }),
    queryFn: () => stats.playtime(query, bucket),
    staleTime: STALE,
  });
}

export function useCompletionPlatforms(query: StatsQuery | null, detail: 'specific' | 'family') {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'completion-platforms', { query, detail }),
    queryFn: query ? () => stats.completionPlatforms(query, detail) : skipToken,
    staleTime: STALE,
  });
}

/** Anos lado a lado (14.3D): a vida toda com os filtros da página (o período não se aplica). */
export function useCompletionYears(query: StatsQuery | null) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'completion-years', {
      query: query && { ...query, period: null },
    }),
    queryFn: query ? () => stats.completionYears(query) : skipToken,
    staleTime: STALE,
  });
}

export function useCompletionStats(query: StatsQuery | null, bucket: 'month' | 'year') {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'completions', { query, bucket }),
    queryFn: query ? () => stats.completions(query, bucket) : skipToken,
    staleTime: STALE,
  });
}

export function useDistribution(
  query: StatsQuery,
  dimension: Dimension,
  measure: Measure,
  primaryGenreOnly = false,
) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'distribution', {
      query,
      dimension,
      measure,
      primaryGenreOnly,
    }),
    queryFn: () => stats.distribution(query, dimension, measure, primaryGenreOnly),
    staleTime: STALE,
  });
}

export function useRanking(query: StatsQuery, kind: RankingKind, limit = 10) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'rankings', { query, kind, limit }),
    queryFn: () => stats.rankings(query, kind, limit),
    staleTime: STALE,
  });
}

export function useGameTotals(query: StatsQuery, enabled = true) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'game-totals', { query }),
    queryFn: enabled ? () => stats.gameTotals(query, 50) : skipToken,
    staleTime: STALE,
  });
}

export function useBacklogStats(query: StatsQuery) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'backlog', query),
    queryFn: () => stats.backlog(query),
    staleTime: STALE,
  });
}

export function useCompletionGames(
  query: StatsQuery,
  group: CompletionGameGroup,
  key: string | null,
  enabled = true,
) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'completion-games', { query, group, key }),
    queryFn: enabled ? () => stats.completionGames(query, group, key) : skipToken,
    staleTime: STALE,
  });
}

export function useHeatmap(year: number, includeImports: boolean, userId: string | null = null) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, userId, 'heatmap', { year, includeImports }),
    queryFn: () => stats.heatmap(year, includeImports, userId ?? undefined),
    staleTime: STALE,
  });
}

export function useMilestones() {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'milestones', null),
    queryFn: () => stats.milestones(),
    staleTime: STALE,
  });
}

export function useYearRecap(year: number) {
  const { stats } = useDependencies();
  const viewer = useCurrentUserId();
  return useQuery({
    queryKey: statsKey(viewer, null, 'year_recap', year),
    queryFn: () => stats.yearRecap(year),
    staleTime: STALE,
  });
}
