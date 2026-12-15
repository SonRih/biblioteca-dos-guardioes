import type {
  ActivityType,
  FeedComment,
  FeedCursor,
  FeedPageData,
  FeedPreferences,
  FeedScope,
} from '../feed/types';

/** Feed, reações e comentários pelas RPCs da ADR-057 (a visibilidade é decidida no banco). */
export interface FeedPort {
  list(scope: FeedScope, cursor: FeedCursor | null): Promise<FeedPageData>;
  comments(activityId: string): Promise<FeedComment[]>;
  /** Curte ou desfaz; devolve o total de curtidas. */
  react(activityId: string, on: boolean): Promise<number>;
  addComment(activityId: string, body: string): Promise<void>;
  deleteComment(commentId: string): Promise<void>;
  preferences(): Promise<FeedPreferences>;
  /** Liga ou desliga tipos (os ausentes ficam como estão) e marca a etapa como confirmada. */
  savePreferences(types: Partial<Record<ActivityType, boolean>>): Promise<FeedPreferences>;
  /** Zera o contador de novidades do menu. */
  markSeen(): Promise<void>;
}
