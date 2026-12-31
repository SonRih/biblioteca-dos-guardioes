import type { CharacterLook } from '../../domain/characters/look';
import { cloudColor } from './cloud';

/**
 * As fotos do personagem (ADR-122): cada aparência é fotografada uma vez pelo mesmo motor do 3D e fica guardada no aparelho.
 * Este arquivo é leve e vai com as telas; o motor só desce quando falta uma foto.
 */

/**
 * `pe`: em pé, para retratos. `vitoria`: com o braço erguido (ADR-099). `rosto`: de perto (ADR-117). `esq` e `dir`: sentado
 * no sofá, em cada lugar.
 */
export type CharacterPose = 'pe' | 'vitoria' | 'rosto' | 'esq' | 'dir';
export const POSE_SIZES: Record<CharacterPose, { width: number; height: number }> = {
  pe: { width: 720, height: 900 },
  vitoria: { width: 720, height: 900 },
  rosto: { width: 640, height: 640 },
  esq: { width: 720, height: 730 },
  dir: { width: 720, height: 730 },
};

/** Muda quando o motor passa a desenhar diferente: as fotos guardadas antes deixam de valer. */
const ENGINE = 1;
const SHELF = 'retratos';
/** Quantas fotos ficam no aparelho; as mais antigas saem. */
const KEEP = 160;

/** Só o que aparece na foto: efeito e pedestal ficam fora dela. */
function keyOf(look: CharacterLook, pose: CharacterPose): string {
  const { aura, stand, petColor, ...rest } = look;
  void aura;
  void stand;
  const cloud = look.outfit === 'tempestade' ? cloudColor() : null;
  return JSON.stringify([pose, rest, look.pet && petColor, cloud]);
}

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/** O aparelho pode negar o armazenamento (janela anônima): a foto então vale só enquanto a página está aberta. */
async function shelf(): Promise<Cache | null> {
  try {
    return await caches.open(`${SHELF}-${String(ENGINE)}`);
  } catch {
    return null;
  }
}

async function develop(look: CharacterLook, pose: CharacterPose, key: string): Promise<string> {
  const album = await shelf();
  const address = `/${SHELF}/${await digest(key)}.webp`;
  const kept = await album?.match(address);
  if (kept) return URL.createObjectURL(await kept.blob());
  const { takePicture } = await import('./alto/retrato');
  const photo = await takePicture(look, pose);
  if (album) {
    try {
      await album.put(address, new Response(photo, { headers: { 'content-type': photo.type } }));
      const all = await album.keys();
      await Promise.all(
        all.slice(0, Math.max(all.length - KEEP, 0)).map((old) => album.delete(old)),
      );
    } catch {
      // Sem espaço: a foto vale só nesta visita.
    }
  }
  return URL.createObjectURL(photo);
}

const taken = new Map<string, Promise<string>>();
/** As fotos já reveladas, para quem precisa delas na hora, sem piscar. */
const ready = new Map<string, string>();

/** O endereço da foto, se ela já foi revelada nesta visita. */
export const pictureNow = (look: CharacterLook, pose: CharacterPose) =>
  ready.get(keyOf(look, pose)) ?? null;

/** O endereço da foto desta aparência nesta pose; falha quando o aparelho não tem 3D nem a foto guardada. */
export function picture(look: CharacterLook, pose: CharacterPose): Promise<string> {
  const key = keyOf(look, pose);
  let photo = taken.get(key);
  if (!photo) {
    photo = develop(look, pose, key);
    photo.then(
      (url) => ready.set(key, url),
      () => taken.delete(key),
    );
    taken.set(key, photo);
  }
  return photo;
}
