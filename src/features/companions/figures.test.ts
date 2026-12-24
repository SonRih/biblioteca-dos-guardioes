import { describe, expect, it } from 'vitest';

import { HERO_FIGURES, heroFigure } from './figures';

const hero = (id: string, name = `Pessoa ${id}`) => ({ id, name, nickname: null });

describe('heroFigure', () => {
  const heroes = [hero('01c'), hero('01a'), hero('01b')];

  it('dá um boneco diferente a cada herói, em qualquer ordem da lista', () => {
    const chosen = heroes.map(({ id }) => heroFigure(id, heroes));
    expect(new Set(chosen).size).toBe(3);
    expect(heroes.map(({ id }) => heroFigure(id, [...heroes].reverse()))).toEqual(chosen);
  });

  it('nome que lembra um boneco fica com ele, e os outros não repetem', () => {
    const list = [hero('01'), hero('02', 'samuraik'), hero('03'), hero('04')];
    const samurai = HERO_FIGURES.find((figure) => figure.hint === 'samurai')?.src;
    expect(heroFigure('02', list)).toBe(samurai);
    expect(new Set(list.map(({ id }) => heroFigure(id, list))).size).toBe(4);
  });

  it('quem já tem boneco não muda quando entra um herói novo', () => {
    const more = [...heroes, hero('01d', 'Mago Merlin')];
    for (const { id } of heroes) expect(heroFigure(id, more)).toBe(heroFigure(id, heroes));
  });

  it('depois do oitavo, recomeça', () => {
    const many = Array.from({ length: 9 }, (_, index) => hero(`id-${String(index)}`));
    expect(heroFigure('id-8', many)).toBe(HERO_FIGURES[0].src);
  });
});
