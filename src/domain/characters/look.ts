import { z } from 'zod';

import {
  AURAS,
  BACKS,
  BEARDS,
  BODIES,
  BROWS,
  CLOSED_SKINS,
  EARS,
  EYE_COLORS,
  EYES,
  FESTIVE_SKINS,
  GLASSES,
  HAIR_COLORS,
  HAIRS,
  HATS,
  LEFT_HANDS,
  LEGENDS,
  MARKS,
  MASKS,
  MOUTHS,
  NECKS,
  OUTFIT_COLORS,
  OUTFITS,
  RIGHT_HANDS,
  SKIN_HATS,
  SKIN_LEFT_HANDS,
  SKIN_OUTFITS,
  SKIN_RIGHT_HANDS,
  SKINS,
  STAGES,
  WRISTS,
  type ClosedSkin,
  type FestiveSkin,
  type Legend,
  type Showpiece,
  type Style,
  type Value,
} from './catalog';
import {
  GEAR_LEVELS,
  GEARS,
  gearsOf,
  PET_TOP,
  petKind,
  PETS,
  RIDE_LEVEL,
  stageOf,
  type Gear,
  type PetName,
} from './pets';

export type Outfit = Value<typeof OUTFITS> | Value<typeof SKIN_OUTFITS>;

/**
 * Personagem montável (ADR-092, ADR-096 e ADR-122): um punhado de escolhas visuais. O app veste o corpo com
 * peças próprias; o servidor guarda, confere o formato e só aceita peça de skin que a pessoa ganhou.
 */
export interface CharacterLook {
  /** O corpo: masculino ou feminino (ADR-118). */
  body: Value<typeof BODIES>;
  skin: string;
  eyes: Value<typeof EYES>;
  eyeColor: string;
  brows: Value<typeof BROWS>;
  mouth: Value<typeof MOUTHS>;
  /** Bochechas, sardas, cicatriz e pinturas. */
  mark: Value<typeof MARKS>;
  markColor: string;
  hair: Value<typeof HAIRS> | null;
  /** Vale também para as sobrancelhas. */
  hairColor: string;
  beard: Value<typeof BEARDS> | null;
  /** Nulo = a do cabelo. */
  beardColor: string | null;
  outfit: Outfit;
  /** Calça, calçado e luvas de outra roupa; nulo = os que vieram com a roupa. */
  legs: Outfit | null;
  feet: Outfit | null;
  gloves: Outfit | 'nada' | null;
  hat: Value<typeof HATS> | Value<typeof SKIN_HATS> | null;
  glasses: Value<typeof GLASSES> | null;
  mask: Value<typeof MASKS> | null;
  ear: Value<typeof EARS> | null;
  neck: Value<typeof NECKS> | null;
  wrist: Value<typeof WRISTS> | null;
  back: Value<typeof BACKS> | null;
  left: Value<typeof LEFT_HANDS> | Value<typeof SKIN_LEFT_HANDS> | null;
  right: Value<typeof RIGHT_HANDS> | Value<typeof SKIN_RIGHT_HANDS> | null;
  /** As cores que a pessoa trocou: a parte vestida e a zona dela, como `roupa.a`. O resto fica como a peça chega. */
  paints: Readonly<Record<string, string>>;
  /** Mascote (ADR-123): quem é, o que veste e se a pessoa vai montada nele. */
  pet: PetName | null;
  gear: Gear | null;
  ride: boolean;
  /** O nível do mascote, que o servidor escreve: diz de que tamanho ele está. */
  petLevel: number;
  aura: Value<typeof AURAS> | null;
  /** Estágio da lendária que a pessoa quer vestir; nulo = o primeiro (ADR-106). */
  stage: Value<typeof STAGES> | null;
  /** Pedestal de lendária; nulo = o de sempre. */
  stand: Legend | null;
}

/** O nome de cada parte vestida nas cores guardadas. */
export const PAINT_SLOTS = {
  outfit: 'roupa',
  legs: 'calca',
  feet: 'pes',
  gloves: 'luvas',
  hat: 'chapeu',
  glasses: 'oculos',
  mask: 'mascara',
  ear: 'brinco',
  neck: 'colar',
  wrist: 'pulso',
  back: 'costas',
  left: 'esq',
  right: 'dir',
} as const satisfies Partial<Record<keyof CharacterLook, string>>;
export type PieceSlot = keyof typeof PAINT_SLOTS;

