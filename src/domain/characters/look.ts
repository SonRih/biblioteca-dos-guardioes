import { z } from 'zod';

import {
  AURAS,
  BACKS,
  BODIES,
  BEARDS,
  BROWS,
  CLOSED_SKINS,
  EARS,
  EYE_COLORS,
  EYES,
  FIGURES,
  GLASSES,
  HAIR_COLORS,
  HAIRS,
  HATS,
  LEFT_HANDS,
  FESTIVE_SKINS,
  LEGENDS,
  MARKS,
  MASKS,
  MOUTHS,
  NECKS,
  OUTFIT_COLORS,
  OUTFITS,
  PETS,
  RIGHT_HANDS,
  SKIN_HATS,
  SKIN_LEFT_HANDS,
  SKIN_OUTFITS,
  SKIN_RIGHT_HANDS,
  SKINS,
  STAGES,
  WRISTS,
  type FestiveSkin,
  type ClosedSkin,
  type FigureName,
  type Legend,
  type Showpiece,
  type Style,
  type Value,
} from './catalog';

/**
 * Personagem montável (ADR-092 e ADR-096): um punhado de escolhas visuais. O app desenha com peças
 * próprias; o servidor guarda, confere o formato e só aceita peça de skin que a pessoa ganhou.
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
  /** Vale também para a barba e as sobrancelhas. */
  hairColor: string;
  beard: Value<typeof BEARDS> | null;
  outfit: Value<typeof OUTFITS> | Value<typeof SKIN_OUTFITS>;
  outfitColor: string;
  hat: Value<typeof HATS> | Value<typeof SKIN_HATS> | null;
  /** Nulo = a mesma cor da roupa. */
  hatColor: string | null;
  glasses: Value<typeof GLASSES> | null;
  glassesColor: string;
  mask: Value<typeof MASKS> | null;
  maskColor: string;
  ear: Value<typeof EARS> | null;
  earColor: string;
  neck: Value<typeof NECKS> | null;
  neckColor: string;
  wrist: Value<typeof WRISTS> | null;
  wristColor: string;
  back: Value<typeof BACKS> | null;
  backColor: string;
  left: Value<typeof LEFT_HANDS> | Value<typeof SKIN_LEFT_HANDS> | null;
  leftColor: string;
  right: Value<typeof RIGHT_HANDS> | Value<typeof SKIN_RIGHT_HANDS> | null;
  rightColor: string;
  /** Mascote ao lado, na cor escolhida (ADR-097). */
  pet: Value<typeof PETS> | null;
  petColor: string;
  aura: Value<typeof AURAS> | null;
  /** Estágio da lendária que a pessoa quer vestir; nulo = o primeiro (ADR-106). */
  stage: Value<typeof STAGES> | null;
  /** Pedestal de lendária; nulo = o de sempre. */
  stand: Legend | null;
}

/** O ponto de partida de tudo o que é montado com peças: moletom âmbar e headset. */
export const DEFAULT_LOOK: CharacterLook = {
  body: 'm',
  skin: '#e0a077',
  eyes: 'gota',
  eyeColor: '#17100c',
  brows: 'arco',
  mouth: 'aberta',
  mark: 'rubor',
  markColor: '#d23b2c',
  hair: 'curto',
  hairColor: '#3a2216',
  beard: null,
  outfit: 'moletom',
  outfitColor: '#f0932b',
  hat: 'fone',
  hatColor: null,
  glasses: null,
  glassesColor: '#1d1d24',
  mask: null,
  maskColor: '#1d1d24',
  ear: null,
  earColor: '#d23b2c',
  neck: null,
  neckColor: '#d23b2c',
  wrist: null,
  wristColor: '#1d1d24',
  back: null,
  backColor: '#d23b2c',
  left: 'traje',
  leftColor: '#d23b2c',
  right: 'traje',
  rightColor: '#5a8cff',
  pet: null,
  petColor: '#f0932b',
  aura: null,
  stage: null,
  stand: null,
};

