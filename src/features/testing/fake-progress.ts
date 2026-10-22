import { vi } from 'vitest';

import type { ProgressPort } from '../../domain/ports/progress-port';
import type { Achievement } from '../../domain/progress/achievements';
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

export function achievement(overrides: Partial<Achievement> = {}): Achievement {
  return {
    key: 'SQUAD',
    category: 'JORNADA',
    name: 'Squad',
    description: 'Zerou {n} {jogo|jogos} em co-op',
    icon: 'squad',
    value: 1,
    tiers: [
      { tier: 'BRONZE', threshold: 1, unlockedAt: '2026-10-20T15:00:00Z', unlockId: 'u-squad-b' },
      { tier: 'SILVER', threshold: 5, unlockedAt: null, unlockId: null },
      { tier: 'GOLD', threshold: 15, unlockedAt: null, unlockId: null },
    ],
    ...overrides,
  };
}

/** Progresso em memória; `set` simula o servidor creditando XP. */
export function createFakeProgress(
  initial: XpProgress = INITIAL_PROGRESS,
  history: XpHistoryEntry[] = [],
  achievements: Achievement[] = [],
) {
  let current = { ...initial };
  const progress = {
    getProgress: vi.fn(() => Promise.resolve({ ...current })),
    listHistory: vi.fn<ProgressPort['listHistory']>((before) =>
      Promise.resolve(history.filter((entry) => !before || entry.createdAt < before)),
    ),
    listAchievements: vi.fn(() => Promise.resolve(achievements.map((item) => ({ ...item })))),
  } satisfies ProgressPort;
  return {
    progress,
    set(next: XpProgress) {
      current = { ...next };
    },
  };
}
