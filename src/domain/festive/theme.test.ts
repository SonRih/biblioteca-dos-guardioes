import { describe, expect, it } from 'vitest';

import { festiveTheme } from './theme';

describe('enfeites por festa (ADR-103)', () => {
  it('Natal: de 1º de dezembro ao Dia de Reis, todo ano', () => {
    expect(festiveTheme('2026-11-30')).toBeNull();
    expect(festiveTheme('2026-12-01')).toBe('natal');
    expect(festiveTheme('2027-01-06')).toBe('natal');
    expect(festiveTheme('2027-01-07')).toBeNull();
    expect(festiveTheme('2031-12-25')).toBe('natal');
  });

  it('as outras só com a festa aberta, e a mais curta vence', () => {
    const cabra = { series: 'ANO_DA_CABRA', open: true };
    expect(festiveTheme('2027-02-10', [cabra])).toBe('cabra');
    expect(festiveTheme('2027-02-10', [cabra, { series: 'CARNAVAL', open: true }])).toBe(
      'carnaval',
    );
    expect(festiveTheme('2027-03-15', [{ series: 'PASCOA', open: false }])).toBeNull();
    for (const [series, theme] of [
      ['FOLCLORE', 'folclore'],
      ['DIA_DAS_CRIANCAS', 'brinquedos'],
      ['HALLOWEEN', 'halloween'],
    ] as const) {
      expect(festiveTheme('2027-10-12', [{ series, open: true }])).toBe(theme);
    }
    expect(festiveTheme('2027-06-10', [{ series: 'OUTRA', open: true }])).toBeNull();
  });
});
