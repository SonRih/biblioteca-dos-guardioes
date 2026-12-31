import type { FestiveSkin, Legend, Showpiece, StandName } from '../../domain/characters/catalog';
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
import tronco from './arte/pedestal-tronco.webp';
import tabuleiro from './arte/pedestal-tabuleiro.webp';
import fliperama from './arte/pedestal-fliperama.webp';
import disco from './arte/pedestal-disco.webp';
import gelo from './arte/pedestal-gelo.webp';
import engrenagens from './arte/pedestal-engrenagens.webp';
import lava from './arte/pedestal-lava.webp';
import fossil from './arte/pedestal-fossil.webp';
import drakkar from './arte/pedestal-drakkar.webp';
import tesouro from './arte/pedestal-tesouro.webp';
import castelo from './arte/pedestal-castelo.webp';
import santuario from './arte/pedestal-santuario.webp';
import vila from './arte/pedestal-vila.webp';
import virada from './arte/pedestal-virada.webp';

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
  virada,
};
/** Os que se ganha em missão ou presente (ADR-125): valem com qualquer roupa. */
const PRIZE_STANDS: Record<StandName, string> = {
  tronco,
  tabuleiro,
  fliperama,
  disco,
  gelo,
  engrenagens,
  lava,
  fossil,
  drakkar,
  tesouro,
  castelo,
  santuario,
  vila,
  virada,
};
export type Stand = Showpiece | StandName;
const STANDS: Record<Stand, string> = { ...LEGEND_STANDS, ...FESTIVE_STANDS, ...PRIZE_STANDS };
export const standArt = (stand: Stand): string => STANDS[stand];

/** O pedestal escolhido ou, com a lendária ou a skin de festa vestida por inteiro, o dela. */
export const standOf = (look: CharacterLook): Stand | null => look.stand ?? showpiece(look);
