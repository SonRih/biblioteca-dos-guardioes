import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { RoomScene } from './RoomScene';
import { roomArt } from './rooms';

/**
 * Banner da amizade (pedido do dono, 23 a 25/12): a sala dos dois, que muda de lugar a cada nível de parceria (ADR-126), com o
 * personagem do jogador e o do amigo em destaque no sofá.
 */
export function FriendshipBanner({
  level: index,
  ...scene
}: {
  /** A sala em exibição (`heroRoom`). */
  level: number;
  mine: CharacterLook;
  friend: CharacterLook;
  /** O enfeite da festa de agora (`partyArt`). */
  party?: string | null;
  /** O que a pessoa pôs na sala (`sala-…`, ADR-095). */
  decor?: string | null;
}) {
  return (
    <div
      aria-hidden="true"
      data-amizade={index}
      className="pointer-events-none relative -z-10 overflow-hidden xl:absolute xl:inset-0"
    >
      {/* A mesma cena, bem desfocada, enche o resto do cartão em telas largas. */}
      <img
        src={roomArt(index).room}
        alt=""
        className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-3xl max-xl:hidden"
      />
      <div className="relative w-full overflow-hidden max-sm:aspect-video sm:aspect-[2000/760] [mask-image:linear-gradient(black_70%,transparent)] xl:absolute xl:inset-y-0 xl:-right-96 xl:h-full xl:w-auto xl:[mask-image:linear-gradient(90deg,transparent,black_24%)] 2xl:-right-52 min-[112.5rem]:right-0">
        <RoomScene
          level={index}
          {...scene}
          // No celular a sala é cortada dos lados; com decoração, o corte deixa o lado dela à vista.
          className={cn(
            'absolute top-0 h-full -translate-x-1/2 sm:left-1/2',
            scene.decor ? 'left-[56%]' : 'left-[46.75%]',
          )}
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 via-42% to-transparent to-62% max-xl:hidden min-[112.5rem]:via-33% min-[112.5rem]:to-50%" />
    </div>
  );
}
