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

/** O que cada tipo de item faz, dito uma vez, na hora em que ele sai da caixa. */
export const ITEM_TEXT: Record<PrizeType, { label: string; use: string }> = {
  KEEPSAKE: { label: 'Cartão', use: 'Um retrato da sua biblioteca de hoje. Fica nas suas cartas.' },
  TITLE: { label: 'Título', use: 'Aparece junto do seu nome.' },
  AVATAR_BORDER: { label: 'Moldura da foto', use: 'As lâmpadas piscam em volta da sua foto.' },
  PROFILE_BANNER: {
    label: 'Banner do perfil',
    use: 'A vila acende e a neve cai no topo do seu perfil.',
  },
  ROOM_DECOR: {
    label: 'Decoração da sala',
    use: 'Vai para a sala de jogos do Salão, com as luzes acesas.',
  },
  CHARACTER_AURA: {
    label: 'Efeito do personagem',
    use: 'Neva em volta do seu personagem, com qualquer roupa.',
  },
  CHARACTER_SKIN: {
    label: 'Skin completa',
    use: 'Casaco de pisca-pisca e gorro com galhada dourada.',
  },
};

/** Quem recebe vestindo a skin e o efeito que vieram no presente. */
export function dressed(look: CharacterLook, prizes: readonly EventPrize[]): CharacterLook {
  return prizes.reduce((current, { type, assetRef }) => {
    const piece = type === 'CHARACTER_SKIN' ? skinPiece(assetRef) : null;
    if (piece) return wearSkin(current, piece);
    return type === 'CHARACTER_AURA' && assetRef === 'aura-neve'
      ? { ...current, aura: 'neve' }
      : current;
  }, look);
}
