import { describe, expect, it } from 'vitest';

import { averageNote, averageRating, consolidatedRating, nearestHalfPoint } from './rating';

describe('nota consolidada (14.2B)', () => {
  it('sem nota do jogo, usa a média das conclusões', () => {
    expect(consolidatedRating(null, 6, 2)).toEqual({
      value: 6,
      source: 'COMPLETIONS',
      average: 6,
      count: 2,
    });
  });

  it('com nota do jogo, ela vale e a média acompanha', () => {
    expect(consolidatedRating(9, 6, 2)).toEqual({
      value: 9,
      source: 'GAME',
      average: 6,
      count: 2,
    });
  });

  it('sem nenhuma nota, não inventa', () => {
    expect(consolidatedRating(null, null, 0)).toBeNull();
    expect(consolidatedRating(null, 7, 0)).toBeNull();
  });

  it('média arredondada para meio ponto ao usar como nota', () => {
    expect(nearestHalfPoint(6.7)).toBe(6.5);
    expect(nearestHalfPoint(7.8)).toBe(8);
  });

  it('média ignora conclusões sem nota e texto no singular/plural', () => {
    expect(averageRating([6, null, 7])).toEqual({ average: 6.5, count: 2 });
    expect(averageRating([null])).toBeNull();
    expect(averageNote(1)).toBe('média de 1 conclusão');
    expect(averageNote(2)).toBe('média de 2 conclusões');
  });
});
