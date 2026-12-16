import type { ActiveSession, StopOptions, StopResult } from '../journey/active-session';

/**
 * Cronômetro de sessão (ADR-052): estado no servidor, uma sessão por usuário.
 * Falhas são `LibraryFailure`; já haver uma sessão é `session_active`.
 */
export interface TimerPort {
  /** Sessão em andamento (de qualquer aba ou dispositivo), ou `null`. */
  getCurrent(): Promise<ActiveSession | null>;
  start(sessionId: string, userGameId: string, platformId: string | null): Promise<void>;
  /** Pausa (idempotente): o tempo parado não conta (ADR-060). */
  pause(): Promise<void>;
  /** Retoma (idempotente). */
  resume(): Promise<void>;
  /** Troca o jogo da sessão atual, mantendo o início. */
  switchGame(userGameId: string): Promise<void>;
  stop(sessionId: string, options?: StopOptions): Promise<StopResult>;
  /** Descarta sem registrar. */
  cancel(): Promise<void>;
}
