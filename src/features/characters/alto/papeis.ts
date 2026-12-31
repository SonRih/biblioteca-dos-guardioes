import type { FigureName } from '../../../domain/characters/catalog';
import { ACTS, type Gesture, lean, rise, type Role, type Step, swell } from './atos';
import type { Aim } from './clipes';

/**
 * O jeito de cada um (ADR-121 e ADR-122): a pose parada e os três gestos. Os personagens inteiros têm o seu; quem é
 * vestido por peças age conforme o que leva nas mãos.
 */

const { sin, abs } = Math;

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

export const ROLES: Record<FigureName, Role> = {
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

// ---------------------------------------------------------------- quem é vestido por peças
/** O que se leva na mão, como `scripts/arte/atelie/maos.py` grava. */
export type Hold =
  'lamina' | 'pesada' | 'haste' | 'arco' | 'tiro' | 'magia' | 'leve' | 'escudo' | 'objeto';
export interface HandSheet {
  tipo: Hold;
  lado: 'R' | 'L';
  /** Quanto a mão se fecha nele. */
  aperto: number;
  /** Haste comprida: fica de pé, apoiada no chão. */
  chao?: boolean;
  /** O que se faz com um objeto: beber, falar, jogar, erguer. */
  jeito?: 'beber' | 'falar' | 'erguer' | 'tocar' | 'lampiao' | 'telefone';
  /** Já aponta pelo rumo do braço. */
  reto?: boolean;
}

const POINTED: Aim = { front: [0, -0.8, -0.6], up: [-0.22, -0.58, 0.78], force: 0.85, wrist: 0.5 };
/** Pesada demais para carregar: a cabeça da arma descansa no chão. */
const RESTING: Aim = {
  front: [0, -0.545, -0.838],
  up: [-0.34, -0.8, 0.5],
  force: 0.9,
  wrist: 0.6,
};
const STANDING: Aim = { front: [0, -0.04, 1], up: [-0.08, 1, 0.04], force: 0.97, wrist: 0.5 };
const WAND: Aim = { front: [0, -0.94, 0.34], up: [-0.12, 0.34, 0.94], force: 0.6, wrist: 0.5 };
const BOW: Aim = { front: [-0.1, -0.05, 1], up: [-0.12, 1, 0.05], force: 0.95, wrist: 0.5 };
/** A guitarra pende do braço, com as cordas para quem olha. */
const HUNG: Aim = { front: [1, 0, 0.1], up: [-0.16, 1, 0], force: 0.95, wrist: 0.3 };
const CARRIED: Aim = { front: [-0.12, -0.72, 0.68], up: [0, 0.68, 0.73], force: 0.8, wrist: 0.5 };
/** O escudo vira a face para fora e para a frente. */
const SIDE_GUARD: Aim = { front: [0.72, 0.02, 0.7], up: [0.04, 1, -0.05], force: 0.95 };

const calm = NEWCOMER.alive;
const kindly = NEWCOMER.face;
const fierce = (from: number, to: number) => (time: number) => ({
  raiva: 0.8,
  grito: swell(from, from + 0.15, to, to + 0.3, time),
});

const RUN = NEWCOMER.acts.golpe;
const JUMP = NEWCOMER.acts.segundo;
const DANCE = NEWCOMER.acts.terceiro;
const BLADE_COMBO: Gesture = {
  label: 'Golpes',
  steps: [{ clip: 'Sword_Regular_Combo', speed: 1.08, ease: 0.18 }],
  trail: [[0.1, 2.0]],
  bursts: [[1.55, 'poeira']],
  face: fierce(1.2, 1.8),
  yaw: -0.5,
};
const BLADE_DASH: Gesture = {
  label: 'Investida',
  steps: [{ clip: 'Sword_Dash', ease: 0.15 }],
  trail: [[0.35, 1.2]],
  bursts: [[0.55, 'poeira']],
  face: fierce(0.4, 0.9),
  yaw: -0.6,
};
const FURY: Gesture = {
  label: 'Fúria',
  steps: [{ clip: 'Sword_Heavy_Combo', speed: 1.05, ease: 0.2 }],
  trail: [[0.2, 3.2]],
  bursts: [[2.65, 'poeira']],
  face: fierce(2.1, 2.8),
  yaw: -0.5,
};
const BLOCK: Gesture = {
  label: 'Escudo',
  steps: [
    { clip: 'Idle_Shield_Loop', until: 0.7, ease: 0.2, aims: { 'arma.L': GUARD } },
    { clip: 'Shield_OneShot', ease: 0.12, aims: { 'arma.L': GUARD } },
  ],
  bursts: [[1.0, 'poeira']],
  face: fierce(0.8, 1.2),
  yaw: -0.25,
};
const CAST: Gesture = {
  label: 'Lançar',
  steps: [
    { clip: 'Spell_Simple_Enter', ease: 0.2 },
    { clip: 'Spell_Simple_Idle_Loop', until: 0.5, ease: 0.1 },
    { clip: 'Spell_Simple_Shoot', ease: 0.05 },
    { clip: 'Spell_Simple_Exit', ease: 0.1 },
  ],
  bursts: [[1.2, 'tiro']],
  face: fierce(1.0, 1.4),
};
const SUMMON: Gesture = {
  label: 'Invocar',
  steps: [
    { clip: 'Spell_Simple_Enter', speed: 0.8, ease: 0.3 },
    { clip: 'Spell_Simple_Idle_Loop', until: 1.8, ease: 0.1 },
    { clip: 'Spell_Simple_Exit', speed: 0.7, ease: 0.1 },
  ],
  face: (time) => ({ sorriso: swell(0.2, 0.6, 1.8, 2.4, time) }),
};
const SHOOT: Gesture = {
  label: 'Atirar',
  steps: [
    gun('Pistol_Idle_Loop', AHEAD, { until: 0.45, ease: 0.28 }),
    shot(0.05),
    shot(),
    gun('Pistol_Idle_Loop', AHEAD, { until: 0.5, ease: 0.12 }),
  ],
  bursts: [
    [0.47, 'tiro'],
    [0.81, 'tiro'],
  ],
  face: () => ({ raiva: 0.6 }),
};
const THROW: Gesture = {
  label: 'Arremessar',
  steps: [{ clip: 'OverhandThrow', speed: 1.05, ease: 0.18 }],
  trail: [[0.3, 0.8]],
  face: fierce(0.5, 0.8),
  yaw: -0.4,
};
const CHEER: Gesture = {
  label: 'Comemorar',
  steps: [{ clip: 'Yes', until: 2.2, ease: 0.25 }],
  face: () => ({ sorriso: 1 }),
};
const POSE: Gesture = {
  label: 'Provocar',
  steps: [{ clip: 'Idle_FoldArms_Loop', until: 2.45, ease: 0.4 }],
  face: (time) => ({ sorriso: 0.7 * rise(0.2, 0.6, time), desdem: 0.4 }),
};

type Way = Pick<Role, 'idle' | 'acts'> & Partial<Role>;
const STAND: Step = { clip: 'Idle_Loop', stand: 0.45 };
const right = (step: Step, aim: Aim): Step => ({ ...step, aims: { 'arma.R': aim } });

/** O jeito de cada tipo de arma na mão principal. */
const WAYS: Record<Hold, Way> = {
  lamina: {
    idle: right(STAND, POINTED),
    acts: { golpe: BLADE_COMBO, segundo: BLADE_DASH, terceiro: FURY },
  },
  pesada: {
    idle: right(STAND, RESTING),
    acts: { golpe: { ...FURY, label: 'Golpes' }, segundo: BLADE_DASH, terceiro: BLADE_COMBO },
  },
  haste: {
    idle: right(STAND, STANDING),
    planted: true,
    acts: { golpe: BLADE_COMBO, segundo: BLADE_DASH, terceiro: FURY },
  },
  arco: {
    idle: right(STAND, BOW),
    acts: {
      golpe: { ...SHOOT, steps: SHOOT.steps.map((step) => right(step, BOW)) },
      segundo: JUMP,
      terceiro: RUN,
    },
  },
  tiro: {
    idle: right(STAND, CARRIED),
    acts: {
      golpe: SHOOT,
      segundo: {
        label: 'Rolar',
        steps: [
          { clip: 'Roll', speed: 1.15, ease: 0.12 },
          gun('Pistol_Idle_Loop', AHEAD, { until: 0.2, ease: 0.2 }),
          shot(0.05),
          gun('Pistol_Idle_Loop', AHEAD, { until: 0.4, ease: 0.12 }),
        ],
        bursts: [
          [0.55, 'poeira'],
          [1.5, 'tiro'],
        ],
        face: () => ({ raiva: 0.6 }),
      },
      terceiro: RUN,
    },
  },
  magia: {
    idle: right(STAND, WAND),
    acts: { golpe: CAST, segundo: SUMMON, terceiro: JUMP },
  },
  leve: { idle: STAND, acts: { golpe: THROW, segundo: JUMP, terceiro: DANCE } },
  escudo: { idle: STAND, acts: { golpe: BLOCK, segundo: RUN, terceiro: JUMP } },
  objeto: {
    idle: { ...STAND, carry: { L: 0.95 } },
    acts: { golpe: CHEER, segundo: RUN, terceiro: DANCE },
  },
};
const JEITOS: Record<NonNullable<HandSheet['jeito']>, Partial<Way>> = {
  beber: {
    acts: {
      golpe: {
        label: 'Beber',
        steps: [{ clip: 'Consume', ease: 0.25 }],
        face: (time) => ({ sorriso: rise(0.9, 1.3, time) }),
      },
      segundo: CHEER,
      terceiro: DANCE,
    },
  },
  falar: {
    idle: { ...STAND, carry: { R: 1.35 } },
    acts: {
      golpe: {
        label: 'Cantar',
        steps: loop('Idle_Talking_Loop', 1),
        face: (time) => ({ grito: 0.35 + 0.35 * sin(time * 9), sorriso: 0.6 }),
      },
      segundo: CHEER,
      terceiro: DANCE,
    },
  },
  erguer: { idle: { ...STAND, carry: { L: 1.15 } } },
  tocar: {
    idle: right(STAND, HUNG),
    acts: { golpe: { ...DANCE, label: 'Tocar' }, segundo: JUMP, terceiro: CHEER },
  },
  lampiao: {
    idle: { ...STAND, carry: { R: 0.8 } },
    acts: { golpe: { ...SUMMON, label: 'Iluminar' }, segundo: RUN, terceiro: JUMP },
  },
  telefone: { acts: { golpe: POSE, segundo: CHEER, terceiro: DANCE } },
};

/** O papel de quem segura estas peças. A mão principal manda; a outra só acrescenta a guarda do escudo. */
export function roleFor(hands: readonly HandSheet[]): Role {
  const main = hands.find(({ lado }) => lado === 'R');
  const other = hands.find(({ lado }) => lado === 'L');
  const lead = main ?? other;
  if (!lead) return NEWCOMER;
  const way: Way = { ...WAYS[lead.tipo], ...(lead.jeito && JEITOS[lead.jeito]) };
  const long = lead.chao === true;
  let idle = long ? right(STAND, STANDING) : way.idle;
  if (lead.reto || lead.lado === 'L') idle = { ...idle, aims: {} };
  // O que está na outra mão também aparece à frente do corpo; só o escudo tem lugar próprio.
  if (other && other.tipo !== 'escudo' && idle.carry?.L === undefined)
    idle = { ...idle, carry: { ...idle.carry, L: 0.9 } };
  const shield = other?.tipo === 'escudo';
  if (shield) idle = { ...idle, aims: { ...idle.aims, 'arma.L': SIDE_GUARD } };
  const acts = shield && main ? { ...way.acts, segundo: BLOCK } : way.acts;
  return {
    grips: '',
    hands: 0.3,
    alive: calm,
    face: kindly,
    blink: 3.6,
    ...way,
    idle,
    acts,
    planted: long || way.planted === true,
    fists: Object.fromEntries(hands.map(({ lado, aperto }) => [lado, aperto])),
  };
}

/** Os gestos que a pessoa pode pedir, na ordem dos botões. */
export const actsOf = (role: Role) => ACTS.map((act) => ({ act, label: role.acts[act].label }));
