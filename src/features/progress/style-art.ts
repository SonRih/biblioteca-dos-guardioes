import type { PlayerStyleKey } from '../../domain/stats/player-style';
import ampulheta from '../../shared/arte/ampulheta.webp';
import bussola from '../../shared/arte/bussola.webp';
import colecao from '../../shared/arte/colecao.webp';
import controles from '../../shared/arte/controles.webp';
import escudo from '../../shared/arte/escudo.webp';
import trofeu from '../../shared/arte/trofeu.webp';

/** Emblema 3D de cada estilo de jogador (ADR-090). */
export const STYLE_ART: Record<PlayerStyleKey, string> = {
  EXPLORADOR: bussola,
  ESPECIALISTA: ampulheta,
  CONQUISTADOR: trofeu,
  COMPANHEIRO: controles,
  COLECIONADOR: colecao,
  GUARDIAO: escudo,
};
