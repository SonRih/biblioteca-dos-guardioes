import { z } from 'zod';

import type { HallGame } from '../../domain/journey/hall-of-fame';
import { describeTier } from '../../domain/progress/achievements';
import type { ShowcaseMedal } from '../../domain/progress/rewards';
import type { ProfileViewer, PublicProfileState } from '../../domain/profile/types';
import type { PublicProfilePort, PublicStats } from '../../domain/ports/public-profile-port';
import { LibraryFailure } from '../../domain/library/types';
import type { AppSupabaseClient } from './client';
import { createSupabaseStatsAdapter } from './stats-adapter';

const AVATAR_URL_TTL_SECONDS = 60 * 60;
/** Conclusões lidas para o Hall público: folga para uma vida de jogos. */
const HALL_LIMIT = 2000;
/** Jogos lidos para a seção Biblioteca do perfil, os mais recentes primeiro. */
const LIBRARY_LIMIT = 2000;

/**
 * `session`: cliente do app (o que o usuário logado pode ver).
 * `anonymous`: cliente sem sessão (o que um visitante sem conta vê), usado na
 * pré-visualização. Os dois passam pela mesma RLS; nenhum filtra no cliente.
 */
/** PostgREST: função inexistente no schema. */
const MISSING_FUNCTION = 'PGRST202';

const sectionSchema = z.object({ open: z.boolean(), visible: z.number(), has_hidden: z.boolean() });
const stateSchema = z.object({
  level: z.number(),
  profile_open: z.boolean(),
  stats_open: z.boolean(),
  medals_open: z.boolean(),
  library: sectionSchema,
  hall: sectionSchema,
  wishlist: sectionSchema,
});
const toSection = (s: z.infer<typeof sectionSchema>) => ({
  open: s.open,
  visible: s.visible,
  hasHidden: s.has_hidden,
});

const gameDate = z.string().nullable();
const cardsSchema = z.array(
  z.object({
    user_game_id: z.string(),
    title: z.string(),
    cover_url: z.string().nullable(),
    rating: z.number().nullable(),
    masterpiece: z.boolean(),
    completions: z.array(
      z.object({
        id: z.string(),
        completed_on: gameDate,
        date_precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
        kind: z.enum(['MAIN', 'MAIN_PLUS_EXTRAS', 'FULL', 'CHALLENGE', 'OTHER']),
        mode: z.enum(['SOLO', 'COOP_LOCAL', 'COOP_ONLINE']),
        created_at: z.string(),
      }),
    ),
  }),
);
const previewSchema = z.object({
  library: z.array(
    z.object({
      id: z.string(),
      status: z.enum(['BACKLOG', 'PLAYING', 'ON_HOLD', 'COMPLETED', 'DROPPED']),
      title: z.string(),
      cover_url: z.string().nullable(),
    }),
  ),
  hall: z.array(
    z.object({
      id: z.string(),
      user_game_id: z.string(),
      completed_on: gameDate,
      date_precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
      kind: z.enum(['MAIN', 'MAIN_PLUS_EXTRAS', 'FULL', 'CHALLENGE', 'OTHER']),
      mode: z.enum(['SOLO', 'COOP_LOCAL', 'COOP_ONLINE']),
      created_at: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
    }),
  ),
  wishlist: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      first_release_on: gameDate,
      first_release_precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
    }),
  ),
  bio: z.object({ text: z.string().nullable() }).nullable(),
});

