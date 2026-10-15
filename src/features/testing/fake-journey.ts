import { vi } from 'vitest';

import type { HallGame } from '../../domain/journey/hall-of-fame';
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
  /** Título, capa e nota do jogo para o Hall da Fama (ligue ao fake da biblioteca). */
  gameInfo?: (
    userGameId: string,
  ) => { title: string; coverUrl: string | null; rating: number | null } | undefined;
}

/** JourneyPort em memória: as escritas mudam a jornada devolvida depois. */
export function createFakeJourney(
  initial: Record<string, Partial<Journey>> = {},
  effects: FakeJourneyEffects = {},
) {
  const empty = (userGameId: string): Journey => ({
    userGameId,
    sessions: [],
    completions: [],
    moments: [],
    captures: [],
    achievements: [],
  });
  const journeys = new Map<string, Journey>(
    Object.entries(initial).map(([userGameId, value]) => [
      userGameId,
      { ...empty(userGameId), ...value },
    ]),
  );
  const get = (userGameId: string): Journey => journeys.get(userGameId) ?? empty(userGameId);
  const set = (userGameId: string, changes: Partial<Journey>) => {
    journeys.set(userGameId, { ...get(userGameId), ...changes });
  };
  const owner = (predicate: (journey: Journey) => boolean) =>
    [...journeys.values()].find(predicate);

  const journey = {
    listHallOfFame: vi.fn<JourneyPort['listHallOfFame']>(() =>
      Promise.resolve(
        [...journeys.values()].flatMap((item): HallGame[] => {
          const info = effects.gameInfo?.(item.userGameId);
          if (!info || item.completions.length === 0) {
            return [];
          }
          const highlight =
            item.captures.find((capture) => capture.completionId) ?? item.captures[0];
          return [
            {
              userGameId: item.userGameId,
              ...info,
              completions: item.completions,
              highlight: highlight
                ? { thumbUrl: highlight.thumbUrl, caption: highlight.caption }
                : null,
            },
          ];
        }),
      ),
    ),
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
    saveMoment: vi.fn<JourneyPort['saveMoment']>((userGameId, momentId, input, isNew) => {
      const current = get(userGameId);
      const existing = current.moments.find((item) => item.id === momentId);
      const next = {
        id: momentId,
        type: input.type,
        title: input.title,
        body: input.body,
        occurredOn: input.occurredOn,
        completionId: input.completionId,
        visibility: input.visibility ?? existing?.visibility ?? 'PRIVATE',
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      set(userGameId, {
        moments: isNew
          ? [...current.moments, next]
          : current.moments.map((item) => (item.id === momentId ? next : item)),
      });
      return Promise.resolve();
    }),
    trashMoment: vi.fn<JourneyPort['trashMoment']>((momentId) => {
      const found = owner((item) => item.moments.some((entry) => entry.id === momentId));
      if (found) {
        set(found.userGameId, {
          moments: found.moments.filter((entry) => entry.id !== momentId),
        });
      }
      return Promise.resolve('lote-momento');
    }),
    uploadCapture: vi.fn<JourneyPort['uploadCapture']>((userGameId, captureId, upload, details) => {
      set(userGameId, {
        captures: [
          {
            id: captureId,
            caption: details.caption,
            takenOn: details.takenOn,
            completionId: details.completionId,
            momentId: details.momentId,
            visibility: details.visibility ?? 'PRIVATE',
            width: upload.width,
            height: upload.height,
            url: `blob:original-${captureId}`,
            thumbUrl: upload.thumbnail ? `blob:thumb-${captureId}` : `blob:original-${captureId}`,
            createdAt: new Date().toISOString(),
          },
          ...get(userGameId).captures,
        ],
      });
      return Promise.resolve();
    }),
    updateCapture: vi.fn<JourneyPort['updateCapture']>((captureId, details) => {
      const found = owner((item) => item.captures.some((entry) => entry.id === captureId));
      if (found) {
        set(found.userGameId, {
          captures: found.captures.map((entry) =>
            entry.id === captureId
              ? { ...entry, ...details, visibility: details.visibility ?? entry.visibility }
              : entry,
          ),
        });
      }
      return Promise.resolve();
    }),
    trashCapture: vi.fn<JourneyPort['trashCapture']>((captureId) => {
      const found = owner((item) => item.captures.some((entry) => entry.id === captureId));
      if (found) {
        set(found.userGameId, {
          captures: found.captures.filter((entry) => entry.id !== captureId),
        });
      }
      return Promise.resolve('lote-captura');
    }),
    saveAchievement: vi.fn<JourneyPort['saveAchievement']>(
      (userGameId, achievementId, input, isNew) => {
        const current = get(userGameId);
        const existing = current.achievements.find((item) => item.id === achievementId);
        const next = {
          id: achievementId,
          name: input.name,
          description: input.description,
          unlockedOn: input.unlockedOn,
          iconUrl: input.iconUrl,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        set(userGameId, {
          achievements: isNew
            ? [...current.achievements, next]
            : current.achievements.map((item) => (item.id === achievementId ? next : item)),
        });
        return Promise.resolve();
      },
    ),
    trashAchievement: vi.fn<JourneyPort['trashAchievement']>((achievementId) => {
      const found = owner((item) => item.achievements.some((entry) => entry.id === achievementId));
      if (found) {
        set(found.userGameId, {
          achievements: found.achievements.filter((entry) => entry.id !== achievementId),
        });
      }
      return Promise.resolve('lote-conquista');
    }),
  } satisfies JourneyPort;

  return { journey, get };
}
