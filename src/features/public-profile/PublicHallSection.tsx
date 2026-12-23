import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Link } from 'react-router';

import { numberCompletions, ordinalLabel } from '../../domain/journey/completions';
import { buildHallCards, type HallGame } from '../../domain/journey/hall-of-fame';
import type { ProfileViewer } from '../../domain/profile/types';
import { formatPartialDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';
import { SectionNote } from './SectionNote';
import { sectionMessage } from './section-message';
import { ShowAllButton } from './ShowAllButton';
import { usePublicProfileState } from './use-profile-state';

/** Jogos mostrados antes de "Ver tudo" (Fase 9A). */
const SHOWN = 12;

/**
 * Zerados no perfil público (Fase 7C): os jogos com conclusões que a RLS
 * libera para quem olha (conclusão ∧ jogo ∧ biblioteca). Conta só as
 * conclusões visíveis; nada visível, nada aparece.
 */
export function PublicHallSection({
  userId,
  viewer,
  heading = 'Zerados',
  name = '',
}: {
  userId: string;
  viewer: ProfileViewer;
  heading?: string;
  name?: string;
}) {
  const state = usePublicProfileState(userId, viewer);
  const { publicProfile } = useDependencies();
  const [expanded, setExpanded] = useState(false);
  const hall = useQuery({
    queryKey: ['public-hall', viewer, userId],
    queryFn: async () => {
      const games = await publicProfile.getHall(userId, viewer);
      return {
        games: new Map(games.map((game) => [game.userGameId, game])),
        cards: buildHallCards(games),
      };
    },
    staleTime: 5 * 60 * 1000,
    enabled: state.data?.hall.open ?? false,
  });
  const cards = hall.data?.cards ?? [];
  const games = hall.data?.games;
  const section = state.data?.hall;
  if (!state.data || !section || (section.open && hall.isPending)) {
    return null;
  }
  if (!section.open || cards.length === 0) {
    if (state.data.level >= 3) {
      return null;
    }
    return (
      <SectionNote id="titulo-hall-publico" title={heading}>
        {sectionMessage(
          name,
          {
            closed: 'Os zerados de {nome} são privados.',
            empty: '{nome} ainda não registrou jogos zerados.',
            unit: 'jogos zerados',
          },
          section,
          state.data,
        )}
      </SectionNote>
    );
  }
  return (
    <section aria-labelledby="titulo-hall-publico" className="flex flex-col gap-4">
      <h2 id="titulo-hall-publico" className="font-display text-2xl">
        {heading}
        <span className="ml-2 text-base text-muted">
          {cards.length === 1 ? '1 jogo zerado' : `${String(cards.length)} jogos zerados`}
        </span>
      </h2>
      <ul
        id="lista-hall-publico"
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 3xl:grid-cols-8"
      >
        {(expanded ? cards : cards.slice(0, SHOWN)).map((card) => (
          <li key={card.userGameId} className="flex flex-col gap-1 text-sm">
            <CoverImage title={card.title} url={card.coverUrl} />
            <span className="truncate">{card.title}</span>
            <span className="text-xs text-accent">
              {card.count > 1 ? `Zerado ${String(card.count)}×` : 'Zerado'}
              {card.last.date !== null && (
                <span className="text-muted"> · {formatPartialDate(card.last)}</span>
              )}
            </span>
            {viewer === 'session' && games?.has(card.userGameId) && (
              <CompletionDetails userGameId={card.userGameId} games={games} viewer={viewer} />
            )}
          </li>
        ))}
      </ul>
      {cards.length > SHOWN && (
        <ShowAllButton
          expanded={expanded}
          total={cards.length}
          controls="lista-hall-publico"
          onToggle={() => {
            setExpanded((value) => !value);
          }}
        />
      )}
    </section>
  );
}

/** Conclusões do jogo, com os amigos que confirmaram participação (Fase 9.1B). */
function CompletionDetails({
  userGameId,
  games,
  viewer,
}: {
  userGameId: string;
  games: Map<string, HallGame>;
  viewer: ProfileViewer;
}) {
  const numbered = numberCompletions(games.get(userGameId)?.completions ?? []);
  const [open, setOpen] = useState(false);
  return (
    <div className="text-xs">
      <button
        type="button"
        aria-expanded={open}
        className="cursor-pointer text-muted underline"
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        Conclusões
      </button>
      {open && (
        <ul className="mt-1 flex flex-col gap-1">
          {numbered.map((completion) => (
            <li key={completion.id}>
              <span>{ordinalLabel(completion)}</span>
              <ConfirmedParticipants completionId={completion.id} viewer={viewer} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Só quem confirmou: nome de exibição e @, com link para o perfil. Nada, se não houver. */
function ConfirmedParticipants({
  completionId,
  viewer,
}: {
  completionId: string;
  viewer: ProfileViewer;
}) {
  const { publicProfile } = useDependencies();
  const participants = useQuery({
    queryKey: ['public-completion-participants', viewer, completionId],
    queryFn: () => publicProfile.getConfirmedParticipants(completionId, viewer),
    staleTime: 5 * 60 * 1000,
  });
  const list = participants.data ?? [];
  if (list.length === 0) {
    return null;
  }
  return (
    <p className="text-muted">
      Com quem:{' '}
      {list.map((person, index) => (
        <span key={person.userId}>
          {index > 0 && ', '}
          <Link to={`/u/${person.username}`} className="underline">
            {person.displayName} (@{person.username})
          </Link>
        </span>
      ))}
    </p>
  );
}
