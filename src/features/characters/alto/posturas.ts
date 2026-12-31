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
