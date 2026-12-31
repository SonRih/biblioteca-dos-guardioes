type Three = readonly [number, number, number];

/** Um braço: onde vai a mão (em braços, a partir do ombro), para onde aponta o cotovelo, e o pulso. */
export interface Limb {
  to: Three;
  elbow: Three;
  wrist: Three;
}
export interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
}
/** O corpo parado, em poucos números (ADR-118): serve às fotos que não vêm de um clipe. */
export interface Pose {
  seated: boolean;
  hips: { x: number; y: number; z: number; pitch: number; yaw: number; roll: number };
  spine: Three;
  head: Three;
  left: Limb;
  right: Limb;
  leftFoot: Foot;
  rightFoot: Foot;
}

const limb = (to: Three, elbow: Three, wrist: Three = [0, 0, 0]): Limb => ({ to, elbow, wrist });
const foot = (x = 0, z = 0, yaw = 0): Foot => ({ x, y: 0, z, pitch: 0, yaw });

/** Em pé, peso numa perna, ombro à frente e o braço erguido. */
export const VICTORY: Pose = {
  seated: false,
  hips: { x: 0.03, y: -0.022, z: 0, pitch: 0, yaw: 0.14, roll: 0.035 },
  spine: [0.03, -0.1, -0.06],
  head: [0.09, -0.08, 0.03],
  left: limb([0.3, 0.88, 0.14], [1, 0.1, 0.2]),
  right: limb([0.16, -0.68, 0.52], [0.8, -0.5, -0.7]),
  leftFoot: foot(0.075, 0.05, 0.26),
  rightFoot: foot(0.06, -0.07, 0.2),
};

/** No sofá: a mão de dentro dá o soquinho no parceiro; a de fora segura o controle. */
export function sitting(inner: 'left' | 'right'): Pose {
  const bump = limb([0.55, -0.06, 0.62], [0.6, -0.9, -0.2]);
  const pad = limb([-0.1, -0.62, 0.62], [1, -0.3, -0.4]);
  return {
    seated: true,
    hips: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
    spine: [0.05, 0, 0],
    head: [0.02, inner === 'left' ? 0.16 : -0.16, 0],
    left: inner === 'left' ? bump : pad,
    right: inner === 'right' ? bump : pad,
    leftFoot: foot(),
    rightFoot: foot(),
  };
}

/** O que quem vai montado faz: `run` de 0, parado, a 1, a galope; `cheer`, o braço erguido; `look`, para que lado olha. */
export interface Rider {
  time: number;
  run: number;
  beat: number;
  cheer: number;
  look: number;
}
const mixed = (a: Three, b: Three, k: number): Three => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/** Montado num bicho (ADR-123): as mãos nas rédeas, e o tronco que se inclina na corrida e absorve o passo. */
export function riding({ time, run, beat, cheer, look }: Rider): Pose {
  const breath = Math.sin(time * 1.5) * 0.012;
  const bob = Math.sin(beat * Math.PI * 2) * run;
  const reins: Three = [-0.05, -0.66 + bob * 0.03, 0.56 - run * 0.02];
  const raised: Three = [0.24, 0.86, 0.16];
  return {
    seated: false,
    hips: { x: 0, y: bob * 0.03, z: 0, pitch: 0.02 + run * 0.12, yaw: 0, roll: 0 },
    spine: [0.03 + breath + run * 0.16 + bob * 0.05, cheer * -0.12, 0],
    head: [-0.02 - run * 0.2 - bob * 0.05, look, look * 0.12],
    left: limb(reins, [1, -0.45, -0.55], [0.1, 0, 0]),
    right: limb(mixed(reins, raised, cheer), mixed([1, -0.45, -0.55], [1, 0.1, 0.1], cheer)),
    leftFoot: foot(),
    rightFoot: foot(),
  };
}
