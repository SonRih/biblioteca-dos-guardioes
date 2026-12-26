import type { FestiveSkin, Legend, Showpiece } from '../../domain/characters/catalog';
import { showpiece, type CharacterLook } from '../../domain/characters/look';
import corsario from './arte/pedestal-corsario.webp';
import ceifador from './arte/pedestal-ceifador.webp';
import monge from './arte/pedestal-monge.webp';
import estelar from './arte/pedestal-estelar.webp';
import tempestade from './arte/pedestal-tempestade.webp';
import trovao from './arte/pedestal-trovao.webp';
import cabra from './arte/pedestal-cabra.webp';
import natal from './arte/pedestal-natal.webp';
import frevo from './arte/pedestal-frevo.webp';
import toca from './arte/pedestal-toca.webp';
import arraial from './arte/pedestal-arraial.webp';
import ventos from './arte/pedestal-ventos.webp';
import papelao from './arte/pedestal-papelao.webp';
import lanterna from './arte/pedestal-lanterna.webp';

/** O de cada lendária (ADR-106). */
export const LEGEND_STANDS: Record<Legend, string> = {
  corsario,
  ceifador,
  monge,
  estelar,
  tempestade,
  trovao,
};

/** O de cada skin de festa (ADR-107): só aparece com ela inteira. */
const FESTIVE_STANDS: Record<FestiveSkin, string> = {
  cabra,
  natal,
  frevo,
  toca,
  arraial,
  ventos,
  papelao,
  lanterna,
};
const STANDS: Record<Showpiece, string> = { ...LEGEND_STANDS, ...FESTIVE_STANDS };
export const standArt = (stand: Showpiece): string => STANDS[stand];

/** O pedestal escolhido ou, com a lendária ou a skin de festa vestida por inteiro, o dela. */
export const standOf = (look: CharacterLook): Showpiece | null => look.stand ?? showpiece(look);
