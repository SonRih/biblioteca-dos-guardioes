import { type Grade, IMPACT } from '../aura/chegada';
import type { Shot } from './camera';

/** O que cada entrada faz com o corpo, a luz e a câmera (ADR-124). O tempo conta do começo dela. */
export interface Arrival {
  /** Quanto do corpo já se formou, dos pés (0) à cabeça (1). */
  shown: number;
  /** A que altura do chão ele está. */
  lift: number;
  /** 0 é só o vulto; 1, a luz de sempre; mais que isso, o clarão. */
  light: number;
  /** Quanto a imagem treme. */
  shake: number;
  /** Quanto do efeito de sempre já aparece. */
  power: number;
  /** Onde a câmera está. */
  shot: Shot;
  /** A câmera está em cima da pessoa: a imagem passa das quatro bordas. */
  close: boolean;
}
export const ARRIVAL_LENGTH: Record<Grade, number> = { rara: 1.6, epica: 2.2, lendaria: 5.6 };
/** Quando o gesto começa: a queda da épica e o golpe mais forte da lendária. */
export const ARRIVAL_ACT: Record<Grade, number | null> = { rara: null, epica: 0.2, lendaria: 2.42 };
/** Quando o mascote que chega sozinho faz a graça dele. */
export const PET_ARRIVAL_ACT: Record<Grade, number> = { rara: 1, epica: 0.95, lendaria: 2.9 };

const { min, max, exp, sin } = Math;
const ease = (from: number, to: number, time: number) => {
  const k = min(max((time - from) / (to - from), 0), 1);
  return k * k * (3 - 2 * k);
};
const mix = (a: Shot, b: Shot, k: number): Shot => ({
  high: a.high + (b.high - a.high) * k,
  near: a.near + (b.near - a.near) * k,
  across: a.across + (b.across - a.across) * k,
});
/** De perto, no escuro: das botas ao peito, e do rosto aos olhos. */
export interface Glimpses {
  boots: Shot;
  chest: Shot;
  face: Shot;
  eyes: Shot;
}
const PERSON: Glimpses = {
  boots: { high: 0.55, near: 3.3, across: 0.22 },
  chest: { high: 1.75, near: 2.7, across: 0.08 },
  face: { high: 2.58, near: 3.6, across: -0.22 },
  eyes: { high: 2.64, near: 4.1, across: -0.06 },
};
/** As mesmas quatro num mascote desta altura, a partir de onde ele pisa. */
export const petGlimpses = (tall: number, x: number, y: number): Glimpses => {
  const at = (high: number, near: number, across: number): Shot => ({
    high: y + high * tall,
    near: near / tall,
    across: x + across * tall,
  });
  return {
    boots: at(0.2, 6.6, 0.1),
    chest: at(0.55, 5.2, 0.04),
    face: at(0.68, 6.2, -0.08),
    eyes: at(0.7, 7, -0.02),
  };
};
/** Depois do impacto, treme e assenta. */
const quake = (time: number, hit: number, force: number) =>
  time < hit ? 0 : force * exp(-(time - hit) * 5.5) * sin((time - hit) * 62);

export function arrivalAt(
  grade: Grade,
  time: number,
  whole: Shot,
  { boots, chest, face, eyes } = PERSON,
): Arrival {
  const hit = IMPACT[grade];
  if (grade === 'rara')
    return {
      shown: ease(0.18, 1.0, time),
      lift: 0,
      light: 1 + 0.5 * (1 - ease(0.7, 1.4, time)),
      shake: 0,
      power: ease(0.9, 1.5, time),
      shot: mix({ ...whole, near: whole.near * 1.1 }, whole, ease(0.2, 1.5, time)),
      close: false,
    };
  if (grade === 'epica') {
    const k = min(max((time - 0.2) / (hit - 0.2), 0), 1);
    return {
      shown: time < 0.2 ? 0 : 1,
      lift: 3.4 * (1 - k * k),
      light: time < hit ? 1.25 : 1 + 0.9 * exp(-(time - hit) * 6),
      shake: quake(time, hit, 1),
      power: ease(hit, hit + 0.8, time),
      shot: mix(
        { ...whole, high: whole.high + 0.5, near: whole.near * 0.92 },
        whole,
        ease(0.4, hit + 0.15, time),
      ),
      close: false,
    };
  }
  // No escuro, a câmera sobe das botas ao peito; corta para o rosto; e abre no impacto.
  const dark =
    time < 1.35 ? mix(boots, chest, ease(0, 1.45, time)) : mix(face, eyes, (time - 1.35) / 1.2);
  return {
    shown: 1,
    lift: 0,
    light: time < hit ? 0.02 : 1 + 1.6 * exp(-(time - hit) * 4),
    shake: quake(time, hit, 1.8),
    power: time < hit ? 0.42 * ease(0, 1.2, time) : 1,
    shot:
      time < hit
        ? dark
        : mix({ ...whole, near: whole.near * 1.35 }, whole, 1 - exp(-(time - hit) * 3.4)),
    close: time < hit + 0.08,
  };
}
