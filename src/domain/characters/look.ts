import { z } from 'zod';

/**
 * Personagem montável (ADR-092): um punhado de escolhas visuais. O app desenha com peças próprias;
 * o servidor guarda, confere o formato e só aceita peça de skin que a pessoa ganhou (ADR-094).
 */
export const SKINS = [
  { value: '#ffe0cc', label: 'Tom 1' },
  { value: '#f6c7a4', label: 'Tom 2' },
  { value: '#e0a077', label: 'Tom 3' },
  { value: '#b9774d', label: 'Tom 4' },
  { value: '#8a5232', label: 'Tom 5' },
  { value: '#5c3421', label: 'Tom 6' },
] as const;

export const HAIR_COLORS = [
  { value: '#231510', label: 'Preto' },
  { value: '#3a2216', label: 'Castanho-escuro' },
  { value: '#7a4526', label: 'Castanho' },
  { value: '#e0662a', label: 'Ruivo' },
  { value: '#f0b040', label: 'Loiro' },
  { value: '#f7dc8a', label: 'Loiro-claro' },
  { value: '#f2f2f6', label: 'Branco' },
  { value: '#8f96a8', label: 'Grisalho' },
  { value: '#e0457b', label: 'Rosa' },
  { value: '#4f7dff', label: 'Azul' },
  { value: '#2fb07a', label: 'Verde' },
  { value: '#8a5af0', label: 'Roxo' },
] as const;

export const OUTFIT_COLORS = [
  { value: '#f0932b', label: 'Âmbar' },
  { value: '#ffd23a', label: 'Amarelo' },
  { value: '#d23b2c', label: 'Vermelho' },
  { value: '#ff7fa8', label: 'Rosa' },
  { value: '#7a4fd0', label: 'Roxo' },
  { value: '#5a8cff', label: 'Azul' },
  { value: '#2f7fb0', label: 'Azul-petróleo' },
  { value: '#1fa39a', label: 'Turquesa' },
  { value: '#3f9a52', label: 'Verde' },
  { value: '#8a5a34', label: 'Marrom' },
  { value: '#e9e6df', label: 'Branco' },
  { value: '#4a4f66', label: 'Grafite' },
] as const;

export const FACES = [
  { value: 'feliz', label: 'Animado' },
  { value: 'sorriso', label: 'Sorriso' },
  { value: 'cilios', label: 'Com cílios' },
  { value: 'confiante', label: 'Confiante' },
  { value: 'piscada', label: 'Piscando' },
] as const;

export const HAIRS = [
  { value: 'curto', label: 'Curto' },
  { value: 'franja', label: 'Franja' },
  { value: 'coque', label: 'Coques' },
  { value: 'longo', label: 'Longo' },
  { value: 'tranca', label: 'Trança' },
  { value: 'cacheado', label: 'Cacheado' },
  { value: 'moicano', label: 'Moicano' },
] as const;

export const BEARDS = [
  { value: 'bigode', label: 'Bigode' },
  { value: 'curta', label: 'Barba curta' },
  { value: 'longa', label: 'Barba longa' },
] as const;

export const OUTFITS = [
  { value: 'moletom', label: 'Moletom' },
  { value: 'cavaleiro', label: 'Armadura' },
  { value: 'samurai', label: 'Samurai' },
  { value: 'mago', label: 'Manto de mago' },
  { value: 'arqueiro', label: 'Arqueiro' },
  { value: 'astronauta', label: 'Traje espacial' },
  { value: 'pirata', label: 'Pirata' },
  { value: 'ninja', label: 'Ninja' },
  { value: 'viking', label: 'Viking' },
] as const;

export const HATS = [
  { value: 'fone', label: 'Headset' },
  { value: 'bone', label: 'Boné' },
  { value: 'coroa', label: 'Coroa' },
  { value: 'elmo', label: 'Elmo' },
  { value: 'kabuto', label: 'Kabuto' },
  { value: 'mago', label: 'Chapéu de mago' },
  { value: 'capuz', label: 'Capuz' },
  { value: 'astronauta', label: 'Capacete espacial' },
  { value: 'pirata', label: 'Chapéu de pirata' },
  { value: 'faixa', label: 'Faixa ninja' },
  { value: 'viking', label: 'Elmo viking' },
] as const;

/** Peças das skins do guarda-roupa (ADR-094): só vestem quem as ganhou. */
export const SKIN_OUTFITS = [
  { value: 'arcade', label: 'Jaqueta do fliperama' },
  { value: 'neon', label: 'Macacão neon' },
  { value: 'cristal', label: 'Armadura de cristal' },
  { value: 'dragao', label: 'Armadura de dragão' },
  { value: 'cacador', label: 'Couro de caçador' },
  { value: 'detetive', label: 'Sobretudo' },
  { value: 'cyber', label: 'Colete cromado' },
  { value: 'solar', label: 'Armadura solar' },
  { value: 'tempo', label: 'Casaco do tempo' },
  { value: 'cabra', label: 'Traje da cabra' },
  { value: 'natal', label: 'Casaco de Natal' },
] as const;

