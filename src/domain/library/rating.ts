/** Notas de 1 a 10 em passos de 0,5 (ADR-070). */
export const RATING_OPTIONS: number[] = Array.from({ length: 19 }, (_, index) => 1 + index * 0.5);

/** "8" ou "7,5": vírgula, sem casa decimal quando a nota é inteira. */
export function formatRating(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value).replace('.', ',');
}

/** "8/10" ou "7,5/10". */
export function formatRatingOutOf(value: number): string {
  return `${formatRating(value)}/10`;
}
