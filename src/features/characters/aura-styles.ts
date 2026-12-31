import type { ClosedSkin, Showpiece } from '../../domain/characters/catalog';
import { closedSkin, showpiece, type CharacterLook } from '../../domain/characters/look';
import type { Flow } from '../../shared/fx/flow';
import type { ParticleName } from '../../shared/fx/particles';

interface AuraStyle {
  /** Clarão atrás do personagem e luz no chão, em `r g b`. */
  glow: string;
  floor: string;
  /** O corpo do efeito: atrás da pessoa e, mais baixo, na frente dela (ADR-119). */
  flows: readonly Flow[];
  /** O que voa solto. */
  particles: readonly { kind: ParticleName; amount: number; size: number }[];
}

/** Skins de herói e vilão que têm efeito próprio, vestidas por inteiro. */
const OWN = ['mareante', 'carmesim', 'veu'] as const;
/** Efeito escolhido ou, sem um, o da lendária, skin de festa, herói ou vilão (ADR-106, 107 e 120). */
export type AuraKind =
  NonNullable<CharacterLook['aura']> | Showpiece | ClosedSkin | (typeof OWN)[number];
/** Quanto do efeito aparece: só um clarão, com poucas partículas, ou inteiro. */
export type AuraGrade = 'rara' | 'epica' | 'lendaria';

/**
 * O efeito que acompanha esta aparência. Os personagens prontos ficam só com a luz e poucas partículas: nada passa na
 * frente do modelo, e os golpes já soltam os próprios efeitos (ADR-121).
 */
export function auraOf(look: CharacterLook): { kind: AuraKind; grade: AuraGrade } | null {
  const own =
    look.aura ??
    showpiece(look) ??
    (look.outfit === look.hat ? OWN.find((name) => name === look.outfit) : undefined);
  if (own) return { kind: own, grade: 'lendaria' };
  const closed = closedSkin(look);
  return closed && { kind: closed, grade: 'epica' };
}

