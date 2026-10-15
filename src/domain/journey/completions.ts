import type { UserGameStatus } from '../library/types';
import { comparePartialDates } from './dates';
import type { Completion } from './types';

export interface NumberedCompletion extends Completion {
  /** 1 = primeira conclusão; derivado, nunca armazenado (ADR-013). */
  ordinal: number;
  isReplay: boolean;
}

/**
 * Ordinal das conclusões: pela data do fato (sem data por último), desempate
 * pela ordem de registro — a mesma regra da Fase 6 em SQL (doc 18 §4.5).
 * Devolve em ordem cronológica.
 */
export function numberCompletions<T extends Pick<Completion, 'completedOn' | 'createdAt'>>(
  completions: T[],
): (T & Pick<NumberedCompletion, 'ordinal' | 'isReplay'>)[] {
  return [...completions]
    .sort(
      (a, b) =>
        comparePartialDates(a.completedOn, b.completedOn) || a.createdAt.localeCompare(b.createdAt),
    )
    .map((completion, index) => ({ ...completion, ordinal: index + 1, isReplay: index > 0 }));
}

/** "1ª conclusão", "2ª — replay". */
export function ordinalLabel(completion: Pick<NumberedCompletion, 'ordinal' | 'isReplay'>): string {
  return completion.isReplay
    ? `${String(completion.ordinal)}ª — replay`
    : `${String(completion.ordinal)}ª conclusão`;
}

/**
 * Apagar esta conclusão exige escolher o novo status? Só quando é a última
 * ativa de um jogo Concluído (doc 06 §1.2).
 */
export function deletionNeedsNewStatus(status: UserGameStatus, activeCompletions: number): boolean {
  return status === 'COMPLETED' && activeCompletions <= 1;
}
