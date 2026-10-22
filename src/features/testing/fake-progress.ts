import { vi } from 'vitest';

import type { ProgressPort } from '../../domain/ports/progress-port';
import { INITIAL_PROGRESS, type XpHistoryEntry, type XpProgress } from '../../domain/progress/xp';

export function xpEntry(overrides: Partial<XpHistoryEntry> = {}): XpHistoryEntry {
  return {
    id: 'xp-1',
    ruleKey: 'COMPLETION',
    description: 'Jogo zerado',
    kind: 'GRANT',
    amount: 150,
    sourceType: 'completion',
    userGameId: 'ug-alan',
    label: 'Alan Wake',
    createdAt: '2026-10-20T15:00:00Z',
    ...overrides,
  };
}

/** Progresso em memória; `set` simula o servidor creditando XP. */
export function createFakeProgress(
  initial: XpProgress = INITIAL_PROGRESS,
  history: XpHistoryEntry[] = [],
) {
  let current = { ...initial };
  const progress = {
    getProgress: vi.fn(() => Promise.resolve({ ...current })),
    listHistory: vi.fn<ProgressPort['listHistory']>((before) =>
      Promise.resolve(history.filter((entry) => !before || entry.createdAt < before)),
    ),
  } satisfies ProgressPort;
  return {
    progress,
    set(next: XpProgress) {
      current = { ...next };
    },
  };
}
