/**
 * As fotos dos personagens de acabamento alto (ADR-121), com o mesmo motor do palco: a imagem 2D e o 3D saem iguais. Roda
 * no Chrome, chamado por `figuras.mjs`. Cada foto é o personagem inteiro; no Guardião, as cores que a pessoa escolhe entram
 * por máscara.
 */
import {
  BufferAttribute,
  type BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { FigureName } from '../../../src/domain/characters/catalog';
import { FIGURE_PAINTS } from '../../../src/domain/characters/look';
import type { Act, Face } from '../../../src/features/characters/alto/atos';
import { type ClipLibrary, createClips } from '../../../src/features/characters/alto/clipes';
import { given } from '../../../src/features/characters/alto/dado';
import { createBursts } from '../../../src/features/characters/alto/efeitos';
import {
  FIGURE_SIZE,
  type FigureSource,
  openFigure,
} from '../../../src/features/characters/alto/figura';
import { createLight, finishMaterial } from '../../../src/features/characters/alto/luz';
import type { Figure, Sheet } from '../../../src/features/characters/alto/montagem';
import { type BoneData, createRig } from '../../../src/features/characters/motor/corpo';
import { type Bones, frameStanding } from '../../../src/features/characters/motor/estudio';
import { sitting, VICTORY } from '../../../src/features/characters/motor/movimentos';

type Shot = 'pe' | 'vitoria' | 'rosto' | 'esq' | 'dir';
const SIZES: Record<Shot, [number, number]> = {
  pe: [720, 900],
  vitoria: [720, 900],
  rosto: [640, 640],
  esq: [720, 730],
  dir: [720, 730],
};
/** O recorte de cada lugar do sofá na imagem do quarto (2000 × 760), em fração, como em `estudio.ts`. */
const SEATS = { esq: [0.155, 0.515], dir: [0.42, 0.78] } as const;
const SHARP = 2;
/** O mesmo ângulo em que o palco começa: a foto dá lugar ao 3D sem pulo. */
const FRONT = 0.16;

/** O gesto de vitória de cada um: o golpe e o segundo em que ele fica melhor parado. */
const WINS: Partial<Record<FigureName, { act: Act; at: number }>> = {
  relampago: { act: 'terceiro', at: 0.9 },
  alvorada: { act: 'terceiro', at: 2.4 },
  vazio: { act: 'segundo', at: 0.55 },
  rastreadora: { act: 'segundo', at: 0.5 },
};
/** Parada, a foice sairia da foto: aqui ela gira no próprio cabo e vira a lâmina para quem olha. */
const TWISTS: Partial<Record<FigureName, number>> = { vazio: 1.15 };
/** Quanto cabe na foto do rosto: quem tem juba ou galhada precisa de mais. */
const FACES: Partial<Record<FigureName, number>> = { relampago: 1.3, vazio: 1.35 };

const canvas = document.createElement('canvas');
document.body.append(canvas);

declare global {
  interface Window {
    arquivo: (name: string) => Promise<string>;
    /** A foto de uma pose; em `dark`, a mesma foto com cada cor do Guardião apagada, de onde saem as máscaras. */
    figura: (
      shot: Shot,
      name: FigureName,
    ) => Promise<{ art: string; dark: Record<string, string> }>;
    /** Um instante de um golpe, para conferir. */
    momento: (
      name: FigureName,
      act: Act | null,
      at: number,
      yaw: number,
      size: [number, number],
    ) => Promise<string>;
  }
}

const bytes = async (name: string) =>
  Uint8Array.from(atob(await window.arquivo(name)), (c) => c.charCodeAt(0)).buffer;
const json = async (name: string) =>
  JSON.parse(new TextDecoder().decode(await bytes(name))) as unknown;
const library = (await json('alto/modelos/movimentos.bin')) as ClipLibrary;
const source: FigureSource = {
  sheet: async (name) => (await json(`alto/modelos/${name}.json`)) as Sheet,
  model: (name) => bytes(`alto/modelos/${name}.bin`),
  clips: () => Promise.resolve(library),
};

const renderer = new WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
const scene = new Scene();
const camera = new PerspectiveCamera(17.4, 0.8, 1, 40);
const light = createLight(renderer);
const floor = new Group();
scene.add(light.sun, light.sun.target, floor);
const bursts = createBursts(floor);
/** Neste instante, parados, todos olham para a frente e ninguém pisca. */
const CALM = 36.5;
let worn: Figure | null = null;

/** Entra de novo a cada foto: o que ela mostra não depende da anterior. */
async function wear(name: FigureName) {
  worn?.dispose();
  worn = await openFigure(name, source, light);
  bursts.dye(light.suit(name));
  floor.add(...worn.meshes);
  return worn;
}
const shoot = () => {
  renderer.render(scene, camera);
  return canvas.toDataURL('image/png').slice(22);
};

/** Roda do repouso até o instante pedido, quadro a quadro, como no palco. */
function play(figure: Figure, act: Act | null, at: number, yaw: number, effects: boolean) {
  const fps = 60;
  bursts.clear();
  const step = (time: number, fresh = false) => {
    const moment = figure.actor.at(CALM + time);
    figure.move(moment, yaw + moment.yaw, fresh ? 0 : 1 / fps, fresh);
    if (effects) figure.emit(moment, CALM + time, bursts);
    bursts.at(CALM + time);
  };
  step(-1, true);
  for (let i = 1; i <= fps; i += 1) step(i / fps - 1);
  if (act) figure.actor.play(act, CALM);
  for (let i = 1; i <= Math.round(at * fps); i += 1) step(i / fps);
}

const boneOf = (figure: Figure, name: string) => {
  const index = figure.sheet.ossos.findIndex(({ n }) => n === name);
  return given(figure.rig.skeleton.bones[index]).matrixWorld;
};
const spotOf = (bones: readonly BoneData[], matrix: Matrix4, name: string) =>
  new Vector3(...given(bones.find(({ n }) => n === name)).at).applyMatrix4(matrix);

/** Quem foi modelado de mão aberta fecha os dedos com o punho de um clipe. */
function fists(figure: Figure) {
  const { ossos } = figure.sheet;
  if (ossos.some(({ abre }) => abre)) return;
  const { turns } = createClips(library, ossos).read('Punch_Jab', 0);
  const { bones } = figure.rig.skeleton;
  ossos.forEach(({ n, p, at }, i) => {
    if (!n.startsWith('finger')) return;
    const wrist = `wrist.${n.slice(-1)}`;
    const turn = new Quaternion()
      .setFromRotationMatrix(boneOf(figure, wrist))
      .multiply(given(turns.get(wrist)).clone().invert())
      .multiply(given(turns.get(n)));
    const spot = new Vector3(...at).applyMatrix4(given(bones[p]).matrixWorld);
    given(bones[i])
      .matrixWorld.compose(spot, turn, new Vector3(1, 1, 1))
      .multiply(new Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
  });
}

/** Gira a arma no próprio eixo, sem sair da mão. */
function twist(figure: Figure, angle: number) {
  const { cima } = given(figure.sheet.armas?.['arma.R']);
  const place = boneOf(figure, 'arma.R');
  const fist = spotOf(figure.sheet.ossos, place, 'arma.R');
  const axis = new Vector3(...cima).transformDirection(place);
  place
    .premultiply(new Matrix4().makeTranslation(-fist.x, -fist.y, -fist.z))
    .premultiply(new Matrix4().makeRotationAxis(axis, angle))
    .premultiply(new Matrix4().makeTranslation(fist));
}

/** O pano que passa do assento some: sentado, a capa fica dobrada atrás, no sofá. */
function tuck(figure: Figure, seat: number) {
  const { bones } = figure.rig.skeleton;
  for (const { colunas, linhas, ossos } of figure.sheet.molas.panos)
    for (let col = 0; col < colunas; col += 1) {
      let end: Vector3 | null = null;
      for (let row = 0; row < linhas; row += 1) {
        const index = given(ossos[row * colunas + col]);
        const { matrixWorld } = given(bones[index]);
        const spot = new Vector3(...given(figure.sheet.ossos[index]).at).applyMatrix4(matrixWorld);
        if (end) matrixWorld.makeScale(0, 0, 0).setPosition(end);
        else if (spot.y < seat + 0.04) end = spot;
      }
    }
}

/** O controle na mão de fora: a peça foi feita para o esqueleto das roupas, e aqui só muda de punho. */
async function hold(figure: Figure, shot: 'esq' | 'dir') {
  const side = shot === 'esq' ? 'R' : 'L';
  const wrist = `wrist.${side}`;
  const { m: bones } = (await json('modelos/esqueleto.json')) as Bones;
  const rig = createRig(bones);
  rig.pose(sitting(shot === 'esq' ? 'left' : 'right'), 0, 0, [0, 0]);
  const from = given(rig.skeleton.bones[bones.findIndex(({ n }) => n === wrist)]).matrixWorld;
  const shift = spotOf(figure.sheet.ossos, boneOf(figure, wrist), wrist).sub(
    spotOf(bones, from, wrist),
  );
  const { scene: file } = await new GLTFLoader().parseAsync(
    await bytes(`modelos/controle-${shot}.bin`),
    '',
  );
  file.updateMatrixWorld(true);
  const pads: Mesh[] = [];
  file.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    const geometry = item.geometry as BufferGeometry;
    // As cores das peças são guardadas em raiz quadrada.
    const tone = geometry.getAttribute('color');
    const colors = new Float32Array(tone.count * 3);
    for (let i = 0; i < tone.count; i += 1)
      colors.set([tone.getX(i) ** 2, tone.getY(i) ** 2, tone.getZ(i) ** 2], i * 3);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const paint = new MeshStandardMaterial({ name: 'placa', vertexColors: true });
    const pad = new Mesh(geometry, finishMaterial(paint, light, new Vector3()));
    pad.matrixAutoUpdate = false;
    pad.matrix.makeTranslation(shift).multiply(from).multiply(item.matrixWorld);
    pad.castShadow = true;
    pad.receiveShadow = true;
    pads.push(pad);
  });
  floor.add(...pads);
  return pads;
}

