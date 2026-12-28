import { z } from 'zod';

import {
  ACTIVITY_TYPES,
  FEED_PAGE_SIZE,
  type ActivityType,
  type FeedCursor,
  type GalleryFilter,
} from '../../domain/feed/types';
import { COMPLETION_KINDS, PLAY_MODES } from '../../domain/journey/types';
import { LibraryFailure } from '../../domain/library/types';
import type { FeedPort } from '../../domain/ports/feed-port';
import type { AppSupabaseClient } from './client';
import { run, toLibraryFailure } from './library-adapter';

const CAPTURE_BUCKET = 'captures';
const CAPTURE_URL_TTL_SECONDS = 3600;

const nullableText = z.string().nullable();
const rowSchema = z.object({
  activity_id: z.string(),
  occurred_at: z.string(),
  type: z.enum([...ACTIVITY_TYPES, 'POST']),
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
  banner_url: z.string().nullish(),
  rating: z.number().nullish(),
  duration_seconds: z.number().nullish(),
  achievement_names: z.array(z.string()).nullish(),
  post_id: z.string().nullish(),
  body: z.string().nullish(),
  image_path: z.string().nullish(),
  image_caption: z.string().nullish(),
  friends_see: z.boolean().nullish(),
  last_comment: z
    .object({
      body: z.string(),
      created_at: z.string(),
      user_id: z.string(),
      username: z.string(),
      display_name: z.string(),
      avatar_path: nullableText,
    })
    .nullish(),
});
const authorSchema = z.object({
  user_id: z.string(),
  username: z.string(),
  display_name: z.string(),
  avatar_path: nullableText,
});
const captureSchema = authorSchema.extend({
  capture_id: z.string(),
  created_at: z.string(),
  game_title: z.string(),
  caption: nullableText,
  storage_path: z.string(),
  thumb_path: nullableText,
});
const reviewSchema = authorSchema.extend({
  user_game_id: z.string(),
  updated_at: z.string(),
  game_title: z.string(),
  cover_url: nullableText,
  banner_url: nullableText,
  rating: z.number().nullable(),
  masterpiece: z.boolean(),
  review: z.string(),
  completion_count: z.number(),
  playtime_seconds: z.number(),
});
const playingSchema = authorSchema.extend({ game_title: z.string(), cover_url: nullableText });

const authorOf = (row: z.infer<typeof authorSchema>) => ({
  userId: row.user_id,
  username: row.username,
  displayName: row.display_name,
  avatarPath: row.avatar_path,
});

const CAPTURES_PAGE = 24;
const REVIEWS_PAGE = 12;

