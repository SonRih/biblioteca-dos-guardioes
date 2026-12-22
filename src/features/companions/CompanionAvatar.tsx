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
