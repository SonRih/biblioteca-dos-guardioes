import type { ReviewApplyResult, ReviewChanges, ReviewFilter, ReviewList } from '../review/types';

/**
 * Revisar o que entrou (Fase 14.2D, ADR-074): os jogos importados, com filtros prontos, e a edição em
 * lote com desfazer. Só online: o servidor aplica, confere o dono e devolve o que havia antes.
 * Todo erro vira `ReviewFailure`.
 */
export interface ReviewPort {
  list(filter: ReviewFilter, limit?: number, offset?: number): Promise<ReviewList>;
  apply(ids: string[], changes: ReviewChanges): Promise<ReviewApplyResult>;
  undo(undo: ReviewApplyResult['undo']): Promise<number>;
}
