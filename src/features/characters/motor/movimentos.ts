type Three = readonly [number, number, number];

/** Um braço: onde vai a mão (em braços, a partir do ombro), para onde aponta o cotovelo, e o pulso. */
export interface Limb {
  to: Three;
  elbow: Three;
  wrist: Three;
  /** 0 = punho fechado, 1 = mão aberta. */
  open: number;
}
export interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
}
/** O corpo num instante, em poucos números (ADR-118). */
export interface Pose {
  seated: boolean;
  hips: { x: number; y: number; z: number; pitch: number; yaw: number; roll: number };
  spine: Three;
  head: Three;
  left: Limb;
  right: Limb;
  leftFoot: Foot;
  rightFoot: Foot;
  /** O que o rosto faz; nulo = o que a pessoa escolheu. */
  eyes: 'fechados' | 'piscada' | null;
  mouth: string | null;
}

const { sin, cos, PI, max, min, floor } = Math;
const ease = (from: number, to: number, at: number) => {
  const k = min(max((at - from) / (to - from), 0), 1);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: Three, b: Three, k: number): Three => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
];
const limb = (to: Three, elbow: Three, wrist: Three = [0, 0, 0], open = 0): Limb => ({
  to,
  elbow,
  wrist,
  open,
});
const blendLimb = (a: Limb, b: Limb, k: number): Limb => ({
  to: mix3(a.to, b.to, k),
  elbow: mix3(a.elbow, b.elbow, k),
  wrist: mix3(a.wrist, b.wrist, k),
  open: mix(a.open, b.open, k),
});
const foot = (x = 0, z = 0, yaw = 0): Foot => ({ x, y: 0, z, pitch: 0, yaw });

/** Mão vazia: braço solto, punho meio fechado, pronto para agir. */
const LOOSE = limb([0.24, -0.92, 0.14], [0.9, 0.1, -0.7], [0, 0, 0], 0);
/** Segurando: antebraço à frente, item em pé. */
const HOLD = limb([0.16, -0.68, 0.52], [0.8, -0.5, -0.7]);

/** Em pé, peso numa perna, ombro à frente e queixo baixo: presença, e não boneco de vitrine. */
export function standing(rightBusy: boolean, leftBusy: boolean): Pose {
  return {
    seated: false,
    hips: { x: 0.03, y: -0.022, z: 0, pitch: 0, yaw: 0.14, roll: 0.035 },
    spine: [0.03, -0.1, -0.06],
    head: [0.09, -0.08, 0.03],
    left: leftBusy ? HOLD : LOOSE,
    right: rightBusy ? HOLD : LOOSE,
    leftFoot: foot(0.075, 0.05, 0.26),
    rightFoot: foot(0.06, -0.07, 0.2),
    eyes: null,
    mouth: null,
  };
}

/** A mesma postura, com o braço erguido: na foto, o que não é braço vem da pose em pé. */
export const VICTORY: Pose = {
  ...standing(true, true),
  left: limb([0.3, 0.88, 0.14], [1, 0.1, 0.2]),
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
    eyes: null,
    mouth: null,
  };
}

interface Move {
  label: string;
  /** Segundos; 0 = continua até trocar. */
  length: number;
  act: (pose: Pose, time: number) => void;
}

const breathe = (pose: Pose, time: number) => {
  const air = sin(time * 1.7);
  pose.hips.y += air * 0.006;
  pose.spine = [pose.spine[0] + air * 0.018, pose.spine[1], pose.spine[2]];
};
const towards = (pose: Pose, side: 'left' | 'right', target: Limb, k: number) => {
  pose[side] = blendLimb(pose[side], target, k);
};
const HIP = limb([0.42, -0.52, 0.06], [1, 0, -0.5]);

