import arraial from './arte/sala-arraial.webp';
import brinquedos from './arte/sala-brinquedos.webp';
import cabra from './arte/sala-cabra.webp';
import carnaval from './arte/sala-carnaval.webp';
import folclore from './arte/sala-folclore.webp';
import halloween from './arte/sala-halloween.webp';
import pascoa from './arte/sala-pascoa.webp';
import pinheiro from './arte/sala-pinheiro.webp';
import pinheiroLuz1 from './arte/sala-pinheiro-luz-1.webp';
import pinheiroLuz2 from './arte/sala-pinheiro-luz-2.webp';

/**
 * A sala da dupla (ADR-126), uma para cada nível de parceria. Vem em camadas (`scripts/arte/salas.py`): o fundo, já com a sombra de
 * quem senta; o que fica na frente dos pés; e o brilho das luzes, em dois turnos. A decoração (ADR-095) entra depois do fundo.
 */
export interface FriendshipRoom {
  name: string;
  /** O que ela tem: "com pufes, …". */
  holds: string;
  room: string;
  front: string;
  /** A mesma imagem, pequena, para as listas. */
  mini: string;
  lights: readonly string[];
}
const FILES = import.meta.glob<string>('./arte/sala-[1-5]*.webp', {
  eager: true,
  import: 'default',
  query: '?url&no-inline',
});
const room = (level: number, name: string, holds: string): FriendshipRoom => {
  const file = (layer: string) => FILES[`./arte/sala-${String(level)}${layer}.webp`] ?? '';
  return {
    name,
    holds,
    room: file(''),
    front: file('-frente'),
    mini: file('-mini'),
    lights: [file('-luz-1'), file('-luz-2')],
  };
};
const FIRST = room(1, 'A garagem', 'pufes, a TV antiga e a primeira prateleira');
export const ROOMS: readonly FriendshipRoom[] = [
  FIRST,
  room(2, 'A sala de jogos', 'sofá, quadros, luzinhas e uma estante só de jogos'),
  room(3, 'O quartel', 'o brasão da dupla, os troféus e a armadura'),
  room(4, 'O fliperama', 'máquinas, pinball e neon por todo lado'),
  room(5, 'O Grande Salão', 'a janela da aurora e a biblioteca de jogos do chão ao teto'),
];

/** A sala de cada nível de parceria, de 1 a 5; antes do primeiro jogo, é a do primeiro nível. */
export const roomArt = (level: number): FriendshipRoom => ROOMS[level - 1] ?? FIRST;

export interface RoomDecor {
  art: string;
  /** Camadas que piscam. */
  lights: readonly string[];
}

/** Decorações da sala (ADR-095), no enquadramento dela (`natal.py`, `festas.py`, `carnaval.py` e `cenarios.py`). */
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
