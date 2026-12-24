import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { STEAM_ERROR_MESSAGES, type SteamErrorCode } from '../../domain/integrations/types';
import { useDependencies } from '../core/dependencies-context';
import { useConnectionsHealth } from '../library/catalog-queries';
import { useIntegrationAccounts } from './integration-queries';
import { lookupNewSteamGames } from './steam-follow-up';

/** Conectar e sincronizar a Steam: usado pelo assistente e pela central de fontes. */
export function useSteamSync(onConnected?: () => void) {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const accounts = useIntegrationAccounts();
  const health = useConnectionsHealth();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<SteamErrorCode | 'network' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const account = accounts.data?.find(
    (item) => item.source === 'STEAM' && item.status !== 'DISCONNECTED',
  );
  const steamHealth = health.data?.find((item) => item.source === 'STEAM')?.status;
  const unavailable = steamHealth === 'unconfigured';
  const errorCode = failure ?? (account?.status === 'ERROR' ? account.lastErrorCode : null);

  const run = async (action: () => ReturnType<typeof integrations.steamSync>) => {
    setBusy(true);
    setFailure(null);
    setMessage(null);
    try {
      const outcome = await action();
      if (outcome.status === 'ok') {
        setMessage(
          `${String(outcome.games)} jogos lidos da Steam. Procurando os novos no IGDB… Eles aparecem abaixo, para você revisar antes de entrarem.`,
        );
        onConnected?.();
        // Os jogos novos têm appid: o vínculo exato com o IGDB resolve a maioria sem você fazer nada.
        const lookup = await lookupNewSteamGames(integrations);
        setMessage(
          `${String(outcome.games)} jogos lidos da Steam. ${
            lookup === 'done'
              ? 'A busca no IGDB terminou.'
              : 'O que a busca no IGDB não alcançou continua na revisão, com "Procurar no IGDB".'
          } Eles estão abaixo, para você revisar antes de entrarem.`,
        );
      } else {
        setFailure(outcome.code);
      }
    } catch {
      setFailure('network');
    } finally {
      setBusy(false);
      await queryClient.invalidateQueries();
    }
  };

  const errorText = !errorCode
    ? null
    : errorCode === 'network'
      ? 'Sem conexão. Tente de novo quando voltar a internet.'
      : errorCode in STEAM_ERROR_MESSAGES
        ? STEAM_ERROR_MESSAGES[errorCode as SteamErrorCode]
        : STEAM_ERROR_MESSAGES.unavailable;

  return {
    account,
    unavailable,
    busy,
    message,
    errorText,
    connect: (profile: string) => run(() => integrations.steamConnect(profile)),
    sync: () => run(() => integrations.steamSync()),
  };
}
