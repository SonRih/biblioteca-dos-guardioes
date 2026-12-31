import { Quaternion, Vector3 } from 'three';

import type { FigureName } from '../../../domain/characters/catalog';
import type { Frame } from '../motor/corpo';
import { copyFrame, mixFrames, type Aim, type Clips } from './clipes';

/**
 * O que cada personagem de acabamento alto faz (ADR-121). Todo movimento vem de clipe gravado; aqui ficam a escolha, a
 * ordem, a mira, o rosto e os efeitos de cada gesto.
 */

export type Act = 'golpe' | 'segundo' | 'terceiro';
export const ACTS: readonly Act[] = ['golpe', 'segundo', 'terceiro'];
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
  acting: boolean;
}

interface Step {
  clip: string;
  from?: number;
  until?: number;
  speed?: number;
  /** Segundos para vir do movimento anterior. */
  ease?: number;
  mirror?: boolean;
  /** Quanto fica da abertura das pernas: o clipe para de pernas afastadas. */
  stand?: number;
  aims?: Partial<Record<'arma.R' | 'arma.L', Aim>>;
}
type Span = readonly [number, number];
/** Quanto cada dedo da garra se fecha: 0 é escancarada, 1 é em punho. */
type Grip = (finger: number, time: number) => number;
interface Gesture {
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
interface Role {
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
  acts: Record<Act, Gesture>;
}

const { sin, abs, min, max, exp, PI } = Math;
const rise = (from: number, to: number, time: number) => {
  const k = min(max((time - from) / (to - from), 0), 1);
  return k * k * (3 - 2 * k);
};
/** Sobe de `a` a `b`, fica, e desce de `c` a `d`. */
const swell = (a: number, b: number, c: number, d: number, time: number) =>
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
function lean({ turns }: Frame, part: 'trunk' | 'head', x: number, y = 0, z = 0) {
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

const AHEAD: Aim = { front: [0, 0, 1], up: [0, 1, 0], force: 0.96 };
const LOWERED: Aim = { front: [0.3, -0.62, 0.72], up: [0, 0.76, 0.65], force: 0.9 };
const RAISED: Aim = { front: [-0.15, 0.82, 0.55], up: [0.1, -0.55, 0.83], force: 0.35 };
/** Em descanso, o escudo guarda o flanco e deixa o rosto e o peito à vista. */
const FLANK: Aim = { front: [0.8, 0.05, 0.75], up: [0.05, 1, -0.05], force: 0.94 };
const GUARD: Aim = { front: [0.42, 0.02, 1], up: [-0.1, 1, 0], force: 0.72 };
const LOOSE_GUARD: Aim = { ...GUARD, force: 0.35 };
/** A foice de pé, com a ponta no chão. */
const PLANTED: Aim = { front: [0, 0, 1], up: [-0.24, 1, 0.12], force: 0.95 };
/** E recolhida atrás do ombro, enquanto a garra ataca. */
const TUCKED: Aim = { front: [-0.5, 0.3, 0.8], up: [-0.75, 0.75, -0.35], force: 0.93 };

const gun = (clip: string, aim: Aim, step: Omit<Step, 'clip' | 'aims'>): Step => ({
  clip,
  ...step,
  aims: { 'arma.R': aim },
});
const shot = (ease = 0.03) => gun('Pistol_Shoot', AHEAD, { until: 0.42, speed: 1.25, ease });
/** Repete um clipe que fecha em si mesmo. */
const loop = (clip: string, times: number): Step[] =>
  Array.from({ length: times }, (_, i) => ({ clip, ease: i ? 0.03 : 0.25 }));

const NEWCOMER: Role = {
  grips: '',
  idle: { clip: 'Idle_Loop', stand: 0.42 },
  hands: 0.3,
  alive(frame, time) {
    const turn = time % 9;
    const look = rise(3.0, 3.5, turn) - rise(5.6, 6.2, turn);
    lean(frame, 'trunk', 0.01 * sin(time * 1.4), 0.03 * sin(time * 0.5));
    lean(frame, 'head', -0.02, 0.1 - look * 0.42, 0.03 * sin(time * 0.7));
  },
  face: (time) => ({ sorriso: 0.45 + 0.25 * sin(time * 0.5) }),
  blink: 3.6,
  acts: {
    golpe: {
      label: 'Correr',
      steps: loop('Jog_Fwd_Loop', 4),
      wind: 0.75,
      stare: 0.5,
      face: () => ({ sorriso: 0.6 }),
      yaw: -0.7,
    },
    segundo: {
      label: 'Pular',
      steps: [
        { clip: 'Jump_Start', speed: 1.15, ease: 0.15 },
        { clip: 'Jump_Loop', until: 0.12, ease: 0.08 },
        { clip: 'Jump_Land', speed: 1.05, ease: 0.06 },
      ],
      bursts: [[1.32, 'poeira']],
      face: (time) => ({ grito: swell(0.4, 0.55, 1.1, 1.3, time), sorriso: 0.6 }),
    },
    terceiro: {
      label: 'Dançar',
      steps: loop('Dance_Loop', 5),
      stare: 0.4,
      face: () => ({ sorriso: 1 }),
    },
  },
};

const ROLES: Record<FigureName, Role> = {
  'guardiao-m': NEWCOMER,
  'guardiao-f': NEWCOMER,
  relampago: {
    grips: '',
    idle: { clip: 'Punch_Jab', until: 0, speed: 0 },
    alive(frame, time) {
      // Dança na ponta dos pés, sem parar quieto.
      const bounce = abs(sin(time * 3.1));
      const sway = sin(time * 1.55);
      frame.hip = [frame.hip[0] + sway * 0.03, frame.hip[1] + bounce * 0.045 - 0.05, frame.hip[2]];
      lean(frame, 'trunk', 0.03 * bounce, sway * 0.07);
      lean(frame, 'head', -0.1, 0.06 - sway * 0.05);
    },
    face: (time) => ({ sorriso: 0.25 + 0.2 * sin(time * 0.6), raiva: 0.25 }),
    blink: 4.1,
    acts: {
      golpe: {
        label: 'Socos',
        // jab, jab, direto, gancho baixo e volta à guarda
        steps: [
          { clip: 'Punch_Jab', until: 0.42, speed: 1.35, ease: 0.06 },
          { clip: 'Punch_Jab', from: 0.05, until: 0.42, speed: 1.45, ease: 0.08 },
          { clip: 'Punch_Cross', from: 0.08, until: 0.72, speed: 1.2, ease: 0.1 },
          { clip: 'Melee_Hook', speed: 0.95, ease: 0.12 },
          { clip: 'Melee_Hook_Rec', speed: 0.8, ease: 0.04 },
        ],
        bursts: [
          [0.15, 'impacto-esquerdo'],
          [0.43, 'impacto-esquerdo'],
          [0.86, 'impacto-direito'],
          [1.42, 'impacto-direito'],
          [1.42, 'poeira'],
        ],
        face: (time) => ({ raiva: 0.9, grito: swell(1.1, 1.25, 1.7, 2.1, time) }),
        yaw: -0.35,
      },
      segundo: {
        label: 'Salto',
        steps: [
          { clip: 'NinjaJump_Start', speed: 1.25, ease: 0.12 },
          { clip: 'NinjaJump_Idle_Loop', until: 0.12, ease: 0.08 },
          { clip: 'NinjaJump_Land', ease: 0.06 },
        ],
        bursts: [
          [0.12, 'poeira'],
          [0.94, 'poeira'],
        ],
        face: (time) => ({
          grito: swell(0.1, 0.2, 0.8, 1.0, time),
          sorriso: rise(1.2, 1.5, time),
        }),
      },
      terceiro: {
        label: 'Provocar',
        steps: [{ clip: 'Idle_FoldArms_Loop', until: 2.45, ease: 0.4 }],
        face: (time) => ({ sorriso: 0.8 * rise(0.2, 0.6, time), desdem: 0.5 }),
      },
    },
  },
  alvorada: {
    grips: 'RL',
    breeze: 0.16,
    idle: { clip: 'Idle_Loop', aims: { 'arma.L': FLANK } },
    alive(frame, time) {
      lean(frame, 'head', 0, sin(time * 0.37) * 0.12);
    },
    face: () => ({ raiva: 0.15 }),
    blink: 4.7,
    acts: {
      golpe: {
        label: 'Espada',
        steps: [
          {
            clip: 'Sword_Regular_Combo',
            speed: 1.08,
            ease: 0.18,
            aims: { 'arma.L': LOOSE_GUARD },
          },
        ],
        trail: [[0.1, 2.0]],
        bursts: [[1.55, 'poeira']],
        face: (time) => ({ raiva: 0.8, grito: swell(1.2, 1.35, 1.8, 2.1, time) }),
        yaw: -0.5,
      },
      segundo: {
        label: 'Escudo',
        steps: [
          { clip: 'Idle_Shield_Loop', until: 0.7, ease: 0.2, aims: { 'arma.L': GUARD } },
          { clip: 'Shield_OneShot', ease: 0.12, aims: { 'arma.L': GUARD } },
        ],
        bursts: [[1.0, 'poeira']],
        face: (time) => ({ raiva: 0.9, grito: swell(0.8, 0.9, 1.2, 1.4, time) }),
        yaw: -0.25,
      },
      terceiro: {
        label: 'Fúria',
        steps: [
          { clip: 'Sword_Heavy_Combo', speed: 1.05, ease: 0.2, aims: { 'arma.L': LOOSE_GUARD } },
        ],
        trail: [[0.2, 3.2]],
        bursts: [[2.65, 'poeira']],
        face: (time) => ({ raiva: 0.9, grito: swell(2.1, 2.3, 2.8, 3.2, time) }),
        yaw: -0.5,
      },
    },
  },
  vazio: {
    grips: 'R',
    breeze: 0.1,
    idle: { clip: 'Idle_Torch_Loop', speed: 0.45, aims: { 'arma.R': PLANTED } },
    alive(frame, time) {
      // Curvado, mas de olho em quem olha; de tempos em tempos a cabeça estala para o lado.
      const turn = time % 7;
      const snap = rise(4.2, 4.32, turn) * (1 - rise(6.0, 6.8, turn));
      lean(frame, 'trunk', 0.2 + sin(time * 0.85) * 0.03, sin(time * 0.4) * 0.05);
      lean(frame, 'head', -0.2, 0.05, 0.1 - snap * 0.45);
    },
    face: (time) => ({ desdem: 0.45 + 0.3 * sin(time * 0.7), raiva: 0.35 }),
    blink: 9.5,
    // Os dedos dedilham o ar, um depois do outro.
    claw: (finger, time) => 0.24 + 0.16 * sin(time * 1.6 - finger * 0.8),
    acts: {
      golpe: {
        label: 'Ceifar',
        steps: [{ clip: 'Sword_Heavy_Combo', speed: 0.92, ease: 0.35 }],
        grip: () => 0.62,
        stare: 0.45,
        trail: [[0.2, 3.6]],
        bursts: [[3.0, 'poeira']],
        face: (time) => ({ raiva: 1, grito: swell(2.3, 2.6, 3.4, 3.9, time) }),
        yaw: -0.5,
      },
      segundo: {
        label: 'Garra',
        steps: [
          {
            clip: 'Zombie_Scratch',
            speed: 0.95,
            ease: 0.25,
            mirror: true,
            aims: { 'arma.R': TUCKED },
          },
        ],
        grip: (finger, time) => 0.05 + 0.6 * swell(0.9, 1.15, 1.6, 2.0, time - finger * 0.03),
        scratch: [[0.5, 1.2]],
        lift: 0.5,
        stare: 0.75,
        face: (time) => ({ raiva: 1, grito: swell(0.3, 0.5, 1.2, 1.6, time) }),
        yaw: -0.3,
      },
      terceiro: {
        label: 'Invocar',
        steps: [
          gun('Spell_Simple_Enter', PLANTED, { speed: 0.8, ease: 0.3 }),
          gun('Spell_Simple_Idle_Loop', PLANTED, { until: 1.6, ease: 0.1 }),
          gun('Spell_Simple_Exit', PLANTED, { speed: 0.7, ease: 0.1 }),
        ],
        grip: (finger, time) => 0.12 + 0.07 * sin(time * 11 + finger * 2.1),
        face: (time) => ({ sorriso: swell(0.2, 0.6, 1.8, 2.4, time), raiva: 0.6 }),
      },
    },
  },
  rastreadora: {
    grips: 'R',
    idle: { clip: 'Idle_Loop', aims: { 'arma.R': LOWERED } },
    alive(frame, time) {
      // Varre o lugar com os olhos: vira rápido e para.
      const turn = time % 6;
      const look = rise(2.2, 2.5, turn) - rise(4.6, 4.95, turn);
      lean(frame, 'head', 0, 0.12 - look * 0.5, -look * 0.06);
    },
    face: () => ({ desdem: 0.2 }),
    blink: 3.8,
    acts: {
      golpe: {
        label: 'Atirar',
        steps: [
          gun('Pistol_Idle_Loop', AHEAD, { until: 0.45, ease: 0.28 }),
          shot(0.05),
          shot(),
          shot(),
          gun('Pistol_Idle_Loop', AHEAD, { until: 0.5, ease: 0.12 }),
        ],
        bursts: [
          [0.47, 'tiro'],
          [0.81, 'tiro'],
          [1.14, 'tiro'],
        ],
        face: () => ({ raiva: 0.6 }),
      },
      segundo: {
        label: 'Recarregar',
        steps: [gun('Pistol_Reload', RAISED, { ease: 0.25 })],
        face: () => ({ desdem: 0.5 }),
      },
      terceiro: {
        label: 'Rolar',
        steps: [
          { clip: 'Roll', speed: 1.15, ease: 0.12 },
          gun('Pistol_Idle_Loop', AHEAD, { until: 0.2, ease: 0.2 }),
          shot(0.05),
          shot(),
          gun('Pistol_Idle_Loop', AHEAD, { until: 0.4, ease: 0.12 }),
        ],
        bursts: [
          [0.55, 'poeira'],
          [1.5, 'tiro'],
          [1.84, 'tiro'],
        ],
        face: () => ({ raiva: 0.6 }),
      },
    },
  },
};

/** Os gestos que a pessoa pode pedir, na ordem dos botões. */
export const actsOf = (figure: FigureName) =>
  ACTS.map((act) => ({ act, label: ROLES[figure].acts[act].label }));

const inside = (spans: readonly Span[] | undefined, time: number) =>
  spans?.some(([from, to]) => time >= from && time <= to) ?? false;

export function createActor(figure: FigureName, clips: Clips) {
  const role = ROLES[figure];
  let act: Act | null = null;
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
  const read = ({ clip, from = 0, speed = 1, aims = {}, mirror, stand }: Step, time: number) => {
    let frame = clips.read(clip, from + time * speed, mirror);
    if (stand !== undefined) frame = clips.stand(frame, stand);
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
    play(next: Act, seconds: number) {
      act = next;
      since = seconds;
      checked = -1;
      key = '';
    },
    at(seconds: number): Moment {
      const time = seconds - since;
      let gesture = act ? role.acts[act] : null;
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
      const frame = leaving
        ? mixFrames(leaving, goal, rise(0, step.ease ?? 0.4, seconds - changed))
        : goal;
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
      if (role.hands !== undefined)
        for (const side of ['L', 'R'] as const) clips.relax(shown, side, role.hands);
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
        acting: gesture !== null,
      };
    },
  };
}
export type Actor = ReturnType<typeof createActor>;
