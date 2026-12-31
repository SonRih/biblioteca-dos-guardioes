import {
  CLOSED_SKINS,
  BACKS,
  BEARDS,
  BROWS,
  EARS,
  EYE_COLORS,
  EYES,
  GLASSES,
  HAIR_COLORS,
  HAIRS,
  HATS,
  LEFT_HANDS,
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
  WRISTS,
  type Style,
} from '../../domain/characters/catalog';
import { closedSkin, figureOf, withHand, type CharacterLook } from '../../domain/characters/look';

/** Onde a miniatura olha: o corpo todo ou a parte que a peça muda. */
export type Zoom = 'corpo' | 'cabeca' | 'rosto' | 'peito' | 'punho' | 'mascote';

/** Uma parte do personagem: o que dá para escolher, em que cor, e como a escolha entra na aparência. */
export interface Slot {
  key: keyof CharacterLook;
  title: string;
  options: readonly { value: string; label: string; style?: Style }[];
  zoom: Zoom;
  /** Rótulo de "nenhum"; sem ele, a parte é obrigatória. */
  none?: string;
  color?: {
    key: keyof CharacterLook;
    title: string;
    palette: readonly { value: string; label: string }[];
    /** Rótulo de "sem cor própria". */
    none?: string;
  };
  /** Outras mudanças que a escolha pede. */
  apply?: (look: CharacterLook, value: string | null) => CharacterLook;
  /** O que esconder na miniatura para a peça aparecer. */
  clear?: Partial<CharacterLook>;
}

/** Peça de personagem pronto não se mistura com outras (ADR-120). */
const loose = ({ value }: { value: string }) =>
  !(CLOSED_SKINS as readonly string[]).includes(value);

const paint = (key: keyof CharacterLook, title: string) => ({ key, title, palette: OUTFIT_COLORS });

const hand = (side: 'left' | 'right') => (look: CharacterLook, value: string | null) =>
  withHand(look, side, value as CharacterLook[typeof side]);

/** As abas na ordem em que se monta alguém: rosto, cabelo, roupa e os detalhes. */
export const CREATOR_TABS: readonly { id: string; label: string; slots: readonly Slot[] }[] = [
  {
    id: 'rosto',
    label: 'Rosto',
    slots: [
      {
        key: 'eyes',
        title: 'Olhos',
        options: EYES,
        zoom: 'rosto',
        color: { key: 'eyeColor', title: 'Cor dos olhos', palette: EYE_COLORS },
        clear: { glasses: null },
      },
      {
        key: 'brows',
        title: 'Sobrancelhas',
        options: BROWS,
        zoom: 'rosto',
        clear: { glasses: null },
      },
      { key: 'mouth', title: 'Boca', options: MOUTHS, zoom: 'rosto', clear: { mask: null } },
      {
        key: 'mark',
        title: 'Bochechas e marcas',
        options: MARKS,
        zoom: 'rosto',
        color: paint('markColor', 'Cor da pintura'),
        clear: { mask: null, glasses: null },
      },
    ],
  },
  {
    id: 'cabelo',
    label: 'Cabelo',
    slots: [
      {
        key: 'hair',
        title: 'Corte',
        options: HAIRS,
        zoom: 'cabeca',
        none: 'Careca',
        color: { key: 'hairColor', title: 'Cor do cabelo', palette: HAIR_COLORS },
        clear: { hat: null },
      },
      {
        key: 'beard',
        title: 'Barba',
        options: BEARDS,
        zoom: 'rosto',
        none: 'Sem barba',
        clear: { mask: null },
      },
    ],
  },
  {
    id: 'roupa',
    label: 'Roupa',
    slots: [
      {
        key: 'outfit',
        title: 'Roupa',
        options: [...OUTFITS, ...SKIN_OUTFITS.filter(loose)],
        zoom: 'corpo',
        color: paint('outfitColor', 'Cor da roupa'),
      },
    ],
  },
  {
    id: 'cabeca',
    label: 'Cabeça',
    slots: [
      {
        key: 'hat',
        title: 'Na cabeça',
        options: [...HATS, ...SKIN_HATS.filter(loose)],
        zoom: 'cabeca',
        none: 'Nada',
        color: { ...paint('hatColor', 'Cor do chapéu'), none: 'A da roupa' },
      },
    ],
  },
  {
    id: 'acessorios',
    label: 'Acessórios',
    slots: [
      {
        key: 'glasses',
        title: 'Óculos',
        options: GLASSES,
        zoom: 'rosto',
        none: 'Sem óculos',
        color: paint('glassesColor', 'Cor dos óculos'),
      },
      {
        key: 'mask',
        title: 'Máscara',
        options: MASKS,
        zoom: 'rosto',
        none: 'Sem máscara',
        color: paint('maskColor', 'Cor da máscara'),
      },
      {
        key: 'ear',
        title: 'Orelhas',
        options: EARS,
        zoom: 'cabeca',
        none: 'Nada',
        color: paint('earColor', 'Cor dos brincos'),
        clear: { hat: null },
      },
      {
        key: 'neck',
        title: 'Pescoço',
        options: NECKS,
        zoom: 'peito',
        none: 'Nada',
        color: paint('neckColor', 'Cor'),
      },
      {
        key: 'wrist',
        title: 'Pulso',
        options: WRISTS,
        zoom: 'punho',
        none: 'Nada',
        color: paint('wristColor', 'Cor'),
      },
    ],
  },
  {
    id: 'maos',
    label: 'Mãos',
    slots: [
      {
        key: 'left',
        title: 'Uma mão',
        options: [...LEFT_HANDS, ...SKIN_LEFT_HANDS],
        zoom: 'corpo',
        none: 'Nada',
        color: paint('leftColor', 'Cor'),
        apply: hand('left'),
      },
      {
        key: 'right',
        title: 'Outra mão',
        options: [...RIGHT_HANDS, ...SKIN_RIGHT_HANDS],
        zoom: 'corpo',
        none: 'Nada',
        color: paint('rightColor', 'Cor'),
        apply: hand('right'),
      },
    ],
  },
  {
    id: 'costas',
    label: 'Costas',
    slots: [
      {
        key: 'back',
        title: 'Nas costas',
        options: BACKS,
        zoom: 'corpo',
        none: 'Nada',
        color: paint('backColor', 'Cor'),
      },
    ],
  },
];

/** A aparência com a escolha feita. */
export function choose(look: CharacterLook, slot: Slot, value: string | null): CharacterLook {
  return slot.apply ? slot.apply(look, value) : { ...look, [slot.key]: value };
}

/** Personagem pronto ou modelo inteiro: rosto, cabelo e peças são os dele, e as escolhas da pessoa ficam guardadas. */
export const isWhole = (look: CharacterLook) =>
  closedSkin(look) !== null || figureOf(look) !== null;

/** O nome do que está vestido numa aba, para a lista ao lado do personagem. */
export function wearing(look: CharacterLook, slots: readonly Slot[]): string {
  if (isWhole(look) && !slots.some(({ key }) => key === 'outfit')) return 'Do modelo';
  const names = slots.flatMap(({ key, options }) => {
    const label = options.find((option) => option.value === look[key])?.label;
    return label ? [label] : [];
  });
  // As duas mãos com o que vem na roupa dizem isso uma vez só.
  return [...new Set(names)].slice(0, 2).join(', ') || (isWhole(look) ? 'Do modelo' : 'Nada');
}
