import { describe, expect, it } from 'vitest';

import { heroRoom, heroTitles } from './display';

describe('Vitrine do herói (ADR-099)', () => {
  it('a sala acompanha o nível, ou é a escolhida, nunca acima do que a dupla alcançou', () => {
    expect(heroRoom({ gamesCount: 9, roomLevel: null })).toBe(3);
    expect(heroRoom({ gamesCount: 9, roomLevel: 1 })).toBe(1);
    expect(heroRoom({ gamesCount: 2, roomLevel: 5 })).toBe(1);
  });

  it('título desconhecido por esta versão fica de fora', () => {
    const row = { value: 1, target: 1, done: true };
    expect(
      heroTitles([
        { key: 'GUILDA', ...row },
        { key: 'DO_FUTURO', ...row },
      ]).map(({ name }) => name),
    ).toEqual(['Companheiros de guilda']);
  });
});
