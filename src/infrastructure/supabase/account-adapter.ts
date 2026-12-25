import { parseLook } from '../../domain/characters/look';
import type { PostgrestError } from '@supabase/supabase-js';

import {
  AccountFailure,
  type Account,
  type Settings,
  type UsernameAvailability,
} from '../../domain/account/types';
import type { AccountPort, SettingsUpdate } from '../../domain/ports/account-port';
import type { AppSupabaseClient } from './client';
import type { Database } from './database.types';

type SettingsRow = Database['public']['Tables']['user_settings']['Row'];
type SettingsPatch = Database['public']['Tables']['user_settings']['Update'];

const AVATAR_BUCKET = 'avatars';
const AVATAR_URL_TTL_SECONDS = 60 * 60;

const AVAILABILITY = new Set<UsernameAvailability>([
  'available',
  'current',
  'taken',
  'reserved',
  'invalid',
]);

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Traduz erros do PostgREST/Storage para códigos da conta, sem vazar detalhes. */
export function toAccountFailure(error: unknown): AccountFailure {
  if (error instanceof AccountFailure) {
    return error;
  }
  if (error instanceof TypeError) {
    return new AccountFailure('network');
  }
  if (typeof error === 'object' && error !== null) {
    const { code, hint, message, status, statusCode } = error as Partial<PostgrestError> & {
      status?: number;
      statusCode?: string;
    };
    if (code === '23505' && message?.includes('profiles_username_key')) {
      return new AccountFailure('username_taken');
    }
    if (code === '23514' && hint === 'username_reserved') {
      return new AccountFailure('username_reserved');
    }
    if (code === '23514' || code === '22023' || code === '22P02' || code === '23502') {
      return new AccountFailure('invalid_input');
    }
    if (code === 'PGRST116' || code === 'P0002') {
      return new AccountFailure('not_found');
    }
    if (status === 413 || statusCode === '413') {
      return new AccountFailure('file_too_large');
    }
    if (status === 415 || statusCode === '415' || message?.toLowerCase().includes('mime type')) {
      return new AccountFailure('file_type');
    }
  }
  return new AccountFailure('unknown');
}

async function run<R extends { error: unknown }>(operation: () => PromiseLike<R>): Promise<R> {
  let result: R;
  try {
    result = await operation();
  } catch (error) {
    throw toAccountFailure(error);
  }
  if (result.error) {
    throw toAccountFailure(result.error);
  }
  return result;
}

/** Como `run`, mas exige `data` (consulta de linha única do próprio usuário). */
async function runData<R extends { data: unknown; error: unknown }>(
  operation: () => PromiseLike<R>,
): Promise<NonNullable<R['data']>> {
  const { data } = await run(operation);
  if (data === null || data === undefined) {
    throw new AccountFailure('not_found');
  }
  return data;
}

function toSettings(row: SettingsRow): Settings {
  return {
    timezone: row.timezone,
    onboardingCompletedAt: row.onboarding_completed_at,
    profileVisibility: row.profile_visibility,
    libraryVisibility: row.library_visibility,
    defaultGameVisibility: row.default_game_visibility,
    defaultCompletionVisibility: row.default_completion_visibility,
    defaultMomentVisibility: row.default_moment_visibility,
    defaultCaptureVisibility: row.default_capture_visibility,
    statsVisibility: row.stats_visibility,
    achievementsVisibility: row.achievements_visibility,
    look: parseLook(row.character_look),
  };
}

function toSettingsPatch(update: SettingsUpdate): SettingsPatch {
  const patch: SettingsPatch = {};
  if (update.timezone !== undefined) patch.timezone = update.timezone;
  if (update.profileVisibility) patch.profile_visibility = update.profileVisibility;
  if (update.libraryVisibility) patch.library_visibility = update.libraryVisibility;
  if (update.defaultGameVisibility) patch.default_game_visibility = update.defaultGameVisibility;
  if (update.defaultCompletionVisibility) {
    patch.default_completion_visibility = update.defaultCompletionVisibility;
  }
  if (update.defaultMomentVisibility)
    patch.default_moment_visibility = update.defaultMomentVisibility;
  if (update.defaultCaptureVisibility)
    patch.default_capture_visibility = update.defaultCaptureVisibility;
  if (update.statsVisibility) patch.stats_visibility = update.statsVisibility;
  if (update.achievementsVisibility) patch.achievements_visibility = update.achievementsVisibility;
  return patch;
}

