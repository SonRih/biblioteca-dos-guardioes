import type { CompletionKind, PlayMode } from '../journey/types';
import type { ProfileCard } from '../social/types';

/**
 * Feed (Fase 9C, ADR-035, ADR-057). Atividades nascem de eventos reais da jornada;
 * gerar atividade não é publicar: quem vê é decidido pela fonte (visibilidade
 * efetiva) e o servidor calcula isso na leitura.
 */
export const ACTIVITY_TYPES = [
  'COMPLETION',
  'REPLAY_COMPLETION',
  'PLATFORM_ACHIEVEMENT',
  'LEVEL_UP',
  'GAME_ACHIEVEMENTS_DAILY',
  'GAME_STARTED',
  'GAME_ADDED',
  'MOMENT',
  'CAPTURE',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Publicação escrita pelo usuário (ADR-111): sempre ligada, por isso fora das preferências. */
export type FeedItemType = ActivityType | 'POST';

export type AchievementTier = 'BRONZE' | 'SILVER' | 'GOLD';

/** Tipos que o sistema liga por padrão (ADR-035 §1); os demais são opcionais. */
export const DEFAULT_ON_TYPES: readonly ActivityType[] = [
  'COMPLETION',
  'REPLAY_COMPLETION',
  'PLATFORM_ACHIEVEMENT',
  'LEVEL_UP',
  'GAME_ACHIEVEMENTS_DAILY',
];

export interface FeedPreferences {
  types: Record<ActivityType, boolean>;
  /** Já passou pela etapa de feed (onboarding ou aviso no Início). */
  confirmed: boolean;
}

export type FeedScope = 'ALL' | 'ME' | 'FRIENDS';

export interface FeedItem {
  activityId: string;
  occurredAt: string;
  type: FeedItemType;
  author: ProfileCard;
  game: { id: string; title: string; coverUrl: string | null; bannerUrl?: string | null } | null;
  platformName: string | null;
  mode: PlayMode | null;
  kind: CompletionKind | null;
  /** Conclusão pela N-ésima vez (REPLAY_COMPLETION). */
  ordinal: number | null;
  tier: AchievementTier | null;
  achievementName: string | null;
  level: number | null;
  /** GAME_ACHIEVEMENTS_DAILY: quantas conquistas naquele dia. */
  achievementCount: number | null;
  reactionCount: number;
  commentCount: number;
  iReacted: boolean;
  /** Nota e tempo da conclusão. */
  rating?: number | null;
  durationSeconds?: number | null;
  /** Até seis nomes das conquistas do dia. */
  achievementNames?: string[];
  /** Publicação, para o autor poder apagar. */
  postId?: string | null;
  /** Texto da publicação ou do momento (texto puro). */
  body?: string | null;
  image?: { url: string; caption: string | null } | null;
  /** Só nas próprias: `false` quando a privacidade esconde dos amigos. */
  friendsSee?: boolean | null;
  lastComment?: { body: string; createdAt: string; author: ProfileCard } | null;
}

/** Grupos do filtro da Atividade (ADR-115). */
export const FEED_KINDS = [
  { value: 'TUDO', label: 'Tudo', types: null },
  { value: 'PUBLICACOES', label: 'Publicações', types: ['POST'] },
  { value: 'ZERADOS', label: 'Zerados', types: ['COMPLETION', 'REPLAY_COMPLETION'] },
  {
    value: 'CONQUISTAS',
    label: 'Conquistas',
    types: ['GAME_ACHIEVEMENTS_DAILY', 'PLATFORM_ACHIEVEMENT', 'LEVEL_UP'],
  },
  { value: 'REGISTROS', label: 'Capturas e momentos', types: ['CAPTURE', 'MOMENT'] },
  { value: 'JOGOS', label: 'Jogos', types: ['GAME_STARTED', 'GAME_ADDED'] },
] as const satisfies readonly {
  value: string;
  label: string;
  types: readonly FeedItemType[] | null;
}[];
export type FeedKind = (typeof FEED_KINDS)[number]['value'];
export const feedTypes = (kind: FeedKind): readonly FeedItemType[] | null =>
  FEED_KINDS.find(({ value }) => value === kind)?.types ?? null;

/** Filtros das galerias: pessoa, parte do nome do jogo e, nas análises, a nota mínima. */
export interface GalleryFilter {
  userId: string | null;
  query: string;
  minRating: number | null;
}
export const NO_FILTER: GalleryFilter = { userId: null, query: '', minRating: null };

/** Uma captura na galeria da Comunidade. */
export interface CommunityCapture {
  id: string;
  createdAt: string;
  author: ProfileCard;
  gameTitle: string;
  caption: string | null;
  url: string | null;
  thumbUrl: string | null;
}

/** A análise que alguém escreveu na página do jogo. */
export interface CommunityReview {
  id: string;
  author: ProfileCard;
  gameTitle: string;
  coverUrl: string | null;
  bannerUrl: string | null;
  rating: number | null;
  masterpiece: boolean;
  review: string;
  completionCount: number;
  playtimeSeconds: number;
}

export interface CommunityPage<T> {
  items: T[];
  next: FeedCursor | null;
}

export interface FriendPlaying {
  author: ProfileCard;
  gameTitle: string;
  coverUrl: string | null;
}

export interface NewPost {
  /** Gerado no cliente (UUID v7): reenviar não duplica. */
  id: string;
  body: string;
  userGameId: string | null;
  captureId: string | null;
}

export interface FeedCursor {
  before: string;
  beforeId: string;
}

/** `next` é nulo quando acabou. */
export type FeedPageData = CommunityPage<FeedItem>;

export interface FeedComment {
  commentId: string;
  createdAt: string;
  body: string;
  author: ProfileCard;
  canDelete: boolean;
}

export const FEED_PAGE_SIZE = 20;
export const COMMENT_MAX = 1000;
export const POST_MAX = 1000;