export const SKIN_HATS = [
  { value: 'arcade', label: 'Boné-manete' },
  { value: 'neon', label: 'Capacete neon' },
  { value: 'cristal', label: 'Coroa de cristal' },
  { value: 'dragao', label: 'Elmo de dragão' },
  { value: 'cacador', label: 'Capuz de lobo' },
  { value: 'detetive', label: 'Chapéu de detetive' },
  { value: 'cyber', label: 'Visor neon' },
  { value: 'solar', label: 'Elmo solar' },
  { value: 'tempo', label: 'Cartola do tempo' },
  { value: 'cabra', label: 'Capuz da cabra' },
  { value: 'natal', label: 'Gorro com galhada' },
] as const;

/** Efeitos em volta do personagem (ADR-095): partículas e luz, com qualquer roupa. */
export const AURAS = [{ value: 'neve', label: 'Primeira Neve' }] as const;

type Option = readonly { value: string; label: string }[];
type Value<T extends Option> = T[number]['value'];

export interface CharacterLook {
  skin: string;
  face: Value<typeof FACES>;
  hair: Value<typeof HAIRS> | null;
  hairColor: string;
  beard: Value<typeof BEARDS> | null;
  outfit: Value<typeof OUTFITS> | Value<typeof SKIN_OUTFITS>;
  /** Cor da roupa e do chapéu. */
  outfitColor: string;
  hat: Value<typeof HATS> | Value<typeof SKIN_HATS> | null;
  /** Cor da capa; nulo = sem capa. */
  cape: string | null;
  /** Efeito em volta; nulo = nenhum. */
  aura: Value<typeof AURAS> | null;
}

/** O personagem de quem ainda não mexeu em nada: o do sofá, com moletom âmbar e headset. */
export const DEFAULT_LOOK: CharacterLook = {
  skin: '#e0a077',
  face: 'feliz',
  hair: 'curto',
  hairColor: '#3a2216',
  beard: null,
  outfit: 'moletom',
  outfitColor: '#f0932b',
  hat: 'fone',
  cape: null,
  aura: null,
};

/**
 * Modelos prontos. São também o boneco de cada herói sem personagem montado; `hint` é o pedaço de
 * nome que puxa um modelo ("samuraik").
 */
export const PRESETS: readonly { key: string; hint: string; label: string; look: CharacterLook }[] =
  [
    {
      key: 'cavaleiro',
      hint: 'cavaleir',
      label: 'Cavaleiro',
      look: {
        ...DEFAULT_LOOK,
        face: 'sorriso',
        outfit: 'cavaleiro',
        outfitColor: '#d23b2c',
        hat: 'elmo',
        cape: '#d23b2c',
      },
    },
    {
      key: 'arqueira',
      hint: 'arqueir',
      label: 'Arqueira',
      look: {
        ...DEFAULT_LOOK,
        skin: '#f6c7a4',
        face: 'cilios',
        hair: 'tranca',
        hairColor: '#e0662a',
        outfit: 'arqueiro',
        outfitColor: '#3f9a52',
        hat: 'capuz',
      },
    },
    {
      key: 'samurai',
      hint: 'samurai',
      label: 'Samurai',
      look: {
        ...DEFAULT_LOOK,
        skin: '#f6c7a4',
        face: 'confiante',
        hairColor: '#231510',
        outfit: 'samurai',
        outfitColor: '#d23b2c',
        hat: 'kabuto',
      },
    },
    {
      key: 'astronauta',
      hint: 'astronaut',
      label: 'Astronauta',
      look: {
        ...DEFAULT_LOOK,
        skin: '#8a5232',
        face: 'cilios',
        hair: 'coque',
        hairColor: '#231510',
        outfit: 'astronauta',
        outfitColor: '#f0932b',
        hat: 'astronauta',
      },
    },
    {
      key: 'mago',
      hint: 'mago',
      label: 'Mago',
      look: {
        ...DEFAULT_LOOK,
        skin: '#f6c7a4',
        face: 'sorriso',
        hair: 'longo',
        hairColor: '#f2f2f6',
        beard: 'longa',
        outfit: 'mago',
        outfitColor: '#7a4fd0',
        hat: 'mago',
      },
    },
    {
      key: 'ninja',
      hint: 'ninja',
      label: 'Ninja',
      look: {
        ...DEFAULT_LOOK,
        skin: '#ffe0cc',
        face: 'cilios',
        hair: 'franja',
        hairColor: '#231510',
        outfit: 'ninja',
        outfitColor: '#4a4f66',
        hat: 'faixa',
      },
    },
    {
      key: 'viking',
      hint: 'viking',
      label: 'Viking',
      look: {
        ...DEFAULT_LOOK,
        skin: '#f6c7a4',
        hair: 'longo',
        hairColor: '#f0b040',
        beard: 'longa',
        outfit: 'viking',
        outfitColor: '#2f7fb0',
        hat: 'viking',
      },
    },
    {
      key: 'pirata',
      hint: 'pirata',
      label: 'Pirata',
      look: {
        ...DEFAULT_LOOK,
        skin: '#b9774d',
        face: 'piscada',
        hair: 'longo',
        hairColor: '#231510',
        beard: 'curta',
        outfit: 'pirata',
        outfitColor: '#2f7fb0',
        hat: 'pirata',
      },
    },
  ];

