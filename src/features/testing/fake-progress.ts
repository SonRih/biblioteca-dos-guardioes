import type { Quest, Wardrobe, WardrobeSkin } from '../../domain/wardrobe/wardrobe';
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
const SKIN_RULES = [
  ['arcade', 'Rei do Fliperama', { unlockLevel: 10 }],
  ['neon', 'Piloto Neon', { unlockLevel: 20 }],
  ['cristal', 'Guardião de Cristal', { unlockLevel: 30 }],
  ['dragao', 'Cavaleiro Dragão', { unlockLevel: 50 }],
  ['cacador', 'Caçador de Feras', { quests: [quest('GAMES', 5, 5, ['role-playing-rpg'])] }],
  ['detetive', 'Detetive da Névoa', { quests: [quest('GAMES', 2, 5, ['puzzle'])] }],
  ['cyber', 'Mercenário Cromado', { quests: [quest('GAMES', 3, 5, ['shooter'])] }],
  [
    'solar',
    'Guardião Solar',
    {
      legendary: true,
      quests: [
        quest('GAMES', 4, 12),
        quest('COOP_GAMES', 1, 3),
        quest('GENRES', 6, 6),
        quest('HIGH_RATED', 1, 1),
      ],
    },
  ],
  [
    'tempo',
    'Viajante do Tempo',
    {
      legendary: true,
      quests: [
        quest('REPLAYS', 0, 2),
        quest('DECADES', 2, 3),
        quest('MEMORIES', 6, 15),
        quest('HOURS', 38, 100),
      ],
    },
  ],
  ['cabra', 'Guardião da Cabra', { eventSeries: 'ANO_DA_CABRA' }],
] as const;

function quest(metric: Quest['metric'], value: number, target: number, genres?: string[]): Quest {
  const key = `${metric}_${String(target)}`;
  return { key, metric, genres: genres ?? null, value, target, done: value >= target };
}

/** Guarda-roupa de exemplo: nível 12, uma missão pronta para resgatar e o evento aberto. */
export function wardrobeFixture(overrides: Partial<Wardrobe> = {}): Wardrobe {
  return {
    level: 12,
    skins: SKIN_RULES.map(([piece, name, rule]): WardrobeSkin => ({
      id: `skin-${piece}`,
      key: `SKIN_${piece.toUpperCase()}`,
      name,
      piece,
      unlockLevel: null,
      legendary: false,
      eventSeries: null,
      quests: [],
      unlockedAt: piece === 'arcade' ? '2026-12-26T12:00:00Z' : null,
      ...(rule as Partial<WardrobeSkin>),
    })),
    event: {
      key: 'CABRA_2027',
      series: 'ANO_DA_CABRA',
      name: 'Ano Novo Chinês: Ano da Cabra',
      startsOn: '2027-01-30',
      endsOn: '2027-03-30',
      open: true,
      needs: 2,
      done: 2,
      picked: null,
      quests: [
        { ...quest('SESSIONS', 3, 3), key: 'CABRA_PASSOS' },
        { ...quest('MEMORIES', 1, 1), key: 'CABRA_VISTA' },
        { ...quest('GAMES', 0, 1), key: 'CABRA_CUME' },
      ],
      prizes: [
        {
          id: 'skin-cabra',
          type: 'CHARACTER_SKIN',
          name: 'Guardião da Cabra',
          assetRef: 'skin-cabra',
          owned: false,
        },
        {
          id: 'banner-cabra',
          type: 'PROFILE_BANNER',
          name: 'Banner Cabra Dourada',
          assetRef: 'banner-cabra',
          owned: false,
        },
        {
          id: 'border-cabra',
          type: 'AVATAR_BORDER',
          name: 'Moldura da Cabra',
          assetRef: 'border-cabra',
          owned: false,
        },
      ],
    },
    ...overrides,
  };
}

export function createFakeProgress(
  initial: XpProgress = INITIAL_PROGRESS,
  history: XpHistoryEntry[] = [],
  achievements: Achievement[] = [],
  rewards: Reward[] = [],
  wardrobe: Wardrobe = wardrobeFixture({ event: null }),
) {
  let closet = structuredClone(wardrobe);
  const own = (id: string) => {
    closet = {
      ...closet,
      skins: closet.skins.map((skin) =>
        skin.id === id ? { ...skin, unlockedAt: '2027-02-10T12:00:00Z' } : skin,
      ),
    };
  };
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
    getWardrobe: vi.fn(() => Promise.resolve(structuredClone(closet))),
    claimSkin: vi.fn<ProgressPort['claimSkin']>((id) => {
      own(id);
      return Promise.resolve();
    }),
    claimEventPrize: vi.fn<ProgressPort['claimEventPrize']>((_event, id) => {
      own(id);
      closet = {
        ...closet,
        event: closet.event && {
          ...closet.event,
          picked: id,
          prizes: closet.event.prizes.map((prize) => ({
            ...prize,
            owned: prize.owned || prize.id === id,
          })),
        },
      };
      return Promise.resolve();
    }),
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
