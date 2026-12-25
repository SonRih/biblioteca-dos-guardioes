import { describe, expect, it } from 'vitest';

import { buildHallCards, type HallGame } from '../journey/hall-of-fame';
import { buildGameCards, sortCards, yearCards } from './cards';

type Done = HallGame['completions'][number];

const done = (date: string | null, overrides: Partial<Done> = {}): Done => ({
  id: `c-${date ?? 'x'}-${overrides.kind ?? ''}`,
  completedOn: { date, precision: date ? 'DAY' : 'UNKNOWN' },
  kind: 'MAIN',
  mode: 'SOLO',
  platformId: null,
  durationSeconds: null,
  rating: null,
  createdAt: `${date ?? '2026-01-01'}T00:00:00Z`,
  ...overrides,
});
const game = (title: string, completions: Done[], overrides: Partial<HallGame> = {}): HallGame => ({
  userGameId: title,
  title,
  coverUrl: null,
  rating: null,
  completions,
  highlight: null,
  ...overrides,
});
const cards = (...games: HallGame[]) => buildGameCards(buildHallCards(games));
const only = (item: HallGame) => cards(item)[0];

describe('cartas (ADR-093)', () => {
  it('raridade sai do que a pessoa fez, e vale o motivo mais forte', () => {
    expect(only(game('A', [done('2026-01-01')]))).toMatchObject({ rarity: 'COMUM', reasons: [] });
    expect(only(game('A', [done('2026-01-01', { mode: 'COOP_LOCAL' })]))?.rarity).toBe('RARA');
    expect(only(game('A', [done('2026-01-01', { durationSeconds: 144000 })]))?.rarity).toBe('RARA');
    expect(only(game('A', [done('2025-01-01'), done('2026-01-01')]))?.rarity).toBe('RARA');
    expect(only(game('A', [done('2026-01-01', { kind: 'FULL' })]))?.rarity).toBe('EPICA');
    expect(only(game('A', [done('2026-01-01')], { rating: 9 }))?.rarity).toBe('EPICA');
    const legend = only(
      game('A', [done('2026-01-01', { mode: 'COOP_ONLINE' })], { rating: 10, masterpiece: true }),
    );
    expect(legend?.rarity).toBe('LENDARIA');
    expect(legend?.reasons).toEqual(['Você deu 10+: é um jogo especial', 'Zerado em co-op']);
  });

  it('uma carta por jogo, numerada na ordem em que foi zerado', () => {
    const album = cards(
      game('Sem data', [done(null)]),
      game('Segundo', [done('2026-05-01')]),
      game('Primeiro', [done('2020-05-01'), done('2026-06-01')]),
    );
    expect(album.map((card) => [card.number, card.hall.title])).toEqual([
      [1, 'Primeiro'],
      [2, 'Segundo'],
      [3, 'Sem data'],
    ]);
    expect(sortCards(album, 'recentes').map((card) => card.number)).toEqual([1, 2, 3]);
    expect(sortCards(album, 'raridade')[0]?.hall.title).toBe('Primeiro');
  });

  it('cada ano tem a sua carta, com o melhor jogo dele', () => {
    const years = yearCards(
      buildHallCards([
        game('Bom', [done('2026-01-01')], { rating: 7 }),
        game('Melhor', [done('2026-02-01'), done('2024-02-01')], { rating: 9 }),
      ]),
    );
    expect(years.map((year) => [year.year, year.games, year.best.title])).toEqual([
      [2026, 2, 'Melhor'],
      [2024, 1, 'Melhor'],
    ]);
  });
});
