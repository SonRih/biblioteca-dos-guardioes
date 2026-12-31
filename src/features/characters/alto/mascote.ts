import { Matrix4, Quaternion, Vector3 } from 'three';

import type { PetLook } from '../../../domain/characters/look';
import { petAge, petKind, petSize } from '../../../domain/characters/pets';
import type { PhotoFrame } from '../pictures';
import { createMotion, type Feat } from './andar';
import { HALF } from './camera';
import { type CreatureSource, openCreature } from './criatura';
import type { Light } from './luz';
import type { Saddle } from './poses';

/**
 * O mascote no palco (ADR-123): onde ele fica, o que faz quando ninguém pede nada e o que faz quando pedem. Pequeno, passeia em
 * volta da pessoa; grande, fica ao lado dela; e quem carrega gente leva a pessoa nas costas.
 */

export const PET_ACTS = ['mascote', 'galope', 'empina', 'voo'] as const;
export type PetAct = (typeof PET_ACTS)[number];

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const UP = v(0, 1, 0);
const TAU = Math.PI * 2;
const { sin, cos, min, max, abs, hypot, atan2, exp } = Math;
const clamp = (value: number, low: number, high: number) => min(max(value, low), high);
/** O caminho mais curto de um ângulo a outro. */
const turnTo = (from: number, to: number) => atan2(sin(to - from), cos(to - from));

/** A partir deste tamanho ele não passeia: fica ao lado. */
const BIG = 1.15;
/** Montada, a pessoa aparece de três quartos: de frente, a cabeça do bicho a esconderia. */
const RIDE_YAW = 0.62;
/** A que altura voa quem voa, medida nas costas. */
const PERCH = 2.12;

interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
/** O lugar de cada um, à esquerda da pessoa (à direita de quem olha). */
function homeOf({ ride }: PetLook, kind: string, size: number): Spot {
  if (ride) return { x: 0, y: 0, z: 0, yaw: RIDE_YAW };
  if (kind === 'voa') return { x: 0.94 + size * 0.42, y: PERCH - size, z: -0.14, yaw: -0.72 };
  if (kind === 'flutua') return { x: 0.98 + size * 0.2, y: 1.72 - size, z: 0.28, yaw: -0.42 };
  if (size > BIG) return { x: 0.74 + size * 0.42, y: 0, z: -0.2 - size * 0.3, yaw: -0.46 };
  return { x: 0.72 + size * 0.36, y: 0, z: 0.34, yaw: -0.6 };
}

/** O que ele faz por conta própria, sem passeio, e quanto dura cada coisa. */
const HABITS: Partial<Record<string, readonly (readonly [Feat, number])[]>> = {
  quatro: [
    ['senta', 7],
    ['sacode', 1.5],
    ['espreguica', 2.8],
    ['pula', 1.2],
    ['chama', 1.8],
    ['deita', 9],
  ],
  duas: [
    ['chama', 1.8],
    ['pula', 1.2],
    ['sacode', 1.4],
  ],
  lado: [
    ['chama', 2.2],
    ['pula', 1.2],
  ],
  voa: [['chama', 1.8]],
  flutua: [['chama', 2]],
};
/** Quem é grande não se joga no chão a toda hora. */
const CALM_HABITS: readonly (readonly [Feat, number])[] = [
  ['sacode', 1.6],
  ['chama', 2],
  ['olha', 3],
];
const TOUR = 0.45;

/** Até onde a foto vai, do chão ao alto, sem se afastar. */
const TALL = 3.62;

