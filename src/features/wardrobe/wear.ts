import { AURAS, PETS } from '../../domain/characters/catalog';
import type { CharacterLook } from '../../domain/characters/look';

/** A aparência com o mascote ou o efeito desta peça; `null` se esta versão não a desenha. */
export function withPiece(look: CharacterLook, assetRef: string, on: boolean) {
  const pet = PETS.find(({ value }) => `mascote-${value}` === assetRef);
  if (pet) {
    const color = look.pet === pet.value ? look.petColor : pet.color;
    return { ...look, pet: on ? pet.value : null, petColor: color };
  }
  const aura = AURAS.find(({ value }) => `aura-${value}` === assetRef)?.value;
  return aura ? { ...look, aura: on ? aura : null } : null;
}
