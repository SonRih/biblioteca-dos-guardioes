import { vi } from 'vitest';

import type { GameDetail, PlaytimeEntry } from '../../domain/game/types';
import type { GamePort } from '../../domain/ports/game-port';

export function gameDetail(overrides: Partial<GameDetail> = {}): GameDetail {
  return {
    userGameId: 'ug-1',
    summary: null,
    externalLinks: [],
    review: null,
    excludedSources: [],
    forcedSources: [],
    platforms: [],
    catalogPlatformIds: [],
    note: null,
    history: [
      {
        id: 'ev-1',
        fromStatus: null,
        toStatus: 'BACKLOG',
        holdReason: null,
        note: null,
        occurredAt: '2026-10-01T12:00:00Z',
        localDate: '2026-10-01',
        datePrecision: 'DAY',
      },
    ],
    merges: [],
    playtime: [],
    ...overrides,
  };
}

/** GamePort em memória: as escritas mudam o detalhe devolvido depois. */
export function createFakeGame(initial: Record<string, GameDetail> = {}) {
  const details = new Map(Object.entries(initial));
  const get = (userGameId: string) => details.get(userGameId) ?? gameDetail({ userGameId });
  const set = (userGameId: string, changes: Partial<GameDetail>) => {
    details.set(userGameId, { ...get(userGameId), ...changes });
  };
  // Recalcula `included` como o banco faria (ADR-016).
  const recompute = (detail: GameDetail): PlaytimeEntry[] =>
    detail.playtime.map((entry) =>
      entry.source === 'SESSIONS'
        ? entry
        : {
            ...entry,
            included:
              !detail.excludedSources.includes(entry.source) &&
              (!entry.autoExcluded || detail.forcedSources.includes(entry.source)),
          },
    );

  const game = {
    getDetail: vi.fn((userGameId: string) => Promise.resolve(get(userGameId))),
    update: vi.fn<GamePort['update']>((userGameId, changes) => {
      const current = get(userGameId);
      const next: GameDetail = {
        ...current,
        ...(changes.review !== undefined && { review: changes.review }),
        ...(changes.excludedSources && { excludedSources: changes.excludedSources }),
        ...(changes.forcedSources && { forcedSources: changes.forcedSources }),
      };
      details.set(userGameId, { ...next, playtime: recompute(next) });
      return Promise.resolve();
    }),
    saveNote: vi.fn<GamePort['saveNote']>((userGameId, noteId, body) => {
      set(userGameId, { note: { id: noteId, body } });
      return Promise.resolve();
    }),
    addPlatform: vi.fn<GamePort['addPlatform']>((userGameId, linkId, platformId) => {
      set(userGameId, { platforms: [...get(userGameId).platforms, { id: linkId, platformId }] });
      return Promise.resolve();
    }),
    removePlatform: vi.fn<GamePort['removePlatform']>((linkId) => {
      for (const [userGameId, detail] of details) {
        set(userGameId, { platforms: detail.platforms.filter((link) => link.id !== linkId) });
      }
      return Promise.resolve('lote-plataforma');
    }),
    setManualPlaytime: vi.fn<GamePort['setManualPlaytime']>((userGameId, _id, totalSeconds) => {
      const current = get(userGameId);
      const others = current.playtime.filter((entry) => entry.source !== 'MANUAL');
      set(userGameId, {
        playtime: [
          ...others,
          { source: 'MANUAL', totalSeconds, asOf: null, included: true, autoExcluded: false },
        ],
      });
      return Promise.resolve();
    }),
    mergeIntoCatalog: vi.fn<GamePort['mergeIntoCatalog']>(() => Promise.resolve()),
    relinkGame: vi.fn<GamePort['relinkGame']>(() => Promise.resolve()),
    revertMerge: vi.fn<GamePort['revertMerge']>((mergeId) => {
      for (const [userGameId, detail] of details) {
        set(userGameId, {
          merges: detail.merges.map((merge) =>
            merge.id === mergeId ? { ...merge, revertedAt: '2026-10-12T12:00:00Z' } : merge,
          ),
        });
      }
      return Promise.resolve();
    }),
  } satisfies GamePort;

  return { game, detail: get };
}
