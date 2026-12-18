import type { Visibility } from '../account/types';
import type { PlayMode } from '../journey/types';
import type { TrackingMode, UserGameStatus } from '../library/types';

/** Filtros prontos da tela "Revisar o que entrou" (Fase 14.2D, ADR-074). */
export const REVIEW_FILTERS = [
  'all',
  'no_rating',
  'no_time',
  'coop_no_companions',
  'manual_no_cover',
  'backlog_with_completion',
  'solo_with_companions',
] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

export const REVIEW_FILTER_LABELS: Record<ReviewFilter, string> = {
  all: 'Tudo que entrou',
  no_rating: 'Sem nota',
  no_time: 'Sem tempo',
  coop_no_companions: 'Co-op sem companheiros',
  manual_no_cover: 'Manuais sem capa',
  backlog_with_completion: 'Na fila com conclusão',
  solo_with_companions: 'Solo com companheiros',
};

export interface ReviewItem {
  userGameId: string;
  gameId: string;
  title: string;
  coverUrl: string | null;
  isManual: boolean;
  status: UserGameStatus;
  trackingMode: TrackingMode;
  rating: number | null;
  completionRatingAvg: number | null;
  visibility: Visibility;
  platformId: string | null;
  platformName: string | null;
  completions: number;
  durationSeconds: number;
  /** Modo das conclusões; `MIXED` quando diferem; nulo sem conclusões. */
  mode: PlayMode | 'MIXED' | null;
  companions: string[];
}

export interface ReviewList {
  filter: ReviewFilter;
  total: number;
  counts: Record<ReviewFilter, number>;
  items: ReviewItem[];
}

/** O que o dono quer mudar, para todos os selecionados. Só as chaves presentes são aplicadas. */
export interface ReviewChanges {
  status?: Exclude<UserGameStatus, 'ON_HOLD'>;
  trackingMode?: TrackingMode;
  /** `null` limpa a nota. */
  rating?: number | null;
  /** `null` limpa a plataforma. */
  platformId?: string | null;
  visibility?: Visibility;
  mode?: PlayMode;
  durationSeconds?: number;
  companions?: string[];
}

export interface ReviewApplyResult {
  requested: number;
  changed: number;
  skipped: number;
  /** Status Concluído pedido para jogo sem conclusão. */
  blocked: number;
  /** Tempo pedido para jogo com mais de uma conclusão (nunca é adivinhado). */
  ambiguous: number;
  /** O que havia antes, para desfazer (opaco para o app). */
  undo: { previous: unknown; addedParticipants: string[] };
}

export type ReviewErrorCode = 'invalid_input' | 'network' | 'unknown';

export class ReviewFailure extends Error {
  readonly code: ReviewErrorCode;

  constructor(code: ReviewErrorCode) {
    super(code);
    this.name = 'ReviewFailure';
    this.code = code;
  }
}

export const REVIEW_ERROR_MESSAGES: Record<ReviewErrorCode, string> = {
  invalid_input: 'Confira os campos: nota de 1 a 10 em passos de 0,5 e tempo maior que 1 minuto.',
  network: 'Sem conexão agora. Nada mudou; tente de novo.',
  unknown: 'Não foi possível concluir agora. Nada mudou; tente de novo.',
};

export function isReviewFailure(error: unknown): error is ReviewFailure {
  return error instanceof ReviewFailure;
}

/** Servidor aceita no máximo 500 por vez. */
export const REVIEW_BATCH_LIMIT = 500;
