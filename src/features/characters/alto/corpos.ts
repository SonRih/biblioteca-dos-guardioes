import { Matrix3, Vector3 } from 'three';

import type { BoneData } from '../motor/corpo';
import { given } from './dado';

/**
 * Os corpos (ADR-122): toda peça é feita uma vez, no corpo masculino, e aqui passa para o corpo de quem veste. Cada ponto
 * anda com os ossos dele até a proporção nova; busto, cintura e quadril são empurrões macios no espaço.
 */

type Three = readonly [number, number, number];
interface Limb {
  /** Ao longo do osso. */
  long: number;
  /** Em volta dele. */
  wide: number;
}
interface Bump {
  at: Three;
  size: Three;
  /** Quanto empurra, em medida, ou quanto escala a partir do eixo do corpo. */
  push?: Three;
  scale?: Three;
  mirror?: boolean;
}
export interface Shape {
  height: number;
  shoulders: number;
  trunk: Three;
  hips: Three;
  neck: Three;
  head: number;
  arm: Limb;
  hand: number;
  leg: Limb;
  bumps: readonly Bump[];
}

const SHAPES = {
  m: {
    height: 1,
    shoulders: 1,
    trunk: [1, 1, 1],
    hips: [1, 1, 1],
    neck: [1, 1, 1],
    head: 1,
    arm: { long: 1, wide: 1 },
    hand: 1,
    leg: { long: 1, wide: 1 },
    bumps: [],
  },
  f: {
    height: 0.955,
    shoulders: 0.87,
    trunk: [0.9, 1, 0.92],
    hips: [1.02, 1, 1],
    neck: [0.83, 1.02, 0.83],
    head: 1.015,
    arm: { long: 0.95, wide: 0.86 },
    hand: 0.9,
    leg: { long: 0.98, wide: 0.96 },
    bumps: [
      { at: [0.075, 2.25, 0.13], size: [0.085, 0.085, 0.13], push: [0.006, 0, 0.05], mirror: true },
      { at: [0, 2.03, 0], size: [9, 0.13, 9], scale: [-0.1, 0, -0.06] },
      { at: [0, 1.72, 0], size: [9, 0.13, 9], scale: [0.05, 0, 0.03] },
      { at: [0.09, 1.7, -0.15], size: [0.11, 0.11, 0.12], push: [0, 0, -0.022], mirror: true },
    ],
  },
} as const satisfies Record<string, Shape>;
export type BodyName = keyof typeof SHAPES;
export const shapeOf = (body: BodyName): Shape => SHAPES[body];

const TRUNK = /^(root|pelvis|spine|clavicle|shoulder)/;

