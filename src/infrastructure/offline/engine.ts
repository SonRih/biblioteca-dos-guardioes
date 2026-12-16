import type { SyncPort } from '../../domain/ports/sync-port';
import type {
  ConflictChoice,
  ConflictInfo,
  OutboxItem,
  SyncSnapshot,
} from '../../domain/sync/types';
import { openOfflineDb, deleteOfflineDb, type OfflineDb, type OutboxRow } from './db';
import { isNetworkFailure, type Connectivity } from './network';

/** Resultado de reenviar uma entrada: nada = aplicado; `conflict` = o usuário decide. */
export type ExecResult = undefined | { conflict: ConflictInfo };

export interface ExecContext {
  db: OfflineDb;
}

export type Executor = (entry: OutboxRow, context: ExecContext) => Promise<ExecResult>;

/** Reaplica a base de uma entrada depois de "manter a minha" (a base passa a ser o servidor). */
export type Rebaser = (
  meta: Record<string, unknown>,
  conflict: ConflictInfo,
) => Record<string, unknown>;

export interface PullPage {
  rows: { t: string; r: Record<string, unknown>; seq: number }[];
  cursor: number;
  hasMore: boolean;
}

export interface EngineDeps {
  connectivity: Connectivity;
  executors: Record<string, Executor>;
  rebasers?: Record<string, Rebaser>;
  /** Operações que são INSERT por id: "já existe" (duplicata) significa "já aplicado". */
  duplicateIsOk?: ReadonlySet<string>;
  pull: (cursor: number, limit: number) => Promise<PullPage>;
  /** Texto humano da rejeição do servidor. */
  describeError: (error: unknown) => string;
  /** `true` para a rejeição "já existe" de um INSERT por id. */
  isDuplicate?: (error: unknown) => boolean;
  /** Depois de enviar ou trazer mudanças: a UI relê as telas. */
  onRefresh?: () => void;
  openDb?: (userId: string) => OfflineDb;
  deleteDb?: (userId: string) => Promise<void>;
  now?: () => number;
  random?: () => number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export const BACKOFF_BASE_MS = 2_000;
export const BACKOFF_CAP_MS = 5 * 60_000;
export const MAX_ATTEMPTS = 8;
const PULL_LIMIT = 500;

/** Espera exponencial com teto e jitter; `attempt` começa em 1. Nunca passa do teto. */
export function backoffDelay(attempt: number, random: () => number): number {
  const raw = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, attempt - 1));
  return Math.round(raw * (0.5 + random() / 2));
}

export interface EnqueueInput {
  op: string;
  args: unknown[];
  meta?: Record<string, unknown>;
  keys: string[];
  label: string;
  userGameId?: string | null;
}

export interface OfflineEngine extends SyncPort {
  setUser(userId: string | null): Promise<void>;
  /** Há entradas não enviadas que compartilham alguma das chaves? */
  hasUnsent(keys: string[]): Promise<boolean>;
  /** Escrever agora vai para a fila (offline, falha de rede ou ordem a preservar)? */
  mustQueue(keys: string[]): Promise<boolean>;
  enqueue(input: EnqueueInput): Promise<number>;
  /** Entradas ainda não enviadas, na ordem de gravação (para sobrepor às leituras). */
  active(): Promise<OutboxRow[]>;
  hasPending(): Promise<boolean>;
  saveRead(key: string, data: unknown): Promise<void>;
  loadRead(key: string): Promise<{ data: unknown; savedAt: number } | null>;
  mirrorRow(table: string, id: string): Promise<Record<string, unknown> | null>;
  putBlob(key: string, blob: Blob, thumb: Blob | null): Promise<void>;
  getBlob(key: string): Promise<{ blob: Blob; thumb: Blob | null } | null>;
  deleteBlob(key: string): Promise<void>;
  /** Envia a fila agora (sem pull). */
  drain(): Promise<void>;
  /** A UI relê as telas quando a fila ou o espelho mudam (otimista, envio, pull). */
  subscribeData(listener: () => void): () => void;
  /** Uma escrita direta funcionou: o espelho de versões precisa ser relido. */
  serverWritten(): void;
  isOnline(): boolean;
  /** Estimativa de uso e cota do armazenamento do navegador. */
  storageEstimate(): Promise<{ usage: number; quota: number } | null>;
}

function toItem(row: OutboxRow): OutboxItem {
  return {
    id: row.seq ?? 0,
    op: row.op,
    label: row.label,
    state: row.state,
    attempts: row.attempts,
    error: row.error,
    createdAt: new Date(row.createdAt).toISOString(),
    nextAttemptAt: row.nextAttemptAt ? new Date(row.nextAttemptAt).toISOString() : null,
    conflict: row.conflict,
    userGameId: row.userGameId,
  };
}

