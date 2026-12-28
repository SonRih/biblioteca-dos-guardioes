import type {
  ActivityType,
  CommunityCapture,
  CommunityPage,
  CommunityReview,
  FeedComment,
  FeedCursor,
  FeedItemType,
  FeedPageData,
  FeedPreferences,
  FeedScope,
  FriendPlaying,
  GalleryFilter,
  NewPost,
} from '../feed/types';

/** Feed, reações e comentários pelas RPCs da ADR-057 (a visibilidade é decidida no banco). */
export interface FeedPort {
  list(
    scope: FeedScope,
    cursor: FeedCursor | null,
    types?: readonly FeedItemType[] | null,
  ): Promise<FeedPageData>;
  comments(activityId: string): Promise<FeedComment[]>;
  /** Curte ou desfaz; devolve o total de curtidas. */
  react(activityId: string, on: boolean): Promise<number>;
  addComment(activityId: string, body: string): Promise<void>;
  deleteComment(commentId: string): Promise<void>;
  preferences(): Promise<FeedPreferences>;
  /** Liga ou desliga tipos (os ausentes ficam como estão) e marca a etapa como confirmada. */
  savePreferences(types: Partial<Record<ActivityType, boolean>>): Promise<FeedPreferences>;
  /** Publica para os amigos (ADR-111). Captura "Só eu" escolhida aqui passa para "Amigos". */
  publish(post: NewPost): Promise<void>;
  deletePost(postId: string): Promise<void>;
  /** Capturas e análises suas e dos amigos: só o que a privacidade de cada uma já mostra. */
  captures(
    scope: FeedScope,
    cursor: FeedCursor | null,
    filter?: GalleryFilter,
  ): Promise<CommunityPage<CommunityCapture>>;
  reviews(
    scope: FeedScope,
    cursor: FeedCursor | null,
    filter?: GalleryFilter,
  ): Promise<CommunityPage<CommunityReview>>;
  playing(): Promise<FriendPlaying[]>;
  /** Zera o contador de novidades do menu. */
  markSeen(): Promise<void>;
}
