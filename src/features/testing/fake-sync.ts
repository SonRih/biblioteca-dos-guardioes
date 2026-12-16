import { vi } from 'vitest';

import type { SyncPort } from '../../domain/ports/sync-port';
import type { OutboxItem, SyncSnapshot } from '../../domain/sync/types';

/** SyncPort em memória para testes de UI. `set` troca o estado e avisa quem assina. */
export function createFakeSync(initial: Partial<SyncSnapshot> = {}, items: OutboxItem[] = []) {
  let snapshot: SyncSnapshot = {
    online: true,
    syncing: false,
    pending: 0,
    failed: 0,
    conflicts: 0,
    lastSyncAt: null,
    storageAvailable: true,
    ...initial,
  };
  let list = items;
  const listeners = new Set<() => void>();
  const dataListeners = new Set<() => void>();
  const notify = () => {
    listeners.forEach((listener) => {
      listener();
    });
  };

  const sync = {
    getSnapshot: () => snapshot,
    subscribe: vi.fn((listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    subscribeData: vi.fn((listener: () => void) => {
      dataListeners.add(listener);
      return () => {
        dataListeners.delete(listener);
      };
    }),
    listItems: vi.fn(() => Promise.resolve(list)),
    syncNow: vi.fn(() => Promise.resolve()),
    retry: vi.fn(() => Promise.resolve()),
    discard: vi.fn(() => Promise.resolve()),
    resolveConflict: vi.fn(() => Promise.resolve()),
    discardAll: vi.fn(() => Promise.resolve()),
    clearLocalData: vi.fn(() => Promise.resolve()),
    cachedAt: vi.fn((): Promise<string | null> => Promise.resolve(null)),
    storageEstimate: vi.fn((): Promise<{ usage: number; quota: number } | null> =>
      Promise.resolve({ usage: 5 * 1024 * 1024, quota: 2 * 1024 * 1024 * 1024 }),
    ),
  } satisfies SyncPort;

  return {
    sync,
    set(next: Partial<SyncSnapshot>, nextItems?: OutboxItem[]) {
      snapshot = { ...snapshot, ...next };
      if (nextItems) list = nextItems;
      notify();
    },
    emitData() {
      dataListeners.forEach((listener) => {
        listener();
      });
    },
  };
}
