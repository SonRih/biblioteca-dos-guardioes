import { describe, expect, it } from 'vitest';

import { DEFAULT_LOOK, PRESETS } from '../../domain/characters/look';
import { heroLook, heroPreset } from './figures';

const hero = (id: string, name = `Pessoa ${id}`) => ({ id, name, nickname: null });

describe('heroPreset', () => {
  const heroes = [hero('01c'), hero('01a'), hero('01b')];

  it('dá um boneco diferente a cada herói, em qualquer ordem da lista', () => {
    const chosen = heroes.map(({ id }) => heroPreset(id, heroes));
    expect(new Set(chosen).size).toBe(3);
    expect(heroes.map(({ id }) => heroPreset(id, [...heroes].reverse()))).toEqual(chosen);
  });

  it('nome que lembra um boneco fica com ele, e os outros não repetem', () => {
    const list = [hero('01'), hero('02', 'samuraik'), hero('03'), hero('04')];
    expect(heroPreset('02', list)).toBe('samurai');
    expect(new Set(list.map(({ id }) => heroPreset(id, list))).size).toBe(4);
  });

  it('quem já tem boneco não muda quando entra um herói novo', () => {
    const more = [...heroes, hero('01d', 'Mago Merlin')];
    for (const { id } of heroes) expect(heroPreset(id, more)).toBe(heroPreset(id, heroes));
  });

  it('um modelo para cada um; quando todos já saíram, recomeça', () => {
    const many = Array.from({ length: PRESETS.length + 1 }, (_, index) =>
      hero(`id-${String(index).padStart(2, '0')}`),
    );
    const chosen = many.map(({ id }) => heroPreset(id, many));
    expect(chosen.slice(0, PRESETS.length)).toEqual(PRESETS.map(({ key }) => key));
    expect(chosen.at(-1)).toBe(PRESETS[0]?.key);
  });

  it('o personagem montado vale mais que o modelo', () => {
    expect(heroLook({ id: '01a', look: DEFAULT_LOOK }, heroes)).toBe(DEFAULT_LOOK);
    expect(heroLook({ id: '01a', look: null }, heroes)).toEqual(PRESETS[0]?.look);
  });
});
