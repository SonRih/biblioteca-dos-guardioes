import { z } from 'zod';

import { known } from '../known';
import { handSkin, LEGENDS, type Legend, type StandName } from '../characters/catalog';
import { fullLegend, keepPet, withoutPet, type CharacterLook } from '../characters/look';
import type { PetName } from '../characters/pets';
import { questsProgress, questSchema, type Quest } from './quests';

/**
 * Guarda-roupa (ADR-094, ADR-125): skins, mascotes, efeitos e pedestais por missão, evento e presente. O servidor calcula o
 * progresso e entrega; aqui só se lê e se pede.
 */

/** Tudo o que um baú, um presente ou um evento entrega. */
export const PRIZE_TYPES = [
  'TITLE',
  'AVATAR_BORDER',
  'PROFILE_BANNER',
  'CHARACTER_SKIN',
  'CHARACTER_AURA',
  'CHARACTER_PET',
  'CHARACTER_STAND',
  'ROOM_DECOR',
  'KEEPSAKE',
] as const;
export type PrizeType = (typeof PRIZE_TYPES)[number];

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
export const raritySchema = z.enum(Object.keys(RARITIES) as [Rarity, ...Rarity[]]);

const eventSchema = z.object({
  key: z.string(),
  series: z.string(),
  /** Presente (`GIFT`) não tem missão e entrega tudo; o evento comum dá um prêmio à escolha. */
  kind: z.enum(['QUESTS', 'GIFT']).default('QUESTS'),
  name: z.string(),
  starts_on: z.string(),
  ends_on: z.string(),
  /** Sem data para acabar: o de boas-vindas espera a pessoa (ADR-125). */
  forever: z.boolean().default(false),
  open: z.boolean(),
  needs: z.number(),
  done: z.number(),
  picked: z.string().nullable(),
  claimed: z.boolean().default(false),
  quests: z.array(questSchema),
  prizes: known(
    z.object({
      id: z.string(),
      type: z.enum(PRIZE_TYPES),
      name: z.string(),
      asset_ref: z.string().nullable(),
      rarity: raritySchema.nullable().catch(null).default(null),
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

const growthSchema = z.object({
  level: z.number(),
  xp: z.number(),
  from: z.number(),
  to: z.number().nullable(),
});
/** O crescimento de um mascote (ADR-123): o XP dele, o que abriu este nível e o que abre o próximo (nulo no último). */
export type Growth = z.infer<typeof growthSchema>;

/** Mascote, efeito ou pedestal (ADR-097, ADR-125). */
const pieceSchema = z.object({
  id: z.string(),
  type: z.enum(['CHARACTER_PET', 'CHARACTER_AURA', 'CHARACTER_STAND']),
  name: z.string(),
  asset_ref: z.string(),
  rarity: raritySchema.nullable().catch(null),
  min_level: z.number().nullable().default(null),
  chosen: z.boolean().default(true),
  unlocked_at: z.string().nullable(),
  quests: z.array(questSchema),
  growth: growthSchema.nullable().catch(null).default(null),
});

export const wardrobeSchema = z
  .object({
    level: z.number(),
    skins: z.array(
      z.object({
        id: z.string(),
        key: z.string(),
        name: z.string(),
        asset_ref: z.string(),
        /** Até a ADR-125 o nível entregava a skin; agora ele abre a missão (`min_level`). */
        unlock_level: z.number().nullable(),
        min_level: z.number().nullable().default(null),
        /** Servidor anterior à ADR-125: todas contam ao mesmo tempo. */
        chosen: z.boolean().default(true),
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
    items: known(
      z.object({
        id: z.string(),
        type: z.enum(['CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE']),
        name: z.string(),
        asset_ref: z.string(),
        unique: z.boolean(),
        unlocked_at: z.string(),
        evidence: keepsakeSchema.nullable().catch(null),
      }),
    ).default([]),
    /** Mascotes e efeitos de missão, ganhos e por ganhar (ADR-097). */
    pieces: known(pieceSchema).default([]),
    /** Ausente no servidor anterior à ADR-125: lá, todas as missões contam ao mesmo tempo. */
    stands: known(pieceSchema).optional(),
    decor: z.string().nullable().default(null),
    /** Gênero do último jogo zerado (ADR-106). */
    last_genre: z.string().nullable().default(null),
    events: z.array(eventSchema).default([]),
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
              /** Nível que abre a missão dela; antes disso, não dá para escolher. */
              minLevel: skin.min_level ?? skin.unlock_level,
              /** É a missão de agora na trilha das skins (ADR-125). */
              chosen: skin.chosen,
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
    /** Dá para escolher a missão (ADR-125). */
    choosing: row.stands !== undefined,
    pieces: [...row.pieces, ...(row.stands ?? [])].map((piece) => ({
      id: piece.id,
      type: piece.type,
      name: piece.name,
      assetRef: piece.asset_ref,
      rarity: piece.rarity,
      minLevel: piece.min_level,
      chosen: piece.chosen,
      unlockedAt: piece.unlocked_at,
      quests: piece.quests,
      growth: piece.growth,
    })),
    /** O que está no quarto do Salão (`sala-…`). */
    decor: row.decor,
    lastGenre: row.last_genre,
    events: row.events.map((event) => ({
      key: event.key,
      series: event.series,
      kind: event.kind,
      name: event.name,
      startsOn: event.starts_on,
      endsOn: event.forever ? null : event.ends_on,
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
        rarity: prize.rarity,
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

/** Os presentes que dá para abrir agora; os ainda fechados primeiro. */
export const openGifts = (wardrobe: Wardrobe | undefined): GameEvent[] =>
  (wardrobe?.events ?? [])
    .filter((event) => event.kind === 'GIFT' && event.open)
    .sort((a, b) => Number(a.claimed) - Number(b.claimed));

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

type Owned = Pick<Wardrobe, 'skins' | 'pieces'>;

/** O pedestal de missão ou presente é de quem ganhou; o da lendária vale para qualquer roupa com as três skins da coleção. */
export function standOpen(wardrobe: Owned | undefined, stand: Legend | StandName): boolean {
  if (!LEGENDS.some(({ value }) => value === stand)) {
    const piece = wardrobe?.pieces.find(({ assetRef }) => assetRef === `pedestal-${stand}`);
    return Boolean(piece?.unlockedAt);
  }
  const key = COLLECTIONS.find((collection) => collection.stand === stand)?.key;
  const mine = wardrobe?.skins.filter((skin) => skin.collection === key) ?? [];
  return mine.length > 0 && mine.every((skin) => skin.unlockedAt);
}

/** Skin, mascote, efeito ou pedestal nesta aparência que ainda não foi ganho. */
export function lockedPieces(look: CharacterLook, wardrobe: Owned | undefined): { name: string }[] {
  const { skins = [], pieces = [] } = wardrobe ?? {};
  const legend = fullLegend(look);
  const worn = skins.find((skin) => skin.piece === legend);
  const extra: { name: string; unlockedAt: null }[] = [];
  if (worn?.unlockedAt && !stageOpen(look.stage, worn.finished)) {
    extra.push({ name: `o próximo estágio de ${worn.name}`, unlockedAt: null });
  }
  const { stand } = look;
  if (stand && !standOpen(wardrobe, stand)) {
    const prize = pieces.find(({ assetRef }) => assetRef === `pedestal-${stand}`);
    extra.push({ name: prize?.name ?? 'um pedestal de coleção', unlockedAt: null });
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

/** As trilhas de missão (ADR-125): uma escolhida em cada, as três ao mesmo tempo. */
export const TRACKS = ['SKIN', 'PET', 'EXTRA'] as const;
export type Track = (typeof TRACKS)[number];

/** Uma missão e o que ela dá: skin inteira, ou mascote, efeito e pedestal pela arte. */
export interface Mission {
  id: string;
  track: Track;
  name: string;
  rarity: Rarity | null;
  skin: SkinPiece | null;
  assetRef: string | null;
  quests: Quest[];
  /** De 0 a 1. */
  progress: number;
  ready: boolean;
  chosen: boolean;
}

export const pieceTrack = (type: WardrobePiece['type']): Track =>
  type === 'CHARACTER_PET' ? 'PET' : 'EXTRA';

/** As missões que dá para fazer, da mais adiantada à mais distante. Prêmio de festa tem o próprio lugar. */
export function missions({ skins, pieces }: Owned): Mission[] {
  const from = (
    item: WardrobeSkin | WardrobePiece,
    what: Pick<Mission, 'track' | 'skin' | 'assetRef'>,
  ): Mission[] =>
    item.unlockedAt || item.quests.length === 0
      ? []
      : [
          {
            id: item.id,
            name: item.name,
            rarity: item.rarity,
            quests: item.quests,
            progress: questsProgress(item.quests),
            ready: claimable(item),
            chosen: item.chosen,
            ...what,
          },
        ];
  return [
    ...skins
      .filter((skin) => !skin.eventSeries && !waitingFor(skins, skin))
      .flatMap((skin) => from(skin, { track: 'SKIN', skin: skin.piece, assetRef: null })),
    ...pieces.flatMap((piece) =>
      from(piece, { track: pieceTrack(piece.type), skin: null, assetRef: piece.assetRef }),
    ),
  ].sort((a, b) => Number(b.ready) - Number(a.ready) || b.progress - a.progress);
}

/** A missão de agora nesta trilha; nula quando ela está livre. */
export const currentMission = (list: readonly Mission[], track: Track): Mission | null =>
  list.find((mission) => mission.track === track && mission.chosen) ?? null;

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