export async function openPet(
  first: PetLook,
  light: Light,
  source: CreatureSource,
  { few = false, random = Math.random }: { few?: boolean; random?: () => number } = {},
) {
  const creature = await openCreature(first.name, light, source, few);
  const { sheet, frame } = creature;
  const motion = createMotion(frame, sheet);
  const { flies } = petKind(first.name);
  const flyer = sheet.tipo === 'voa' || sheet.tipo === 'flutua';
  let look = first;
  let size = 1;
  let home = homeOf(first, sheet.tipo, 1);

  // ------------------------------------------------------------ onde está e o que faz
  /** De que lado da pessoa ele está. */
  let side: 1 | -1 = 1;
  const at = v();
  let yaw = 0;
  let feat: { name: Feat; since: number; long: number } | null = null;
  /** Um passeio até o outro lado, ou uma volta inteira para quem voa. */
  let tour: { from: number; to: number; done: number; front: boolean } | null = null;
  let run: { since: number; long: number; fly: boolean } | null = null;
  let [go, fly, beat, cheer] = [0, 0, 0, 0];
  let idleUntil = 0;
  let now = 0;
  let fresh = true;
  let alone = false;
  const eyes = { side: 0, up: 0, toOwner: false, until: 0, blink: 3 };
  const world = new Matrix4();
  const [place, still] = [v(), v()] as const;
  const [facing, leaning] = [new Quaternion(), new Quaternion()];
  const one = v(1, 1, 1);

  /** Dos pés ao alto da cabeça. */
  const height = () => (max(...sheet.ossos.map(({ at: [, y] }) => y)) + 0.12) * size;
  const rest = (): Spot => ({ ...home, x: home.x * side, yaw: home.yaw * side });
  const settle = () => {
    const spot = rest();
    at.set(spot.x, spot.y, spot.z);
    yaw = spot.yaw;
  };
  const wait = (least = 3.2, more = 4) => {
    idleUntil = now + least + random() * more;
  };
  const pick = () => {
    if (look.ride) {
      feat = { name: random() < 0.5 ? 'olha' : 'sacode', since: now, long: 1.6 };
      return;
    }
    const roams = !alone && size < BIG && (flyer || sheet.tipo !== 'duas');
    if (roams && random() < TOUR) {
      const start = atan2(at.x, at.z);
      const front = !flyer && (sheet.tipo === 'lado' || random() < 0.4);
      // Pela frente vai direto ao outro lado; por trás, dá a volta; voando, dá a volta inteira.
      const far = flyer ? TAU : front ? 2 * abs(start) : TAU - 2 * abs(start);
      tour = { from: start, to: start + far * (front ? -side : side), done: 0, front };
      return;
    }
    const habits = size < BIG ? (HABITS[sheet.tipo] ?? []) : CALM_HABITS;
    const chosen = habits[Math.floor(random() * habits.length)];
    if (chosen) feat = { name: chosen[0], since: now, long: chosen[1] };
  };

  /** Anda pelo caminho do passeio, virado para onde vai; devolve a marcha. */
  const wander = (seconds: number): number => {
    if (!tour) return 0;
    const { from, to, done, front } = tour;
    const way = Math.sign(to - from);
    const spot = rest();
    const near = hypot(spot.x, spot.z);
    const wide = front ? max(near, 0.95 + size * 0.2) : max(near, 0.82 + size * 0.42);
    const along = from + (to - from) * done;
    const bulge = sin(Math.PI * done);
    const radius = near + (wide - near) * bulge;
    const pace = flyer ? 1.35 : motion.speed(1) * size;
    const goal = sheet.tipo === 'lado' ? 0 : along + (way * Math.PI) / 2;
    const off = turnTo(yaw, goal);
    yaw += clamp(off, -2.7 * seconds, 2.7 * seconds);
    const free = sheet.tipo === 'lado' ? 1 : max(cos(off), 0);
    tour.done = min(done + (seconds * pace * free) / (radius * abs(to - from)), 1);
    at.set(sin(along) * radius, spot.y + (flyer ? bulge * 0.32 : 0), cos(along) * radius);
    if (tour.done >= 1) {
      if (!flyer) side = side === 1 ? -1 : 1;
      tour = null;
      wait();
    }
    return 0.4 + 0.6 * free;
  };

  return {
    name: first.name,
    meshes: creature.meshes,
    sheet,
    /** Muda cor, traje e tamanho sem abrir o arquivo de novo. */
    wear(next: PetLook) {
      const moved = next.ride !== look.ride || next.level !== look.level;
      look = next;
      size = petSize(next.name, next.level);
      home = homeOf(next, sheet.tipo, size);
      creature.grow(petAge(next.level));
      creature.dress(next.gear);
      creature.paint(next.colors);
      if (!moved && !fresh) return;
      side = 1;
      tour = run = feat = null;
      settle();
    },
    get rides() {
      return look.ride;
    },
    /** Quanto a câmera se afasta para caberem os dois. */
    stance(): PhotoFrame {
      const top = height();
      if (look.ride) {
        const seat = (sheet.sela?.at[1] ?? 1) * size;
        // Empinado ou voando, a câmera acompanha: quem monta não sai do quadro.
        const high = max(seat + 1.85, top) + cheer * 0.42 * size + fly * 0.75 * size;
        const near = min(TALL / (high + 0.35), HALF / (0.62 + size * 0.62), 1);
        return { shift: 0, near, high: 1.66 / near - (1 / near - 1) * 0.12 };
      }
      const reach = home.x + size * (flyer ? 0.62 : 0.34);
      const shift = clamp((reach - 0.95) / 2, 0, size > BIG ? 0.42 : 0.2);
      const near = min(HALF / (reach - shift), TALL / max(top + home.y + 0.2, 3.45), 1);
      return { shift, near, high: 1.66 / near };
    },
    /** Onde a câmera olha quando a pessoa mexe no mascote. */
    middle: (out: Vector3) => out.setFromMatrixPosition(world),
    size: () => size,
    height,
    /**
     * Um instante de vida. `angle`: para onde o palco está virado; `origin`: onde a pessoa está; `solo`: quanto ela já saiu de cena.
     * Sozinho, ele gira no lugar, e não em volta dela.
     */
    step(time: number, passed: number, angle: number, origin: Vector3, solo = 0) {
      now = time;
      if (solo > 0.5 && !alone) {
        tour = null;
        eyes.toOwner = false;
      }
      alone = solo > 0.5;
      // Depois de um sumiço (outra aba, carregamento), ele recomeça de onde estava, sem correria.
      const seconds = min(passed, 0.1);
      if (fresh || passed > 0.5) {
        if (fresh) settle();
        fresh = false;
        tour = run = feat = null;
        wait(2.6, 2.5);
        eyes.until = time + 2;
        eyes.blink = time + 1.5;
      }
      if (feat && now - feat.since > feat.long) {
        feat = null;
        wait();
      }
      if (run && now - run.since > run.long) {
        run = null;
        wait();
      }
      if (!feat && !tour && !run && now > idleUntil) pick();

      // ---------------------------------------------------- marcha e lugar
      const k = 1 - exp(-seconds * 3.2);
      let gait = 0;
      if (tour) gait = wander(seconds);
      else if (!run) {
        const spot = rest();
        yaw += clamp(turnTo(yaw, spot.yaw), -2.4 * seconds, 2.4 * seconds);
        at.lerp(place.set(spot.x, spot.y, spot.z), 1 - exp(-seconds * 4));
        gait = abs(turnTo(yaw, spot.yaw)) > 0.12 && !flyer ? 0.35 : 0;
      }
      if (run) gait = run.fly ? 0.5 : 2;
      go += (gait - go) * (run ? k : 1 - exp(-seconds * 7));
      if (go < 0.02) go = 0;
      const up = run?.fly ? 1 : 0;
      fly += (up - fly) * (1 - exp(-seconds * 1.9));
      if (fly < 0.004) fly = 0;
      beat += seconds * (go > 1 ? 1.75 : 0.95);
      cheer += (Number(feat?.name === 'empina') - cheer) * (1 - exp(-seconds * 5));

      // ---------------------------------------------------- olhar
      if (now > eyes.until) {
        eyes.toOwner = !look.ride && !alone && random() < 0.45;
        eyes.until = now + 2.5 + random() * 4;
      }
      const seen =
        eyes.toOwner && !tour
          ? turnTo(yaw, atan2(-at.x, -at.z + 0.1))
          : tour || run
            ? 0
            : turnTo(yaw + angle, 0) * (look.ride ? 0.5 : 1);
      const lift =
        eyes.toOwner && !tour ? clamp((2.7 - at.y - size * 1.2) / 2.4, -0.2, 0.75) : 0.06;
      const swing = 1 - exp(-seconds * 3.5);
      const reach = size < BIG ? 1.05 : 0.5;
      eyes.side += (clamp(seen, -reach, reach) - eyes.side) * swing;
      eyes.up += (lift - eyes.up) * swing;
      if (now > eyes.blink + 0.17) eyes.blink = now + 2.2 + random() * 3.4;
      const shut = (now - eyes.blink) / 0.17;
      creature.blink.value = shut > 0 && shut < 1 ? 1 - abs(shut * 2 - 1) : 0;
      creature.wind.value.set(0, 0, -0.75 * max(go - 1, 0) - 0.45 * fly);

      // ---------------------------------------------------- corpo
      motion.step(time, seconds, {
        go: min(go, 2),
        fly: flyer ? 1 : fly,
        look: [eyes.side, eyes.up],
        ridden: look.ride,
        feat: feat && { name: feat.name, at: now - feat.since, long: feat.long },
      });
      facing.setFromAxisAngle(UP, angle);
      place.copy(at);
      if (!flyer) place.y += fly * (0.55 + 0.1 * sin(now * 2.6)) * max(size, 0.8);
      still.copy(place);
      place.applyQuaternion(facing).lerp(still, solo).add(origin);
      facing.setFromAxisAngle(UP, angle + yaw);
      if (fly > 0) facing.multiply(leaning.setFromAxisAngle(v(1, 0, 0), -0.14 * fly));
      world.compose(place, facing, one.setScalar(size));
      frame.write(world);
    },
    /** O assento e o corpo dele, vistos de onde a pessoa está e na medida dela. */
    seat(origin: Vector3, scale: number): Saddle | null {
      const { sela } = sheet;
      if (!look.ride || !sela) return null;
      const seen = (spot: Vector3) => spot.applyMatrix4(world).sub(origin).divideScalar(scale);
      const on = (name: string, spot?: readonly [number, number, number], drop = 0) => {
        const joint = frame.get(name);
        const own = spot ? v(...spot) : joint.at.clone();
        own.y -= drop;
        return seen(
          own.sub(joint.at).multiply(joint.size).applyQuaternion(joint.turn).add(joint.spot),
        );
      };
      const wide = (sela.larg * frame.get(sela.osso).size.x * size) / scale;
      const high = sela.at[1];
      const limbs = ['L', 'R'].flatMap((tag) =>
        frame.find(`quadril.${tag}`)
          ? [{ from: on(`quadril.${tag}`), to: on(`joelho.${tag}`), wide: wide * 0.92 }]
          : [],
      );
      return {
        at: on(sela.osso, sela.at),
        turn: facing.clone().multiply(frame.get(sela.osso).turn),
        wide,
        volumes: [
          {
            from: on(sela.osso, [0, high, sela.at[2] + 0.3], sela.larg * 1.1),
            to: on('bacia', [0, high, frame.get('bacia').at.z - 0.12], sela.larg * 1.1),
            wide: wide * 1.15,
          },
          ...limbs,
        ],
      };
    },
    /** O que ele está fazendo, para quem vai montado acompanhar. */
    pulse: () => ({ run: max(go - 1, fly * 0.6, 0), fly, beat, cheer }),
    /** O que dá para pedir a ele. */
    acts(): { act: PetAct; label: string }[] {
      if (!look.ride) return [{ act: 'mascote', label: size < BIG ? 'Brincar' : 'Chamar' }];
      return [
        { act: 'galope', label: sheet.marcha === 'lenta' ? 'Andar' : 'Galopar' },
        { act: 'empina', label: 'Empinar' },
        ...(flies ? [{ act: 'voo' as const, label: 'Voar' }] : []),
      ];
    },
    play(act: PetAct, time: number) {
      now = time;
      tour = null;
      feat = run = null;
      if (act === 'galope') run = { since: time, long: 5.5, fly: false };
      else if (act === 'voo') run = { since: time, long: 7, fly: true };
      else if (act === 'empina') feat = { name: 'empina', since: time, long: 2.6 };
      else {
        const small: readonly Feat[] = ['pula', 'chama', 'sacode'];
        const name = size < BIG ? (small[Math.floor(random() * 3)] ?? 'pula') : 'chama';
        feat = { name, since: time, long: name === 'chama' ? 2 : 1.3 };
      }
    },
    /** Senta e fica; quem é grande se deita. Para a foto dele no chão da sala. */
    settle(time: number) {
      now = time;
      tour = run = null;
      if (sheet.tipo === 'quatro')
        feat = { name: size < BIG ? 'senta' : 'deita', since: time, long: 600 };
    },
    lighten: creature.lighten,
    dispose: creature.dispose,
  };
}
export type Pet = Awaited<ReturnType<typeof openPet>>;
