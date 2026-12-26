import type { CharacterLook } from '../../domain/characters/look';
import { partnershipRank } from '../../domain/companions/partnership';
import { cn } from '../../shared/cn';
import { RoomScene } from './RoomScene';
import { roomArt } from './rooms';

/**
 * Banner da amizade (pedido do dono, 23 a 25/12): a sala de jogos dos dois ganha coisas a cada nível
 * de parceria, e no sofá estão o personagem do jogador e o do amigo em destaque (ADR-092).
 */
export function FriendshipBanner({
  games,
  ...scene
}: {
  games: number;
  mine: CharacterLook;
  friend: CharacterLook;
  /** Medalhões da cabra pendurados na sala durante o Ano Novo Chinês (ADR-094). */
  party?: boolean;
  /** O que a pessoa pôs no quarto (`sala-…`, ADR-095). */
  decor?: string | null;
}) {
  const index = partnershipRank(games);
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
      <div className="relative w-full overflow-hidden max-sm:aspect-video sm:aspect-[2000/760] [mask-image:linear-gradient(black_70%,transparent)] xl:absolute xl:inset-y-0 xl:-right-44 xl:h-full xl:w-auto xl:[mask-image:linear-gradient(90deg,transparent,black_24%)] 2xl:right-0">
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
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/55 via-35% to-transparent to-60% max-xl:hidden" />
    </div>
  );
}
