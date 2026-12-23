import { useQuery } from '@tanstack/react-query';

import type { ProfileViewer } from '../../domain/profile/types';
import { isUpcoming } from '../../domain/wishlist/wishlist';
import { formatPartialDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';
import { SectionNote } from './SectionNote';
import { sectionMessage } from './section-message';
import { usePublicProfileState } from './use-profile-state';

/**
 * Wishlist no perfil público (Fase 7B, ADR-048): os jogos que a RLS libera para
 * quem olha (item ∧ seção Wishlist), sem preços. Nada visível, nada aparece.
 */
export function PublicWishlistSection({
  userId,
  viewer,
  name,
}: {
  userId: string;
  viewer: ProfileViewer;
  name: string;
}) {
  const { publicProfile } = useDependencies();
  const state = usePublicProfileState(userId, viewer);
  const wishlist = useQuery({
    queryKey: ['public-wishlist', viewer, userId],
    queryFn: () => publicProfile.getWishlist(userId, viewer),
    staleTime: 5 * 60 * 1000,
    enabled: state.data?.wishlist.open ?? false,
  });
  const games = wishlist.data ?? [];
  const section = state.data?.wishlist;
  if (!state.data || !section || (section.open && wishlist.isPending)) {
    return null;
  }
  if (!section.open || games.length === 0) {
    if (state.data.level >= 3) {
      return null;
    }
    return (
      <SectionNote id="titulo-wishlist-publica" title="Wishlist">
        {sectionMessage(
          name,
          {
            closed: 'A wishlist de {nome} é privada.',
            empty: '{nome} ainda não tem jogos na wishlist.',
            unit: 'jogos da wishlist',
          },
          section,
          state.data,
        )}
      </SectionNote>
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section aria-labelledby="titulo-wishlist-publica" className="flex flex-col gap-4">
      <h2 id="titulo-wishlist-publica" className="font-display text-2xl">
        Wishlist
      </h2>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 3xl:grid-cols-8">
        {games.map((game) => (
          <li key={game.id} className="flex flex-col gap-1 text-sm">
            <CoverImage title={game.title} url={game.coverUrl} />
            <span className="truncate">{game.title}</span>
            {isUpcoming(game.firstRelease, today) && (
              <span className="text-xs text-accent">
                Lança em {formatPartialDate(game.firstRelease)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
