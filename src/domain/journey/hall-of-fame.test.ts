import { describe, expect, it } from 'vitest';

import {
  buildHallCards,
  filterHall,
  groupHallByYear,
  hallYears,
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
      mode: item.mode ?? 'SOLO',
      platformId: item.platform ?? null,
      durationSeconds: item.duration ?? null,
      rating: null,
      createdAt: `2026-01-0${String(index + 1)}T00:00:00Z`,
    })),
  };
}

const GAMES = [
  game('gh', 'Green Hell', [{ on: { date: '2024-06-12', precision: 'DAY' }, platform: 'p-steam' }]),
  game('alan', 'Alan Wake', [
    { on: { date: '2012-01-01', precision: 'YEAR' }, duration: 36000 },
    { on: { date: '2024-03-01', precision: 'MONTH' }, mode: 'COOP_ONLINE', duration: 50000 },
  ]),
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

  it('filtros inválidos na URL viram "sem filtro"', () => {
    expect(parseHallFilters(new URLSearchParams('ano=20x4&modo=TRIO&plataforma=p-steam'))).toEqual({
      ano: undefined,
      modo: undefined,
      plataforma: 'p-steam',
    });
  });
});
