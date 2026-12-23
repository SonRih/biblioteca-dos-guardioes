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

/**
 * Topo claro dos degradês (Fase 15, painel): a marca desce do claro para a cor da série, que
 * continua sendo a da base e mantém o contraste ≥ 3:1 com a superfície.
 */
export const SERIES_HIGHLIGHT = {
  primary: '#f5b85c',
  secondary: '#b7aef5',
} as const;

/**
 * Categorias (rosca de status etc.): cores distintas entre si e da superfície; o rótulo e o valor
 * sempre aparecem na legenda, então a leitura não depende só da cor (ADR-044).
 */
export const CATEGORY_COLORS = [
  '#e09a24',
  '#9085e9',
  '#3fb7a5',
  '#e0688a',
  '#5aa9e6',
  '#8a8a94',
  '#e9c46a',
] as const;

/** Rampa sequencial do mapa de atividade: âmbar, do mais fraco ao mais forte. */
export const HEAT_RAMP = ['#4a3612', '#7a5610', '#a86f08', '#e09a24'] as const;

/** Superfície (para os anéis e as folgas de 2 px entre marcas). */
export const SURFACE = '#16161a';
export const GRID = '#2c2c31';
