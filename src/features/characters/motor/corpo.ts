import { Bone, Euler, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';

import type { Pose, Limb } from './movimentos';

/** Um osso, como sai de `scripts/arte/esqueleto.py`: nome, pai, onde começa e como abre a mão. */
export interface BoneData {
  n: string;
  p: number;
  at: readonly [number, number, number];
  abre?: readonly [number, number, number, number];
}

interface Joint {
  name: string;
  parent: Joint | null;
  /** Onde nasce, na pose em que as peças foram modeladas. */
  at: Vector3;
  open: Quaternion | null;
  spot: Vector3;
  turn: Quaternion;
  local: Quaternion;
  bone: Bone;
}

interface Link {
  joint: Joint;
  way: Vector3;
  pull: Vector3;
  before: Vector3 | null;
}

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const UP = v(0, 1, 0);
const DOWN = v(0, -1, 0);
/** A sola fica um pouco acima do zero. */
const SEAT = 0.02;

export interface Rig {
  skeleton: Skeleton;
  /** Monta o corpo inteiro a partir dos alvos de um movimento. */
  pose: (pose: Pose, yaw: number, seconds: number, wind: readonly [number, number]) => void;
  /** Para o tecido e o cabelo no lugar, sem balanço: para fotos. */
  settle: (pose: Pose, yaw: number) => void;
}

/**
 * O esqueleto (ADR-118): recebe onde vão mãos, pés, quadril e cabeça, e resolve o resto. A mesma animação
 * serve a qualquer corpo e a qualquer roupa.
 */
export function createRig(data: readonly BoneData[]): Rig {
  const joints: Joint[] = [];
  for (const { n, p, at, abre } of data) {
    const bone = new Bone();
    bone.matrixAutoUpdate = false;
    joints.push({
      name: n,
      parent: joints[p] ?? null,
      at: v(...at),
      open: abre ? new Quaternion(...abre) : null,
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
  const ropes = ['capa', 'cabelo'].map((tag) =>
    joints
      .filter(({ name }) => name.startsWith(tag))
      .map((joint): Link => ({ joint, way: DOWN.clone(), pull: v(), before: null })),
  );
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
    const { to, elbow, wrist, open } = limb;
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
      if (!joint.open || !joint.name.endsWith(tag)) continue;
      place(joint);
      joint.turn.copy(hand.turn).multiply(new Quaternion().slerp(joint.open, open));
    }
  }

  function solve(pose: Pose, yaw: number) {
    const facing = new Quaternion().setFromAxisAngle(UP, yaw + pose.hips.yaw);
    root.turn.copy(facing).multiply(spin(pose.hips.pitch, 0, pose.hips.roll));
    const ankle = get('foot.L').at.y;
    const high = pose.seated
      ? ankle + shin + SEAT - (get('upperleg01.L').at.y - root.at.y)
      : root.at.y;
    root.spot.set(pose.hips.x, high + pose.hips.y, pose.hips.z).applyQuaternion(facing);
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
      const ground = pose.seated
        ? v(side * (Math.abs(hip.at.x) + 0.12) + side * foot.x, ankle, thigh * 0.96 + foot.z)
        : v(end.at.x + side * foot.x, ankle + foot.y, end.at.z + foot.z);
      const knee = pose.seated ? v(side * 0.1, 1, 0.6) : v(side * (0.16 + foot.x), 0, 1);
      reach(
        ['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'].map((n) => `${n}.${tag}`),
        ground.applyQuaternion(facing),
        knee.applyQuaternion(facing),
        v(side * 0.12, 0, 1),
      );
      end.turn.copy(facing).multiply(spin(foot.pitch, side * foot.yaw, 0));
    }
    return facing;
  }

  /** Capa e cabelo comprido: uma corda com peso, que chega atrasada e não entra no corpo. */
  function sway(facing: Quaternion, seconds: number, wind: readonly [number, number]) {
    const step = Math.min(seconds, 0.033);
    const back = facing.clone().invert();
    for (const rope of ropes) {
      rope.forEach((link, index) => {
        const { joint, way, pull } = link;
        place(joint);
        link.before ??= joint.spot.clone();
        const run = joint.spot
          .clone()
          .sub(link.before)
          .divideScalar(Math.max(step, 0.004))
          .clampLength(0, 6);
        link.before.copy(joint.spot);
        const hang = DOWN.clone()
          .lerp(DOWN.clone().applyQuaternion(joint.parent?.turn ?? facing), index ? 0.45 : 0.75)
          .normalize()
          .addScaledVector(run, -0.09 * (1 + index * 0.35))
          .add(v(wind[0] * (index + 1), 0, wind[1] * (index + 1)).applyQuaternion(facing))
          .normalize();
        pull
          .addScaledVector(hang.sub(way), step * (60 - index * 7))
          .multiplyScalar(Math.exp(-step * 6.5));
        way.addScaledVector(pull, step * 1.6).normalize();
        const inside = way.clone().applyQuaternion(back);
        const limit = index ? 0.03 : -0.02;
        if (inside.z > limit) {
          inside.z = limit;
          way.copy(inside.normalize()).applyQuaternion(facing);
          pull.multiplyScalar(0.7);
        }
        joint.turn.setFromUnitVectors(DOWN, way.clone().applyQuaternion(back)).premultiply(facing);
      });
    }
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
    pose(pose, yaw, seconds, wind) {
      sway(solve(pose, yaw), seconds, wind);
      write();
    },
    settle(pose, yaw) {
      const facing = solve(pose, yaw);
      for (let turn = 0; turn < 160; turn += 1) sway(facing, 0.033, [0.012, -0.035]);
      write();
    },
  };
}

type Three = [number, number, number];
