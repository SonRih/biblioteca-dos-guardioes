import {
  BACKS,
  BEARDS,
  BROWS,
  CLOSED_SKINS,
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
import {
  closedSkin,
  PAINT_SLOTS,
  putOn,
  type CharacterLook,
  type PieceSlot,
} from '../../domain/characters/look';
import type { View } from './alto/camera';
import { OUTFIT_PARTS, pieceInfo } from './alto/traje';

/** Como ver: a câmera segue a parte que se mexe, fica no corpo inteiro, ou mostra os tamanhos usados no app. */
export type StageMode = 'perto' | 'corpo' | 'miniatura';
export const STAGE_MODES: Record<StageMode, string> = {
  perto: 'De perto',
  corpo: 'Corpo inteiro',
  miniatura: 'Miniaturas',
};

interface Option {
  value: string;
  label: string;
  style?: Style;
}
interface Paint {
  key: 'eyeColor' | 'markColor' | 'hairColor' | 'beardColor';
  title: string;
  palette: readonly { value: string; label: string }[];
  /** Rótulo de "sem cor própria". */
  none?: string;
}

/** Uma parte do personagem: o que dá para escolher, a foto de cada opção e para onde a câmera olha. */
export interface Slot {
  key: keyof CharacterLook;
  title: string;
  options: readonly Option[];
  view: View;
  /** Rótulo de "nenhum"; sem ele, a parte é obrigatória. */
  none?: string;
  /** Rótulo de "o que veio com a roupa", nas partes que ela já traz. */
  own?: string;
  /** Rosto, cabelo e barba têm uma cor só; as peças vestidas têm uma por zona. */
  color?: Paint;
  /** O nome do arquivo da foto desta opção. */
  photo: (value: string) => string;
}

/** Peça de personagem pronto não se mistura com outras (ADR-120). */
const loose = ({ value }: Option) => !(CLOSED_SKINS as readonly string[]).includes(value);
const GARMENTS: readonly Option[] = [...OUTFITS, ...SKIN_OUTFITS.filter(loose)];
/** As roupas que têm esta parte para emprestar. */
const lending = (part: string) =>
  GARMENTS.filter(({ value }) => pieceInfo(`roupa-${value}`).partes?.includes(part));
const named = (folder: string) => (value: string) => `${folder}-${value}`;
/** A foto de um item de mão: algumas skins têm um diferente em cada mão. */
const otherHand = (value: string) =>
  SKIN_RIGHT_HANDS.some((item) => item.value === value) ? `mao-${value}-esq` : `mao-${value}`;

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
        view: 'rosto',
        color: { key: 'eyeColor', title: 'Cor dos olhos', palette: EYE_COLORS },
        photo: named('olhos'),
      },
      {
        key: 'brows',
        title: 'Sobrancelhas',
        options: BROWS,
        view: 'rosto',
        photo: named('sobrancelha'),
      },
      { key: 'mouth', title: 'Boca', options: MOUTHS, view: 'rosto', photo: named('boca') },
      {
        key: 'mark',
        title: 'Marcas',
        options: MARKS,
        view: 'rosto',
        color: { key: 'markColor', title: 'Cor da pintura', palette: OUTFIT_COLORS },
        photo: named('marca'),
      },
    ],
  },
  {
    id: 'cabelo',
    label: 'Cabelo',
    slots: [
      {
        key: 'hair',
        title: 'Cabelo',
        options: HAIRS,
        view: 'cabeca',
        none: 'Careca',
        color: { key: 'hairColor', title: 'Cor do cabelo', palette: HAIR_COLORS },
        photo: named('cabelo'),
      },
    ],
  },
  {
    id: 'barba',
    label: 'Barba',
    slots: [
      {
        key: 'beard',
        title: 'Barba',
        options: BEARDS,
        view: 'rosto',
        none: 'Sem barba',
        color: {
          key: 'beardColor',
          title: 'Cor da barba',
          palette: HAIR_COLORS,
          none: 'A do cabelo',
        },
        photo: named('barba'),
      },
    ],
  },
  {
    id: 'roupa',
    label: 'Roupa',
    slots: [
      { key: 'outfit', title: 'Traje', options: GARMENTS, view: 'corpo', photo: named('roupa') },
      {
        key: 'legs',
        title: 'Calça',
        options: lending(OUTFIT_PARTS.legs),
        view: 'pernas',
        own: 'A do traje',
        photo: named('calca'),
      },
      {
        key: 'feet',
        title: 'Calçado',
        options: lending(OUTFIT_PARTS.feet),
        view: 'pes',
        own: 'O do traje',
        photo: named('calcado'),
      },
      {
        key: 'gloves',
        title: 'Luvas',
        options: [{ value: 'nada', label: 'Sem luvas' }, ...lending(OUTFIT_PARTS.gloves)],
        view: 'maos',
        own: 'As do traje',
        photo: named('luvas'),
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
        view: 'cabeca',
        none: 'Nada',
        photo: named('chapeu'),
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
        view: 'rosto',
        none: 'Sem óculos',
        photo: named('oculos'),
      },
      {
        key: 'mask',
        title: 'Máscara',
        options: MASKS,
        view: 'rosto',
        none: 'Sem máscara',
        photo: named('mascara'),
      },
      {
        key: 'ear',
        title: 'Orelhas',
        options: EARS,
        view: 'rosto',
        none: 'Nada',
        photo: named('brinco'),
      },
      {
        key: 'neck',
        title: 'Pescoço',
        options: NECKS,
        view: 'tronco',
        none: 'Nada',
        photo: named('colar'),
      },
      {
        key: 'wrist',
        title: 'Pulso',
        options: WRISTS,
        view: 'maos',
        none: 'Nada',
        photo: named('pulso'),
      },
    ],
  },
  {
    id: 'maos',
    label: 'Mãos',
    slots: [
      {
        key: 'left',
        title: 'Mão direita',
        options: [...LEFT_HANDS, ...SKIN_LEFT_HANDS],
        view: 'corpo',
        none: 'Nada',
        photo: named('mao'),
      },
      {
        key: 'right',
        title: 'Mão esquerda',
        options: [...RIGHT_HANDS, ...SKIN_RIGHT_HANDS],
        view: 'corpo',
        none: 'Nada',
        photo: otherHand,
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
        view: 'corpo',
        none: 'O do traje',
        photo: named('costas'),
      },
    ],
  },
];

/** As partes que são peças vestidas, com uma cor por zona. */
export const pieceSlot = (key: keyof CharacterLook): PieceSlot | null =>
  key in PAINT_SLOTS ? (key as PieceSlot) : null;

/** A aparência com a escolha feita: a peça nova chega nas cores dela. */
export function choose(look: CharacterLook, slot: Slot, value: string | null): CharacterLook {
  const piece = pieceSlot(slot.key);
  return piece
    ? putOn(look, piece, value as CharacterLook[typeof piece])
    : { ...look, [slot.key]: value };
}

/** O nome do que está vestido numa aba, para a lista ao lado do personagem. */
export function wearing(look: CharacterLook, slots: readonly Slot[]): string {
  if (closedSkin(look) && !slots.some(({ key }) => key === 'outfit')) return 'Do personagem';
  const names = slots.flatMap(({ key, options }) => {
    const label = options.find((option) => option.value === look[key])?.label;
    return label && label !== 'Do traje' ? [label] : [];
  });
  return names.slice(0, 2).join(', ') || 'Nada';
}
