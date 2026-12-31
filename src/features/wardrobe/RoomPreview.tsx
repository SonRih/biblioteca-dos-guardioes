import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { RoomScene } from '../companions/RoomScene';
import { useMyRoom } from '../companions/use-companions';

/** A sala de vocês inteira, com a decoração posta. */
export function RoomPreview({
  look,
  decor,
  className,
}: {
  look: CharacterLook;
  decor: string | null;
  className?: string;
}) {
  const { level, friend } = useMyRoom();
  return (
    <span
      aria-hidden="true"
      className={cn('relative block aspect-[5/2] w-full overflow-hidden rounded-xl', className)}
    >
      <RoomScene
        level={level}
        mine={look}
        friend={friend}
        decor={decor}
        className="absolute left-1/2 top-0 h-full -translate-x-1/2"
      />
    </span>
  );
}
