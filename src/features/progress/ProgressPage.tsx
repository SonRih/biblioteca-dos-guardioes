import { Link } from 'react-router';

import { formatXp, xpEntryReason, type XpHistoryEntry } from '../../domain/progress/xp';
import { cn } from '../../shared/cn';
import { formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Skeleton } from '../../shared/ui/Skeleton';
import { OfflineDataNotice } from '../sync/OfflineDataNotice';
import { LevelSummary } from './components';
import { useXpHistory, useXpProgress } from './use-progress';

function HistoryItem({ entry }: { entry: XpHistoryEntry }) {
  const reason = xpEntryReason(entry);
  return (
    <li className="flex items-baseline justify-between gap-4 py-3">
      <div className="flex min-w-0 flex-col">
        {entry.userGameId && entry.label ? (
          <Link
            to={`/biblioteca/jogo/${entry.userGameId}`}
            className="truncate hover:text-accent hover:underline"
          >
            {reason}
          </Link>
        ) : (
          <span className="truncate">{reason}</span>
        )}
        <span className="text-xs text-muted">{formatInstantDate(entry.createdAt)}</span>
      </div>
      <span
        className={cn('shrink-0 tabular-nums', entry.amount > 0 ? 'text-accent' : 'text-muted')}
      >
        {formatXp(entry.amount)}
      </span>
    </li>
  );
}

/**
 * Seu progresso (Fase 8A): nível, barra e o histórico de XP com o motivo de
 * cada evento, inclusive as compensações da lixeira. Sem moeda, ranking,
 * sequência diária ou pressão para voltar (ADR-028).
 */
export function ProgressPage() {
  const progress = useXpProgress();
  const history = useXpHistory();
  const entries = history.data?.pages.flat() ?? [];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Seu progresso"
        description="O XP vem do que você registra: jogos, a primeira vez jogando, sessões de 15 min ou mais, conclusões, momentos, capturas e listas. Importações e edições não rendem XP. Um item na lixeira devolve o XP dele enquanto estiver lá."
      />

      <OfflineDataNotice port="progress" />

      <div className="rounded-2xl border border-border bg-[radial-gradient(ellipse_50%_140%_at_8%_50%,rgb(240_166_58/0.2),transparent_70%)] p-6 sm:p-8">
        {progress.isPending && <Skeleton className="h-24" />}
        {progress.isError && <p className="text-muted">Não foi possível carregar o seu nível.</p>}
        {progress.data && (
          <LevelSummary progress={progress.data}>
            <Link to="/medalhas" className="text-sm text-accent hover:underline tap">
              Ver suas medalhas
            </Link>
          </LevelSummary>
        )}
      </div>

      <section aria-labelledby="titulo-historico-xp" className="flex flex-col gap-3">
        <h2 id="titulo-historico-xp" className="font-display text-xl">
          Histórico de XP
        </h2>
        {history.isPending && <Skeleton className="h-40" />}
        {history.isError && (
          <EmptyState
            title="Não foi possível carregar o histórico"
            description="Verifique a conexão e tente de novo."
            action={
              <Button variant="secondary" onClick={() => void history.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        )}
        {history.isSuccess && entries.length === 0 && (
          <EmptyState
            title="Nenhum XP ainda"
            description="Adicione um jogo ou registre uma sessão: o XP aparece aqui, com o motivo."
          />
        )}
        {entries.length > 0 && (
          <ul aria-label="Eventos de XP" className="divide-y divide-border">
            {entries.map((entry) => (
              <HistoryItem key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
        {history.hasNextPage && (
          <Button
            variant="secondary"
            className="self-start"
            loading={history.isFetchingNextPage}
            onClick={() => void history.fetchNextPage()}
          >
            Ver mais
          </Button>
        )}
      </section>
    </div>
  );
}
