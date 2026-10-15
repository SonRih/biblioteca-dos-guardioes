import type { HoldReason, UserGameStatus } from '../library/types';
import type { CompletionInput, Journey, SessionInput } from '../journey/types';

/**
 * Jornada de um jogo (ADR-026, ADR-027): sessões, conclusões e momentos ligados
 * ao `user_game`. Ids de criação são UUID v7 do cliente (ADR-020) e servem de
 * chave de idempotência. Falhas são `LibraryFailure`. Exclusões vão para a
 * lixeira e devolvem o lote para desfazer.
 */
export interface JourneyPort {
  getJourney(userGameId: string): Promise<Journey>;

  /** Registra a sessão; sem data, o servidor usa hoje no fuso do usuário. */
  logSession(userGameId: string, sessionId: string, input: SessionInput): Promise<void>;
  updateSession(sessionId: string, input: SessionInput): Promise<void>;
  trashSession(sessionId: string): Promise<string>;

  /** Cria ou edita a conclusão e os participantes numa transação (RPC save_completion). */
  saveCompletion(userGameId: string, completionId: string, input: CompletionInput): Promise<void>;
  /**
   * Apagar a última conclusão de um jogo Concluído exige o novo status na
   * mesma operação (doc 06 §1.2).
   */
  trashCompletion(
    completionId: string,
    newStatus?: { status: Exclude<UserGameStatus, 'COMPLETED'>; holdReason: HoldReason | null },
  ): Promise<string>;
}
