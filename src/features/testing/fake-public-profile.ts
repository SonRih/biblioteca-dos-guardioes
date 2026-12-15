import { vi } from 'vitest';

import type { HallGame } from '../../domain/journey/hall-of-fame';
import type { ProfileViewer, PublicProfile } from '../../domain/profile/types';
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
) {
  const port = {
    getProfile: vi.fn((username: string, viewer: ProfileViewer) =>
      Promise.resolve(results[viewer]?.[username] ?? null),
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
    getStats: vi.fn((userId: string, _year: number, viewer: ProfileViewer) =>
      Promise.resolve(stats[viewer]?.[userId] ?? null),
    ),
  } satisfies PublicProfilePort;
  return { port };
}
