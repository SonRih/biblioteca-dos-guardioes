import { useState } from 'react';

import { STEAM_ERROR_MESSAGES, type SteamErrorCode } from '../../domain/integrations/types';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { HelpTip } from '../../shared/ui/HelpTip';
import { Input } from '../../shared/ui/Input';
import { useConnectionsHealth } from '../library/catalog-queries';
import { useDependencies } from '../core/dependencies-context';
import { useQueryClient } from '@tanstack/react-query';
import { useIntegrationAccounts, useIntegrationActions } from './integration-queries';
import { accountAge, lookupNewSteamGames } from './steam-follow-up';

/**
 * Conexão com a Steam (Fase 12E, ADR-064): sem senha, só o perfil público; a chave da Steam
 * fica no servidor. A Steam só sugere: os jogos vão para a revisão, nunca direto à biblioteca.
 */
export function SteamConnect() {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const accounts = useIntegrationAccounts();
  const health = useConnectionsHealth();
  const { disconnect, setSyncOnOpen } = useIntegrationActions();
  const [profile, setProfile] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<SteamErrorCode | 'network' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [erase, setErase] = useState(false);
  const [now] = useState(() => Date.now());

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
        setProfile('');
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

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 className="font-display text-xl">Steam</h2>
        <HelpTip label="perfil público da Steam">
          Na Steam: Perfil → Editar perfil → Configurações de privacidade → “Detalhes de jogos” =
          Público. Sem isso a Steam não deixa ninguém (nem este app) ver a lista. Depois de
          importar, pode voltar a privado.
        </HelpTip>
      </div>
      <p className="text-sm text-muted">
        Leia a sua biblioteca e o tempo de jogo direto da Steam, sem digitar nada. Você não informa
        a senha da Steam: só o seu perfil. Para isso, os <strong>detalhes de jogos</strong> do
        perfil precisam estar públicos (pelo menos na hora de sincronizar). Os jogos vão para a
        revisão; a Steam nunca muda status, notas nem conclusões.
      </p>
      {unavailable && (
        <p role="note" className="rounded-lg border border-border p-3 text-sm text-muted">
          {STEAM_ERROR_MESSAGES.not_configured} Use o Playnite ou a planilha enquanto isso.
        </p>
      )}
      {account ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Conectada ao perfil <strong>{account.externalAccountId}</strong>
            {account.lastSyncAt
              ? ` · última leitura em ${new Date(account.lastSyncAt).toLocaleString('pt-BR')}`
              : ' · ainda sem leitura'}
            .
          </p>
          {account.steamLevel !== null && (
            <p className="text-sm text-muted">
              Steam · nível {account.steamLevel}
              {account.steamAccountCreatedAt
                ? ` · conta com ${accountAge(account.steamAccountCreatedAt, now)}`
                : ''}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              loading={busy}
              disabled={unavailable}
              onClick={() => void run(() => integrations.steamSync())}
            >
              Sincronizar agora
            </Button>
            <Button
              variant="danger"
              loading={disconnect.isPending}
              onClick={() => {
                disconnect.mutate({ source: 'STEAM', removeStaging: erase });
              }}
            >
              Desconectar
            </Button>
          </div>
          <p role="note" className="text-sm text-muted">
            Jogos que você comprar depois só aparecem aqui depois de sincronizar. A Steam informa o
            total acumulado de cada jogo e a última vez que você jogou, nunca as sessões.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={account.syncOnOpen}
              disabled={setSyncOnOpen.isPending}
              onChange={(event) => {
                setSyncOnOpen.mutate({ accountId: account.id, enabled: event.target.checked });
              }}
            />
            Sincronizar a Steam ao abrir o app (no máximo 1x por dia)
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={erase}
              onChange={(event) => {
                setErase(event.target.checked);
              }}
            />
            Ao desconectar, apagar também os jogos da Steam que ainda não entraram na biblioteca
          </label>
        </div>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => integrations.steamConnect(profile));
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            SteamID64, link do perfil ou nome personalizado
            <Input
              value={profile}
              placeholder="https://steamcommunity.com/id/seunome"
              onChange={(event) => {
                setProfile(event.target.value);
              }}
            />
          </label>
          <div>
            <Button
              type="submit"
              loading={busy}
              disabled={unavailable || profile.trim().length < 2}
            >
              Conectar e ler a biblioteca
            </Button>
          </div>
        </form>
      )}
      <FormError message={errorText} />
      {message && (
        <p role="status" className="text-sm text-success">
          {message}
        </p>
      )}
      <p className="text-xs text-muted">
        Dados fornecidos pela Steam, só a seu pedido e só para você. Este projeto não é afiliado nem
        endossado pela Valve ou pela Steam.
      </p>
    </Card>
  );
}
