import { useState, type ReactNode } from 'react';

import {
  SOURCE_LABELS,
  type IntegrationAccount,
  type IntegrationSource,
} from '../../domain/integrations/types';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { PlayniteImport } from './ImportSources';
import { useImportRuns, useImportSummary, useIntegrationAccounts } from './integration-queries';
import { SteamConnect, SteamSettings } from './SteamConnect';
import { accountAge } from './steam-follow-up';
import { useSteamSync } from './use-steam-sync';
import { ZeradosImport } from './ZeradosImport';

const SOURCES: Record<IntegrationSource, { text: string; connect: string; again: string }> = {
  STEAM: {
    text: 'Seus jogos e o tempo de cada um, direto do perfil público.',
    connect: 'Conectar',
    again: 'Sincronizar agora',
  },
  PLAYNITE: {
    text: 'GOG, Epic e outras lojas, num arquivo gerado pelo Playnite.',
    connect: 'Enviar arquivo',
    again: 'Enviar arquivo novo',
  },
  CSV: {
    text: 'Sua lista de jogos zerados, com datas e notas.',
    connect: 'Enviar planilha',
    again: 'Enviar outra planilha',
  },
};
const ORDER: IntegrationSource[] = ['STEAM', 'PLAYNITE', 'CSV'];

function when(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-display text-xl tabular-nums">{value}</dd>
    </div>
  );
}

function ConnectedCard({
  account,
  action,
  children,
}: {
  account: IntegrationAccount;
  action: ReactNode;
  children?: ReactNode;
}) {
  const summary = useImportSummary(account.id).data;
  const failed = account.status === 'ERROR';
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg">{SOURCE_LABELS[account.source]}</h3>
        <span className={cn('text-sm', failed ? 'text-danger' : 'text-success')}>
          {failed ? 'Falhou na última leitura' : 'Conectada'}
        </span>
      </div>
      <p className="text-sm text-muted">
        {account.lastSyncAt ? `Última leitura: ${when(account.lastSyncAt)}` : 'Ainda sem leitura'}
      </p>
      {summary && summary.total > 0 && (
        <dl className="grid grid-cols-3 gap-3">
          <Count label="jogos lidos" value={summary.total} />
          <Count
            label="esperam você"
            value={summary.linked + summary.suggested + summary.unmatched}
          />
          <Count label="na biblioteca" value={summary.imported} />
        </dl>
      )}
      <div className="mt-auto">{action}</div>
      {children}
    </Card>
  );
}

function SteamCard({ account }: { account: IntegrationAccount }) {
  const steam = useSteamSync();
  const [now] = useState(() => Date.now());
  return (
    <ConnectedCard
      account={account}
      action={
        <Button loading={steam.busy} disabled={steam.unavailable} onClick={() => void steam.sync()}>
          {SOURCES.STEAM.again}
        </Button>
      }
    >
      {account.steamLevel !== null && (
        <p className="text-sm text-muted">
          Steam · nível {account.steamLevel}
          {account.steamAccountCreatedAt
            ? ` · conta com ${accountAge(account.steamAccountCreatedAt, now)}`
            : ''}
        </p>
      )}
      <FormError message={steam.errorText} />
      {steam.message && (
        <p role="status" className="text-sm text-success">
          {steam.message}
        </p>
      )}
      <details className="border-t border-border pt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-text">Configurações</summary>
        <div className="pt-3">
          <SteamSettings account={account} />
        </div>
      </details>
    </ConnectedCard>
  );
}

function History() {
  const runs = useImportRuns();
  if (!runs.data || runs.data.length === 0) {
    return null;
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted hover:text-text">
        Histórico de importações ({runs.data.length})
      </summary>
      <ul aria-label="Histórico de importações" className="mt-2 divide-y divide-border">
        {runs.data.map((run) => (
          <li key={run.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
            <span>
              {run.source ? SOURCE_LABELS[run.source] : 'Planilha'}: {run.games}{' '}
              {run.games === 1 ? 'jogo' : 'jogos'}
              {run.completions > 0 &&
                ` e ${String(run.completions)} ${run.completions === 1 ? 'conclusão' : 'conclusões'}`}
              {run.undone && ' (desfeita)'}
            </span>
            <span className="text-muted">{when(run.createdAt)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Central de fontes (24/12): o que está conectado, com estado e números, separado do que ainda dá
 * para conectar. O formulário de cada fonte só aparece quando pedido.
 */
export function SourceHub() {
  const accounts = useIntegrationAccounts();
  const [open, setOpen] = useState<IntegrationSource | null>(null);
  const connected = ORDER.flatMap((source) => {
    const account = accounts.data?.find(
      (item) => item.source === source && item.status !== 'DISCONNECTED',
    );
    return account ? [account] : [];
  });
  const available = ORDER.filter((source) => !connected.some((item) => item.source === source));
  const toggle = (source: IntegrationSource) => {
    setOpen(open === source ? null : source);
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="titulo-conectadas" className="flex flex-col gap-3">
        <h2 id="titulo-conectadas" className="font-display text-xl">
          Conectadas
        </h2>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {connected.map((account) =>
            account.source === 'STEAM' ? (
              <SteamCard key={account.id} account={account} />
            ) : (
              <ConnectedCard
                key={account.id}
                account={account}
                action={
                  <Button
                    variant="secondary"
                    aria-expanded={open === account.source}
                    onClick={() => {
                      toggle(account.source);
                    }}
                  >
                    {SOURCES[account.source].again}
                  </Button>
                }
              />
            ),
          )}
        </div>
        <History />
      </section>

      {available.length > 0 && (
        <section aria-labelledby="titulo-disponiveis" className="flex flex-col gap-3">
          <h2 id="titulo-disponiveis" className="font-display text-xl">
            Disponíveis
          </h2>
          <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {available.map((source) => (
              <li
                key={source}
                className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{SOURCE_LABELS[source]}</span>
                  <span className="text-sm text-muted">{SOURCES[source].text}</span>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  className="shrink-0"
                  aria-expanded={open === source}
                  onClick={() => {
                    toggle(source);
                  }}
                >
                  {SOURCES[source].connect}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Depois de conectar, a Steam some daqui: ela passa a ter o próprio cartão acima. */}
      {open === 'STEAM' && available.includes('STEAM') && <SteamConnect />}
      {open === 'PLAYNITE' && <PlayniteImport />}
      {open === 'CSV' && <ZeradosImport />}
    </div>
  );
}
