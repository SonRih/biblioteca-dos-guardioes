import { describe, expect, it } from 'vitest';

import type { LibraryItem } from '../domain/library/library';
import { profileShowcase } from '../domain/library/showcase';
import { completionsFixture, retrospectiveFixture } from '../features/testing/fake-stats';
import { lifetimeStyle, profileAttributes, yearStyle } from '../domain/stats/player-style';

const base = retrospectiveFixture(2026).recap;

function recap(changes: {
  total?: number;
  unique?: number;
  coop?: number;
  seconds?: number;
  top?: number;
  genres?: number[];
}) {
  return {
    ...base,
    completions: completionsFixture(),
    overview: {
      ...base.overview,
      playtime: {
        ...base.overview.playtime,
        sessions_seconds: changes.seconds ?? 0,
        approx_seconds: 0,
      },
      completions: {
        ...base.overview.completions,
        total: changes.total ?? 0,
        unique_games: changes.unique ?? changes.total ?? 0,
        coop: changes.coop ?? 0,
      },
    },
    top_games: [{ user_game_id: 'a', title: 'Hades', value: changes.top ?? 0 }],
    top_genres: (changes.genres ?? []).map((value, index) => ({
      key: `g${String(index)}`,
      label: `G${String(index)}`,
      value,
    })),
  };
}

describe('estilo do ano (ADR-090)', () => {
  it('cada critério leva ao seu estilo, com o motivo', () => {
    expect(yearStyle(recap({ total: 4, coop: 3 }))).toMatchObject({
      key: 'COMPANHEIRO',
      reason: '75% das suas conclusões foram em co-op.',
    });
    expect(yearStyle(recap({ seconds: 100_000, top: 80_000 }))).toMatchObject({
      key: 'ESPECIALISTA',
      reason: '80% do seu tempo foi em Hades.',
    });
    expect(yearStyle(recap({ total: 20, coop: 2 }))?.key).toBe('CONQUISTADOR');
    expect(yearStyle(recap({ seconds: 100_000, top: 9_000, genres: [5, 5, 5, 5, 5] }))?.key).toBe(
      'EXPLORADOR',
    );
  });

  it('com poucos dados não força um rótulo, e sem dados não há estilo', () => {
    expect(yearStyle(recap({ total: 2, coop: 2 }))?.key).toBe('GUARDIAO');
    expect(yearStyle(recap({ seconds: 20_000, top: 20_000 }))?.key).toBe('GUARDIAO');
    expect(yearStyle(recap({}))).toBeNull();
  });
});

function item(id: string, changes: Partial<LibraryItem> = {}): LibraryItem {
  return {
    userGameId: id,
    title: id,
    status: 'BACKLOG',
    trackingMode: 'STORY',
    genreIds: [],
    completionCount: 0,
    playtimeSeconds: 0,
    favorite: false,
    masterpiece: false,
    rating: null,
    completionRatingAvg: null,
    completionRatingCount: 0,
    featuredSlot: null,
    lastActivityAt: '2026-01-01T00:00:00Z',
    ...changes,
  } as LibraryItem;
}

describe('ficha e vitrine do perfil (ADR-090)', () => {
  it('atributos são proporções reais; sem base, o atributo não aparece', () => {
    const items = [
      item('a', { status: 'COMPLETED', completionCount: 1, genreIds: ['x'] }),
      item('b', { status: 'PLAYING', genreIds: ['x', 'y'] }),
      item('c', { status: 'PLAYING', trackingMode: 'OPEN_ENDED' }),
      item('d', { genreIds: ['z', 'w'] }),
    ];
    const values = Object.fromEntries(
      profileAttributes(items, undefined).map(({ key, value }) => [key, value]),
    );
    expect(values).toEqual({ exploracao: 0.75, conclusao: 0.5, variedade: 0.5 });
    expect(profileAttributes([], undefined)).toEqual([]);
    expect(lifetimeStyle([item('d')], undefined)).toBeNull();
  });

  it('a vitrine usa missão, favorito e nota, sem repetir jogo', () => {
    const result = profileShowcase([
      item('missao', { featuredSlot: 1, favorite: true, rating: 10, masterpiece: true }),
      item('fav-9', { favorite: true, rating: 9 }),
      item('fav-7', { favorite: true, rating: 7 }),
      item('dez', { rating: 10 }),
      item('oito', { rating: 8 }),
    ]);
    expect(result.playing?.userGameId).toBe('missao');
    expect(result.favorite?.userGameId).toBe('fav-9');
    expect(result.unforgettable?.userGameId).toBe('dez');
    expect(result.others.map((other) => other.userGameId)).toEqual(['fav-7']);
  });
});
