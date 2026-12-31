import { type PerspectiveCamera, Vector3 } from 'three';

import type { PhotoFrame } from '../pictures';

/** Para onde a câmera do palco olha, conforme a parte que a pessoa está mexendo (ADR-122). */
export type View = 'corpo' | 'rosto' | 'cabeca' | 'tronco' | 'pernas' | 'pes' | 'maos' | 'mascote';
/** A altura do meio da imagem, quantas vezes ela se aproxima e quanto sai para o lado. */
export interface Shot {
  high: number;
  near: number;
  across: number;
}
const VIEWS: Record<Exclude<View, 'corpo' | 'mascote'>, Shot> = {
  rosto: { high: 2.66, near: 3.7, across: 0 },
  cabeca: { high: 2.74, near: 2.5, across: 0 },
  tronco: { high: 2.16, near: 1.75, across: 0 },
  pernas: { high: 0.98, near: 1.75, across: 0 },
  pes: { high: 0.42, near: 2.9, across: 0 },
  maos: { high: 1.62, near: 1.5, across: 0 },
};
/** Uma pessoa em pé, inteira. */
export const WHOLE: Shot = { high: 1.66, near: 1, across: 0 };
/** Até onde a foto vai, do meio para cada lado, sem a câmera se afastar. */
export const HALF = 1.56;
/** Asas abertas precisam de mais espaço dos lados: a câmera se afasta até elas caberem, e os pés não saem do lugar. */
export function makeRoom(frame: PhotoFrame, wings: number): PhotoFrame {
  const near = Math.min(frame.near, HALF / (wings + frame.shift));
  return { ...frame, near, high: (frame.high * frame.near) / near };
}
/** Nestas, só a pessoa aparece: o mascote esconderia o que se está mexendo. */
export const isCloseUp = (view: View): view is keyof typeof VIEWS => view in VIEWS;
const FAR = 13.2;
const LENS = 17.4;

/** Olha para quem está em pé, da mesma distância na foto e no 3D: um entra no lugar do outro sem pulo. */
export function frameStanding(
  camera: PerspectiveCamera,
  aspect: number,
  { high, near }: Pick<Shot, 'high' | 'near'> = WHOLE,
) {
  camera.fov = LENS;
  camera.aspect = aspect;
  camera.zoom = near;
  camera.position.set(0, high + 0.69 / near, FAR);
  camera.lookAt(new Vector3(0, high, 0));
  camera.updateProjectionMatrix();
}

/** Leva a câmera de um enquadramento a outro, sem corte. */
export function createFraming(camera: PerspectiveCamera) {
  let view: View = 'corpo';
  /** O corpo inteiro, com o mascote junto, e o mascote de perto: mudam com quem está em cena. */
  let whole: Shot = WHOLE;
  let friend: Shot | null = null;
  const now: Shot = { ...WHOLE };
  /** Numa entrada, quem manda na câmera é a cena. */
  let led = false;
  const middle = new Vector3();
  const goal = () =>
    isCloseUp(view) ? VIEWS[view] : view === 'mascote' ? (friend ?? whole) : whole;
  const place = () => {
    const { high, near, across } = now;
    // De longe, um pouco de cima; de perto, na altura do que se vê.
    camera.zoom = near;
    camera.position.set(across, high + 0.69 / near, FAR);
    camera.lookAt(middle.set(across, high, 0));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
  const arrive = () => {
    Object.assign(now, goal());
    place();
  };
  return {
    resize(aspect: number) {
      camera.fov = LENS;
      camera.aspect = aspect;
      place();
    },
    /** `still`: chega de uma vez, para quem não quer movimento. */
    look(next: View, still: boolean) {
      view = next;
      if (still) arrive();
    },
    /** Quanto cabe quando a pessoa e o mascote estão juntos. `still` também chega de uma vez. */
    crowd(next: Shot, still: boolean) {
      whole = next;
      if (still) arrive();
    },
    /** Onde o mascote está agora; nulo quando ele cabe na imagem do corpo inteiro. */
    follow(next: Shot | null) {
      friend = next;
    },
    /** A cena põe a câmera onde quer; nulo devolve a direção, e ela volta andando. */
    lead(shot: Shot | null) {
      led = shot !== null;
      if (!shot) return;
      Object.assign(now, shot);
      place();
    },
    /** O enquadramento do corpo inteiro, com quem estiver em cena. */
    whole: () => whole,
    /** O enquadramento deste instante. */
    now: now as Readonly<Shot>,
    step(seconds: number) {
      if (led) return;
      const to = goal();
      const rest =
        Math.abs(to.high - now.high) +
        Math.abs(to.near - now.near) +
        Math.abs(to.across - now.across);
      if (rest < 0.002) return;
      const k = 1 - Math.exp(-Math.min(seconds, 0.1) * 7);
      now.high += (to.high - now.high) * k;
      now.near += (to.near - now.near) * k;
      now.across += (to.across - now.across) * k;
      place();
    },
  };
}
