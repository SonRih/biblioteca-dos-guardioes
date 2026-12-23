import { cn } from '../cn';

/** Borda dourada do jogo 10+ (ADR-085), para o card ou a capa. */
export const MASTERPIECE_FRAME = 'ring-2 ring-gold shadow-[0_0_22px_-6px_var(--color-gold)]';

/** Selo "10+" do jogo especial (ADR-085). */
export function MasterpieceBadge({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Nota 10+: jogo especial"
      title="Nota 10+: jogo especial"
      className={cn(
        'rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-background shadow',
        className,
      )}
    >
      10+
    </span>
  );
}