/** O personagem de quem ainda não mexeu em nada: o Guardião, para vestir peça por peça. */
export const DEFAULT_LOOK: CharacterLook = {
  body: 'm',
  skin: '#f6c7a4',
  eyes: 'gota',
  eyeColor: '#2f7fd0',
  brows: 'arco',
  mouth: 'sorriso',
  mark: 'limpo',
  markColor: '#d23b2c',
  hair: 'curto',
  hairColor: '#3a2216',
  beard: null,
  beardColor: null,
  outfit: 'guardiao',
  legs: null,
  feet: null,
  gloves: null,
  hat: null,
  glasses: null,
  mask: null,
  ear: null,
  neck: null,
  wrist: null,
  back: null,
  left: 'traje',
  right: 'traje',
  paints: {},
  pet: null,
  gear: null,
  ride: false,
  petLevel: 1,
  aura: null,
  stage: null,
  stand: null,
};

/** Um visual guardado para trocar com um toque (ADR-096). */
export interface CharacterVersion {
  id: string;
  name: string;
  look: CharacterLook;
}
export const MAX_VERSIONS = 8;

export interface CharacterPreset {
  key: string;
  /** O pedaço de nome que puxa um modelo ("samuraik"). */
  hint: string;
  label: string;
  /** Uma linha sobre o jeito dele. */
  motto: string;
  style: Style;
  look: CharacterLook;
}

const preset = (
  key: string,
  hint: string,
  label: string,
  motto: string,
  style: Style,
  look: Partial<CharacterLook>,
): CharacterPreset => ({ key, hint, label, motto, style, look: { ...DEFAULT_LOOK, ...look } });

/**
 * Modelos prontos: um ponto de partida, para trocar à vontade. São também o boneco de cada herói sem
 * personagem montado, na ordem do cadastro; por isso os novos entram sempre no fim.
 */
