import { vi } from 'vitest';

import type { ProgressPort } from '../../domain/ports/progress-port';
import type { Achievement } from '../../domain/progress/achievements';
import type { Reward } from '../../domain/progress/rewards';
import { INITIAL_PROGRESS, type XpHistoryEntry, type XpProgress } from '../../domain/progress/xp';
import { retrospectiveFixture } from './fake-stats';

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

export function reward(overrides: Partial<Reward> = {}): Reward {
  return {
    id: 'r-title-2',
    key: 'TITLE_LEVEL_2',
    type: 'TITLE',
    name: 'Guardião Iniciante',
    assetRef: null,
    unlockLevel: 2,
    unlockAchievement: null,
    unlockTier: null,
    editionYear: null,
    unlockedAt: '2026-10-20T15:00:00Z',
    equipped: false,
    ...overrides,
  };
}

/** Progresso em memória; `set` simula o servidor creditando XP. */
export function createFakeProgress(
  initial: XpProgress = INITIAL_PROGRESS,
  history: XpHistoryEntry[] = [],
  achievements: Achievement[] = [],
  rewards: Reward[] = [],
) {
  let current = { ...initial };
  let catalog = rewards.map((item) => ({ ...item }));
  const progress = {
    getProgress: vi.fn(() => Promise.resolve({ ...current })),
    listHistory: vi.fn<ProgressPort['listHistory']>((before) =>
      Promise.resolve(history.filter((entry) => !before || entry.createdAt < before)),
    ),
    listAchievements: vi.fn(() => Promise.resolve(achievements.map((item) => ({ ...item })))),
    listRewards: vi.fn(() => Promise.resolve(catalog.map((item) => ({ ...item })))),
    equipReward: vi.fn<ProgressPort['equipReward']>((type, rewardId) => {
      // Como o banco: só o desbloqueado e do tipo pedido.
      const target = catalog.find((item) => item.id === rewardId);
      if (rewardId !== null && (!target?.unlockedAt || target.type !== type)) {
        return Promise.reject(new Error('recompensa não desbloqueada'));
      }
      catalog = catalog.map((item) =>
        item.type === type ? { ...item, equipped: item.id === rewardId } : item,
      );
      return Promise.resolve();
    }),
    setShowcase: vi.fn<ProgressPort['setShowcase']>(() => Promise.resolve()),
    claimYearGift: vi.fn<ProgressPort['claimYearGift']>((year) => {
      const { gift } = retrospectiveFixture(year);
      const items = gift.items.map((item) => ({ ...item, owned: true }));
      return Promise.resolve({ ...gift, claimed: true, items });
    }),
  } satisfies ProgressPort;
  return {
    progress,
    set(next: XpProgress) {
      current = { ...next };
    },
  };
}
