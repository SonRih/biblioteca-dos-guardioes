import type { ProfileViewer } from '../../domain/profile/types';
import type { PublicProfilePort } from '../../domain/ports/public-profile-port';
import { LibraryFailure } from '../../domain/library/types';
import type { AppSupabaseClient } from './client';
import { createSupabaseStatsAdapter } from './stats-adapter';

const AVATAR_URL_TTL_SECONDS = 60 * 60;

/**
 * `session`: cliente do app (o que o usuário logado pode ver).
 * `anonymous`: cliente sem sessão (o que um visitante sem conta vê), usado na
 * pré-visualização. Os dois passam pela mesma RLS; nenhum filtra no cliente.
 */
export function createSupabasePublicProfileAdapter(
  sessionClient: AppSupabaseClient,
  anonymousClient: AppSupabaseClient,
): PublicProfilePort {
  const clientFor = (viewer: ProfileViewer) =>
    viewer === 'anonymous' ? anonymousClient : sessionClient;

  return {
    async getProfile(username, viewer) {
      const client = clientFor(viewer);
      const profile = await client
        .from('profiles')
        .select('id, username, display_name, avatar_path')
        .eq('username', username)
        .maybeSingle();
      if (profile.error) {
        throw new Error('profile_lookup_failed');
      }
      if (!profile.data) {
        return null;
      }

      const bio = await client
        .from('profile_bios')
        .select('bio')
        .eq('user_id', profile.data.id)
        .maybeSingle();
      if (bio.error) {
        throw new Error('profile_lookup_failed');
      }

      return {
        id: profile.data.id,
        username: profile.data.username,
        displayName: profile.data.display_name,
        avatarPath: profile.data.avatar_path,
        bio: bio.data ? { visible: true, text: bio.data.bio } : { visible: false },
      };
    },

    async getAvatarUrl(path, viewer) {
      const { data, error } = await clientFor(viewer)
        .storage.from('avatars')
        .createSignedUrl(path, AVATAR_URL_TTL_SECONDS);
      // Sem permissão (política do Storage), não há foto: o cartão usa as iniciais.
      return error ? null : data.signedUrl;
    },

    async getStats(userId, year, viewer) {
      // Mesmo cliente do visitante: anônimo só passa se a seção for PUBLIC (ADR-046).
      const stats = createSupabaseStatsAdapter(clientFor(viewer));
      const query = {
        period: { from: `${String(year)}-01-01`, to: `${String(year)}-12-31` },
        platformId: null,
        genreId: null,
        status: null,
        trackingMode: null,
        includeImports: true,
      };
      try {
        const [overview, heatmap] = await Promise.all([
          stats.overview(query, userId),
          stats.heatmap(year, false, userId),
        ]);
        return { overview, heatmap };
      } catch (error) {
        if (error instanceof LibraryFailure && error.code === 'forbidden') {
          return null;
        }
        throw error;
      }
    },
  };
}
