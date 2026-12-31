import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

import type { CreatureSheet, Frame, Joint } from './criatura';
import { given } from './dado';

/**
 * Como as criaturas se mexem (ADR-123): respirar, olhar, andar, galopar, sentar, pular e bater asas, tudo por conta, na idade e no
 * tamanho que elas têm. O pé que está no chão não escorrega: a passada e a velocidade são a mesma conta.
 */

export type Feat =
  'olha' | 'senta' | 'deita' | 'sacode' | 'pula' | 'chama' | 'empina' | 'espreguica';
/** O que a criatura faz agora: `go` é a marcha (0 parada, 1 andando, 2 correndo) e `feat`, o gesto e quanto dele já passou. */
export interface Mood {
  go: number;
  feat?: { name: Feat; at: number; long: number } | null;
  /** Para onde olha, em radianos: lado e altura. */
  look?: readonly [side: number, up: number];
  /** 0 com os pés no chão, 1 voando. */
  fly?: number;
  /** Alguém montado: menos balanço nas costas. */
  ridden?: boolean;
}

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const TAU = Math.PI * 2;
const ease = (t: number) => t * t * (3 - 2 * t);
const within = (t: number) => Math.min(Math.max(t, 0), 1);
/** Sobe no começo, fica e desce no fim. */
const swell = (at: number, long: number, up = 0.35, down = 0.45) =>
  ease(within(at / up)) * ease(within((long - at) / down));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Um vaivém que não se repete igual. */
const drift = (t: number, seed: number) =>
  Math.sin(t * 0.61 + seed) * 0.5 +
  Math.sin(t * 1.13 + seed * 2.7) * 0.32 +
  Math.sin(t * 0.27 + seed * 5.1) * 0.4;

interface Leg {
  chain: readonly [Joint, Joint, Joint, Joint];
  side: 1 | -1;
  front: boolean;
  /** Em que ponto do ciclo esta pata está, andando e correndo. */
  walk: number;
  run: number;
}

const euler = new Euler();
const spin = (x: number, y: number, z: number, to = new Quaternion()) =>
  to.setFromEuler(euler.set(x, y, z, 'YXZ'));
const basis = new Matrix4();
/** Uma base com o osso num eixo e a dobra no outro: some a dúvida de torção. */
function base(way: Vector3, normal: Vector3) {
  const y = way.clone().normalize();
  const z = v().crossVectors(y, normal).normalize();
  const x = v().crossVectors(y, z);
  return new Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, z));
}
const aim = (from: Vector3, fromNormal: Vector3, to: Vector3, toNormal: Vector3) =>
  base(to, toNormal).multiply(base(from, fromNormal).invert());

/** Onde a pata está no ciclo: no chão ela vai para trás; no ar, volta para a frente. */
function stride(phase: number, ground: number, long: number, high: number) {
  const p = ((phase % 1) + 1) % 1;
  if (p < ground) {
    const u = p / ground;
    return { z: long * (0.5 - u), y: 0, pitch: Math.max(0, u - 0.72) * 1.6, down: 1 };
  }
  const u = (p - ground) / (1 - ground);
  return {
    z: long * (-0.5 + ease(u)),
    y: high * Math.sin(Math.PI * u) ** 1.2,
    pitch: mix(0.75, -0.35, ease(u)) * Math.sin(Math.PI * Math.min(u * 1.1, 1)),
    down: 0,
  };
}

/** Passada e ritmo de cada marcha, na medida do bicho (a cernelha perto de 1). */
const WALK = { ground: 0.64, long: 0.52, high: 0.1, beat: 0.95 };
const RUN = { ground: 0.36, long: 1.05, high: 0.24, beat: 1.75 };

