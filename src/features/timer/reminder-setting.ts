import { useCallback, useSyncExternalStore } from 'react';

import {
  REMINDER_DEFAULT_HOURS,
  REMINDER_OPTIONS_HOURS,
} from '../../domain/journey/active-session';
import { useCurrentUserId } from '../account/account-queries';

/**
 * Horas seguidas em "Jogando" antes do lembrete "Ainda jogando?" (ADR-060).
 * É preferência de tela deste aparelho (localStorage por usuário): não é dado da
 * jornada e não precisa sincronizar.
 */
const storageKey = (userId: string) => `bdg.sessionReminderHours.${userId}`;
const listeners = new Set<() => void>();

function readHours(userId: string): number {
  try {
    const stored = Number(localStorage.getItem(storageKey(userId)));
    return (REMINDER_OPTIONS_HOURS as readonly number[]).includes(stored)
      ? stored
      : REMINDER_DEFAULT_HOURS;
  } catch {
    return REMINDER_DEFAULT_HOURS;
  }
}

export function useReminderHours(): [number, (hours: number) => void] {
  const userId = useCurrentUserId();
  const hours = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => readHours(userId),
  );
  const setHours = useCallback(
    (value: number) => {
      try {
        localStorage.setItem(storageKey(userId), String(value));
      } catch {
        // Sem armazenamento: a preferência vale só até recarregar.
      }
      listeners.forEach((listener) => {
        listener();
      });
    },
    [userId],
  );
  return [hours, setHours];
}
