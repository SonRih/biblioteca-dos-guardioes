import { describe, expect, it } from 'vitest';

import { overviewFixture } from '../testing/fake-stats';
import { chronicleSentences } from './sentences';

const empty = overviewFixture({
  library: { total: 5, by_status: {}, added_in_period: 0 },
  playtime: {
    sessions_seconds: 0,
    session_count: 0,
    approx_seconds: 0,
    lifetime_seconds: null,
    declared_seconds: null,
  },
  completions: {
    total: 0,
    unique_games: 0,
    first: 0,
    replays: 0,
    coop: 0,
    outside: { unknown: 0, partial: 0 },
  },
});

describe('crônica do Início (doc 18 §2)', () => {
  it('frases do mês e do ano, com co-op e o tempo aproximado somado', () => {
    expect(
      chronicleSentences(overviewFixture(), overviewFixture(), { month: 'outubro', year: 2026 }),
    ).toEqual([
      'Em outubro, você jogou 42 h em 25 sessões e zerou 3 jogos.',
      '3 jogos novos entraram na sua biblioteca este mês.',
      'Em 2026, você concluiu 3 jogos, 1 em co-op, e somou 42 h de jogo.',
    ]);
  });

  it('mês sem nada não vira cobrança; ano só com tempo', () => {
    const year = { ...empty, playtime: { ...empty.playtime, sessions_seconds: 7200 } };
    expect(chronicleSentences(empty, year, { month: 'outubro', year: 2026 })).toEqual([
      'Em 2026, você somou 2 h de jogo.',
    ]);
  });

  it('sem nenhum registro, nenhuma frase', () => {
    expect(chronicleSentences(empty, empty, { month: 'outubro', year: 2026 })).toEqual([]);
  });
});
