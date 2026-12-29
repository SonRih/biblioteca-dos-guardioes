import type { Showpiece } from '../../domain/characters/catalog';
import type { CharacterLook } from '../../domain/characters/look';
import type { ParticleName } from '../../shared/fx/particles';

interface AuraStyle {
  /** Clarão atrás do personagem e luz no chão, em `r g b`. */
  glow: string;
  floor: string;
  strength?: number;
  particles: readonly { kind: ParticleName; amount: number; size: number; behind?: boolean }[];
}

/** Efeito escolhido ou, sem um, o da lendária ou skin de festa vestida por inteiro (ADR-106 e 107). */
export type AuraKind = NonNullable<CharacterLook['aura']> | Showpiece;

export const AURA_STYLES: Record<AuraKind, AuraStyle> = {
  cabra: {
    glow: '232 74 40',
    floor: '255 206 110',
    particles: [
      { kind: 'fagulha', amount: 1.4, size: 1.1 },
      { kind: 'brilho', amount: 0.8, size: 0.8, behind: true },
    ],
  },
  natal: {
    glow: '120 200 245',
    floor: '236 249 255',
    particles: [
      { kind: 'neve', amount: 1.4, size: 1.4 },
      { kind: 'brilho', amount: 1.1, size: 0.9, behind: true },
    ],
  },
  frevo: {
    glow: '255 190 60',
    floor: '255 236 150',
    particles: [{ kind: 'confete', amount: 1.5, size: 1.2 }],
  },
  toca: {
    glow: '255 172 206',
    floor: '214 250 214',
    particles: [
      { kind: 'petala', amount: 1.1, size: 1.2 },
      { kind: 'brilho', amount: 0.7, size: 0.8, behind: true },
    ],
  },
  arraial: {
    glow: '255 138 48',
    floor: '255 200 100',
    particles: [
      { kind: 'fagulha', amount: 2.4, size: 1.3 },
      { kind: 'chama', amount: 0.6, size: 1.1, behind: true },
    ],
  },
  ventos: {
    glow: '56 190 150',
    floor: '180 246 200',
    particles: [
      { kind: 'vento', amount: 0.6, size: 1.1, behind: true },
      { kind: 'folha', amount: 1.5, size: 1.3 },
    ],
  },
  papelao: {
    glow: '110 190 255',
    floor: '255 232 150',
    particles: [
      { kind: 'aviao', amount: 0.7, size: 1.1 },
      { kind: 'confete', amount: 0.6, size: 1, behind: true },
    ],
  },
  lanterna: {
    glow: '150 84 214',
    floor: '255 160 60',
    particles: [
      { kind: 'nevoa', amount: 0.9, size: 1.7, behind: true },
      { kind: 'morcego', amount: 1, size: 1.2, behind: true },
      { kind: 'fagulha', amount: 0.8, size: 1 },
    ],
  },
  avioes: {
    glow: '126 200 255',
    floor: '255 240 178',
    strength: 0.8,
    particles: [
      { kind: 'aviao', amount: 0.9, size: 1.5, behind: true },
      { kind: 'aviao', amount: 0.5, size: 1.3 },
    ],
  },
  corsario: {
    glow: '44 190 190',
    floor: '140 245 232',
    particles: [
      { kind: 'bolha', amount: 1.1, size: 1.1 },
      { kind: 'brilho', amount: 0.7, size: 0.6, behind: true },
    ],
  },
  ceifador: {
    glow: '120 84 40',
    floor: '255 206 128',
    strength: 0.8,
    particles: [{ kind: 'fagulha', amount: 1.6, size: 0.8 }],
  },
  monge: {
    glow: '255 188 70',
    floor: '255 226 150',
    particles: [
      { kind: 'fagulha', amount: 1.2, size: 1.1 },
      { kind: 'brilho', amount: 0.6, size: 0.8 },
    ],
  },
  estelar: {
    glow: '96 132 220',
    floor: '255 222 140',
    particles: [{ kind: 'brilho', amount: 1.6, size: 0.8 }],
  },
  tempestade: {
    glow: '104 130 176',
    floor: '176 208 244',
    particles: [
      { kind: 'vento', amount: 0.7, size: 1.1, behind: true },
      { kind: 'raio', amount: 0.4, size: 1.1, behind: true },
    ],
  },
  trovao: {
    glow: '92 146 220',
    floor: '190 224 255',
    particles: [
      { kind: 'raio', amount: 0.8, size: 1.5, behind: true },
      { kind: 'raio', amount: 0.25, size: 1.1 },
    ],
  },
  neve: {
    glow: '140 212 255',
    floor: '236 249 255',
    particles: [
      { kind: 'neve', amount: 2.6, size: 1.7 },
      { kind: 'brilho', amount: 0.9, size: 0.8 },
    ],
  },
  vento: {
    glow: '150 235 214',
    floor: '196 255 236',
    strength: 0.6,
    particles: [
      { kind: 'vento', amount: 0.8, size: 1.2, behind: true },
      { kind: 'vento', amount: 0.4, size: 1 },
    ],
  },
  petalas: {
    glow: '255 158 196',
    floor: '255 214 230',
    particles: [{ kind: 'petala', amount: 1.6, size: 1.5 }],
  },
  ondas: {
    glow: '70 190 235',
    floor: '150 232 255',
    particles: [{ kind: 'bolha', amount: 1.5, size: 1.6 }],
  },
  engrenagens: {
    glow: '226 158 80',
    floor: '255 206 132',
    particles: [
      { kind: 'engrenagem', amount: 1, size: 1.7, behind: true },
      { kind: 'fagulha', amount: 0.6, size: 1 },
    ],
  },
  nevoa: {
    glow: '118 84 178',
    floor: '92 66 140',
    particles: [
      { kind: 'nevoa', amount: 1.4, size: 2.2, behind: true },
      { kind: 'nevoa', amount: 0.5, size: 1.5 },
    ],
  },
  chamas: {
    glow: '255 118 40',
    floor: '255 176 70',
    particles: [
      { kind: 'chama', amount: 2.6, size: 2, behind: true },
      { kind: 'fagulha', amount: 1, size: 1 },
    ],
  },
  raios: {
    glow: '80 150 255',
    floor: '160 208 255',
    particles: [
      { kind: 'raio', amount: 1, size: 1.8, behind: true },
      { kind: 'raio', amount: 0.4, size: 1.3 },
    ],
  },
  dourada: {
    glow: '255 200 80',
    floor: '255 226 140',
    particles: [
      { kind: 'fagulha', amount: 2.4, size: 1.5 },
      { kind: 'brilho', amount: 1, size: 0.9 },
    ],
  },
};
