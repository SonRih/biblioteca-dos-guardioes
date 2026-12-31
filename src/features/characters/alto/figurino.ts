import type { ClosedSkin } from '../../../domain/characters/catalog';
import type { CharacterLook } from '../../../domain/characters/look';
import { CREATURE_FILES, FIGURE_FILES, PIECE_FILES } from './arquivos';
import type { CreatureSource } from './criatura';
import { FIGURE_SIZE, type FigureSource, openFigure } from './figura';
import type { Light } from './luz';
import type { Figure } from './montagem';
import type { Dress, PieceSource } from './pecas';
import { dressOf, zonesOf } from './traje';
import { openDressed } from './vestir';

/** De onde vêm os modelos: no app, da rede; nas fotos do repositório, do disco. */
export interface ModelSource {
  figures: FigureSource;
  pieces: PieceSource;
  creatures: CreatureSource;
}
export const MODEL_FILES: ModelSource = {
  figures: FIGURE_FILES,
  pieces: PIECE_FILES,
  creatures: CREATURE_FILES,
};

/** Quem está em cena: um personagem inteiro ou o corpo vestido com peças (ADR-122). */
export interface Costume {
  closed: ClosedSkin | null;
  figure: Figure;
  /** Quem é mais alto que os outros entra um pouco menor, para caber no mesmo quadro. */
  size: number;
  /** Diz se a mesma montagem serve a esta aparência; se servir, já troca as cores. */
  suits: (look: CharacterLook) => boolean;
}

/** O que muda a montagem, e não só a cor. */
const shapeOf = ({ body, pieces, face }: Dress) =>
  JSON.stringify([
    body,
    pieces.map(({ file, parts }) => [file, parts]),
    { ...face, markColor: null },
  ]);

export async function openCostume(
  look: CharacterLook,
  light: Light,
  source: ModelSource = MODEL_FILES,
): Promise<Costume> {
  const wanted = dressOf(look);
  if (wanted.closed) {
    const { closed } = wanted;
    return {
      closed,
      figure: await openFigure(closed, source.figures, light),
      size: FIGURE_SIZE[closed] ?? 1,
      suits: (next) => dressOf(next).closed === closed,
    };
  }
  const { dress } = wanted;
  const figure = await openDressed(dress, source.pieces, light);
  const shape = shapeOf(dress);
  return {
    closed: null,
    figure,
    size: 1,
    suits(next) {
      const other = dressOf(next);
      if (other.closed || shapeOf(other.dress) !== shape) return false;
      figure.paint(other.dress);
      return true;
    },
  };
}

/** A cor do rastro da arma: a da parte acesa dela, quando há. */
export function trailOf(look: CharacterLook): string {
  const zones = zonesOf(look, 'left');
  return (
    (zones.find(({ zone }) => zone === 'n') ?? zones.find(({ zone }) => zone === 'g'))?.color ??
    '#cfe4ff'
  );
}
