import { z } from 'zod';

import { handSkin, type Legend } from '../characters/catalog';
import { fullLegend, keepPet, withoutPet, type CharacterLook } from '../characters/look';
import type { PetName } from '../characters/pets';

/**
 * Guarda-roupa (ADR-094): skins completas por nível marcante, por missão e por evento. O servidor
 * calcula o progresso e entrega; aqui só se lê e se pede.
 */
export const QUEST_METRICS = [
  'GAMES',
  'COOP_GAMES',
  'GENRES',
  'HIGH_RATED',
  'REPLAYS',
  'DECADES',
  'MEMORIES',
  'SESSIONS',
  'HOURS',
] as const;
export type QuestMetric = (typeof QUEST_METRICS)[number];

const questSchema = z.object({
  key: z.string(),
  metric: z.enum(QUEST_METRICS),
  genres: z.array(z.string()).nullable(),
  value: z.number(),
  target: z.number(),
  done: z.boolean(),
  /** Só nas já resgatadas (ADR-112): o dia em que a meta foi alcançada. */
  reached_on: z.string().nullish(),
});
export type Quest = z.infer<typeof questSchema>;

/** Tudo o que um baú, um presente ou um evento entrega. */
const PRIZE_TYPES = [
  'TITLE',
  'AVATAR_BORDER',
  'PROFILE_BANNER',
  'CHARACTER_SKIN',
  'CHARACTER_AURA',
  'ROOM_DECOR',
  'KEEPSAKE',
] as const;
export type PrizeType = (typeof PRIZE_TYPES)[number];

const eventSchema = z.object({
  key: z.string(),
  series: z.string(),
  /** Presente (`GIFT`) não tem missão e entrega tudo; o evento comum dá um prêmio à escolha. */
  kind: z.enum(['QUESTS', 'GIFT']).default('QUESTS'),
  name: z.string(),
  starts_on: z.string(),
  ends_on: z.string(),
  open: z.boolean(),
  needs: z.number(),
  done: z.number(),
  picked: z.string().nullable(),
  claimed: z.boolean().default(false),
  quests: z.array(questSchema),
  prizes: z.array(
    z.object({
      id: z.string(),
      type: z.enum(PRIZE_TYPES),
      name: z.string(),
      asset_ref: z.string().nullable(),
      owned: z.boolean(),
      /** Só nesta edição da festa (ADR-105). */
      unique: z.boolean().default(false),
    }),
  ),
});

const keepsakeSchema = z.object({
  on: z.string(),
  games: z.number(),
  completed: z.number(),
  first: z.object({ title: z.string(), year: z.number() }).nullable(),
  last: z.object({ title: z.string(), year: z.number() }).nullable(),
  companion: z.object({ name: z.string(), games: z.number() }).nullable(),
});
/** O retrato da jornada guardado num cartão, no dia em que ele foi aberto. */
export type Keepsake = z.infer<typeof keepsakeSchema>;

/** Selos das peças conquistadas (ADR-096). Edição única é a da festa que não se repete; especial é a que tem história no app. */
export const RARITIES = {
  UNCOMMON: 'Incomum',
  RARE: 'Rara',
  EPIC: 'Épica',
  LEGENDARY: 'Lendária',
  UNIQUE: 'Edição única',
  SPECIAL: 'Especial',
} as const;
export type Rarity = keyof typeof RARITIES;
const raritySchema = z.enum(Object.keys(RARITIES) as [Rarity, ...Rarity[]]);

const growthSchema = z.object({
  level: z.number(),
  xp: z.number(),
  from: z.number(),
  to: z.number().nullable(),
});
/** O crescimento de um mascote (ADR-123): o XP dele, o que abriu este nível e o que abre o próximo (nulo no último). */
export type Growth = z.infer<typeof growthSchema>;

