import type { BufferAttribute } from 'three';

import type { BROWS, EYES, MOUTHS, Value } from '../../../domain/characters/catalog';
import { given } from './dado';

/**
 * As feições (ADR-122): um rosto só, moldado na hora. Cada escolha junta formas gravadas no modelo com empurrões macios em
 * volta dos olhos, das sobrancelhas e do queixo; o que é desenhado na pele fica em `marcas.ts`.
 */

export type EyeName = Value<typeof EYES>;
export type BrowName = Value<typeof BROWS>;
export type MouthName = Value<typeof MOUTHS>;
type Mix = Partial<Record<string, number>>;

export interface EyeShape {
  /** Tamanho do olho inteiro, altura da abertura, e quanto o canto de fora sobe. */
  size?: number;
  tall?: number;
  tilt?: number;
  /** Quanto o cílio de fora se alonga. */
  lashes?: number;
  shapes?: Mix;
  /** Só um dos olhos recebe `shapes`. */
  single?: boolean;
  pupil?: 'fenda' | 'estrela' | 'coracao';
  glow?: boolean;
  /** Um olho de cada cor. */
  odd?: boolean;
  /** Já está fechado: não pisca. */
  shut?: boolean;
}
export const EYE_SHAPES: Record<EyeName, EyeShape> = {
  gota: { size: 1.08, tall: 1.12, shapes: { o_susto: 0.25 } },
  anime: { size: 1.2, tall: 1.14, shapes: { o_susto: 0.35 } },
  serio: { tall: 0.94, tilt: 0.05, shapes: { o_bravo: 0.35 } },
  cilios: { size: 1.12, tall: 1.08, tilt: 0.06, lashes: 1 },
  piscada: { size: 1.06, shapes: { o_fecha: 1 }, single: true },
  fechados: { shapes: { o_feliz: 1 }, shut: true },
  sono: { tall: 0.92, tilt: -0.05, shapes: { piscar: 0.42, o_triste: 0.4 } },
  felino: { size: 1.08, tall: 1.02, tilt: 0.16, pupil: 'fenda' },
  coracao: { size: 1.14, tall: 1.12, shapes: { o_susto: 0.3 }, pupil: 'coracao' },
  puxados: { size: 1.02, tall: 0.86, tilt: 0.17 },
  bravos: { tall: 0.96, shapes: { o_bravo: 1 } },
  estrela: { size: 1.14, tall: 1.12, shapes: { o_susto: 0.3 }, pupil: 'estrela' },
  duplo: { size: 1.06, tall: 1.06, odd: true },
  afiados: { size: 1.02, tall: 0.84, tilt: 0.12, shapes: { o_bravo: 0.55 } },
  acesos: { tall: 0.96, tilt: 0.06, shapes: { o_bravo: 0.4 }, glow: true },
};

type Spot = readonly [number, number];
export interface BrowShape {
  /** Do lado do nariz à ponta de fora, passando pelo alto, no lado esquerdo do personagem. */
  line: readonly [Spot, Spot, Spot];
  /** Grossura no começo, no meio e na ponta. */
  thick: readonly [number, number, number];
  shapes?: Mix;
  /** Quanto cada lado sobe, quando não são iguais. */
  uneven?: number;
  /** Um corte na ponta de fora. */
  cut?: boolean;
  /** Se encontram no meio. */
  joined?: boolean;
}
export const BROW_SHAPES: Record<BrowName, BrowShape> = {
  arco: {
    line: [
      [0.03, 2.812],
      [0.08, 2.83],
      [0.122, 2.816],
    ],
    thick: [0.0085, 0.0085, 0.002],
  },
  reta: {
    line: [
      [0.03, 2.816],
      [0.078, 2.821],
      [0.123, 2.82],
    ],
    thick: [0.0095, 0.0095, 0.0045],
  },
  brava: {
    line: [
      [0.027, 2.8],
      [0.082, 2.826],
      [0.124, 2.832],
    ],
    thick: [0.0105, 0.0105, 0.002],
  },
  grossa: {
    line: [
      [0.028, 2.812],
      [0.08, 2.831],
      [0.125, 2.815],
    ],
    thick: [0.0165, 0.0165, 0.005],
  },
  fina: {
    line: [
      [0.034, 2.818],
      [0.084, 2.838],
      [0.122, 2.82],
    ],
    thick: [0.0035, 0.0045, 0.001],
  },
  triste: {
    line: [
      [0.032, 2.834],
      [0.078, 2.826],
      [0.12, 2.806],
    ],
    thick: [0.0085, 0.008, 0.002],
  },
  torta: {
    line: [
      [0.03, 2.808],
      [0.082, 2.826],
      [0.123, 2.818],
    ],
    thick: [0.0095, 0.0095, 0.002],
    uneven: 0.012,
  },
  cortada: {
    line: [
      [0.029, 2.81],
      [0.082, 2.829],
      [0.125, 2.82],
    ],
    thick: [0.0115, 0.0115, 0.003],
    cut: true,
  },
  arqueada: {
    line: [
      [0.032, 2.81],
      [0.088, 2.846],
      [0.125, 2.814],
    ],
    thick: [0.0085, 0.009, 0.0015],
  },
  unida: {
    line: [
      [0.02, 2.81],
      [0.08, 2.828],
      [0.124, 2.818],
    ],
    thick: [0.0135, 0.013, 0.003],
    joined: true,
  },
};

