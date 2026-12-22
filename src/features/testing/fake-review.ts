import { vi } from 'vitest';

import type { ReviewPort } from '../../domain/ports/review-port';
import {
  REVIEW_FILTERS,
  type ReviewChanges,
  type ReviewFilter,
  type ReviewItem,
  type ReviewList,
} from '../../domain/review/types';

export function reviewItem(overrides: Partial<ReviewItem> = {}): ReviewItem {
  return {
    userGameId: 'ug-1',
    gameId: 'game-1',
    title: 'Alan Wake',
    coverUrl: null,
    isManual: false,
    status: 'BACKLOG',
    trackingMode: 'STORY',
    rating: null,
    completionRatingAvg: null,
    visibility: 'PRIVATE',
    platformId: null,
    platformName: null,
    completions: 1,
    durationSeconds: 0,
    mode: 'SOLO',
    companions: [],
    ...overrides,
  };
}

const MATCHERS: Record<ReviewFilter, (item: ReviewItem) => boolean> = {
  all: () => true,
  no_rating: (item) => (item.rating ?? item.completionRatingAvg) === null,
  no_time: (item) => item.durationSeconds === 0,
  coop_no_companions: (item) =>
    item.mode !== null && item.mode !== 'SOLO' && item.companions.length === 0,
  manual_no_cover: (item) => item.isManual && item.coverUrl === null,
  backlog_with_completion: (item) => item.status === 'BACKLOG' && item.completions > 0,
  solo_with_companions: (item) => item.mode === 'SOLO' && item.companions.length > 0,
};

/** Revisão em memória: aplica as mudanças como o servidor (só as chaves presentes) e guarda o antes. */
export function createFakeReview(initial: ReviewItem[] = []) {
  let items = initial.map((item) => ({ ...item }));
  const list = (filter: ReviewFilter, limit = 500, offset = 0): ReviewList => ({
    filter,
    total: items.filter(MATCHERS[filter]).length,
    counts: Object.fromEntries(
      REVIEW_FILTERS.map((name) => [name, items.filter(MATCHERS[name]).length]),
    ) as Record<ReviewFilter, number>,
    items: items
      .filter(MATCHERS[filter])
      .slice(offset, offset + limit)
      .map((item) => ({ ...item })),
  });
  const review = {
    list: vi.fn<ReviewPort['list']>((filter, limit, offset) =>
      Promise.resolve(list(filter, limit, offset)),
    ),
    apply: vi.fn<ReviewPort['apply']>((ids, changes: ReviewChanges) => {
      const previous = items.filter((item) => ids.includes(item.userGameId)).map((i) => ({ ...i }));
      let changed = 0;
      items = items.map((item) => {
        if (!ids.includes(item.userGameId)) {
          return item;
        }
        const next: ReviewItem = {
          ...item,
          ...(changes.status !== undefined && { status: changes.status }),
          ...(changes.trackingMode !== undefined && { trackingMode: changes.trackingMode }),
          ...(changes.rating !== undefined && { rating: changes.rating }),
          ...(changes.visibility !== undefined && { visibility: changes.visibility }),
          ...(changes.mode !== undefined && { mode: changes.mode }),
          ...(changes.durationSeconds !== undefined && {
            durationSeconds: changes.durationSeconds,
          }),
          ...(changes.companions !== undefined && { companions: changes.companions }),
        };
        if (JSON.stringify(next) !== JSON.stringify(item)) {
          changed += 1;
        }
        return next;
      });
      return Promise.resolve({
        requested: ids.length,
        changed,
        skipped: 0,
        blocked: 0,
        ambiguous: 0,
        undo: { previous, addedParticipants: [] },
      });
    }),
    undo: vi.fn<ReviewPort['undo']>((undo) => {
      const previous = undo.previous as ReviewItem[];
      items = items.map((item) => previous.find((p) => p.userGameId === item.userGameId) ?? item);
      return Promise.resolve(previous.length);
    }),
  };
  return { review, items: () => items };
}
