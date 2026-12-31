import { describe, expect, it } from 'vitest';

import { AURAS } from '../../domain/characters/catalog';
import { DEFAULT_LOOK } from '../../domain/characters/look';
import { skinModel, SKIN_PIECES } from '../../domain/wardrobe/models';
import { ARRIVAL_LENGTH, arrivalAt } from './alto/chegada';
import { type Grade, IMPACT } from './aura/chegada';
import { STYLES } from './aura/estilos';
import { auraOf, glowOf, gradeOf, OWN } from './auras';

const WHOLE = { high: 1.66, near: 1, across: 0 };

describe('Efeito em volta do personagem', () => {
  it('todo efeito livre e toda skin com efeito têm receita, e nenhuma receita sobra', () => {
    expect(Object.keys(STYLES).sort()).toEqual(
      [...AURAS.map(({ value }) => value), ...OWN].sort((a, b) => a.localeCompare(b)),
    );
  });

  it('a rara só acende a cor dela; épica e lendária têm efeito com o nome da skin', () => {
    expect(auraOf(skinModel('arcade'))).toBeNull();
    expect(auraOf(skinModel('capita'))?.name).toBeNull();
    expect(auraOf(skinModel('navegador'))?.name).toBe('navegador');
    expect(auraOf(skinModel('corsario'))?.name).toBe('corsario');
    // Meia skin não acende nada.
    expect(auraOf({ ...skinModel('corsario'), hat: null })).toBeNull();
  });

  it('o efeito que a pessoa escolheu vence o da skin', () => {
    expect(auraOf({ ...skinModel('corsario'), aura: 'neve' })?.name).toBe('neve');
    expect(auraOf({ ...DEFAULT_LOOK, aura: 'eclipse' })?.name).toBe('eclipse');
  });

  it('a luz do pedestal é viva mesmo quando a roupa é escura', () => {
    for (const piece of SKIN_PIECES) {
      const glow = glowOf(skinModel(piece));
      const top = Math.max(...(glow.match(/\d+/g) ?? []).map(Number));
      expect(glow === '#f0a63a' || top >= 230).toBe(true);
    }
  });
});

describe('Entradas', () => {
  it('cada raridade da mesma coleção chega de um jeito', () => {
    expect(
      (['capita', 'navegador', 'corsario'] as const).map((piece) => gradeOf(skinModel(piece))),
    ).toEqual(['rara', 'epica', 'lendaria']);
    expect(gradeOf(DEFAULT_LOOK)).toBe('rara');
  });

  it.each(['rara', 'epica', 'lendaria'] as const)(
    'a %s começa sem corpo e termina como o palco de sempre',
    (grade: Grade) => {
      const [first, last] = [0, ARRIVAL_LENGTH[grade]].map((time) => arrivalAt(grade, time, WHOLE));
      // Ainda não chegou: ou não se formou, ou é só o vulto.
      expect(first && (first.shown === 0 || first.light < 0.1)).toBe(true);
      expect(last).toMatchObject({ shown: 1, lift: 0 });
      expect(last?.light).toBeCloseTo(1, 1);
      expect(last?.power).toBeCloseTo(1, 1);
      expect(last?.shot?.near).toBeCloseTo(1, 1);
      expect(IMPACT[grade]).toBeLessThan(ARRIVAL_LENGTH[grade]);
    },
  );
});
