import { vi } from 'vitest';

import type { Completion, Journey } from '../../domain/journey/types';
import type { HoldReason, UserGameStatus } from '../../domain/library/types';
import type { JourneyPort } from '../../domain/ports/journey-port';
import { LibraryFailure } from '../../domain/library/types';

export function completion(overrides: Partial<Completion> = {}): Completion {
  return {
    id: 'c-1',
    completedOn: { date: '2026-10-05', precision: 'DAY' },
    kind: 'MAIN',
    mode: 'SOLO',
    platformId: null,
    durationSeconds: null,
    rating: null,
    notes: null,
    visibility: 'PRIVATE',
    participants: [],
    createdAt: '2026-10-05T12:00:00Z',
    ...overrides,
  };
}

/** Efeitos no status do jogo, como as RPCs fariam (ligue ao fake da biblioteca). */
export interface FakeJourneyEffects {
  markCompleted?: (userGameId: string) => void;
  completionRemoved?: (
    userGameId: string,
    newStatus: { status: UserGameStatus; holdReason: HoldReason | null } | undefined,
  ) => void;
}

/** JourneyPort em memória: as escritas mudam a jornada devolvida depois. */
export function createFakeJourney(
  initial: Record<string, Partial<Journey>> = {},
  effects: FakeJourneyEffects = {},
) {
  const journeys = new Map<string, Journey>(
    Object.entries(initial).map(([userGameId, value]) => [
      userGameId,
      { userGameId, sessions: [], completions: [], moments: [], ...value },
    ]),
  );
  const get = (userGameId: string): Journey =>
    journeys.get(userGameId) ?? { userGameId, sessions: [], completions: [], moments: [] };
  const set = (userGameId: string, changes: Partial<Journey>) => {
    journeys.set(userGameId, { ...get(userGameId), ...changes });
  };
  const owner = (predicate: (journey: Journey) => boolean) =>
    [...journeys.values()].find(predicate);

  const journey = {
    getJourney: vi.fn((userGameId: string) => Promise.resolve(get(userGameId))),
    logSession: vi.fn<JourneyPort['logSession']>((userGameId, sessionId, input) => {
      if (input.durationSeconds < 1 || input.durationSeconds > 86400) {
        return Promise.reject(new LibraryFailure('invalid_input'));
      }
      set(userGameId, {
        sessions: [
          {
            id: sessionId,
            localDate: input.localDate,
            durationSeconds: input.durationSeconds,
            platformId: input.platformId,
            note: input.note,
            createdAt: new Date().toISOString(),
          },
          ...get(userGameId).sessions,
        ],
      });
      return Promise.resolve();
    }),
    updateSession: vi.fn<JourneyPort['updateSession']>((sessionId, input) => {
      const found = owner((item) => item.sessions.some((session) => session.id === sessionId));
      if (found) {
        set(found.userGameId, {
          sessions: found.sessions.map((session) =>
            session.id === sessionId ? { ...session, ...input } : session,
          ),
        });
      }
      return Promise.resolve();
    }),
    trashSession: vi.fn<JourneyPort['trashSession']>((sessionId) => {
      const found = owner((item) => item.sessions.some((session) => session.id === sessionId));
      if (found) {
        set(found.userGameId, {
          sessions: found.sessions.filter((session) => session.id !== sessionId),
        });
      }
      return Promise.resolve('lote-sessao');
    }),
    saveCompletion: vi.fn<JourneyPort['saveCompletion']>((userGameId, completionId, input) => {
      const current = get(userGameId);
      const existing = current.completions.find((item) => item.id === completionId);
      const next = completion({
        id: completionId,
        completedOn: input.completedOn,
        kind: input.kind,
        mode: input.mode,
        platformId: input.platformId,
        durationSeconds: input.durationSeconds,
        rating: input.rating,
        notes: input.notes,
        visibility: input.visibility ?? existing?.visibility ?? 'PRIVATE',
        participants: input.participants.map((name, index) => ({
          id: `${completionId}-p${String(index)}`,
          name,
        })),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      });
      set(userGameId, {
        completions: existing
          ? current.completions.map((item) => (item.id === completionId ? next : item))
          : [...current.completions, next],
      });
      if (!existing && input.markCompleted) {
        effects.markCompleted?.(userGameId);
      }
      return Promise.resolve();
    }),
    trashCompletion: vi.fn<JourneyPort['trashCompletion']>((completionId, newStatus) => {
      const found = owner((item) => item.completions.some((entry) => entry.id === completionId));
      if (found) {
        set(found.userGameId, {
          completions: found.completions.filter((entry) => entry.id !== completionId),
        });
        effects.completionRemoved?.(found.userGameId, newStatus);
      }
      return Promise.resolve('lote-conclusao');
    }),
  } satisfies JourneyPort;

  return { journey, get };
}