/** Prepara a passagem do corpo de origem para `shape`: onde cada osso vai parar e como cada ponto anda. */
export function createWarp(bones: readonly BoneData[], shape: Shape) {
  const from = bones.map(({ at }) => new Vector3(...at));
  const index = new Map(bones.map(({ n }, i) => [n, i]));
  const kid = (name: string) => {
    const [stem = '', side = ''] = name.split('.');
    const next: Record<string, string> = {
      upperarm01: 'lowerarm01',
      upperarm02: 'lowerarm01',
      lowerarm01: 'wrist',
      lowerarm02: 'wrist',
      upperleg01: 'lowerleg01',
      upperleg02: 'lowerleg01',
      lowerleg01: 'foot',
      lowerleg02: 'foot',
    };
    return next[stem] && index.get(`${next[stem]}.${side}`);
  };
  const along = ({ long, wide }: Limb, bone: number) => {
    const { n } = given(bones[bone]);
    const end = kid(n);
    if (end === undefined || end === '') return new Matrix3().identity().multiplyScalar(wide);
    const start = given(from[given(index.get(n.replace('02.', '01.')))]);
    const { x, y, z } = given(from[end as number])
      .clone()
      .sub(start)
      .normalize();
    const k = long - wide;
    return new Matrix3().set(
      wide + k * x * x,
      k * x * y,
      k * x * z,
      k * y * x,
      wide + k * y * y,
      k * y * z,
      k * z * x,
      k * z * y,
      wide + k * z * z,
    );
  };
  const straight = ([x, y, z]: Three) => new Matrix3().set(x, 0, 0, 0, y, 0, 0, 0, z);
  const turns = bones.map(({ n }, i) => {
    if (/^(upperarm|lowerarm)/.test(n)) return along(shape.arm, i);
    if (/^(upperleg|lowerleg)/.test(n)) return along(shape.leg, i);
    if (n.startsWith('foot')) return straight([shape.leg.wide, 1, shape.leg.wide]);
    if (/^(wrist|finger)/.test(n)) return straight([shape.hand, shape.hand, shape.hand]);
    if (n.startsWith('neck')) return straight(shape.neck);
    if (n === 'head') return straight([shape.head, shape.head, shape.head]);
    if (/^(root|pelvis)/.test(n)) return straight(shape.hips);
    return straight(shape.trunk);
  });
  const to: Vector3[] = [];
  bones.forEach(({ n, p }, i) => {
    const up = to[p];
    const spot = given(from[i]);
    if (!up) {
      to.push(spot.clone());
      return;
    }
    const step = spot.clone().sub(given(from[p]));
    if (/^(clavicle|shoulder01|upperarm01)/.test(n)) step.x *= shape.shoulders;
    else step.applyMatrix3(given(turns[p]));
    to.push(up.clone().add(step));
  });
  // O pé volta ao chão, e a altura encolhe tudo por igual.
  const foot = given(index.get('foot.L'));
  const lift = given(from[foot]).y - given(to[foot]).y;
  for (const spot of to) spot.y += lift;
  const inverses = turns.map((turn) => turn.clone().invert().transpose());
  const trunk = bones.map(({ n }) => (TRUNK.test(n) ? 1 : 0));

  const bump = (p: Vector3, share: number) => {
    if (share <= 0) return;
    const { x, y, z } = p;
    for (const { at, size, push, scale, mirror } of shape.bumps) {
      const side = mirror && x < 0 ? -1 : 1;
      const d =
        ((x - at[0] * side) / size[0]) ** 2 +
        ((y - at[1]) / size[1]) ** 2 +
        ((z - at[2]) / size[2]) ** 2;
      const k = Math.exp(-d) * share;
      if (k < 1e-3) continue;
      if (push) {
        p.x += push[0] * side * k;
        p.y += push[1] * k;
        p.z += push[2] * k;
      }
      if (scale) {
        p.x += x * scale[0] * k;
        p.z += z * scale[2] * k;
      }
    }
  };
  const [a, sum] = [new Vector3(), new Vector3()];
  return {
    plain: shape === (SHAPES.m as Shape),
    height: shape.height,
    /** Onde fica cada osso do corpo novo. */
    bones: bones.map((bone, i) => ({
      ...bone,
      at: given(to[i]).clone().multiplyScalar(shape.height).toArray() as [number, number, number],
    })),
    /** Um ponto que anda com um osso só (o começo de uma mecha, um nó de pano). */
    spot(at: Three, bone: number) {
      const p = new Vector3(...at);
      bump(p, given(trunk[bone]));
      return p
        .sub(given(from[bone]))
        .applyMatrix3(given(turns[bone]))
        .add(given(to[bone]))
        .multiplyScalar(shape.height);
    },
    /** Quanto a grossura do membro muda, para os volumes da física. */
    girth: (bone: number) => {
      const e = given(turns[bone]).elements;
      return ((given(e[0]) + given(e[4]) + given(e[8])) / 3) * shape.height;
    },
    /** Leva posições e normais, no lugar. `joints` já com o índice do osso do corpo. */
    move(
      spots: Float32Array,
      ways: Float32Array | null,
      joints: ArrayLike<number>,
      weights: ArrayLike<number>,
      scale: number,
    ) {
      const p = new Vector3();
      for (let i = 0; i < spots.length / 3; i += 1) {
        p.fromArray(spots, i * 3);
        let share = 0;
        for (let k = 0; k < 4; k += 1)
          share += given(weights[i * 4 + k]) * scale * given(trunk[given(joints[i * 4 + k])]);
        bump(p, share);
        sum.set(0, 0, 0);
        for (let k = 0; k < 4; k += 1) {
          const w = given(weights[i * 4 + k]) * scale;
          if (!w) continue;
          const bone = given(joints[i * 4 + k]);
          sum.addScaledVector(
            a.copy(p).sub(given(from[bone])).applyMatrix3(given(turns[bone])).add(given(to[bone])),
            w,
          );
        }
        sum.multiplyScalar(shape.height).toArray(spots, i * 3);
        if (!ways) continue;
        p.fromArray(ways, i * 3);
        sum.set(0, 0, 0);
        for (let k = 0; k < 4; k += 1) {
          const w = given(weights[i * 4 + k]) * scale;
          if (w)
            sum.addScaledVector(
              a.copy(p).applyMatrix3(given(inverses[given(joints[i * 4 + k])])),
              w,
            );
        }
        sum.normalize().toArray(ways, i * 3);
      }
    },
  };
}
export type Warp = ReturnType<typeof createWarp>;
