import { describe, expect, it } from 'vitest';

import {
  buildHallCards,
  buildHallTimeline,
  filterHall,
  groupHall,
  groupHallByYear,
  hallShelf,
  hallYears,
  sortHall,
  parseHallFilters,
  type HallGame,
} from './hall-of-fame';
import type { PartialDate } from '../library/types';

function game(
  id: string,
  title: string,
  dates: {
    on: PartialDate;
    mode?: 'SOLO' | 'COOP_LOCAL' | 'COOP_ONLINE';
    kind?: 'MAIN' | 'FULL' | 'CHALLENGE';
    platform?: string;
    duration?: number;
  }[],
): HallGame {
  return {
    userGameId: id,
    title,
    coverUrl: null,
    rating: null,
    highlight: null,
    completions: dates.map((item, index) => ({
      id: `${id}-${String(index)}`,
      completedOn: item.on,
      kind: item.kind ?? 'MAIN',
      mode: item.mode ?? 'SOLO',
      platformId: item.platform ?? null,
      durationSeconds: item.duration ?? null,
      rating: null,
      createdAt: `2026-01-0${String(index + 1)}T00:00:00Z`,
    })),
  };
}

const GAMES = [
  {
    ...game('gh', 'Green Hell', [
      { on: { date: '2024-06-12', precision: 'DAY' }, platform: 'p-steam', kind: 'FULL' },
    ]),
    rating: 9,
  },
  {
    ...game('alan', 'Alan Wake', [
      { on: { date: '2012-01-01', precision: 'YEAR' }, duration: 36000 },
      { on: { date: '2024-03-01', precision: 'MONTH' }, mode: 'COOP_ONLINE', duration: 50000 },
    ]),
    rating: 7,
  },
  game('batman', 'Batman: Arkham Origins', [{ on: { date: null, precision: 'UNKNOWN' } }]),
  game('jc3', 'Just Cause 3', [{ on: { date: '2016-01-01', precision: 'YEAR' } }]),
  game('vazio', 'Sem conclusões', []),
];

