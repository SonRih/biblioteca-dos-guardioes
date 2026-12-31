import { Quaternion, Vector3 } from 'three';

import type { Frame } from './corpo';
import { copyFrame, mixFrames, type Aim, type Clips } from './clipes';

/**
 * O que cada personagem de acabamento alto faz (ADR-121). Todo movimento vem de clipe gravado; aqui ficam a escolha, a
 * ordem, a mira, o rosto e os efeitos de cada gesto.
 */

export type Act = 'golpe' | 'segundo' | 'terceiro';
export const ACTS: readonly Act[] = ['golpe', 'segundo', 'terceiro'];
/** `queda`: a aterrissagem de quem chega do alto, igual para todos. */
type Move = Act | 'queda';
/** Os nomes são os das expressões gravadas no modelo. */
export type Face = Partial<Record<'piscar' | 'raiva' | 'sorriso' | 'grito' | 'desdem', number>>;
export type Burst = 'tiro' | 'impacto-direito' | 'impacto-esquerdo' | 'poeira';
/** Tudo o que a figura precisa saber de um instante. */
export interface Moment {
  face: Face;
  frame: Frame;
  /** Lados cujos dedos ficam fechados na arma. */
  grips: string;
  trail: boolean;
  scratch: boolean;
  bursts: Burst[];
  /** Quanto o corpo vira para a câmera pegar o melhor ângulo do gesto. */
  yaw: number;
  /** Vento que bate de frente no cabelo e na capa. */
  wind: number;
  /** A haste está de pé, apoiada no chão. */
  planted: boolean;
  acting: boolean;
}

export interface Step {
  clip: string;
  from?: number;
  until?: number;
  speed?: number;
  /** Segundos para vir do movimento anterior. */
  ease?: number;
  mirror?: boolean;
  /** Quanto fica da abertura das pernas: o clipe para de pernas afastadas. */
  stand?: number;
  /** Antebraço erguido, para mostrar o que a mão segura. */
  carry?: Partial<Record<'L' | 'R', number>>;
  aims?: Partial<Record<'arma.R' | 'arma.L', Aim>>;
}
type Span = readonly [number, number];
/** Quanto cada dedo da garra se fecha: 0 é escancarada, 1 é em punho. */
type Grip = (finger: number, time: number) => number;
export interface Gesture {
  label: string;
  steps: readonly Step[];
  grip?: Grip;
  bursts?: readonly (readonly [number, Burst])[];
  /** Quando a lâmina deixa rastro. */
  trail?: readonly Span[];
  /** Quando as unhas deixam risco no ar. */
  scratch?: readonly Span[];
  /** Quanto o tronco se ergue em relação ao clipe, em radianos, para o rosto não sumir. */
  lift?: number;
  /** Quanto a cabeça insiste em encarar o adversário, de 0 a 1. */
  stare?: number;
  face?: (time: number) => Face;
  yaw?: number;
  wind?: number;
}
export interface Role {
  grips: string;
  idle: Step;
  /** O que entra por cima do clipe enquanto a pessoa só olha. */
  alive: (frame: Frame, time: number) => void;
  face: (time: number) => Face;
  /** Segundos entre uma piscada e outra. */
  blink: number;
  /** Vento de sempre, mesmo parado. */
  breeze?: number;
  /** Mãos soltas em repouso: quanto do fechar do clipe vale. */
  hands?: number;
  /** Só para quem tem garra na mão esquerda. */
  claw?: Grip;
  /** Quanto cada mão se fecha no que segura, de 0 a 1. */
  fists?: Partial<Record<'L' | 'R', number>>;
  /** Haste comprida: parada, a ponta de baixo fica no chão. */
  planted?: boolean;
  acts: Record<Act, Gesture>;
}

