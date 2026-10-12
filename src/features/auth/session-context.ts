import { createContext, useContext } from 'react';

import type { AuthSession } from '../../domain/auth/types';

export type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; session: AuthSession };

export const SessionContext = createContext<SessionState | null>(null);

export function useSessionState(): SessionState {
  const state = useContext(SessionContext);
  if (!state) {
    throw new Error('useSessionState precisa estar dentro de <AuthSessionProvider>.');
  }
  return state;
}
