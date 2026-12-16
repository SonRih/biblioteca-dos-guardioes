/**
 * Cronômetro de sessão (ADR-052, emenda ADR-060). O tempo jogado é do servidor:
 * o acumulado dos trechos fechados mais, em `RUNNING`, `agora − resumed_at`,
 * corrigido pela diferença entre os relógios. Em `PAUSED` o relógio para.
 */
export type SessionState = 'RUNNING' | 'PAUSED';

export interface ActiveSession {
  id: string;
  userGameId: string;
  platformId: string | null;
  title: string;
  coverUrl: string | null;
  /** Instante do servidor (ISO). */
  startedAt: string;
  state: SessionState;
  /** Segundos jogados nos trechos já fechados. */
  accumulatedSeconds: number;
  /** Início do trecho atual (último iniciar/retomar), instante do servidor. */
  resumedAt: string;
  /** Quando foi pausada (só em `PAUSED`). */
  pausedAt: string | null;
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
  /** "Parei de jogar às…" (ISO): entre o último retomar e agora; o servidor valida (ADR-060). */
  stoppedAt?: string | null;
}

/** Sessões abaixo disto são descartadas; acima do teto, pedem confirmação. */
export const SESSION_MIN_SECONDS = 60;
export const SESSION_CONFIRM_SECONDS = 12 * 3600;

/** Segundos jogados (sem as pausas), no relógio do servidor. Nunca negativo. */
export function playedSeconds(session: ActiveSession, nowMs: number): number {
  if (session.state === 'PAUSED') {
    return session.accumulatedSeconds;
  }
  const resumed = Date.parse(session.resumedAt);
  return (
    session.accumulatedSeconds +
    Math.max(0, Math.floor((nowMs + session.clockOffsetMs - resumed) / 1000))
  );
}

/** Segundos do trecho atual em `RUNNING` (base do lembrete de "ainda jogando?"). */
export function runningSegmentSeconds(session: ActiveSession, nowMs: number): number {
  if (session.state === 'PAUSED') {
    return 0;
  }
  return Math.max(
    0,
    Math.floor((nowMs + session.clockOffsetMs - Date.parse(session.resumedAt)) / 1000),
  );
}

export type StoppedAtResult =
  | { ok: true; iso: string; playedSeconds: number }
  | { ok: false; reason: 'format' | 'out_of_range' | 'too_short' };

/**
 * "Parei às HH:MM" no relógio do aparelho: vira o instante mais recente com essa
 * hora que não esteja no futuro (cobre a virada da meia-noite). O servidor
 * repete a validação: entre o último retomar e agora; sobra pelo menos 1 min.
 */
export function resolveStoppedAt(
  hhmm: string,
  session: ActiveSession,
  nowMs: number,
): StoppedAtResult {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) {
    return { ok: false, reason: 'format' };
  }
  const serverNow = nowMs + session.clockOffsetMs;
  const candidate = new Date(serverNow);
  candidate.setHours(Number(match[1]), Number(match[2]), 0, 0);
  if (candidate.getTime() > serverNow) {
    candidate.setDate(candidate.getDate() - 1);
  }
  const resumed = Date.parse(session.resumedAt);
  if (session.state === 'PAUSED' || candidate.getTime() < resumed) {
    return { ok: false, reason: 'out_of_range' };
  }
  const played = session.accumulatedSeconds + Math.floor((candidate.getTime() - resumed) / 1000);
  if (played < SESSION_MIN_SECONDS) {
    return { ok: false, reason: 'too_short' };
  }
  return { ok: true, iso: candidate.toISOString(), playedSeconds: played };
}

/** Lembrete "Ainda jogando?" (padrão 3 h seguidas em `RUNNING`; configurável). */
export const REMINDER_DEFAULT_HOURS = 3;
export const REMINDER_OPTIONS_HOURS = [1, 2, 3, 4, 6, 8] as const;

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
