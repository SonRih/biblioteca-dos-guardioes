import { AURAS } from '../../domain/characters/catalog';
import type { CharacterLook } from '../../domain/characters/look';
import {
  skinPiece,
  wearSkin,
  type EventPrize,
  type PrizeType,
} from '../../domain/wardrobe/wardrobe';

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
    use: 'Vai para a sala de jogos do Salão.',
  },
  CHARACTER_AURA: {
    label: 'Efeito do personagem',
    use: 'Fica em volta do seu personagem, com qualquer roupa.',
  },
  CHARACTER_SKIN: {
    label: 'Skin completa',
    use: 'Roupa e chapéu, prontos para vestir.',
  },
};

/** Quem recebe vestindo a skin e o efeito que vieram no presente. */
export function dressed(look: CharacterLook, prizes: readonly EventPrize[]): CharacterLook {
  return prizes.reduce((current, { type, assetRef }) => {
    const piece = type === 'CHARACTER_SKIN' ? skinPiece(assetRef) : null;
    if (piece) return wearSkin(current, piece);
    const aura =
      type === 'CHARACTER_AURA' && AURAS.find(({ value }) => `aura-${value}` === assetRef)?.value;
    return aura ? { ...current, aura } : current;
  }, look);
}