/** Uma linha a mais diz se há próxima página sem outra consulta. */
function pageOf<T>(rows: T[], size: number, cursor: (last: T) => FeedCursor) {
  const page = rows.slice(0, size);
  const last = page.at(-1);
  return { page, next: rows.length > size && last ? cursor(last) : null };
}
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
  /** Links temporários das imagens; sem eles, o resto da tela continua. */
  const signed = async (paths: (string | null | undefined)[]) => {
    const wanted = [...new Set(paths.filter((path): path is string => Boolean(path)))];
    if (wanted.length === 0) return new Map<string | null | undefined, string>();
    const { data } = await client.storage
      .from(CAPTURE_BUCKET)
      .createSignedUrls(wanted, CAPTURE_URL_TTL_SECONDS)
      .catch(() => ({ data: null }));
    return new Map<string | null | undefined, string>(
      (data ?? []).flatMap((item) => (item.signedUrl ? [[item.path, item.signedUrl]] : [])),
    );
  };
  const range = (scope: string, cursor: FeedCursor | null, size: number) => ({
    p_scope: scope,
    p_before: cursor?.before,
    p_before_id: cursor?.beforeId,
    p_limit: size + 1,
  });

  const narrow = (filter?: GalleryFilter) => ({
    p_user: filter?.userId ?? undefined,
    p_query: filter?.query.trim() ? filter.query.trim() : undefined,
  });

  return {
    async list(scope, cursor, types) {
      // Uma linha a mais diz se há próxima página sem outra consulta.
      const { data } = await run(() =>
        client.rpc('feed', {
          p_scope: scope,
          p_before: cursor?.before,
          p_before_id: cursor?.beforeId,
          p_limit: FEED_PAGE_SIZE + 1,
          p_types: types ? [...types] : undefined,
        }),
      );
      const rows = z.array(rowSchema).parse(data ?? []);
      const page = rows.slice(0, FEED_PAGE_SIZE);
      const last = page.at(-1);
      const urls = await signed(page.map((row) => row.image_path));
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
              ? {
                  id: row.game_id,
                  title: row.game_title,
                  coverUrl: row.cover_url,
                  bannerUrl: row.banner_url ?? null,
                }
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
          rating: row.rating ?? null,
          durationSeconds: row.duration_seconds ?? null,
          achievementNames: row.achievement_names ?? [],
          postId: row.post_id ?? null,
          body: row.body?.trim() ? row.body : null,
          image: urls.has(row.image_path)
            ? { url: urls.get(row.image_path) ?? '', caption: row.image_caption ?? null }
            : null,
          friendsSee: row.friends_see ?? null,
          lastComment: row.last_comment
            ? {
                body: row.last_comment.body,
                createdAt: row.last_comment.created_at,
                author: authorOf(row.last_comment),
              }
            : null,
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

    async publish(post) {
      await rpc(() =>
        client.rpc('create_post', {
          p_id: post.id,
          p_body: post.body,
          p_user_game_id: post.userGameId ?? undefined,
          p_capture_id: post.captureId ?? undefined,
        }),
      );
    },

    async deletePost(postId) {
      await rpc(() => client.rpc('delete_post', { p_id: postId }));
    },

    async captures(scope, cursor, filter) {
      const { data } = await run(() =>
        client.rpc('community_captures', {
          ...range(scope, cursor, CAPTURES_PAGE),
          ...narrow(filter),
        }),
      );
      const { page, next } = pageOf(
        captureSchema.array().parse(data ?? []),
        CAPTURES_PAGE,
        (row) => ({
          before: row.created_at,
          beforeId: row.capture_id,
        }),
      );
      const urls = await signed(page.flatMap((row) => [row.storage_path, row.thumb_path]));
      return {
        items: page.map((row) => ({
          id: row.capture_id,
          createdAt: row.created_at,
          author: authorOf(row),
          gameTitle: row.game_title,
          caption: row.caption,
          url: urls.get(row.storage_path) ?? null,
          thumbUrl: urls.get(row.thumb_path) ?? urls.get(row.storage_path) ?? null,
        })),
        next,
      };
    },

    async reviews(scope, cursor, filter) {
      const { data } = await run(() =>
        client.rpc('community_reviews', {
          ...range(scope, cursor, REVIEWS_PAGE),
          ...narrow(filter),
          p_min_rating: filter?.minRating ?? undefined,
        }),
      );
      const { page, next } = pageOf(
        reviewSchema.array().parse(data ?? []),
        REVIEWS_PAGE,
        (row) => ({
          before: row.updated_at,
          beforeId: row.user_game_id,
        }),
      );
      return {
        items: page.map((row) => ({
          id: row.user_game_id,
          author: authorOf(row),
          gameTitle: row.game_title,
          coverUrl: row.cover_url,
          bannerUrl: row.banner_url,
          rating: row.rating,
          masterpiece: row.masterpiece,
          review: row.review,
          completionCount: row.completion_count,
          playtimeSeconds: row.playtime_seconds,
        })),
        next,
      };
    },

    async playing() {
      const { data } = await run(() => client.rpc('friends_playing'));
      return playingSchema
        .array()
        .parse(data ?? [])
        .map((row) => ({
          author: authorOf(row),
          gameTitle: row.game_title,
          coverUrl: row.cover_url,
        }));
    },

    async markSeen() {
      await run(() => client.rpc('mark_feed_seen'));
    },
  };
}
