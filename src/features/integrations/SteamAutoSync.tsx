import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useDependencies } from '../core/dependencies-context';
import { useIntegrationAccounts } from './integration-queries';
import { autoSyncDue, lookupNewSteamGames } from './steam-follow-up';

/**
 * "Sincronizar a Steam ao abrir o app" (opt-in, desligado por padrão, ADR-064). É disparada pelo
 * próprio usuário ao abrir o app, no máximo 1x por dia, e só quando há conexão. Falhas ficam
 * quietas: a revisão e a tela da Steam mostram o estado. Nada entra na biblioteca sozinho.
 */
export function SteamAutoSync() {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const accounts = useIntegrationAccounts();
  const started = useRef(false);
  const steam = accounts.data?.find(
    (item) => item.source === 'STEAM' && item.status !== 'DISCONNECTED',
  );
  const enabled = Boolean(steam?.syncOnOpen);
  const lastSyncAt = steam?.lastSyncAt ?? null;

  useEffect(() => {
    const due = enabled && autoSyncDue(lastSyncAt, Date.now());
    if (!due || started.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return;
    }
    started.current = true;
    void (async () => {
      try {
        const outcome = await integrations.steamSync();
        if (outcome.status === 'ok') {
          await lookupNewSteamGames(integrations);
        }
      } catch {
        // Sem conexão ou Steam fora do ar: tenta de novo na próxima abertura.
      } finally {
        await queryClient.invalidateQueries({ queryKey: ['integrations'] });
      }
    })();
  }, [enabled, lastSyncAt, integrations, queryClient]);

  return null;
}
