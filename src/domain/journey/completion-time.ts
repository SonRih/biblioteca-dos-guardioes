import type { Completion } from './types';

/**
 * O tempo para zerar de cada conclusão, da mais antiga para a mais nova (14.2C): "6 h 20 (1ª) · 5 h (2ª)".
 * Não é tempo de jogo (ADR-016, ADR-045): nunca é somado ao tempo real nem ao da Steam.
 */
export function completionTimes(
  completions: readonly Pick<Completion, 'completedOn' | 'durationSeconds' | 'createdAt'>[],
): { ordinal: number; seconds: number }[] {
  return [...completions]
    .sort(
      (a, b) =>
        (a.completedOn.date ?? '9999').localeCompare(b.completedOn.date ?? '9999') ||
        a.createdAt.localeCompare(b.createdAt),
    )
    .flatMap((completion, index) =>
      completion.durationSeconds && completion.durationSeconds > 0
        ? [{ ordinal: index + 1, seconds: completion.durationSeconds }]
        : [],
    );
}
