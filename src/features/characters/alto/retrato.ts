import { Group, type Matrix4, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';

import type { ClosedSkin } from '../../../domain/characters/catalog';
import { petOf, type CharacterLook } from '../../../domain/characters/look';
import { type CharacterPose, type PhotoFrame, POSE_SIZES, ROOM_SPOTS, setBack } from '../pictures';
import type { Act } from './atos';
import { frameStanding, makeRoom, WHOLE } from './camera';
import { given } from './dado';
import { type Costume, MODEL_FILES, type ModelSource, openCostume } from './figurino';
import { createLight, finishMaterial, type Light } from './luz';
import { openPet, type Pet } from './mascote';
import type { Figure } from './montagem';
import { type BodySheet, openPiece, type PieceSheet, type PieceSource } from './pecas';
import { cheer, createRider, sit, twist } from './poses';

/**
 * O estúdio das fotos (ADR-122): o mesmo corpo, a mesma luz e a mesma câmera do palco, então a imagem dá lugar ao 3D sem pulo.
 * Uma foto por vez, numa tela que ninguém vê e que é devolvida quando não há mais pedidos.
 */

/** A imagem da sala (`scripts/arte/salas.py`), e onde o mascote fica no chão dela. */
const ROOM = { width: 2000, height: 760 } as const;
const RUG = new Vector3(2.73, 0, 1.1);
/** Fotografa maior e encolhe: a borda sai macia. */
const SHARP = 2;
/** Quanto some aos poucos de cada lado: a cauda ou a asa que passa da foto não termina num corte reto. */
const SOFT = 0.045;
/** O ângulo em que o palco começa. */
export const FRONT = 0.16;
/** Neste instante, parados, todos olham para a frente e ninguém pisca. */
const CALM = 36.5;
const FPS = 60;

/** O gesto de vitória dos personagens inteiros: o golpe e o segundo em que ele fica melhor parado. */
const WINS: Record<ClosedSkin, { act: Act; at: number }> = {
  relampago: { act: 'terceiro', at: 0.9 },
  alvorada: { act: 'terceiro', at: 2.4 },
  vazio: { act: 'segundo', at: 0.55 },
  rastreadora: { act: 'segundo', at: 0.5 },
};
/** Parada, a foice sairia da foto: aqui ela gira no próprio cabo e vira a lâmina para quem olha. */
const SCYTHE = 1.15;
/** Quanto cabe na foto do rosto: quem tem juba, galhada ou chapéu alto precisa de mais. */
const FACES: Partial<Record<ClosedSkin, number>> = { relampago: 1.3, vazio: 1.35 };
const [BARE, HATTED] = [1.12, 1.3];

type Tick = (time: number, seconds: number, fresh: boolean) => void;
/** Roda do repouso até o instante pedido, quadro a quadro, como no palco. `start`: o gesto que começa quando tudo assentou. */
function roll(tick: Tick, start: () => void, at: number) {
  tick(CALM - 0.5, 0, true);
  for (let i = 1; i <= FPS / 2; i += 1) tick(CALM + i / FPS - 0.5, 1 / FPS, false);
  start();
  for (let i = 1; i <= Math.round(at * FPS); i += 1) tick(CALM + i / FPS, 1 / FPS, false);
}
const standing =
  (figure: Figure): Tick =>
  (time, seconds, fresh) => {
    const moment = figure.actor.at(time);
    figure.move(moment, FRONT + moment.yaw, seconds, fresh);
  };
/** Montada, a pessoa segue o bicho; `cheer`: de braço erguido. */
const mounted =
  (ride: ReturnType<typeof createRider>, pet: Pet, size: number): Tick =>
  (time, seconds, fresh) => {
    pet.step(time, seconds, FRONT, MIDDLE);
    ride(given(pet.seat(MIDDLE, size)), { time, look: 0, ...pet.pulse() }, seconds, fresh);
  };
const MIDDLE = new Vector3();
/** Na foto de vitória, o bicho empina ou o pequeno salta: o segundo em que cada um fica melhor parado. */
const PEAK = { empina: 0.95, mascote: 0.52 } as const;

/** O controle na mão de fora: a peça é da mão esquerda, e na outra entra espelhada. */
async function hold(
  figure: Figure,
  { side, wrist }: { side: 'L' | 'R'; wrist: Matrix4 },
  source: PieceSource,
  light: Light,
) {
  const [{ sheet, meshes }, body] = await Promise.all([
    openPiece<PieceSheet>(source, 'mao-controle'),
    openPiece<BodySheet>(source, 'corpo'),
  ]);
  const hand = (bones: readonly { n: string; at: readonly number[] }[]) =>
    given(bones.find(({ n }) => n === 'wrist.L')).at as [number, number, number];
  const shift = new Vector3(...hand(figure.sheet.ossos)).sub(
    new Vector3(...hand(body.sheet.ossos)),
  );
  return meshes.map(({ geometry, material }) => {
    const paint = finishMaterial(material, light, new Vector3(), true);
    const { zona } = material.userData as { zona: string };
    paint.color.set(given(sheet.zonas?.[zona]).cor);
    const pad = new Mesh(geometry, paint);
    pad.matrixAutoUpdate = false;
    pad.matrix.copy(wrist);
    if (side === 'R') pad.matrix.scale(new Vector3(-1, 1, 1));
    pad.matrix.multiply(pad.matrix.clone().makeTranslation(shift.x, shift.y, shift.z));
    pad.matrixWorldNeedsUpdate = true;
    pad.castShadow = true;
    pad.receiveShadow = true;
    return pad;
  });
}

/** A câmera da sala, só no pedaço que é deste lugar. */
function frameRoom(camera: PerspectiveCamera, spot: keyof typeof ROOM_SPOTS) {
  const { width, height } = ROOM;
  const [left, top, wide, tall] = ROOM_SPOTS[spot];
  camera.aspect = width / height;
  camera.fov = (2 * Math.atan((18 / 39) * (height / width)) * 180) / Math.PI;
  camera.zoom = 1;
  camera.position.set(0.3, 3.1, 13.5);
  camera.lookAt(0.3, 1.86, 0);
  camera.setViewOffset(width, height, left * width, top * height, wide * width, tall * height);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

function frame(
  camera: PerspectiveCamera,
  floor: Group,
  pose: CharacterPose,
  { closed, figure, size }: Costume,
  hatted: boolean,
  { near, high, shift }: PhotoFrame,
) {
  const { width, height } = POSE_SIZES[pose];
  floor.scale.setScalar(size);
  floor.position.set(-shift * Math.cos(FRONT), 0, shift * Math.sin(FRONT));
  camera.clearViewOffset();
  if (pose === 'esq' || pose === 'dir') {
    frameRoom(camera, pose);
    floor.scale.setScalar(size * 1.2);
    floor.position.set(pose === 'esq' ? -0.99 : 0.99, 0, 0.02);
  } else {
    frameStanding(camera, width / height, { near, high });
    if (pose === 'rosto') {
      const { x, y } = figure.eyes(new Vector3()).multiplyScalar(size);
      camera.fov = 4.35 * (closed ? (FACES[closed] ?? 1) : hatted ? HATTED : BARE);
      const eyes = hatted && !closed ? y + 0.05 : y;
      camera.position.set(x, eyes - 0.03, 13.2);
      camera.lookAt(x, eyes - 0.12, 0);
    }
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

export function createPhotoStudio(source: ModelSource = MODEL_FILES) {
  const canvas = document.createElement('canvas');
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
  const [floor, den] = [new Group(), new Group()];
  scene.add(light.sun, light.sun.target, floor, den);
  const print = document.createElement('canvas');

  /** Revela o que está em cena no papel da foto, do tamanho dela. */
  const develop = (pose: CharacterPose) => {
    const { width, height } = POSE_SIZES[pose];
    renderer.setSize(width * SHARP, height * SHARP, false);
    renderer.render(scene, camera);
    print.width = width;
    print.height = height;
    const paper = given(print.getContext('2d'));
    paper.imageSmoothingQuality = 'high';
    paper.drawImage(canvas, 0, 0, width, height);
    if (pose !== 'rosto') {
      const fade = paper.createLinearGradient(0, 0, width, 0);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(SOFT, 'black');
      fade.addColorStop(1 - SOFT, 'black');
      fade.addColorStop(1, 'transparent');
      paper.globalCompositeOperation = 'destination-in';
      paper.fillStyle = fade;
      paper.fillRect(0, 0, width, height);
    }
    return print;
  };
  /** O mascote sozinho no chão da sala, visto pela câmera dela. */
  const shootPet = async (look: CharacterLook) => {
    const wanted = given(petOf(look));
    const pet = await openPet(wanted, light, source.creatures, { random: () => 0.5 });
    pet.wear(wanted);
    light.suit(null);
    den.add(...pet.meshes);
    const [place, here] = [new Vector3(), new Vector3()];
    const tick: Tick = (time, seconds) => {
      pet.step(time, seconds, 0, place, 1);
    };
    // Cada um fica a uma distância da pessoa: um passo diz qual, e o lugar dele na sala é sempre o mesmo.
    tick(CALM - 0.5, 0, true);
    pet.middle(here);
    place.set(RUG.x - here.x, 0, RUG.z - setBack(pet.size()) - here.z);
    const start = () => {
      pet.settle(CALM);
    };
    roll(tick, start, 1.5);
    frameRoom(camera, 'chao');
    const paper = develop('chao');
    pet.dispose();
    return { paper, frame: { ...WHOLE, shift: 0 } };
  };

  return {
    /** Fotografa a aparência nesta pose e devolve o papel com ela, de fundo vazio. */
    async shoot(
      look: CharacterLook,
      pose: CharacterPose,
    ): Promise<{ paper: HTMLCanvasElement; frame: PhotoFrame }> {
      if (pose === 'chao') return shootPet(look);
      const seated = pose === 'esq' || pose === 'dir';
      const costume = await openCostume(
        seated ? { ...look, left: null, right: null } : look,
        light,
        source,
      );
      const { closed, figure, size } = costume;
      light.suit(closed);
      floor.add(...figure.meshes);
      const extra: Mesh[] = [];
      const library = await source.pieces.clips();
      const wanted = pose === 'pe' || pose === 'vitoria' ? petOf(look) : null;
      const pet = wanted
        ? // Sem sorteio: a mesma aparência dá sempre a mesma foto.
          await openPet(wanted, light, source.creatures, { random: () => 0.5 }).catch(() => null)
        : null;
      if (pet && wanted) {
        pet.wear(wanted);
        den.add(...pet.meshes);
      }
      const stance = makeRoom(pet?.stance() ?? { ...WHOLE, shift: 0 }, figure.wings * size);
      const cheers = pose === 'vitoria';
      if (pose === 'esq' || pose === 'dir')
        extra.push(...(await hold(figure, sit(figure, pose, library), source.pieces, light)));
      else if (pet?.rides) {
        const ride = createRider(figure, library);
        const start = () => {
          if (cheers) pet.play('empina', CALM);
        };
        roll(mounted(ride, pet, size), start, cheers ? PEAK.empina : 0);
      } else {
        const win = cheers && closed ? WINS[closed] : null;
        if (cheers && !closed) cheer(figure, library);
        else {
          const start = () => {
            if (win) figure.actor.play(win.act, CALM);
          };
          roll(standing(figure), start, win?.at ?? 0);
          if (closed === 'vazio' && !win) twist(figure, SCYTHE);
        }
        if (pet) {
          const aside = new Vector3(
            -stance.shift * Math.cos(FRONT),
            0,
            stance.shift * Math.sin(FRONT),
          );
          const start = () => {
            if (cheers) pet.play('mascote', CALM);
          };
          roll(
            (time, seconds) => {
              pet.step(time, seconds, FRONT, aside);
            },
            start,
            cheers ? PEAK.mascote : 0,
          );
        }
      }
      if (extra.length > 0) floor.add(...extra);
      frame(camera, floor, pose, costume, look.hat !== null, stance);
      const paper = develop(pose);
      figure.dispose();
      pet?.dispose();
      for (const pad of extra) {
        pad.removeFromParent();
        (pad.material as { dispose: () => void }).dispose();
      }
      return { paper, frame: stance };
    },
    dispose() {
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

type Studio = ReturnType<typeof createPhotoStudio>;
let studio: Studio | null = null;
let line: Promise<unknown> = Promise.resolve();
let waiting = 0;
/** Quanto o estúdio espera por outro pedido antes de devolver a memória. */
const CLOSING = 15_000;
let closing = 0;

const developed = (paper: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    paper.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('a foto do personagem não saiu'));
      },
      'image/webp',
      0.9,
    );
  });

/** Uma foto por vez: o aparelho desenha outras coisas enquanto isso. */
export function takePicture(
  look: CharacterLook,
  pose: CharacterPose,
): Promise<{ photo: Blob; frame: PhotoFrame }> {
  waiting += 1;
  window.clearTimeout(closing);
  const photo = line.then(async () => {
    try {
      studio ??= createPhotoStudio();
      const { paper, frame } = await studio.shoot(look, pose);
      return { photo: await developed(paper), frame };
    } finally {
      waiting -= 1;
      if (waiting === 0)
        closing = window.setTimeout(() => {
          studio?.dispose();
          studio = null;
        }, CLOSING);
    }
  });
  line = photo.catch(() => null);
  return photo;
}