describe('Hall da Fama', () => {
  it('um card por jogo com conclusões, pela conclusão mais recente; sem data no fim', () => {
    const cards = buildHallCards(GAMES);
    expect(cards.map((card) => card.userGameId)).toEqual(['gh', 'alan', 'jc3', 'batman']);
  });

  it('conta conclusões e guarda primeira, última, tempo e modo da última', () => {
    const alan = buildHallCards(GAMES).find((card) => card.userGameId === 'alan');
    expect(alan).toMatchObject({
      count: 2,
      first: { date: '2012-01-01', precision: 'YEAR' },
      last: { date: '2024-03-01', precision: 'MONTH' },
      lastDurationSeconds: 50000,
      lastMode: 'COOP_ONLINE',
      modes: ['SOLO', 'COOP_ONLINE'],
      years: [2024, 2012],
    });
  });

  it('agrupa por ano da última conclusão e põe "Sem data" por último', () => {
    const groups = groupHallByYear(buildHallCards(GAMES));
    expect(
      groups.map((group) => [group.label, group.cards.map((card) => card.userGameId)]),
    ).toEqual([
      ['2024', ['gh', 'alan']],
      ['2016', ['jc3']],
      ['Sem data', ['batman']],
    ]);
  });

  it('filtra por ano de qualquer conclusão, plataforma e modo', () => {
    const cards = buildHallCards(GAMES);
    expect(filterHall(cards, { ano: '2012' }).map((card) => card.userGameId)).toEqual(['alan']);
    expect(filterHall(cards, { plataforma: 'p-steam' }).map((card) => card.userGameId)).toEqual([
      'gh',
    ]);
    expect(filterHall(cards, { modo: 'COOP_ONLINE' }).map((card) => card.userGameId)).toEqual([
      'alan',
    ]);
    expect(hallYears(cards)).toEqual([2024, 2016, 2012]);
  });

  it('filtra pelo tipo de qualquer conclusão', () => {
    const cards = buildHallCards(GAMES);
    expect(filterHall(cards, { tipo: 'FULL' }).map((card) => card.userGameId)).toEqual(['gh']);
    expect(filterHall(cards, { tipo: 'CHALLENGE' })).toEqual([]);
  });

  it('ordena por nota, tempo e replays, sem valor no fim e empate pela ordem recente', () => {
    const cards = buildHallCards(GAMES);
    const ids = (order: 'nota' | 'tempo' | 'replays') =>
      sortHall(cards, order).map((card) => card.userGameId);
    expect(ids('nota')).toEqual(['gh', 'alan', 'jc3', 'batman']);
    expect(ids('tempo')).toEqual(['alan', 'gh', 'jc3', 'batman']);
    expect(ids('replays')).toEqual(['alan', 'gh', 'jc3', 'batman']);
    expect(cards.find((card) => card.userGameId === 'alan')?.totalDurationSeconds).toBe(86000);
  });

  it('sem agrupamento, um grupo só na ordem pedida', () => {
    const groups = groupHall(sortHall(buildHallCards(GAMES), 'nota'), 'nenhum');
    expect(groups).toHaveLength(1);
    expect(groups[0]?.cards.map((card) => card.userGameId)).toEqual([
      'gh',
      'alan',
      'jc3',
      'batman',
    ]);
    expect(groupHall([], 'nenhum')).toEqual([]);
  });

  it('linha do tempo: conclusões em ordem, com capturas e momentos ligados a cada uma', () => {
    const base = { visibility: 'PRIVATE' as const, createdAt: '2026-01-01T00:00:00Z' };
    const completion = (id: string, date: string) => ({
      ...base,
      id,
      completedOn: { date, precision: 'DAY' as const },
      kind: 'MAIN' as const,
      mode: 'SOLO' as const,
      platformId: null,
      durationSeconds: null,
      rating: null,
      notes: null,
      participants: [],
    });
    const timeline = buildHallTimeline({
      completions: [completion('c2', '2024-03-01'), completion('c1', '2012-05-01')],
      captures: [
        {
          ...base,
          id: 'cap',
          caption: null,
          takenOn: { date: null, precision: 'UNKNOWN' },
          completionId: 'c2',
          momentId: null,
          width: null,
          height: null,
          url: null,
          thumbUrl: null,
        },
      ],
      moments: [
        {
          ...base,
          id: 'm',
          type: 'MOMENT',
          title: 'Final',
          body: null,
          occurredOn: { date: null, precision: 'UNKNOWN' },
          completionId: 'c1',
        },
        {
          ...base,
          id: 'solto',
          type: 'MOMENT',
          title: null,
          body: null,
          occurredOn: { date: null, precision: 'UNKNOWN' },
          completionId: null,
        },
      ],
    });
    expect(
      timeline.map((entry) => [
        entry.completion.id,
        entry.completion.isReplay,
        entry.captures.map((item) => item.id),
        entry.moments.map((item) => item.id),
      ]),
    ).toEqual([
      ['c1', false, [], ['m']],
      ['c2', true, ['cap'], []],
    ]);
  });

  it('estante: série anual vira prateleiras do ano mais recente ao mais antigo', () => {
    expect(
      hallShelf([
        { start: '2012-01-01', total: 1, first: 1, replays: 0, coop: 0 },
        { start: '2024-01-01', total: 3, first: 2, replays: 1, coop: 2 },
      ]),
    ).toEqual([
      { year: 2024, total: 3, first: 2, replays: 1, coop: 2 },
      { year: 2012, total: 1, first: 1, replays: 0, coop: 0 },
    ]);
  });

  it('filtros inválidos na URL viram "sem filtro"', () => {
    expect(parseHallFilters(new URLSearchParams('ano=20x4&modo=TRIO&plataforma=p-steam'))).toEqual({
      ano: undefined,
      modo: undefined,
      plataforma: 'p-steam',
    });
  });
});
