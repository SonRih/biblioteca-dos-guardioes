/**
 * As fotos que vão com o app (ADR-122), tiradas pelo motor do próprio app: os modelos prontos e as skins em quem as apresenta, e
 * cada peça sozinha, para as opções do criador. Roda no Chrome, chamado por `fotos.mjs`.
 */
import {
  Box3,
  Group,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Scene,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';

import { DEFAULT_LOOK, PRESETS, type CharacterLook } from '../../../src/domain/characters/look';
import {
  gearsOf,
  PET_STAGES,
  PET_TOP,
  petAge,
  PETS,
  petSize,
  type PetName,
} from '../../../src/domain/characters/pets';
import { skinModel, SKIN_PIECES } from '../../../src/domain/wardrobe/models';
import { createMotion } from '../../../src/features/characters/alto/andar';
import { frameStanding } from '../../../src/features/characters/alto/camera';
import type { ClipLibrary } from '../../../src/features/characters/alto/clipes';
import { openCreature } from '../../../src/features/characters/alto/criatura';
import { given } from '../../../src/features/characters/alto/dado';
import type { ModelSource } from '../../../src/features/characters/alto/figurino';
import { createLight, finishMaterial } from '../../../src/features/characters/alto/luz';
import type { Sheet } from '../../../src/features/characters/alto/montagem';
import {
  type Dress,
  openPiece,
  type PieceSheet,
} from '../../../src/features/characters/alto/pecas';
import { createPhotoStudio } from '../../../src/features/characters/alto/retrato';
import { dressOf } from '../../../src/features/characters/alto/traje';
import { openDressed } from '../../../src/features/characters/alto/vestir';
import type { CharacterPose } from '../../../src/features/characters/pictures';

declare global {
  interface Window {
    arquivo: (name: string) => Promise<string>;
    /** Quem tem foto de corpo inteiro: `modelos/…` e `skins/…`. */
    gente: () => string[];
    pessoa: (name: string, pose: CharacterPose) => Promise<string>;
    peca: (name: string) => Promise<string>;
    bichos: () => PetName[];
    /** O mascote sozinho, numa fase, ou adulto e sem traje. */
    mascote: (name: PetName, stage: number | null) => Promise<string>;
    /** Uma pessoa virada para onde a cena de um banner pede, maior. */
    cena: (name: string, yaw: number) => Promise<string>;
  }
}

const bytes = async (name: string) =>
  Uint8Array.from(atob(await window.arquivo(name)), (c) => c.charCodeAt(0)).buffer;
const text = async (name: string) => new TextDecoder().decode(await bytes(name));
const library = JSON.parse(await text('alto/modelos/movimentos.bin')) as ClipLibrary;
const strand = await new TextureLoader().loadAsync(
  `data:image/webp;base64,${await window.arquivo('alto/pecas/fio.webp')}`,
);
strand.flipY = false;
const source: ModelSource = {
  figures: {
    sheet: async (name) => JSON.parse(await text(`alto/modelos/${name}.json`)) as Sheet,
    model: (name) => bytes(`alto/modelos/${name}.bin`),
    clips: () => Promise.resolve(library),
  },
  pieces: {
    file: (name) => bytes(`alto/pecas/${name}.bin`),
    clips: () => Promise.resolve(library),
    strand: () => Promise.resolve(strand),
  },
  creatures: (name) => bytes(`alto/criaturas/${name}.bin`),
};

// ------------------------------------------------------------ gente
const people = new Map<string, CharacterLook>([
  ...PRESETS.map(({ key, look }) => [`modelos/${key}`, look] as const),
  ...SKIN_PIECES.map((piece) => [`skins/${piece}`, skinModel(piece)] as const),
]);
const studio = createPhotoStudio(source);
const png = (canvas: HTMLCanvasElement) => canvas.toDataURL('image/png').slice(22);
window.gente = () => [...people.keys()];
window.pessoa = async (name, pose) =>
  png((await studio.shoot(given(people.get(name)), pose)).paper);

// ------------------------------------------------------------ peças
const SIZE = 240;
const SHARP = 3;
const canvas = document.createElement('canvas');
const renderer = new WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
const scene = new Scene();
const camera = new PerspectiveCamera(17.4, 1, 1, 40);
const light = createLight(renderer);
const floor = new Group();
scene.add(light.sun, light.sun.target, floor);
light.suit(null);
const print = document.createElement('canvas');

/** Uma foto do que está em cena, de `high` de altura no meio e `near` vezes mais perto. */
function shoot(high: number, near: number, across = 0, tall = 1, width = SIZE) {
  const height = Math.round(width * tall);
  renderer.setSize(width * SHARP, height * SHARP, false);
  frameStanding(camera, width / height);
  camera.zoom = near;
  camera.position.set(across, high + 0.4 / near, 13.2);
  camera.lookAt(across, high, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  renderer.render(scene, camera);
  print.width = width;
  print.height = height;
  const paper = given(print.getContext('2d'));
  paper.imageSmoothingQuality = 'high';
  paper.drawImage(canvas, 0, 0, width, height);
  return png(print);
}

const CALM = 36.5;
/** Um manequim vestindo só o que se quer mostrar. */
async function onBody(
  look: Partial<CharacterLook>,
  yaw: number,
  shot: () => string,
  change: (dress: Dress) => Dress = (dress) => dress,
) {
  const wanted = dressOf({ ...DEFAULT_LOOK, ...look });
  if (wanted.closed) throw new Error('personagem pronto não tem peça solta');
  const figure = await openDressed(change(wanted.dress), source.pieces, light);
  floor.add(...figure.meshes);
  for (let i = 0; i <= 45; i += 1) {
    const moment = figure.actor.at(CALM + i / 60);
    figure.move(moment, yaw, i ? 1 / 60 : 0, i === 0);
  }
  const photo = shot();
  figure.dispose();
  return photo;
}
window.cena = (name, yaw) =>
  onBody(given(people.get(name)), yaw, () => shoot(1.52, 1.08, 0, 1.25, 640));
/** Só estas partes da roupa. */
const only =
  (parts: readonly string[]) =>
  (dress: Dress): Dress => ({
    ...dress,
    pieces: dress.pieces
      .filter(({ file }) => file.startsWith('roupa-'))
      .map((piece) => ({ ...piece, parts })),
  });

/** Coisas chatas: o lado largo fica de frente. O número gira na tela, e o sinal escolhe a face. */
const FLAT: Partial<Record<string, [turn: number, face: 1 | -1]>> = {
  'mao-controle': [Math.PI, -1],
  'mao-portatil': [0, -1],
  'mao-celular': [Math.PI / 2, 1],
  'mao-estrela': [0.3, 1],
  'mao-monge': [0, 1],
  'mao-monge-esq': [0, 1],
  'mao-runas-esq': [Math.PI / 2, -1],
};
/** Giro em volta do próprio eixo, para mostrar a alça ou a cara. */
const SPIN: Partial<Record<string, number>> = { 'mao-caneca': 1.5, 'mao-abobora': 2.7 };

/** Os três eixos da forma, do mais comprido ao mais fino. */
function axesOf(points: Vector3[]) {
  const middle = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length);
  const spread = (axis: Vector3) =>
    points.reduce((sum, p) => sum + p.clone().sub(middle).dot(axis) ** 2, 0);
  /** Procura, em todas as direções perpendiculares a `not`, a que tem mais (ou menos) espalhamento. */
  const seek = (better: (a: number, b: number) => boolean, not?: Vector3) => {
    let best = new Vector3(0, 1, 0);
    let value: number | null = null;
    for (let i = 0; i < 900; i += 1) {
      const y = 1 - (2 * i + 1) / 900;
      const r = Math.sqrt(1 - y * y);
      const axis = new Vector3(Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r);
      if (not) axis.addScaledVector(not, -axis.dot(not)).normalize();
      const now = spread(axis);
      if (value === null || better(now, value)) [best, value] = [axis, now];
    }
    return best;
  };
  const thin = seek((x, y) => x < y);
  const long = seek((x, y) => x > y, thin);
  return { thin, long };
}

/** O que se segura, sozinho: a haste em diagonal, com o lado mais largo para quem olha. */
async function held(file: string) {
  const { sheet, meshes } = await openPiece<PieceSheet>(source.pieces, file);
  const [weapon] = Object.values(sheet.armas ?? {});
  const group = new Group();
  const points: Vector3[] = [];
  for (const { geometry, material } of meshes) {
    const { zona } = material.userData as { zona?: string };
    const paint = finishMaterial(material, light, new Vector3(), material.name !== 'mecha');
    if (zona) paint.color.set(given(sheet.zonas?.[zona]).cor);
    const mesh = new Mesh(geometry, paint);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
    const at = geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 7) points.push(new Vector3().fromBufferAttribute(at, i));
  }
  const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  const spin = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle);
  const flat = FLAT[file];
  if (weapon) {
    const [front, up] = [new Vector3(...weapon.frente), new Vector3(...weapon.cima)];
    if (flat) {
      const { thin, long } = axesOf(points);
      const view = thin.clone().multiplyScalar(Math.sign(thin.dot(front) || 1) * flat[1]);
      const from = new Matrix4().makeBasis(long, new Vector3().crossVectors(view, long), view);
      group.quaternion
        .setFromRotationMatrix(from)
        .invert()
        .premultiply(spin(Z, flat[0]))
        .premultiply(spin(Y, -0.3))
        .premultiply(spin(X, 0.25));
    } else {
      const kind = sheet.mao?.tipo;
      // A bandeira também: de lado, o pano some.
      const facing =
        kind === 'escudo' || kind === 'objeto' || kind === 'leve' || file === 'mao-estandarte';
      const side = new Vector3().crossVectors(up, front).normalize();
      const from = new Matrix4().makeBasis(
        facing ? side : front,
        up,
        facing ? front : side.clone().negate(),
      );
      group.quaternion.setFromRotationMatrix(from).invert();
      if (facing)
        group.quaternion.premultiply(
          spin(Y, (kind === 'escudo' ? 0.35 : -0.45) + (SPIN[file] ?? 0)),
        );
      else group.quaternion.premultiply(spin(Z, file === 'mao-guitarra' ? -0.5 : -Math.PI / 5));
    }
  }
  group.updateMatrixWorld(true);
  const box = new Box3().setFromObject(group, true);
  const [middle, size] = [box.getCenter(new Vector3()), box.getSize(new Vector3())];
  const scale = 2.0 / Math.max(size.x, size.y, 0.05);
  group.scale.setScalar(scale);
  group.position
    .copy(middle)
    .multiplyScalar(-scale)
    .add(new Vector3(0, 1.8, 0));
  floor.add(group);
  const photo = shoot(1.8, 1.72);
  group.removeFromParent();
  return photo;
}