function frame(shot: Shot, name: FigureName, figure: Figure) {
  const [width, height] = SIZES[shot];
  renderer.setSize(width * SHARP, height * SHARP, false);
  const size = FIGURE_SIZE[name] ?? 1;
  floor.scale.setScalar(size);
  floor.position.set(0, 0, 0);
  camera.clearViewOffset();
  if (shot === 'esq' || shot === 'dir') {
    camera.aspect = 2000 / 760;
    camera.fov = (2 * Math.atan((18 / 39) * (760 / 2000)) * 180) / Math.PI;
    camera.position.set(0.3, 3.1, 13.5);
    camera.lookAt(0.3, 1.86, 0);
    const [from, to] = SEATS[shot];
    camera.setViewOffset(2000, 760, from * 2000, 0, (to - from) * 2000, 760 * 0.96);
    floor.scale.setScalar(size * 1.2);
    floor.position.set(shot === 'esq' ? -0.99 : 0.99, 0, 0.02);
  } else {
    frameStanding(camera, width / height);
    if (shot === 'rosto') {
      const { x, y } = figure.eyes(new Vector3()).multiplyScalar(size);
      camera.fov = 4.35 * (FACES[name] ?? 1);
      camera.position.set(x, y - 0.03, 13.2);
      camera.lookAt(x, y - 0.12, 0);
    }
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

window.figura = async (shot, name) => {
  const figure = await wear(name);
  const base = name.startsWith('guardiao');
  const smile: Face = base ? { sorriso: 0.8 } : {};
  const extra: Mesh[] = [];
  const win = WINS[name];
  if (shot === 'esq' || shot === 'dir') {
    figure.rig.pose(sitting(shot === 'esq' ? 'left' : 'right'), 0, 0, [0, 0]);
    fists(figure);
    // A arma fica em casa.
    for (const { n } of figure.sheet.ossos)
      if (n.startsWith('arma.')) boneOf(figure, n).makeScale(0, 0, 0);
    const seat = spotOf(figure.sheet.ossos, boneOf(figure, 'root'), 'root').y - 0.16;
    figure.settle(0, seat);
    tuck(figure, seat);
    figure.express(smile);
    extra.push(...(await hold(figure, shot)));
  } else if (shot === 'vitoria' && !win) {
    figure.rig.pose(VICTORY, 0.1, 0, [0, 0]);
    fists(figure);
    figure.settle(0.1);
    figure.express({ sorriso: 1 });
  } else {
    const won = shot === 'vitoria' ? win : undefined;
    play(figure, won?.act ?? null, won?.at ?? 0, FRONT, false);
    const spin = TWISTS[name];
    if (spin && !won) twist(figure, spin);
  }
  frame(shot, name, figure);
  const parts = base ? FIGURE_PAINTS.map(([part]) => part) : [];
  for (const part of parts) figure.tint(part, '#ffffff');
  const art = shoot();
  const dark: Record<string, string> = {};
  for (const part of parts) {
    figure.tint(part, '#000000');
    dark[part] = shoot();
    figure.tint(part, '#ffffff');
  }
  floor.remove(...extra);
  return { art, dark };
};

window.momento = async (name, act, at, yaw, size) => {
  const figure = await wear(name);
  floor.scale.setScalar(FIGURE_SIZE[name] ?? 1);
  floor.position.set(0, 0, 0);
  renderer.setSize(...size, false);
  camera.clearViewOffset();
  frameStanding(camera, size[0] / size[1]);
  camera.updateMatrixWorld(true);
  play(figure, act, at, yaw, true);
  return shoot();
};