export function createOfflineEngine(deps: EngineDeps): OfflineEngine {
  const now = deps.now ?? (() => Date.now());
  const random = deps.random ?? Math.random;
  const setTimer = deps.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
  const clearTimer =
    deps.clearTimer ??
    ((handle) => {
      clearTimeout(handle as number);
    });
  const open = deps.openDb ?? openOfflineDb;
  const remove = deps.deleteDb ?? deleteOfflineDb;

  let userId: string | null = null;
  let db: OfflineDb | null = null;
  let storageAvailable = true;
  let draining: Promise<void> | null = null;
  let timer: unknown = null;
  let pullTimer: unknown = null;
  let syncing = false;
  let lastSyncAt: string | null = null;
  let snapshot: SyncSnapshot = {
    online: deps.connectivity.isOnline(),
    syncing: false,
    pending: 0,
    failed: 0,
    conflicts: 0,
    lastSyncAt: null,
    storageAvailable: true,
  };
  const listeners = new Set<() => void>();

  const dataListeners = new Set<() => void>();
  const emitData = () => {
    deps.onRefresh?.();
    for (const listener of dataListeners) {
      listener();
    }
  };

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  async function refreshSnapshot(): Promise<void> {
    let pending = 0;
    let failed = 0;
    let conflicts = 0;
    if (db) {
      try {
        const rows = await db.outbox.toArray();
        for (const row of rows) {
          if (row.state === 'FAILED') failed += 1;
          else if (row.state === 'CONFLICT') conflicts += 1;
          else pending += 1;
        }
      } catch {
        storageAvailable = false;
      }
    }
    const next: SyncSnapshot = {
      online: deps.connectivity.isOnline(),
      syncing,
      pending,
      failed,
      conflicts,
      lastSyncAt,
      storageAvailable,
    };
    const same = (Object.keys(next) as (keyof SyncSnapshot)[]).every(
      (key) => next[key] === snapshot[key],
    );
    if (!same) {
      snapshot = next;
    }
    notify();
  }

  function database(): Promise<OfflineDb | null> {
    return Promise.resolve(db);
  }

  function schedule(rows: OutboxRow[]) {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
    const due = rows
      .filter((row) => row.state === 'RETRYING' && row.nextAttemptAt !== null)
      .map((row) => row.nextAttemptAt ?? 0);
    if (due.length === 0 || !deps.connectivity.isOnline()) {
      return;
    }
    const wait = Math.max(250, Math.min(...due) - now());
    timer = setTimer(() => {
      timer = null;
      void syncNow();
    }, wait);
  }

  async function runEntry(entry: OutboxRow, store: OfflineDb): Promise<'done' | 'retry' | 'held'> {
    const seq = entry.seq ?? 0;
    await store.outbox.update(seq, { state: 'SYNCING', error: null });
    await refreshSnapshot();
    const executor = deps.executors[entry.op];
    try {
      if (!executor) {
        throw new Error(`operação desconhecida: ${entry.op}`);
      }
      const result = await executor(entry, { db: store });
      deps.connectivity.markReachable();
      if (result?.conflict) {
        await store.outbox.update(seq, {
          state: 'CONFLICT',
          conflict: result.conflict,
          error: null,
        });
        return 'held';
      }
      await store.outbox.delete(seq);
      return 'done';
    } catch (error) {
      if (deps.duplicateIsOk?.has(entry.op) && deps.isDuplicate?.(error)) {
        await store.outbox.delete(seq);
        return 'done';
      }
      if (isNetworkFailure(error)) {
        deps.connectivity.markUnreachable();
        const attempts = entry.attempts + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await store.outbox.update(seq, {
            state: 'FAILED',
            attempts,
            nextAttemptAt: null,
            error:
              'Não foi possível enviar depois de várias tentativas. Confira a conexão e tente de novo.',
          });
          return 'held';
        }
        await store.outbox.update(seq, {
          state: 'RETRYING',
          attempts,
          nextAttemptAt: now() + backoffDelay(attempts, random),
          error: null,
        });
        return 'retry';
      }
      await store.outbox.update(seq, {
        state: 'FAILED',
        attempts: entry.attempts + 1,
        nextAttemptAt: null,
        error: deps.describeError(error),
      });
      return 'held';
    }
  }

  async function runDrain(): Promise<void> {
    const store = db;
    if (!store) return;
    let progressed = false;
    syncing = true;
    await refreshSnapshot();
    try {
      // Entradas seguradas (falha, conflito, espera) seguram as seguintes da mesma entidade.
      const heldKeys = new Set<string>();
      const rows = await store.outbox.orderBy('seq').toArray();
      for (const row of rows) {
        if (!deps.connectivity.isOnline()) break;
        const blocked = row.keys.some((key) => heldKeys.has(key));
        const waiting =
          row.state === 'FAILED' ||
          row.state === 'CONFLICT' ||
          (row.state === 'RETRYING' && (row.nextAttemptAt ?? 0) > now());
        if (blocked || waiting) {
          for (const key of row.keys) heldKeys.add(key);
          continue;
        }
        const outcome = await runEntry(row, store);
        if (outcome === 'done') {
          progressed = true;
        } else {
          for (const key of row.keys) heldKeys.add(key);
          if (outcome === 'retry' && !deps.connectivity.isOnline()) break;
        }
      }
    } finally {
      syncing = false;
    }
    try {
      schedule(await store.outbox.toArray());
    } catch {
      storageAvailable = false;
    }
    if (progressed) {
      emitData();
    }
    await refreshSnapshot();
  }

  let requests = 0;
  function drain(): Promise<void> {
    if (draining) {
      // Entrou coisa nova durante o envio: quem espera só volta depois de enviar também.
      requests += 1;
      return draining;
    }
    draining = (async () => {
      let seen: number;
      do {
        seen = requests;
        await runDrain();
      } while (requests !== seen);
    })().finally(() => {
      draining = null;
    });
    return draining;
  }

  async function pullAll(): Promise<void> {
    const store = db;
    if (!store || !deps.connectivity.isOnline()) return;
    let cursor = ((await store.meta.get('cursor'))?.value as number | undefined) ?? 0;
    for (let page = 0; page < 200; page += 1) {
      const result = await deps.pull(cursor, PULL_LIMIT);
      deps.connectivity.markReachable();
      const next = Math.max(cursor, result.cursor);
      await store.transaction('rw', store.mirror, store.meta, async () => {
        for (const item of result.rows) {
          const id = String(item.r.id);
          if (item.r.deleted_at) {
            await store.mirror.delete([item.t, id]);
          } else {
            await store.mirror.put({
              t: item.t,
              id,
              row: item.r,
              rowVersion: Number(item.r.row_version ?? 0),
              serverSeq: item.seq,
            });
          }
        }
        await store.meta.put({ key: 'cursor', value: next });
      });
      cursor = next;
      if (!result.hasMore) break;
    }
  }

  let syncingNow: Promise<void> | null = null;
  function syncNow(): Promise<void> {
    syncingNow ??= runSync().finally(() => {
      syncingNow = null;
    });
    return syncingNow;
  }

  async function runSync(): Promise<void> {
    if (!db || !deps.connectivity.isOnline()) {
      await refreshSnapshot();
      return;
    }
    await drain();
    try {
      await pullAll();
      lastSyncAt = new Date(now()).toISOString();
      await db.meta.put({ key: 'lastSyncAt', value: lastSyncAt });
      emitData();
    } catch (error) {
      if (isNetworkFailure(error)) {
        deps.connectivity.markUnreachable();
      }
    }
    await refreshSnapshot();
  }

  deps.connectivity.subscribe((online) => {
    if (online) {
      // Voltou: as esperas de backoff acabam e a fila anda.
      void (async () => {
        if (db) {
          await db.outbox.where('state').equals('RETRYING').modify({ nextAttemptAt: null });
          await syncNow();
        }
      })();
    } else {
      void refreshSnapshot();
    }
  });

  const engine: OfflineEngine = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    subscribeData(listener) {
      dataListeners.add(listener);
      return () => {
        dataListeners.delete(listener);
      };
    },
    isOnline: () => deps.connectivity.isOnline(),
    serverWritten() {
      // Escrita direta no servidor: o espelho (base de versões) fica velho; relê já já.
      if (pullTimer !== null) clearTimer(pullTimer);
      pullTimer = setTimer(() => {
        pullTimer = null;
        void syncNow();
      }, 1_000);
    },

    async setUser(next) {
      if (next === userId) return;
      if (db) {
        db.close();
        db = null;
      }
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
      userId = next;
      lastSyncAt = null;
      storageAvailable = true;
      if (next) {
        try {
          const store = open(next);
          await store.open();
          db = store;
          lastSyncAt = ((await store.meta.get('lastSyncAt'))?.value as string | undefined) ?? null;
        } catch {
          storageAvailable = false;
          db = null;
        }
      }
      await refreshSnapshot();
      if (db && deps.connectivity.isOnline()) {
        void syncNow();
      }
    },

    async hasUnsent(keys) {
      const store = await database();
      if (!store || keys.length === 0) return false;
      return (await store.outbox.where('keys').anyOf(keys).count()) > 0;
    },

    async mustQueue(keys) {
      if (!deps.connectivity.isOnline()) return true;
      return engine.hasUnsent(keys);
    },

    async enqueue(input) {
      const store = await database();
      if (!store) {
        throw new Error('storage_unavailable');
      }
      const seq = await store.outbox.add({
        op: input.op,
        args: input.args,
        meta: input.meta ?? {},
        keys: input.keys,
        label: input.label,
        userGameId: input.userGameId ?? null,
        state: 'PENDING',
        attempts: 0,
        nextAttemptAt: null,
        error: null,
        conflict: null,
        createdAt: now(),
      });
      await refreshSnapshot();
      emitData();
      if (deps.connectivity.isOnline()) {
        void syncNow();
      }
      return seq;
    },

    async active() {
      const store = await database();
      return store ? store.outbox.orderBy('seq').toArray() : [];
    },

    async hasPending() {
      const store = await database();
      return store ? (await store.outbox.count()) > 0 : false;
    },

    async saveRead(key, data) {
      const store = await database();
      if (!store) return;
      try {
        await store.reads.put({ key, data, savedAt: now() });
      } catch {
        // Cota cheia ou armazenamento negado: a leitura segue sem cache.
        storageAvailable = false;
        await refreshSnapshot();
      }
    },

    async loadRead(key) {
      const store = await database();
      const row = store ? await store.reads.get(key) : undefined;
      return row ? { data: row.data, savedAt: row.savedAt } : null;
    },

    async cachedAt(key) {
      const row = await engine.loadRead(key);
      return row ? new Date(row.savedAt).toISOString() : null;
    },

    async mirrorRow(table, id) {
      const store = await database();
      const row = store ? await store.mirror.get([table, id]) : undefined;
      return row?.row ?? null;
    },

    async putBlob(key, blob, thumb) {
      const store = await database();
      if (!store) throw new Error('storage_unavailable');
      await store.blobs.put({ key, blob, thumb });
    },

    async getBlob(key) {
      const store = await database();
      const row = store ? await store.blobs.get(key) : undefined;
      return row ? { blob: row.blob, thumb: row.thumb } : null;
    },

    async deleteBlob(key) {
      const store = await database();
      if (store) await store.blobs.delete(key);
    },

    drain,
    syncNow,

    async listItems() {
      const store = await database();
      if (!store) return [];
      return (await store.outbox.orderBy('seq').toArray()).map(toItem);
    },

    async retry(id) {
      const store = await database();
      if (!store) return;
      await store.outbox.update(id, {
        state: 'PENDING',
        attempts: 0,
        nextAttemptAt: null,
        error: null,
      });
      await refreshSnapshot();
      void syncNow();
    },

    async discard(id) {
      const store = await database();
      if (!store) return;
      const row = await store.outbox.get(id);
      await store.outbox.delete(id);
      if (row) {
        for (const key of row.keys.filter((value) => value.startsWith('blob:'))) {
          await store.blobs.delete(key.slice('blob:'.length));
        }
      }
      await refreshSnapshot();
      emitData();
      void syncNow();
    },

    async resolveConflict(id, choice: ConflictChoice) {
      const store = await database();
      if (!store) return;
      const row = await store.outbox.get(id);
      if (!row) return;
      if (choice === 'SERVER' || !row.conflict) {
        await engine.discard(id);
        return;
      }
      const rebase = deps.rebasers?.[row.op];
      await store.outbox.update(id, {
        state: 'PENDING',
        attempts: 0,
        conflict: null,
        error: null,
        meta: rebase ? rebase(row.meta, row.conflict) : row.meta,
      });
      await refreshSnapshot();
      void syncNow();
    },

    async discardAll() {
      const store = await database();
      if (!store) return;
      await store.outbox.clear();
      await store.blobs.clear();
      await refreshSnapshot();
      emitData();
    },

    async clearLocalData() {
      const current = userId;
      if (db) {
        db.close();
        db = null;
      }
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
      userId = null;
      lastSyncAt = null;
      if (current) {
        await remove(current);
      }
      await refreshSnapshot();
    },

    async storageEstimate() {
      if (typeof navigator === 'undefined' || !('storage' in navigator)) return null;
      const estimate = await navigator.storage.estimate();
      return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
    },
  };

  return engine;
}
