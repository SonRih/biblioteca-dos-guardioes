import type { PlayerStyleKey } from '../../domain/stats/player-style';
import biblioteca from '../../shared/arte/fundo-biblioteca.webp';
import companheiro from '../../shared/arte/fundo-companheiro.webp';
import conquistador from '../../shared/arte/fundo-conquistador.webp';
import constelacao from '../../shared/arte/fundo-constelacao.webp';
import eclipse from '../../shared/arte/fundo-eclipse.webp';
import especialista from '../../shared/arte/fundo-especialista.webp';
import explorador from '../../shared/arte/fundo-explorador.webp';
import guardiao from '../../shared/arte/fundo-guardiao.webp';
import tesouro from '../../shared/arte/fundo-tesouro.webp';

/** Fundos em tela cheia da Retrospectiva (ADR-101), arte própria em 3D. */
export const BACKDROPS = {
  marco: eclipse,
  ritmo: especialista,
  genero: constelacao,
  zerados: biblioteca,
  notas: conquistador,
  companheiros: explorador,
  medalhas: tesouro,
};

/** A cena do estilo da pessoa. */
export const STYLE_BACKDROPS: Record<PlayerStyleKey, string> = {
  GUARDIAO: guardiao,
  COLECIONADOR: biblioteca,
  CONQUISTADOR: conquistador,
  ESPECIALISTA: especialista,
  EXPLORADOR: explorador,
  COMPANHEIRO: companheiro,
};