export const wardrobeSchema = z
  .object({
    level: z.number(),
    skins: z.array(
      z.object({
        id: z.string(),
        key: z.string(),
        name: z.string(),
        asset_ref: z.string(),
        unlock_level: z.number().nullable(),
        legendary: z.boolean(),
        rarity: raritySchema.nullable().catch(null).default(null),
        event_series: z.string().nullable(),
        unique: z.boolean().default(false),
        collection: z.string().nullable().default(null),
        finished: z.number().nullable().default(null),
        unlocked_at: z.string().nullable(),
        quests: z.array(questSchema),
        requires: z.string().nullable().default(null),
      }),
    ),
    items: z
      .array(
        z.object({
          id: z.string(),
          type: z.enum(['CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE']),
          name: z.string(),
          asset_ref: z.string(),
          unique: z.boolean(),
          unlocked_at: z.string(),
          evidence: keepsakeSchema.nullable().catch(null),
        }),
      )
      .default([]),
    /** Mascotes e efeitos de missão, ganhos e por ganhar (ADR-097). */
    pieces: z
      .array(
        z.object({
          id: z.string(),
          type: z.enum(['CHARACTER_PET', 'CHARACTER_AURA']),
          name: z.string(),
          asset_ref: z.string(),
          rarity: raritySchema.nullable().catch(null),
          unlocked_at: z.string().nullable(),
          quests: z.array(questSchema),
          growth: growthSchema.nullable().catch(null).default(null),
        }),
      )
      .default([]),
    decor: z.string().nullable().default(null),
    /** Gênero do último jogo zerado (ADR-106). */
    last_genre: z.string().nullable().default(null),
    events: z.array(eventSchema).optional(),
    /** Servidor anterior à ADR-095: um evento só. */
    event: eventSchema.nullable().optional(),
  })
  .transform((row) => ({
    level: row.level,
    // Skin que esta versão ainda não sabe desenhar fica de fora.
    skins: row.skins.flatMap((skin) => {
      const piece = skinPiece(skin.asset_ref);
      return piece
        ? [
            {
              id: skin.id,
              key: skin.key,
              name: skin.name,
              piece,
              unlockLevel: skin.unlock_level,
              legendary: skin.legendary,
              rarity: skin.rarity,
              eventSeries: skin.event_series,
              /** Edição única: a festa dela não volta. */
              unique: skin.unique,
              /** Coleção (ADR-106); as três skins juntas liberam o pedestal. */
              collection: skin.collection,
              /** Jogos zerados depois de ganhar a lendária: abrem os estágios. */
              finished: skin.finished ?? 0,
              unlockedAt: skin.unlocked_at,
              quests: skin.quests,
              /** A etapa anterior da coleção, que precisa ser resgatada antes (ADR-112). */
              requires: skin.requires,
            },
          ]
        : [];
    }),
    /** Efeitos, decorações e cartões que a pessoa tem. */
    items: row.items.map((item) => ({
      id: item.id,
      type: item.type,
      name: item.name,
      assetRef: item.asset_ref,
      unique: item.unique,
      unlockedAt: item.unlocked_at,
      keepsake: item.evidence,
    })),
    pieces: row.pieces.map((piece) => ({
      id: piece.id,
      type: piece.type,
      name: piece.name,
      assetRef: piece.asset_ref,
      rarity: piece.rarity,
      unlockedAt: piece.unlocked_at,
      quests: piece.quests,
      growth: piece.growth,
    })),
    /** O que está no quarto do Salão (`sala-…`). */
    decor: row.decor,
    lastGenre: row.last_genre,
    events: (row.events ?? (row.event ? [row.event] : [])).map((event) => ({
      key: event.key,
      series: event.series,
      kind: event.kind,
      name: event.name,
      startsOn: event.starts_on,
      endsOn: event.ends_on,
      open: event.open,
      needs: event.needs,
      done: event.done,
      picked: event.picked,
      claimed: event.claimed,
      quests: event.quests,
      prizes: event.prizes.map((prize) => ({
        id: prize.id,
        type: prize.type,
        name: prize.name,
        assetRef: prize.asset_ref,
        owned: prize.owned,
        unique: prize.unique,
      })),
    })),
  }));
export type Wardrobe = z.infer<typeof wardrobeSchema>;
export type WardrobeSkin = Wardrobe['skins'][number];
export type WardrobeItem = Wardrobe['items'][number];
export type WardrobePiece = Wardrobe['pieces'][number];
export type GameEvent = Wardrobe['events'][number];
export type EventPrize = GameEvent['prizes'][number];

