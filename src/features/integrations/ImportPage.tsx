import { useState } from 'react';
import { Link } from 'react-router';

import {
  IMPORT_STATUS_OPTIONS,
  SOURCE_LABELS,
  PRODUCT_TYPE_LABELS,
  STORE_LABELS,
  type ImportStatus,
  type IntegrationAccount,
  type ReviewEntry,
  type ReviewFilter,
} from '../../domain/integrations/types';
import { isLibraryFailure } from '../../domain/library/types';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { formatTime } from '../stats/format';
import {
  REVIEW_PAGE_SIZE,
  useImportReview,
  useImportSuggestions,
  useImportSummary,
  useIntegrationAccounts,
  useIntegrationActions,
  useLastImportRun,
} from './integration-queries';
import {
  IgdbPicker,
  IgdbSearchPanel,
  IgdbSuggestionActions,
  ManualGamesPanel,
  SideBySide,
} from './IgdbLink';
import { ImportWizard } from './ImportWizard';

const FILTERS: { value: ReviewFilter; label: string; hint: string }[] = [
  { value: 'linked', label: 'Já ligados', hint: 'Reconhecidos com certeza pelo catálogo.' },
  {
    value: 'suggested',
    label: 'Sugestões',
    hint: 'Do catálogo ou do IGDB, por título e ano: você confirma um a um.',
  },
  {
    value: 'unmatched',
    label: 'Sem par',
    hint: 'Não achamos no catálogo nem no IGDB. Dá para buscar à mão ou criar como jogo manual.',
  },
  { value: 'imported', label: 'Importados', hint: 'Já estão na sua biblioteca.' },
  { value: 'dismissed', label: 'Ignorados', hint: 'Você escolheu não importar.' },
];

function importErrorMessage(error: unknown): string {
  if (isLibraryFailure(error) && error.code === 'network') {
    return 'Sem conexão. Tente de novo quando voltar a internet.';
  }
  return 'Não foi possível concluir agora. Seus dados estão seguros; tente de novo.';
}

function storeLabel(store: string) {
  return STORE_LABELS[store] ?? store;
}

function EntryRow({ entry, accountId }: { entry: ReviewEntry; accountId: string }) {
  const { resolveEntry, accept } = useIntegrationActions();
  const [picking, setPicking] = useState(false);
  const failed = resolveEntry.isError || accept.isError;
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">
          {entry.title}
          <span className="ml-2 rounded-full border border-border-strong px-2 text-xs text-muted">
            {storeLabel(entry.store)}
          </span>
          {entry.appType && PRODUCT_TYPE_LABELS[entry.appType] && (
            <span className="ml-2 rounded-full border border-accent px-2 text-xs text-accent">
              {PRODUCT_TYPE_LABELS[entry.appType]}
            </span>
          )}
        </p>
        <p className="text-sm text-muted">{formatTime(entry.playtimeSeconds)}</p>
      </div>
      {entry.game && entry.matchStatus === 'SUGGESTED' && (
        <p className="text-sm text-muted">
          Parece ser <strong className="text-text">{entry.game.title}</strong>
          {entry.game.year ? ` (${String(entry.game.year)})` : ''}
          {entry.game.inLibrary ? ' — você já tem esse jogo' : ''}.
        </p>
      )}
      {entry.state === 'PENDING' && entry.matchStatus === 'SUGGESTED' && entry.igdb && (
        <>
          <SideBySide
            title={entry.title}
            year={entry.releaseYear}
            label={`Na sua biblioteca (${storeLabel(entry.store)})`}
            igdb={entry.igdb}
          />
          {entry.highConfidence && (
            <p className="text-xs text-muted">
              Alta confiança: o título é idêntico e o ano é igual.
            </p>
          )}
          <IgdbSuggestionActions entry={entry} />
        </>
      )}
      {entry.completedHint && (
        <p className="text-xs text-muted">
          A fonte marca como concluído. Isso só vira sugestão depois de importar.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {entry.state === 'PENDING' && entry.matchStatus === 'SUGGESTED' && !entry.igdb && (
          <Button
            size="sm"
            loading={resolveEntry.isPending}
            onClick={() => {
              resolveEntry.mutate({ entryId: entry.id, action: 'confirm' });
            }}
          >
            É esse jogo
          </Button>
        )}
        {entry.state === 'PENDING' && entry.matchStatus === 'NONE' && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setPicking((value) => !value);
            }}
          >
            Buscar no IGDB
          </Button>
        )}
        {entry.state === 'PENDING' && entry.matchStatus === 'NONE' && (
          <Button
            size="sm"
            variant="secondary"
            loading={resolveEntry.isPending}
            onClick={() => {
              resolveEntry.mutate({ entryId: entry.id, action: 'create_manual' });
            }}
          >
            Criar como jogo manual
          </Button>
        )}
        {entry.state === 'PENDING' &&
          entry.matchStatus === 'NONE' &&
          (entry.appType === 'DEMO' || entry.appType === 'PROGRAM') && (
            <Button
              size="sm"
              loading={resolveEntry.isPending}
              onClick={() => {
                resolveEntry.mutate({
                  entryId: entry.id,
                  action: entry.appType === 'DEMO' ? 'create_demo' : 'create_program',
                });
              }}
            >
              {entry.appType === 'DEMO' ? 'Importar como demo' : 'Importar como programa'}
            </Button>
          )}
        {entry.state === 'PENDING' &&
          (entry.matchStatus === 'EXACT' || entry.matchStatus === 'CONFIRMED') && (
            <Button
              size="sm"
              variant="secondary"
              loading={accept.isPending}
              onClick={() => {
                accept.mutate({ accountId, entryIds: [entry.id], status: 'BACKLOG' });
              }}
            >
              Importar este (Na fila)
            </Button>
          )}
        {entry.state === 'PENDING' && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              resolveEntry.mutate({ entryId: entry.id, action: 'dismiss' });
            }}
          >
            Não importar
          </Button>
        )}
        {entry.state === 'DISMISSED' && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              resolveEntry.mutate({ entryId: entry.id, action: 'restore' });
            }}
          >
            Voltar para a revisão
          </Button>
        )}
      </div>
      {picking && entry.matchStatus === 'NONE' && (
        <IgdbPicker
          entry={entry}
          onDone={() => {
            setPicking(false);
          }}
        />
      )}
      <FormError message={failed ? importErrorMessage(resolveEntry.error ?? accept.error) : null} />
    </li>
  );
}

