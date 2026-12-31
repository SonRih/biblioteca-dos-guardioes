import type { CharacterLook } from '../../domain/characters/look';
import { petKind } from '../../domain/characters/pets';
import { SKIN_MOTTOS, wearSkin, type Rarity, type SkinPiece } from '../../domain/wardrobe/wardrobe';
import type { Revealed } from './RewardReveal';
import { petIn, withPiece } from './wear';

/** Como cada recompensa se apresenta em quem a ganhou; nulo no que esta versão não desenha. */
export function revealed(
  {
    name,
    rarity,
    skin,
    assetRef,
  }: {
    name: string;
    rarity: Rarity | null;
    skin: SkinPiece | null;
    assetRef: string | null;
  },
  look: CharacterLook,
): Revealed | null {
  if (skin) {
    return {
      name,
      rarity,
      motto: SKIN_MOTTOS[skin] ?? null,
      look: wearSkin(look, skin),
      action: 'Vestir agora',
      pet: false,
    };
  }
  const pet = petIn(assetRef ?? '');
  const worn = withPiece(look, assetRef ?? '', true);
  if (!worn) return null;
  const stand = assetRef?.startsWith('pedestal-') ?? false;
  return {
    name,
    rarity,
    motto: pet
      ? petKind(pet).motto
      : `Fica ${stand ? 'debaixo' : 'em volta'} de você, com qualquer roupa`,
    look: worn,
    action: pet ? 'Levar comigo' : 'Usar agora',
    pet: pet !== null,
  };
}
