import { z } from 'zod';

import type { CharacterLook } from '../characters/look';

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
});
export type Quest = z.infer<typeof questSchema>;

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
        event_series: z.string().nullable(),
        unlocked_at: z.string().nullable(),
        quests: z.array(questSchema),
      }),
    ),
    event: z
      .object({
        key: z.string(),
        series: z.string(),
        name: z.string(),
        starts_on: z.string(),
        ends_on: z.string(),
        open: z.boolean(),
        needs: z.number(),
        done: z.number(),
        picked: z.string().nullable(),
        quests: z.array(questSchema),
        prizes: z.array(
          z.object({
            id: z.string(),
            type: z.enum(['TITLE', 'AVATAR_BORDER', 'PROFILE_BANNER', 'CHARACTER_SKIN']),
            name: z.string(),
            asset_ref: z.string().nullable(),
            owned: z.boolean(),
          }),
        ),
      })
      .nullable(),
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
              eventSeries: skin.event_series,
              unlockedAt: skin.unlocked_at,
              quests: skin.quests,
            },
          ]
        : [];
    }),
    event: row.event && {
      key: row.event.key,
      series: row.event.series,
      name: row.event.name,
      startsOn: row.event.starts_on,
      endsOn: row.event.ends_on,
      open: row.event.open,
      needs: row.event.needs,
      done: row.event.done,
      picked: row.event.picked,
      quests: row.event.quests,
      prizes: row.event.prizes.map((prize) => ({
        id: prize.id,
        type: prize.type,
        name: prize.name,
        assetRef: prize.asset_ref,
        owned: prize.owned,
      })),
    },
  }));
export type Wardrobe = z.infer<typeof wardrobeSchema>;
export type WardrobeSkin = Wardrobe['skins'][number];
export type GameEvent = NonNullable<Wardrobe['event']>;

/** O que cada skin veste e a cor com que ela nasce (a pessoa troca depois). */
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
} as const;
export type SkinPiece = keyof typeof SKIN_COLORS;

export function skinPiece(assetRef: string | null): SkinPiece | null {
  const name = assetRef?.replace(/^skin-/, '') ?? '';
  return name in SKIN_COLORS ? (name as SkinPiece) : null;
}

/** O mesmo rosto e cabelo, vestindo a skin inteira. */
export function wearSkin(look: CharacterLook, piece: SkinPiece): CharacterLook {
  return { ...look, outfit: piece, hat: piece, outfitColor: SKIN_COLORS[piece], cape: null };
}

/** Peças de skin nesta aparência que ainda não foram ganhas. */
export function lockedPieces(
  look: CharacterLook,
  skins: readonly WardrobeSkin[] | undefined,
): WardrobeSkin[] {
  return (skins ?? []).filter(
    (skin) => !skin.unlockedAt && (look.outfit === skin.piece || look.hat === skin.piece),
  );
}

/** Todas as etapas cumpridas e ainda não resgatada. */
export function claimable(skin: WardrobeSkin): boolean {
  return !skin.unlockedAt && skin.quests.length > 0 && skin.quests.every((quest) => quest.done);
}

const GENRE_LABELS: Record<string, string> = {
  'role-playing-rpg': 'RPG',
  shooter: 'tiro',
  puzzle: 'quebra-cabeça',
  'point-and-click': 'point-and-click',
  'visual-novel': 'visual novel',
};
const list = new Intl.ListFormat('pt-BR', { type: 'disjunction' });

/** O nome de cada missão do evento, no tema do animal do ano. */
const QUEST_TITLES: Record<string, string> = {
  CABRA_PASSOS: 'Passo firme',
  CABRA_VISTA: 'Vista da montanha',
  CABRA_CUME: 'Chegar ao cume',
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
