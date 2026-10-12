import { vi } from 'vitest';

import type { DeleteAccountInput, TrashBatch } from '../../domain/data/types';
import type { DataPort } from '../../domain/ports/data-port';

export function makeTrashBatch(overrides: Partial<TrashBatch> = {}): TrashBatch {
  return {
    batchId: '01920000-0000-7000-8000-00000000e001',
    deletedAt: '2026-10-10T12:00:00Z',
    expiresAt: '2026-11-09T12:00:00Z',
    entity: 'user_game',
    gameTitle: 'Hades',
    itemCount: 4,
    ...overrides,
  };
}

/** DataPort em memória: restaurar remove o lote da lista. */
export function createFakeData(initial: TrashBatch[] = []) {
  let trash = initial;
  const data = {
    listTrash: vi.fn(() => Promise.resolve(trash)),
    restoreBatch: vi.fn((batchId: string) => {
      const restored = trash.find((batch) => batch.batchId === batchId);
      trash = trash.filter((batch) => batch.batchId !== batchId);
      return Promise.resolve(restored?.itemCount ?? 0);
    }),
    requestExport: vi.fn(() =>
      Promise.resolve({
        downloadUrl: 'http://127.0.0.1:54321/storage/v1/object/sign/exports/a.zip?token=t',
        expiresAt: '2026-10-13T12:10:00Z',
      }),
    ),
    deleteAccount: vi.fn<(input: DeleteAccountInput) => Promise<void>>(() => Promise.resolve()),
  } satisfies DataPort;
  return { data };
}
