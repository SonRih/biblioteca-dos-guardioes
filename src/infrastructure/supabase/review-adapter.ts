import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';

import { USER_GAME_STATUSES } from '../../domain/library/types';
import type { ReviewPort } from '../../domain/ports/review-port';
import {
  REVIEW_FILTERS,
  ReviewFailure,
  type ReviewChanges,
  type ReviewFilter,
} from '../../domain/review/types';
import { isNetworkFailure } from '../offline/network';
import type { AppSupabaseClient } from './client';

const listSchema = z.object({
  filter: z.enum(REVIEW_FILTERS),
  total: z.number(),
  counts: z.record(z.enum(REVIEW_FILTERS), z.number()),
  items: z.array(
    z.object({
      user_game_id: z.string(),
      game_id: z.string(),
      title: z.string(),
      cover_url: z.string().nullable(),
      is_manual: z.boolean(),
      status: z.string(),
      tracking_mode: z.enum(['STORY', 'OPEN_ENDED']),
      rating: z.coerce.number().nullable(),
      completion_rating_avg: z.coerce.number().nullable(),
      visibility: z.enum(['PRIVATE', 'FRIENDS', 'PUBLIC']),
      platform_id: z.string().nullable(),
      platform_name: z.string().nullable(),
      completions: z.number(),
      duration_seconds: z.number(),
      mode: z.enum(['SOLO', 'COOP_LOCAL', 'COOP_ONLINE', 'MIXED']).nullable(),
      companions: z.array(z.string()),
    }),
  ),
});

const applySchema = z.object({
  requested: z.number(),
  changed: z.number(),
  skipped: z.number(),
  blocked: z.number(),
  ambiguous: z.number(),
  previous: z.unknown(),
  added_participants: z.array(z.string()),
});

function toFailure(error: unknown): ReviewFailure {
  if (error instanceof ReviewFailure) {
    return error;
  }
  if (error instanceof TypeError || isNetworkFailure(error)) {
    return new ReviewFailure('network');
  }
  const { code } = (error ?? {}) as Partial<PostgrestError>;
  if (code === '22023' || code === '23514' || code === '22P02') {
    return new ReviewFailure('invalid_input');
  }
  return new ReviewFailure('unknown');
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

/** As chaves do app viram as do banco; só as presentes são enviadas. */
function toPayload(changes: ReviewChanges): Record<string, unknown> {
  return {
    ...(changes.status !== undefined && { status: changes.status }),
    ...(changes.trackingMode !== undefined && { tracking_mode: changes.trackingMode }),
    ...(changes.rating !== undefined && { rating: changes.rating }),
    ...(changes.platformId !== undefined && { platform_id: changes.platformId }),
    ...(changes.visibility !== undefined && { visibility: changes.visibility }),
    ...(changes.mode !== undefined && { mode: changes.mode }),
    ...(changes.durationSeconds !== undefined && { duration_seconds: changes.durationSeconds }),
    ...(changes.companions !== undefined && { companions: changes.companions }),
  };
}

export function createSupabaseReviewAdapter(client: AppSupabaseClient): ReviewPort {
  return {
    async list(filter: ReviewFilter, limit = 500, offset = 0) {
      const { data } = await call(() =>
        client.rpc('review_items', { p_filter: filter, p_limit: limit, p_offset: offset }),
      );
      const parsed = listSchema.parse(data);
      return {
        filter: parsed.filter,
        total: parsed.total,
        counts: {
          all: parsed.counts.all,
          no_rating: parsed.counts.no_rating,
          no_time: parsed.counts.no_time,
          coop_no_companions: parsed.counts.coop_no_companions,
          manual_no_cover: parsed.counts.manual_no_cover,
          backlog_with_completion: parsed.counts.backlog_with_completion,
          solo_with_companions: parsed.counts.solo_with_companions,
        },
        items: parsed.items.map((row) => ({
          userGameId: row.user_game_id,
          gameId: row.game_id,
          title: row.title,
          coverUrl: row.cover_url,
          isManual: row.is_manual,
          status: z.enum(USER_GAME_STATUSES).parse(row.status),
          trackingMode: row.tracking_mode,
          rating: row.rating,
          completionRatingAvg: row.completion_rating_avg,
          visibility: row.visibility,
          platformId: row.platform_id,
          platformName: row.platform_name,
          completions: row.completions,
          durationSeconds: row.duration_seconds,
          mode: row.mode,
          companions: row.companions,
        })),
      };
    },

    async apply(ids, changes) {
      const { data } = await call(() =>
        client.rpc('review_apply', { p_ids: ids, p_changes: toPayload(changes) as never }),
      );
      const parsed = applySchema.parse(data);
      return {
        requested: parsed.requested,
        changed: parsed.changed,
        skipped: parsed.skipped,
        blocked: parsed.blocked,
        ambiguous: parsed.ambiguous,
        undo: { previous: parsed.previous, addedParticipants: parsed.added_participants },
      };
    },

    async undo(undo) {
      const { data } = await call(() =>
        client.rpc('review_undo', {
          p_previous: undo.previous as never,
          p_added_participants: undo.addedParticipants,
        }),
      );
      return typeof data === 'number' ? data : 0;
    },
  };
}
