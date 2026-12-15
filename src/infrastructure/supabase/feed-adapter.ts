import { z } from 'zod';

import { ACTIVITY_TYPES, FEED_PAGE_SIZE, type ActivityType } from '../../domain/feed/types';
import { COMPLETION_KINDS, PLAY_MODES } from '../../domain/journey/types';
import { LibraryFailure } from '../../domain/library/types';
import type { FeedPort } from '../../domain/ports/feed-port';
import type { AppSupabaseClient } from './client';
import { run, toLibraryFailure } from './library-adapter';

const nullableText = z.string().nullable();
const rowSchema = z.object({
  activity_id: z.string(),
  occurred_at: z.string(),
  type: z.enum(ACTIVITY_TYPES),
  user_id: z.string(),
  username: z.string(),
  display_name: z.string(),
  avatar_path: nullableText,
  game_id: nullableText,
  game_title: nullableText,
  cover_url: nullableText,
  platform_name: nullableText,
  completion_mode: z.enum(PLAY_MODES).nullable(),
  completion_kind: z.enum(COMPLETION_KINDS).nullable(),
  ordinal: z.number().nullable(),
  tier: z.enum(['BRONZE', 'SILVER', 'GOLD']).nullable(),
  achievement_name: nullableText,
  level: z.number().nullable(),
  achievement_count: z.number().nullable(),
  reaction_count: z.number(),
  comment_count: z.number(),
  i_reacted: z.boolean(),
});
const commentSchema = z.object({
  comment_id: z.string(),
  created_at: z.string(),
  body: z.string(),
  author_id: z.string(),
  username: z.string(),
  display_name: z.string(),
  avatar_path: nullableText,
  can_delete: z.boolean(),
});
const preferencesSchema = z.object({
  types: z.record(z.string(), z.boolean()),
  confirmed: z.boolean(),
});

function parsePreferences(data: unknown) {
  const parsed = preferencesSchema.parse(data);
  const types = Object.fromEntries(
    ACTIVITY_TYPES.map((type) => [type, parsed.types[type] ?? false]),
  ) as Record<ActivityType, boolean>;
  return { types, confirmed: parsed.confirmed };
}

/** Limite diário e atividade fora do alcance viram erros próprios para a tela. */
async function rpc<R extends { error: unknown }>(operation: () => PromiseLike<R>): Promise<R> {
  let result: R;
  try {
    result = await operation();
  } catch (error) {
    throw toLibraryFailure(error);
  }
  if (result.error) {
    const { hint } = result.error as { hint?: string };
    throw hint === 'rate_limited'
      ? new LibraryFailure('rate_limited')
      : toLibraryFailure(result.error);
  }
  return result;
}

export function createSupabaseFeedAdapter(client: AppSupabaseClient): FeedPort {
  return {
    async list(scope, cursor) {
      // Uma linha a mais diz se há próxima página sem outra consulta.
      const { data } = await run(() =>
        client.rpc('feed', {
          p_scope: scope,
          p_before: cursor?.before,
          p_before_id: cursor?.beforeId,
          p_limit: FEED_PAGE_SIZE + 1,
        }),
      );
      const rows = z.array(rowSchema).parse(data ?? []);
      const page = rows.slice(0, FEED_PAGE_SIZE);
      const last = page.at(-1);
      return {
        items: page.map((row) => ({
          activityId: row.activity_id,
          occurredAt: row.occurred_at,
          type: row.type,
          author: {
            userId: row.user_id,
            username: row.username,
            displayName: row.display_name,
            avatarPath: row.avatar_path,
          },
          game:
            row.game_id && row.game_title
              ? { id: row.game_id, title: row.game_title, coverUrl: row.cover_url }
              : null,
          platformName: row.platform_name,
          mode: row.completion_mode,
          kind: row.completion_kind,
          ordinal: row.ordinal,
          tier: row.tier,
          achievementName: row.achievement_name,
          level: row.level,
          achievementCount: row.achievement_count,
          reactionCount: row.reaction_count,
          commentCount: row.comment_count,
          iReacted: row.i_reacted,
        })),
        next:
          rows.length > FEED_PAGE_SIZE && last
            ? { before: last.occurred_at, beforeId: last.activity_id }
            : null,
      };
    },

    async comments(activityId) {
      const { data } = await run(() =>
        client.rpc('activity_comments', { p_activity_id: activityId }),
      );
      return z
        .array(commentSchema)
        .parse(data ?? [])
        .map((row) => ({
          commentId: row.comment_id,
          createdAt: row.created_at,
          body: row.body,
          author: {
            userId: row.author_id,
            username: row.username,
            displayName: row.display_name,
            avatarPath: row.avatar_path,
          },
          canDelete: row.can_delete,
        }));
    },

    async react(activityId, on) {
      const { data } = await rpc(() =>
        client.rpc('react_activity', { p_activity_id: activityId, p_on: on }),
      );
      return z.number().parse(data);
    },

    async addComment(activityId, body) {
      await rpc(() => client.rpc('add_comment', { p_activity_id: activityId, p_body: body }));
    },

    async deleteComment(commentId) {
      await rpc(() => client.rpc('delete_comment', { p_comment_id: commentId }));
    },

    async preferences() {
      const { data } = await run(() => client.rpc('my_feed_preferences'));
      return parsePreferences(data);
    },

    async savePreferences(types) {
      const { data } = await rpc(() => client.rpc('set_feed_preferences', { p_types: types }));
      return parsePreferences(data);
    },

    async markSeen() {
      await run(() => client.rpc('mark_feed_seen'));
    },
  };
}
