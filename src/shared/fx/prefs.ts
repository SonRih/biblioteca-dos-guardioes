import { useSyncExternalStore } from 'react';

import { motionAllowed } from '../motion';

/**
 * Efeitos e som (ADR-095). Preferência deste aparelho: as animações dos itens começam ligadas e podem
 * ser desligadas; o som começa desligado e só toca se a pessoa ligar.
 */
export interface EffectsPrefs {
  /** Partículas, luzes piscando e brilhos. */
  motion: boolean;
  sound: boolean;
  /** Enfeites de festa nas telas (ADR-103). */
  decor: boolean;
}

const KEY = 'bdg.efeitos';
const DEFAULTS: EffectsPrefs = { motion: true, sound: false, decor: true };
const listeners = new Set<() => void>();
let current: EffectsPrefs | null = null;

function read(): EffectsPrefs {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof stored === 'object' && stored !== null) {
      const { motion, sound, decor } = stored as Partial<Record<keyof EffectsPrefs, unknown>>;
      return { motion: motion !== false, sound: sound === true, decor: decor !== false };
    }
  } catch {
    // Sem armazenamento ou valor estranho: vale o padrão.
  }
  return DEFAULTS;
}

export function effectsPrefs(): EffectsPrefs {
  current ??= read();
  return current;
}

export function setEffectsPrefs(update: Partial<EffectsPrefs>): void {
  current = { ...effectsPrefs(), ...update };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Sem armazenamento: a escolha vale só até recarregar.
  }
  listeners.forEach((listener) => {
    listener();
  });
}

export function useEffectsPrefs(): EffectsPrefs {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, effectsPrefs);
}

/** Os efeitos se mexem: a pessoa não desligou e o sistema não pede menos movimento. */
export function useLiveEffects(): boolean {
  return useEffectsPrefs().motion && motionAllowed();
}
