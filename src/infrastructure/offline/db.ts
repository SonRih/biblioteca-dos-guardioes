import Dexie, { type Table } from 'dexie';

import type { ConflictInfo, OutboxState } from '../../domain/sync/types';

/** Entrada da fila de mutações (ADR-058). A ordem de envio é a ordem de `seq`, nunca o relógio. */
export interface OutboxRow {
  seq?: number;
  op: string;
  /** Argumentos da chamada original, serializáveis (arquivos ficam em `blobs`). */
  args: unknown[];
  /** Dados específicos da operação (base de conflito, rótulos, ids). */
  meta: Record<string, unknown>;
  /** Entidades tocadas (`user_game:<id>`, `game:<id>`…): entradas que as compartilham não se ultrapassam. */
  keys: string[];
  label: string;
  userGameId: string | null;
  state: OutboxState;
  attempts: number;
  /** Só agenda nova tentativa; nunca ordena. */
  nextAttemptAt: number | null;
  error: string | null;
  conflict: ConflictInfo | null;
  createdAt: number;
}

export interface ReadRow {
  key: string;
  data: unknown;
  savedAt: number;
}

export interface MirrorRow {
  t: string;
  id: string;
  row: Record<string, unknown>;
  rowVersion: number;
  serverSeq: number;
}

export interface BlobRow {
  key: string;
  blob: Blob;
  thumb: Blob | null;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

/** IndexedDB de UM usuário. Nunca guarda token ou segredo; nada de terceiros. */
export class OfflineDb extends Dexie {
  outbox!: Table<OutboxRow, number>;
  reads!: Table<ReadRow, string>;
  mirror!: Table<MirrorRow, [string, string]>;
  blobs!: Table<BlobRow, string>;
  meta!: Table<MetaRow, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      outbox: '++seq, state, *keys',
      reads: 'key',
      mirror: '[t+id], t, serverSeq',
      blobs: 'key',
      meta: 'key',
    });
  }
}

const PREFIX = 'bdg-offline-';

export function dbNameFor(userId: string): string {
  return `${PREFIX}${userId}`;
}

export function openOfflineDb(userId: string): OfflineDb {
  return new OfflineDb(dbNameFor(userId));
}

export async function deleteOfflineDb(userId: string): Promise<void> {
  await Dexie.delete(dbNameFor(userId));
}