export const MOVES = {
  parado: {
    label: 'Parado',
    length: 0,
    act(pose, time) {
      breathe(pose, time);
      const weight = sin(time * 0.55);
      pose.hips.x += weight * 0.025;
      pose.hips.roll += weight * 0.02;
      pose.spine = [
        pose.spine[0],
        pose.spine[1] + sin(time * 0.4) * 0.04,
        pose.spine[2] - weight * 0.04,
      ];
      pose.head = [
        pose.head[0] + sin(time * 0.83) * 0.04,
        pose.head[1] + sin(time * 0.47) * 0.16,
        pose.head[2] + weight * 0.04,
      ];
    },
  },
  saudacao: {
    label: 'Saudação',
    length: 3.4,
    act(pose, time) {
      breathe(pose, time);
      const k = ease(0, 0.5, time) * (1 - ease(2.8, 3.4, time));
      const wave = sin(time * 9);
      towards(
        pose,
        'left',
        limb([0.42 + wave * 0.13, 0.62, 0.3], [1, -0.35, 0.1], [0.1, 0.5, wave * 0.35], 1),
        k,
      );
      pose.head = [pose.head[0] * (1 - k), 0.1 * k, -0.14 * k];
      if (k > 0.5) {
        pose.mouth = 'aberta';
        if (time > 1.4 && time < 2.2) pose.eyes = 'piscada';
      }
    },
  },
  vitoria: {
    label: 'Vitória',
    length: 3.2,
    act(pose, time) {
      const k = ease(0.25, 0.55, time) * (1 - ease(2.7, 3.2, time));
      const jump = time > 0.35 && time < 0.9 ? max(0, sin(((time - 0.35) * PI) / 0.55)) : 0;
      const crouch =
        ease(0, 0.2, time) * (1 - ease(0.28, 0.42, time)) +
        ease(0.85, 0.95, time) * (1 - ease(0.98, 1.25, time)) * 0.8;
      pose.hips.y += jump * 0.34 - crouch * 0.16;
      for (const side of [pose.leftFoot, pose.rightFoot]) {
        side.y = jump * 0.3;
        side.pitch = jump * 0.6;
      }
      towards(
        pose,
        'right',
        limb([0.3, 0.9 + sin(time * 11) * 0.03, 0.2], [1, 0, 0.1], [1.25, 0, 0]),
        k,
      );
      towards(pose, 'left', HIP, k);
      pose.head = mix3(pose.head, [-0.18, -0.18, 0], k);
      pose.spine = mix3(pose.spine, [-0.08, 0, 0.09], k);
      if (k > 0.4) pose.mouth = 'aberta';
    },
  },
  combate: {
    label: 'Combate',
    length: 0,
    act(pose, time) {
      const air = sin(time * 2.6);
      const turn = time % 3.2;
      const hit = ease(1.6, 1.78, turn) * (1 - ease(1.95, 2.5, turn));
      pose.hips = { x: 0, y: -0.17 + air * 0.012, z: 0, pitch: 0.06, yaw: 0.45, roll: 0 };
      pose.spine = [0.14 + air * 0.02, 0.12 + hit * 0.5, 0];
      pose.head = [-0.02, -0.52, 0];
      pose.leftFoot = foot(0.12, -0.24, 0.4);
      pose.rightFoot = foot(0.12, 0.3, 0);
      pose.right = limb(
        [0.24 - hit * 0.5, -0.3 + air * 0.02 + hit * 0.12, 0.62 + hit * 0.28],
        [1, -0.5, -0.3],
        [hit * 0.9, 0, 0],
      );
      pose.left = limb([0.04, -0.2 + air * 0.02, 0.58], [1, -0.7, 0]);
      pose.mouth = 'seria';
    },
  },
  danca: {
    label: 'Dança',
    length: 0,
    act(pose, time) {
      const beat = time * 2 * PI * 0.95;
      const bounce = Math.abs(sin(beat));
      const half = sin(beat / 2);
      pose.hips = {
        x: sin(beat) * 0.1,
        y: -0.07 + bounce * 0.05,
        z: 0,
        pitch: 0,
        yaw: half * 0.28,
        roll: sin(beat) * 0.1,
      };
      pose.spine = [0, cos(beat) * 0.12, -sin(beat) * 0.2];
      pose.head = [bounce * 0.08, -half * 0.2, sin(beat) * 0.16];
      pose.leftFoot.y = max(0, sin(beat)) * 0.09;
      pose.rightFoot.y = max(0, -sin(beat)) * 0.09;
      pose.left = limb(
        [0.35 + cos(beat) * 0.1, 0.02 + sin(beat) * 0.4, 0.5],
        [1, -0.6, -0.1],
        [0, 0, 0],
        0.35,
      );
      pose.right = limb(
        [0.35 - cos(beat) * 0.1, 0.02 - sin(beat) * 0.4, 0.5],
        [1, -0.6, -0.1],
        [0.55, 0, 0],
      );
      pose.mouth = 'aberta';
    },
  },
  apresentacao: {
    label: 'Apresentação',
    length: 4.2,
    act(pose, time) {
      breathe(pose, time);
      const k = ease(1.1, 1.7, time) * (1 - ease(3.6, 4.2, time));
      pose.hips.yaw -= (1 - ease(0, 1.3, time)) * PI * 2;
      pose.hips.y -= sin(min(time / 1.3, 1) * PI) * 0.05;
      towards(pose, 'left', HIP, k);
      towards(pose, 'right', limb([0.32, -0.14, 0.7], [1, -0.6, 0]), k);
      pose.head = mix3(pose.head, [0.02, 0.06, 0], k);
      pose.spine = mix3(pose.spine, [0, 0.16, 0], k);
    },
  },
} satisfies Record<string, Move>;
export type MoveName = keyof typeof MOVES;

