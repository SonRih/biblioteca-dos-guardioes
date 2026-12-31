import { type PerspectiveCamera, Vector3 } from 'three';

/** Para onde a câmera do palco olha, conforme a parte que a pessoa está mexendo (ADR-122). */
export type View = 'corpo' | 'rosto' | 'cabeca' | 'tronco' | 'pernas' | 'pes' | 'maos';
/** A altura do meio da imagem e quantas vezes ela se aproxima. */
const VIEWS: Record<View, { high: number; near: number }> = {
  corpo: { high: 1.66, near: 1 },
  rosto: { high: 2.66, near: 3.7 },
  cabeca: { high: 2.74, near: 2.5 },
  tronco: { high: 2.16, near: 1.75 },
  pernas: { high: 0.98, near: 1.75 },
  pes: { high: 0.42, near: 2.9 },
  maos: { high: 1.62, near: 1.5 },
};
const FAR = 13.2;
const LENS = 17.4;

/** Olha para quem está em pé, da mesma distância na foto e no 3D: um entra no lugar do outro sem pulo. */
export function frameStanding(camera: PerspectiveCamera, aspect: number) {
  camera.fov = LENS;
  camera.aspect = aspect;
  camera.zoom = 1;
  camera.position.set(0, 2.35, FAR);
  camera.lookAt(new Vector3(0, 1.66, 0));
  camera.updateProjectionMatrix();
}

/** Leva a câmera de um enquadramento a outro, sem corte. */
export function createFraming(camera: PerspectiveCamera) {
  let goal = VIEWS.corpo;
  let [high, near] = [goal.high, goal.near];
  const middle = new Vector3();
  const place = () => {
    // De longe, um pouco de cima; de perto, na altura do que se vê.
    const above = 0.69 / near;
    camera.zoom = near;
    camera.position.set(0, high + above, FAR);
    camera.lookAt(middle.set(0, high, 0));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
  return {
    resize(aspect: number) {
      camera.fov = LENS;
      camera.aspect = aspect;
      place();
    },
    /** `still`: chega de uma vez, para quem não quer movimento. */
    look(view: View, still: boolean) {
      goal = VIEWS[view];
      if (!still) return;
      [high, near] = [goal.high, goal.near];
      place();
    },
    step(seconds: number) {
      const rest = Math.abs(goal.high - high) + Math.abs(goal.near - near);
      if (rest < 0.002) return;
      const k = 1 - Math.exp(-Math.min(seconds, 0.1) * 7);
      high += (goal.high - high) * k;
      near += (goal.near - near) * k;
      place();
    },
  };
}
