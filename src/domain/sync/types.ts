/** Estado de uma mutação na fila local (ADR-058). `SYNCED` não existe: a entrada sai da fila. */
export type OutboxState = 'PENDING' | 'SYNCING' | 'RETRYING' | 'FAILED' | 'CONFLICT';

/** Campo em conflito: o que o aparelho viu, o que o usuário quer e o que está no servidor. */
export interface ConflictField {
  field: string;
  base: unknown;
  mine: unknown;
  server: unknown;
}

export interface ConflictInfo {
  /** Versão do servidor no momento do conflito (vira a nova base ao escolher "manter a minha"). */
  rowVersion: number;
  fields: ConflictField[];
}

/** Item da fila como a UI lê (sem argumentos nem arquivos). */
export interface OutboxItem {
  id: number;
  op: string;
  /** Texto humano: "Mudar o status de Hades para Pausado". */
  label: string;
  state: OutboxState;
  attempts: number;
  error: string | null;
  createdAt: string;
  nextAttemptAt: string | null;
  conflict: ConflictInfo | null;
  /** Jogo ao qual a mudança se refere (para o aviso "Este jogo mudou em outro aparelho"). */
  userGameId: string | null;
}

export interface SyncSnapshot {
  online: boolean;
  /** Enviando agora. */
  syncing: boolean;
  /** Ainda não enviadas (aguardando, enviando ou esperando nova tentativa). */
  pending: number;
  failed: number;
  conflicts: number;
  /** ISO da última sincronização completa (envio e pull) neste aparelho. */
  lastSyncAt: string | null;
  /** O armazenamento local do navegador está disponível (IndexedDB aberto). */
  storageAvailable: boolean;
}

export type ConflictChoice = 'MINE' | 'SERVER';

export const OFFLINE_ID_PREFIX = 'offline:';
