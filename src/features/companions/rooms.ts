import arraial from './arte/sala-arraial.webp';
import cabra from './arte/sala-cabra.webp';
import carnaval from './arte/sala-carnaval.webp';
import brinquedos from './arte/sala-brinquedos.webp';
import folclore from './arte/sala-folclore.webp';
import halloween from './arte/sala-halloween.webp';
import pascoa from './arte/sala-pascoa.webp';
import pinheiro from './arte/sala-pinheiro.webp';
import pinheiroLuz1 from './arte/sala-pinheiro-luz-1.webp';
import pinheiroLuz2 from './arte/sala-pinheiro-luz-2.webp';
import frente2 from './arte/sala-2-frente.webp';
import frente3 from './arte/sala-3-frente.webp';
import frente4 from './arte/sala-4-frente.webp';
import frente5 from './arte/sala-5-frente.webp';
import sala1 from './arte/sala-1.webp';
import sala2 from './arte/sala-2.webp';
import sala3 from './arte/sala-3.webp';
import sala4 from './arte/sala-4.webp';
import sala5 from './arte/sala-5.webp';

/**
 * A sala vem em duas camadas (`scripts/arte/personagem.py`): o fundo, já com a sombra de quem senta,
 * e o que fica na frente dos pés. A decoração (ADR-095) entra entre as duas.
 */
const ROOMS = [
  { room: sala1, front: null },
  { room: sala2, front: frente2 },
  { room: sala3, front: frente3 },
  { room: sala4, front: frente4 },
  { room: sala5, front: frente5 },
] as const;

/** A sala de cada nível de parceria, de 1 a 5. */
export const roomArt = (level: number) => ROOMS[Math.max(1, level) - 1] ?? ROOMS[0];

export interface RoomDecor {
  art: string;
  /** Camadas que piscam. */
  lights: readonly string[];
}

/** Decorações da sala (ADR-095), no enquadramento dela (`scripts/arte/natal.py`). */
const DECORS: Record<string, RoomDecor> = {
  'sala-arraial': { art: arraial, lights: [] },
  'sala-pascoa': { art: pascoa, lights: [] },
  'sala-carnaval': { art: carnaval, lights: [] },
  'sala-folclore': { art: folclore, lights: [] },
  'sala-brinquedos': { art: brinquedos, lights: [] },
  'sala-halloween': { art: halloween, lights: [] },
  'sala-pinheiro': { art: pinheiro, lights: [pinheiroLuz1, pinheiroLuz2] },
};

/** Durante a festa, a sala de todo mundo se enfeita. A festa mais curta vence. */
const PARTIES: readonly (readonly [series: string, art: string])[] = [
  ['CARNAVAL', carnaval],
  ['PASCOA', pascoa],
  ['FESTA_JUNINA', arraial],
  ['FOLCLORE', folclore],
  ['DIA_DAS_CRIANCAS', brinquedos],
  ['HALLOWEEN', halloween],
  ['ANO_DA_CABRA', cabra],
];
export const partyArt = (
  events: readonly { series: string; open: boolean }[] = [],
): string | null =>
  PARTIES.find(([series]) => events.some((event) => event.open && event.series === series))?.[1] ??
  null;

/** Nulo também para a decoração que esta versão do app ainda não conhece. */
export const roomDecor = (assetRef: string | null | undefined): RoomDecor | null =>
  DECORS[assetRef ?? ''] ?? null;