export function createSupabasePublicProfileAdapter(
  sessionClient: AppSupabaseClient,
  anonymousClient: AppSupabaseClient,
): PublicProfilePort {
  // `friend` não é outro cliente: é o dono pedindo ao servidor o que um amigo veria (ADR-068).
  const clientFor = (viewer: ProfileViewer) =>
    viewer === 'anonymous' ? anonymousClient : sessionClient;

  const stateOf = async (
    userId: string,
    viewer: ProfileViewer,
  ): Promise<PublicProfileState | null> => {
    const { data, error } = await clientFor(viewer).rpc('public_profile_state', {
      p_user_id: userId,
      ...(viewer === 'friend' ? { p_as: 'FRIENDS' } : {}),
    });
    if (error) {
      throw new Error('profile_lookup_failed');
    }
    if (data === null) {
      return null;
    }
    const row = stateSchema.parse(data);
    return {
      level: row.level,
      profileOpen: row.profile_open,
      statsOpen: row.stats_open,
      medalsOpen: row.medals_open,
      library: toSection(row.library),
      hall: toSection(row.hall),
      wishlist: toSection(row.wishlist),
    };
  };

  // Os itens do amigo simulado vêm do servidor; uma leitura serve às quatro seções da página.
  let previewCache: { at: number; data: Promise<z.infer<typeof previewSchema>> } | null = null;
  const friendPreview = () => {
    if (!previewCache || Date.now() - previewCache.at > 10_000) {
      previewCache = {
        at: Date.now(),
        data: (async () => {
          const { data, error } = await sessionClient.rpc('profile_preview_data', {
            p_as: 'FRIENDS',
          });
          if (error) {
            throw new Error('profile_lookup_failed');
          }
          return previewSchema.parse(data);
        })(),
      };
    }
    return previewCache.data;
  };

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

      // Amigo simulado: a bio e o banner só vêm se o servidor diz que ele os veria.
      const simulated = viewer === 'friend' ? await friendPreview() : null;
      const state = viewer === 'friend' ? await stateOf(profile.data.id, viewer) : null;
      const bio =
        simulated !== null
          ? { error: null, data: simulated.bio ? { bio: simulated.bio.text } : null }
          : await client
              .from('profile_bios')
              .select('bio')
              .eq('user_id', profile.data.id)
              .maybeSingle();
      if (bio.error) {
        throw new Error('profile_lookup_failed');
      }

      // O banner segue a seção Medalhas (achievements_visibility): a RLS decide.
      const banner =
        state && !state.medalsOpen
          ? { error: null, data: null }
          : await client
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

    getState: stateOf,

    async getAvatarUrl(path, viewer) {
      const { data, error } = await clientFor(viewer)
        .storage.from('avatars')
        .createSignedUrl(path, AVATAR_URL_TTL_SECONDS);
      // Sem permissão (política do Storage), não há foto: o cartão usa as iniciais.
      return error ? null : data.signedUrl;
    },

    async getWishlist(userId, viewer) {
      if (viewer === 'friend') {
        const preview = await friendPreview();
        return preview.wishlist.map((row) => ({
          id: row.id,
          title: row.title,
          coverUrl: row.cover_url,
          firstRelease: { date: row.first_release_on, precision: row.first_release_precision },
        }));
      }
      // Só título, capa e data: preços e anotação não saem do banco (ADR-089).
      const { data, error } = await clientFor(viewer).rpc('public_wishlist', {
        p_user_id: userId,
      });
      if (error) {
        // Banco ainda sem a migration da ADR-089: a seção fica vazia em vez de derrubar o perfil.
        if (error.code === MISSING_FUNCTION) return [];
        throw new Error('profile_lookup_failed');
      }
      return data.map((row) => ({
        id: row.id,
        title: row.title,
        coverUrl: row.cover_url,
        firstRelease: { date: row.first_release_on, precision: row.first_release_precision },
      }));
    },

    async getLibrary(userId, viewer) {
      if (viewer === 'friend') {
        const preview = await friendPreview();
        return preview.library.map((row) => ({
          userGameId: row.id,
          title: row.title,
          coverUrl: row.cover_url,
          status: row.status,
        }));
      }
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
      if (viewer === 'friend') {
        const preview = await friendPreview();
        const byGame = new Map<string, HallGame>();
        for (const row of preview.hall) {
          const game = byGame.get(row.user_game_id) ?? {
            userGameId: row.user_game_id,
            title: row.title,
            coverUrl: row.cover_url,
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
          byGame.set(row.user_game_id, game);
        }
        return [...byGame.values()];
      }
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
      // Amigo simulado: a vitrine segue a seção Medalhas, decidida pelo servidor.
      if (viewer === 'friend' && !(await stateOf(userId, viewer))?.medalsOpen) {
        return [];
      }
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

    async getCards(userId, viewer) {
      const { data, error } = await clientFor(viewer).rpc('public_card_showcase', {
        p_user_id: userId,
        ...(viewer === 'friend' ? { p_as: 'FRIENDS' } : {}),
      });
      if (error) {
        throw new Error('profile_lookup_failed');
      }
      return cardsSchema.parse(data).map((row): HallGame => ({
        userGameId: row.user_game_id,
        title: row.title,
        coverUrl: row.cover_url,
        rating: row.rating,
        masterpiece: row.masterpiece,
        completions: row.completions.map((item) => ({
          id: item.id,
          completedOn: { date: item.completed_on, precision: item.date_precision },
          kind: item.kind,
          mode: item.mode,
          platformId: null,
          durationSeconds: null,
          rating: null,
          createdAt: item.created_at,
        })),
        highlight: null,
      }));
    },

    async getStats(userId, year, viewer) {
      if (viewer === 'friend' && !(await stateOf(userId, viewer))?.statsOpen) {
        return null;
      }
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
        // Mesma leitura da aba Tempo (13D, doc 18 regra 20). É complemento: se faltar, o bloco só
        // mostra o que tem.
        let totals: PublicStats['totals'] = null;
        try {
          const [inYear, lifetime] = await Promise.all([
            stats.gameTotals(query, 1, userId),
            stats.gameTotals({ ...query, period: null }, 1, userId),
          ]);
          totals = { year: inYear, lifetime };
        } catch {
          totals = null;
        }
        return { overview, heatmap, totals };
      } catch (error) {
        if (error instanceof LibraryFailure && error.code === 'forbidden') {
          return null;
        }
        throw error;
      }
    },
  };
}
