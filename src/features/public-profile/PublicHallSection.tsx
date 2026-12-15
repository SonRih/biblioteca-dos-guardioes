import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { buildHallCards } from '../../domain/journey/hall-of-fame';
import type { ProfileViewer } from '../../domain/profile/types';
import { formatPartialDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';
import { ShowAllButton } from './ShowAllButton';

/** Jogos mostrados antes de "Ver tudo" (Fase 9A). */
const SHOWN = 12;

/**
 * Hall da Fama no perfil público (Fase 7C): os jogos com conclusões que a RLS
 * libera para quem olha (conclusão ∧ jogo ∧ biblioteca). Conta só as
 * conclusões visíveis; nada visível, nada aparece.
 */
export function PublicHallSection({ userId, viewer }: { userId: string; viewer: ProfileViewer }) {
  const { publicProfile } = useDependencies();
  const [expanded, setExpanded] = useState(false);
  const hall = useQuery({
    queryKey: ['public-hall', viewer, userId],
    queryFn: async () => buildHallCards(await publicProfile.getHall(userId, viewer)),
    staleTime: 5 * 60 * 1000,
  });
  const cards = hall.data ?? [];
  if (cards.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="titulo-hall-publico" className="flex flex-col gap-4">
      <h2 id="titulo-hall-publico" className="font-display text-2xl">
        Hall da Fama
        <span className="ml-2 text-base text-muted">
          {cards.length === 1 ? '1 jogo zerado' : `${String(cards.length)} jogos zerados`}
        </span>
      </h2>
      <ul id="lista-hall-publico" className="grid grid-cols-3 gap-3 sm:grid-cols-4">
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