const blendFoot = (a: Foot, b: Foot, k: number): Foot => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  z: mix(a.z, b.z, k),
  pitch: mix(a.pitch, b.pitch, k),
  yaw: mix(a.yaw, b.yaw, k),
});
const blend = (a: Pose, b: Pose, k: number): Pose => ({
  ...b,
  hips: {
    x: mix(a.hips.x, b.hips.x, k),
    y: mix(a.hips.y, b.hips.y, k),
    z: mix(a.hips.z, b.hips.z, k),
    pitch: mix(a.hips.pitch, b.hips.pitch, k),
    // Quem entra girando não desfaz a volta.
    yaw: Math.abs(b.hips.yaw - a.hips.yaw) > 2 ? b.hips.yaw : mix(a.hips.yaw, b.hips.yaw, k),
    roll: mix(a.hips.roll, b.hips.roll, k),
  },
  spine: mix3(a.spine, b.spine, k),
  head: mix3(a.head, b.head, k),
  left: blendLimb(a.left, b.left, k),
  right: blendLimb(a.right, b.right, k),
  leftFoot: blendFoot(a.leftFoot, b.leftFoot, k),
  rightFoot: blendFoot(a.rightFoot, b.rightFoot, k),
});

/** Toca um movimento e passa de um para outro sem pulo. */
export function createActor() {
  let move: MoveName = 'parado';
  let since = 0;
  let from: Pose | null = null;
  let last: Pose | null = null;
  const play = (name: MoveName, now: number) => {
    from = last;
    move = name;
    since = now;
  };
  return {
    play,
    pose(now: number, right: boolean, left: boolean): Pose {
      const { length } = MOVES[move];
      if (length > 0 && now - since > length) play('parado', now);
      const pose = standing(right, left);
      MOVES[move].act(pose, move === 'parado' ? now : now - since);
      const k = ease(0, 0.35, now - since);
      const shown = from && k < 1 ? blend(from, pose, k) : pose;
      const cycle = now % 3.9;
      if (cycle < 0.12 || (cycle > 0.3 && cycle < 0.4 && floor(now / 3.9) % 3 === 0)) {
        shown.eyes = 'fechados';
      }
      if (k >= 1 || !from) last = shown;
      return shown;
    },
  };
}
