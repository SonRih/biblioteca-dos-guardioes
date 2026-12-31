import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { RoomScene } from '../companions/RoomScene';

/** Um pedaço da sala, com a decoração posta. */
export function RoomPreview({
  look,
  decor,
  className,
}: {
  look: CharacterLook;
  decor: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative block aspect-[4/5] overflow-hidden rounded-xl', className)}
    >
      <RoomScene
        level={1}
        mine={look}
        decor={decor}
        className="absolute left-[-32%] top-0 h-full"
      />
    </span>
  );
}
