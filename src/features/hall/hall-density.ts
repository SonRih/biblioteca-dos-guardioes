import { useCallback, useSyncExternalStore } from 'react';

import { useCurrentUserId } from '../account/account-queries';

/**
 * Densidade do Zerados (Fase 14.4A): "compacta" (padrão, muitos jogos por tela)
 * ou "detalhada" (o card completo). É preferência de tela deste aparelho
 * (localStorage por usuário, como o lembrete da ADR-060): não é dado da jornada.
 */
export const HALL_DENSITIES = ['compacta', 'detalhada'] as const;
export type HallDensity = (typeof HALL_DENSITIES)[number];
export const HALL_DENSITY_DEFAULT: HallDensity = 'compacta';

const storageKey = (userId: string) => `bdg.hallDensity.${userId}`;
const listeners = new Set<() => void>();

function readDensity(userId: string): HallDensity {
  try {
    const stored = localStorage.getItem(storageKey(userId));
    return (HALL_DENSITIES as readonly string[]).includes(stored ?? '')
      ? (stored as HallDensity)
      : HALL_DENSITY_DEFAULT;
  } catch {
    return HALL_DENSITY_DEFAULT;
  }
}

export function useHallDensity(): [HallDensity, (density: HallDensity) => void] {
  const userId = useCurrentUserId();
  const density = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => readDensity(userId),
  );
  const setDensity = useCallback(
    (value: HallDensity) => {
      try {
        localStorage.setItem(storageKey(userId), value);
      } catch {
        // Sem armazenamento: a escolha vale só até recarregar.
      }
      listeners.forEach((listener) => {
        listener();
      });
    },
    [userId],
  );
  return [density, setDensity];
}