function ReviewList({ accountId }: { accountId: string }) {
  const [filter, setFilter] = useState<ReviewFilter>('linked');
  const [limit, setLimit] = useState(REVIEW_PAGE_SIZE);
  const review = useImportReview(accountId, filter, limit);
  const current = FILTERS.find((item) => item.value === filter);
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Revisão" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={filter === item.value}
            onClick={() => {
              setFilter(item.value);
              setLimit(REVIEW_PAGE_SIZE);
            }}
            className="rounded-full border border-border-strong px-3 py-1 text-sm aria-selected:border-accent aria-selected:text-accent"
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">{current?.hint}</p>
      {review.isPending && <Skeleton className="h-24" />}
      {review.isError && <FormError message={importErrorMessage(review.error)} />}
      {review.data?.length === 0 && <p className="text-sm text-muted">Nada por aqui.</p>}
      {review.data && review.data.length > 0 && (
        <ul aria-label="Jogos para revisar" className="divide-y divide-border">
          {review.data.map((entry) => (
            <EntryRow key={entry.id} entry={entry} accountId={accountId} />
          ))}
        </ul>
      )}
      {(review.data?.length ?? 0) >= limit && (
        <Button
          variant="ghost"
          onClick={() => {
            setLimit((value) => value + REVIEW_PAGE_SIZE);
          }}
        >
          Mostrar mais
        </Button>
      )}
    </div>
  );
}

