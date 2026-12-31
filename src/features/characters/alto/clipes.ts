import { Matrix4, Quaternion, Vector3 } from 'three';

import type { BoneData, Frame } from '../motor/corpo';
import { given } from './dado';

/** Movimentos gravados por animador (Quaternius, CC0), passados para o esqueleto de cada personagem (ADR-121). */

/** Como `scripts/arte/alta/movimentos.py` grava: 30 quadros por segundo, giros no mundo a partir da pose em T. */
export interface ClipLibrary {
  ossos: string[];
  repouso: Record<string, [number, number, number]>;
  clipes: Record<string, { n: number; giros: string; anda: number[] }>;
}
type Three = [number, number, number];
type Side = 'L' | 'R';

/** Como a arma foi modelada: para onde olha, para onde sobe e os extremos, para não atravessar o chão. */
export interface Weapon {
  frente: Three;
  cima: Three;
  pontas: Three[];
}
/** Para onde a arma aponta (ou para onde o escudo olha) e quanto isso vence a mão. */
export interface Aim {
  front: Three;
  up: Three;
  force: number;
  /** Quanto o pulso acompanha a arma, em vez de só ela girar na mão. */
  wrist?: number;
}

const FPS = 30;
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
/** Quanto cada junta da garra sai de como foi modelada (meio aberta): escancarada e em punho, em graus. */
const CLAW = [
  [-24, 34],
  [-18, 28],
  [-14, 20],
] as const;
/** A mão fechada em volta de um cabo: quanto cada junta dobra além da pose de modelagem, em graus. */
const FIST = [50, 62, 34] as const;
const THUMB = [34, 26, 22] as const;
/** Até onde o pulso dobra para ajudar a arma. */
const WRIST_REACH = 0.75;
const RAD = Math.PI / 180;

const vec = (spot: Three) => new Vector3(...spot);
const way = (from: Vector3, to: Vector3) => to.clone().sub(from);
/** O giro que leva os eixos do mundo a esta direção, com esta normal. */
const basis = (along: Vector3, normal: Vector3) => {
  const y = along.clone().normalize();
  const z = new Vector3().crossVectors(y, normal).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z),
  );
};
const between = (from: Vector3, fromSide: Vector3, to: Vector3, toSide: Vector3) =>
  basis(to, toSide).multiply(basis(from, fromSide).invert());

/** Passa de um instante a outro sem salto. */
export function mixFrames(a: Frame, b: Frame, k: number): Frame {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const turns = new Map<string, Quaternion>();
  for (const [name, turn] of b.turns) {
    const from = a.turns.get(name);
    turns.set(name, from ? from.clone().slerp(turn, k) : turn);
  }
  const hip = (i: 0 | 1 | 2) => a.hip[i] * (1 - k) + b.hip[i] * k;
  return { turns, hip: [hip(0), hip(1), hip(2)] };
}
/** Uma cópia que se pode mexer sem estragar a original. */
export const copyFrame = ({ turns, hip }: Frame): Frame => ({
  turns: new Map([...turns].map(([name, turn]) => [name, turn.clone()])),
  hip,
});

/** Que osso do clipe dirige cada osso nosso, e quanto a pose de modelagem difere do T. */
interface Lead {
  bone: string;
  from: string;
  offset?: Quaternion;
}

