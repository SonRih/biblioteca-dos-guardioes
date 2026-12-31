import { FILES } from './art-files';
import {
  characterLayers,
  shownLook,
  type CharacterLayer,
  type CharacterLook,
} from '../../domain/characters/look';
import { cloudColor } from './cloud';
import tintsEsq from './arte/esq.json';
import tintsDir from './arte/dir.json';
import tintsPe from './arte/pe.json';
import tintsVitoria from './arte/vitoria.json';
import tintsRosto from './arte/rosto.json';
import tintsEsqF from './arte/esq-f.json';
import tintsDirF from './arte/dir-f.json';
import tintsPeF from './arte/pe-f.json';
import tintsVitoriaF from './arte/vitoria-f.json';
import tintsRostoF from './arte/rosto-f.json';

/**
 * `pe`: em pé, para retratos. `vitoria`: em pé, com o braço erguido (ADR-099); só tem as peças que
 * mudam, e o resto vem de `pe`. `rosto`: em pé, visto de perto (ADR-117); só tem o que aparece ali. `esq` e `dir`: sentado no sofá, em cada lugar.
 */
export type CharacterPose = 'pe' | 'vitoria' | 'rosto' | 'esq' | 'dir';
const seated = (pose: CharacterPose) => pose === 'esq' || pose === 'dir';

export const POSE_SIZES: Record<CharacterPose, { width: number; height: number }> = {
  pe: { width: 720, height: 900 },
  vitoria: { width: 720, height: 900 },
  rosto: { width: 640, height: 640 },
  esq: { width: 720, height: 730 },
  dir: { width: 720, height: 730 },
};

type Folder = CharacterPose | `${CharacterPose}-f`;
const TINTS: Record<Folder, Record<string, string>> = {
  pe: tintsPe,
  vitoria: tintsVitoria,
  rosto: tintsRosto,
  'pe-f': tintsPeF,
  'vitoria-f': tintsVitoriaF,
  'esq-f': tintsEsqF,
  'dir-f': tintsDirF,
  'rosto-f': tintsRostoF,
  esq: tintsEsq,
  dir: tintsDir,
};

/** Em que pasta está a peça: a do corpo feminino só tem o que muda nele (ADR-118). */
function folder(pose: CharacterPose, name: string, body: CharacterLook['body']): Folder {
  const own = pose === 'vitoria' && !(name in tintsVitoria) ? 'pe' : pose;
  return body === 'f' && name in TINTS[`${own}-f`] ? `${own}-f` : own;
}

const images = new Map<string, Promise<HTMLImageElement>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  const known = images.get(url);
  if (known) {
    return known;
  }
  const loading = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      images.delete(url);
      reject(new Error('peça do personagem não carregou'));
    };
    image.src = url;
  });
  images.set(url, loading);
  return loading;
}

interface Piece {
  art: HTMLImageElement;
  /** Cada cor e onde ela entra; sem máscara, na peça toda. */
  dyes: { color: string; mask: HTMLImageElement | null }[];
}

/**
 * Que parte desenhar: a lendária em destaque sai em três telas, para o app mover só o que flutua.
 * `fundo` é o estágio 3, atrás de tudo; `solto`, o que flutua; `tras`, a capa e o cabelo comprido, que
 * balançam (ADR-116); `corpo`, o resto.
 */
export type Part = 'tudo' | 'fundo' | 'solto' | 'tras' | 'corpo';
const isBack = (name: string) =>
  name === 'capa' ||
  name.startsWith('costas-') ||
  (name.startsWith('cabelo-') && name.endsWith('-tras'));
/** Há capa, asa, mochila ou cabelo comprido para balançar? */
export const hasBack = (look: CharacterLook): boolean =>
  characterLayers(look, false).some(
    ({ name }) => isBack(name) && `./arte/pe/${name}.webp` in FILES,
  );
const partOf = ({ name, floating }: CharacterLayer): Part =>
  floating ? 'solto' : name.startsWith('fase3-') ? 'fundo' : isBack(name) ? 'tras' : 'corpo';

/** Das 18h às 6h, no relógio do aparelho. */
export const isNight = (now = new Date()) => now.getHours() >= 18 || now.getHours() < 6;

