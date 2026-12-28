import { z } from 'zod';

import { LibraryFailure } from '../../domain/library/types';
import type { SocialPort } from '../../domain/ports/social-port';
import type { RelationshipState } from '../../domain/social/types';
import type { AppSupabaseClient } from './client';
import { run, toLibraryFailure } from './library-adapter';

const SEARCH_LIMIT = 10;

const stateSchema = z.enum(['SELF', 'NONE', 'OUTGOING', 'INCOMING', 'FRIENDS', 'BLOCKED']);
const relationshipSchema = z.object({ state: stateSchema, friendship_id: z.string().nullable() });
const countersSchema = z.object({
  pending_requests: z.number(),
  pending_invites: z.number(),
  feed_news: z.number(),
});

/** `_` e `%` são curingas do LIKE; nomes de usuário usam `_`. */
function likePrefix(query: string): string {
  return `${query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/** Limite diário (ADR-056 §5) vira um erro próprio para a tela. */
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

export function createSupabaseSocialAdapter(client: AppSupabaseClient): SocialPort {
  return {
    async searchProfiles(query) {
      if (!query) {
        return [];
      }
      const { data } = await run(() =>
        client
          .from('profiles')
          .select('id, username, display_name, avatar_path')
          .ilike('username', likePrefix(query))
          .order('username')
          .limit(SEARCH_LIMIT),
      );
      return (data ?? []).map((row) => ({
        userId: row.id,
        username: row.username,
        displayName: row.display_name,
        avatarPath: row.avatar_path,
      }));
    },

    async listFriends() {
      const { data } = await run(() => client.rpc('my_friends'));
      return (data ?? []).map((row) => ({
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
        avatarPath: row.avatar_path,
        since: row.since,
      }));
    },

    async friendsOverview() {
      const { data } = await run(() => client.rpc('friends_overview'));
      // O gerador de tipos não sabe que as colunas do `left join` podem vir vazias.
      const rows = (data ?? []) as {
        user_id: string;
        game_title: string | null;
        cover_url: string | null;
        banner_url: string | null;
        last_activity_at: string | null;
      }[];
      return rows.map((row) => ({
        userId: row.user_id,
        game: row.game_title
          ? { title: row.game_title, coverUrl: row.cover_url, bannerUrl: row.banner_url }
          : null,
        lastActivityAt: row.last_activity_at,
      }));
    },

    async listRequests() {
      const { data } = await run(() => client.rpc('my_friend_requests'));
      return (data ?? []).map((row) => ({
        friendshipId: row.friendship_id,
        direction: row.direction === 'INCOMING' ? 'INCOMING' : 'OUTGOING',
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
        avatarPath: row.avatar_path,
        requestedAt: row.requested_at,
      }));
    },

    async listBlocked() {
      const { data } = await run(() => client.rpc('my_blocked_users'));
      return (data ?? []).map((row) => ({
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
        avatarPath: row.avatar_path,
        blockedAt: row.blocked_at,
      }));
    },

    async relationship(userId) {
      const { data } = await run(() => client.rpc('relationship_with', { p_user_id: userId }));
      const parsed = relationshipSchema.parse(data);
      return { state: parsed.state, friendshipId: parsed.friendship_id };
    },

    async counters() {
      const { data } = await run(() => client.rpc('social_counters'));
      const parsed = countersSchema.parse(data);
      return {
        pendingRequests: parsed.pending_requests,
        pendingInvites: parsed.pending_invites,
        feedNews: parsed.feed_news,
      };
    },

    async request(username) {
      const { data } = await rpc(() => client.rpc('request_friendship', { p_username: username }));
      return stateSchema.parse(data) satisfies RelationshipState;
    },

    async respond(friendshipId, accept) {
      await rpc(() =>
        client.rpc('respond_friendship', { p_friendship_id: friendshipId, p_accept: accept }),
      );
    },

    async cancel(friendshipId) {
      await rpc(() => client.rpc('cancel_request', { p_friendship_id: friendshipId }));
    },

    async remove(userId) {
      await rpc(() => client.rpc('remove_friend', { p_user_id: userId }));
    },

    async block(userId) {
      await rpc(() => client.rpc('block_user', { p_user_id: userId }));
    },

    async unblock(userId) {
      await rpc(() => client.rpc('unblock_user', { p_user_id: userId }));
    },

    async listInvites() {
      const { data } = await run(() => client.rpc('my_participation_invites'));
      return (data ?? []).map((row) => ({
        participantId: row.participant_id,
        status: row.invite_status === 'ACCEPTED' ? 'ACCEPTED' : 'PENDING',
        invitedAt: row.invited_at,
        completionId: row.completion_id,
        completedOn: { date: row.completed_on, precision: row.date_precision },
        completionKind: row.completion_kind,
        mode: row.mode,
        gameId: row.game_id,
        gameTitle: row.game_title,
        coverUrl: row.cover_url,
        owner: {
          userId: row.owner_id,
          username: row.owner_username,
          displayName: row.owner_display_name,
          avatarPath: row.owner_avatar_path,
        },
      }));
    },

    async respondInvite(participantId, accept) {
      await rpc(() =>
        client.rpc('respond_participation', { p_participant_id: participantId, p_accept: accept }),
      );
    },
  };
}
