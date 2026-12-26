import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';

import { DEFAULT_LOOK, parseLook, storedLook } from '../../domain/characters/look';
import { heroTitles } from '../../domain/companions/display';
import { CompanionFailure, type CompanionErrorCode } from '../../domain/companions/types';
import type { CompanionsPort } from '../../domain/ports/companions-port';
import { isNetworkFailure } from '../offline/network';
import type { AppSupabaseClient } from './client';

const listSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    nickname: z.string().nullable(),
    note: z.string().nullable(),
    color: z.string().nullable(),
    icon: z.string().nullable(),
    photo_path: z.string().nullable(),
    pinned: z.boolean(),
    linked_user_id: z.string().nullable(),
    linked_username: z.string().nullable(),
    linked_display_name: z.string().nullable(),
    completions_count: z.number(),
    games_count: z.number(),
    games_last_12m: z.number(),
    first_completed_on: z.string().nullable(),
    last_completed_on: z.string().nullable(),
    together_seconds: z.coerce.number(),
    with_duration: z.number(),
    character_look: z.unknown().optional(),
    // Servidor anterior à ADR-099: sem vitrine.
    title_key: z.string().nullable().default(null),
    room_level: z.number().nullable().default(null),
    pose: z.enum(['vitoria']).nullable().catch(null).default(null),
  }),
);

const titlesSchema = z.array(
  z.object({ key: z.string(), value: z.number(), target: z.number(), done: z.boolean() }),
);

const overviewSchema = z.object({
  heroes: z.number(),
  games_together: z.number(),
  completions_together: z.number(),
  together_dated: z.number(),
  dated_completions: z.number(),
  together_seconds: z.coerce.number(),
  together_with_duration: z.number(),
  recent: z.array(
    z.object({
      completion_id: z.string(),
      user_game_id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      completed_on: z.string().nullable(),
      date_precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
      heroes: z.array(z.object({ id: z.string(), name: z.string() })),
    }),
  ),
});

const completionsSchema = z.array(
  z.object({
    completion_id: z.string(),
    user_game_id: z.string(),
    game_id: z.string(),
    game_title: z.string(),
    cover_url: z.string().nullable(),
    completed_on: z.string().nullable(),
    date_precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
    kind: z.string(),
    mode: z.enum(['SOLO', 'COOP_LOCAL', 'COOP_ONLINE']),
    rating: z.coerce.number().nullable(),
  }),
);

const PHOTO_BUCKET = 'companion-photos';
const PHOTO_URL_TTL_SECONDS = 60 * 60;
const PHOTO_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const HINTS: Record<string, CompanionErrorCode> = {
  companion_name_taken: 'name_taken',
  companion_in_use: 'in_use',
  not_friends: 'not_friends',
  friend_already_linked: 'friend_already_linked',
  different_friends: 'different_friends',
};

function toFailure(error: unknown): CompanionFailure {
  if (error instanceof CompanionFailure) {
    return error;
  }
  if (error instanceof TypeError || isNetworkFailure(error)) {
    return new CompanionFailure('network');
  }
  const { code, hint } = (error ?? {}) as Partial<PostgrestError>;
  const byHint = hint ? HINTS[hint] : undefined;
  if (byHint) {
    return new CompanionFailure(byHint);
  }
  if (code === 'P0002') return new CompanionFailure('not_found');
  if (code === '42501') return new CompanionFailure('not_owned');
  if (code === '23505') return new CompanionFailure('name_taken');
  if (code === '23514' || code === '22023') return new CompanionFailure('invalid_input');
  return new CompanionFailure('unknown');
}

async function call<R extends { error: unknown }>(operation: () => PromiseLike<R>): Promise<R> {
  let result: R;
  try {
    result = await operation();
  } catch (error) {
    throw toFailure(error);
  }
  if (result.error) {
    throw toFailure(result.error);
  }
  return result;
}

