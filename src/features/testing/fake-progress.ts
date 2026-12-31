import type { CardState } from '../../domain/cards/news';
import type { Quest } from '../../domain/wardrobe/quests';
import {
  pieceTrack,
  type GameEvent,
  type Wardrobe,
  type WardrobeItem,
  type WardrobePiece,
  type WardrobeSkin,
} from '../../domain/wardrobe/wardrobe';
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
  [
    'arcade',
    'Rei do Fliperama',
    { minLevel: 10, rarity: 'UNCOMMON', quests: [quest('RETRO_GAMES', 1, 1)] },
  ],
  [
    'neon',
    'Piloto Neon',
    { minLevel: 20, rarity: 'RARE', quests: [quest('GAMES', 0, 2, ['racing', 'sport'])] },
  ],
  [
    'cristal',
    'Guardião de Cristal',
    { minLevel: 30, rarity: 'EPIC', quests: [quest('GENRES', 0, 4)] },
  ],
  [
    'dragao',
    'Cavaleiro Dragão',
    { minLevel: 50, rarity: 'LEGENDARY', legendary: true, quests: [quest('FULL_GAMES', 0, 2)] },
  ],
  [
    'cacador',
    'Caçador de Feras',
    { chosen: true, quests: [quest('GAMES', 2, 2, ['role-playing-rpg'])] },
  ],
  ['detetive', 'Detetive da Névoa', { quests: [quest('GAMES', 2, 5, ['puzzle'])] }],
  ['cyber', 'Mercenário Cromado', { quests: [quest('GAMES', 3, 5, ['shooter'])] }],
  [
    'solar',
    'Guardião Solar',
    {
      legendary: true,
      rarity: 'LEGENDARY',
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
      rarity: 'LEGENDARY',
      quests: [
        quest('REPLAYS', 0, 2),
        quest('DECADES', 2, 3),
        quest('MEMORIES', 6, 15),
        quest('HOURS', 38, 100),
      ],
    },
  ],
  [
    'capita',
    'Capitã das Marés',
    { collection: 'MAR', rarity: 'RARE', quests: [quest('GAMES', 2, 5, ['adventure'])] },
  ],
  [
    'navegador',
    'Navegador do Mapa Vivo',
    {
      collection: 'MAR',
      rarity: 'EPIC',
      requires: 'skin-capita',
      quests: [quest('GENRES', 6, 6), quest('GAMES', 15, 15)],
    },
  ],
  [
    'corsario',
    'Corsário do Abismo',
    {
      collection: 'MAR',
      requires: 'skin-navegador',
      legendary: true,
      rarity: 'LEGENDARY',
      quests: [quest('GAMES', 1, 8, ['adventure']), quest('HOURS', 12, 40)],
    },
  ],
  ['cabra', 'Guardião da Cabra', { eventSeries: 'ANO_DA_CABRA', unique: true, rarity: 'UNIQUE' }],
] as const;

function quest(metric: Quest['metric'], value: number, target: number, genres?: string[]): Quest {
  const key = `${metric}_${String(target)}`;
  return { key, metric, genres: genres ?? null, value, target, done: value >= target };
}

function pieceFixture(
  type: WardrobePiece['type'],
  assetRef: string,
  name: string,
  only: Quest,
): WardrobePiece {
  return {
    id: assetRef,
    type,
    name,
    assetRef,
    rarity: 'RARE',
    minLevel: null,
    chosen: false,
    unlockedAt: null,
    quests: [only],
    growth: type === 'CHARACTER_PET' ? { level: 1, xp: 0, from: 0, to: 9 } : null,
  };
}