export interface MouthShape {
  shapes?: Mix;
  /** Só um canto da boca. */
  single?: boolean;
  /** Boca escolhida séria não sorri sozinha: quanto sobra do sorriso do descanso. */
  smile: number;
  extra?: 'lingua' | 'bola' | 'ouro' | 'janela';
}
export const MOUTH_SHAPES: Record<MouthName, MouthShape> = {
  aberta: { shapes: { b_sorriso: 0.95 }, smile: 0.2 },
  sorriso: { shapes: { b_aberta: 0.7 }, smile: 0.4 },
  torta: { shapes: { b_canto: 1.1 }, single: true, smile: 0.15 },
  dentes: { shapes: { b_gargalhada: 0.9 }, smile: 0 },
  seria: { shapes: { b_seria: 0.8 }, smile: 0 },
  surpresa: { shapes: { b_surpresa: 0.9 }, smile: 0 },
  triste: { shapes: { b_triste: 0.9 }, smile: 0 },
  lingua: { shapes: { b_sorriso: 0.8 }, smile: 0, extra: 'lingua' },
  presas: { shapes: { b_sorriso: 0.7, b_presas: 1.5 }, smile: 0 },
  batom: { shapes: { b_aberta: 0.5 }, smile: 0.2 },
  gatinho: { shapes: { b_beijo: 1 }, smile: 0 },
  beijo: { shapes: { b_beijo: 1 }, smile: 0 },
  chiclete: { shapes: { b_beijo: 0.8 }, smile: 0, extra: 'bola' },
  janelinha: { shapes: { b_gargalhada: 0.75 }, smile: 0, extra: 'janela' },
  ouro: { shapes: { b_gargalhada: 0.75 }, smile: 0, extra: 'ouro' },
};

export interface Face {
  eyes: EyeName;
  brows: BrowName;
  mouth: MouthName;
  /** Corpo feminino: rosto um pouco mais fino e olho maior. */
  soft: boolean;
}

/** O meio de cada olho e a altura da sobrancelha, no modelo. */
const EYE = [0.0775, 2.767] as const;
const BROW = 2.82;
/** A faixa em que a sobrancelha é pintada: alta o bastante para a mais grossa. */
export const browHeight = (y: number) => BROW + (y - BROW) * 1.9;
const near = (d: number, full: number, end: number) => {
  const k = Math.min(Math.max((end - d) / (end - full), 0), 1);
  return k * k * (3 - 2 * k);
};

/** Molda uma malha do rosto, no lugar. `part` é o nome dela no modelo; `morphs`, as formas que ela traz. */
export function shapeFace(
  spots: Float32Array,
  part: string,
  morphs: readonly { name: string; at: BufferAttribute }[],
  { eyes, mouth, soft }: Face,
) {
  const [eye, lips] = [EYE_SHAPES[eyes], MOUTH_SHAPES[mouth]];
  const mixes: [Mix | undefined, boolean | undefined][] = [
    [eye.shapes, eye.single],
    [lips.shapes, lips.single],
  ];
  const count = spots.length / 3;
  const base = spots.slice();
  for (const [mix, single] of mixes)
    for (const [name, weight = 0] of Object.entries(mix ?? {})) {
      const at = morphs.find((item) => item.name === name)?.at;
      if (!at) continue;
      for (let i = 0; i < count; i += 1) {
        // Meia boca sorri: a passagem é no meio do rosto.
        const share = single && name.startsWith('b_') ? near(-given(base[i * 3]), -0.02, 0.02) : 1;
        for (let k = 0; k < 3; k += 1)
          spots[i * 3 + k] = given(spots[i * 3 + k]) + at.getComponent(i, k) * weight * share;
      }
    }

  const isBrow = part === 'sobrancelha';
  const isIris = part === 'iris' || part === 'brilho' || part === 'pupila';
  const size = (eye.size ?? 1) * (soft ? 1.07 : 1);
  const tall = isIris ? size : size * (eye.tall ?? 1);
  const tilt = (eye.tilt ?? 0) + (soft ? 0.03 : 0);
  for (let i = 0; i < count; i += 1) {
    let [x, y] = [given(spots[i * 3]), given(spots[i * 3 + 1])];
    const z = given(spots[i * 3 + 2]);
    const side = given(base[i * 3]) < 0 ? -1 : 1;
    if (isBrow) {
      // Olho maior empurra a sobrancelha para cima.
      y = browHeight(y) + Math.max(size * (eye.tall ?? 1) - 1, 0) * 0.02;
    } else {
      const [dx, dy] = [x - side * EYE[0], y - EYE[1]];
      // No meio do rosto os dois lados se encontram: ali ninguém se mexe.
      const nose = 1 - near(x * side, 0.014, 0.036);
      const k = isIris ? 1 : near(Math.hypot(dx / 0.062, dy / 0.044), 1.0, 2.0) * nose;
      if (k > 0) {
        const angle = side * tilt;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const [sx, sy] = [dx * size, dy * tall];
        // A íris não se deforma nem gira: só cresce, e acompanha a inclinação do olho.
        const [tx, ty] = isIris ? [sx, sy] : [sx * cos - sy * sin, sx * sin + sy * cos];
        x += (tx - dx) * k;
        y += (ty - dy) * k;
      }
      if (part === 'cilio' && eye.lashes) {
        const out = near(-(dx * side), -0.034, -0.012) * near(-dy, -0.02, 0.01);
        x += side * 0.012 * out * eye.lashes;
        y += 0.01 * out * eye.lashes;
      }
      if (soft && /^rosto|boca/.test(part)) {
        // Queixo e maxilar mais finos, boca um pouco menor.
        const low = near(y, 2.63, 2.76);
        x *= 1 - 0.075 * low;
        if (y < 2.65) y += (2.65 - y) * 0.12;
      }
    }
    spots[i * 3] = x;
    spots[i * 3 + 1] = y;
    spots[i * 3 + 2] = z;
  }
}
