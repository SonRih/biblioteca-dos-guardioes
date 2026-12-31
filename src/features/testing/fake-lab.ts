import { vi } from 'vitest';

import type { LabPort, LabState } from '../../domain/ports/lab-port';

/** Laboratório em memória; por padrão, a conta não é de testes. */
export function createFakeLab(initial: LabState | null = null) {
  let state = initial;
  const change = (patch: Partial<LabState>) => {
    if (state) state = { ...state, ...patch };
    return Promise.resolve();
  };
  const lab = {
    getState: vi.fn<LabPort['getState']>(() => Promise.resolve(state)),
    setToday: vi.fn<LabPort['setToday']>((today) => change({ today })),
    setLevel: vi.fn<LabPort['setLevel']>((level) => change({ level })),
    setPetLevel: vi.fn<LabPort['setPetLevel']>(() => change({})),
    unlockAll: vi.fn<LabPort['unlockAll']>(() => change({ rewards: 60 })),
    seed: vi.fn<LabPort['seed']>((count, onProgress) => {
      onProgress(count);
      return change({ games: (state?.games ?? 0) + count });
    }),
    reset: vi.fn<LabPort['reset']>(() => change({ games: 0, level: 1, rewards: 0, today: null })),
  } satisfies LabPort;
  return { lab };
}
