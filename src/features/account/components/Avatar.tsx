import { cn } from '../../../shared/cn';
import { useAvatarUrl } from '../account-queries';
import { initialsOf } from '../initials';

interface AvatarProps {
  displayName: string;
  path: string | null;
  size?: 'md' | 'lg';
}

const SIZES = { md: 'size-10 text-sm', lg: 'size-24 text-3xl' };

export function Avatar({ displayName, path, size = 'md' }: AvatarProps) {
  const url = useAvatarUrl(path);

  if (path && url.data) {
    return (
      <img
        src={url.data}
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
