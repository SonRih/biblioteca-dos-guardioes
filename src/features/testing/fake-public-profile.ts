import { vi } from 'vitest';

import type { ProfileViewer, PublicProfile } from '../../domain/profile/types';
import type { PublicProfilePort } from '../../domain/ports/public-profile-port';

/**
 * Simula o que a RLS devolveria para cada tipo de visitante: os testes dizem
 * explicitamente o resultado por `viewer`, como o banco faria.
 */
export function createFakePublicProfiles(
  results: Partial<Record<ProfileViewer, Record<string, PublicProfile | null>>> = {},
) {
  const port = {
    getProfile: vi.fn((username: string, viewer: ProfileViewer) =>
      Promise.resolve(results[viewer]?.[username] ?? null),
    ),
    getAvatarUrl: vi.fn((path: string) => Promise.resolve(`https://storage.teste/${path}`)),
  } satisfies PublicProfilePort;
  return { port };
}
