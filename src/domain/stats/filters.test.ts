import { describe, expect, it } from 'vitest';

import { bucketFor, bucketsFor, parseStatsFilters, periodOf, queryOf } from './filters';

const params = (search: string) => new URLSearchParams(search);

describe('filtros de estatísticas na URL (doc 18 §3.1)', () => {
  it('lê período, filtros, importados e agrupamento', () => {
    const filters = parseStatsFilters(
      params('periodo=2025-03&plataforma=p-steam&status=ON_HOLD&importados=0&agrupar=week'),
    );
    const query = queryOf(filters, '2026-10-22');
    expect(query).toEqual({
      period: { from: '2025-03-01', to: '2025-03-31' },
      platformId: 'p-steam',
      genreId: null,
      status: 'ON_HOLD',
      trackingMode: null,
      includeImports: false,
    });
    expect(filters.agrupar).toBe('week');
  });

  it('valores inválidos viram o padrão em vez de quebrar a página', () => {
    const filters = parseStatsFilters(
      params('periodo=ontem&status=JOGANDO&agrupar=hora&modo=x&importados=talvez'),
    );
    expect(filters).toEqual({});
    expect(periodOf(filters, '2026-10-22')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(queryOf(filters, '2026-10-22').includeImports).toBe(true);
  });

  it('intervalo invertido ou incompleto cai no ano corrente; vida = sem período', () => {
    expect(
      periodOf(parseStatsFilters(params('periodo=intervalo&de=2026-05-01')), '2026-10-22'),
    ).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(periodOf(parseStatsFilters(params('periodo=vida')), '2026-10-22')).toBeNull();
  });

  it('agrupamentos respeitam os limites da ADR-043', () => {
    expect(bucketsFor(null)).toEqual(['month', 'year']);
    expect(bucketsFor({ from: '2026-01-01', to: '2026-12-31' })).toEqual([
      'day',
      'week',
      'month',
      'year',
    ]);
    expect(bucketsFor({ from: '2020-01-01', to: '2026-12-31' })).toEqual(['month', 'year']);
    expect(bucketFor({ from: '2026-03-01', to: '2026-03-31' })).toBe('day');
    expect(bucketFor({ from: '2026-01-01', to: '2026-12-31' })).toBe('month');
    expect(bucketFor(null)).toBe('year');
  });
});