export const AURA_STYLES: Record<AuraKind, AuraStyle> = {
  cabra: {
    glow: '232 74 40',
    floor: '255 206 110',
    flows: [
      { kind: 'fogo', colors: ['#7a0d12', '#e8362a', '#ffc53a'], behind: true },
      { kind: 'fogo', colors: ['#7a0d12', '#e8362a', '#ffc53a'], behind: false },
      { kind: 'simbolo', colors: ['#5a0a1a', '#c8402a', '#ffd98a'], behind: true },
      { kind: 'simbolo', colors: ['#5a0a1a', '#c8402a', '#ffd98a'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 1.2, size: 1 }],
  },
  natal: {
    glow: '120 200 245',
    floor: '236 249 255',
    flows: [
      { kind: 'vento', colors: ['#2a6fa8', '#9fdcff', '#ffffff'], behind: true },
      { kind: 'vento', colors: ['#2a6fa8', '#9fdcff', '#ffffff'], behind: false },
    ],
    particles: [
      { kind: 'neve', amount: 1.6, size: 1.4 },
      { kind: 'brilho', amount: 0.8, size: 0.9 },
    ],
  },
  frevo: {
    glow: '255 190 60',
    floor: '255 236 150',
    flows: [
      { kind: 'simbolo', colors: ['#a8200f', '#ffb01e', '#fff0a0'], behind: true },
      { kind: 'simbolo', colors: ['#a8200f', '#ffb01e', '#fff0a0'], behind: false },
    ],
    particles: [{ kind: 'confete', amount: 1.5, size: 1.2 }],
  },
  toca: {
    glow: '255 172 206',
    floor: '214 250 214',
    flows: [
      { kind: 'vento', colors: ['#b0487a', '#ff9ec4', '#fff0f6'], behind: true },
      { kind: 'vento', colors: ['#b0487a', '#ff9ec4', '#fff0f6'], behind: false },
    ],
    particles: [{ kind: 'petala', amount: 1.1, size: 1.2 }],
  },
  arraial: {
    glow: '255 138 48',
    floor: '255 200 100',
    flows: [
      { kind: 'fogo', colors: ['#8f1408', '#ff5a12', '#ffc53a'], behind: true },
      { kind: 'fogo', colors: ['#8f1408', '#ff5a12', '#ffc53a'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 2, size: 1.2 }],
  },
  ventos: {
    glow: '56 190 150',
    floor: '180 246 200',
    flows: [
      { kind: 'vento', colors: ['#1d7a62', '#6fe6c2', '#e2fff4'], behind: true },
      { kind: 'vento', colors: ['#1d7a62', '#6fe6c2', '#e2fff4'], behind: false },
    ],
    particles: [{ kind: 'folha', amount: 1.5, size: 1.3 }],
  },
  papelao: {
    glow: '110 190 255',
    floor: '255 232 150',
    flows: [
      { kind: 'simbolo', colors: ['#1f5fa8', '#6ebeff', '#fff3b8'], behind: true },
      { kind: 'simbolo', colors: ['#1f5fa8', '#6ebeff', '#fff3b8'], behind: false },
    ],
    particles: [
      { kind: 'aviao', amount: 0.7, size: 1.1 },
      { kind: 'confete', amount: 0.6, size: 1 },
    ],
  },
  lanterna: {
    glow: '150 84 214',
    floor: '255 160 60',
    flows: [
      { kind: 'sombra', colors: ['#2a0b3f', '#b04cff', '#ffb35c'], behind: true },
      { kind: 'sombra', colors: ['#2a0b3f', '#b04cff', '#ffb35c'], behind: false },
    ],
    particles: [
      { kind: 'morcego', amount: 1, size: 1.2 },
      { kind: 'fagulha', amount: 0.6, size: 1 },
    ],
  },
  avioes: {
    glow: '126 200 255',
    floor: '255 240 178',
    flows: [
      { kind: 'vento', colors: ['#2a6fa8', '#8fd3ff', '#ffffff'], behind: true },
      { kind: 'vento', colors: ['#2a6fa8', '#8fd3ff', '#ffffff'], behind: false },
    ],
    particles: [{ kind: 'aviao', amount: 1, size: 1.4 }],
  },
  corsario: {
    glow: '44 190 190',
    floor: '140 245 232',
    flows: [
      { kind: 'agua', colors: ['#064a58', '#1fb3b0', '#a8fff2'], behind: true },
      { kind: 'agua', colors: ['#064a58', '#1fb3b0', '#a8fff2'], behind: false },
    ],
    particles: [{ kind: 'bolha', amount: 0.7, size: 1 }],
  },
  ceifador: {
    glow: '120 84 40',
    floor: '255 206 128',
    flows: [
      { kind: 'sombra', colors: ['#1c1206', '#c98a2c', '#ffdf9a'], behind: true },
      { kind: 'sombra', colors: ['#1c1206', '#c98a2c', '#ffdf9a'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 1.2, size: 0.8 }],
  },
  monge: {
    glow: '255 188 70',
    floor: '255 226 150',
    flows: [
      { kind: 'energia', colors: ['#8a4a00', '#ffae1e', '#fff0a0'], behind: true, power: 0.85 },
      { kind: 'energia', colors: ['#8a4a00', '#ffae1e', '#fff0a0'], behind: false },
      { kind: 'simbolo', colors: ['#8a4a00', '#ffb01e', '#fff0a0'], behind: true },
      { kind: 'simbolo', colors: ['#8a4a00', '#ffb01e', '#fff0a0'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 1, size: 1 }],
  },
  estelar: {
    glow: '96 132 220',
    floor: '255 222 140',
    flows: [
      { kind: 'simbolo', colors: ['#16246a', '#6a8cff', '#ffe9a8'], behind: true },
      { kind: 'simbolo', colors: ['#16246a', '#6a8cff', '#ffe9a8'], behind: false },
      { kind: 'nevoa', colors: ['#0c1440', '#3a55c8', '#b8c8ff'], behind: true },
    ],
    particles: [{ kind: 'brilho', amount: 1.6, size: 0.9 }],
  },
  tempestade: {
    glow: '104 130 176',
    floor: '176 208 244',
    flows: [
      { kind: 'nevoa', colors: ['#141c2c', '#4c5f86', '#a9bedf'], behind: true },
      { kind: 'vento', colors: ['#33486c', '#8fa9d6', '#e6f0ff'], behind: true },
      { kind: 'vento', colors: ['#33486c', '#8fa9d6', '#e6f0ff'], behind: false },
      { kind: 'raio', colors: ['#123a9a', '#6aa2ff', '#e2f0ff'], behind: true },
    ],
    particles: [],
  },
  trovao: {
    glow: '92 146 220',
    floor: '190 224 255',
    flows: [
      { kind: 'raio', colors: ['#123a9a', '#3f8cff', '#d6ecff'], behind: true },
      { kind: 'raio', colors: ['#123a9a', '#3f8cff', '#d6ecff'], behind: false },
      { kind: 'simbolo', colors: ['#123a9a', '#3f8cff', '#d6ecff'], behind: true },
      { kind: 'simbolo', colors: ['#123a9a', '#3f8cff', '#d6ecff'], behind: false },
    ],
    particles: [],
  },
  neve: {
    glow: '140 212 255',
    floor: '236 249 255',
    flows: [
      { kind: 'vento', colors: ['#2a6fa8', '#9fdcff', '#ffffff'], behind: true },
      { kind: 'vento', colors: ['#2a6fa8', '#9fdcff', '#ffffff'], behind: false },
      { kind: 'nevoa', colors: ['#23506e', '#8fcbea', '#f2fbff'], behind: true, power: 0.8 },
      { kind: 'nevoa', colors: ['#23506e', '#8fcbea', '#f2fbff'], behind: false, power: 0.8 },
    ],
    particles: [{ kind: 'neve', amount: 1.8, size: 1.5 }],
  },
  vento: {
    glow: '150 235 214',
    floor: '196 255 236',
    flows: [
      { kind: 'vento', colors: ['#1d7a62', '#6fe6c2', '#e2fff4'], behind: true },
      { kind: 'vento', colors: ['#1d7a62', '#6fe6c2', '#e2fff4'], behind: false },
    ],
    particles: [],
  },
  petalas: {
    glow: '255 158 196',
    floor: '255 214 230',
    flows: [
      { kind: 'vento', colors: ['#a83a6a', '#ff9ec4', '#fff0f6'], behind: true },
      { kind: 'vento', colors: ['#a83a6a', '#ff9ec4', '#fff0f6'], behind: false },
    ],
    particles: [{ kind: 'petala', amount: 1.6, size: 1.4 }],
  },
  ondas: {
    glow: '70 190 235',
    floor: '150 232 255',
    flows: [
      { kind: 'agua', colors: ['#0b3f8c', '#2f9be8', '#a8ecff'], behind: true },
      { kind: 'agua', colors: ['#0b3f8c', '#2f9be8', '#a8ecff'], behind: false },
    ],
    particles: [{ kind: 'bolha', amount: 0.8, size: 1.2 }],
  },
  engrenagens: {
    glow: '226 158 80',
    floor: '255 206 132',
    flows: [
      { kind: 'simbolo', colors: ['#6a3a10', '#e29a4a', '#ffe0a0'], behind: true },
      { kind: 'simbolo', colors: ['#6a3a10', '#e29a4a', '#ffe0a0'], behind: false },
    ],
    particles: [
      { kind: 'engrenagem', amount: 1, size: 1.7 },
      { kind: 'fagulha', amount: 0.6, size: 1 },
    ],
  },
  nevoa: {
    glow: '118 84 178',
    floor: '92 66 140',
    flows: [
      { kind: 'sombra', colors: ['#1a0b3a', '#6a3cff', '#b99bff'], behind: true },
      { kind: 'sombra', colors: ['#1a0b3a', '#6a3cff', '#b99bff'], behind: false },
    ],
    particles: [],
  },
  chamas: {
    glow: '255 118 40',
    floor: '255 176 70',
    flows: [
      { kind: 'fogo', colors: ['#8f1408', '#ff5a12', '#ffc53a'], behind: true },
      { kind: 'fogo', colors: ['#8f1408', '#ff5a12', '#ffc53a'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 1, size: 1 }],
  },
  raios: {
    glow: '80 150 255',
    floor: '160 208 255',
    flows: [
      { kind: 'raio', colors: ['#123a9a', '#3f8cff', '#bfe4ff'], behind: true },
      { kind: 'raio', colors: ['#123a9a', '#3f8cff', '#bfe4ff'], behind: false },
    ],
    particles: [],
  },
  dourada: {
    glow: '255 200 80',
    floor: '255 226 140',
    flows: [
      { kind: 'energia', colors: ['#a35a00', '#ffb01e', '#fff0a0'], behind: true },
      { kind: 'energia', colors: ['#a35a00', '#ffb01e', '#fff0a0'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 1.2, size: 1.2 }],
  },
  mareante: {
    glow: '47 155 232',
    floor: '168 236 255',
    flows: [
      { kind: 'agua', colors: ['#0b3f8c', '#2f9be8', '#a8ecff'], behind: true },
      { kind: 'agua', colors: ['#0b3f8c', '#2f9be8', '#a8ecff'], behind: false },
    ],
    particles: [{ kind: 'bolha', amount: 0.4, size: 0.9 }],
  },
  relampago: {
    glow: '79 224 255',
    floor: '190 244 255',
    flows: [],
    particles: [{ kind: 'raio', amount: 0.6, size: 0.9 }],
  },
  alvorada: {
    glow: '255 200 80',
    floor: '255 236 170',
    flows: [],
    particles: [{ kind: 'fagulha', amount: 1, size: 1 }],
  },
  rastreadora: {
    glow: '96 226 206',
    floor: '200 150 255',
    flows: [],
    particles: [{ kind: 'brilho', amount: 0.8, size: 0.8 }],
  },
  carmesim: {
    glow: '220 30 50',
    floor: '255 90 90',
    flows: [
      { kind: 'fogo', colors: ['#1c0206', '#c2101f', '#ff5a4a'], behind: true },
      { kind: 'fogo', colors: ['#1c0206', '#c2101f', '#ff5a4a'], behind: false },
    ],
    particles: [{ kind: 'fagulha', amount: 0.7, size: 0.9 }],
  },
  veu: {
    glow: '150 90 230',
    floor: '200 170 255',
    flows: [
      { kind: 'sombra', colors: ['#1d0a36', '#8a4cff', '#d9c2ff'], behind: true },
      { kind: 'sombra', colors: ['#1d0a36', '#8a4cff', '#d9c2ff'], behind: false },
      { kind: 'simbolo', colors: ['#2a0f52', '#8a4cff', '#d9c2ff'], behind: true },
      { kind: 'simbolo', colors: ['#2a0f52', '#8a4cff', '#d9c2ff'], behind: false },
    ],
    particles: [],
  },
  vazio: {
    glow: '176 40 48',
    floor: '226 205 170',
    flows: [],
    particles: [{ kind: 'fagulha', amount: 0.6, size: 1 }],
  },
};
