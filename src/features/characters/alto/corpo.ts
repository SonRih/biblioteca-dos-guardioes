import { Bone, Euler, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';

import type { Limb, Pose } from './posturas';

/** Um osso, como sai dos modelos: nome, pai, onde começa e, em quem foi modelado de punho fechado, como abre a mão. */
export interface BoneData {
  n: string;
  p: number;
  at: readonly [number, number, number];
  abre?: readonly [number, number, number, number];
}

/** Um instante de movimento gravado: o giro de cada osso no mundo (a clavícula, em relação ao peito). */
export interface Frame {
  turns: Map<string, Quaternion>;
  hip: readonly [number, number, number];
}

interface Joint {
  name: string;
  parent: Joint | null;
  /** Onde nasce, na pose em que as peças foram modeladas. */
  at: Vector3;
  spot: Vector3;
  turn: Quaternion;
  local: Quaternion;
  bone: Bone;
}

/** Onde quem monta se senta (ADR-123), na medida de quem monta: o assento, para onde o bicho aponta e meia largura das costas dele. */
export interface Seat {
  at: Vector3;
  turn: Quaternion;
  wide: number;
}

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const UP = v(0, 1, 0);
/** A sola fica um pouco acima do zero. */
const SOLE = 0.02;
/** Do meio do quadril até onde ele encosta na sela, e quanto quem monta acompanha a inclinação do bicho. */
const CUSHION = 0.13;
const SWAY = 0.45;

export interface Rig {
  skeleton: Skeleton;
  /**
   * Monta o corpo inteiro a partir de onde vão mãos, pés, quadril e cabeça. Com `seat`, em cima de um bicho. `turns`: quanto giram, em
   * relação ao osso de antes, os que não são do corpo (as asas).
   */
  pose: (
    pose: Pose,
    yaw: number,
    seat?: Seat | null,
    turns?: ReadonlyMap<string, Quaternion>,
  ) => void;
  /** Move o corpo por um instante de movimento gravado. `grips`: lados em que a mão fica fechada na arma. */
  play: (clip: Frame, yaw: number, grips?: string) => void;
}

/**
 * O esqueleto (ADR-118): recebe onde vão mãos, pés, quadril e cabeça, e resolve o resto. A mesma animação
 * serve a qualquer corpo e a qualquer roupa.
 */
export function createRig(data: readonly BoneData[]): Rig {
  const joints: Joint[] = [];
  for (const { n, p, at } of data) {
    const bone = new Bone();
    bone.matrixAutoUpdate = false;
    joints.push({
      name: n,
      parent: joints[p] ?? null,
      at: v(...at),
      spot: v(),
      turn: new Quaternion(),
      local: new Quaternion(),
      bone,
    });
  }
  const named = new Map(joints.map((joint) => [joint.name, joint]));
  const get = (name: string): Joint => {
    const joint = named.get(name);
    if (!joint) throw new Error(`osso ${name} não existe`);
    return joint;
  };
  const skeleton = new Skeleton(
    joints.map(({ bone }) => bone),
    joints.map(() => new Matrix4()),
  );
  /** O que a figura veste com osso próprio: armas, asas, pingentes, o que voa em volta. */
  const worn = joints.filter(({ name }) => name.startsWith('arma.') || name.includes('#'));
  const euler = new Euler();
  const matrix = new Matrix4();
  const spin = (x: number, y: number, z: number) =>
    new Quaternion().setFromEuler(euler.set(x, y, z, 'YXZ'));

  const place = (joint: Joint) => {
    const { parent } = joint;
    if (!parent) return;
    joint.spot.copy(joint.at).sub(parent.at).applyQuaternion(parent.turn).add(parent.spot);
  };
  const follow = (joint: Joint, x = 0, y = 0, z = 0) => {
    place(joint);
    if (joint.parent) joint.turn.copy(joint.parent.turn).multiply(spin(x, y, z));
  };

  /** Uma base com o osso num eixo e a dobra no outro: some a dúvida de torção. */
  const frame = (way: Vector3, normal: Vector3) => {
    const y = way.clone().normalize();
    const z = new Vector3().crossVectors(y, normal).normalize();
    const x = new Vector3().crossVectors(y, z);
    return new Quaternion().setFromRotationMatrix(matrix.makeBasis(x, y, z));
  };
  const aim = (from: Vector3, fromNormal: Vector3, to: Vector3, toNormal: Vector3) =>
    frame(to, toNormal).multiply(frame(from, fromNormal).invert());

  /** Dois ossos até o alvo, com o joelho ou o cotovelo para o lado pedido. */
  function reach(names: readonly string[], target: Vector3, hint: Vector3, restHint?: Vector3) {
    const [first, firstTwist, second, secondTwist, end] = names.map(get) as [
      Joint,
      Joint,
      Joint,
      Joint,
      Joint,
    ];
    place(first);
    const upper = second.at.clone().sub(first.at);
    const lower = end.at.clone().sub(second.at);
    const [a, b] = [upper.length(), lower.length()];
    const way = target.clone().sub(first.spot);
    const far = Math.min(Math.max(way.length(), Math.abs(a - b) * 1.05), (a + b) * 0.998);
    way.normalize();
    const along = (a * a - b * b + far * far) / (2 * far);
    const out = Math.sqrt(Math.max(a * a - along * along, 0));
    const side = hint.clone().addScaledVector(way, -hint.dot(way)).normalize();
    const middle = first.spot.clone().addScaledVector(way, along).addScaledVector(side, out);
    const tip = first.spot.clone().addScaledVector(way, far);
    const normal = new Vector3().crossVectors(way, side);
    const straight = end.at.clone().sub(first.at).normalize();
    const bent = upper.clone().addScaledVector(straight, -upper.dot(straight));
    const restNormal = new Vector3().crossVectors(straight, restHint ?? bent);
    first.turn.copy(aim(upper, restNormal, middle.clone().sub(first.spot), normal));
    place(firstTwist);
    firstTwist.turn.copy(first.turn);
    second.spot.copy(middle);
    second.turn.copy(aim(lower, restNormal, tip.clone().sub(middle), normal));
    place(secondTwist);
    secondTwist.turn.copy(second.turn);
    end.spot.copy(tip);
  }

  const LEG = ['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'];
  const root = get('root');
  const chest = get('spine01');
  const spine = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].map(get);
  const neck = ['neck01', 'neck02', 'neck03'].map(get);
  const thigh = get('upperleg01.L').at.distanceTo(get('lowerleg01.L').at);
  const shin = get('lowerleg01.L').at.distanceTo(get('foot.L').at);
  const armLength =
    get('upperarm01.L').at.distanceTo(get('lowerarm01.L').at) +
    get('lowerarm01.L').at.distanceTo(get('wrist.L').at);

  function arm(tag: 'L' | 'R', side: number, limb: Limb) {
    const { to, elbow, wrist } = limb;
    follow(get(`clavicle.${tag}`), 0, 0, side * Math.max(0, to[1] + 0.25) * 0.28);
    follow(get(`shoulder01.${tag}`));
    const shoulder = get(`upperarm01.${tag}`);
    place(shoulder);
    const target = v(side * to[0], to[1], to[2])
      .multiplyScalar(armLength)
      .applyQuaternion(chest.turn)
      .add(shoulder.spot);
    reach(
      ['upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'].map((n) => `${n}.${tag}`),
      target,
      v(side * elbow[0], elbow[1], elbow[2]).applyQuaternion(chest.turn),
    );
    const hand = get(`wrist.${tag}`);
    hand.turn
      .copy(get(`lowerarm01.${tag}`).turn)
      .multiply(spin(wrist[0], side * wrist[1], side * wrist[2]));
    for (const joint of joints) {
      if (!joint.name.startsWith('finger') || !joint.name.endsWith(tag)) continue;
      place(joint);
      joint.turn.copy(hand.turn);
    }
  }

  function solve(
    pose: Pose,
    yaw: number,
    seat: Seat | null,
    turns?: ReadonlyMap<string, Quaternion>,
  ) {
    const facing = new Quaternion().setFromAxisAngle(UP, yaw + pose.hips.yaw);
    if (seat) {
      const way = v(0, 0, 1).applyQuaternion(seat.turn);
      facing.setFromAxisAngle(UP, Math.atan2(way.x, way.z)).slerp(seat.turn, SWAY);
    }
    root.turn.copy(facing).multiply(spin(pose.hips.pitch, 0, pose.hips.roll));
    const ankle = get('foot.L').at.y;
    const high = pose.seated
      ? ankle + shin + SOLE - (get('upperleg01.L').at.y - root.at.y)
      : root.at.y;
    root.spot.set(pose.hips.x, (seat ? CUSHION : high) + pose.hips.y, pose.hips.z);
    root.spot.applyQuaternion(facing);
    if (seat) root.spot.add(seat.at);
    for (const joint of spine) follow(joint, ...(pose.spine.map((a) => a / 5) as Three));
    for (const joint of neck) follow(joint, ...(pose.head.map((a) => a * 0.17) as Three));
    follow(get('head'), ...(pose.head.map((a) => a * 0.5) as Three));
    arm('L', 1, pose.left);
    arm('R', -1, pose.right);
    for (const [tag, side, foot] of [
      ['L', 1, pose.leftFoot],
      ['R', -1, pose.rightFoot],
    ] as const) {
      follow(get(`pelvis.${tag}`));
      const end = get(`foot.${tag}`);
      const hip = get(`upperleg01.${tag}`);
      if (seat) {
        // Montado: a coxa abraça o bicho, o joelho aponta para a frente e o pé vai no estribo.
        const down = (thigh + shin) * 0.7;
        reach(
          LEG.map((n) => `${n}.${tag}`),
          v(side * (seat.wide + 0.13 + foot.x), foot.y - down, 0.1 + foot.z)
            .applyQuaternion(seat.turn)
            .add(seat.at),
          v(side * 0.8, 0.25, 1).applyQuaternion(seat.turn),
          v(side * 0.12, 0, 1),
        );
        end.turn.copy(seat.turn).multiply(spin(foot.pitch - 0.16, side * (foot.yaw + 0.3), 0));
        continue;
      }
      const ground = pose.seated
        ? v(side * (Math.abs(hip.at.x) + 0.12) + side * foot.x, ankle, thigh * 0.96 + foot.z)
        : v(end.at.x + side * foot.x, ankle + foot.y, end.at.z + foot.z);
      const knee = pose.seated ? v(side * 0.1, 1, 0.6) : v(side * (0.16 + foot.x), 0, 1);
      reach(
        LEG.map((n) => `${n}.${tag}`),
        ground.applyQuaternion(facing),
        knee.applyQuaternion(facing),
        v(side * 0.12, 0, 1),
      );
      end.turn.copy(facing).multiply(spin(foot.pitch, side * foot.yaw, 0));
    }
    for (const joint of worn) {
      follow(joint);
      const own = turns?.get(joint.name);
      if (own) joint.turn.multiply(own);
    }
  }

  const FOLLOWS: Record<string, string> = {
    'upperarm02.L': 'upperarm01.L',
    'upperarm02.R': 'upperarm01.R',
    'upperleg02.L': 'upperleg01.L',
    'upperleg02.R': 'upperleg01.R',
    'lowerleg02.L': 'lowerleg01.L',
    'lowerleg02.R': 'lowerleg01.R',
    'pelvis.L': 'root',
    'pelvis.R': 'root',
    'shoulder01.L': 'clavicle.L',
    'shoulder01.R': 'clavicle.R',
  };
  /** Cada osso recebe o giro gravado; os que não têm par seguem o vizinho. */
  function record(clip: Frame, facing: Quaternion, grips: string) {
    root.spot.set(clip.hip[0], root.at.y + clip.hip[1], clip.hip[2]).applyQuaternion(facing);
    for (const joint of joints) {
      const { name, parent } = joint;
      // Cordas, mechas e panos têm física própria.
      if (/^(mecha|pano|fita)/.test(name)) continue;
      const side = name.slice(-1);
      place(joint);
      const lead = FOLLOWS[name];
      const goal = clip.turns.get(name);
      if (lead) joint.turn.copy(get(lead).turn);
      else if (name.startsWith('lowerarm02')) {
        // O antebraço acompanha metade da torção do pulso.
        const fore = get(`lowerarm01.${side}`);
        const hand = get(`wrist.${side}`);
        const axis = hand.at.clone().sub(fore.at).normalize();
        const twist = fore.turn.clone().invert().multiply(facing);
        const wrist = clip.turns.get(hand.name);
        if (wrist) twist.multiply(wrist);
        const along = axis.dot(v(twist.x, twist.y, twist.z));
        twist.set(axis.x * along, axis.y * along, axis.z * along, twist.w).normalize();
        if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
        joint.turn.copy(fore.turn).multiply(new Quaternion().slerp(twist, 0.5));
      } else if ((name.startsWith('finger') && grips.includes(side)) || !goal) {
        const hold = name.startsWith('finger') ? get(`wrist.${side}`) : parent;
        if (hold) joint.turn.copy(hold.turn);
      } else joint.turn.copy(name.startsWith('clavicle') ? chest.turn : facing).multiply(goal);
    }
    // Ninguém afunda no chão.
    const feet = [get('foot.L'), get('foot.R')];
    const under = Math.max(0, ...feet.map(({ at, spot }) => at.y * 0.94 - spot.y));
    if (under > 0) for (const joint of joints) joint.spot.y += under;
  }

  const ONE = v(1, 1, 1);
  const write = () => {
    for (const { bone, spot, turn, at } of joints) {
      bone.matrixWorld
        .compose(spot, turn, ONE)
        .multiply(matrix.makeTranslation(-at.x, -at.y, -at.z));
    }
  };

  return {
    skeleton,
    pose(pose, yaw, seat = null, turns) {
      solve(pose, yaw, seat, turns);
      write();
    },
    play(clip, yaw, grips = '') {
      record(clip, new Quaternion().setFromAxisAngle(UP, yaw), grips);
      write();
    },
  };
}

type Three = [number, number, number];
