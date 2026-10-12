import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';

import { useDependencies } from '../core/dependencies-context';
import { SessionContext, type SessionState } from './session-context';

/**
 * Sessão atual, persistida pelo provedor e atualizada pelos eventos de auth.
 * Ao trocar de usuário (ou sair), o cache do TanStack Query é limpo para que
 * dados de uma conta nunca apareçam para outra.
 */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const { auth } = useDependencies();
  const queryClient = useQueryClient();
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    let currentUserId: string | null = null;

    const apply = (session: Awaited<ReturnType<typeof auth.getSession>>) => {
      if (!active) {
        return;
      }
      const nextUserId = session?.userId ?? null;
      if (nextUserId !== currentUserId) {
        queryClient.clear();
        currentUserId = nextUserId;
      }
      setState(session ? { status: 'authenticated', session } : { status: 'anonymous' });
    };

    const unsubscribe = auth.onAuthStateChange((_event, session) => {
      apply(session);
    });

    auth.getSession().then(apply, () => {
      apply(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, queryClient]);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}
