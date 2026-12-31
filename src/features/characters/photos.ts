import { DEFAULT_LOOK, petOf, PRESETS, type CharacterLook } from '../../domain/characters/look';
import { PET_STAGES, type PetName } from '../../domain/characters/pets';
import { skinModel, SKIN_PIECES } from '../../domain/wardrobe/models';
import { FILES } from './photo-files';
import { seenIn, type CharacterPose } from './pictures';

/**
 * As fotos que já vêm com o app (ADR-122), tiradas pelo mesmo motor (`scripts/arte/fotos`): os modelos prontos, cada skin em quem
 * a apresenta e cada peça sozinha. As telas abrem na hora, também num aparelho sem 3D.
 */
const photo = (name: string) => FILES[`./fotos/${name}.webp`] ?? null;

/** A mesma aparência escrita sempre do mesmo jeito. */
function canon(look: CharacterLook): string {
  const paints = Object.entries(look.paints).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(Object.entries({ ...look, paints }).sort(([a], [b]) => a.localeCompare(b)));
}

/** Quem tem foto pronta: o nome do arquivo de cada aparência. */
let album: Map<string, string> | null = null;
const names = () =>
  (album ??= new Map([
    ...SKIN_PIECES.map((piece) => [canon(skinModel(piece)), `skins/${piece}`] as const),
    ...PRESETS.map(({ key, look }) => [canon(look), `modelos/${key}`] as const),
  ]));

/** A foto pronta desta aparência, se houver. */
export function readyPhoto(look: CharacterLook, pose: CharacterPose): string | null {
  if (pose === 'chao') return null;
  const name = names().get(canon(seenIn(look, pose)));
  return name ? photo(`${name}-${pose}`) : null;
}

/** Sem 3D no aparelho: a foto mais parecida que veio com o app. */
export function nearestPhoto(look: CharacterLook, pose: CharacterPose): string | null {
  if (pose === 'chao') {
    const pet = petOf(look);
    return (
      pet &&
      petPhoto(
        pet.name,
        PET_STAGES.findLastIndex(({ from }) => pet.level >= from),
      )
    );
  }
  const skin = SKIN_PIECES.find((piece) => piece === look.outfit);
  const near =
    PRESETS.find((item) => item.look.outfit === look.outfit && item.look.body === look.body) ??
    PRESETS.find((item) => item.look.outfit === look.outfit) ??
    PRESETS.find(
      (item) => item.look.body === look.body && item.look.outfit === DEFAULT_LOOK.outfit,
    );
  return (
    (skin && photo(`skins/${skin}-pe`)) ??
    (near && (photo(`modelos/${near.key}-${pose}`) ?? photo(`modelos/${near.key}-pe`))) ??
    null
  );
}

/** A sombra que segura o lugar enquanto a foto não chega. */
export const shadowPhoto = (look: CharacterLook, pose: CharacterPose) =>
  pose === 'chao' ? null : photo(`modelos/${look.body === 'f' ? 'guardia' : 'guardiao'}-${pose}`);

/** Uma peça sozinha, pelo nome do arquivo dela. */
export const piecePhoto = (file: string) => photo(`pecas/${file}`);

/** O mascote sozinho: adulto, ou numa das fases (0, filhote, a 3, adulto), com o traje que ela abre. */
export const petPhoto = (name: PetName, stage?: number) =>
  photo(`mascotes/${name}${stage === undefined ? '' : `-${String(stage + 1)}`}`);