/** O nível de um mascote; quem ainda não veio começa do 1. */
export const petLevelIn = (wardrobe: Pick<Wardrobe, 'pieces'> | undefined, name: PetName): number =>
  wardrobe?.pieces.find(({ assetRef }) => assetRef === `mascote-${name}`)?.growth?.level ?? 1;

/** O presente de agora, se houver. */
export function openGift(wardrobe: Wardrobe | undefined): GameEvent | null {
  return wardrobe?.events.find((event) => event.kind === 'GIFT' && event.open) ?? null;
}

/** A cor que representa cada skin: a do clarão da entrada e a do pedestal. */
const SKIN_COLORS = {
  arcade: '#7a4fd0',
  neon: '#e9e6df',
  cristal: '#5a8cff',
  dragao: '#d23b2c',
  cacador: '#8a5a34',
  detetive: '#c9a26a',
  cyber: '#4b2a86',
  solar: '#d23b2c',
  tempo: '#4b2a86',
  cabra: '#c8231c',
  natal: '#1f7a4c',
  frevo: '#e2322a',
  toca: '#9d84dc',
  arraial: '#d8372f',
  crepusculo: '#7a4fd0',
  valquiria: '#2f7fb0',
  cometa: '#5a8cff',
  vampiro: '#8c1f28',
  lobisomem: '#d23b2c',
  robo: '#5a8cff',
  ciborgue: '#4a4f66',
  capita: '#12606b',
  navegador: '#a8763e',
  cacadora: '#7a1f33',
  fantasma: '#a7b0c0',
  brasa: '#c8321c',
  tambor: '#c8281f',
  plasma: '#8a6a48',
  ronin: '#4a3f9a',
  runas: '#5f7a3c',
  cartografo: '#26346e',
  jade: '#e08a3a',
  aurora: '#ff9a7a',
  corsario: '#1f9aa0',
  ceifador: '#4b3a7a',
  monge: '#d9761c',
  estelar: '#2f6fd0',
  tempestade: '#4f7fc0',
  trovao: '#2f7fb0',
  ventos: '#c4372c',
  papelao: '#2f6fd8',
  lanterna: '#5b2a86',
  ferreiro: '#8a4f2c',
  alquimia: '#7a56c0',
  relojoeira: '#1f8f86',
  gatuno: '#1d7a62',
  mareante: '#2f6fd0',
  relampago: '#e8a92c',
  alvorada: '#2f5fd0',
  carmesim: '#a3121f',
  veu: '#4a2a7a',
  vazio: '#8c1f28',
  rastreadora: '#1fa39a',
  jarl: '#5fb8dc',
  neandertal: '#b8743a',
  selvagem: '#5f9a3a',
  presas: '#d9a04a',
  estandarte: '#f0a63a',
  virada: '#ffd35a',
} as const;
export type SkinPiece = keyof typeof SKIN_COLORS;

export function skinPiece(assetRef: string | null): SkinPiece | null {
  const name = assetRef?.replace(/^skin-/, '') ?? '';
  return name in SKIN_COLORS ? (name as SkinPiece) : null;
}

/** A cor de quem está vestido: a da skin, a que a pessoa pintou ou a do app. */
export const lookColor = ({ outfit, paints }: Pick<CharacterLook, 'outfit' | 'paints'>): string =>
  paints['roupa.a'] ?? (outfit in SKIN_COLORS ? SKIN_COLORS[outfit as SkinPiece] : '#f0a63a');

/** O mesmo rosto e cabelo, vestindo a skin inteira, nas cores dela e com o que ela traz nas mãos e nas costas. */
export function wearSkin(look: CharacterLook, piece: SkinPiece): CharacterLook {
  return keepPet(look, {
    ...look,
    outfit: piece,
    legs: null,
    feet: null,
    gloves: null,
    hat: piece,
    back: null,
    left: 'traje',
    right: 'traje',
    paints: {},
    stage: null,
  });
}