/** O personagem de quem ainda não mexeu em nada: o Guardião, com corpo e cores para escolher (ADR-121). */
export const STARTER_LOOK: CharacterLook = {
  ...DEFAULT_LOOK,
  skin: '#f6c7a4',
  eyeColor: '#2f7fd0',
  mark: 'limpo',
  hairColor: '#3a2216',
  outfit: 'guardiao',
  outfitColor: '#4a4f66',
  hat: null,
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
    mouth: 'sorriso',
    outfit: 'cavaleiro',
    outfitColor: '#d23b2c',
    hat: 'elmo',
    back: 'capa',
  }),
  preset('arqueira', 'arqueir', 'Arqueira', 'Mira e paciência', 'fantasia', {
    body: 'f',
    skin: '#f6c7a4',
    eyes: 'cilios',
    hair: 'tranca',
    hairColor: '#e0662a',
    outfit: 'arqueiro',
    outfitColor: '#3f9a52',
    hat: 'capuz',
  }),
  preset('samurai', 'samurai', 'Samurai', 'Disciplina e tradição', 'anime', {
    eyes: 'afiados',
    brows: 'brava',
    skin: '#f6c7a4',
    mouth: 'torta',
    hairColor: '#231510',
    outfit: 'samurai',
    outfitColor: '#d23b2c',
    hat: 'kabuto',
  }),
  preset('astronauta', 'astronaut', 'Astronauta', 'Sempre um pouco mais longe', 'futuro', {
    skin: '#8a5232',
    eyes: 'serio',
    brows: 'reta',
    mouth: 'sorriso',
    hair: 'curto',
    hairColor: '#231510',
    outfit: 'astronauta',
    hat: 'astronauta',
  }),
  preset('mago', 'mago', 'Mago', 'Conhecimento e poder', 'fantasia', {
    skin: '#f6c7a4',
    mouth: 'sorriso',
    hair: 'longo',
    hairColor: '#f2f2f6',
    beard: 'longa',
    outfit: 'mago',
    outfitColor: '#7a4fd0',
    hat: 'mago',
  }),
  preset('ninja', 'ninja', 'Ninja', 'Velocidade e silêncio', 'anime', {
    body: 'f',
    skin: '#ffe0cc',
    eyes: 'cilios',
    hair: 'franja',
    hairColor: '#231510',
    outfit: 'ninja',
    outfitColor: '#4a4f66',
    hat: 'faixa',
  }),
  preset('viking', 'viking', 'Viking', 'Coragem e resistência', 'fantasia', {
    eyes: 'bravos',
    brows: 'brava',
    skin: '#f6c7a4',
    hair: 'longo',
    hairColor: '#f0b040',
    beard: 'longa',
    outfit: 'viking',
    outfitColor: '#2f7fb0',
    hat: 'viking',
  }),
  preset('pirata', 'pirata', 'Pirata', 'Aventura sem limites', 'fantasia', {
    skin: '#b9774d',
    eyes: 'piscada',
    mouth: 'sorriso',
    hair: 'longo',
    hairColor: '#231510',
    beard: 'curta',
    outfit: 'pirata',
    outfitColor: '#2f7fb0',
    hat: 'pirata',
  }),
  preset('elfa', 'elf', 'Guardiã élfica', 'Natureza e liberdade', 'fantasia', {
    body: 'f',
    skin: '#ffe0cc',
    eyes: 'anime',
    eyeColor: '#3f8f52',
    mouth: 'sorriso',
    hair: 'longo',
    hairColor: '#231510',
    ear: 'elfo',
    outfit: 'arqueiro',
    outfitColor: '#3f9a52',
    hat: 'tiara',
    back: 'aljava',
    backColor: '#e9e6df',
  }),
  preset('rei', 'rei', 'Rei', 'Liderança e sabedoria', 'fantasia', {
    skin: '#ecb58c',
    eyes: 'serio',
    eyeColor: '#5a3218',
    brows: 'grossa',
    mouth: 'seria',
    beard: 'cerrada',
    outfit: 'rei',
    outfitColor: '#8c1f28',
    hat: 'coroa',
    left: 'cetro',
    right: null,
  }),
  preset('paladina', 'paladin', 'Paladina', 'Luz e proteção', 'fantasia', {
    body: 'f',
    skin: '#a1643f',
    eyes: 'anime',
    eyeColor: '#e8a92c',
    mouth: 'sorriso',
    hair: 'nago',
    hairColor: '#231510',
    outfit: 'paladino',
    outfitColor: '#2f7fb0',
    hat: null,
    back: 'capa',
    backColor: '#e9e6df',
    left: 'martelo',
    leftColor: '#f0932b',
    right: 'escudo',
    rightColor: '#2f7fb0',
  }),
  preset('barbaro', 'barbar', 'Bárbaro', 'Só avança', 'fantasia', {
    eyes: 'bravos',
    brows: 'brava',
    skin: '#e0a077',
    mouth: 'dentes',
    mark: 'pintura',
    hair: 'samurai',
    hairColor: '#b5462a',
    beard: 'trancada',
    outfit: 'barbaro',
    hat: null,
    left: 'machado',
    right: 'broquel',
    rightColor: '#d23b2c',
  }),
  preset('moderno', 'gamer', 'Guardião moderno', 'Estilo e atitude', 'casual', {
    eyes: 'serio',
    brows: 'arco',
    skin: '#f6c7a4',
    eyeColor: '#5a3218',
    hair: 'topete',
    hairColor: '#3a2216',
    outfitColor: '#5a8cff',
    hatColor: '#1d1d24',
    glasses: 'escuro',
    wrist: 'inteligente',
  }),
  preset('executivo', 'execut', 'Executivo', 'Reunião às nove, chefão às dez', 'executivo', {
    skin: '#8a5232',
    eyes: 'gota',
    mouth: 'sorriso',
    hair: 'raspado',
    hairColor: '#231510',
    beard: 'rala',
    outfit: 'terno',
    outfitColor: '#2b3350',
    hat: null,
    glasses: 'quadrado',
    wrist: 'relogio',
    left: null,
    right: 'celular',
    rightColor: '#1d1d24',
  }),
  preset('estudante', 'estud', 'Estudante', 'Mochila cheia de jogos', 'casual', {
    skin: '#cc8a5f',
    eyes: 'cilios',
    hair: 'cacheado',
    hairColor: '#3a2216',
    outfit: 'colegial',
    outfitColor: '#d23b2c',
    hat: null,
    glasses: 'redondo',
    back: 'mochila',
    backColor: '#ffd23a',
    left: null,
    right: 'portatil',
    rightColor: '#1fa39a',
  }),
  preset('atleta', 'atlet', 'Atleta', 'Mais uma partida', 'esporte', {
    skin: '#5c3421',
    mouth: 'dentes',
    hair: 'dread',
    hairColor: '#231510',
    outfit: 'basquete',
    outfitColor: '#7a4fd0',
    hat: null,
    neck: 'medalha',
    neckColor: '#ffd23a',
    wrist: 'munhequeira',
    wristColor: '#e9e6df',
    left: null,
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
    outfitColor: '#1d1d24',
    hat: null,
    neck: 'corrente',
    left: 'guitarra',
    leftColor: '#d23b2c',
    right: null,
  }),
  preset('cyber', 'cyber', 'Cyberpunk', 'Tecnologia e atitude', 'futuro', {
    eyes: 'afiados',
    brows: 'reta',
    skin: '#724228',
    mark: 'circuito',
    mouth: 'torta',
    hair: 'rabo',
    hairColor: '#8a5af0',
    outfit: 'techwear',
    outfitColor: '#1fa39a',
    hat: null,
    glasses: 'viseira',
    glassesColor: '#1fa39a',
    left: 'cristal',
    leftColor: '#1fa39a',
    right: null,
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
    outfitColor: '#1fa39a',
    hat: null,
    glasses: 'aventureiro',
    glassesColor: '#8a5a34',
    left: null,
    right: 'pocao',
    rightColor: '#3f9a52',
  }),
  preset('sombra', 'sombr', 'Lâmina das sombras', 'Silêncio e precisão', 'anime', {
    eyes: 'afiados',
    brows: 'brava',
    skin: '#ecb58c',
    eyeColor: '#e8a92c',
    hair: 'bagunca',
    hairColor: '#5a1f1a',
    mask: 'ninja',
    maskColor: '#2b3350',
    outfit: 'sombra',
    outfitColor: '#1fa39a',
    hat: null,
    neck: 'cachecol',
    neckColor: '#1fa39a',
    left: 'katana',
    leftColor: '#1fa39a',
    right: null,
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
    outfitColor: '#8c1f28',
    hat: null,
    back: 'morcego',
    backColor: '#8c1f28',
    left: 'montante',
    leftColor: '#d23b2c',
    right: null,
  }),
  preset('lutador', 'lutad', 'Lutador', 'Treino, treino e mais treino', 'anime', {
    eyes: 'bravos',
    brows: 'brava',
    skin: '#724228',
    eyeColor: '#5a3218',
    mouth: 'dentes',
    hair: 'dread',
    hairColor: '#231510',
    beard: 'cavanhaque',
    outfit: 'kimono',
    outfitColor: '#8c1f28',
    hat: null,
    wrist: 'munhequeira',
    wristColor: '#ffd23a',
    left: null,
    right: 'trofeu',
  }),
  preset('exploradora', 'explor', 'Exploradora', 'Todo mapa tem um canto vazio', 'anime', {
    body: 'f',
    skin: '#b9774d',
    eyes: 'anime',
    eyeColor: '#a8682c',
    hair: 'ondulado',
    hairColor: '#7a4526',
    outfit: 'explorador',
    outfitColor: '#8a5a34',
    hat: 'cowboy',
    neck: 'pingente',
    neckColor: '#1fa39a',
    back: 'mochila',
    backColor: '#3f9a52',
    left: 'lanterna',
    right: null,
  }),
  preset('diretora', 'diretor', 'Diretora', 'Decide rápido e joga melhor', 'executivo', {
    body: 'f',
    skin: '#a1643f',
    eyes: 'cilios',
    mouth: 'batom',
    hair: 'cortina',
    hairColor: '#231510',
    ear: 'perola',
    outfit: 'tailleur',
    outfitColor: '#8c1f28',
    hat: null,
    neck: 'perolas',
    wrist: 'cronografo',
    wristColor: '#2b3350',
    left: null,
    right: 'caneca',
    rightColor: '#e9e6df',
  }),
  preset('piloto', 'pilot', 'Piloto', 'Freia só na linha de chegada', 'esporte', {
    skin: '#f6c7a4',
    eyes: 'serio',
    eyeColor: '#2f7fd0',
    mouth: 'torta',
    hair: 'jogado',
    hairColor: '#f0b040',
    outfit: 'piloto',
    outfitColor: '#d23b2c',
    hat: null,
    left: null,
    right: 'trofeu',
  }),
  preset('druida', 'druid', 'Druida', 'Conversa com a floresta', 'fantasia', {
    skin: '#724228',
    eyes: 'anime',
    eyeColor: '#3f8f52',
    mouth: 'sorriso',
    hair: 'trancinhas',
    hairColor: '#5a1f1a',
    outfit: 'druida',
    outfitColor: '#3f9a52',
    hat: 'flores',
    hatColor: '#ff7fa8',
    left: 'cajado',
    leftColor: '#3f9a52',
    right: null,
  }),
  preset('patrulheiro', 'patrulh', 'Patrulheiro estelar', 'Ronda até a última estrela', 'futuro', {
    skin: '#ecb58c',
    eyes: 'anime',
    eyeColor: '#1fb0a4',
    hair: 'quadrado',
    hairColor: '#22408f',
    outfit: 'exo',
    outfitColor: '#e9e6df',
    hat: 'antenas',
    left: 'canhao',
    leftColor: '#5a8cff',
    right: null,
  }),
  preset('guardiao', 'guardiao', 'Guardião', 'Toda jornada começa aqui', 'anime', STARTER_LOOK),
  preset('guardia', 'guardia', 'Guardiã', 'Toda jornada começa aqui', 'anime', {
    ...STARTER_LOOK,
    body: 'f',
    hairColor: '#7a3326',
  }),
];

