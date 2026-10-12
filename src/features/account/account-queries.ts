import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { usernameSchema } from '../../domain/auth/schemas';
import { useSessionState } from '../auth/session-context';
import { useDependencies } from '../core/dependencies-context';

export const accountKeys = {
  account: (userId: string) => ['account', userId] as const,
  avatarUrl: (path: string) => ['avatar-url', path] as const,
  username: (userId: string, username: string) =>
    ['username-availability', userId, username] as const,
};

/** Usuário da sessão; só usar dentro da área autenticada. */
export function useCurrentUserId(): string {
  const state = useSessionState();
  if (state.status !== 'authenticated') {
    throw new Error('useCurrentUserId fora da área autenticada.');
  }
  return state.session.userId;
}

export function useAccount() {
  const { account } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: accountKeys.account(userId),
    queryFn: () => account.getAccount(userId),
  });
}

export function useAvatarUrl(path: string | null) {
  const { account } = useDependencies();
  return useQuery({
    queryKey: accountKeys.avatarUrl(path ?? ''),
    queryFn: () => account.getAvatarUrl(path ?? ''),
    enabled: Boolean(path),
    // A URL assinada vale 1 h; renova antes de expirar.
    staleTime: 45 * 60 * 1000,
  });
}

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return debounced;
}

/** Disponibilidade do username pela mesma regra do banco (reservados inclusos). */
export function useUsernameAvailability(username: string) {
  const { account } = useDependencies();
  const userId = useCurrentUserId();
  const debounced = useDebounced(username.trim().toLowerCase(), 400);
  const valid = usernameSchema.safeParse(debounced).success;
  return useQuery({
    queryKey: accountKeys.username(userId, debounced),
    queryFn: () => account.isUsernameAvailable(debounced),
    enabled: valid,
    staleTime: 10_000,
  });
}
