import { vi } from 'vitest';

import {
  ACTIVITY_TYPES,
  DEFAULT_ON_TYPES,
  type ActivityType,
  type CommunityCapture,
  type CommunityReview,
  type FeedComment,
  type FeedItem,
  type FeedPreferences,
  type FeedScope,
  type FriendPlaying,
} from '../../domain/feed/types';
import { LibraryFailure } from '../../domain/library/types';
import type { FeedPort } from '../../domain/ports/feed-port';
import { profileCard } from './fake-social';

export function feedItem(overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    activityId: 'act-1',
    occurredAt: '2026-12-14T20:00:00Z',
    type: 'COMPLETION',
    author: profileCard(),
    game: { id: 'game-1', title: 'Far Cry 5', coverUrl: null },
    platformName: null,
    mode: null,
    kind: null,
    ordinal: null,
    tier: null,
    achievementName: null,
    level: null,
    achievementCount: null,
    reactionCount: 0,
    commentCount: 0,
    iReacted: false,
    ...overrides,
  };
}

interface FakeFeedState {
  items?: FeedItem[];
  /** Ids dos autores que são "eu" (para o filtro "só eu"). */
  me?: string;
  comments?: Record<string, FeedComment[]>;
  /** Padrão: já confirmado, para não aparecer o aviso nos demais testes. */
  confirmed?: boolean;
  pageSize?: number;
  captures?: CommunityCapture[];
  reviews?: CommunityReview[];
  playing?: FriendPlaying[];
}

/** Feed em memória, na ordem recebida (mais novo primeiro), com paginação por posição. */
export function createFakeFeed(initial: FakeFeedState = {}) {
  const me = initial.me ?? 'user-eu';
  let items = [...(initial.items ?? [])];
  const comments = { ...initial.comments };
  const pageSize = initial.pageSize ?? 20;
  let types = Object.fromEntries(
    ACTIVITY_TYPES.map((type) => [type, DEFAULT_ON_TYPES.includes(type)]),
  ) as Record<ActivityType, boolean>;
  let confirmed = initial.confirmed ?? true;

  const preferences = (): FeedPreferences => ({ types: { ...types }, confirmed });

  const feed = {
    list: vi.fn<FeedPort['list']>((scope: FeedScope, cursor, only) => {
      const visible = items.filter((item) => {
        if (only && !only.includes(item.type)) return false;
        if (item.type !== 'POST' && !types[item.type]) return false;
        if (scope === 'ME') return item.author.userId === me;
        if (scope === 'FRIENDS') return item.author.userId !== me;
        return true;
      });
      const start = cursor
        ? visible.findIndex((item) => item.activityId === cursor.beforeId) + 1
        : 0;
      const page = visible.slice(start, start + pageSize);
      const last = page.at(-1);
      return Promise.resolve({
        items: page,
        next:
          last && start + pageSize < visible.length
            ? { before: last.occurredAt, beforeId: last.activityId }
            : null,
      });
    }),
    comments: vi.fn<FeedPort['comments']>((activityId) =>
      Promise.resolve([...(comments[activityId] ?? [])]),
    ),
    react: vi.fn<FeedPort['react']>((activityId, on) => {
      const item = items.find((entry) => entry.activityId === activityId);
      if (!item) return Promise.reject(new LibraryFailure('not_found'));
      if (item.iReacted !== on) {
        item.iReacted = on;
        item.reactionCount += on ? 1 : -1;
      }
      items = [...items];
      return Promise.resolve(item.reactionCount);
    }),
    addComment: vi.fn<FeedPort['addComment']>((activityId, body) => {
      const item = items.find((entry) => entry.activityId === activityId);
      if (!item) return Promise.reject(new LibraryFailure('not_found'));
      item.commentCount += 1;
      comments[activityId] = [
        ...(comments[activityId] ?? []),
        {
          commentId: `c-${String(item.commentCount)}`,
          createdAt: '2026-12-15T12:00:00Z',
          body,
          author: profileCard({ userId: me, username: 'eu_exemplo', displayName: 'Você' }),
          canDelete: true,
        },
      ];
      return Promise.resolve();
    }),
    deleteComment: vi.fn<FeedPort['deleteComment']>((commentId) => {
      for (const [activityId, list] of Object.entries(comments)) {
        if (list.some((entry) => entry.commentId === commentId)) {
          comments[activityId] = list.filter((entry) => entry.commentId !== commentId);
          const item = items.find((entry) => entry.activityId === activityId);
          if (item) item.commentCount -= 1;
          return Promise.resolve();
        }
      }
      return Promise.reject(new LibraryFailure('not_found'));
    }),
    preferences: vi.fn(() => Promise.resolve(preferences())),
    savePreferences: vi.fn<FeedPort['savePreferences']>((changes) => {
      types = { ...types, ...changes };
      confirmed = true;
      return Promise.resolve(preferences());
    }),
    publish: vi.fn<FeedPort['publish']>((post) => {
      items = [
        feedItem({
          activityId: `act-${post.id}`,
          type: 'POST',
          occurredAt: new Date().toISOString(),
          author: profileCard({ userId: me, username: 'eu_exemplo', displayName: 'Você' }),
          game: null,
          postId: post.id,
          body: post.body,
        }),
        ...items,
      ];
      return Promise.resolve();
    }),
    deletePost: vi.fn<FeedPort['deletePost']>((postId) => {
      items = items.filter((item) => item.postId !== postId);
      return Promise.resolve();
    }),
    captures: vi.fn<FeedPort['captures']>((_scope, _cursor, filter) =>
      Promise.resolve({
        items: (initial.captures ?? []).filter(
          (item) => !filter?.userId || item.author.userId === filter.userId,
        ),
        next: null,
      }),
    ),
    reviews: vi.fn<FeedPort['reviews']>((_scope, _cursor, filter) =>
      Promise.resolve({
        items: (initial.reviews ?? []).filter(
          (item) => !filter?.minRating || (item.rating ?? 0) >= filter.minRating,
        ),
        next: null,
      }),
    ),
    playing: vi.fn<FeedPort['playing']>(() => Promise.resolve(initial.playing ?? [])),
    markSeen: vi.fn(() => Promise.resolve()),
  } satisfies FeedPort;

  return { feed };
}
