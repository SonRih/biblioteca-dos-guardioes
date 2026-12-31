import { AURAS, STANDS } from '../../domain/characters/catalog';
import { callPet, type CharacterLook } from '../../domain/characters/look';
import { PETS, type PetName } from '../../domain/characters/pets';

/** O mascote desta peça; nulo se for outra coisa ou se esta versão não o conhece. */
export const petIn = (assetRef: string): PetName | null =>
  PETS.find(({ value }) => `mascote-${value}` === assetRef)?.value ?? null;

/** A aparência com o mascote (neste nível), o efeito ou o pedestal desta peça; `null` se esta versão não a desenha. */
export function withPiece(look: CharacterLook, assetRef: string, on: boolean, level = 1) {
  const pet = petIn(assetRef);
  if (pet) return callPet(look, on ? pet : null, level);
  const aura = AURAS.find(({ value }) => `aura-${value}` === assetRef)?.value;
  if (aura) return { ...look, aura: on ? aura : null };
  const stand = STANDS.find(({ value }) => `pedestal-${value}` === assetRef)?.value;
  return stand ? { ...look, stand: on ? stand : null } : null;
}
