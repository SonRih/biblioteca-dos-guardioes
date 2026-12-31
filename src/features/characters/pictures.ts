import { DEFAULT_LOOK, keepPet, pictured, type CharacterLook } from '../../domain/characters/look';
import { cloudColor } from './cloud';

/**
 * As fotos do personagem (ADR-122): cada aparência é fotografada uma vez pelo mesmo motor do 3D e fica guardada no aparelho.
 * Este arquivo é leve e vai com as telas; o motor só desce quando falta uma foto.
 */

/**
 * `pe`: em pé, para retratos. `vitoria`: com o braço erguido (ADR-099). `rosto`: de perto (ADR-117). `esq` e `dir`: sentado
 * no sofá, em cada lugar. `chao`: só o mascote, sentado ao lado do sofá (ADR-126).
 */
export type CharacterPose = 'pe' | 'vitoria' | 'rosto' | 'esq' | 'dir' | 'chao';
export const POSE_SIZES: Record<CharacterPose, { width: number; height: number }> = {
  pe: { width: 720, height: 900 },
  vitoria: { width: 720, height: 900 },
  rosto: { width: 640, height: 640 },
  esq: { width: 720, height: 730 },
  dir: { width: 720, height: 730 },
  chao: { width: 608, height: 800 },
};
/** O pedaço da imagem da sala que cada lugar ocupa, em fração: esquerda, alto, largura e altura. */
export const ROOM_SPOTS = {
  esq: [0.155, 0, 0.36, 0.96],
  dir: [0.42, 0, 0.36, 0.96],
  chao: [0.5635, 0, 0.297, 1.029],
} as const;
/** Quanto um mascote deste tamanho fica mais para o fundo da sala: os pés da frente dos grandes também precisam caber nela. */
export const setBack = (size: number) => Math.max(size - 1, 0) * 0.55;

/** Como a foto foi enquadrada: quanto a pessoa saiu do meio, para o mascote caber, e a câmera. */
export interface PhotoFrame {
  shift: number;
  near: number;
  high: number;
}
/** O que desta aparência sai na foto: de perto ou no sofá, só a pessoa; no chão da sala, só o mascote. */
export const seenIn = (look: CharacterLook, pose: CharacterPose): CharacterLook =>
  pose === 'chao'
    ? pictured({ ...keepPet(look, DEFAULT_LOOK), ride: false }, true)
    : pictured(look, pose === 'pe' || pose === 'vitoria');

/** Muda quando o motor passa a desenhar diferente: as fotos guardadas antes deixam de valer. */
const ENGINE = 4;
const SHELF = 'retratos';
/** Quantas fotos ficam no aparelho; as mais antigas saem. */
const KEEP = 160;

function keyOf(look: CharacterLook, pose: CharacterPose): string {
  const cloud = look.outfit === 'tempestade' ? cloudColor() : null;
  return JSON.stringify([pose, seenIn(look, pose), cloud]);
}

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/** O aparelho pode negar o armazenamento (janela anônima): a foto então vale só enquanto a página está aberta. */
async function shelf(): Promise<Cache | null> {
  const mine = `${SHELF}-${String(ENGINE)}`;
  try {
    tidied ??= caches
      .keys()
      .then((all) =>
        Promise.all(
          all
            .filter((name) => name.startsWith(`${SHELF}-`) && name !== mine)
            .map((old) => caches.delete(old)),
        ),
      )
      .catch(() => null);
    return await caches.open(mine);
  } catch {
    return null;
  }
}
/** As fotos do motor anterior saem uma vez por visita. */
let tidied: Promise<unknown> | null = null;

const FRAME = 'x-quadro';
const frames = new Map<string, PhotoFrame>();
/** O enquadramento de uma foto; nulo quando é o de uma pessoa sozinha. */
export const frameOf = (url: string): PhotoFrame | null => frames.get(url) ?? null;
/** O endereço da foto nesta página, com o enquadramento anotado. */
function publish(photo: Blob, frame: PhotoFrame): string {
  const url = URL.createObjectURL(photo);
  frames.set(url, frame);
  return url;
}

async function develop(look: CharacterLook, pose: CharacterPose, key: string): Promise<string> {
  const album = await shelf();
  const address = `/${SHELF}/${await digest(key)}.webp`;
  const kept = await album?.match(address);
  if (kept) {
    const [shift = 0, near = 1, high = 1.66] = (kept.headers.get(FRAME) ?? '')
      .split(' ')
      .map(Number);
    return publish(await kept.blob(), { shift, near, high });
  }
  const { takePicture } = await import('./alto/retrato');
  const { photo, frame } = await takePicture(look, pose);
  if (album) {
    try {
      const { shift, near, high } = frame;
      const headers = { 'content-type': photo.type, [FRAME]: [shift, near, high].join(' ') };
      await album.put(address, new Response(photo, { headers }));
      const all = await album.keys();
      await Promise.all(
        all.slice(0, Math.max(all.length - KEEP, 0)).map((old) => album.delete(old)),
      );
    } catch {
      // Sem espaço: a foto vale só nesta visita.
    }
  }
  return publish(photo, frame);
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