export const PRESETS: readonly CharacterPreset[] = [
  preset('cavaleiro', 'cavaleir', 'Cavaleiro', 'Força e honra', 'fantasia', {
    eyes: 'serio',
    brows: 'brava',
    skin: '#e0a077',
    outfit: 'cavaleiro',
    hat: 'elmo',
    back: 'capa',
  }),
  preset('arqueira', 'arqueir', 'Arqueira', 'Mira e paciência', 'fantasia', {
    body: 'f',
    eyes: 'cilios',
    eyeColor: '#3f8f52',
    hair: 'tranca',
    hairColor: '#e0662a',
    outfit: 'arqueiro',
    ear: 'pena',
  }),
  preset('samurai', 'samurai', 'Samurai', 'Disciplina e tradição', 'anime', {
    eyes: 'afiados',
    eyeColor: '#5a3218',
    brows: 'brava',
    mouth: 'torta',
    hairColor: '#231510',
    outfit: 'samurai',
    hat: 'kabuto',
  }),
  preset('astronauta', 'astronaut', 'Astronauta', 'Sempre um pouco mais longe', 'futuro', {
    skin: '#8a5232',
    eyes: 'serio',
    eyeColor: '#5a3218',
    brows: 'reta',
    hairColor: '#231510',
    outfit: 'astronauta',
    hat: 'astronauta',
  }),
  preset('mago', 'mago', 'Mago', 'Conhecimento e poder', 'fantasia', {
    eyeColor: '#7a4fd0',
    brows: 'grossa',
    hair: 'longo',
    hairColor: '#dfe3ee',
    beard: 'longa',
    outfit: 'mago',
    hat: 'mago',
  }),
  preset('ninja', 'ninja', 'Ninja', 'Velocidade e silêncio', 'anime', {
    body: 'f',
    skin: '#ffe0cc',
    eyes: 'afiados',
    eyeColor: '#c8231c',
    mouth: 'seria',
    hair: 'franja',
    hairColor: '#231510',
    outfit: 'ninja',
    hat: 'faixa',
    mask: 'ninja',
  }),
  preset('viking', 'viking', 'Viking', 'Coragem e resistência', 'fantasia', {
    eyes: 'bravos',
    brows: 'brava',
    mouth: 'dentes',
    hair: 'longo',
    hairColor: '#f0b040',
    beard: 'trancada',
    outfit: 'viking',
    hat: 'viking',
  }),
  preset('pirata', 'pirata', 'Pirata', 'Aventura sem limites', 'fantasia', {
    skin: '#b9774d',
    eyeColor: '#5a3218',
    mouth: 'ouro',
    hair: 'longo',
    hairColor: '#231510',
    beard: 'curta',
    outfit: 'pirata',
    hat: 'pirata',
    glasses: 'tapaolho',
  }),
  preset('elfa', 'elf', 'Guardiã élfica', 'Natureza e liberdade', 'fantasia', {
    body: 'f',
    skin: '#ffe0cc',
    eyes: 'anime',
    eyeColor: '#3f8f52',
    hair: 'longo',
    hairColor: '#f7dc8a',
    ear: 'elfo',
    outfit: 'arqueiro',
    paints: { 'roupa.a': '#e9e6df', 'roupa.e': '#3f9a52', 'roupa.h': '#8a5a34' },
    hat: 'tiara',
  }),
  preset('rei', 'rei', 'Rei', 'Liderança e sabedoria', 'fantasia', {
    skin: '#ecb58c',
    eyes: 'serio',
    eyeColor: '#5a3218',
    brows: 'grossa',
    mouth: 'seria',
    hair: 'ondulado',
    hairColor: '#8f96a8',
    beard: 'cerrada',
    outfit: 'rei',
    hat: 'coroa',
  }),
  preset('paladina', 'paladin', 'Paladina', 'Luz e proteção', 'fantasia', {
    body: 'f',
    skin: '#a1643f',
    eyes: 'anime',
    eyeColor: '#e8a92c',
    hair: 'nago',
    hairColor: '#231510',
    outfit: 'paladino',
  }),
  preset('barbaro', 'barbar', 'Bárbaro', 'Só avança', 'fantasia', {
    eyes: 'bravos',
    eyeColor: '#a8682c',
    brows: 'brava',
    skin: '#e0a077',
    mouth: 'dentes',
    mark: 'pintura',
    hair: 'viking',
    hairColor: '#b5462a',
    beard: 'trancada',
    outfit: 'barbaro',
  }),
  preset('moderno', 'gamer', 'Guardião moderno', 'Estilo e atitude', 'casual', {
    eyes: 'serio',
    eyeColor: '#5a3218',
    hair: 'topete',
    outfit: 'moletom',
    paints: { 'roupa.a': '#5a8cff' },
    hat: 'fone',
    wrist: 'inteligente',
  }),
  preset('executivo', 'execut', 'Executivo', 'Reunião às nove, chefão às dez', 'executivo', {
    skin: '#8a5232',
    eyeColor: '#17100c',
    hair: 'social',
    hairColor: '#231510',
    beard: 'curta',
    outfit: 'terno',
    glasses: 'quadrado',
    wrist: 'relogio',
    right: 'celular',
  }),
  preset('estudante', 'estud', 'Estudante', 'Mochila cheia de jogos', 'casual', {
    body: 'f',
    skin: '#cc8a5f',
    eyes: 'cilios',
    eyeColor: '#5a3218',
    mark: 'sardas',
    hair: 'cacheado',
    outfit: 'colegial',
    paints: { 'roupa.a': '#d23b2c' },
    glasses: 'redondo',
    back: 'mochila',
    right: 'portatil',
  }),
  preset('atleta', 'atlet', 'Atleta', 'Mais uma partida', 'esporte', {
    skin: '#5c3421',
    eyeColor: '#17100c',
    mouth: 'dentes',
    hair: 'dread',
    hairColor: '#231510',
    outfit: 'basquete',
    hat: 'testeira',
    neck: 'medalha',
    right: 'trofeu',
  }),
  preset('rockeira', 'rock', 'Estrela do rock', 'No volume máximo', 'casual', {
    body: 'f',
    skin: '#ffe0cc',
    eyes: 'serio',
    eyeColor: '#7a4fd0',
    mouth: 'batom',
    hair: 'undercut',
    hairColor: '#e0457b',
    ear: 'argola',
    outfit: 'jaqueta',
    neck: 'corrente',
    left: 'guitarra',
  }),
  preset('cyber', 'cyber', 'Cyberpunk', 'Tecnologia e atitude', 'futuro', {
    eyes: 'afiados',
    eyeColor: '#1fb0a4',
    brows: 'reta',
    skin: '#724228',
    mark: 'circuito',
    markColor: '#1fa39a',
    mouth: 'torta',
    hair: 'rabo',
    hairColor: '#8a5af0',
    outfit: 'techwear',
    glasses: 'viseira',
    left: 'cristal',
  }),
  preset('inventora', 'invent', 'Inventora', 'Se quebrou, melhora', 'futuro', {
    body: 'f',
    skin: '#f9d3b4',
    eyes: 'anime',
    eyeColor: '#1fb0a4',
    mark: 'sardas',
    hair: 'maria',
    hairColor: '#e0662a',
    outfit: 'jaleco',
    glasses: 'aventureiro',
  }),
  preset('sombra', 'sombr', 'Lâmina das sombras', 'Silêncio e precisão', 'anime', {
    eyes: 'afiados',
    brows: 'brava',
    skin: '#ecb58c',
    eyeColor: '#e8a92c',
    mouth: 'seria',
    hair: 'bagunca',
    hairColor: '#5a1f1a',
    mask: 'ninja',
    paints: { 'mascara.a': '#22202a' },
    outfit: 'sombra',
  }),
  preset('cacadora', 'cacad', 'Caçadora da noite', 'Não perde o rastro', 'anime', {
    body: 'f',
    skin: '#ffe6d9',
    eyes: 'felino',
    eyeColor: '#c8231c',
    brows: 'fina',
    mouth: 'presas',
    mark: 'cicatriz',
    hair: 'chanel',
    hairColor: '#231510',
    outfit: 'jaqueta',
    paints: { 'roupa.a': '#5a1420', 'roupa.b': '#1d1d24' },
    back: 'morcego',
    left: 'montante',
  }),
  preset('lutador', 'lutad', 'Lutador', 'Treino, treino e mais treino', 'anime', {
    eyes: 'bravos',
    brows: 'brava',
    skin: '#724228',
    eyeColor: '#5a3218',
    mouth: 'dentes',
    hair: 'samurai',
    hairColor: '#231510',
    beard: 'cavanhaque',
    outfit: 'kimono',
    paints: { 'roupa.a': '#e9e6df', 'roupa.b': '#1d1d24', 'roupa.c': '#e9e6df' },
    wrist: 'munhequeira',
  }),
  preset('exploradora', 'explor', 'Exploradora', 'Todo mapa tem um canto vazio', 'anime', {
    body: 'f',
    skin: '#b9774d',
    eyes: 'anime',
    eyeColor: '#a8682c',
    hair: 'ondulado',
    hairColor: '#7a4526',
    outfit: 'explorador',
    hat: 'cowboy',
    back: 'mochila',
    paints: { 'costas.a': '#8a5a34', 'costas.b': '#6a4426' },
  }),
  preset('diretora', 'diretor', 'Diretora', 'Decide rápido e joga melhor', 'executivo', {
    body: 'f',
    skin: '#a1643f',
    eyes: 'cilios',
    eyeColor: '#5a3218',
    mouth: 'batom',
    hair: 'cortina',
    hairColor: '#231510',
    ear: 'perola',
    outfit: 'tailleur',
    neck: 'perolas',
    wrist: 'cronografo',
    right: 'caneca',
  }),
  preset('piloto', 'pilot', 'Piloto', 'Freia só na linha de chegada', 'esporte', {
    eyes: 'serio',
    mouth: 'torta',
    hair: 'jogado',
    hairColor: '#f0b040',
    outfit: 'piloto',
    right: 'trofeu',
  }),
  preset('druida', 'druid', 'Druida', 'Conversa com a floresta', 'fantasia', {
    skin: '#724228',
    eyes: 'anime',
    eyeColor: '#3f8f52',
    hair: 'trancinhas',
    hairColor: '#5a1f1a',
    outfit: 'druida',
    hat: 'flores',
  }),
  preset('patrulheiro', 'patrulh', 'Patrulheiro estelar', 'Ronda até a última estrela', 'futuro', {
    skin: '#ecb58c',
    eyes: 'anime',
    eyeColor: '#1fb0a4',
    hair: 'quadrado',
    hairColor: '#22408f',
    outfit: 'exo',
  }),
  preset('guardiao', 'guardiao', 'Guardião', 'Toda jornada começa aqui', 'anime', DEFAULT_LOOK),
  preset('guardia', 'guardia', 'Guardiã', 'Toda jornada começa aqui', 'anime', {
    body: 'f',
    eyes: 'cilios',
    hair: 'cortina',
    hairColor: '#7a3326',
  }),
];

