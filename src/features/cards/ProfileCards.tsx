import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { buildGameCards } from '../../domain/cards/cards';
import { buildHallCard } from '../../domain/journey/hall-of-fame';
import type { ProfileViewer } from '../../domain/profile/types';
import { useDependencies } from '../core/dependencies-context';
import { GameCardFace } from './CardFace';
import { cardsOfKey } from './use-cards';

/** As cartas que a pessoa escolheu mostrar (ADR-102). O servidor só manda o que quem olha pode ver. */
export function ProfileCards({
  userId,
  viewer,
  owner = false,
}: {
  userId: string;
  viewer: ProfileViewer;
  /** No próprio perfil, a seção vazia convida a escolher. */
  owner?: boolean;
}) {
  const { publicProfile } = useDependencies();
  const games = useQuery({
    queryKey: cardsOfKey(userId, viewer),
    queryFn: () => publicProfile.getCards(userId, viewer),
    staleTime: 5 * 60 * 1000,
  });
  // Uma a uma, na ordem escolhida: o número é o do álbum, que só o dono conhece.
  const cards = (games.data ?? []).flatMap((game) => {
    const hall = buildHallCard(game);
    return hall ? buildGameCards([hall]) : [];
  });
  if (cards.length === 0 && (!owner || !games.isSuccess)) return null;
  return (
    <section
      aria-labelledby="titulo-cartas-perfil"
      className="flex flex-col gap-5 overflow-hidden rounded-2xl border border-border bg-[radial-gradient(ellipse_60%_90%_at_50%_110%,rgb(176_88_205/0.3),transparent_72%)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titulo-cartas-perfil" className="font-display text-2xl">
          Cartas em destaque
        </h2>
        {owner && (
          <Link to="/cartas" className="tap text-sm text-accent hover:underline">
            {cards.length > 0 ? 'Trocar cartas' : 'Escolher cartas'}
          </Link>
        )}
      </div>
      {cards.length > 0 ? (
        <ul className="mx-auto grid w-full max-w-3xl grid-cols-3 gap-3 sm:gap-8">
          {cards.map((card) => (
            <li key={card.hall.userGameId}>
              <GameCardFace card={card} numbered={false} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">
          Abra uma carta do seu álbum e toque em Mostrar no perfil. Cabem três.
        </p>
      )}
    </section>
  );
}