/** As coleções (ADR-106 e ADR-120), na ordem em que aparecem. Personagem pronto não dá pedestal. */
export const COLLECTIONS = [
  { key: 'HEROIS', label: 'Heróis', stand: null },
  { key: 'VILOES', label: 'Vilões', stand: null },
  { key: 'MAR', label: 'Mar de Lendas', stand: 'corsario' },
  { key: 'SOMBRAS', label: 'Submundo e Sombras', stand: 'ceifador' },
  { key: 'ORIENTE', label: 'Chamas do Oriente', stand: 'monge' },
  { key: 'CYBER', label: 'Guerra Estelar e Cyber', stand: 'estelar' },
  { key: 'RUNAS', label: 'Misticismo e Runas', stand: 'tempestade' },
  { key: 'MITOS', label: 'Mitos e Lendas', stand: 'trovao' },
  { key: 'ERA', label: 'Era Perdida', stand: null },
] as const satisfies readonly { key: string; label: string; stand: Legend | null }[];

/** Uma linha sobre cada skin das coleções, das festas e dos ofícios. */
export const SKIN_MOTTOS: Partial<Record<SkinPiece, string>> = {
  mareante: 'Corta a onda antes de ela quebrar',
  relampago: 'O trovão chega depois do soco',
  alvorada: 'Enquanto ele estiver de pé, amanhece',
  carmesim: 'Já foi herói. Uma vez',
  veu: 'Quem ajoelha ela poupa. Às vezes',
  vazio: 'Devorou o próprio reino e continua com fome',
  rastreadora: 'Já sabia onde você estava',
  capita: 'A maré obedece a ela',
  navegador: 'Nenhum porto fica longe',
  corsario: 'Voltou do fundo e trouxe a luz',
  brasa: 'Um corte, uma fagulha',
  tambor: 'O ritmo decide a luta',
  monge: 'O amanhecer cabe na mão',
  plasma: 'Contrato aceito, alvo aceso',
  ronin: 'Sem mestre, sem sinal',
  estelar: 'Pousou com um pedaço do céu',
  runas: 'Escreve e acontece',
  cartografo: 'Mapeia o que ninguém viu',
  tempestade: 'O céu inteiro numa lanterna',
  jade: 'A montanha acordou',
  aurora: 'A primeira luz do dia',
  trovao: 'Anuncia e o céu responde',
  cacadora: 'Ela viu você primeiro',
  fantasma: 'Esteve aqui, não está mais',
  ceifador: 'Só aparece quando o sol se cobre',
  cabra: 'Abre o portão do ano com os chifres',
  natal: 'Onde chega, começa a nevar',
  frevo: 'A sombrinha gira e a rua vai atrás',
  toca: 'Guarda a primavera numa casca de ovo',
  arraial: 'Já pulou a fogueira três vezes',
  ventos: 'A mata avisa quando ela vem',
  papelao: 'Com uma caixa e giz, vence qualquer dragão',
  lanterna: 'Leva a luz onde o susto começa',
  ferreiro: 'O fogo dele não apaga nem dormindo',
  alquimia: 'Quase sempre explode no lugar certo',
  relojoeira: 'Dá corda até no tempo dos outros',
  gatuno: 'Devolve tudo, menos os aplausos',
  tempo: 'Já esteve aqui amanhã',
  jarl: 'O inverno anda atrás dele',
  neandertal: 'Descobriu o fogo e não devolveu',
  selvagem: 'A mata inteira responde ao assobio',
  presas: 'Venceu o último dos grandes e vestiu os ossos',
  estandarte: 'Vai na frente, com a bandeira de todo mundo',
  virada: 'À meia-noite, o céu responde',
};

/** Quantos jogos zerados depois de ganhar a lendária abrem cada estágio. */
export const STAGE_GOALS = { dois: 3, tres: 8 } as const;
export const stageOpen = (stage: CharacterLook['stage'], finished: number) =>
  stage === null || finished >= STAGE_GOALS[stage];

/** O pedestal da lendária vale para qualquer roupa com as três skins da coleção ganhas. */
export function standOpen(wardrobe: Pick<Wardrobe, 'skins'> | undefined, stand: Legend): boolean {
  const key = COLLECTIONS.find((collection) => collection.stand === stand)?.key;
  const mine = wardrobe?.skins.filter((skin) => skin.collection === key) ?? [];
  return mine.length > 0 && mine.every((skin) => skin.unlockedAt);
}

