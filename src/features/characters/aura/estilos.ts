import { energy, fire, rim } from './campo';
import { circle, cracks, dial, eclipse, pool, puddle, seal, waves } from './discos';
import { bolts, curtain, souls, trails, water, wind } from './fitas';
import type { Colors, Style } from './motor';
import {
  blades,
  cards,
  clockwork,
  crown,
  crystals,
  dice,
  hands,
  planes,
  rocks,
  shoal,
  voxels,
} from './objetos';
import { eyes, loose, mist, smoke } from './soltos';
import {
  bats,
  baubles,
  beads,
  bulbs,
  bunting,
  constellation,
  crescent,
  crests,
  drops,
  drums,
  eggs,
  fireworks,
  galaxy,
  glitch,
  hoop,
  lanterns,
  meteors,
  planets,
  pumpkins,
  streamers,
  sunrise,
  tentacles,
} from './temas';

/**
 * A receita de cada efeito (ADR-124): as camadas, na ordem em que são pintadas. Os livres, que qualquer um veste depois de ganhar;
 * os das épicas, com duas ou três camadas; e os das lendárias e das festas, com um que ninguém mais tem.
 */
const FIRE: Colors = ['#8a1206', '#ff5510', '#ffc53a'];
const GOLD: Colors = ['#8a4a00', '#ffae1e', '#fff0b0'];
const NIGHT: Colors = ['#1a0b3a', '#7a3cff', '#c9a8ff'];
const SPARK: Colors = ['#123a9a', '#3f8cff', '#d6ecff'];
const SEA: Colors = ['#0a3f8c', '#27a6ea', '#b8f4ff'];
const BRASS: Colors = ['#5a2f0c', '#d08a3a', '#ffe2a0'];
const WIND: Colors = ['#1d7a62', '#6fe6c2', '#e2fff4'];
const ICE: Colors = ['#2a6fa8', '#8fd8ff', '#ffffff'];
const PINK: Colors = ['#c23a72', '#ff8fb8', '#fff0f6'];
const SKY: Colors = ['#2a6fa8', '#8fd3ff', '#ffffff'];
const GHOST: Colors = ['#0a3a3a', '#2fe0c0', '#d8fff4'];
const STEEL: Colors = ['#1a2f7a', '#5a8cff', '#e6f0ff'];
const NORTH: Colors = ['#6a2cff', '#22e6a0', '#a8ffd8'];
const SHADE: Colors = ['#2a1030', '#ff7a2a', '#ffe0a8'];
const LEAF: Colors = ['#1d4a1a', '#5fae3a', '#c8e86a'];

/** Brasas que sobem. */
const embers = (colors: Colors, count = 46, size = 0.03) =>
  loose('sobe', 'brasa', colors, count, { p: [1.15, 3.5, 2.5, size], q: [1.1, 0.14, 0.9, 0.4] });
const glints = (colors: Colors, count = 20) =>
  loose('vaga', 'brilho', colors, count, { p: [1.35, 3.2, 3.4, 0.055], q: [0.5, 0.05, 0, 0.4] });
const ashes = (colors: Colors, count = 34) =>
  loose('sobe', 'cinza', colors, count, { p: [1.2, 3.3, 3.8, 0.035], q: [0.9, 0.2, 0, 0], r: [1] });
const rays = (colors: Colors, count = 30) =>
  loose('sobe', 'risco', colors, count, { p: [1.0, 3.8, 0.95, 0.034], q: [0, 0, 3, 0] });
const leaves = (colors: Colors, count = 30) =>
  loose('gira', 'folha', colors, count, {
    p: [1.25, 2.9, 3.4, 0.085],
    q: [3.4, 0.18, 0, 0],
    r: [0.9],
  });
const fall = (
  kind: 'floco' | 'petala' | 'confete' | 'pena' | 'folha',
  colors: Colors,
  count: number,
  size: number,
  lasts = 5.5,
) =>
  loose('cai', kind, colors, count, {
    p: [1.75, 4.1, lasts, size],
    q: [0.7, 0.16, 0, 0],
    r: [kind === 'floco' ? 0 : 0.8],
  });

