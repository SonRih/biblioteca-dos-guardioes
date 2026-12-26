import { fullLegend, type CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { useLiveEffects } from '../../shared/fx/prefs';
import { CharacterFigure } from './CharacterFigure';

/**
 * A entrada de uma skin (ADR-106): até dois segundos, uma vez, quando ela é vestida. Cada lendária tem
 * a sua; as outras pousam. Com os efeitos desligados, a pessoa já está lá.
 */
export function EntranceFx({ look }: { look: CharacterLook }) {
  const live = useLiveEffects();
  if (!live) return null;
  const kind = fullLegend(look) ?? 'pouso';
  return (
    <span
      aria-hidden="true"
      data-entrada={kind}
      className="entrada pointer-events-none absolute -inset-x-[14%] -inset-y-[4%] overflow-hidden"
      style={{ '--cor': look.outfitColor } as React.CSSProperties}
    >
      <i />
      <i />
      <i />
    </span>
  );
}

/** O personagem com a entrada por cima. Cada novo valor de `play` repete; zero não toca. */
export function EnteringFigure({
  look,
  play,
  className,
}: {
  look: CharacterLook;
  play: number;
  className?: string;
}) {
  const live = useLiveEffects();
  return (
    <span className={cn('relative block', className)}>
      <span
        key={play}
        className={cn('block', play > 0 && live && `entra-${fullLegend(look) ?? 'pouso'}`)}
      >
        <CharacterFigure look={look} className="w-full" />
      </span>
      {play > 0 && <EntranceFx key={`fx-${String(play)}`} look={look} />}
    </span>
  );
}
