import type { Companion } from '../../domain/companions/types';
import { cn } from '../../shared/cn';

/** Bolinha com o ícone (ou a inicial) na cor escolhida; decorativa, o nome vem ao lado. */
export function CompanionBadge({
  companion,
  className,
}: {
  companion: Pick<Companion, 'name' | 'icon' | 'color'>;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border-strong text-base font-medium',
        className,
      )}
      style={
        companion.color
          ? { backgroundColor: `${companion.color}33`, borderColor: companion.color }
          : undefined
      }
    >
      {companion.icon ?? companion.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
