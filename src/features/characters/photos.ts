import { DEFAULT_LOOK, PRESETS, type CharacterLook } from '../../domain/characters/look';
import { skinModel, SKIN_PIECES } from '../../domain/wardrobe/models';
import type { CharacterPose } from './pictures';

/**
 * As fotos que já vêm com o app (ADR-122), tiradas pelo mesmo motor (`scripts/arte/fotos`): os modelos prontos, cada skin em quem
 * a apresenta e cada peça sozinha. As telas abrem na hora, também num aparelho sem 3D.
 */
const FILES = import.meta.glob<string>('./fotos/**/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
const photo = (name: string) => FILES[`./fotos/${name}.webp`] ?? null;

/** A mesma aparência escrita sempre do mesmo jeito; efeito e pedestal não aparecem na foto. */
function canon(look: CharacterLook): string {
  const { aura, stand, petColor, ...rest } = look;
  void aura;
  void stand;
  const paints = Object.entries(rest.paints).sort(([a], [b]) => a.localeCompare(b));
  const all = { ...rest, paints, pet: rest.pet && [rest.pet, petColor] };
  return JSON.stringify(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)));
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
  const name = names().get(canon(look));
  return name ? photo(`${name}-${pose}`) : null;
}

/** Sem 3D no aparelho: a foto mais parecida que veio com o app. */
export function nearestPhoto(look: CharacterLook, pose: CharacterPose): string | null {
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
  photo(`modelos/${look.body === 'f' ? 'guardia' : 'guardiao'}-${pose}`);

/** Uma peça sozinha, pelo nome do arquivo dela. */
export const piecePhoto = (file: string) => photo(`pecas/${file}`);
