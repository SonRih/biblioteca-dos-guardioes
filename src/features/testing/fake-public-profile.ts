import { vi } from 'vitest';

import type { HallGame } from '../../domain/journey/hall-of-fame';
import type { ProfileViewer, PublicProfile, PublicProfileState } from '../../domain/profile/types';
import type { ShowcaseMedal } from '../../domain/progress/rewards';
import type {
  ConfirmedParticipant,
  PublicLibraryGame,
  PublicProfilePort,
  PublicStats,
  PublicWishlistGame,
} from '../../domain/ports/public-profile-port';

/**
 * Simula o que a RLS devolveria para cada tipo de visitante: os testes dizem
 * explicitamente o resultado por `viewer`, como o banco faria.
 */
export function createFakePublicProfiles(
  results: Partial<Record<ProfileViewer, Record<string, PublicProfile | null>>> = {},
  stats: Partial<Record<ProfileViewer, Record<string, PublicStats | null>>> = {},
  wishlists: Partial<Record<ProfileViewer, Record<string, PublicWishlistGame[]>>> = {},
  halls: Partial<Record<ProfileViewer, Record<string, HallGame[]>>> = {},
  showcases: Partial<Record<ProfileViewer, Record<string, ShowcaseMedal[]>>> = {},
  libraries: Partial<Record<ProfileViewer, Record<string, PublicLibraryGame[]>>> = {},
  participants: Record<string, ConfirmedParticipant[]> = {},
  /** Estado das seções por leitor; sem ele, deriva do que cada leitor recebe (tudo aberto). */
  states: Partial<Record<ProfileViewer, Record<string, Partial<PublicProfileState>>>> = {},
) {
  const stateOf = (userId: string, viewer: ProfileViewer): PublicProfileState => {
    const section = (count: number) => ({ open: true, visible: count, hasHidden: false });
    return {
      level: viewer === 'session' ? 1 : viewer === 'friend' ? 1 : 0,
      profileOpen: true,
      statsOpen: true,
      medalsOpen: true,
      library: section(libraries[viewer]?.[userId]?.length ?? 0),
      hall: section(new Set((halls[viewer]?.[userId] ?? []).map((game) => game.userGameId)).size),
      wishlist: section(wishlists[viewer]?.[userId]?.length ?? 0),
      ...states[viewer]?.[userId],
    };
  };
  const port = {
    getProfile: vi.fn((username: string, viewer: ProfileViewer) =>
      Promise.resolve(results[viewer]?.[username] ?? null),
    ),
    getState: vi.fn((userId: string, viewer: ProfileViewer) =>
      Promise.resolve(stateOf(userId, viewer)),
    ),
    getAvatarUrl: vi.fn((path: string) => Promise.resolve(`https://storage.teste/${path}`)),
    getWishlist: vi.fn((userId: string, viewer: ProfileViewer) =>
      Promise.resolve(wishlists[viewer]?.[userId] ?? []),
    ),
    getHall: vi.fn((userId: string, viewer: ProfileViewer) =>
      Promise.resolve(halls[viewer]?.[userId] ?? []),
    ),
    getLibrary: vi.fn((userId: string, viewer: ProfileViewer) =>
      Promise.resolve(libraries[viewer]?.[userId] ?? []),
    ),
    getConfirmedParticipants: vi.fn((completionId: string, viewer: ProfileViewer) =>
      Promise.resolve(viewer === 'anonymous' ? [] : (participants[completionId] ?? [])),
    ),
    getShowcase: vi.fn((userId: string, viewer: ProfileViewer) =>
      Promise.resolve(showcases[viewer]?.[userId] ?? []),
    ),
    getCards: vi.fn<PublicProfilePort['getCards']>(() => Promise.resolve([])),
    getStats: vi.fn((userId: string, _year: number, viewer: ProfileViewer) =>
      Promise.resolve(stats[viewer]?.[userId] ?? null),
    ),
  } satisfies PublicProfilePort;
  return { port };
}