const one = <T extends readonly { value: string }[]>(options: T) =>
  z.enum(options.map((option) => option.value) as [T[number]['value'], ...T[number]['value'][]]);
const hex = z.string().regex(/^#[0-9a-f]{6}$/);
const color = (key: keyof CharacterLook) => hex.catch(DEFAULT_LOOK[key] ?? '#d23b2c');
const maybe = <T extends readonly { value: string }[]>(options: T) =>
  one(options).nullable().catch(null);

/** Peça que esta versão não conhece volta ao padrão, sem perder o resto. */
const lookSchema = z.object({
  body: one(BODIES).catch('m'),
  skin: color('skin'),
  eyes: one(EYES).catch('gota'),
  eyeColor: color('eyeColor'),
  brows: one(BROWS).catch('arco'),
  mouth: one(MOUTHS).catch('aberta'),
  mark: one(MARKS).catch('rubor'),
  markColor: color('markColor'),
  hair: one(HAIRS).nullable().catch(DEFAULT_LOOK.hair),
  hairColor: color('hairColor'),
  beard: maybe(BEARDS),
  outfit: z.union([one(OUTFITS), one(SKIN_OUTFITS)]).catch(DEFAULT_LOOK.outfit),
  outfitColor: color('outfitColor'),
  hat: z
    .union([one(HATS), one(SKIN_HATS)])
    .nullable()
    .catch(null),
  hatColor: hex.nullable().catch(null),
  glasses: maybe(GLASSES),
  glassesColor: color('glassesColor'),
  mask: maybe(MASKS),
  maskColor: color('maskColor'),
  ear: maybe(EARS),
  earColor: color('earColor'),
  neck: maybe(NECKS),
  neckColor: color('neckColor'),
  wrist: maybe(WRISTS),
  wristColor: color('wristColor'),
  back: maybe(BACKS),
  backColor: color('backColor'),
  left: z
    .union([one(LEFT_HANDS), one(SKIN_LEFT_HANDS)])
    .nullable()
    .catch('traje'),
  leftColor: color('leftColor'),
  right: z
    .union([one(RIGHT_HANDS), one(SKIN_RIGHT_HANDS)])
    .nullable()
    .catch('traje'),
  rightColor: color('rightColor'),
  pet: maybe(PETS),
  petColor: color('petColor'),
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

/** Aparência gravada antes da ADR-096: rosto numa peça só e capa numa chave própria. */
function upgrade(stored: Record<string, unknown>): Record<string, unknown> {
  const { face, cape, ...rest } = stored;
  return {
    ...(typeof face === 'string' ? OLD_FACES[face] : undefined),
    ...(typeof cape === 'string' && { back: 'capa', backColor: cape }),
    ...rest,
  };
}

/** O que veio do servidor; `null` quando a pessoa ainda não montou (ou o servidor é antigo). */
export function parseLook(value: unknown): CharacterLook | null {
  const stored = z.record(z.string(), z.unknown()).safeParse(value);
  return stored.success ? lookSchema.parse(upgrade(stored.data)) : null;
}

/**
 * O que vai para o servidor. Corpo feminino, estágio e pedestal só quando escolhidos: um servidor anterior
 * recusa chaves que não conhece, e o personagem comum precisa continuar salvando.
 */
export function storedLook({
  body,
  stage,
  stand,
  ...look
}: CharacterLook): Record<string, string | null> {
  return {
    ...look,
    ...(body === 'f' && { body }),
    ...(stage && { stage }),
    ...(stand && { stand }),
  };
}

/** Um personagem ao acaso, para quem não sabe por onde começar. Só com peças livres. */
export function randomLook(random: () => number = Math.random): CharacterLook {
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T;
  const some = <T>(chance: number, items: readonly { value: T }[]) =>
    random() < chance ? pick(items).value : null;
  const paint = () => pick(OUTFIT_COLORS).value;
  const outfit = pick(OUTFITS).value;
  const armed = random() < 0.45;
  return {
    ...DEFAULT_LOOK,
    body: pick(BODIES).value,
    // Os tons de fantasia aparecem de vez em quando.
    skin: pick(random() < 0.9 ? SKINS.slice(0, 13) : SKINS).value,
    eyes: pick(EYES).value,
    eyeColor: pick(EYE_COLORS).value,
    brows: pick(BROWS).value,
    mouth: pick(MOUTHS).value,
    mark: random() < 0.6 ? 'rubor' : pick(MARKS).value,
    markColor: paint(),
    hair: some(0.95, HAIRS),
    hairColor: pick(HAIR_COLORS).value,
    beard: some(0.25, BEARDS),
    outfit,
    outfitColor: paint(),
    hat: some(0.5, HATS),
    hatColor: random() < 0.5 ? paint() : null,
    glasses: some(0.25, GLASSES),
    glassesColor: paint(),
    mask: some(0.08, MASKS),
    maskColor: paint(),
    ear: some(0.2, EARS),
    earColor: paint(),
    neck: some(0.25, NECKS),
    neckColor: paint(),
    wrist: some(0.25, WRISTS),
    wristColor: paint(),
    back: some(0.3, BACKS),
    backColor: paint(),
    left: armed ? pick(LEFT_HANDS.slice(1)).value : 'traje',
    leftColor: paint(),
    right: armed ? null : 'traje',
    rightColor: paint(),
  };
}

/** Trocar o que está numa mão. O conjunto do traje é um só: sai inteiro quando uma das mãos muda. */
export function withHand<S extends 'left' | 'right'>(
  look: CharacterLook,
  side: S,
  value: CharacterLook[S],
): CharacterLook {
  if (value === 'traje') return { ...look, left: 'traje', right: 'traje' };
  const other = side === 'left' ? 'right' : 'left';
  return { ...look, [other]: look[other] === 'traje' ? null : look[other], [side]: value };
}

/** Uma peça do desenho, de trás para a frente. */
export interface CharacterLayer {
  name: string;
  color: string | null;
  /** Flutua em volta da lendária: nos desenhos grandes, o app move esta camada à parte. */
  floating?: boolean;
  /** Numa imagem inteira, as partes que recebem cor própria (ADR-121). */
  dyes?: readonly { part: string; color: string }[];
}

/** Deixam o cabelo todo à mostra. */
const OPEN_HATS: ReadonlySet<CharacterLook['hat']> = new Set([
  null,
  'mareante',
  'carmesim',
  'veu',
  'fone',
  'coroa',
  'faixa',
  'cyber',
  'tiara',
  'aureola',
  'chifres',
  'gato',
  'vampiro',
  'ciborgue',
  'testeira',
  'laco',
  'flores',
  'antenas',
  'frevo',
  'brasa',
  'tambor',
  'plasma',
  'monge',
  'runas',
  'trovao',
  'relojoeira',
  'amarrada',
  'lua',
  'louros',
  'gemas',
]);
/** Mostram só as mechas da frente, por baixo da aba. */
const FRINGE_HATS: ReadonlySet<CharacterLook['hat']> = new Set([
  'capuz',
  'palha',
  'cowboy',
  'cartola',
  'gorro',
  'viradinho',
  'capacete',
  'valquiria',
  'boina',
  'pescador',
  'panama',
  'arraial',
  'cacadora',
  'jade',
  'corsario',
  'tempestade',
]);
/** Cobrem a cabeça inteira: nem o cabelo de trás aparece. */
const CLOSED_HATS: ReadonlySet<CharacterLook['hat']> = new Set([
  'crepusculo',
  'robo',
  'fantasma',
  'ceifador',
]);
/** Roupas com pele à mostra: o corpo entra por baixo. */
const BARE_OUTFITS: ReadonlySet<CharacterLook['outfit']> = new Set([
  'camiseta',
  'basquete',
  'futebol',
  'vestido',
  'barbaro',
  'tailleur',
  'regata',
  'frevo',
  'tambor',
]);
/** Roupas com luva própria e nada nas mãos: a luva vale também com "do traje". */
const GLOVED_OUTFITS: ReadonlySet<CharacterLook['outfit']> = new Set([
  'paladino',
  'sombra',
  'piloto',
  'exo',
]);

/** O chapéu deixa as mechas à vista de qualquer lado. */
export const showsFringe = (hat: CharacterLook['hat']) =>
  OPEN_HATS.has(hat) || hat === 'capuz' || hat === 'tempestade';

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

/** O que muda sozinho em duas lendárias: a hora do dia e a cor da nuvem. */
export interface LayerScene {
  night?: boolean;
  cloud?: string | null;
}

/**
 * Quem é cada personagem pronto: corpo, rosto e cabelo próprios (ADR-120). Os de acabamento alto trazem tudo no modelo,
 * e aqui só dizem o corpo e a cor de referência.
 */
const CAST: Record<ClosedSkin, Partial<CharacterLook>> = {
  mareante: {
    body: 'f',
    skin: '#e8b48f',
    eyes: 'afiados',
    eyeColor: '#3fa0ff',
    brows: 'arco',
    mouth: 'seria',
    hair: 'rabo',
    hairColor: '#23346e',
    outfitColor: '#2f6fd0',
  },
  relampago: { body: 'm', outfitColor: '#e8a92c' },
  alvorada: { body: 'm', outfitColor: '#2f5fd0' },
  carmesim: {
    body: 'm',
    skin: '#f0cdb4',
    eyes: 'acesos',
    eyeColor: '#ff3040',
    brows: 'brava',
    mouth: 'torta',
    mark: 'cicatriz',
    hair: 'corvo',
    hairColor: '#17151d',
    outfitColor: '#a3121f',
  },
  veu: {
    body: 'f',
    skin: '#f3d9cc',
    eyes: 'acesos',
    eyeColor: '#b06bff',
    brows: 'brava',
    mouth: 'batom',
    hair: 'longo',
    hairColor: '#d9d4ea',
    outfitColor: '#4a2a7a',
  },
  vazio: { body: 'm', outfitColor: '#8c1f28' },
  rastreadora: { body: 'f', outfitColor: '#1fa39a' },
};

/** O personagem pronto vestido por inteiro. O de acabamento alto não tem peças: a roupa sozinha já é ele. */
export function closedSkin({
  outfit,
  hat,
}: Pick<CharacterLook, 'outfit' | 'hat'>): ClosedSkin | null {
  const name = CLOSED_SKINS.find((item) => item === outfit) ?? null;
  return outfit === hat || FIGURES.some((figure) => figure === name) ? name : null;
}

/** O modelo inteiro que esta aparência usa (ADR-121); nulo quando ela é montada com peças. */
export function figureOf(look: Pick<CharacterLook, 'body' | 'outfit' | 'hat'>): FigureName | null {
  const name = look.outfit === 'guardiao' ? `guardiao-${look.body}` : closedSkin(look);
  return FIGURES.find((figure) => figure === name) ?? null;
}

/**
 * O que aparece: com um personagem pronto, o rosto, o cabelo e as peças são os dele; no Guardião, a pessoa escolhe o
 * corpo e as cores. O que ela montou fica guardado e volta quando ela troca de roupa; o efeito e o mascote continuam
 * os dela.
 */
export function shownLook(look: CharacterLook): CharacterLook {
  const closed = closedSkin(look);
  const own: Partial<CharacterLook> | null = closed
    ? { ...CAST[closed], outfit: closed, hat: closed }
    : figureOf(look) && {
        body: look.body,
        skin: look.skin,
        eyeColor: look.eyeColor,
        hairColor: look.hairColor,
        outfit: look.outfit,
        outfitColor: look.outfitColor,
        hat: null,
      };
  if (!own) return look;
  return {
    ...DEFAULT_LOOK,
    mark: 'limpo',
    ...own,
    left: 'traje',
    right: 'traje',
    aura: look.aura,
    pet: look.pet,
    petColor: look.petColor,
    stand: look.stand,
  };
}

/** No Guardião, as partes que recebem a cor que a pessoa escolhe: os nomes são os do modelo. */
export const FIGURE_PAINTS = [
  ['pele', 'skin'],
  ['olhos', 'eyeColor'],
  ['cabelo', 'hairColor'],
  ['blusa', 'outfitColor'],
] as const satisfies readonly (readonly [string, keyof CharacterLook])[];

/** Quais peças desenhar, na ordem, para esta aparência nesta pose. */
export function characterLayers(
  chosen: CharacterLook,
  seated: boolean,
  { night = false, cloud = null }: LayerScene = {},
): CharacterLayer[] {
  const look = shownLook(chosen);
  if (figureOf(look)) {
    const paints = look.outfit === 'guardiao' ? FIGURE_PAINTS : [];
    const dyes = paints.map(([part, key]) => ({ part, color: look[key] }));
    return [
      { name: `figura-${look.outfit}`, color: null, dyes },
      ...(look.pet === null ? [] : [{ name: `mascote-${look.pet}`, color: look.petColor }]),
    ];
  }
  const { hair, hat, hairColor, outfit, outfitColor, back, mask } = look;
  const open = OPEN_HATS.has(hat);
  // Óculos de aviação ficam na testa: não cabem debaixo de um chapéu fechado.
  const glasses = look.glasses === 'aventureiro' && !open ? null : look.glasses;
  // Sentado, os dois seguram o controle; em pé, o conjunto do traje ou o que a pessoa escolheu.
  const kit = seated || look.left === 'traje' || look.right === 'traje';
  const legend = seated ? null : fullLegend(look);
  const show = seated ? null : showpiece(look);
  const mist = legend === 'tempestade' && cloud ? cloud : outfitColor;
  const layers: (CharacterLayer | false)[] = [
    legend !== null && look.stage === 'tres' && { name: `fase3-${legend}`, color: outfitColor },
    show !== null && { name: `solto-${show}`, color: mist, floating: true },
    back !== null && {
      name: back === 'capa' ? 'capa' : `costas-${back}`,
      color: look.backColor,
    },
    hair !== null && !CLOSED_HATS.has(hat) && { name: `cabelo-${hair}-tras`, color: hairColor },
    { name: 'pescoco', color: look.skin },
    BARE_OUTFITS.has(outfit) && { name: 'corpo', color: look.skin },
    { name: `roupa-${outfit}`, color: outfitColor },
    back !== null && {
      name: back === 'capa' ? 'fecho' : `alca-${back}`,
      color: look.backColor,
    },
    look.neck !== null && { name: `colar-${look.neck}`, color: look.neckColor },
    look.wrist !== null && { name: `pulso-${look.wrist}`, color: look.wristColor },
    { name: 'pele', color: look.skin },
    { name: `marca-${look.mark}`, color: look.markColor },
    { name: `olhos-${look.eyes}`, color: look.eyeColor },
    { name: `sobrancelha-${look.brows}`, color: hairColor },
    mask === null && { name: `boca-${look.mouth}`, color: null },
    look.ear !== null && {
      name: `brinco-${look.ear}`,
      color: look.ear === 'elfo' ? look.skin : look.earColor,
    },
    look.beard !== null && mask === null && { name: `barba-${look.beard}`, color: hairColor },
    mask !== null && { name: `mascara-${mask}`, color: look.maskColor },
    hair !== null && { name: `cabelo-${hair}-base`, color: hairColor },
    hair !== null && open && { name: `cabelo-${hair}-volume`, color: hairColor },
    hair !== null &&
      (open || FRINGE_HATS.has(hat)) && { name: `cabelo-${hair}-mechas`, color: hairColor },
    glasses !== null && { name: `oculos-${glasses}`, color: look.glassesColor },
    hat !== null && { name: `chapeu-${hat}`, color: look.hatColor ?? outfitColor },
    seated && { name: 'controle', color: null },
    {
      name: kit && !seated && !GLOVED_OUTFITS.has(outfit) ? `frente-${outfit}` : `luva-${outfit}`,
      color: outfitColor,
    },
    !kit && look.left !== null && { name: `esquerda-${look.left}`, color: look.leftColor },
    !kit && look.right !== null && { name: `direita-${look.right}`, color: look.rightColor },
    legend !== null && look.stage !== null && { name: `fase2-${legend}`, color: mist },
    hat === 'ceifador' && night && { name: 'noite-ceifador', color: null },
    look.pet !== null && { name: `mascote-${look.pet}`, color: look.petColor },
  ];
  return layers.filter((layer): layer is CharacterLayer => layer !== false);
}