/** Skin, mascote ou efeito nesta aparência que ainda não foi ganho. */
export function lockedPieces(
  look: CharacterLook,
  wardrobe: Pick<Wardrobe, 'skins' | 'pieces'> | undefined,
): { name: string }[] {
  const { skins = [], pieces = [] } = wardrobe ?? {};
  const legend = fullLegend(look);
  const worn = skins.find((skin) => skin.piece === legend);
  const extra: { name: string; unlockedAt: null }[] = [];
  if (worn?.unlockedAt && !stageOpen(look.stage, worn.finished)) {
    extra.push({ name: `o próximo estágio de ${worn.name}`, unlockedAt: null });
  }
  if (look.stand && !standOpen({ skins }, look.stand)) {
    extra.push({ name: 'um pedestal de coleção', unlockedAt: null });
  }
  return [
    ...extra,
    ...skins.filter(({ piece }) =>
      [
        look.outfit,
        look.legs,
        look.feet,
        look.gloves,
        look.hat,
        handSkin(look.left),
        handSkin(look.right),
      ].includes(piece),
    ),
    ...pieces.filter(({ assetRef }) =>
      [`mascote-${look.pet ?? ''}`, `aura-${look.aura ?? ''}`].includes(assetRef),
    ),
  ].filter((piece) => !piece.unlockedAt);
}

/** A skin que falta resgatar antes desta; nula quando ela já está liberada. */
export function waitingFor(
  skins: readonly WardrobeSkin[],
  skin: WardrobeSkin,
): WardrobeSkin | null {
  if (skin.unlockedAt || !skin.requires) return null;
  return skins.find(({ id, unlockedAt }) => id === skin.requires && !unlockedAt) ?? null;
}

/** Todas as etapas cumpridas e ainda não resgatada. */
export function claimable({ unlockedAt, quests }: Pick<WardrobeSkin, 'unlockedAt' | 'quests'>) {
  return !unlockedAt && quests.length > 0 && quests.every((quest) => quest.done);
}

/** Skin ou peça ainda não ganha e quanto falta para ela. */
export interface Goal {
  id: string;
  name: string;
  /** O que ela veste: skin inteira, ou mascote e efeito pela arte. */
  skin: SkinPiece | null;
  assetRef: string | null;
  /** De 0 a 1. */
  progress: number;
  ready: boolean;
  /** A etapa que falta; nula quando é só resgatar. */
  step: { label: string; value: number; target: number } | null;
}

/** O que está mais perto de ser ganho por nível ou missão, sem os prêmios de festa. */
export function nearestGoals({ level, skins, pieces }: Wardrobe, count: number): Goal[] {
  const byQuests = (item: { unlockedAt: string | null; quests: Quest[] }) => {
    const next = item.quests
      .filter((quest) => !quest.done)
      .sort((a, b) => b.value / b.target - a.value / a.target)[0];
    const total = item.quests.reduce((sum, q) => sum + Math.min(1, q.value / q.target), 0);
    return {
      progress: total / item.quests.length,
      ready: claimable(item),
      step: next ? { label: questLabel(next), value: next.value, target: next.target } : null,
    };
  };
  const goals: Goal[] = [
    ...skins
      .filter((skin) => !skin.unlockedAt && !skin.eventSeries && !waitingFor(skins, skin))
      .flatMap((skin): Goal[] => {
        const base = { id: skin.id, name: skin.name, skin: skin.piece, assetRef: null };
        if (skin.unlockLevel !== null) {
          return [
            {
              ...base,
              progress: level / skin.unlockLevel,
              ready: false,
              step: {
                label: `Chegar ao nível ${String(skin.unlockLevel)}`,
                value: level,
                target: skin.unlockLevel,
              },
            },
          ];
        }
        return skin.quests.length > 0 ? [{ ...base, ...byQuests(skin) }] : [];
      }),
    ...pieces
      .filter((piece) => !piece.unlockedAt && piece.quests.length > 0)
      .map((piece) => ({
        id: piece.id,
        name: piece.name,
        skin: null,
        assetRef: piece.assetRef,
        ...byQuests(piece),
      })),
  ];
  return goals
    .sort((a, b) => Number(b.ready) - Number(a.ready) || b.progress - a.progress)
    .slice(0, count);
}