/** Companheiros (ADR-071): leitura e escrita só por RPC; a RLS deixa só o dono ver. */
export function createSupabaseCompanionsAdapter(client: AppSupabaseClient): CompanionsPort {
  return {
    async list() {
      const { data } = await call(() => client.rpc('list_companions'));
      return listSchema.parse(data).map((row) => ({
        id: row.id,
        name: row.name,
        nickname: row.nickname,
        note: row.note,
        color: row.color,
        icon: row.icon,
        photoPath: row.photo_path,
        look: parseLook(row.character_look),
        titleKey: row.title_key,
        roomLevel: row.room_level,
        pose: row.pose,
        pinned: row.pinned,
        linkedUserId: row.linked_user_id,
        linkedUsername: row.linked_username,
        linkedDisplayName: row.linked_display_name,
        completionsCount: row.completions_count,
        gamesCount: row.games_count,
        gamesLast12m: row.games_last_12m,
        firstCompletedOn: row.first_completed_on,
        lastCompletedOn: row.last_completed_on,
        togetherSeconds: row.together_seconds,
        withDuration: row.with_duration,
      }));
    },

    async completions(companionId) {
      const { data } = await call(() =>
        client.rpc('companion_completions', { p_companion_id: companionId }),
      );
      return completionsSchema.parse(data).map((row) => ({
        completionId: row.completion_id,
        userGameId: row.user_game_id,
        gameId: row.game_id,
        title: row.game_title,
        coverUrl: row.cover_url,
        completedOn: row.completed_on,
        precision: row.date_precision,
        kind: row.kind,
        mode: row.mode,
        rating: row.rating,
      }));
    },

    async save(input) {
      await call(() =>
        client.rpc('save_companion', {
          p_id: input.id,
          p_name: input.name,
          p_nickname: input.nickname ?? undefined,
          p_note: input.note ?? undefined,
          p_color: input.color ?? undefined,
          p_icon: input.icon ?? undefined,
        }),
      );
    },

    async merge(fromId, intoId) {
      await call(() => client.rpc('merge_companions', { p_from: fromId, p_into: intoId }));
    },

    async link(companionId, friendUserId) {
      await call(() =>
        client.rpc('link_companion', {
          p_companion_id: companionId,
          p_friend_id: friendUserId ?? undefined,
        }),
      );
    },

    async remove(companionId) {
      await call(() => client.rpc('delete_companion', { p_companion_id: companionId }));
      // A foto do herói apagado vira órfã; o expurgo diário remove (ADR-079).
    },

    async setPhoto(companionId, image) {
      let uploaded: string | null = null;
      if (image) {
        const extension = PHOTO_EXTENSIONS[image.type];
        if (!extension) {
          throw new CompanionFailure('photo_invalid');
        }
        const { data: session } = await call(() => client.auth.getSession());
        const userId = session.session?.user.id;
        if (!userId) {
          throw new CompanionFailure('unknown');
        }
        // Nome novo a cada troca: URL antiga em cache não mostra a foto nova.
        uploaded = `${userId}/companions/${crypto.randomUUID()}.${extension}`;
        await call(() =>
          client.storage.from(PHOTO_BUCKET).upload(uploaded ?? '', image, {
            contentType: image.type,
            upsert: false,
            cacheControl: '3600',
          }),
        );
      }
      let previous: string | null;
      try {
        const { data } = await call(() =>
          client.rpc('set_companion_photo', {
            p_companion_id: companionId,
            p_path: uploaded ?? undefined,
          }),
        );
        previous = data;
      } catch (error) {
        if (uploaded) {
          await client.storage.from(PHOTO_BUCKET).remove([uploaded]);
        }
        throw error;
      }
      if (previous) {
        // Melhor esforço: o arquivo antigo não é mais referenciado (o expurgo pega o que sobrar).
        await client.storage.from(PHOTO_BUCKET).remove([previous]);
      }
    },

    async setPinned(companionId, pinned) {
      await call(() =>
        client.rpc('set_companion_pinned', { p_companion_id: companionId, p_pinned: pinned }),
      );
    },

    async titles(companionId) {
      const { data } = await call(() =>
        client.rpc('companion_titles', { p_companion_id: companionId }),
      );
      return heroTitles(titlesSchema.parse(data));
    },

    async setDisplay(companionId, { titleKey, roomLevel, pose }) {
      await call(() =>
        client.rpc('set_companion_display', {
          p_companion_id: companionId,
          p_title: titleKey ?? undefined,
          p_room: roomLevel ?? undefined,
          p_pose: pose ?? undefined,
        }),
      );
    },

    async setLook(companionId, look) {
      await call(() =>
        client.rpc('set_character', {
          p_companion_id: companionId ?? undefined,
          p_look: look ? storedLook(look) : undefined,
        }),
      );
    },

    async versions() {
      const { data } = await call(() =>
        client.from('character_versions').select('id, name, look').order('created_at'),
      );
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        look: parseLook(row.look) ?? DEFAULT_LOOK,
      }));
    },

    async saveVersion(id, name, look) {
      await call(() =>
        client.rpc('save_character_version', {
          p_id: id ?? undefined,
          p_name: name,
          p_look: storedLook(look),
        }),
      );
    },

    async removeVersion(id) {
      await call(() => client.rpc('delete_character_version', { p_id: id }));
    },

    async overview() {
      const { data } = await call(() => client.rpc('companion_overview'));
      const row = overviewSchema.parse(data);
      return {
        heroes: row.heroes,
        gamesTogether: row.games_together,
        completionsTogether: row.completions_together,
        togetherDated: row.together_dated,
        datedCompletions: row.dated_completions,
        togetherSeconds: row.together_seconds,
        togetherWithDuration: row.together_with_duration,
        recent: row.recent.map((item) => ({
          completionId: item.completion_id,
          userGameId: item.user_game_id,
          title: item.title,
          coverUrl: item.cover_url,
          completedOn: item.completed_on,
          precision: item.date_precision,
          heroes: item.heroes,
        })),
      };
    },

    async photoUrl(path) {
      const { data } = await call(() =>
        client.storage.from(PHOTO_BUCKET).createSignedUrl(path, PHOTO_URL_TTL_SECONDS),
      );
      if (!data) {
        throw new CompanionFailure('not_found');
      }
      return data.signedUrl;
    },
  };
}