const FREE = {
  // Os que ele elogiou: o mesmo desenho, agora em volta do corpo de verdade.
  neve: {
    bloom: 0.45,
    layers: [
      mist(ICE),
      wind(ICE, 3, { p: [1.08, 3.1, 0.26, 0.05] }),
      fall('floco', ICE, 110, 0.062),
      rim(ICE, 0.5),
    ],
  },
  vento: {
    bloom: 0.45,
    layers: [
      wind(WIND),
      leaves(['#1d5a3a', '#7fd68a', '#e2ffd0'], 14),
      loose('gira', 'risco', WIND, 16, { p: [1.1, 2.9, 1.2, 0.02], q: [3, 0.1, 3, 0] }),
      rim(WIND, 0.35),
    ],
  },
  petalas: {
    bloom: 0.3,
    layers: [
      wind(['#a83a6a', '#ff9ec4', '#fff0f6']),
      loose('gira', 'petala', PINK, 26, {
        p: [1.2, 2.8, 4.5, 0.08],
        q: [2.4, 0.16, 0, 0],
        r: [0.8],
      }),
      fall('petala', PINK, 54, 0.075, 6),
      rim(PINK, 0.35),
    ],
  },
  ondas: {
    bloom: 0.35,
    layers: [
      puddle(SEA),
      water(SEA),
      shoal(SEA, 9, { p: [1.3, 2.8, 0.11, 0.5], q: [0, 0.1, 9] }),
      loose('gira', 'brasa', SEA, 34, { p: [1.05, 2.8, 1.6, 0.022], q: [1.6, 0.1, 0.8, 0.2] }),
      loose('sobe', 'bolha', SEA, 12, { p: [1.15, 3.0, 4.2, 0.055], q: [0.5, 0.1, 0, 0] }),
      rim(SEA, 0.5),
    ],
  },
  engrenagens: {
    bloom: 0.3,
    layers: [
      ...clockwork(BRASS),
      dial(BRASS),
      hands(BRASS),
      ...crown(BRASS),
      embers(BRASS, 24, 0.025),
      rim(BRASS, 0.5),
    ],
  },
  nevoa: {
    bloom: 0.5,
    layers: [smoke(NIGHT, 70), eyes(NIGHT, 4), ashes(NIGHT), rim(NIGHT, 0.7)],
  },
  chamas: {
    bloom: 0.8,
    layers: [pool(FIRE), fire(FIRE), rim(FIRE, 0.8, { low: 0.6 }), embers(FIRE, 70, 0.035)],
  },
  raios: {
    bloom: 0.9,
    layers: [
      pool(SPARK, { p: [1.2, 0, 0.55, 0.5] }),
      energy(['#0a1f5a', '#2a62ff', '#8fc4ff'], {
        p: [2.6, 0.5, 0.5, 1.3],
        q: [0.62, 0.3, 0.9, 0.2],
        r: [0, 0.3],
      }),
      bolts(SPARK, 11, 0, { p: [1.0, 3.0, 1.5, 0.13] }),
      bolts(SPARK, 8, 1, { p: [1.0, 3.3, 1.1, 0.17] }),
      bolts(SPARK, 9, 2, { p: [1.3, 0, 1.9, 0.09] }),
      rim(SPARK, 1.0, { shake: 0.8 }),
      loose('sobe', 'brasa', SPARK, 30, { p: [1.0, 2.4, 0.9, 0.025], q: [1, 0.2, 2, 0.6] }),
    ],
  },
  dourada: {
    bloom: 0.9,
    layers: [pool(GOLD), waves(GOLD), energy(GOLD), rim(GOLD, 0.9), rays(GOLD, 34), embers(GOLD)],
  },
  avioes: {
    bloom: 0.15,
    layers: [
      wind(SKY, 3, { p: [1.08, 3.1, 0.2, 0.035] }),
      trails(SKY, 6, { p: [1.3, 3.0, 0.09, 0.013], q: [2.6, 0.16, 6, 48], r: [15] }),
      planes(['#ff9ab8', '#7cc6ff', '#ffd35a'], 6, { p: [1.3, 3.0, 0.09, 0.42], q: [0, 0.16, 6] }),
    ],
  },
  fogos: {
    bloom: 0.8,
    layers: [
      ...fireworks(['#ff4f9a', '#3fb4ff', '#ffc93a'], 6),
      ...fireworks(['#5fe08a', '#b98aff', '#fff2c8'], 2, { p: [1.2, 2.5, 0.33, 0.5] }),
      loose('cai', 'brilho', ['#a86a10', '#ffd35a', '#fff8dc'], 40, {
        p: [1.6, 3.6, 4.5, 0.05],
        q: [0.5, 0.1, 0, 0.6],
      }),
      rim(['#a86a10', '#ffd35a', '#fff8dc'], 0.45, { from: [0, 1] }),
    ],
  },
  vagalumes: {
    bloom: 0.9,
    layers: [
      pool(['#2a5a10', '#8adf2a', '#e8ffa0'], { p: [1.3, 0, 0.35, 0.3] }),
      loose('vaga', 'brasa', ['#3a7a10', '#b8ff3a', '#f4ffb0'], 46, {
        p: [1.6, 3.5, 6, 0.085],
        q: [0.35, 0.16, 0, 0.85],
      }),
      fall('folha', LEAF, 12, 0.07, 7),
      rim(['#2a5a10', '#a8f03a', '#f0ffb0'], 0.35),
    ],
  },
  pixels: { bloom: 0.25, layers: [voxels(['#ff3d8b', '#35d8ff', '#ffe14a'], 64)] },
  dados: {
    bloom: 0.25,
    layers: [
      dice(['#3a0f6a', '#8a3cf0', '#ffd98a'], 6),
      glints(['#3a0f6a', '#8a3cf0', '#ffd98a'], 16),
    ],
  },
  cartas: {
    bloom: 0.25,
    layers: [
      cards(['#2a0a3a', '#a0204a', '#ffc85a'], 9),
      glints(['#2a0a3a', '#ff4a7a', '#ffd98a'], 18),
    ],
  },
  almas: {
    bloom: 0.8,
    layers: [
      trails(GHOST, 5, { p: [1.15, 2.8, 0.17, 0.13], q: [1.3, 0.08, 5, 48] }),
      souls(GHOST, 5, { p: [1.15, 2.8, 0.17, 0.13] }),
      mist(GHOST, 20),
      rim(GHOST, 0.5),
    ],
  },
  runas: {
    bloom: 0.7,
    layers: [
      seal(NIGHT),
      circle(NIGHT),
      loose('sobe', 'brilho', NIGHT, 26, { p: [1.2, 3.0, 2.8, 0.07], q: [0.6, 0.05, 0, 0.3] }),
      rim(NIGHT, 0.6),
    ],
  },
  cristais: {
    bloom: 0.35,
    layers: [
      crystals(['#1f5fa8', '#7ad0ff', '#f2fcff'], 17),
      mist(ICE),
      glints(ICE, 18),
      rim(ICE, 0.5, { low: 0.7 }),
    ],
  },
  boreal: {
    bloom: 0.6,
    layers: [
      curtain(NORTH, 3, { p: [1.8, 2.9, 0.6, 0.35] }),
      glints(['#6a2cff', '#22e6a0', '#e8fff6'], 24),
      rim(NORTH, 0.4, { from: [0, 1] }),
    ],
  },
  constelacao: {
    bloom: 0.7,
    layers: [
      pool(['#0c1440', '#3a55c8', '#b8c8ff'], { p: [1.35, 0, 0.5, 0.2] }),
      ...constellation(['#16246a', '#6a8cff', '#ffe9a8']),
      glints(['#16246a', '#8aa4ff', '#ffe9a8'], 34),
      rim(['#16246a', '#6a8cff', '#dfe6ff'], 0.45),
    ],
  },
  laminas: {
    bloom: 0.5,
    layers: [
      pool(STEEL, { p: [1.25, 0, 0.5, 0.2] }),
      blades(STEEL, 9),
      embers(STEEL, 24, 0.022),
      rim(STEEL, 0.5),
    ],
  },
  eclipse: {
    bloom: 0.7,
    layers: [
      eclipse(SHADE),
      rocks(['#3a2a3a', '#ff7a2a', '#ffe0a8'], 9),
      embers(SHADE, 30, 0.022),
      rim(SHADE, 0.8, { from: [0, 1] }),
    ],
  },
  galaxia: {
    bloom: 0.7,
    layers: [
      galaxy(['#2a1470', '#8a5cff', '#ffd9a8']),
      planets(['#3a2a9a', '#e07a4a', '#ffe0a0'], 6),
      glints(['#2a1470', '#a88cff', '#fff0d0'], 34),
      rim(['#2a1470', '#8a5cff', '#e8dcff'], 0.5),
    ],
  },
} satisfies Record<string, Style>;

