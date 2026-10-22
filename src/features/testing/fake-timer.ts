import { vi } from 'vitest';

import {
  SESSION_CONFIRM_SECONDS,
  SESSION_MIN_SECONDS,
  type ActiveSession,
} from '../../domain/journey/active-session';
import { LibraryFailure } from '../../domain/library/types';
import type { TimerPort } from '../../domain/ports/timer-port';

export function activeSession(overrides: Partial<ActiveSession> = {}): ActiveSession {
  return {
    id: 'sessao-1',
    userGameId: 'ug-alan',
    platformId: null,
    title: 'Alan Wake',
    coverUrl: null,
    startedAt: new Date(Date.now() - 72 * 60_000).toISOString(),
    sessionNumber: 3,
    clockOffsetMs: 0,
    ...overrides,
  };
}

/**
 * Cronômetro em memória com as regras da ADR-052: uma sessão, duração pelo
 * início, < 1 min descarta, > 12 h pede confirmação, ajuste só diminui.
 */
export function createFakeTimer(initial: ActiveSession | null = null) {
  let current = initial ? { ...initial } : null;
  const timer = {
    getCurrent: vi.fn(() => Promise.resolve(current ? { ...current } : null)),
    start: vi.fn<TimerPort['start']>((sessionId, userGameId, platformId) => {
      if (current && current.id !== sessionId) {
        return Promise.reject(new LibraryFailure('session_active'));
      }
      current ??= activeSession({
        id: sessionId,
        userGameId,
        platformId,
        startedAt: new Date().toISOString(),
        sessionNumber: 1,
      });
      return Promise.resolve();
    }),
    switchGame: vi.fn<TimerPort['switchGame']>((userGameId) => {
      if (current) {
        current = { ...current, userGameId };
      }
      return Promise.resolve();
    }),
    stop: vi.fn<TimerPort['stop']>((sessionId, options = {}) => {
      if (current?.id !== sessionId) {
        return Promise.reject(new LibraryFailure('not_found'));
      }
      const elapsed = Math.floor((Date.now() - Date.parse(current.startedAt)) / 1000);
      if (elapsed < SESSION_MIN_SECONDS) {
        current = null;
        return Promise.resolve({ status: 'TOO_SHORT', sessionId, durationSeconds: elapsed });
      }
      if (elapsed > SESSION_CONFIRM_SECONDS && !options.confirmLong) {
        return Promise.resolve({
          status: 'NEEDS_CONFIRMATION',
          sessionId,
          durationSeconds: elapsed,
        });
      }
      const duration = Math.min(options.durationSeconds ?? elapsed, elapsed);
      current = null;
      return Promise.resolve({ status: 'SAVED', sessionId, durationSeconds: duration });
    }),
    cancel: vi.fn(() => {
      current = null;
      return Promise.resolve();
    }),
  } satisfies TimerPort;
  return { timer };
}