const one = <T extends Option>(options: T) =>
  z.enum(options.map((option) => option.value) as [Value<T>, ...Value<T>[]]);
const color = z.string().regex(/^#[0-9a-f]{6}$/);

/** Peça que esta versão não conhece volta ao padrão, sem perder o resto. */
const lookSchema = z.object({
  skin: color.catch(DEFAULT_LOOK.skin),
  face: one(FACES).catch(DEFAULT_LOOK.face),
  hair: one(HAIRS).nullable().catch(DEFAULT_LOOK.hair),
  hairColor: color.catch(DEFAULT_LOOK.hairColor),
  beard: one(BEARDS).nullable().catch(null),
  outfit: z.union([one(OUTFITS), one(SKIN_OUTFITS)]).catch(DEFAULT_LOOK.outfit),
  outfitColor: color.catch(DEFAULT_LOOK.outfitColor),
  hat: z
    .union([one(HATS), one(SKIN_HATS)])
    .nullable()
    .catch(null),
  cape: color.nullable().catch(null),
  aura: one(AURAS).nullable().catch(null),
});

/** O que veio do servidor; `null` quando a pessoa ainda não montou (ou o servidor é antigo). */
export function parseLook(value: unknown): CharacterLook | null {
  const parsed = lookSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Um personagem ao acaso, para quem não sabe por onde começar. */
export function randomLook(random: () => number = Math.random): CharacterLook {
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T;
  return {
    skin: pick(SKINS).value,
    face: pick(FACES).value,
    hair: random() < 0.95 ? pick(HAIRS).value : null,
    hairColor: pick(HAIR_COLORS).value,
    beard: random() < 0.25 ? pick(BEARDS).value : null,
    outfit: pick(OUTFITS).value,
    outfitColor: pick(OUTFIT_COLORS).value,
    hat: random() < 0.7 ? pick(HATS).value : null,
    cape: random() < 0.35 ? pick(OUTFIT_COLORS).value : null,
    aura: null,
  };
}

/** Uma peça do desenho, de trás para a frente. */
export interface CharacterLayer {
  name: string;
  color: string | null;
}

/** Chapéus que deixam o cabelo todo à mostra; o capuz mostra só as mechas da frente. */
const OPEN_HATS: readonly (CharacterLook['hat'] | null)[] = [
  null,
  'fone',
  'coroa',
  'faixa',
  'cyber',
];

/** Quais peças desenhar, na ordem, para esta aparência nesta pose. */
export function characterLayers(look: CharacterLook, seated: boolean): CharacterLayer[] {
  const { hair, hat, hairColor, outfitColor } = look;
  const open = OPEN_HATS.includes(hat);
  const layers: (CharacterLayer | false)[] = [
    look.cape !== null && { name: 'capa', color: look.cape },
    hair !== null && { name: `cabelo-${hair}-tras`, color: hairColor },
    { name: `roupa-${look.outfit}`, color: outfitColor },
    look.cape !== null && { name: 'fecho', color: null },
    { name: 'pele', color: look.skin },
    { name: `rosto-${look.face}`, color: null },
    hair !== null && { name: `cabelo-${hair}-base`, color: hairColor },
    hair !== null &&
      (open || hat === 'capuz') && { name: `cabelo-${hair}-mechas`, color: hairColor },
    hair !== null && open && { name: `cabelo-${hair}-volume`, color: hairColor },
    look.beard !== null && { name: `barba-${look.beard}`, color: hairColor },
    hat !== null && { name: `chapeu-${hat}`, color: outfitColor },
    seated && { name: 'controle', color: null },
    { name: `frente-${look.outfit}`, color: outfitColor },
  ];
  return layers.filter((layer): layer is CharacterLayer => layer !== false);
}
