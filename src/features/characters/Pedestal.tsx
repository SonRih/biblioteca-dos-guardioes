import { cn } from '../../shared/cn';
import aro from './arte/pedestal-aro.webp';
import bronze from './arte/pedestal-2.webp';
import aco from './arte/pedestal-3.webp';
import marmore from './arte/pedestal-4.webp';
import cristal from './arte/pedestal-5.webp';
import { standArt } from './stands';
import pedra from './arte/pedestal.webp';
import type { Showpiece } from '../../domain/characters/catalog';

/** Um por nível de parceria (26/12). */
const STONES = [pedra, bronze, aco, marmore, cristal] as const;

/**
 * O pedestal (ADR-096), no mesmo enquadramento do personagem em pé: fica atrás dele, dentro da mesma
 * caixa, com o aro aceso na cor de quem está em cima.
 */
export function Pedestal({
  color = '#f0a63a',
  glow = false,
  level = 1,
  stand = null,
  className,
}: {
  color?: string;
  /** Luz larga no chão, para quando o personagem está sozinho em cena. */
  glow?: boolean;
  /** De 1 (pedra) a 5 (cristal). */
  level?: number;
  /** Pedestal de lendária ou de festa, no lugar da pedra do nível. */
  stand?: Showpiece | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute left-1/2 top-[74%] aspect-[1000/306] w-[208.3%] max-w-none -translate-x-1/2',
        className,
      )}
    >
      {/* A luz no chão, em degradê, para ter a mesma suavidade em qualquer tamanho. */}
      <span
        className={cn(
          'absolute',
          glow
            ? '-inset-x-[14%] -inset-y-[42%] opacity-50'
            : '-inset-x-[5%] -inset-y-[14%] opacity-35',
        )}
        style={{ background: `radial-gradient(closest-side, ${color} 30%, transparent)` }}
      />
      <img
        src={stand ? standArt(stand) : (STONES[level - 1] ?? pedra)}
        alt=""
        className="absolute inset-0 size-full"
      />
      <span
        className="absolute inset-0"
        style={{
          backgroundColor: color,
          mask: `url(${aro}) center / 100% 100% no-repeat`,
          filter: `drop-shadow(0 0 10px ${color})`,
        }}
      />
      <img src={aro} alt="" className="absolute inset-0 size-full opacity-55 mix-blend-screen" />
    </span>
  );
}