function createLeads(
  at: (bone: string) => Vector3,
  rest: (bone: string) => Vector3,
  open: boolean,
) {
  const leads: Lead[] = (
    [
      ['root', 'pelvis'],
      ['spine05', 'spine_01'],
      ['spine04', 'spine_01'],
      ['spine03', 'spine_02'],
      ['spine02', 'spine_02'],
      ['spine01', 'spine_03'],
      ['neck01', 'neck_01'],
      ['neck02', 'neck_01'],
      ['neck03', 'neck_01'],
      ['head', 'Head'],
    ] as const
  ).map(([bone, from]) => ({ bone, from }));
  const lead = (bone: string, from: string, offset?: Quaternion) =>
    leads.push({ bone, from, ...(offset && { offset }) });
  const across = new Vector3(1, 0, 0);
  for (const [tag, s, side] of [
    ['L', 'l', 1],
    ['R', 'r', -1],
  ] as const) {
    const upper = way(at(`upperarm01.${tag}`), at(`lowerarm01.${tag}`));
    const lower = way(at(`lowerarm01.${tag}`), at(`wrist.${tag}`));
    const itsFold = new Vector3(0, -side, 0);
    // Braço esticado não diz para que lado dobra: vale o do esqueleto dos clipes.
    const fold = open ? itsFold : new Vector3().crossVectors(upper, lower);
    lead(`clavicle.${tag}`, `clavicle_${s}`);
    lead(
      `upperarm01.${tag}`,
      `upperarm_${s}`,
      between(upper, fold, way(rest(`upperarm_${s}`), rest(`lowerarm_${s}`)), itsFold),
    );
    lead(
      `lowerarm01.${tag}`,
      `lowerarm_${s}`,
      between(lower, fold, way(rest(`lowerarm_${s}`), rest(`hand_${s}`)), itsFold),
    );
    const knuckles = way(at(`finger2-1.${tag}`), at(`finger5-1.${tag}`));
    const itsKnuckles = way(rest(`index_01_${s}`), rest(`pinky_01_${s}`));
    const hand = between(
      way(at(`wrist.${tag}`), at(`finger3-1.${tag}`)),
      knuckles,
      way(rest(`hand_${s}`), rest(`middle_01_${s}`)),
      itsKnuckles,
    );
    lead(`wrist.${tag}`, `hand_${s}`, hand);
    FINGERS.forEach((finger, i) => {
      const a = (j: number) => at(`finger${String(i + 1)}-${String(j)}.${tag}`);
      const b = (j: number) => rest(`${finger}_0${String(j)}_${s}`);
      for (const k of [1, 2, 3]) {
        // A ponta não tem osso: repete a direção com metade da curva da anterior.
        const last = Math.min(k, 2);
        const ours = way(a(last), a(last + 1));
        const its = way(b(last), b(last + 1));
        if (k === 3 && i > 0) {
          const bend = new Quaternion().setFromUnitVectors(
            way(a(1), a(2)).normalize(),
            way(a(2), a(3)).normalize(),
          );
          ours.applyQuaternion(new Quaternion().slerp(bend, 0.5));
        }
        lead(
          `finger${String(i + 1)}-${String(k)}.${tag}`,
          `${finger}_0${String(k)}_${s}`,
          i > 0
            ? between(ours, knuckles, its, itsKnuckles)
            : new Quaternion()
                .setFromUnitVectors(ours.applyQuaternion(hand).normalize(), its.normalize())
                .multiply(hand),
        );
      }
    });
    for (const [bone, next, from, to] of [
      ['upperleg01', 'lowerleg01', 'thigh', 'calf'],
      ['lowerleg01', 'foot', 'calf', 'foot'],
    ] as const) {
      const ours = way(at(`${bone}.${tag}`), at(`${next}.${tag}`));
      const its = way(rest(`${from}_${s}`), rest(`${to}_${s}`));
      lead(`${bone}.${tag}`, `${from}_${s}`, between(ours, across, its, across));
    }
    lead(`foot.${tag}`, `foot_${s}`);
  }
  return leads;
}

