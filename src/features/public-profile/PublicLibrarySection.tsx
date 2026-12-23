import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type { ProfileViewer } from '../../domain/profile/types';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';
import { STATUS_LABELS } from '../library/labels';
import { SectionNote } from './SectionNote';
import { sectionMessage } from './section-message';
import { ShowAllButton } from './ShowAllButton';
import { usePublicProfileState } from './use-profile-state';

/** Jogos mostrados antes de "Ver tudo". */
const SHOWN = 12;

/**
 * Biblioteca no perfil público (Fase 9A): os jogos que a RLS libera para quem
 * olha (jogo ∧ seção Biblioteca, a mais restritiva), com título, capa e status.
 * Nada visível, nada aparece.
 */
export function PublicLibrarySection({
  userId,
  viewer,
  name,
}: {
  userId: string;
  viewer: ProfileViewer;
  name: string;
}) {
  const state = usePublicProfileState(userId, viewer);
  const { publicProfile } = useDependencies();
  const [expanded, setExpanded] = useState(false);
  const library = useQuery({
    queryKey: ['public-library', viewer, userId],
    queryFn: () => publicProfile.getLibrary(userId, viewer),
    staleTime: 5 * 60 * 1000,
    enabled: state.data?.library.open ?? false,
  });
  const games = library.data ?? [];
  const section = state.data?.library;
  if (!state.data || !section || (section.open && library.isPending)) {
    return null;
  }
  if (!section.open || games.length === 0) {
    // O dono olhando a própria página não precisa ser avisado do que ele mesmo sabe.
    if (state.data.level >= 3) {
      return null;
    }
    return (
      <SectionNote id="titulo-biblioteca-publica" title="Biblioteca">
        {sectionMessage(
          name,
          {
            closed: 'A biblioteca de {nome} é privada.',
            empty: '{nome} ainda não tem jogos na biblioteca.',
            unit: 'jogos',
          },
          section,
          state.data,
        )}
      </SectionNote>
    );
  }
  return (
    <section aria-labelledby="titulo-biblioteca-publica" className="flex flex-col gap-4">
      <h2 id="titulo-biblioteca-publica" className="font-display text-2xl">
        Biblioteca
        <span className="ml-2 text-base text-muted">
          {section.visible === 1 ? '1 jogo' : `${String(section.visible)} jogos`}
        </span>
      </h2>
      <ul
        id="lista-biblioteca-publica"
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 3xl:grid-cols-8"
      >
        {(expanded ? games : games.slice(0, SHOWN)).map((game) => (
          <li key={game.userGameId} className="flex flex-col gap-1 text-sm">
            <CoverImage title={game.title} url={game.coverUrl} />
            <span className="truncate">{game.title}</span>
            <span className="text-xs text-muted">{STATUS_LABELS[game.status]}</span>
          </li>
        ))}
      </ul>
      {games.length > SHOWN && (
        <ShowAllButton
          expanded={expanded}
          total={section.visible}
          controls="lista-biblioteca-publica"
          onToggle={() => {
            setExpanded((value) => !value);
          }}
        />
      )}
    </section>
  );
}