const BLOOD: Colors = ['#3a0410', '#d8182c', '#ff8a7a'];
const EPIC = {
  cristal: {
    bloom: 0.35,
    layers: [
      crystals(['#1f3f9a', '#5a8cff', '#e8f2ff'], 9, { p: [1.1, 0.7, 0.42], q: [9] }),
      glints(['#1f3f9a', '#7aa4ff', '#ffffff'], 14),
      rim(['#1f3f9a', '#5a8cff', '#e8f2ff'], 0.5, { low: 0.6 }),
    ],
  },
  ciborgue: {
    bloom: 0.7,
    layers: [
      pool(BLOOD, { p: [1.15, 0, 0.6, 0.4] }),
      bolts(BLOOD, 5, 0, { p: [0.95, 2.8, 1.2, 0.08] }),
      glitch(['#3a0410', '#ff3040', '#ffb0a0'], 8),
      rim(BLOOD, 0.7, { shake: 0.7 }),
    ],
  },
  vampiro: {
    bloom: 0.4,
    layers: [
      smoke(['#2a0410', '#a01028', '#ff7a7a'], 30, { p: [1.15, 1.0, 4.6, 0.6] }),
      bats(['#1a0a14', '#a01028', '#ff5a5a'], 6),
      rim(BLOOD, 0.55),
    ],
  },
  relojoeira: {
    bloom: 0.3,
    layers: [
      ...crown(BRASS),
      mist(['#5a4a3a', '#d8c8b0', '#ffffff'], 16),
      embers(BRASS, 26, 0.026),
      rim(BRASS, 0.5),
    ],
  },
  rastreadora: {
    bloom: 0.7,
    layers: [
      pool(GHOST, { p: [1.2, 0, 0.6, 0.3] }),
      wind(GHOST, 2, { p: [1.15, 2.4, 0.3, 0.035] }),
      loose('vaga', 'brasa', ['#0a4a4a', '#2fe0d0', '#e0c8ff'], 26, {
        p: [1.4, 3.3, 5, 0.05],
        q: [0.4, 0.12, 0, 0.6],
      }),
      rim(GHOST, 0.5),
    ],
  },
  navegador: {
    bloom: 0.35,
    layers: [
      puddle(['#0b4a5a', '#1fa8a8', '#c8fff2']),
      shoal(['#0b5a6a', '#2fc8c0', '#ffe0a0'], 5, { p: [1.3, 2.6, 0.1, 0.44], q: [0, 0.1, 5] }),
      loose('sobe', 'bolha', ['#0b5a6a', '#2fc8c0', '#d8fff6'], 10, {
        p: [1.15, 3.0, 4.2, 0.055],
        q: [0.5, 0.1, 0, 0],
      }),
      rim(['#0b5a6a', '#2fc8c0', '#d8fff6'], 0.45),
    ],
  },
  tambor: {
    bloom: 0.8,
    layers: [
      waves(['#7a1408', '#ff5a1e', '#ffd08a'], { p: [1.6, 0, 0.9, 0.06] }),
      waves(['#7a1408', '#ff5a1e', '#ffd08a'], { p: [1.35, 1.5, 0.9, 0.035] }),
      embers(['#7a1408', '#ff5a1e', '#ffd08a'], 40),
      rim(['#7a1408', '#ff5a1e', '#ffd08a'], 0.7, { low: 0.4 }),
    ],
  },
  ronin: {
    bloom: 0.6,
    layers: [
      pool(['#2a1a7a', '#7a4cff', '#6ff0ff'], { p: [1.2, 0, 0.6, 0.3] }),
      glitch(['#2a1a7a', '#35e8ff', '#b48cff'], 18),
      rays(['#2a1a7a', '#35b8ff', '#c8f4ff'], 18),
      rim(['#2a1a7a', '#35d8ff', '#ff6ad0'], 0.7, { shake: 0.6 }),
    ],
  },
  cartografo: {
    bloom: 0.6,
    layers: [
      circle(['#16246a', '#4a6ae0', '#dfe6ff'], { p: [1.25, 0, 0.2, 0.7] }),
      ...constellation(['#16246a', '#6a8cff', '#ffe9a8']),
      rim(['#16246a', '#6a8cff', '#dfe6ff'], 0.45),
    ],
  },
  aurora: {
    bloom: 0.5,
    layers: [
      curtain(['#a83aa0', '#ff9a7a', '#ffe6b0'], 2, { p: [1.6, 2.6, 0.5, 0.4] }),
      fall('pena', ['#c86a4a', '#ffd8c0', '#ffffff'], 14, 0.13, 7),
      rim(['#c86a4a', '#ffb08a', '#fff0d8'], 0.55, { from: [0, 1] }),
    ],
  },
  fantasma: {
    bloom: 0.7,
    layers: [
      trails(['#1a2a4a', '#7ab0ff', '#ffffff'], 3, {
        p: [1.15, 2.6, 0.15, 0.12],
        q: [1.3, 0.08, 3, 48],
      }),
      souls(['#1a2a4a', '#8abcff', '#ffffff'], 3, { p: [1.15, 2.6, 0.15, 0.12] }),
      mist(['#2a3a5a', '#a8c0e8', '#ffffff'], 22),
      rim(['#1a2a4a', '#8abcff', '#ffffff'], 0.5),
    ],
  },
  relampago: {
    bloom: 0.9,
    layers: [
      pool(SPARK, { p: [1.15, 0, 0.6, 0.5] }),
      bolts(['#0a5a8a', '#22c8ff', '#e0fbff'], 8, 0, { p: [1.05, 2.9, 1.3, 0.1] }),
      bolts(['#0a5a8a', '#22c8ff', '#e0fbff'], 6, 2, { p: [1.25, 0, 1.8, 0.08] }),
      rim(['#0a5a8a', '#22c8ff', '#e0fbff'], 0.8, { shake: 0.8 }),
    ],
  },
  veu: {
    bloom: 0.5,
    layers: [
      smoke(['#1d0a36', '#8a4cff', '#d9c2ff'], 36, { p: [1.15, 1.6, 4.8, 0.62] }),
      eyes(['#1d0a36', '#b06cff', '#f0d8ff'], 3),
      glints(NIGHT, 14),
      rim(NIGHT, 0.6),
    ],
  },
  selvagem: {
    bloom: 0.5,
    layers: [
      wind(['#2a6a1a', '#a0e060', '#f0ffd0'], 1, { p: [1.15, 2.4, 0.26, 0.04] }),
      leaves(LEAF, 34),
      loose('vaga', 'brasa', ['#3a7a10', '#d8ff5a', '#fbffd0'], 16, {
        p: [1.4, 3.2, 5, 0.05],
        q: [0.4, 0.12, 0, 0.8],
      }),
      rim(['#2a6a1a', '#a0e060', '#f0ffd0'], 0.35),
    ],
  },
} satisfies Record<string, Style>;