/** Guarda-roupa de exemplo: nível 12, a missão da skin e a do mascote prontas para resgatar, e o evento aberto. */
export function wardrobeFixture(overrides: Partial<Wardrobe> = {}): Wardrobe {
  return {
    level: 12,
    skins: SKIN_RULES.map(([piece, name, rule]): WardrobeSkin => ({
      id: `skin-${piece}`,
      key: `SKIN_${piece.toUpperCase()}`,
      name,
      piece,
      minLevel: null,
      chosen: false,
      legendary: false,
      rarity: 'RARE',
      eventSeries: null,
      unique: false,
      collection: null,
      finished: 0,
      quests: [],
      requires: null,
      unlockedAt: piece === 'arcade' ? '2026-12-26T12:00:00Z' : null,
      ...(rule as object),
    })),
    items: [],
    choosing: true,
    pieces: [
      {
        ...pieceFixture(
          'CHARACTER_PET',
          'mascote-lobo',
          'Lobo das Nuvens',
          quest('COOP_GAMES', 2, 2),
        ),
        chosen: true,
      },
      pieceFixture(
        'CHARACTER_PET',
        'mascote-dragao',
        'Dragão Esmeralda',
        quest('GAMES', 4, 10, ['role-playing-rpg']),
      ),
      pieceFixture('CHARACTER_AURA', 'aura-chamas', 'Chamas', quest('HIGH_RATED', 1, 5)),
      pieceFixture(
        'CHARACTER_STAND',
        'pedestal-castelo',
        'Torre do Castelo',
        quest('FRANCHISE_GAMES', 0, 3),
      ),
    ],
    decor: null,
    lastGenre: null,
    events: [cabraEvent()],
    ...overrides,
  };
}
const festival = (
  series: string,
  name: string,
  startsOn: string,
  endsOn: string,
  ready = false,
) => ({
  key: `${series}_2027`,
  series,
  name,
  startsOn,
  endsOn,
  open: false,
  ready,
});
const FESTIVALS = [
  festival('CARNAVAL', 'Carnaval', '2027-02-02', '2027-02-16', true),
  festival('PASCOA', 'Páscoa', '2027-03-21', '2027-04-04', true),
  festival('FESTA_JUNINA', 'Festa Junina', '2027-06-01', '2027-06-30', true),
  festival('FOLCLORE', 'Folclore', '2027-08-15', '2027-08-29'),
  festival('DIA_DAS_CRIANCAS', 'Dia das Crianças', '2027-10-10', '2027-10-18'),
  festival('HALLOWEEN', 'Halloween', '2027-10-24', '2027-11-02'),
];

/** O Ano da Cabra aberto, com as missões prontas. */
function cabraEvent(): GameEvent {
  return {
    key: 'CABRA_2027',
    series: 'ANO_DA_CABRA',
    kind: 'QUESTS',
    name: 'Ano Novo Chinês: Ano da Cabra',
    startsOn: '2027-01-30',
    endsOn: '2027-03-30',
    open: true,
    needs: 2,
    done: 2,
    picked: null,
    claimed: false,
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
        rarity: 'UNIQUE',
        owned: false,
        unique: true,
      },
      {
        id: 'banner-cabra',
        type: 'PROFILE_BANNER',
        name: 'Banner Cabra Dourada',
        assetRef: 'banner-cabra',
        rarity: null,
        owned: false,
        unique: false,
      },
      {
        id: 'border-cabra',
        type: 'AVATAR_BORDER',
        name: 'Moldura da Cabra',
        assetRef: 'border-cabra',
        rarity: null,
        owned: false,
        unique: false,
      },
    ],
  };
}

const GIFT_PRIZES: [string, GameEvent['prizes'][number]['type'], string, string | null][] = [
  ['card-natal', 'KEEPSAKE', 'Cartão de Natal de 2026', 'cartao-natal'],
  ['aura-neve', 'CHARACTER_AURA', 'Primeira Neve', 'aura-neve'],
  ['skin-natal', 'CHARACTER_SKIN', 'Guardião do Natal', 'skin-natal'],
  ['border-natal', 'AVATAR_BORDER', 'Guirlanda Encantada', 'border-natal'],
  ['banner-natal', 'PROFILE_BANNER', 'Banner Vila de Natal', 'banner-natal'],
  ['decor-natal', 'ROOM_DECOR', 'Pinheiro dos Guardiões', 'sala-pinheiro'],
  ['title-natal', 'TITLE', 'Guardião do Natal de 2026', null],
];

/** O presente de Natal de 2026, ainda fechado. */
export function giftEvent(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    key: 'NATAL_2026',
    series: 'NATAL_2026',
    kind: 'GIFT',
    name: 'Natal de 2026',
    startsOn: '2026-12-25',
    endsOn: '2027-01-31',
    open: true,
    needs: 0,
    done: 0,
    picked: null,
    claimed: false,
    quests: [],
    prizes: GIFT_PRIZES.map(([id, type, name, assetRef]) => ({
      id,
      type,
      name,
      assetRef,
      rarity: type.startsWith('CHARACTER_') ? ('UNIQUE' as const) : null,
      owned: false,
      unique: type === 'CHARACTER_SKIN',
    })),
    ...overrides,
  };
}

