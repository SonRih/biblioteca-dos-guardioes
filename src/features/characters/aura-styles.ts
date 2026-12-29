import type { ClosedSkin, Showpiece } from '../../domain/characters/catalog';
import type { CharacterLook } from '../../domain/characters/look';
import type { ParticleName } from '../../shared/fx/particles';

interface AuraStyle {
  /** Clarão atrás do personagem e luz no chão, em `r g b`. */
  glow: string;
  floor: string;
  strength?: number;
  particles: readonly { kind: ParticleName; amount: number; size: number; behind?: boolean }[];
}

/** Efeito escolhido ou, sem um, o da lendária, skin de festa ou personagem pronto (ADR-106, 107 e 120). */
export type AuraKind = NonNullable<CharacterLook['aura']> | Showpiece | ClosedSkin;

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
  mareante: { glow: '47 155 232', floor: '168 236 255', flows: [{ kind: 'agua', colors: ['#0b3f8c', '#2f9be8', '#a8ecff'], behind: true }, { kind: 'agua', colors: ['#0b3f8c', '#2f9be8', '#a8ecff'], behind: false }], particles: [{ kind: 'bolha', amount: 0.4, size: 0.9 }] },
  relampago: { glow: '79 224 255', floor: '190 244 255', flows: [{ kind: 'raio', colors: ['#0f5f8a', '#3fd8ff', '#e2fbff'], behind: true }, { kind: 'raio', colors: ['#0f5f8a', '#3fd8ff', '#e2fbff'], behind: false }], particles: [{ kind: 'fagulha', amount: 0.4, size: 0.8 }] },
  alvorada: { glow: '255 200 80', floor: '255 236 170', flows: [{ kind: 'energia', colors: ['#b86a00', '#ffc23a', '#fff6c8'], behind: true, power: 0.8 }, { kind: 'energia', colors: ['#b86a00', '#ffc23a', '#fff6c8'], behind: false, power: 0.8 }, { kind: 'simbolo', colors: ['#8a5a00', '#ffc23a', '#fff6c8'], behind: true }, { kind: 'simbolo', colors: ['#8a5a00', '#ffc23a', '#fff6c8'], behind: false }], particles: [{ kind: 'fagulha', amount: 1, size: 1 }] },
  carmesim: { glow: '220 30 50', floor: '255 90 90', flows: [{ kind: 'fogo', colors: ['#1c0206', '#c2101f', '#ff5a4a'], behind: true }, { kind: 'fogo', colors: ['#1c0206', '#c2101f', '#ff5a4a'], behind: false }], particles: [{ kind: 'fagulha', amount: 0.7, size: 0.9 }] },
  veu: { glow: '150 90 230', floor: '200 170 255', flows: [{ kind: 'sombra', colors: ['#1d0a36', '#8a4cff', '#d9c2ff'], behind: true }, { kind: 'sombra', colors: ['#1d0a36', '#8a4cff', '#d9c2ff'], behind: false }, { kind: 'simbolo', colors: ['#2a0f52', '#8a4cff', '#d9c2ff'], behind: true }, { kind: 'simbolo', colors: ['#2a0f52', '#8a4cff', '#d9c2ff'], behind: false }], particles: [] },
  vazio: { glow: '70 120 255', floor: '150 190 255', flows: [{ kind: 'sombra', colors: ['#060a24', '#2f62ff', '#a9c8ff'], behind: true }, { kind: 'sombra', colors: ['#060a24', '#2f62ff', '#a9c8ff'], behind: false }, { kind: 'raio', colors: ['#123a9a', '#3f7cff', '#cfe0ff'], behind: true, power: 0.7 }], particles: [] },
};