export function createClips(
  library: ClipLibrary,
  bones: readonly BoneData[],
  weapons: Partial<Record<string, Weapon>> = {},
) {
  const spots = new Map(bones.map(({ n, at }) => [n, vec(at as Three)]));
  const at = (bone: string) => given(spots.get(bone));
  const rest = (bone: string) => vec(given(library.repouso[bone]));
  /** Modelado de braços abertos, como nas outras ferramentas de personagem. */
  const open = Math.abs(at('wrist.L').y - at('upperarm01.L').y) < 0.2;
  const leads = createLeads(at, rest, open);
  const scale = (at('upperleg01.L').y - at('foot.L').y) / (rest('thigh_l').y - rest('foot_l').y);

  // ------------------------------------------------------------ leitura dos clipes
  const recorded = (name: string) => given(library.clipes[name]);
  const unpacked = new Map<string, Int16Array>();
  const spins = (name: string) => {
    let data = unpacked.get(name);
    if (!data) {
      const bytes = Uint8Array.from(atob(recorded(name).giros), (c) => c.charCodeAt(0));
      data = new Int16Array(bytes.buffer);
      unpacked.set(name, data);
    }
    return data;
  };
  const stride = library.ossos.length * 4;
  const column = new Map(library.ossos.map((bone, i) => [bone, i * 4]));
  const spin = (data: Int16Array, frame: number, bone: string) => {
    const [x = 0, y = 0, z = 0, w = 0] = data.subarray(frame * stride + given(column.get(bone)));
    return new Quaternion(x / 32767, y / 32767, z / 32767, w / 32767);
  };
  const onChest = (data: Int16Array, frame: number, bone: string) =>
    spin(data, frame, 'spine_03')
      .invert()
      .multiply(spin(data, frame, bone));
  // No T a clavícula está erguida: para quem foi modelado de braço baixo, só vale o que ela sai do descanso.
  const calm = new Map(
    ['clavicle_l', 'clavicle_r'].map((bone) => [
      bone,
      onChest(spins('Idle_Loop'), 0, bone).invert(),
    ]),
  );

  // ------------------------------------------------------------ mãos
  const hands = Object.fromEntries(
    (['L', 'R'] as const).map((tag) => {
      const finger = (i: number, j: number) => at(`finger${String(i)}-${String(j)}.${tag}`);
      const axis = way(finger(2, 1), finger(5, 1)).normalize();
      return [
        tag,
        {
          axis,
          palm: new Vector3().crossVectors(way(at(`wrist.${tag}`), finger(3, 1)), axis).normalize(),
          /** Para que lado cada dedo dobra. */
          sign: (i: number) =>
            Math.sign(
              new Vector3()
                .crossVectors(way(finger(i, 1), finger(i, 2)), way(finger(i, 2), finger(i, 3)))
                .dot(axis),
            ),
        },
      ];
    }),
  ) as Record<Side, { axis: Vector3; palm: Vector3; sign: (i: number) => number }>;
  /** O eixo em que o polegar cruza a palma: o do antebraço para os nós dos dedos. */
  const across = (tag: Side) => way(at(`wrist.${tag}`), at(`finger3-1.${tag}`)).normalize();
  /** Fecha os dedos de uma mão só até `amount` do que o clipe pede. */
  function relax({ turns }: Frame, tag: Side, amount: number, fingers = [1, 2, 3, 4, 5]) {
    for (const i of fingers) {
      let before = given(turns.get(`wrist.${tag}`));
      let own = before;
      for (const j of [1, 2, 3]) {
        const name = `finger${String(i)}-${String(j)}.${tag}`;
        const its = given(turns.get(name));
        const fold = before.clone().invert().multiply(its);
        own = own.clone().multiply(new Quaternion().slerp(fold, amount));
        turns.set(name, own);
        before = its;
      }
    }
  }

  return {
    length: (name: string) => (recorded(name).n - 1) / FPS,
    /** `mirror` troca os lados: o que a direita fazia, a esquerda faz. */
    read(name: string, seconds: number, mirror = false): Frame {
      const data = spins(name);
      const { n: total, anda: walk } = recorded(name);
      const frame = Math.min(Math.max(seconds * FPS, 0), total - 1);
      const first = Math.floor(frame);
      const second = Math.min(first + 1, total - 1);
      const k = frame - first;
      const turns = new Map<string, Quaternion>();
      for (const { bone, from: its, offset } of leads) {
        const from = mirror ? its.replace(/_[lr]$/, (s) => (s === '_l' ? '_r' : '_l')) : its;
        const collar = from.startsWith('clavicle');
        const pick = collar ? onChest : spin;
        const turn = pick(data, first, from)
          .slerp(pick(data, second, from), k)
          .normalize();
        if (collar && !open) turn.multiply(given(calm.get(from)));
        if (mirror) turn.set(turn.x, -turn.y, -turn.z, turn.w);
        if (offset) turn.multiply(offset);
        turns.set(bone, turn);
      }
      const hip = (j: number) =>
        ((walk[first * 3 + j] ?? 0) * (1 - k) + (walk[second * 3 + j] ?? 0) * k) * scale;
      return { turns, hip: [mirror ? -hip(0) : hip(0), hip(1), hip(2)] };
    },
    /** Gira a arma até a direção pedida, no eixo do personagem. */
    aim({ turns }: Frame, which: string, { front, up, force, wrist = 0 }: Aim) {
      const weapon = weapons[which];
      const holder = bones[bones.find(({ n }) => n === which)?.p ?? -1];
      if (!weapon || !holder) return;
      const goal = basis(vec(front), vec(up)).multiply(
        basis(vec(weapon.frente), vec(weapon.cima)).invert(),
      );
      const hand = given(turns.get(holder.n));
      const held = hand.clone().slerp(goal, force);
      turns.set(which, held);
      if (wrist <= 0 || !holder.n.startsWith('wrist')) return;
      const tag = holder.n.slice(-1) as Side;
      const angle = hand.angleTo(held);
      const share = angle > 1e-3 ? Math.min(wrist, WRIST_REACH / angle) : 0;
      const bent = hand.clone().slerp(held, share);
      const extra = bent.clone().multiply(hand.clone().invert());
      turns.set(holder.n, bent);
      for (const [name, turn] of turns)
        if (name.startsWith('finger') && name.endsWith(tag)) turn.premultiply(extra);
    },
    /** Dobra o cotovelo e traz à frente do corpo o que a mão segura. `amount`: 1 é o antebraço na horizontal. */
    carry({ turns }: Frame, tag: Side, amount: number) {
      const side = tag === 'L' ? 1 : -1;
      const lift = new Quaternion()
        .setFromAxisAngle(new Vector3(0, 1, 0), -side * 0.32 * amount)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -1.45 * amount));
      const swing = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.12 * amount);
      for (const [name, turn] of turns) {
        if (!name.endsWith(`.${tag}`)) continue;
        if (name.startsWith('upperarm')) turn.premultiply(swing);
        else if (/^(lowerarm|wrist|finger)/.test(name)) turn.premultiply(lift);
      }
    },
    /** Fecha a mão no que ela segura; `amount` menor deixa os dedos mais abertos, para coisa larga. */
    hold({ turns }: Frame, tag: Side, amount: number) {
      const { axis, palm, sign } = hands[tag];
      const wrist = given(turns.get(`wrist.${tag}`));
      for (const i of [2, 3, 4, 5]) {
        let sum = 0;
        FIST.forEach((bend, j) => {
          sum += bend * RAD * sign(i) * amount;
          turns.set(
            `finger${String(i)}-${String(j + 1)}.${tag}`,
            wrist.clone().multiply(new Quaternion().setFromAxisAngle(axis, sum)),
          );
        });
      }
      let sum = 0;
      THUMB.forEach((bend, j) => {
        sum += bend * RAD * amount;
        turns.set(
          `finger1-${String(j + 1)}.${tag}`,
          wrist
            .clone()
            .multiply(new Quaternion().setFromAxisAngle(across(tag), sum * (tag === 'L' ? 1 : -1)))
            .multiply(new Quaternion().setFromAxisAngle(palm, 0)),
        );
      });
    },
    relax,
    /** Aproxima os pés, sem tirá-los do chão: `share` é quanto fica da distância entre cada um e o quadril. */
    stand(frame: Frame, share: number): Frame {
      const { turns, hip } = frame;
      let rise = 0;
      for (const tag of ['L', 'R'] as const) {
        const [thigh, shin] = [
          given(turns.get(`upperleg01.${tag}`)),
          given(turns.get(`lowerleg01.${tag}`)),
        ];
        const knee = way(at(`upperleg01.${tag}`), at(`lowerleg01.${tag}`)).applyQuaternion(thigh);
        const leg = way(at(`lowerleg01.${tag}`), at(`foot.${tag}`))
          .applyQuaternion(shin)
          .add(knee);
        const long = leg.length();
        const goal = new Vector3(leg.x * share, 0, leg.z * share);
        goal.y = -Math.sqrt(Math.max(long * long - goal.lengthSq(), 0));
        const turn = new Quaternion().setFromUnitVectors(
          leg.clone().normalize(),
          goal.clone().normalize(),
        );
        thigh.premultiply(turn);
        shin.premultiply(turn);
        rise += (leg.y - goal.y) / 2;
      }
      return { turns, hip: [hip[0] * share, hip[1] + rise, hip[2] * share] };
    },
    /** Os dedos de unha comprida não seguem o clipe: fechados como mão humana, a unha furaria a palma. */
    claw(frame: Frame, tag: Side, grip: (finger: number) => number) {
      const { turns } = frame;
      const { axis, palm, sign } = hands[tag];
      const wrist = given(turns.get(`wrist.${tag}`));
      // O polegar guarda o jeito do clipe, só que menos fechado.
      relax(frame, tag, 0.25 + 0.5 * grip(1), [1]);
      for (const i of [2, 3, 4, 5]) {
        const k = grip(i);
        const fan = new Quaternion().setFromAxisAngle(palm, (3.4 - i) * 0.13 * (1 - k));
        let sum = 0;
        CLAW.forEach(([wide, fist], j) => {
          sum += (wide + (fist - wide) * k) * RAD * sign(i);
          turns.set(
            `finger${String(i)}-${String(j + 1)}.${tag}`,
            wrist.clone().multiply(fan).multiply(new Quaternion().setFromAxisAngle(axis, sum)),
          );
        });
      }
    },
  };
}
export type Clips = ReturnType<typeof createClips>;
