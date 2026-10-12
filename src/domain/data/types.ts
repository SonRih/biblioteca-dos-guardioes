/** Lixeira e direitos sobre os dados (ADR-019). */

export type TrashEntity =
  | 'user_game'
  | 'completion'
  | 'session'
  | 'moment'
  | 'capture'
  | 'achievement'
  | 'user_game_platform'
  | 'private_note'
  | 'participant';

/** Um lote da lixeira: o item principal e o que foi junto com ele. */
export interface TrashBatch {
  batchId: string;
  deletedAt: string;
  expiresAt: string;
  entity: TrashEntity;
  gameTitle: string;
  itemCount: number;
}

export interface ExportResult {
  downloadUrl: string;
  expiresAt: string;
}

export interface DeleteAccountInput {
  confirmUsername: string;
  /** Contas com senha confirmam com ela; contas só com Google, com login recente. */
  password?: string;
}

export type DataErrorCode =
  | 'rate_limited'
  | 'reauthentication_required'
  | 'reauthentication_failed'
  | 'confirmation_mismatch'
  | 'trash_expired'
  | 'restore_conflict'
  | 'restore_parent_first'
  | 'network'
  | 'unknown';

export class DataFailure extends Error {
  readonly code: DataErrorCode;

  constructor(code: DataErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'DataFailure';
    this.code = code;
  }
}

export function isDataFailure(error: unknown): error is DataFailure {
  return error instanceof DataFailure;
}

/** Dias inteiros que faltam até o expurgo (0 no último dia). */
export function daysUntil(expiresAt: string, now: Date): number {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / 86_400_000) - 1);
}
