import { describe, expect, it } from 'vitest';

import { yearStyle } from './player-style';
import type { YearRecap } from './types';

/** Mesmos casos de `supabase/tests/database/340_bau_do_ano.test.sql`: o servidor escolhe os prêmios. */
function recap(
  total: number,
  coop: number,
  games: number,
  seconds: number,
  top: number | null,
  genres: number[],
): YearRecap {
  return {
    overview: {
      completions: { total, coop, unique_games: games },
      playtime: { sessions_seconds: seconds, approx_seconds: 0 },
    },
    top_games: top === null ? [] : [{ title: 'Jogo', value: top }],
    top_genres: genres.map((value, index) => ({ key: `g${String(index + 1)}`, value })),
  } as unknown as YearRecap;
}

describe('estilo do ano igual ao do servidor (ADR-091)', () => {
  it.each([
    [recap(4, 3, 4, 0, null, []), 'COMPANHEIRO'],
    [recap(2, 2, 2, 0, null, []), 'GUARDIAO'],
    [recap(1, 0, 1, 40000, 30000, [30000, 10000]), 'ESPECIALISTA'],
    [recap(1, 0, 1, 35999, 35999, [35999]), 'GUARDIAO'],
    [recap(14, 0, 14, 40000, 5000, [20000, 20000]), 'CONQUISTADOR'],
    [recap(2, 0, 2, 50000, 9000, [12000, 11000, 10000, 9000, 8000]), 'EXPLORADOR'],
    [recap(12, 6, 12, 0, null, []), 'COMPANHEIRO'],
  ])('caso %#', (input, style) => {
    expect(yearStyle(input)?.key).toBe(style);
  });
});