const LEGEND = {
  dragao: {
    bloom: 0.8,
    layers: [
      cracks(FIRE, { p: [1.5, 0, 1.2, 4.5] }),
      fire(['#7a0a04', '#ff4a10', '#ffd04a'], {
        p: [1.9, 0.7, 1.0, 1],
        q: [1, 1, 1.0, 0.12],
        r: [0, 0.4],
      }),
      ashes(['#3a1208', '#ff6a1a', '#ffd08a'], 30),
      embers(FIRE, 90, 0.038),
      rim(FIRE, 0.95, { low: 0.4 }),
    ],
  },
  solar: {
    bloom: 0.8,
    layers: [
      sunrise(GOLD),
      pool(GOLD),
      waves(GOLD),
      energy(GOLD, { p: [2.8, 0.3, 0.5, 1.25], q: [0.8, 0.6, 0.85, 0.3], r: [0.05, 0.3] }),
      embers(GOLD),
      rim(GOLD, 0.9),
    ],
  },
  tempo: {
    bloom: 0.45,
    layers: [
      dial(['#2a1c5a', '#8a6cff', '#ffe2a0']),
      hands(['#2a1c5a', '#8a6cff', '#ffe2a0']),
      circle(['#2a1c5a', '#8a6cff', '#ffe2a0'], { p: [1.3, 0, -0.3, 0.8] }),
      loose('gira', 'brasa', GOLD, 120, { p: [1.12, 2.4, 5, 0.026], q: [5, 0.04, 0.5, 0.2] }),
      rim(['#2a1c5a', '#a08cff', '#ffe2a0'], 0.6),
    ],
  },
  crepusculo: {
    bloom: 0.6,
    layers: [
      crescent(['#2a1a5a', '#a07aff', '#fff0e0']),
      smoke(['#1c0e3a', '#7a4cd8', '#ffb08a'], 44, { p: [1.2, 1.5, 4.8, 0.64] }),
      bats(['#120a24', '#7a4cd8', '#ffb060'], 5, { p: [1.45, 3.4, 0.11, 0.24], q: [0, 0.2, 5] }),
      embers(['#4a1a5a', '#ff7a5a', '#ffd0a0'], 40),
      rim(['#2a1a5a', '#a07aff', '#ffd0b0'], 0.7),
    ],
  },
  valquiria: {
    bloom: 0.55,
    layers: [
      curtain(['#4a6aff', '#8adcff', '#fff6d8'], 3, { p: [1.8, 2.9, 0.5, 0.35] }),
      wind(['#5a9ad8', '#c8ecff', '#ffffff'], 2, { p: [1.15, 2.8, 0.24, 0.04] }),
      fall('pena', ['#7aa8d8', '#dff0ff', '#ffffff'], 34, 0.14, 7),
      rays(['#5a9ad8', '#c8ecff', '#fff6d8'], 20),
      rim(['#5a9ad8', '#c8ecff', '#fff6d8'], 0.6, { from: [0, 1] }),
    ],
  },
  cometa: {
    bloom: 0.8,
    layers: [
      galaxy(['#0c1a5a', '#3a8cff', '#e8f6ff'], { p: [1.5, 0.02, 0.12, 0.8] }),
      meteors(['#0c2a8a', '#4ab0ff', '#ffffff'], 9),
      rocks(['#2a3050', '#4ab0ff', '#e0f4ff'], 8),
      glints(['#0c2a8a', '#8ac8ff', '#ffffff'], 26),
      rim(['#0c2a8a', '#4ab0ff', '#ffffff'], 0.6),
    ],
  },
  jarl: {
    bloom: 0.4,
    layers: [
      crystals(['#1f5a8a', '#8ad8f0', '#ffffff'], 13, { p: [1.15, 0.85, 0.42], q: [13] }),
      mist(ICE, 40),
      wind(ICE, 4, { p: [1.15, 3.3, 0.42, 0.045] }),
      loose('gira', 'floco', ICE, 80, { p: [1.45, 3.3, 2.4, 0.055], q: [4.5, 0.2, 0, 0] }),
      fall('floco', ICE, 60, 0.05, 4),
      rim(ICE, 0.6),
    ],
  },
  corsario: {
    bloom: 0.35,
    layers: [
      puddle(['#042a34', '#0f8a8a', '#a8fff2'], { p: [1.6, 0, 1] }),
      tentacles(['#0a2a34', '#1f8a8a', '#ffb89a'], 6),
      water(['#06404a', '#1fb3b0', '#c0fff4'], 1, { p: [1.02, 2.9, 0.22, 0.12], q: [1.6] }),
      loose('gira', 'brasa', ['#06404a', '#1fb3b0', '#c0fff4'], 30, {
        p: [1.15, 2.8, 1.8, 0.022],
        q: [1.6, 0.1, 0.8, 0.2],
      }),
      rim(['#06404a', '#1fc8c0', '#c0fff4'], 0.6, { low: 0.3 }),
    ],
  },
  monge: {
    bloom: 0.8,
    layers: [
      circle(GOLD, { p: [1.35, 0, 0.3, 0.9] }),
      energy(['#8a3a00', '#ff9a1e', '#ffe89a'], {
        p: [2.8, 0.3, 0.55, 1.2],
        q: [0.9, 0.5, 0.85, 0.3],
        r: [0.08, 0.28],
      }),
      beads(['#5a1e08', '#e0701e', '#ffe0a0'], 36),
      embers(GOLD, 50),
      rim(['#8a3a00', '#ff9a1e', '#ffe89a'], 0.8),
    ],
  },
  estelar: {
    bloom: 0.7,
    layers: [
      galaxy(['#16246a', '#4a7cff', '#ffe9a8']),
      planets(['#2a4ad0', '#e08a4a', '#ffe9a8'], 6),
      meteors(['#16246a', '#6a9cff', '#ffe9a8'], 4),
      glints(['#16246a', '#8aa4ff', '#ffe9a8'], 34),
      rim(['#16246a', '#6a8cff', '#ffe9a8'], 0.55),
    ],
  },
  tempestade: {
    bloom: 0.8,
    layers: [
      loose('nuvem', 'fumaca', ['#2a3448', '#8fa9d6', '#e6f0ff'], 26, {
        p: [1.35, 3.75, 6, 0.62],
        q: [0, 0.35, 0, 0],
        r: [0, 1.1],
      }),
      bolts(['#2a4aa0', '#7ab0ff', '#f0f7ff'], 7, 1, { p: [1.25, 3.6, 0.8, 0.16] }),
      loose('cai', 'risco', ['#2a4a7a', '#8fb8e8', '#e8f4ff'], 90, {
        p: [1.5, 3.7, 0.75, 0.016],
        q: [0, 0, 5, 0],
      }),
      drops(['#2a4a7a', '#8fb8e8', '#e8f4ff']),
      wind(['#33486c', '#8fa9d6', '#e6f0ff'], 2, { p: [1.2, 2.6, 0.3, 0.035] }),
      rim(['#2a4aa0', '#7ab0ff', '#f0f7ff'], 0.7, { from: [0, 1], shake: 0.7 }),
    ],
  },
  trovao: {
    bloom: 0.7,
    layers: [
      cracks(SPARK, { p: [1.5, 0, 1.1, 4.5] }),
      hoop(['#3a2408', '#a8783a', '#ffd98a']),
      drums(['#7a1a14', '#3f8cff', '#e6f4ff'], 9),
      bolts(SPARK, 8, 0, { p: [1.05, 3.0, 1.3, 0.11] }),
      bolts(SPARK, 6, 1, { p: [1.15, 3.3, 1.0, 0.15] }),
      rim(SPARK, 0.9, { shake: 0.8 }),
    ],
  },
  ceifador: {
    bloom: 0.6,
    layers: [
      eclipse(['#1c1206', '#e0962c', '#ffe8b0']),
      smoke(['#1c1408', '#8a6a2c', '#ffdf9a'], 50, { p: [1.2, 1.8, 4.8, 0.66] }),
      trails(['#3a2408', '#ffc04a', '#fff4d0'], 3, {
        p: [1.25, 2.8, 0.13, 0.11],
        q: [1.3, 0.08, 3, 48],
      }),
      souls(['#3a2408', '#ffc04a', '#fff4d0'], 3, { p: [1.25, 2.8, 0.13, 0.11] }),
      rim(['#5a3a10', '#ffc04a', '#fff4d0'], 0.7, { from: [0, 1] }),
    ],
  },
  estandarte: {
    bloom: 0.55,
    layers: [
      circle(['#7a4200', '#f0a63a', '#fff0c8'], { p: [1.35, 0, 0.18, 0.7] }),
      crests(['#241a2e', '#f0a63a', '#ffe9b8'], 5, { q: [5] }),
      wind(['#8a5200', '#ffb84a', '#fff4dc'], 2, { p: [1.12, 2.8, 0.2, 0.05] }),
      rays(['#8a5200', '#ffb84a', '#fff4dc'], 22),
      embers(GOLD, 44),
      rim(['#8a5200', '#ffb84a', '#fff4dc'], 0.7, { from: [0, 1] }),
    ],
  },
  alvorada: {
    bloom: 0.75,
    layers: [
      sunrise(['#8a5a10', '#ffc84a', '#fffbe0']),
      pool(GOLD),
      rays(['#8a5a10', '#ffd06a', '#fffbe0'], 30),
      fall('pena', ['#c8a050', '#fff0c8', '#ffffff'], 16, 0.13, 7),
      embers(GOLD, 50),
      rim(['#8a5a10', '#ffd06a', '#fffbe0'], 0.8, { from: [0, 1] }),
    ],
  },
  vazio: {
    bloom: 0.6,
    layers: [
      cracks(BLOOD, { p: [1.5, 0, 1.1, 4.5] }),
      smoke(['#200408', '#a01020', '#ffb08a'], 70, { p: [1.2, 3.2, 4.8, 0.7] }),
      eyes(['#3a0408', '#ff3a2a', '#ffe0a0'], 5),
      ashes(['#4a1a14', '#ff5a3a', '#ffd0a0'], 40),
      rim(BLOOD, 0.8, { low: 0.3 }),
    ],
  },
  presas: {
    bloom: 0.75,
    layers: [
      cracks(['#7a1a04', '#ff6a1a', '#ffd06a'], { p: [1.55, 0, 1.3, 4] }),
      fire(['#7a1a04', '#ff5a10', '#ffc03a'], {
        p: [1.5, 0.6, 0.7, 1],
        q: [0, 1, 1.15, 0.05],
        r: [0, 0.5],
      }),
      rocks(['#4a3a30', '#ff6a1a', '#ffd06a'], 10, { p: [1.35, 2.8, 0.03, 0.24], q: [0, 0.1, 10] }),
      ashes(['#3a2a20', '#ff6a1a', '#ffd06a'], 30),
      embers(FIRE, 60),
      rim(['#7a1a04', '#ff6a1a', '#ffd06a'], 0.8, { low: 0.7 }),
    ],
  },
} satisfies Record<string, Style>;

