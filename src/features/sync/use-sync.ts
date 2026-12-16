import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';

import type { OutboxItem, SyncSnapshot } from '../../domain/sync/types';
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

/** Itens da fila (pendentes, falhas e conflitos), relidos quando algo muda. */
export function useOutboxItems(): OutboxItem[] {
  const { sync } = useDependencies();
  const [items, setItems] = useState<OutboxItem[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => {
      void sync.listItems().then((next) => {
        if (alive) setItems(next);
      });
    };
    load();
    const stopSnapshot = sync.subscribe(load);
    const stopData = sync.subscribeData(load);
    return () => {
      alive = false;
      stopSnapshot();
      stopData();
    };
  }, [sync]);
  return items;
}

/**
 * Exportar e excluir a conta exigem conexão e tudo enviado (ou descartado): senão a cópia
 * sairia sem as últimas mudanças, ou a exclusão perderia o que ainda não chegou ao servidor.
 */
export function useDataGate(): { blocked: boolean; offline: boolean; unsent: number } {
  const snapshot = useSyncSnapshot();
  const unsent = useOutboxItems().length;
  return { blocked: !snapshot.online || unsent > 0, offline: !snapshot.online, unsent };
}
