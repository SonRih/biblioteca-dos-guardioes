import { vi } from 'vitest';

import {
  SESSION_CONFIRM_SECONDS,
  SESSION_MIN_SECONDS,
  playedSeconds,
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
    state: 'RUNNING',
    accumulatedSeconds: 0,
    resumedAt: new Date(Date.now() - 72 * 60_000).toISOString(),
    pausedAt: null,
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
        resumedAt: new Date().toISOString(),
        sessionNumber: 1,
      });
      return Promise.resolve();
    }),
    pause: vi.fn(() => {
      if (!current) {
        return Promise.reject(new LibraryFailure('not_found'));
      }
      if (current.state === 'RUNNING') {
        current = {
          ...current,
          state: 'PAUSED',
          accumulatedSeconds: playedSeconds(current, Date.now()),
          pausedAt: new Date().toISOString(),
        };
      }
      return Promise.resolve();
    }),
    resume: vi.fn(() => {
      if (!current) {
        return Promise.reject(new LibraryFailure('not_found'));
      }
      if (current.state === 'PAUSED') {
        current = {
          ...current,
          state: 'RUNNING',
          resumedAt: new Date().toISOString(),
          pausedAt: null,
        };
      }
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
      let elapsed = playedSeconds(current, Date.now());
      if (options.stoppedAt) {
        const stopped = Date.parse(options.stoppedAt);
        if (
          current.state === 'PAUSED' ||
          stopped < Date.parse(current.resumedAt) ||
          stopped > Date.now()
        ) {
          return Promise.reject(new LibraryFailure('invalid_input'));
        }
        elapsed =
          current.accumulatedSeconds + Math.floor((stopped - Date.parse(current.resumedAt)) / 1000);
        if (elapsed < SESSION_MIN_SECONDS) {
          return Promise.reject(new LibraryFailure('invalid_input'));
        }
      }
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