const FESTIVE = {
  cabra: {
    bloom: 0.6,
    layers: [
      pool(['#8a1208', '#ff6a1e', '#ffd98a']),
      fire(['#8a1208', '#ff4a1a', '#ffc85a'], {
        p: [1.5, 0.55, 0.75, 1],
        q: [0, 1, 1.1, 0.05],
        r: [0, 0.45],
      }),
      lanterns(['#7a0a10', '#ff3a1e', '#ffd070'], 7, { q: [0, 0.08, 7] }),
      wind(['#8a5a10', '#ffc04a', '#fff4d0'], 2, { p: [1.15, 2.6, 0.2, 0.035] }),
      embers(GOLD, 50),
      rim(['#8a1208', '#ff7a2a', '#ffe0a0'], 0.7, { low: 0.5 }),
    ],
  },
  natal: {
    bloom: 0.6,
    layers: [
      mist(ICE, 26),
      ...bulbs(['#ff3a3a', '#ffc04a', '#3ad86a']),
      baubles(['#c81e2a', '#e0a02a', '#1f8a4a'], 7, { q: [0, 0.1, 7] }),
      fall('floco', ICE, 80, 0.055),
      rim(['#8a1a1a', '#ffc04a', '#fff4d8'], 0.45),
    ],
  },
  frevo: {
    bloom: 0.2,
    layers: [
      streamers(['#e8283c', '#ffcf24', '#2f8fe8'], 8),
      fall('confete', ['#e8283c', '#ffcf24', '#2f8fe8'], 90, 0.055, 4.5),
      fall('confete', ['#23b05f', '#b45cff', '#ff8a1e'], 60, 0.05, 5),
      glints(GOLD, 14),
      rim(GOLD, 0.35),
    ],
  },
  toca: {
    bloom: 0.25,
    layers: [
      wind(['#6ab0a0', '#b8f0d8', '#fff8fc'], 2, { p: [1.15, 2.6, 0.2, 0.04] }),
      eggs(['#5ab8a8', '#ff9ac0', '#ffe07a'], 8, { q: [0, 0.12, 8] }),
      fall('petala', PINK, 44, 0.07, 6.5),
      glints(PINK, 14),
      rim(PINK, 0.35),
    ],
  },
  arraial: {
    bloom: 0.6,
    layers: [
      pool(FIRE),
      fire(FIRE, { p: [1.6, 0.6, 0.8, 1], q: [0, 1, 1.05, 0.06], r: [0, 0.45] }),
      ...bunting(['#e2322a', '#ff8ac0', '#ffd23a']),
      embers(FIRE, 70),
      rim(FIRE, 0.7, { low: 0.6 }),
    ],
  },
  ventos: {
    bloom: 0.45,
    layers: [
      wind(WIND, 4, { p: [1.12, 3.3, 0.46, 0.055] }),
      leaves(['#3f6a1a', '#8cc152', '#e8a23a'], 60),
      fall('folha', ['#6a3a1a', '#e8a23a', '#c4372c'], 26, 0.085, 6),
      loose('gira', 'risco', WIND, 26, { p: [1.15, 3.0, 1.0, 0.022], q: [4, 0.1, 3, 0] }),
      rim(WIND, 0.45),
    ],
  },
  papelao: {
    bloom: 0.2,
    layers: [
      trails(SKY, 5, { p: [1.35, 3.0, 0.09, 0.013], q: [2.6, 0.16, 5, 48], r: [15] }),
      planes(['#ff9ab8', '#7cc6ff', '#ffd35a'], 5, { p: [1.35, 3.0, 0.09, 0.42], q: [0, 0.16, 5] }),
      fall('confete', ['#ef4a3c', '#ffc02e', '#37b36a'], 60, 0.05, 5),
      voxels(['#ef4a3c', '#ffc02e', '#2f8fe8'], 20, { p: [1.3, 3.0, 3.4, 0.14] }),
      glints(['#a86a10', '#ffd35a', '#fff8dc'], 16),
    ],
  },
  virada: {
    bloom: 0.85,
    layers: [
      ...fireworks(['#ff4f9a', '#3fb4ff', '#ffc93a'], 7, { p: [1.5, 3.1, 0.42, 0.85] }),
      ...fireworks(['#5fe08a', '#b98aff', '#fff2c8'], 3, { p: [1.25, 2.4, 0.36, 0.55] }),
      waves(['#a86a10', '#ffd35a', '#fff8dc'], { p: [1.5, 0, 0.35, 0.05] }),
      loose('cai', 'brilho', ['#a86a10', '#ffd35a', '#fff8dc'], 60, {
        p: [1.7, 3.7, 4.5, 0.055],
        q: [0.5, 0.1, 0, 0.6],
      }),
      embers(GOLD, 36, 0.026),
      rim(['#a86a10', '#ffd35a', '#fff8dc'], 0.7, { from: [0, 1] }),
    ],
  },
  lanterna: {
    bloom: 0.55,
    layers: [
      smoke(['#1c0a34', '#7a34c8', '#ffb35c'], 46, { p: [1.2, 1.5, 4.8, 0.64] }),
      pumpkins(['#8a3208', '#ff7a14', '#ffd23a'], 4),
      bats(['#160a26', '#8a4fd0', '#ffb35c'], 9),
      embers(['#5a2a08', '#ff8a14', '#ffd98a'], 40),
      rim(['#3a1a5a', '#ff8a2a', '#ffd98a'], 0.6),
    ],
  },
} satisfies Record<string, Style>;

export const STYLES = { ...FREE, ...EPIC, ...LEGEND, ...FESTIVE };
export type StyleName = keyof typeof STYLES;
