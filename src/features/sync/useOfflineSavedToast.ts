import { useEffect, useRef } from 'react';

import { useToast } from '../../shared/ui/toast-context';
import { useSyncSnapshot } from './use-sync';

/**
 * Sem conexão, toda gravação vai para a fila: avisa com clareza, uma vez por rajada, que
 * ficou salva neste aparelho e será enviada quando a conexão voltar (ADR-058).
 */
export function useOfflineSavedToast(): void {
  const toast = useToast();
  const { pending, online } = useSyncSnapshot();
  const previous = useRef(pending);
  const lastShown = useRef(0);

  useEffect(() => {
    const grew = pending > previous.current;
    previous.current = pending;
    if (!grew || online) return;
    const now = Date.now();
    if (now - lastShown.current < 4_000) return;
    lastShown.current = now;
    toast.show({
      tone: 'info',
      title: 'Salvo neste aparelho',
      description: 'Será enviado quando a conexão voltar.',
    });
  }, [pending, online, toast]);
}