async function loadPieces(
  chosen: CharacterLook,
  pose: CharacterPose,
  part: Part,
): Promise<Piece[]> {
  const look = shownLook(chosen);
  const layers = characterLayers(look, seated(pose), { night: isNight(), cloud: cloudColor() });
  const shown = layers.filter((layer) => part === 'tudo' || partOf(layer) === part);
  const pieces = shown.map(async ({ name, color, dyes }): Promise<Piece | null> => {
    const from = folder(pose, name, look.body);
    const file = FILES[`./arte/${from}/${name}.webp`];
    if (!file) {
      return null; // nem toda peça existe em toda pose (ex.: careca, mãos sem luva)
    }
    const masked = async (part: string, own: string) => {
      const mask = FILES[`./arte/${from}/${name}.${part}.webp`];
      return mask ? [{ color: own, mask: await loadImage(mask) }] : [];
    };
    const tint = TINTS[from][name];
    const [art, ...painted] = await Promise.all([
      loadImage(file),
      ...(dyes ?? []).map((dye) => masked(dye.part, dye.color)),
      ...(color && tint === 'parte' ? [masked('m', color)] : []),
    ]);
    const whole = color && tint === 'tudo' ? [{ color, mask: null }] : [];
    return { art, dyes: [...whole, ...painted.flat()] };
  });
  return (await Promise.all(pieces)).filter((piece): piece is Piece => piece !== null);
}

/** A cor desta escolha aparece em alguma peça do que está vestido? (Óculos dourados não têm cor.) */
export function paints(look: CharacterLook, key: keyof CharacterLook): boolean {
  const probe = '#010203';
  return characterLayers({ ...look, [key]: probe }, false).some(
    ({ name, color, dyes }) =>
      (color === probe && (TINTS.pe[name] ?? 'nada') !== 'nada') ||
      dyes?.some((dye) => dye.color === probe),
  );
}

/**
 * Luzes da roupa, do chapéu e do mascote (ADR-095): imagens só de luz, que piscam por cima do desenho.
 * São dois turnos: as do segundo acendem quando as do primeiro apagam.
 */
export function lightLayers(chosen: CharacterLook, pose: CharacterPose): [string[], string[]] {
  const look = shownLook(chosen);
  const names = characterLayers(look, seated(pose)).map(({ name }) => name);
  const turn = (index: number) =>
    names.flatMap(
      (name) =>
        FILES[`./arte/${folder(pose, name, look.body)}/luz-${name}-${String(index)}.webp`] ?? [],
    );
  return [turn(1), turn(2)];
}

const spares = new Map<string, CanvasRenderingContext2D | null>();

/**
 * Um canvas de rascunho por tamanho e função, reaproveitado por todos os desenhos: o Criador mostra
 * dezenas de miniaturas, e dois rascunhos para cada uma pesam na memória do celular. O desenho é
 * feito de uma vez só, sem esperar nada no meio, então dois personagens nunca dividem o rascunho.
 */
function spare(role: string, width: number, height: number): CanvasRenderingContext2D | null {
  const key = `${role} ${String(width)}x${String(height)}`;
  let context = spares.get(key);
  if (context === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    context = canvas.getContext('2d');
    spares.set(key, context);
  }
  return context;
}

/**
 * Monta o personagem: cada peça foi renderizada em cor neutra; a cor escolhida multiplica a luz da
 * peça (ou só da parte tingível) e as peças se empilham de trás para a frente. Devolve `false` se
 * outra montagem começou no meio do caminho ou se o navegador não desenha.
 */
export async function drawCharacter(
  canvas: HTMLCanvasElement,
  look: CharacterLook,
  pose: CharacterPose,
  isCurrent: () => boolean,
  part: Part = 'tudo',
): Promise<boolean> {
  const pieces = await loadPieces(look, pose, part);
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const piece = spare('peça', width, height);
  const paint = spare('cor', width, height);
  if (!isCurrent() || !context || !piece || !paint) {
    return false;
  }
  context.clearRect(0, 0, width, height);
  for (const { art, dyes } of pieces) {
    if (dyes.length === 0) {
      context.drawImage(art, 0, 0, width, height);
      continue;
    }
    piece.globalCompositeOperation = 'source-over';
    piece.clearRect(0, 0, width, height);
    piece.drawImage(art, 0, 0, width, height);
    piece.globalCompositeOperation = 'multiply';
    for (const { color, mask } of dyes) {
      paint.globalCompositeOperation = 'source-over';
      paint.clearRect(0, 0, width, height);
      paint.drawImage(mask ?? art, 0, 0, width, height);
      paint.globalCompositeOperation = 'source-in';
      paint.fillStyle = color;
      paint.fillRect(0, 0, width, height);
      piece.drawImage(paint.canvas, 0, 0);
    }
    // A multiplicação pinta também o vazio das bordas; o recorte da peça volta aqui.
    piece.globalCompositeOperation = 'destination-in';
    piece.drawImage(art, 0, 0, width, height);
    context.drawImage(piece.canvas, 0, 0);
  }
  return true;
}
