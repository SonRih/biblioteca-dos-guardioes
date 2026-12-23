/** Notas de 1 a 10 em passos de 0,5 (ADR-070). */
export const RATING_OPTIONS: number[] = Array.from({ length: 19 }, (_, index) => 1 + index * 0.5);

/** Valor da opção "10+" nos seletores de nota (ADR-085): grava nota 10 com o selo. */
export const MASTERPIECE_OPTION = '10+';

/** "8", "7,5" ou, com o selo, "10+". */
export function formatGameRating(value: number, masterpiece = false): string {
  return masterpiece && value === 10 ? '10+' : formatRating(value);
}

/** "8" ou "7,5": vírgula, sem casa decimal quando a nota é inteira. */
export function formatRating(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value).replace('.', ',');
}

/** "8/10" ou "7,5/10". */
export function formatRatingOutOf(value: number): string {
  return `${formatRating(value)}/10`;
}

/** Casa de meio ponto mais próxima (7,67 → 7,5): o que cabe numa nota de verdade. */
export function nearestHalfPoint(value: number): number {
  return Math.min(10, Math.max(1, Math.round(value * 2) / 2));
}

/** Média das notas informadas (uma casa decimal) e quantas entraram; sem nenhuma, `null`. */
export function averageRating(
  values: readonly (number | null | undefined)[],
): { average: number; count: number } | null {
  const rated = values.filter((value): value is number => typeof value === 'number');
  if (rated.length === 0) return null;
  const sum = rated.reduce((total, value) => total + value, 0);
  return { average: Math.round((sum / rated.length) * 10) / 10, count: rated.length };
}

/**
 * Nota consolidada do jogo (Fase 14.2B, ADR-072, doc 18 regra 28): a que o dono deu ao jogo vale;
 * sem ela, a média das notas das conclusões. É derivada: nunca é gravada sozinha.
 */
export interface ConsolidatedRating {
  value: number;
  source: 'GAME' | 'COMPLETIONS';
  /** Média das conclusões com nota (aparece pequena ao lado da nota do jogo). */
  average: number | null;
  /** Quantas conclusões têm nota. */
  count: number;
}

export function consolidatedRating(
  gameRating: number | null,
  completionAverage: number | null,
  completionCount: number,
): ConsolidatedRating | null {
  const average = completionCount > 0 ? completionAverage : null;
  if (gameRating !== null) {
    return { value: gameRating, source: 'GAME', average, count: completionCount };
  }
  if (average !== null) {
    return { value: average, source: 'COMPLETIONS', average, count: completionCount };
  }
  return null;
}

/** "média de 2 conclusões". */
export function averageNote(count: number): string {
  return `média de ${count === 1 ? '1 conclusão' : `${String(count)} conclusões`}`;
}
