import { useQuery } from '@tanstack/react-query';

import type { ProfileViewer } from '../../domain/profile/types';
import { isUpcoming } from '../../domain/wishlist/wishlist';
import { formatPartialDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';

/**
 * Wishlist no perfil público (Fase 7B, ADR-048): os jogos que a RLS libera para
 * quem olha (item ∧ seção Wishlist), sem preços. Nada visível, nada aparece.
 */
export function PublicWishlistSection({
  userId,
  viewer,
}: {
  userId: string;
  viewer: ProfileViewer;
}) {
  const { publicProfile } = useDependencies();
  const wishlist = useQuery({
    queryKey: ['public-wishlist', viewer, userId],
    queryFn: () => publicProfile.getWishlist(userId, viewer),
    staleTime: 5 * 60 * 1000,
  });
  const games = wishlist.data ?? [];
  if (games.length === 0) {
    return null;
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section aria-labelledby="titulo-wishlist-publica" className="flex flex-col gap-4">
      <h2 id="titulo-wishlist-publica" className="font-display text-2xl">
        Wishlist
      </h2>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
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