const FRONT = 0.28;
const PLAIN: Partial<CharacterLook> = { left: null, right: null };
/** Testa à mostra, para ver olhos e sobrancelhas. */
const OPEN: Partial<CharacterLook> = { ...PLAIN, hair: 'topete' };
/** Neutra e sem estampa: o que está por cima dela é que interessa. */
const SHIRT: Partial<CharacterLook> = {
  ...PLAIN,
  outfit: 'camiseta',
  paints: { 'roupa.a': '#9aa1b0', 'roupa.g': '#9aa1b0' },
};
const face =
  (high = 2.7, near = 4.3, across = 0) =>
  () =>
    shoot(high, near, across);

const [PIECE_ART, HAND_ART] = [/^([a-z]+)-(.+)$/, /^mao-/];
window.peca = async (name) => {
  if (HAND_ART.test(name)) return held(name);
  const [, folder = '', value = ''] = PIECE_ART.exec(name) ?? [];
  const is = value as never;
  switch (folder) {
    case 'olhos':
      return onBody({ ...OPEN, eyes: is }, 0.05, face(2.68, 8));
    case 'sobrancelha':
      return onBody({ ...OPEN, brows: is }, 0.05, face(2.73, 8));
    case 'boca':
      return onBody({ ...OPEN, mouth: is }, 0.05, face(2.555, 9));
    case 'marca':
      return onBody({ ...OPEN, mark: is }, 0.1, face(2.64, 6.4));
    case 'cabelo':
      return onBody({ ...PLAIN, hair: is }, 0.5, face(2.62, 3.5));
    case 'barba':
      return onBody({ ...PLAIN, beard: is }, 0.35, face(2.58, 4.4));
    case 'chapeu':
      return onBody({ ...PLAIN, hat: is }, 0.42, face(2.84, 2.75));
    case 'oculos':
      return onBody({ ...PLAIN, glasses: is }, 0.3, face(2.72, 5.6));
    case 'mascara':
      return onBody({ ...PLAIN, mask: is }, 0.35, face(2.62, 4.9));
    case 'brinco':
      return onBody({ ...PLAIN, hair: 'raspado', ear: is }, 0.95, face(2.66, 5.6));
    case 'colar':
      return onBody({ ...SHIRT, neck: is }, 0.2, face(2.22, 3.6));
    case 'pulso':
      return onBody({ ...SHIRT, wrist: is }, -0.5, () => wrists());
    case 'costas':
      return onBody({ ...SHIRT, back: is }, Math.PI + 0.45, face(2.02, 1.55));
    case 'roupa':
      return onBody({ ...PLAIN, outfit: is, hat: null }, FRONT, () => shoot(1.52, 1.17, 0, 1.25));
    case 'calca':
      return onBody({ ...PLAIN, outfit: is }, FRONT, () => shoot(1.0, 1.9), only(['baixo']));
    case 'calcado':
      return onBody({ ...PLAIN, outfit: is }, 0.45, () => shoot(0.36, 3.5, 0.02), only(['pes']));
    case 'luvas':
      return onBody({ ...PLAIN, outfit: is }, -0.5, () => wrists(), only(['maos']));
    default:
      throw new Error(`não sei fotografar ${name}`);
  }
};
/** De perto, no pulso esquerdo. */
const wrists = () => shoot(1.52, 6.2, 0.47);

