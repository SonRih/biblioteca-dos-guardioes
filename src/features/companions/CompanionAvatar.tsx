import type { Companion } from '../../domain/companions/types';
import { cn } from '../../shared/cn';
import { CompanionBadge } from './CompanionBadge';
import { useCompanionPhotoUrl } from './use-companions';

const SIZES = {
  sm: 'size-9',
  md: 'size-16',
  lg: 'size-28 sm:size-36',
} as const;

/**
 * Foto do herói (Fase 14.4B). Sem foto, ou enquanto a URL não chega, fica o selo com
 * a inicial (ou o ícone) na cor escolhida. A foto é só do dono (ADR-079).
 */
export function CompanionAvatar({
  companion,
  size = 'sm',
  className,
}: {
  companion: Pick<Companion, 'name' | 'icon' | 'color' | 'photoPath'>;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const url = useCompanionPhotoUrl(companion.photoPath);
  if (companion.photoPath && url.data) {
    return (
      <img
        src={url.data}
        alt={`Foto de ${companion.name}`}
        loading="lazy"
        decoding="async"
        className={cn('shrink-0 rounded-full border-2 object-cover', SIZES[size], className)}
        style={{ borderColor: companion.color ?? 'var(--color-border-strong)' }}
      />
    );
  }
  return (
    <CompanionBadge
      companion={companion}
      className={cn(
        SIZES[size],
        size === 'lg' ? 'text-4xl' : size === 'md' ? 'text-2xl' : '',
        className,
      )}
    />
  );
}

/**
 * Retrato grande do herói para os cards do Salão (Fase 14.4C): a foto ocupa o topo do
 * card. Sem foto, um fundo na cor do herói com a inicial (ou o ícone) bem grande.
 */
export function CompanionPortrait({
  companion,
  className,
}: {
  companion: Pick<Companion, 'name' | 'icon' | 'color' | 'photoPath'>;
  className?: string;
}) {
  const url = useCompanionPhotoUrl(companion.photoPath);
  const color = companion.color ?? '#d97706';
  return (
    <div
      className={cn('relative aspect-[4/5] w-full overflow-hidden bg-surface-raised', className)}
      style={
        url.data ? undefined : { background: `linear-gradient(160deg, ${color}55, ${color}11)` }
      }
    >
      {companion.photoPath && url.data ? (
        <img
          src={url.data}
          alt={`Foto de ${companion.name}`}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center font-display text-7xl text-text/80"
        >
          {companion.icon ?? companion.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
    </div>
  );
}
