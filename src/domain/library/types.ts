import type { Visibility } from '../account/types';

/** Status declarado (ADR-012). */
export const USER_GAME_STATUSES = [
  'BACKLOG',
  'PLAYING',
  'ON_HOLD',
  'DROPPED',
  'COMPLETED',
] as const;
export type UserGameStatus = (typeof USER_GAME_STATUSES)[number];

export const HOLD_REASONS = ['WAITING_GROUP', 'WAITING_CONTENT', 'TAKING_BREAK', 'OTHER'] as const;
export type HoldReason = (typeof HOLD_REASONS)[number];

export const TRACKING_MODES = ['STORY', 'OPEN_ENDED'] as const;
export type TrackingMode = (typeof TRACKING_MODES)[number];

export type DatePrecision = 'DAY' | 'MONTH' | 'YEAR' | 'UNKNOWN';

/** Data parcial (doc 04 §2.4): `date` nula ⇔ UNKNOWN. */
export interface PartialDate {
  date: string | null;
  precision: DatePrecision;
}

export interface Platform {
  id: string;
  slug: string;
  name: string;
  /** Família (PlayStation, Xbox, Nintendo, PC); nulo nas famílias e nas personalizadas. */
  parentId: string | null;
  kind: 'PC_STORE' | 'CONSOLE' | 'MOBILE' | 'OTHER';
  /** Plataforma criada pelo próprio usuário (Fase 13B, ADR-067). */
  custom: boolean;
}

export interface Genre {
  id: string;
  slug: string;
  name: string;
}

export interface RelatedGame {
  id: string;
  title: string;
  relation: string;
  /** `to`: o resultado é REMAKE_OF/… do relacionado; `from`: o contrário. */
  direction: 'to' | 'from';
}

export interface GameSearchResult {
  id: string;
  title: string;
  firstRelease: PartialDate;
  coverUrl: string | null;
  trackingHint: TrackingMode | null;
  isManual: boolean;
  /** Já está na biblioteca do usuário. */
  userGameId: string | null;
  related: RelatedGame[];
}

export interface ManualGameInput {
  title: string;
  firstRelease: PartialDate;
  coverUrl: string | null;
  bannerUrl: string | null;
  trackingHint: TrackingMode | null;
  genreIds: string[];
  primaryGenreId: string | null;
  platformIds: string[];
}

export interface AddToLibraryInput {
  gameId: string;
  status: UserGameStatus;
  holdReason: HoldReason | null;
  trackingMode: TrackingMode;
  platformIds: string[];
  visibility: Visibility | null;
  /** Só com COMPLETED: conclusão mínima (pode ser "não lembro"). */
  completion: PartialDate | null;
}

/**
 * `rejected`: regra de negócio recusou (ex.: prazo da lixeira expirou).
 * `forbidden`: sem permissão (ex.: estatísticas de outra pessoa não visíveis).
 */
export type LibraryErrorCode =
  | 'not_found'
  | 'already_in_library'
  | 'invalid_input'
  | 'rejected'
  | 'forbidden'
  /** Já há um cronômetro em andamento (ADR-052). */
  | 'session_active'
  /** Limite de ações sociais atingido (ADR-056 §5). */
  | 'rate_limited'
  | 'network'
  /** Offline e o aparelho não pôde guardar a mudança (sem espaço ou armazenamento bloqueado). */
  | 'storage_unavailable'
  | 'unknown';

export class LibraryFailure extends Error {
  readonly code: LibraryErrorCode;

  constructor(code: LibraryErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'LibraryFailure';
    this.code = code;
  }
}

export function isLibraryFailure(error: unknown): error is LibraryFailure {
  return error instanceof LibraryFailure;
}
