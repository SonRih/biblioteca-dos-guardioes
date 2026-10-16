import { describe, expect, it } from 'vitest';

import { numberCompletions } from '../journey/completions';
import type { PartialDate } from '../library/types';
import { bucketFor, parseStatsFilters, periodOf, queryOf } from './filters';
import { fitsPeriod, localDateOf, overlapsPeriod, partialEnd, previousPeriod } from './period';

/**
 * Testes dourados (doc 18 §8), lado do cliente: as mesmas regras de
 * supabase/tests/database/180_estatisticas_dourados.test.sql que o cliente
 * também aplica (período, data parcial, ordinal, fuso). Os casos que só
 * existem no banco (fusão, lixeira, importação, visibilidade) ficam lá.
 */
const YEAR_2024 = { from: '2024-01-01', to: '2024-12-31' };
const MARCH_2024 = { from: '2024-03-01', to: '2024-03-31' };

describe('dourado 1 — conclusão retroativa', () => {
  it('conta no ano do fato, não no do registro', () => {
    expect(fitsPeriod('2024-06-12', 'DAY', YEAR_2024)).toBe(true);
    expect(fitsPeriod('2024-06-12', 'DAY', { from: '2026-01-01', to: '2026-12-31' })).toBe(false);
  });
});

describe('dourado 2 — precisões', () => {
  it('fim do período coberto por cada precisão', () => {
    expect(partialEnd('2024-02-01', 'MONTH')).toBe('2024-02-29');
    expect(partialEnd('2024-01-01', 'YEAR')).toBe('2024-12-31');
    expect(partialEnd('2024-06-12', 'DAY')).toBe('2024-06-12');
  });

  it('ano: DAY, MONTH e YEAR entram; UNKNOWN só na vida toda', () => {
    expect(fitsPeriod('2024-03-01', 'MONTH', YEAR_2024)).toBe(true);
    expect(fitsPeriod('2024-01-01', 'YEAR', YEAR_2024)).toBe(true);
    expect(fitsPeriod(null, 'UNKNOWN', YEAR_2024)).toBe(false);
    expect(fitsPeriod(null, 'UNKNOWN', null)).toBe(true);
  });

  it('mês: a de "2024" fica de fora e é contada como parcial', () => {
    expect(fitsPeriod('2024-01-01', 'YEAR', MARCH_2024)).toBe(false);
    expect(overlapsPeriod('2024-01-01', 'YEAR', MARCH_2024)).toBe(true);
    expect(overlapsPeriod('2023-01-01', 'YEAR', MARCH_2024)).toBe(false);
  });
});

describe('dourado 3 — replay e conclusão antiga cadastrada depois', () => {
  const at = (date: string | null, precision: PartialDate['precision'], createdAt: string) => ({
    completedOn: { date, precision },
    createdAt,
  });

  it('a mais antiga passa a ser a primeira, mesmo cadastrada por último', () => {
    const before = numberCompletions([at('2024-03-01', 'MONTH', '2024-03-20T00:00:00Z')]);
    expect(before[0]?.ordinal).toBe(1);
    const after = numberCompletions([
      at('2024-03-01', 'MONTH', '2024-03-20T00:00:00Z'),
      at('2012-01-01', 'YEAR', '2026-10-01T00:00:00Z'),
    ]);
    expect(after.map((item) => [item.completedOn.date, item.ordinal])).toEqual([
      ['2012-01-01', 1],
      ['2024-03-01', 2],
    ]);
  });

  it('"2024" (só o ano) vem antes de março de 2024, como no SQL', () => {
    const numbered = numberCompletions([
      at('2024-03-01', 'MONTH', '2026-01-01T00:00:00Z'),
      at('2024-01-01', 'YEAR', '2026-01-02T00:00:00Z'),
      at(null, 'UNKNOWN', '2026-01-03T00:00:00Z'),
    ]);
    expect(numbered.map((item) => item.completedOn.precision)).toEqual([
      'YEAR',
      'MONTH',
      'UNKNOWN',
    ]);
  });
});

describe('dourado 4 — sessão às 23h30 em fusos diferentes', () => {
  it('a data local depende do fuso gravado na sessão', () => {
    expect(localDateOf(new Date('2024-06-01T02:30:00Z'), 'America/Sao_Paulo')).toBe('2024-05-31');
    expect(localDateOf(new Date('2024-06-01T14:30:00Z'), 'Asia/Tokyo')).toBe('2024-06-01');
  });
});

describe('filtros da área Estatísticas', () => {
  const today = '2026-10-15';

  it('padrão: o ano corrente; "vida" = sem período', () => {
    expect(periodOf(parseStatsFilters(new URLSearchParams()), today)).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(periodOf(parseStatsFilters(new URLSearchParams('periodo=vida')), today)).toBeNull();
    expect(periodOf(parseStatsFilters(new URLSearchParams('periodo=2024-02')), today)).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    });
  });

  it('valores inválidos viram o padrão; importados ligado por padrão', () => {
    const query = queryOf(
      parseStatsFilters(new URLSearchParams('periodo=ontem&status=X&importados=0')),
      today,
    );
    expect(query).toEqual({
      period: { from: '2026-01-01', to: '2026-12-31' },
      platformId: null,
      genreId: null,
      status: null,
      trackingMode: null,
      includeImports: false,
    });
  });

  it('comparativo: ano, mês e intervalo anteriores equivalentes', () => {
    expect(previousPeriod({ from: '2026-01-01', to: '2026-12-31' })).toEqual({
      from: '2025-01-01',
      to: '2025-12-31',
    });
    expect(previousPeriod({ from: '2024-03-01', to: '2024-03-31' })).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    });
    expect(previousPeriod({ from: '2026-10-01', to: '2026-10-10' })).toEqual({
      from: '2026-09-21',
      to: '2026-09-30',
    });
  });

  it('bucket natural da série', () => {
    expect(bucketFor(MARCH_2024)).toBe('day');
    expect(bucketFor(YEAR_2024)).toBe('month');
    expect(bucketFor(null)).toBe('year');
  });
});
