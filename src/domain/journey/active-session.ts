/**
 * Cronômetro de sessão (ADR-052). O início é do servidor; o relógio da tela é
 * sempre `agora − started_at`, corrigido pela diferença entre os relógios.
 */
export interface ActiveSession {
  id: string;
  userGameId: string;
  platformId: string | null;
  title: string;
  coverUrl: string | null;
  /** Instante do servidor (ISO). */
  startedAt: string;
  /** Número desta sessão no jogo (sessões registradas + 1). */
  sessionNumber: number;
  /** `server_now − relógio local` na leitura, em ms. */
  clockOffsetMs: number;
}

export type StopStatus = 'SAVED' | 'TOO_SHORT' | 'NEEDS_CONFIRMATION';

export interface StopResult {
  status: StopStatus;
  sessionId: string;
  durationSeconds: number;
}

export interface StopOptions {
  note?: string | null;
  /** Confirma uma sessão acima de 12 h (com a duração real, se informada). */
  confirmLong?: boolean;
  durationSeconds?: number | null;
}

/** Sessões abaixo disto são descartadas; acima do teto, pedem confirmação. */
export const SESSION_MIN_SECONDS = 60;
export const SESSION_CONFIRM_SECONDS = 12 * 3600;

/** Segundos desde o início, no relógio do servidor. Nunca negativo. */
export function elapsedSeconds(session: ActiveSession, nowMs: number): number {
  const started = Date.parse(session.startedAt);
  return Math.max(0, Math.floor((nowMs + session.clockOffsetMs - started) / 1000));
}

/** Relógio "1:12:05" (ou "12:05" abaixo de 1 h). */
export function formatClock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${String(hours)}:${pad(minutes)}:${pad(secs)}`
    : `${pad(minutes)}:${pad(secs)}`;
}
