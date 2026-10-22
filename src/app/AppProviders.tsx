import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { AuthSessionProvider } from '../features/auth/AuthSessionProvider';
import { DependenciesProvider } from '../features/core/DependenciesProvider';
import { PROGRESS_KEY } from '../features/progress/use-progress';
import type { AppDependencies } from '../features/core/dependencies-context';
import { ToastProvider } from '../shared/ui/ToastProvider';

function createQueryClient() {
  const client: QueryClient = new QueryClient({
    // O XP nasce no servidor junto com a escrita da jornada (ADR-050): depois
    // de qualquer mutação, nível e histórico são lidos de novo.
    mutationCache: new MutationCache({
      onSettled: () => client.invalidateQueries({ queryKey: PROGRESS_KEY }),
    }),
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
      // Mutações não repetem sozinhas: o usuário decide reenviar.
      mutations: { retry: false },
    },
  });
  return client;
}

export function AppProviders({
  dependencies,
  children,
}: {
  dependencies: AppDependencies;
  children: ReactNode;
}) {
  const [queryClient] = useState(createQueryClient);

  return (
    <DependenciesProvider dependencies={dependencies}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthSessionProvider>{children}</AuthSessionProvider>
        </ToastProvider>
      </QueryClientProvider>
    </DependenciesProvider>
  );
}
