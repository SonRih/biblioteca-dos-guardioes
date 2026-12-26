import type { Legend } from '../../domain/characters/catalog';
import { fullLegend, type CharacterLook } from '../../domain/characters/look';
import corsario from './arte/pedestal-corsario.webp';
import ceifador from './arte/pedestal-ceifador.webp';
import monge from './arte/pedestal-monge.webp';
import estelar from './arte/pedestal-estelar.webp';
import tempestade from './arte/pedestal-tempestade.webp';
import trovao from './arte/pedestal-trovao.webp';

/** O de cada lendária (ADR-106). */
export const LEGEND_STANDS: Record<Legend, string> = {
  corsario,
  ceifador,
  monge,
  estelar,
  tempestade,
  trovao,
};
/** O pedestal escolhido ou, com a lendária vestida por inteiro, o dela. */
export const standOf = (look: CharacterLook): Legend | null => look.stand ?? fullLegend(look);