const { abs, min, max, exp, PI } = Math;
export const rise = (from: number, to: number, time: number) => {
  const k = min(max((time - from) / (to - from), 0), 1);
  return k * k * (3 - 2 * k);
};
/** Sobe de `a` a `b`, fica, e desce de `c` a `d`. */
export const swell = (a: number, b: number, c: number, d: number, time: number) =>
  rise(a, b, time) * (1 - rise(c, d, time));

const spare = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const LEGS = /^(root|pelvis|foot)|leg/;
/** Quanto cada osso acompanha quando o tronco inclina: a base da coluna, menos. */
const trunkShare = (bone: string) =>
  /^spine0[54]$/.test(bone) ? 0.35 : /^spine0[32]$/.test(bone) ? 0.7 : 1;
/** Inclina do quadril para cima (ou só a cabeça), somando ao movimento gravado. */
export function lean({ turns }: Frame, part: 'trunk' | 'head', x: number, y = 0, z = 0) {
  for (const [bone, turn] of turns) {
    if (LEGS.test(bone) || bone.startsWith('clavicle')) continue;
    if (part === 'head' && !/^(head|neck)/.test(bone)) continue;
    const share = part === 'trunk' ? trunkShare(bone) : bone === 'head' ? 1 : 0.5;
    if (z) turn.premultiply(spare.setFromAxisAngle(Z, z * share));
    if (x) turn.premultiply(spare.setFromAxisAngle(X, x * share));
    if (y) turn.premultiply(spare.setFromAxisAngle(Y, y * share));
  }
}
const NECK_REACH = 1.05;
/** A cabeça volta para quem está à frente, até onde o pescoço deixa. */
function stare({ turns }: Frame, k: number) {
  const chest = turns.get('spine01');
  if (!chest || k <= 0) return;
  for (const bone of ['neck01', 'neck02', 'neck03', 'head']) {
    const turn = turns.get(bone);
    if (!turn) continue;
    turn.slerp(spare.identity(), bone === 'head' ? k : k * 0.55);
    const fold = chest.clone().invert().multiply(turn);
    const angle = 2 * Math.acos(min(abs(fold.w), 1));
    if (angle > NECK_REACH)
      turn.copy(chest).multiply(new Quaternion().slerp(fold, NECK_REACH / angle));
  }
}

/** Fica no ar enquanto o corpo desce e cai agachado no fim. */
const FALL: Gesture = {
  label: 'Cair',
  steps: [
    { clip: 'NinjaJump_Idle_Loop', until: 0.42, ease: 0 },
    { clip: 'NinjaJump_Land', ease: 0.05 },
  ],
  bursts: [[0.42, 'poeira']],
  face: (time) => ({ raiva: 0.7, grito: swell(0.25, 0.4, 0.7, 1.0, time) }),
  wind: 0.6,
};

const inside = (spans: readonly Span[] | undefined, time: number) =>
  spans?.some(([from, to]) => time >= from && time <= to) ?? false;