export function createSupabaseAccountAdapter(client: AppSupabaseClient): AccountPort {
  return {
    async getAccount(userId) {
      const [profile, bio, settings, banner] = await Promise.all([
        runData(() =>
          client
            .from('profiles')
            .select(
              'id, username, display_name, avatar_path, title:rewards!profiles_equipped_title_reward_id_fkey(name), border:rewards!profiles_equipped_border_reward_id_fkey(asset_ref)',
            )
            .eq('id', userId)
            .single(),
        ),
        run(() => client.from('profile_bios').select('bio').eq('user_id', userId).maybeSingle()),
        runData(() => client.from('user_settings').select('*').eq('user_id', userId).single()),
        run(() =>
          client
            .from('profile_banners')
            .select('reward:rewards!inner(asset_ref)')
            .eq('user_id', userId)
            .maybeSingle(),
        ),
      ]);
      const account: Account = {
        profile: {
          id: profile.id,
          username: profile.username,
          displayName: profile.display_name,
          avatarPath: profile.avatar_path,
          bio: bio.data?.bio ?? null,
          title: profile.title?.name ?? null,
          border: profile.border?.asset_ref ?? null,
          banner: banner.data?.reward.asset_ref ?? null,
        },
        settings: toSettings(settings),
      };
      return account;
    },

    async isUsernameAvailable(username) {
      const { data } = await run(() =>
        client.rpc('is_username_available', { p_username: username }),
      );
      return AVAILABILITY.has(data as UsernameAvailability)
        ? (data as UsernameAvailability)
        : 'invalid';
    },

    async completeOnboarding(input) {
      await run(() =>
        client.rpc('complete_onboarding', {
          p_username: input.username,
          p_display_name: input.displayName,
          p_timezone: input.timezone,
          p_profile_visibility: input.visibility.profileVisibility,
          p_library_visibility: input.visibility.libraryVisibility,
          p_default_game_visibility: input.visibility.defaultGameVisibility,
          p_default_completion_visibility: input.visibility.defaultCompletionVisibility,
          p_default_moment_visibility: input.visibility.defaultMomentVisibility,
          p_default_capture_visibility: input.visibility.defaultCaptureVisibility,
          p_achievements_visibility: input.visibility.achievementsVisibility,
          p_stats_visibility: input.visibility.statsVisibility,
        }),
      );
    },

    async updateProfile(userId, update) {
      if (update.username !== undefined || update.displayName !== undefined) {
        await run(() =>
          client
            .from('profiles')
            .update({
              ...(update.username !== undefined && { username: update.username }),
              ...(update.displayName !== undefined && { display_name: update.displayName }),
            })
            .eq('id', userId),
        );
      }
      if (update.bio !== undefined) {
        await run(() =>
          client
            .from('profile_bios')
            .update({ bio: update.bio === '' ? null : update.bio })
            .eq('user_id', userId),
        );
      }
    },

    async updateSettings(userId, update) {
      const data = await runData(() =>
        client
          .from('user_settings')
          .update(toSettingsPatch(update))
          .eq('user_id', userId)
          .select('*')
          .single(),
      );
      return toSettings(data);
    },

    async replaceAvatar(userId, image, previousPath) {
      const extension = EXTENSIONS[image.type];
      if (!extension) {
        throw new AccountFailure('file_type');
      }
      // Nome novo a cada troca: URLs antigas em cache não mostram a foto nova.
      const path = `${userId}/avatar/${crypto.randomUUID()}.${extension}`;
      await run(() =>
        client.storage.from(AVATAR_BUCKET).upload(path, image, {
          contentType: image.type,
          upsert: false,
          cacheControl: '3600',
        }),
      );
      try {
        await run(() => client.from('profiles').update({ avatar_path: path }).eq('id', userId));
      } catch (error) {
        await client.storage.from(AVATAR_BUCKET).remove([path]);
        throw error;
      }
      if (previousPath) {
        // Melhor esforço: o arquivo antigo não é mais referenciado.
        await client.storage.from(AVATAR_BUCKET).remove([previousPath]);
      }
      return path;
    },

    async removeAvatar(userId, path) {
      await run(() => client.from('profiles').update({ avatar_path: null }).eq('id', userId));
      await client.storage.from(AVATAR_BUCKET).remove([path]);
    },

    async getAvatarUrl(path) {
      const data = await runData(() =>
        client.storage.from(AVATAR_BUCKET).createSignedUrl(path, AVATAR_URL_TTL_SECONDS),
      );
      return data.signedUrl;
    },
  };
}