/** Como o banco deixa o guarda-roupa depois de abrir o presente. */
export function openedGift(closet: Wardrobe): Wardrobe {
  const at = '2026-12-25T23:30:00Z';
  return {
    ...closet,
    skins: [
      ...closet.skins,
      {
        id: 'skin-natal',
        key: 'SKIN_NATAL_2026',
        name: 'Guardião do Natal',
        piece: 'natal',
        minLevel: null,
        chosen: false,
        legendary: false,
        rarity: 'UNIQUE',
        eventSeries: 'NATAL_2026',
        unique: true,
        collection: null,
        finished: 0,
        quests: [],
        requires: null,
        unlockedAt: at,
      },
    ],
    items: GIFT_PRIZES.flatMap(([id, type, name, assetRef]): WardrobeItem[] =>
      type === 'KEEPSAKE' || type === 'CHARACTER_AURA' || type === 'ROOM_DECOR'
        ? [
            {
              id,
              type,
              name,
              assetRef: assetRef ?? '',
              unique: true,
              unlockedAt: at,
              keepsake:
                type === 'KEEPSAKE'
                  ? {
                      on: '2026-12-25',
                      games: 148,
                      completed: 46,
                      first: { title: 'Alan Wake', year: 2012 },
                      last: { title: 'Split Fiction', year: 2026 },
                      companion: { name: 'Diego', games: 12 },
                    }
                  : null,
            },
          ]
        : [],
    ),
    events: closet.events.map((event) =>
      event.kind === 'GIFT'
        ? {
            ...event,
            claimed: true,
            prizes: event.prizes.map((prize) => ({ ...prize, owned: true })),
          }
        : event,
    ),
  };
}

export function createFakeProgress(
  initial: XpProgress = INITIAL_PROGRESS,
  history: XpHistoryEntry[] = [],
  achievements: Achievement[] = [],
  rewards: Reward[] = [],
  wardrobe: Wardrobe = wardrobeFixture({ events: [] }),
  /** Por padrão, nenhum envelope: tudo o que existe conta como visto. */
  cards: CardState = { since: '2999-01-01T00:00:00Z', seen: {}, showcase: [] },
) {
  let closet = structuredClone(wardrobe);
  const own = (id: string) => {
    closet = {
      ...closet,
      skins: closet.skins.map((skin) =>
        skin.id === id ? { ...skin, unlockedAt: '2027-02-10T12:00:00Z' } : skin,
      ),
      pieces: closet.pieces.map((piece) =>
        piece.id === id ? { ...piece, unlockedAt: '2027-02-10T12:00:00Z' } : piece,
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
    getCardState: vi.fn<ProgressPort['getCardState']>(() => Promise.resolve({ ...cards })),
    markCardsSeen: vi.fn<ProgressPort['markCardsSeen']>((ids) => {
      const now = new Date().toISOString();
      cards = {
        ...cards,
        seen: { ...cards.seen, ...Object.fromEntries(ids.map((id) => [id, now])) },
      };
      return Promise.resolve();
    }),
    setCardShowcase: vi.fn<ProgressPort['setCardShowcase']>((showcase) => {
      cards = { ...cards, showcase };
      return Promise.resolve();
    }),
    listFestivals: vi.fn(() => Promise.resolve(FESTIVALS)),
    getWardrobe: vi.fn(() => Promise.resolve(structuredClone(closet))),
    // Como o banco: a escolhida toma o lugar da que estava na mesma trilha.
    chooseQuest: vi.fn<ProgressPort['chooseQuest']>((id) => {
      const track = closet.pieces.find((piece) => piece.id === id)?.type;
      closet = {
        ...closet,
        skins: track
          ? closet.skins
          : closet.skins.map((skin) => ({ ...skin, chosen: skin.id === id })),
        pieces: closet.pieces.map((piece) =>
          track && pieceTrack(piece.type) === pieceTrack(track)
            ? { ...piece, chosen: piece.id === id }
            : piece,
        ),
      };
      return Promise.resolve();
    }),
    claimSkin: vi.fn<ProgressPort['claimSkin']>((id) => {
      own(id);
      return Promise.resolve();
    }),
    claimEventPrize: vi.fn<ProgressPort['claimEventPrize']>((key, id) => {
      own(id);
      closet = {
        ...closet,
        events: closet.events.map((event) =>
          event.key === key
            ? {
                ...event,
                picked: id,
                prizes: event.prizes.map((prize) => ({
                  ...prize,
                  owned: prize.owned || prize.id === id,
                })),
              }
            : event,
        ),
      };
      return Promise.resolve();
    }),
    claimGift: vi.fn<ProgressPort['claimGift']>((key) => {
      const opened = openedGift(closet);
      // Só o presente pedido se abre; o cartão, a skin e o resto do Natal só vêm com o dele.
      closet = {
        ...(key === 'NATAL_2026' ? opened : closet),
        events: opened.events.map((event, index) =>
          event.key === key ? event : (closet.events[index] ?? event),
        ),
      };
      return Promise.resolve();
    }),
    setRoomDecor: vi.fn<ProgressPort['setRoomDecor']>((id) => {
      closet = {
        ...closet,
        decor: closet.items.find((item) => item.id === id)?.assetRef ?? null,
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
