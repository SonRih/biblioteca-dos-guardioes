import { PARTNERSHIP_TIERS, partnershipLevel } from '../../domain/companions/partnership';
import amizade1 from './arte/amizade-1.webp';
import amizade2 from './arte/amizade-2.webp';
import amizade3 from './arte/amizade-3.webp';
import amizade4 from './arte/amizade-4.webp';
import amizade5 from './arte/amizade-5.webp';

/**
 * Banner da amizade (pedido do dono, 23 e 24/12): a sala de jogos dos dois amigos, que ganha
 * coisas a cada nível de parceria. Arte própria em 3D (`scripts/arte/amizade.py`).
 */
const SCENES = [amizade1, amizade2, amizade3, amizade4, amizade5] as const;

export function FriendshipBanner({ games }: { games: number }) {
  const { tier } = partnershipLevel(games);
  const index = tier ? PARTNERSHIP_TIERS.findIndex((item) => item.label === tier.label) + 1 : 0;
  const scene = SCENES[Math.max(0, index - 1)] ?? SCENES[0];
  return (
    <div
      aria-hidden="true"
      data-amizade={index}
      className="pointer-events-none relative -z-10 overflow-hidden xl:absolute xl:inset-0"
    >
      {/* A mesma cena, bem desfocada, enche o resto do cartão em telas largas. */}
      <img
        src={scene}
        alt=""
        className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-3xl max-xl:hidden"
      />
      <img
        src={scene}
        alt=""
        width={1600}
        height={608}
        className="relative w-full object-cover max-sm:aspect-video [mask-image:linear-gradient(black_70%,transparent)] xl:absolute xl:inset-y-0 xl:-right-44 2xl:right-0 xl:h-full xl:w-auto xl:max-w-none xl:[mask-image:linear-gradient(90deg,transparent,black_24%)]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/55 via-35% to-transparent to-60% max-xl:hidden" />
    </div>
  );
}