function AccountPanel({ account }: { account: IntegrationAccount }) {
  const summary = useImportSummary(account.id);
  const { accept, disconnect } = useIntegrationActions();
  const [status, setStatus] = useState<ImportStatus>('BACKLOG');
  const s = summary.data;
  const disconnected = account.status === 'DISCONNECTED';
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl">{SOURCE_LABELS[account.source]}</h2>
        <p className="text-sm text-muted">
          {disconnected
            ? 'Desconectado'
            : account.status === 'ERROR'
              ? 'Com erro na última leitura'
              : account.lastSyncAt
                ? `Última leitura: ${new Date(account.lastSyncAt).toLocaleString('pt-BR')}`
                : 'Ainda sem leitura'}
        </p>
      </div>
      {summary.isPending && <Skeleton className="h-10" />}
      {s && (
        <p aria-label="Resumo da importação" className="text-sm">
          {String(s.total)} jogos · {String(s.linked)} já ligados ao catálogo ·{' '}
          {String(s.suggested)} sugestões · {String(s.unmatched)} sem par
          {s.imported > 0 ? ` · ${String(s.imported)} importados` : ''}
        </p>
      )}
      {s && !disconnected && <IgdbSearchPanel accountId={account.id} summary={s} />}
      {s && s.linked > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border p-3">
          <label className="flex flex-col gap-1 text-sm">
            Status inicial dos jogos importados
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ImportStatus);
              }}
              className="w-48"
            >
              {IMPORT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </label>
          <Button
            loading={accept.isPending}
            onClick={() => {
              accept.mutate({ accountId: account.id, entryIds: null, status });
            }}
          >
            Importar os {String(s.linked)} já ligados
          </Button>
        </div>
      )}
      <FormError message={accept.isError ? importErrorMessage(accept.error) : null} />
      <ReviewList accountId={account.id} />
      {!disconnected && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button
            variant="danger"
            size="sm"
            loading={disconnect.isPending}
            onClick={() => {
              disconnect.mutate({ source: account.source, removeStaging: false });
            }}
          >
            Desconectar
          </Button>
          <p className="self-center text-xs text-muted">
            Seus jogos, tempos e conclusões continuam com você; só a conexão é removida.
          </p>
        </div>
      )}
    </Card>
  );
}

function Suggestions() {
  const suggestions = useImportSuggestions();
  const { resolveSuggestion } = useIntegrationActions();
  if (!suggestions.data || suggestions.data.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-xl">Sugestões das fontes</h2>
      <p className="text-sm text-muted">
        As fontes só sugerem. Nada muda na sua jornada sem a sua confirmação, e nada disso gera XP.
      </p>
      <ul className="divide-y divide-border">
        {suggestions.data.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <p>
              {item.kind === 'MARK_COMPLETED'
                ? `Marcar “${item.title}” como concluído?`
                : `Marcar “${item.title}” como favorito?`}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  resolveSuggestion.mutate({ id: item.id, accept: true });
                }}
              >
                Aceitar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  resolveSuggestion.mutate({ id: item.id, accept: false });
                }}
              >
                Dispensar
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function UndoLast() {
  const lastRun = useLastImportRun();
  const { undo } = useIntegrationActions();
  const result = undo.data;
  if (!lastRun.data && !result) return null;
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-display text-xl">Desfazer a última importação</h2>
      {lastRun.data && (
        <p className="text-sm text-muted">
          A última importação criou {String(lastRun.data.games)} jogos
          {lastRun.data.completions > 0 ? ` e ${String(lastRun.data.completions)} conclusões` : ''}.
          Desfazer só leva o que você ainda não mexeu; vai para a lixeira por 30 dias.
        </p>
      )}
      {lastRun.data && (
        <div>
          <Button
            variant="secondary"
            loading={undo.isPending}
            onClick={() => {
              undo.mutate();
            }}
          >
            Desfazer a última importação
          </Button>
        </div>
      )}
      <FormError message={undo.isError ? importErrorMessage(undo.error) : null} />
      {result && (
        <div role="status" className="text-sm">
          <p>
            Desfeito: {String(result.undoneGames)} jogos e {String(result.undoneCompletions)}{' '}
            conclusões.
          </p>
          {result.kept.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-muted">
              {result.kept.map((item) => (
                <li key={item.title}>
                  {item.title}: ficou na biblioteca ({item.reason})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

/** Importar e conectar (Fase 12, ADR-061): fontes sugerem, o dono decide. */
export function ImportPage() {
  const accounts = useIntegrationAccounts();
  return (
    <section aria-labelledby="titulo-importar" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 id="titulo-importar" className="font-display text-3xl sm:text-4xl">
          Importar e conectar
        </h1>
        <span className="flex flex-wrap gap-4 text-sm">
          <Link to="/revisar" className="text-accent hover:underline">
            Revisar o que entrou
          </Link>
          <Link to="/biblioteca" className="text-muted hover:text-text">
            Voltar à Biblioteca
          </Link>
        </span>
      </div>
      <p className="max-w-prose text-muted">
        Traga seus jogos de outras lojas sem digitar tudo. As fontes só sugerem: você escolhe o que
        entra e com qual status. Importar nunca dá XP nem marca nada como concluído.
      </p>
      <ImportWizard />
      {accounts.isPending && <Skeleton className="h-32" />}
      {accounts.isError && <FormError message={importErrorMessage(accounts.error)} />}
      {accounts.data?.map((account) => (
        <AccountPanel key={account.id} account={account} />
      ))}
      <Suggestions />
      <ManualGamesPanel />
      <UndoLast />
    </section>
  );
}
