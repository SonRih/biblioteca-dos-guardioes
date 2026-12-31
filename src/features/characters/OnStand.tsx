import type { CharacterLook } from '../../domain/characters/look';
import { glowOf } from './auras';
import { CharacterFigure } from './CharacterFigure';
import { Pedestal } from './Pedestal';
import { standOf } from './stands';

/**
 * A foto do personagem em cima do pedestal que ele usa. O pedestal é mais largo que a pessoa e passa da caixa dela para os lados e
 * para baixo: quem usa deixa a folga.
 */
export const OnStand = ({ look }: { look: CharacterLook }) => (
  <span aria-hidden="true" className="relative block aspect-[4/5]">
    <Pedestal color={glowOf(look)} stand={standOf(look)} />
    <CharacterFigure look={look} className="relative size-full" />
  </span>
);