export function createMotion(
  frame: Frame,
  { tipo, sorri = 0, marcha }: Pick<CreatureSheet, 'tipo' | 'sorri' | 'marcha'>,
) {
  const biped = tipo === 'duas';
  /** Quem voa leva as pernas penduradas; os outros pisam. */
  const treads = tipo !== 'voa';
  const hovers = tipo === 'voa' || tipo === 'flutua';
  const slow = marcha === 'lenta' ? 0.42 : 1;
  const { joints, find, follow } = frame;
  const root = frame.get('raiz');
  const chest = find('peito');
  const rump = find('bacia');
  const head = find('cabeca');
  const jaw = find('mandibula');
  const necks = joints.filter(({ kind }) => kind === 'pescoco');
  /** Um rabo, ou vários lado a lado, cada um com os ossos em ordem. */
  const tails = ['', '.L', '.R']
    .map((side) => joints.filter(({ name }) => name.replace(/\d+/, '#') === `rabo#${side}`))
    .filter((chain) => chain.length > 0);
  const ears = joints.filter(({ kind }) => kind === 'orelha');
  const wings = folded(joints);
  /** Caranguejo e robô: cada parte tem o seu jeito. */
  const extras = joints.filter(({ kind }) =>
    ['coxa', 'canela', 'pinca', 'haste', 'chama', 'mao', 'antena', 'tromba'].includes(kind),
  );
  /** O que gira sozinho: engrenagem, halo. */
  const spinning = joints.filter(({ kind }) => kind === 'engrenagem' || kind === 'halo');
  const legs: Leg[] = [];
  for (const [tag, side] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const pick = (...names: string[]) => names.map((name) => find(`${name}.${tag}`));
    const front = pick('ombro', 'cotovelo', 'pulso', 'pata');
    const back = pick('quadril', 'joelho', 'jarrete', 'pe');
    if (front.every((joint) => joint !== null))
      legs.push({
        chain: front as unknown as Leg['chain'],
        side,
        front: true,
        walk: side > 0 ? 0.25 : 0.75,
        run: side > 0 ? 0.52 : 0.62,
      });
    if (back.every((joint) => joint !== null))
      legs.push({
        chain: back as unknown as Leg['chain'],
        side,
        front: false,
        walk: side > 0 ? 0 : 0.5,
        run: side > 0 ? 0 : biped ? 0.5 : 0.1,
      });
  }
  const limbs = new Set(treads ? legs.flatMap(({ chain }) => chain) : []);
  /** Quanto o corpo é comprido e alto nesta idade, para a passada acompanhar. */
  const reach = () => {
    const [leg] = legs;
    if (!leg) return 1;
    return (
      (leg.chain[0].home.y - leg.chain[3].home.y) /
      Math.max(leg.chain[0].at.y - leg.chain[3].at.y, 0.01)
    );
  };
  let beat = 0;

  /** Dois ossos até o alvo, dobrando para o lado em que foram modelados. */
  function bend(
    [first, second, end]: readonly [Joint, Joint, Joint],
    target: Vector3,
    turned: Quaternion,
  ) {
    follow(first);
    const upper = second.home.clone().sub(first.home);
    const lower = end.home.clone().sub(second.home);
    const [a, b] = [upper.length(), lower.length()];
    const way = target.clone().sub(first.spot);
    const far = Math.min(Math.max(way.length(), Math.abs(a - b) * 1.08), (a + b) * 0.995);
    way.normalize();
    const straight = end.home.clone().sub(first.home).normalize();
    const out = upper.clone().addScaledVector(straight, -upper.dot(straight));
    const hint = out.clone().applyQuaternion(turned);
    const side = hint.addScaledVector(way, -hint.dot(way)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far);
    const off = Math.sqrt(Math.max(a * a - along * along, 0));
    const middle = first.spot.clone().addScaledVector(way, along).addScaledVector(side, off);
    const tip = first.spot.clone().addScaledVector(way, far);
    const normal = v().crossVectors(way, side);
    const restNormal = v().crossVectors(straight, out);
    first.turn.copy(aim(upper, restNormal, middle.clone().sub(first.spot), normal));
    second.spot.copy(middle);
    second.turn.copy(aim(lower, restNormal, tip.clone().sub(middle), normal));
    end.spot.copy(tip);
  }

  return {
    legs,
    /** Quanto anda por segundo nesta marcha, na medida do bicho: serve para levá-lo pelo palco sem escorregar. */
    speed(go: number) {
      const k = reach();
      const walk = ((WALK.long * WALK.beat) / WALK.ground) * slow;
      const run = (RUN.long * RUN.beat) / RUN.ground;
      return k * (go <= 1 ? walk * go : mix(walk, run, go - 1));
    },
    /** Um instante de vida. */
    step(now: number, seconds: number, mood: Mood) {
      const { go, feat, look = [0, 0], fly = 0, ridden = false } = mood;
      const walking = Math.min(go, 1);
      // o coelho não tem passo: já sai aos saltos
      const running = marcha === 'salto' ? walking * mix(0.62, 1, within(go - 1)) : within(go - 1);
      const pace = mix(WALK.beat, RUN.beat, running) * slow;
      beat += seconds * pace * (go > 0 ? 1 : 0);
      const k = reach();
      const f = feat ? swell(feat.at, feat.long) : 0;
      const is = (name: Feat) => (feat?.name === name ? f : 0);
      const [sit, bow, shake, call, rear, lie] = [
        is('senta'),
        is('espreguica'),
        is('sacode'),
        is('chama'),
        is('empina'),
        is('deita'),
      ];
      const hop =
        feat?.name === 'pula' ? Math.max(0, Math.sin(Math.PI * within((feat.at - 0.25) / 0.6))) : 0;
      const crouch =
        feat?.name === 'pula'
          ? swell(feat.at, 0.3, 0.2, 0.1) + swell(Math.max(feat.at - 0.8, 0), 0.35, 0.08, 0.25)
          : 0;
      const breath = Math.sin(now * mix(1.7, 7, running));
      const wag = Math.sin(now * mix(2.2, 9, running));
      const gallop = Math.sin(beat * TAU);
      const quake = shake * Math.sin(now * 34);

      // ---------------------------------------------------- corpo
      const high =
        walking * (1 - running) * 0.012 * Math.cos(beat * TAU * 2) +
        running * 0.055 * Math.cos((beat - 0.12) * TAU) +
        breath * 0.004 -
        sit * 0.17 -
        lie * 0.46 -
        bow * 0.1 -
        crouch * 0.12 +
        hop * 0.42 +
        rear * 0.2 +
        (hovers ? 0.045 * Math.sin(now * 1.9) + 0.02 * Math.sin(now * 3.3) : 0);
      const lean = -sit * 0.62 + bow * 0.36 - rear * 0.86 + running * 0.1 * gallop - hop * 0.1;
      root.spot.copy(root.home);
      root.spot.y += high * k;
      root.spot.x +=
        (drift(now, 1) * 0.008 * (1 - walking) + walking * 0.012 * Math.sin(beat * TAU)) * k;
      root.spot.z += (-sit * 0.06 - bow * 0.06 + rear * -0.05) * k;
      spin(
        lean,
        0,
        walking * (1 - running) * 0.03 * Math.sin(beat * TAU) + quake * 0.12,
        root.turn,
      );
      for (const joint of joints) if (joint !== root) joint.local.identity();
      if (rump)
        spin(
          running * 0.2 * Math.sin((beat + 0.1) * TAU) + sit * 0.1,
          walking * 0.05 * wag,
          0,
          rump.local,
        );
      if (chest)
        spin(
          -running * 0.16 * Math.sin((beat + 0.1) * TAU) + breath * 0.008 + sit * -0.1,
          0,
          quake * 0.22,
          chest.local,
        );
      // ---------------------------------------------------- pescoço e cabeça: o corpo inclina, o olhar não
      const n = Math.max(necks.length, 1);
      const level = -lean * 0.86;
      const nod =
        walking * (1 - running) * 0.05 * Math.sin(beat * TAU * 2) + running * 0.1 * gallop;
      for (const joint of necks)
        spin(
          (level * 0.6 +
            nod +
            drift(now, 3) * 0.05 * (1 - walking) -
            look[1] * 0.45 -
            call * 0.62 +
            bow * 0.1 -
            running * -0.16) /
            n,
          (look[0] * 0.55 + drift(now * 0.7, 4) * 0.1 * (1 - walking)) / n,
          (quake * 0.35) / n,
          joint.local,
        );
      if (head)
        spin(
          level * 0.4 - look[1] * 0.55 - call * 0.42 - nod * 0.6 + drift(now, 6) * 0.04,
          look[0] * 0.45 + drift(now * 0.8, 7) * 0.08 * (1 - walking) + quake * 0.25,
          drift(now * 0.6, 8) * 0.05 * (1 - walking) + quake * 0.3,
          head.local,
        );
      if (jaw)
        spin(
          sorri +
            call * (0.52 + 0.06 * Math.sin(now * 21)) +
            running * 0.1 +
            within(drift(now * 0.5, 12) - 0.55) * 0.25,
          0,
          0,
          jaw.local,
        );
      // ---------------------------------------------------- orelhas e rabo
      for (const joint of ears) {
        const side = joint.name.endsWith('.L') ? 1 : -1;
        const flick = Math.max(0, Math.sin(now * 0.9 + side * 1.7) - 0.985) * 60;
        spin(
          -running * 0.45 - call * 0.25 + drift(now, 9 + side) * 0.05,
          side * flick * Math.sin(now * 40) * 0.25,
          side * (running * -0.12 + Math.sin(now * 23) * flick * 0.18) + quake * 0.4,
          joint.local,
        );
      }
      tails.forEach((tail, side) => {
        tail.forEach((joint, i) => {
          const late = i * 0.55 + side * 0.8;
          const happy = 1 + 1.6 * (sit + hop + call * 0.4);
          spin(
            mix(0, -0.16, running) +
              0.05 * Math.sin(now * 1.3 - late) +
              sit * (i < 2 ? -0.35 : -0.05) +
              rear * 0.1,
            0.11 * happy * Math.sin(now * mix(1.9, 6.5, Math.max(running, sit * 0.6)) - late) +
              quake * 0.3,
            0,
            joint.local,
          );
        });
      });
      parts(now, walking, call, hop);
      spinning.forEach((joint, i) => spin(0, 0, now * (i % 2 ? -0.9 : 0.6), joint.local));
      flap(now, fly, running, rear + call * 0.8 + hop, ridden);
      for (const joint of joints) if (joint !== root && !limbs.has(joint)) follow(joint);
      lay();

      // ---------------------------------------------------- patas
      if (!treads) return;
      for (const { chain, side, front, walk, run } of legs) {
        const [first, second, wrist, paw] = chain;
        const w = stride(
          beat + walk,
          WALK.ground,
          WALK.long * k * walking,
          WALK.high * k * walking,
        );
        const r = stride(beat + run, RUN.ground, RUN.long * k, RUN.high * k);
        const target = paw.home.clone();
        target.z += mix(w.z, r.z + (front ? 0.1 : -0.02) * k, running);
        target.y += mix(w.y, r.y, running);
        let pitch = mix(w.pitch * walking, r.pitch, running);
        if (front) {
          target.z += (sit * -0.03 + bow * 0.24 + lie * 0.22) * k;
          target.x += side * lie * 0.02 * k;
          // empinado, as mãos remam no ar
          target.y += rear * (0.62 + 0.1 * Math.sin(now * 7 + side * 1.4)) * k;
          target.z += rear * (0.1 + 0.12 * Math.cos(now * 7 + side * 1.4)) * k;
          pitch += rear * 1.1;
        } else {
          target.z += (sit * 0.26 + lie * 0.2 + rear * 0.1) * k;
          target.x += side * (sit * 0.05 + lie * 0.06) * k;
        }
        target.y += hop * (front ? 0.5 : 0.4) * k;
        pitch += hop * 0.9;
        // o pulso (ou jarrete) fica acima da pata e acompanha a virada dela
        const foot = spin(pitch, 0, 0);
        const shank = wrist.home.clone().sub(paw.home);
        const upright = front ? sit * 0.12 + bow * -0.9 + lie * -1.1 : sit * -0.62 + lie * -0.85;
        const up = shank.applyQuaternion(spin(pitch * 0.75 - upright, 0, 0)).add(target);
        bend([first, second, wrist], up, root.turn);
        const from = paw.home.clone().sub(wrist.home);
        const to = target.clone().sub(wrist.spot);
        const across = v(1, 0, 0);
        wrist.turn.copy(aim(from, across, to, across));
        paw.spot.copy(wrist.spot).add(to.normalize().multiplyScalar(from.length()));
        paw.turn.copy(foot);
      }
    },
  };

  /** Pernas de caranguejo, pinças, mãos soltas, chamas e tromba. */
  function parts(now: number, walking: number, call: number, hop: number) {
    for (const joint of extras) {
      const side = joint.name.endsWith('.L') ? 1 : joint.name.endsWith('.R') ? -1 : 0;
      const i = Number(/\d+/.exec(joint.name)?.[0] ?? 1) - 1;
      const phase = (beat * 1.6 + i / 3 + (side > 0 ? 0 : 0.5)) * TAU;
      const lift = Math.max(0, Math.sin(phase)) * walking;
      const tap = Math.max(0, Math.sin(now * 1.1 + i * 2.1 + side) - 0.93) * 3;
      switch (joint.kind) {
        case 'coxa':
          spin(
            0,
            side * Math.cos(phase) * 0.2 * walking,
            side * (lift * 0.38 + tap * 0.3 + hop * 0.3),
            joint.local,
          );
          break;
        case 'canela':
          spin(0, 0, -side * (lift * 0.3 + tap * 0.5 + hop * 0.5), joint.local);
          break;
        case 'pinca':
          if (i === 0)
            spin(
              -0.1 - call * 0.75,
              side * (0.1 * Math.sin(now * 1.2) - call * 0.35),
              side * call * 0.2,
              joint.local,
            );
          else if (i === 1)
            spin(-0.08 + 0.08 * Math.sin(now * 1.4 + side) - call * 0.5, 0, 0, joint.local);
          else {
            const snap = Math.max(0, Math.sin(now * 0.8 + side * 1.3) - 0.8) * 5 + call;
            spin(0, side * 0.55 * within(snap) * (0.5 - 0.5 * Math.cos(now * 15)), 0, joint.local);
          }
          break;
        case 'haste':
          spin(
            0.06 * Math.sin(now * 1.3 + side),
            0,
            side * 0.08 * Math.sin(now * 1.7) + call * 0.1,
            joint.local,
          );
          break;
        case 'antena':
          spin(0.12 * Math.sin(now * 4.1), 0, 0.1 * Math.sin(now * 3.3), joint.local);
          break;
        case 'tromba':
          // desce em paz, balança andando e sobe quando chama
          spin(
            -call * 0.42 + 0.05 * Math.sin(now * 1.1 - i * 0.5),
            0.05 * Math.sin(now * 0.8 - i * 0.6) * (1 + walking),
            0,
            joint.local,
          );
          break;
        case 'mao':
          if (hovers) {
            // a mão direita acena quando chama
            const wave = side < 0 ? call : 0;
            spin(
              -wave * 2.3 - 0.1,
              0,
              side * (0.1 + wave * (0.25 + 0.4 * Math.sin(now * 9))),
              joint.local,
            );
            joint.puff.set(1, 1, 1);
          } else spin(0.1 * Math.sin(now * 1.6 + side), 0, 0, joint.local);
          break;
        default:
          // chama
          joint.puff.set(
            1 + 0.06 * Math.sin(now * 31),
            1 + 0.16 * Math.sin(now * 23) + 0.08 * Math.sin(now * 41) + hop * 0.6 + call * 0.3,
            1 + 0.06 * Math.sin(now * 27),
          );
      }
    }
  }

  /** O rabo não atravessa o chão: onde ele chegaria, se deita. */
  function lay() {
    const floor = 0.05;
    const way = v();
    const flat = v();
    for (const tail of tails)
      for (const [i, joint] of tail.entries()) {
        if (i > 0) follow(joint);
        const next = tail[i + 1];
        const tip = next
          ? next.home.clone().sub(joint.home)
          : joint.home.clone().sub(given(joint.parent).home).multiplyScalar(1.4);
        way.copy(tip).applyQuaternion(joint.turn);
        const drop = floor - joint.spot.y;
        if (way.y >= drop) continue;
        const long = way.length();
        const high = Math.min(Math.max(drop / long, -0.98), 0.98);
        flat
          .set(way.x, 0, way.z)
          .normalize()
          .multiplyScalar(Math.sqrt(1 - high * high));
        flat.y = high;
        joint.turn.premultiply(new Quaternion().setFromUnitVectors(way.normalize(), flat));
      }
  }

  /** Asas: fechadas junto ao corpo, meio abertas para se mostrar, ou batendo. */
  function flap(now: number, fly: number, running: number, show: number, ridden: boolean) {
    const open = ease(within(fly + show + running * 0.85));
    const beatAt = now * mix(3.4, 8.2, fly);
    const wide = (ridden ? 0.8 : 1) * mix(0.35, 1, fly) * open;
    for (const { joint, side, order, shut } of wings) {
      const arm = joint.kind === 'asa';
      const swing = arm
        ? Math.sin(beatAt - order * 0.7) * (order === 0 ? 0.66 : 0.26)
        : Math.sin(beatAt - 1.9 - joint.at.x * side * 0.6) * 0.1;
      const lift = arm ? (order === 0 ? 0.2 : -0.04) * open : 0;
      const rest = arm ? Math.sin(now * 1.5 - order) * 0.02 : 0;
      spin(0, 0, side * (lift + swing * wide + rest), wide_);
      joint.local.copy(shut).slerp(wide_, open);
    }
  }
}
const wide_ = new Quaternion();
/** Para onde cada osso da asa aponta quando ela fecha: o braço se dobra em três e as penas se deitam no flanco. */
const SHUT: Record<string, readonly [number, number, number]> = {
  asa1: [0.2, -0.32, -0.93],
  asa2: [0.05, 0.3, 0.95],
  asa3: [0.08, -0.16, -0.98],
  asa4: [0.06, -0.14, -0.99],
};
/** O giro de cada osso da asa, em relação ao pai, com ela fechada. */
function folded(joints: readonly Joint[]) {
  const world = new Map<Joint, Quaternion>();
  return joints.flatMap((joint) => {
    if (!joint.wing) return [];
    const side = joint.name.endsWith('.L') ? 1 : -1;
    const order = Number(/\d+/.exec(joint.name)?.[0] ?? 1) - 1;
    const goal =
      SHUT[joint.name.slice(0, -2)] ??
      (joint.kind === 'dedo' ? [0.05, -0.1 - order * 0.14, -0.98] : [0.03, -0.1, -0.99]);
    const { way, face } = joint.wing;
    const to = v(goal[0] * side, goal[1], goal[2]);
    const turn = aim(way, face, to, v(side, 0.25, 0));
    world.set(joint, turn);
    const parent = joint.parent && world.get(joint.parent);
    const shut = parent ? parent.clone().invert().multiply(turn) : turn;
    return [{ joint, side, order, shut }];
  });
}
export type Motion = ReturnType<typeof createMotion>;
