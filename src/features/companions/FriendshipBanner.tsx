import { heroRoom } from '../../domain/companions/display';
import type { Companion } from '../../domain/companions/types';
import { cn } from '../../shared/cn';
import { useWardrobe } from '../progress/use-progress';
import { heroLook } from './figures';
import { RoomScene } from './RoomScene';
import { partyArt, roomArt } from './rooms';
import { useCompanions, useMyLook } from './use-companions';

/**
 * Banner da amizade (pedido do dono, 23 a 25/12): a sala dos dois, que muda de lugar a cada nível de parceria (ADR-126), com o
 * personagem do jogador e o do herói no sofá. Fica atrás do que estiver no quadro: em cima no celular, à direita no computador.
 */
export function FriendshipBanner({ hero }: { hero: Companion }) {
  const heroes = useCompanions().data ?? [];
  const mine = useMyLook();
  const wardrobe = useWardrobe().data;
  const decor = wardrobe?.decor ?? null;
  const level = heroRoom(hero);
  return (
    <div
      aria-hidden="true"
      data-amizade={level}
      className="pointer-events-none relative -z-10 overflow-hidden xl:absolute xl:inset-0"
    >
      {/* A mesma cena, bem desfocada, enche o resto do cartão em telas largas. */}
      <img
        src={roomArt(level).room}
        alt=""
        className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-3xl max-xl:hidden"
      />
      <div className="relative w-full overflow-hidden max-sm:aspect-video sm:aspect-[2000/760] [mask-image:linear-gradient(black_70%,transparent)] xl:absolute xl:inset-y-0 xl:right-0 xl:h-full xl:w-auto xl:translate-x-[26%] xl:[mask-image:linear-gradient(90deg,transparent,black_24%)] 2xl:translate-x-[16%] min-[112.5rem]:translate-x-0">
        <RoomScene
          level={level}
          mine={mine}
          friend={heroLook(hero, heroes)}
          party={partyArt(wardrobe?.events)}
          decor={decor}
          // No celular a sala é cortada dos lados; com decoração, o corte deixa o lado dela à vista.
          className={cn(
            'absolute top-0 h-full -translate-x-1/2 sm:left-1/2',
            decor ? 'left-[56%]' : 'left-[46.75%]',
          )}
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 via-42% to-transparent to-62% max-xl:hidden min-[112.5rem]:via-33% min-[112.5rem]:to-50%" />
    </div>
  );
}
