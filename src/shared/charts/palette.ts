/**
 * Cores das marcas (ADR-044), validadas contra a superfície #16161a
 * (faixa de luminosidade, croma, CVD e contraste ≥ 3:1). Texto nunca usa
 * estas cores: valores e rótulos ficam nos tokens de texto.
 */
export const SERIES_COLORS = {
  /** Série principal (âmbar do design system, no tom da faixa de marcas). */
  primary: '#c98500',
  /** Segunda série (violeta; ΔE 27 do âmbar, inclusive para daltonismo). */
  secondary: '#9085e9',
} as const;

/** Rampa sequencial do mapa de atividade: âmbar, do mais fraco ao mais forte. */
export const HEAT_RAMP = ['#4a3612', '#7a5610', '#a86f08', '#e09a24'] as const;

/** Superfície (para os anéis e as folgas de 2 px entre marcas). */
export const SURFACE = '#16161a';
export const GRID = '#2c2c31';