const GENRE_LABELS: Record<string, string> = {
  strategy: 'estratégia',
  'real-time-strategy-rts': 'estratégia em tempo real',
  'turn-based-strategy-tbs': 'estratégia por turnos',
  'role-playing-rpg': 'RPG',
  shooter: 'tiro',
  puzzle: 'quebra-cabeça',
  'point-and-click': 'point-and-click',
  'visual-novel': 'visual novel',
  racing: 'corrida',
  adventure: 'aventura',
  platform: 'plataforma',
  indie: 'produção independente',
  simulator: 'simulação',
  fighting: 'luta',
  'hack-and-slash-beat-em-up': 'hack and slash',
};
const list = new Intl.ListFormat('pt-BR', { type: 'disjunction' });

/** O nome de cada missão do evento, no tema da festa. */
const QUEST_TITLES: Record<string, string> = {
  CABRA_PASSOS: 'Passo firme',
  CABRA_VISTA: 'Vista da montanha',
  CABRA_CUME: 'Chegar ao cume',
  CARNAVAL_BLOCO: 'Esquenta do bloco',
  CARNAVAL_FOTO: 'Foto da folia',
  CARNAVAL_APOTEOSE: 'Apoteose',
  PASCOA_CACA: 'Caça aos ovos',
  PASCOA_CESTA: 'Foto da cesta',
  PASCOA_OVO: 'O ovo dourado',
  ARRAIAL_QUADRILHA: 'Balancê da quadrilha',
  ARRAIAL_RETRATO: 'Retrato do arraial',
  ARRAIAL_FOGUEIRA: 'Pular a fogueira',
  FOLCLORE_RASTRO: 'Seguir o rastro na mata',
  FOLCLORE_CAUSO: 'Contar um causo',
  FOLCLORE_VENTO: 'Prender o vento na garrafa',
  HALLOWEEN_RONDA: 'Ronda das abóboras',
  HALLOWEEN_RETRATO: 'Retrato assombrado',
  HALLOWEEN_VELA: 'Última vela acesa',
};
export const questTitle = (quest: Quest): string | null => QUEST_TITLES[quest.key] ?? null;

/** A etapa em português: "Zerar 5 jogos de tiro". */
export function questLabel({ metric, target, genres }: Quest): string {
  const n = String(target);
  const games = target === 1 ? '1 jogo' : `${n} jogos`;
  switch (metric) {
    case 'GAMES':
      return genres
        ? `Zerar ${games} de ${list.format(genres.map((slug) => GENRE_LABELS[slug] ?? slug))}`
        : `Zerar ${games}`;
    case 'COOP_GAMES':
      return `Zerar ${games} em co-op`;
    case 'GENRES':
      return `Zerar jogos de ${n} gêneros diferentes`;
    case 'HIGH_RATED':
      return `Zerar ${games} e dar nota 9 ou mais`;
    case 'REPLAYS':
      return target === 1 ? 'Zerar de novo 1 jogo' : `Zerar de novo ${n} jogos`;
    case 'DECADES':
      return `Zerar jogos lançados em ${n} décadas diferentes`;
    case 'MEMORIES':
      return target === 1 ? 'Guardar 1 momento ou captura' : `Guardar ${n} momentos ou capturas`;
    case 'SESSIONS':
      return `Registrar ${n} sessões de 15 minutos ou mais`;
    case 'HOURS':
      return `Registrar ${n} horas de sessão`;
  }
}

/** O que é de quem veste, e não da skin: some nas vitrines (ADR-119). */
const EXTRAS = {
  aura: null,
  back: null,
  mask: null,
  glasses: null,
  ear: null,
  neck: null,
  wrist: null,
} as const satisfies Partial<CharacterLook>;

/** A skin na vitrine: só ela, sem o efeito, o mascote e as asas que a pessoa está usando. */
export const displaySkin = (look: CharacterLook, piece: SkinPiece): CharacterLook =>
  wearSkin({ ...withoutPet(look), ...EXTRAS }, piece);

/** Quem veste, sem o que atrapalha ver um efeito ou um mascote. */
export const displayLook = (look: CharacterLook): CharacterLook => ({
  ...withoutPet(look),
  aura: null,
  back: null,
});
