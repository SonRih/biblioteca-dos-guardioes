import type { CharacterLook } from '../../domain/characters/look';
import {
  skinPiece,
  wearSkin,
  type EventPrize,
  type PrizeType,
  type Rarity,
} from '../../domain/wardrobe/wardrobe';
import { withPiece } from '../wardrobe/wear';

/** Quem está abrindo o presente. */
export interface GiftOwner {
  displayName: string;
  avatarPath: string | null;
  look: CharacterLook;
}

/** O que cada tipo de item é e faz; o presente pode dizer melhor (`GiftArt.uses`). */
export const ITEM_TEXT: Record<PrizeType, { label: string; use: string }> = {
  KEEPSAKE: { label: 'Cartão', use: 'Um retrato da sua biblioteca de hoje. Fica nas suas cartas.' },
  TITLE: { label: 'Título', use: 'Aparece junto do seu nome.' },
  AVATAR_BORDER: { label: 'Moldura da foto', use: 'Fica em volta da sua foto.' },
  PROFILE_BANNER: { label: 'Banner do perfil', use: 'Fica no topo do seu perfil.' },
  ROOM_DECOR: {
    label: 'Decoração da sala',
    use: 'Vai para a sala de vocês, no Salão.',
  },
  CHARACTER_AURA: {
    label: 'Efeito do personagem',
    use: 'Fica em volta do seu personagem, com qualquer roupa.',
  },
  CHARACTER_STAND: {
    label: 'Pedestal',
    use: 'Fica debaixo do seu personagem, com qualquer roupa.',
  },
  CHARACTER_PET: {
    label: 'Mascote',
    use: 'Anda do seu lado e cresce com o XP que você ganha com ele.',
  },
  CHARACTER_SKIN: {
    label: 'Skin completa',
    use: 'Visual inteiro, pronto para vestir.',
  },
};

/** Do cartão à skin: o que é lido primeiro, o que muda a pessoa inteira por último. */
const ORDER: readonly PrizeType[] = [
  'KEEPSAKE',
  'TITLE',
  'AVATAR_BORDER',
  'PROFILE_BANNER',
  'ROOM_DECOR',
  'CHARACTER_AURA',
  'CHARACTER_STAND',
  'CHARACTER_PET',
  'CHARACTER_SKIN',
];
export const inOrder = (prizes: readonly EventPrize[]): EventPrize[] =>
  [...prizes].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));

/** Um de cada tipo, o último da lista: no baú do ano, o do baú maior. */
export const bestOfEach = (prizes: readonly EventPrize[]): EventPrize[] => [
  ...new Map(prizes.map((prize) => [prize.type, prize])).values(),
];

/** O que aparece no próprio personagem: efeito, pedestal, mascote e skin. */
export const onCharacter = ({ type }: Pick<EventPrize, 'type'>): boolean =>
  type.startsWith('CHARACTER_');

/** Quem recebe, já com a skin, o efeito, o mascote e o pedestal que vieram. */
export const dressed = (look: CharacterLook, prizes: readonly EventPrize[]): CharacterLook =>
  prizes.filter(onCharacter).reduce((current, { type, assetRef }) => {
    const piece = type === 'CHARACTER_SKIN' ? skinPiece(assetRef) : null;
    if (piece) return wearSkin(current, piece);
    return withPiece(current, assetRef ?? '', true) ?? current;
  }, look);

/** A cor da luz de cada item: a da raridade dele; sem raridade, dourada. */
const LIGHTS: Record<Rarity, string> = {
  UNCOMMON: '#4ade80',
  RARE: '#609cff',
  EPIC: '#a76eff',
  LEGENDARY: '#f4be50',
  UNIQUE: '#82d2ff',
  SPECIAL: '#ff8296',
};
export const prizeLight = ({ rarity }: Pick<EventPrize, 'rarity'>): string =>
  rarity ? LIGHTS[rarity] : '#f0bc4e';