const one = <T extends readonly { value: string }[]>(options: T) =>
  z.enum(options.map((option) => option.value) as [T[number]['value'], ...T[number]['value'][]]);
const hex = z.string().regex(/^#[0-9a-f]{6}$/);
const maybe = <T extends readonly { value: string }[]>(options: T) =>
  one(options).nullable().catch(null);
const color = (own: string) => hex.catch(own);
const outfit = z.union([one(OUTFITS), one(SKIN_OUTFITS)]);
const PAINT = /^[a-z]{2,10}\.[a-z]$/;
/** Cor de parte que não existe não vale nada, mas também não estraga as outras. */
const paints = z
  .record(z.string(), z.unknown())
  .catch({})
  .transform((all) =>
    Object.fromEntries(
      Object.entries(all).flatMap(([key, value]) => {
        const own = hex.safeParse(value);
        return PAINT.test(key) && own.success ? [[key, own.data]] : [];
      }),
    ),
  );

/** Peça que esta versão não conhece volta ao padrão, sem perder o resto. */
const lookSchema = z.object({
  body: one(BODIES).catch('m'),
  skin: color(DEFAULT_LOOK.skin),
  eyes: one(EYES).catch('gota'),
  eyeColor: color(DEFAULT_LOOK.eyeColor),
  brows: one(BROWS).catch('arco'),
  mouth: one(MOUTHS).catch('sorriso'),
  mark: one(MARKS).catch('limpo'),
  markColor: color(DEFAULT_LOOK.markColor),
  hair: one(HAIRS).nullable().catch(DEFAULT_LOOK.hair),
  hairColor: color(DEFAULT_LOOK.hairColor),
  beard: maybe(BEARDS),
  beardColor: hex.nullable().catch(null),
  outfit: outfit.catch(DEFAULT_LOOK.outfit),
  legs: outfit.nullable().catch(null),
  feet: outfit.nullable().catch(null),
  gloves: outfit.or(z.literal('nada')).nullable().catch(null),
  hat: z
    .union([one(HATS), one(SKIN_HATS)])
    .nullable()
    .catch(null),
  glasses: maybe(GLASSES),
  mask: maybe(MASKS),
  ear: maybe(EARS),
  neck: maybe(NECKS),
  wrist: maybe(WRISTS),
  back: maybe(BACKS),
  left: z
    .union([one(LEFT_HANDS), one(SKIN_LEFT_HANDS)])
    .nullable()
    .catch('traje'),
  right: z
    .union([one(RIGHT_HANDS), one(SKIN_RIGHT_HANDS)])
    .nullable()
    .catch('traje'),
  paints,
  pet: maybe(PETS),
  gear: z.enum(GEARS).nullable().catch(null),
  ride: z.boolean().catch(false),
  petLevel: z.number().int().min(1).max(PET_TOP).catch(1),
  aura: maybe(AURAS),
  stage: maybe(STAGES),
  stand: maybe(LEGENDS),
});

/** Os rostos inteiros de antes da ADR-096, agora em partes. */
const OLD_FACES: Record<string, Partial<CharacterLook>> = {
  feliz: {},
  sorriso: { mouth: 'sorriso' },
  cilios: { eyes: 'cilios' },
  confiante: { brows: 'torta', mouth: 'torta' },
  piscada: { eyes: 'piscada', mouth: 'sorriso' },
};
/** Antes da ADR-122 cada parte tinha uma cor só: ela entra na zona principal da peça. */
const OLD_COLORS: Record<string, string> = {
  outfitColor: 'roupa',
  hatColor: 'chapeu',
  glassesColor: 'oculos',
  maskColor: 'mascara',
  earColor: 'brinco',
  neckColor: 'colar',
  wristColor: 'pulso',
  backColor: 'costas',
  leftColor: 'esq',
  rightColor: 'dir',
};
/** Nestas roupas, a cor que se trocava não era a da primeira zona. */
const OLD_ZONES: Partial<Record<string, string>> = {
  cavaleiro: 'c',
  paladino: 'c',
  social: 'b',
  jaleco: 'b',
  rei: 'h',
  astronauta: 'b',
  exo: 'b',
};
const SKIN_NAMES: ReadonlySet<unknown> = new Set(SKIN_OUTFITS.map(({ value }) => value));

/** Aparência gravada antes: rosto numa peça só, capa numa chave própria e uma cor por parte. */
function upgrade(stored: Record<string, unknown>): Record<string, unknown> {
  const { face, cape, ...rest } = stored;
  const old = {
    ...(typeof face === 'string' ? OLD_FACES[face] : undefined),
    ...(typeof cape === 'string' && { back: 'capa', backColor: cape }),
    ...rest,
  } as Record<string, unknown>;
  if ('paints' in old) return old;
  const dyed = Object.entries(OLD_COLORS).flatMap(([key, slot]) => {
    const own = old[key];
    // As skins chegam nas cores delas; a do chapéu nulo era a da roupa, e cada chapéu agora tem a sua.
    if (typeof own !== 'string' || (slot === 'roupa' && SKIN_NAMES.has(old.outfit))) return [];
    const zone = slot === 'roupa' ? (OLD_ZONES[String(old.outfit)] ?? 'a') : 'a';
    return [[`${slot}.${zone}`, own]];
  });
  return dyed.length > 0 ? { ...old, paints: Object.fromEntries(dyed) as object } : old;
}

/** O que veio do servidor; `null` quando a pessoa ainda não montou (ou o servidor é antigo). */
export function parseLook(value: unknown): CharacterLook | null {
  const stored = z.record(z.string(), z.unknown()).safeParse(value);
  return stored.success ? lookSchema.parse(upgrade(stored.data)) : null;
}

/**
 * O que vai para o servidor. O que foi acrescentado depois só vai quando escolhido: um servidor anterior recusa
 * chaves que não conhece, e o personagem comum precisa continuar salvando.
 */
export function storedLook(
  look: CharacterLook,
): Record<string, string | boolean | null | Record<string, string>> {
  const { body, stage, stand, beardColor, legs, feet, gloves, paints: dyed } = look;
  // O nível é do servidor; do mascote vai só o que ele já pode usar.
  const pet = petOf(look);
  return {
    skin: look.skin,
    eyes: look.eyes,
    eyeColor: look.eyeColor,
    brows: look.brows,
    mouth: look.mouth,
    mark: look.mark,
    markColor: look.markColor,
    hair: look.hair,
    hairColor: look.hairColor,
    beard: look.beard,
    outfit: look.outfit,
    hat: look.hat,
    glasses: look.glasses,
    mask: look.mask,
    ear: look.ear,
    neck: look.neck,
    wrist: look.wrist,
    back: look.back,
    left: look.left,
    right: look.right,
    pet: look.pet,
    aura: look.aura,
    ...(body === 'f' && { body }),
    ...(stage && { stage }),
    ...(stand && { stand }),
    ...(beardColor && { beardColor }),
    ...(legs && { legs }),
    ...(feet && { feet }),
    ...(gloves && { gloves }),
    ...(pet?.gear && { gear: pet.gear }),
    ...(pet?.ride && { ride: true }),
    ...(Object.keys(dyed).length > 0 && { paints: { ...dyed } }),
  };
}

/** As cores guardadas, menos as de uma parte. */
const withoutPaints = (all: CharacterLook['paints'], slot: PieceSlot) =>
  Object.fromEntries(
    Object.entries(all).filter(([key]) => !key.startsWith(`${PAINT_SLOTS[slot]}.`)),
  );

/** Troca uma peça: a nova chega nas cores dela. */
export function putOn<S extends PieceSlot>(
  look: CharacterLook,
  slot: S,
  value: CharacterLook[S],
): CharacterLook {
  return look[slot] === value
    ? look
    : { ...look, [slot]: value, paints: withoutPaints(look.paints, slot) };
}

/** Muda a cor de uma zona; nulo devolve a cor com que a peça chegou. */
export function repaint(
  look: CharacterLook,
  slot: PieceSlot,
  zone: string,
  own: string | null,
): CharacterLook {
  const key = `${PAINT_SLOTS[slot]}.${zone}`;
  const rest = Object.fromEntries(Object.entries(look.paints).filter(([name]) => name !== key));
  return { ...look, paints: own ? { ...rest, [key]: own } : rest };
}

/** Devolve a uma peça as cores com que ela chegou. */
export const unpaint = (look: CharacterLook, slot: PieceSlot): CharacterLook => ({
  ...look,
  paints: withoutPaints(look.paints, slot),
});

/** As cores do mascote ficam em `mascote.x`, e as do que ele veste em `arreio.x`; no arquivo dele, estas são letras maiúsculas. */
const PET_PAINT = /^(mascote|arreio)[.]([a-z])$/;
const petPaint = (zone: string) =>
  zone === zone.toLowerCase() ? `mascote.${zone}` : `arreio.${zone.toLowerCase()}`;
const ofPet = (all: CharacterLook['paints'], pet: boolean) =>
  Object.fromEntries(Object.entries(all).filter(([key]) => PET_PAINT.test(key) === pet));

/** O mascote do jeito que aparece: só com o que o nível dele já abriu. */
export interface PetLook {
  name: PetName;
  level: number;
  gear: Gear | null;
  ride: boolean;
  /** As cores que a pessoa trocou, pela zona do arquivo dele. */
  colors: Readonly<Record<string, string>>;
}
export function petOf({ pet, petLevel, gear, ride, paints: dyed }: CharacterLook): PetLook | null {
  if (!pet) return null;
  const wears = gear && gearsOf(pet).includes(gear) && petLevel >= GEAR_LEVELS[gear];
  return {
    name: pet,
    level: petLevel,
    gear: wears ? gear : null,
    ride: ride && petKind(pet).mount && petLevel >= RIDE_LEVEL,
    colors: Object.fromEntries(
      Object.entries(dyed).flatMap(([key, own]) => {
        const [, kind, zone] = PET_PAINT.exec(key) ?? [];
        return zone ? [[kind === 'mascote' ? zone : zone.toUpperCase(), own]] : [];
      }),
    ),
  };
}

/** Só a pessoa. */
export const withoutPet = (look: CharacterLook): CharacterLook => ({
  ...look,
  pet: null,
  gear: null,
  ride: false,
  petLevel: 1,
  paints: ofPet(look.paints, false),
});

/** O mascote acompanha a pessoa: trocar de modelo ou de skin não o tira. */
export const keepPet = (
  { pet, gear, ride, petLevel, paints: dyed }: CharacterLook,
  next: CharacterLook,
): CharacterLook => ({
  ...next,
  pet,
  gear,
  ride,
  petLevel,
  paints: { ...ofPet(next.paints, false), ...ofPet(dyed, true) },
});

/** Chama outro mascote, que chega nas cores dele e sem traje. */
export const callPet = (look: CharacterLook, name: PetName | null, level: number): CharacterLook =>
  look.pet === name ? look : { ...withoutPet(look), pet: name, petLevel: name ? level : 1 };

/** Muda a cor de uma parte do mascote; nulo devolve a de nascença. */
export function repaintPet(look: CharacterLook, zone: string, own: string | null): CharacterLook {
  const key = petPaint(zone);
  const rest = Object.fromEntries(Object.entries(look.paints).filter(([name]) => name !== key));
  return { ...look, paints: own ? { ...rest, [key]: own } : rest };
}
export const unpaintPet = (look: CharacterLook): CharacterLook => ({
  ...look,
  paints: ofPet(look.paints, false),
});

/** Como o mascote fica numa fase dele, com o que ela abre; só para ver, porque o nível de verdade vem do uso. */
export function atStage(look: CharacterLook, stage: number): CharacterLook {
  if (!look.pet) return look;
  const { level, gear, ride } = stageOf(look.pet, stage);
  return { ...look, petLevel: level, gear, ride };
}

/** O que sai numa foto: sem efeito nem pedestal. `pets`: se o mascote aparece nela. */
export function pictured(look: CharacterLook, pets: boolean): CharacterLook {
  const pet = pets ? petOf(look) : null;
  const plain = { ...(pet ? look : withoutPet(look)), aura: null, stand: null };
  return pet ? { ...plain, gear: pet.gear, ride: pet.ride } : plain;
}

/** Um personagem ao acaso, para quem não sabe por onde começar. Só com peças livres. */
export function randomLook(random: () => number = Math.random): CharacterLook {
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T;
  const some = <T>(chance: number, items: readonly { value: T }[]) =>
    random() < chance ? pick(items).value : null;
  const paint = () => pick(OUTFIT_COLORS).value;
  const armed = random() < 0.35;
  const body = pick(BODIES).value;
  return {
    ...DEFAULT_LOOK,
    body,
    // Os tons de fantasia aparecem de vez em quando.
    skin: pick(random() < 0.92 ? SKINS.slice(0, 13) : SKINS).value,
    eyes: pick(EYES).value,
    eyeColor: pick(EYE_COLORS).value,
    brows: pick(BROWS).value,
    mouth: pick(MOUTHS).value,
    mark: random() < 0.6 ? 'limpo' : pick(MARKS).value,
    markColor: paint(),
    hair: some(0.95, HAIRS),
    hairColor: pick(HAIR_COLORS).value,
    beard: some(body === 'm' ? 0.35 : 0, BEARDS),
    outfit: pick(OUTFITS).value,
    hat: some(0.45, HATS),
    glasses: some(0.25, GLASSES),
    mask: some(0.08, MASKS),
    ear: some(0.2, EARS),
    neck: some(0.25, NECKS),
    wrist: some(0.25, WRISTS),
    back: some(0.25, BACKS),
    left: armed ? pick(LEFT_HANDS.slice(1)).value : 'traje',
    // Metade sai com a peça principal noutra cor.
    paints: random() < 0.5 ? { 'roupa.a': paint() } : {},
  };
}

const LEGEND_NAMES: ReadonlySet<string> = new Set(LEGENDS.map(({ value }) => value));

/** A lendária vestida por inteiro: só assim ela flutua, evolui e tem entrada (ADR-106). */
export function fullLegend({ outfit, hat }: Pick<CharacterLook, 'outfit' | 'hat'>): Legend | null {
  return outfit === hat && LEGEND_NAMES.has(outfit) ? (outfit as Legend) : null;
}

const FESTIVE_NAMES: ReadonlySet<string> = new Set(FESTIVE_SKINS);

/** Lendária ou skin de festa vestida por inteiro: tem entrada, algo que flutua, efeito e pedestal. */
export function showpiece(look: Pick<CharacterLook, 'outfit' | 'hat'>): Showpiece | null {
  const festive = look.outfit === look.hat && FESTIVE_NAMES.has(look.outfit);
  return festive ? (look.outfit as FestiveSkin) : fullLegend(look);
}

/** Coleção e etapa das skins de coleção que não são lendárias (ADR-116). */
const COLLECTION_STEPS: Partial<Record<string, { legend: Legend; epic: boolean }>> = {
  capita: { legend: 'corsario', epic: false },
  navegador: { legend: 'corsario', epic: true },
  cacadora: { legend: 'ceifador', epic: false },
  fantasma: { legend: 'ceifador', epic: true },
  brasa: { legend: 'monge', epic: false },
  tambor: { legend: 'monge', epic: true },
  plasma: { legend: 'estelar', epic: false },
  ronin: { legend: 'estelar', epic: true },
  runas: { legend: 'tempestade', epic: false },
  cartografo: { legend: 'tempestade', epic: true },
  jade: { legend: 'trovao', epic: false },
  aurora: { legend: 'trovao', epic: true },
};

/** Rara ou épica de coleção vestida por inteiro: em qual coleção ela está e se é a épica. */
export function collectionStep({ outfit, hat }: Pick<CharacterLook, 'outfit' | 'hat'>) {
  return outfit === hat ? (COLLECTION_STEPS[outfit] ?? null) : null;
}

/** O personagem pronto vestido: um modelo inteiro, com rosto e cabelo próprios (ADR-121). */
export const closedSkin = ({ outfit }: Pick<CharacterLook, 'outfit'>): ClosedSkin | null =>
  CLOSED_SKINS.find((item) => item === outfit) ?? null;
