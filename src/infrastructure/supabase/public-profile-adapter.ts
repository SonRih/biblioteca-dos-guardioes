import type { HallGame } from '../../domain/journey/hall-of-fame';
import { describeTier } from '../../domain/progress/achievements';
import type { ShowcaseMedal } from '../../domain/progress/rewards';
import type { ProfileViewer } from '../../domain/profile/types';
import type { PublicProfilePort } from '../../domain/ports/public-profile-port';
import { LibraryFailure } from '../../domain/library/types';
import type { AppSupabaseClient } from './client';
import { createSupabaseStatsAdapter } from './stats-adapter';

const AVATAR_URL_TTL_SECONDS = 60 * 60;
/** Conclusões lidas para o Hall público: folga para uma vida de jogos. */
const HALL_LIMIT = 2000;
/** Jogos lidos para a seção Biblioteca do perfil, os mais recentes primeiro. */
const LIBRARY_LIMIT = 500;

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
        .select(
          'id, username, display_name, avatar_path, title:rewards!profiles_equipped_title_reward_id_fkey(name), border:rewards!profiles_equipped_border_reward_id_fkey(asset_ref)',
        )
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

      // O banner segue a seção Medalhas (achievements_visibility): a RLS decide.
      const banner = await client
        .from('profile_banners')
        .select('reward:rewards!inner(asset_ref)')
        .eq('user_id', profile.data.id)
        .maybeSingle();

      return {
        id: profile.data.id,
        username: profile.data.username,
        displayName: profile.data.display_name,
        avatarPath: profile.data.avatar_path,
        title: profile.data.title?.name ?? null,
        border: profile.data.border?.asset_ref ?? null,
        banner: banner.error ? null : (banner.data?.reward.asset_ref ?? null),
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

    async getWishlist(userId, viewer) {
      // Só o que a RLS libera (item ∧ seção Wishlist); preços não são pedidos.
      const { data, error } = await clientFor(viewer)
        .from('wishlist_items')
        .select('id, game:games!inner(title, cover_url, first_release_on, first_release_precision)')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .is('converted_at', null)
        .order('created_at', { ascending: false })
        .limit(24);
      if (error) {
        throw new Error('profile_lookup_failed');
      }
      return data.map((row) => ({
        id: row.id,
        title: row.game.title,
        coverUrl: row.game.cover_url,
        firstRelease: {
          date: row.game.first_release_on,
          precision: row.game.first_release_precision,
        },
      }));
    },

    async getLibrary(userId, viewer) {
      // Só o que a RLS libera; nada além de status, título e capa é pedido.
      const { data, error } = await clientFor(viewer)
        .from('user_games')
        .select('id, status, game:games!inner(title, cover_url)')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('status_changed_at', { ascending: false })
        .limit(LIBRARY_LIMIT);
      if (error) {
        throw new Error('profile_lookup_failed');
      }
      return data.map((row) => ({
        userGameId: row.id,
        title: row.game.title,
        coverUrl: row.game.cover_url,
        status: row.status,
      }));
    },

    async getHall(userId, viewer) {
      // Só o que a RLS libera; colunas além de data, tipo e modo não são pedidas.
      const { data, error } = await clientFor(viewer)
        .from('game_completions')
        .select(
          'id, user_game_id, completed_on, date_precision, kind, mode, created_at, user_game:user_games!inner(game:games!inner(title, cover_url))',
        )
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('completed_on', { ascending: false, nullsFirst: false })
        .limit(HALL_LIMIT);
      if (error) {
        throw new Error('profile_lookup_failed');
      }
      const games = new Map<string, HallGame>();
      for (const row of data) {
        const game = games.get(row.user_game_id) ?? {
          userGameId: row.user_game_id,
          title: row.user_game.game.title,
          coverUrl: row.user_game.game.cover_url,
          rating: null,
          completions: [],
          highlight: null,
        };
        game.completions.push({
          id: row.id,
          completedOn: { date: row.completed_on, precision: row.date_precision },
          kind: row.kind,
          mode: row.mode,
          platformId: null,
          durationSeconds: null,
          rating: null,
          createdAt: row.created_at,
        });
        games.set(row.user_game_id, game);
      }
      return [...games.values()];
    },

    async getConfirmedParticipants(completionId, viewer) {
      // O banco só entrega a quem está autenticado e pode ler a conclusão.
      if (viewer === 'anonymous') return [];
      const { data, error } = await sessionClient.rpc('completion_confirmed_participants', {
        p_completion_id: completionId,
      });
      if (error) {
        throw new Error('profile_lookup_failed');
      }
      return data.map((row) => ({
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
      }));
    },

    async getShowcase(userId, viewer) {
      // A RLS da vitrine e das medalhas segue achievements_visibility; evidence nunca é pedida.
      const { data, error } = await clientFor(viewer)
        .from('profile_showcase')
        .select(
          'slot, medal:user_platform_achievements!inner(id, tier, unlocked_at, achievement:platform_achievements!inner(key, name, description, icon, tiers:achievement_tiers(tier, threshold)))',
        )
        .eq('user_id', userId)
        .order('slot');
      if (error) {
        throw new Error('profile_lookup_failed');
      }
      return data.map((row): ShowcaseMedal => {
        const { medal } = row;
        const threshold =
          medal.achievement.tiers.find((tier) => tier.tier === medal.tier)?.threshold ?? 1;
        return {
          unlockId: medal.id,
          key: medal.achievement.key,
          name: medal.achievement.name,
          icon: medal.achievement.icon,
          tier: medal.tier,
          description: describeTier(medal.achievement.description, threshold),
          unlockedAt: medal.unlocked_at,
        };
      });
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
