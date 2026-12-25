import type { CharacterLook } from '../../domain/characters/look';
import { PARTNERSHIP_TIERS, partnershipLevel } from '../../domain/companions/partnership';
import { cn } from '../../shared/cn';
import { CharacterFigure } from '../characters/CharacterFigure';
import frente2 from './arte/sala-2-frente.webp';
import frente3 from './arte/sala-3-frente.webp';
import frente4 from './arte/sala-4-frente.webp';
import frente5 from './arte/sala-5-frente.webp';
import lanternas from './arte/sala-lanternas.webp';
import sala1 from './arte/sala-1.webp';
import sala2 from './arte/sala-2.webp';
import sala3 from './arte/sala-3.webp';
import sala4 from './arte/sala-4.webp';
import sala5 from './arte/sala-5.webp';

/**
 * Banner da amizade (pedido do dono, 23 a 25/12): a sala de jogos dos dois ganha coisas a cada nível
 * de parceria, e no sofá estão o personagem do jogador e o do amigo em destaque (ADR-092). A sala vem
 * em duas camadas (`scripts/arte/personagem.py`): o fundo, já com a sombra de quem senta, e o que
 * fica na frente dos pés.
 */
const SCENES = [
  { room: sala1, front: null },
  { room: sala2, front: frente2 },
  { room: sala3, front: frente3 },
  { room: sala4, front: frente4 },
  { room: sala5, front: frente5 },
] as const;

export function FriendshipBanner({
  games,
  mine,
  friend,
  party = false,
}: {
  games: number;
  mine: CharacterLook;
  friend: CharacterLook;
  /** Lanternas penduradas na sala durante o Ano Novo Chinês (ADR-094). */
  party?: boolean;
}) {
  const { tier } = partnershipLevel(games);
  const index = tier ? PARTNERSHIP_TIERS.findIndex((item) => item.label === tier.label) + 1 : 0;
  const scene = SCENES[Math.max(0, index - 1)] ?? SCENES[0];
  // No primeiro nível eles sentam em almofadas, mais perto do chão.
  const seat = index <= 1 ? 'top-[4.9%]' : 'top-0';
  return (
    <div
      aria-hidden="true"
      data-amizade={index}
      className="pointer-events-none relative -z-10 overflow-hidden xl:absolute xl:inset-0"
    >
      {/* A mesma cena, bem desfocada, enche o resto do cartão em telas largas. */}
      <img
        src={scene.room}
        alt=""
        className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-3xl max-xl:hidden"
      />
      <div className="relative w-full overflow-hidden max-sm:aspect-video sm:aspect-[2000/760] [mask-image:linear-gradient(black_70%,transparent)] xl:absolute xl:inset-y-0 xl:-right-44 xl:h-full xl:w-auto xl:[mask-image:linear-gradient(90deg,transparent,black_24%)] 2xl:right-0">
        <div className="absolute left-[46.75%] top-0 aspect-[2000/760] h-full -translate-x-1/2 sm:left-1/2">
          <img src={scene.room} alt="" className="absolute inset-0 size-full" />
          {party && <img src={lanternas} alt="" className="absolute inset-0 size-full" />}
          <CharacterFigure
            look={mine}
            pose="esq"
            className={cn('absolute left-[15.5%] h-[96%] w-[36%]', seat)}
          />
          <CharacterFigure
            look={friend}
            pose="dir"
            className={cn('absolute left-[42%] h-[96%] w-[36%]', seat)}
          />
          {scene.front && <img src={scene.front} alt="" className="absolute inset-0 size-full" />}
        </div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/55 via-35% to-transparent to-60% max-xl:hidden" />
    </div>
  );
}
