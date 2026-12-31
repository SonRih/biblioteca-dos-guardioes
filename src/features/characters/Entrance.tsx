import { useEffect, useState } from 'react';

import type { Legend } from '../../domain/characters/catalog';
import { collectionStep, showpiece, type CharacterLook } from '../../domain/characters/look';
import { lookColor } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Burst, Particles } from '../../shared/fx/Effects';
import { useLiveEffects } from '../../shared/fx/prefs';
import { CharacterFigure } from './CharacterFigure';
import type { CharacterPose } from './pictures';
import { entrancePiece, useEntrancePiece } from './entrance-pieces';

/** Como cada coleção revela a rara e a épica: a lendária tem a entrada só dela (ADR-116). */
const COLLECTION_ENTRANCES: Record<Legend, string> = {
  corsario: 'mare',
  ceifador: 'sombra',
  monge: 'brasa',
  estelar: 'sinal',
  tempestade: 'circulo',
  trovao: 'facho',
};

/** O nome da entrada desta aparência; `pouso` quando ela não tem uma própria. */
function entranceOf(look: CharacterLook): string {
  const step = collectionStep(look);
  return showpiece(look) ?? (step ? COLLECTION_ENTRANCES[step.legend] : 'pouso');
}

/** O que voa quando a peça abre. */
export function Opening({ colors, after }: { colors: readonly string[]; after: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setOpen(true);
    }, after);
    return () => {
      window.clearTimeout(timer);
    };
  }, [after]);
  return open && <Burst colors={colors} from={[0.5, 0.56]} />;
}

/**
 * A entrada de uma skin (ADR-106 e ADR-107): até dois segundos, uma vez, quando ela é vestida. Cada
 * lendária e cada skin de festa tem a sua; as outras pousam. Nas de festa, uma peça em 3D cobre o
 * personagem e se abre. Com os efeitos desligados, a pessoa já está lá.
 */
export function EntranceFx({ look }: { look: CharacterLook }) {
  const live = useLiveEffects();
  const kind = showpiece(look);
  const piece = entrancePiece(kind);
  const ready = useEntrancePiece(piece);
  if (!live || !ready) return null;
  return (
    <span
      aria-hidden="true"
      data-entrada={entranceOf(look)}
      data-festa={piece ? '' : undefined}
      className="entrada pointer-events-none absolute -inset-x-[14%] -inset-y-[4%] overflow-hidden"
      style={
        {
          '--cor': lookColor(look),
          ...(piece && { '--peca': `url(${piece.art})` }),
        } as React.CSSProperties
      }
    >
      <i />
      <i />
      <i />
      {piece?.particles && (
        <span className="entrada-ar absolute inset-0">
          <Particles kind={piece.particles} size={1.5} />
        </span>
      )}
      {piece && <Opening colors={piece.colors} after={piece.opens} />}
    </span>
  );
}

/** O personagem com a entrada por cima. Cada novo valor de `play` repete; zero não toca. */
export function EnteringFigure({
  look,
  play,
  pose = 'pe',
  className,
}: {
  look: CharacterLook;
  play: number;
  pose?: CharacterPose;
  className?: string;
}) {
  const live = useLiveEffects();
  const kind = showpiece(look);
  // Pede a peça antes do toque, para a entrada começar na hora.
  const ready = useEntrancePiece(entrancePiece(kind));
  const playing = play > 0 && ready;
  return (
    <span className={cn('relative block', className)}>
      <span
        key={ready ? play : 'espera'}
        className={cn('block', playing && live && `entra-${entranceOf(look)}`)}
      >
        <CharacterFigure look={look} pose={pose} className="w-full" />
      </span>
      {playing && <EntranceFx key={`fx-${String(play)}`} look={look} />}
    </span>
  );
}
