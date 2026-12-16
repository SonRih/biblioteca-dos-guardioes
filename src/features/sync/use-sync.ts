import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import type { SyncSnapshot } from '../../domain/sync/types';
import { useDependencies } from '../core/dependencies-context';

/** Estado da sincronização (conexão, fila, última sincronização), sempre atual. */
export function useSyncSnapshot(): SyncSnapshot {
  const { sync } = useDependencies();
  return useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getSnapshot);
}

/**
 * Quando a fila ou o espelho mudam (gravação otimista, envio, pull), as telas
 * releem: a leitura devolve o último resultado com as pendências sobrepostas.
 */
export function useRefreshOnSyncData(): void {
  const { sync } = useDependencies();
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = sync.subscribeData(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries();
      }, 150);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [sync, queryClient]);
}

/** "3 alterações" / "1 alteração". */
export function changesLabel(count: number): string {
  return `${String(count)} ${count === 1 ? 'alteração' : 'alterações'}`;
}