export function createActor(role: Role, clips: Clips) {
  let act: Move | null = null;
  const gestureOf = (move: Move) => (move === 'queda' ? FALL : role.acts[move]);
  let since = 0;
  /** Até que ponto do gesto os efeitos já saíram. */
  let checked = -1;
  let key = '';
  let changed = 0;
  let leaving: Frame | null = null;
  let last: Frame | null = null;
  let before = 0;
  const now = { yaw: 0, wind: 0, lift: 0, stare: 0 };
  const fingers = new Map([1, 2, 3, 4, 5].map((finger) => [finger, 0]));

  const lengthOf = ({ from = 0, until, speed = 1, clip }: Step) =>
    ((until ?? clips.length(clip)) - from) / speed;
  const read = (step: Step, time: number) => {
    const { clip, from = 0, speed = 1, aims = {}, mirror, stand, carry = {} } = step;
    let frame = clips.read(clip, from + time * speed, mirror);
    if (stand !== undefined) frame = clips.stand(frame, stand);
    for (const [side, amount] of Object.entries(carry) as ['L' | 'R', number][])
      clips.carry(frame, side, amount);
    for (const [weapon, aim] of Object.entries(aims)) clips.aim(frame, weapon, aim);
    return frame;
  };
  /** Em que passo do gesto estamos, e há quanto tempo. */
  const stepAt = (steps: readonly Step[], time: number) => {
    let start = 0;
    for (const [index, step] of steps.entries()) {
      const length = lengthOf(step);
      if (time < start + length) return { step, index, time: time - start };
      start += length;
    }
    return null;
  };

  return {
    play(next: Move, seconds: number) {
      act = next;
      since = seconds;
      checked = -1;
      key = '';
    },
    at(seconds: number): Moment {
      const time = seconds - since;
      let gesture = act ? gestureOf(act) : null;
      const current = gesture ? stepAt(gesture.steps, time) : null;
      if (!current) {
        act = null;
        gesture = null;
      }
      const { idle } = role;
      const step = current?.step ?? idle;
      const next = current ? `${String(act)}${String(current.index)}` : 'parado';
      if (next !== key) {
        leaving = last;
        changed = seconds;
        key = next;
      }
      const still = idle.speed === 0;
      const lap = still ? 1 : clips.length(idle.clip) / (idle.speed ?? 1);
      const goal = current ? read(step, current.time) : read(idle, still ? 0 : seconds % lap);
      // Sem passagem (0), o gesto começa de uma vez: dividir por ela deixaria os ossos sem lugar.
      const ease = step.ease ?? 0.4;
      const frame =
        leaving && ease > 0 ? mixFrames(leaving, goal, rise(0, ease, seconds - changed)) : goal;
      last = frame;

      // O respiro entra por cima, e some enquanto o corpo age.
      const live = copyFrame(frame);
      role.alive(live, seconds);
      const calm = gesture ? 1 - rise(0, 0.15, time) : rise(0, 0.5, seconds - changed);
      const shown = copyFrame(mixFrames(frame, live, leaving ? calm : 1));

      const passed = min(max(seconds - before, 0), 0.05);
      before = seconds;
      const follow = (name: keyof typeof now, to: number, speed: number) => {
        now[name] += (to - now[name]) * (1 - exp(-passed * speed));
        return now[name];
      };
      follow('yaw', gesture?.yaw ?? 0, 5);
      follow('wind', gesture?.wind ?? role.breeze ?? 0, 4);
      const lift = follow('lift', gesture?.lift ?? 0, 7);
      if (lift > 0.002) lean(shown, 'trunk', -lift);
      stare(shown, follow('stare', gesture?.stare ?? 0, 7));
      for (const side of ['L', 'R'] as const) {
        const fist = role.fists?.[side];
        if (fist !== undefined) clips.hold(shown, side, fist);
        else if (role.hands !== undefined) clips.relax(shown, side, role.hands);
      }
      if (role.claw) {
        const reach = passed ? 1 - exp(-passed * 14) : 1;
        for (const [finger, k] of fingers) {
          const want = gesture?.grip?.(finger, time) ?? role.claw(finger, seconds);
          fingers.set(finger, k + (want - k) * reach);
        }
        clips.claw(shown, 'L', (finger) => fingers.get(finger) ?? 0);
      }

      const face: Face = { ...role.face(seconds), ...gesture?.face?.(time) };
      const blink = seconds % role.blink;
      if (blink < 0.16) face.piscar = 1 - abs((blink / 0.16) * 2 - 1);
      const bursts = (gesture?.bursts ?? [])
        .filter(([when]) => when > checked && when <= time)
        .map(([, burst]) => burst);
      checked = gesture ? time : -1;
      return {
        face,
        frame: shown,
        grips: role.grips,
        trail: inside(gesture?.trail, time),
        scratch: inside(gesture?.scratch, time),
        bursts,
        yaw: now.yaw % (2 * PI),
        wind: now.wind,
        planted: role.planted === true && gesture === null,
        acting: gesture !== null,
      };
    },
  };
}
export type Actor = ReturnType<typeof createActor>;
