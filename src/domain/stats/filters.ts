import { z } from 'zod';

import { TRACKING_MODES, USER_GAME_STATUSES } from '../library/types';
import { partialEnd, type Period } from './period';

/**
 * Filtros globais da área Estatísticas na URL (doc 18 §3.1, ADR-023).
 * `periodo`: "vida", "2024" (ano), "2024-03" (mês) ou "intervalo" com `de`/`ate`.
 * Valor inválido vira o padrão (o ano corrente) em vez de quebrar a página.
 */
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const statsFiltersSchema = z.object({
  periodo: z
    .union([
      z.literal('vida'),
      z.literal('intervalo'),
      z.string().regex(/^\d{4}$/),
      z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    ])
    .optional()
    .catch(undefined),
  de: date.optional().catch(undefined),
  ate: date.optional().catch(undefined),
  plataforma: z.string().max(64).optional().catch(undefined),
  genero: z.string().max(64).optional().catch(undefined),
  status: z.enum(USER_GAME_STATUSES).optional().catch(undefined),
  modo: z.enum(TRACKING_MODES).optional().catch(undefined),
  importados: z.enum(['0', '1']).optional().catch(undefined),
  comparar: z.enum(['0', '1']).optional().catch(undefined),
  /** Agrupamento da série de tempo; o padrão vem de `bucketFor`. */
  agrupar: z.enum(['day', 'week', 'month', 'year']).optional().catch(undefined),
});

export type StatsFilters = z.output<typeof statsFiltersSchema>;

export function parseStatsFilters(params: URLSearchParams): StatsFilters {
  return statsFiltersSchema.parse(Object.fromEntries(params.entries()));
}

/** Período efetivo dos filtros; nulo = toda a vida. Padrão: o ano corrente. */
export function periodOf(filters: StatsFilters, today: string): Period | null {
  const periodo = filters.periodo ?? today.slice(0, 4);
  if (periodo === 'vida') {
    return null;
  }
  if (periodo === 'intervalo') {
    if (filters.de && filters.ate && filters.de <= filters.ate) {
      return { from: filters.de, to: filters.ate };
    }
    return {
      from: `${today.slice(0, 4)}-01-01`,
      to: partialEnd(`${today.slice(0, 4)}-01-01`, 'YEAR'),
    };
  }
  if (periodo.length === 4) {
    return { from: `${periodo}-01-01`, to: partialEnd(`${periodo}-01-01`, 'YEAR') };
  }
  return { from: `${periodo}-01`, to: partialEnd(`${periodo}-01`, 'MONTH') };
}

/** Filtros comuns das RPCs (doc 18 §6). */
export interface StatsQuery {
  period: Period | null;
  platformId: string | null;
  genreId: string | null;
  status: (typeof USER_GAME_STATUSES)[number] | null;
  trackingMode: (typeof TRACKING_MODES)[number] | null;
  includeImports: boolean;
}

export function queryOf(filters: StatsFilters, today: string): StatsQuery {
  return {
    period: periodOf(filters, today),
    platformId: filters.plataforma ?? null,
    genreId: filters.genero ?? null,
    status: filters.status ?? null,
    trackingMode: filters.modo ?? null,
    includeImports: filters.importados !== '0',
  };
}

/** Bucket natural da série para o período: dia (mês), mês (ano), ano (vida/intervalos longos). */
export function bucketFor(period: Period | null): 'day' | 'week' | 'month' | 'year' {
  if (!period) {
    return 'year';
  }
  const days =
    (Date.parse(`${period.to}T00:00:00Z`) - Date.parse(`${period.from}T00:00:00Z`)) / 86_400_000 +
    1;
  if (days <= 62) {
    return 'day';
  }
  if (days <= 366 * 2) {
    return 'month';
  }
  return 'year';
}

/** Agrupamentos válidos da série de tempo para o período (limites da ADR-043 §4). */
export function bucketsFor(period: Period | null): ('day' | 'week' | 'month' | 'year')[] {
  if (!period) {
    return ['month', 'year'];
  }
  const days =
    (Date.parse(`${period.to}T00:00:00Z`) - Date.parse(`${period.from}T00:00:00Z`)) / 86_400_000 +
    1;
  return (['day', 'week', 'month', 'year'] as const).filter(
    (bucket) => (bucket !== 'day' || days <= 366) && (bucket !== 'week' || days <= 1100),
  );
}

/** Conclusões: mês até dois anos; ano para a vida toda e intervalos longos. */
export function completionBucket(query: StatsQuery): 'month' | 'year' {
  if (!query.period) {
    return 'year';
  }
  return Date.parse(query.period.to) - Date.parse(query.period.from) > 731 * 86_400_000
    ? 'year'
    : 'month';
}
