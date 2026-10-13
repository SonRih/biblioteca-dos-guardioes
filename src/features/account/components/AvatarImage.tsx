import { cn } from '../../../shared/cn';
import { initialsOf } from '../initials';

const SIZES = { md: 'size-10 text-sm', lg: 'size-24 text-3xl' };

interface AvatarImageProps {
  displayName: string;
  /** URL já autorizada; sem ela, avatar padrão com as iniciais. */
  url: string | null | undefined;
  size?: 'md' | 'lg';
}

/** Parte visual do avatar: foto ou iniciais (avatar padrão gerado). */
export function AvatarImage({ displayName, url, size = 'md' }: AvatarImageProps) {
  if (url) {
    return (
      <img
        src={url}
        alt={`Foto de ${displayName}`}
        className={cn('shrink-0 rounded-full border border-border object-cover', SIZES[size])}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={`Avatar de ${displayName}`}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/15 font-display text-accent',
        SIZES[size],
      )}
    >
      {initialsOf(displayName) || '?'}
    </span>
  );
}