// ------------------------------------------------------------ mascotes
/** O retângulo que a foto ocupa, em fração dela. */
function inked() {
  const { width, height } = print;
  const { data } = given(print.getContext('2d')).getImageData(0, 0, width, height);
  const box = { left: 1, right: 0, top: 1, bottom: 0 };
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1)
      if (given(data[(y * width + x) * 4 + 3]) > 40) {
        box.left = Math.min(box.left, x / width);
        box.right = Math.max(box.right, (x + 1) / width);
        box.top = Math.min(box.top, y / height);
        box.bottom = Math.max(box.bottom, (y + 1) / height);
      }
  return box;
}
/** No guarda-roupa o mascote aparece grande. */
const PET_SIZE = 400;
/** Quanto a câmera do palco vê de alto, sem se aproximar. */
const SEEN = 2 * 13.2 * Math.tan((17.4 * Math.PI) / 360);
window.bichos = () => PETS.map(({ value }) => value);
window.mascote = async (name, stage) => {
  const { from: level } = stage === null ? { from: PET_TOP } : given(PET_STAGES[stage]);
  const gear = (['coleira', 'sela', 'armadura'] as const)
    .slice(0, stage ?? 0)
    .findLast((item) => gearsOf(name).includes(item));
  const pet = await openCreature(name, light, source.creatures);
  pet.grow(petAge(level));
  pet.dress(gear ?? null);
  pet.paint({});
  const motion = createMotion(pet.frame, pet.sheet);
  const flies = pet.sheet.tipo === 'voa';
  for (let i = 0; i <= 30; i += 1)
    motion.step(CALM + i / 60, i ? 1 / 60 : 0, {
      go: 0,
      fly: flies || pet.sheet.tipo === 'flutua' ? 1 : 0,
      look: [-0.25, 0.04],
    });
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), flies ? 0.42 : 0.62);
  pet.frame.write(new Matrix4().compose(new Vector3(), turn, new Vector3(1, 1, 1)));
  floor.add(...pet.meshes);
  // Uma foto para medir e outra que enche o quadro; mais novo, ele sai menor, com os pés na mesma linha.
  const [high, near] = [0.9, 1];
  shoot(high, near);
  const { left, right, top, bottom } = inked();
  const grown = (petSize(name, level) / petSize(name, PET_TOP)) ** 0.45;
  const fill = (0.93 * grown) / Math.max(right - left, bottom - top);
  const across = ((left + right) / 2 - 0.5) * SEEN;
  const foot = high + (0.5 - bottom) * SEEN;
  const photo = shoot(foot + (0.465 / fill) * SEEN, fill, across, 1, PET_SIZE);
  pet.dispose();
  return photo;
};
