import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { mainMission } from '../../domain/library/library';
import { partialEnd } from '../../domain/stats/period';
import type { StatsQuery } from '../../domain/stats/filters';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useUserClock } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { formatCount, formatTime, plural } from '../stats/format';
import { chronicleSentences, played } from '../stats/sentences';
import { useHeatmap, useOverview } from '../stats/use-stats';
import { ActivityMap } from '../stats/views/ActivityView';

const query = (from: string, to: string): StatsQuery => ({
  period: { from, to },
  platformId: null,
  genreId: null,
  status: null,
  trackingMode: null,
  includeImports: true,
});

const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

function StatCard({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-3xl">{value}</dd>
      <dd className="text-sm text-muted">{children}</dd>
    </div>
  );
}

/**
 * Crônica do Início em números (Fase 15; doc 18 §2): quatro cartões, cada um com contexto (doc
 * 12: nada de número solto). A frase completa da crônica segue para leitores de tela.
 */
export function HomeStats() {
  const { today } = useUserClock();
  const year = Number(today.slice(0, 4));
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthLabel = monthName.format(new Date(`${monthStart}T00:00:00Z`));
  const month = useOverview(query(monthStart, partialEnd(monthStart, 'MONTH')));
  const yearly = useOverview(query(`${String(year)}-01-01`, `${String(year)}-12-31`));
  const library = useMyLibrary();

  if (month.isPending || yearly.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando sua crônica">
        <Skeleton className="h-28" />
      </div>
    );
  }
  if (month.isError || yearly.isError) {
    return null;
  }
  const sentences = chronicleSentences(month.data, yearly.data, { month: monthLabel, year });
  const monthDone = month.data.completions.unique_games;
  const coop = yearly.data.completions.coop;
  const monthTime = played(month.data);
  const sessions = month.data.playtime.session_count;
  const added = month.data.library.added_in_period;
  const playing = month.data.library.by_status.PLAYING ?? 0;
  const mission = library.data ? mainMission(library.data) : null;

  return (
    <section aria-label="Sua crônica" className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          label={`Zerados em ${String(year)}`}
          value={formatCount(yearly.data.completions.unique_games)}
        >
          {monthDone > 0 && (
            <>
              <span className="text-accent">+{formatCount(monthDone)}</span> em {monthLabel}
            </>
          )}
          {monthDone > 0 && coop > 0 && ' · '}
          {coop > 0 && `${formatCount(coop)} em co-op`}
          {monthDone === 0 && coop === 0 && 'nenhum ainda este ano'}
        </StatCard>
        <StatCard
          label={`Jogado em ${monthLabel}`}
          value={monthTime > 0 ? formatTime(monthTime) : '—'}
        >
          {sessions > 0 ? `em ${plural(sessions, 'sessão', 'sessões')}` : 'nenhuma sessão ainda'}
        </StatCard>
        <StatCard label="Na biblioteca" value={formatCount(month.data.library.total)}>
          {added > 0 ? (
            <>
              <span className="text-accent">+{formatCount(added)}</span> este mês
            </>
          ) : (
            'nenhum novo este mês'
          )}
        </StatCard>
        <StatCard label="Jogando agora" value={formatCount(playing)}>
          {mission ? `missão: ${mission.title}` : 'sem jogo principal'}
        </StatCard>
      </dl>
      {sentences.length > 0 && <p className="sr-only">{sentences.join(' ')}</p>}
    </section>
  );
}

/** Mapa de atividade compacto (doc 18 §2), na coluna lateral do Início. */
export function ActivityCard() {
  const { today } = useUserClock();
  const year = Number(today.slice(0, 4));
  const heatmap = useHeatmap(year, false);

  return (
    <section
      aria-labelledby="titulo-atividade"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-atividade" className="font-display text-lg">
          Atividade em {year}
        </h2>
        <Link to="/estatisticas" className="text-sm text-accent hover:underline">
          Ver estatísticas
        </Link>
      </div>
      {heatmap.isPending ? (
        <Skeleton className="h-24" />
      ) : heatmap.data && heatmap.data.active_days > 0 ? (
        <>
          <ActivityMap data={heatmap.data} layer="events" compact />
          <dl className="flex gap-6 text-sm text-muted">
            <div className="flex flex-col-reverse">
              <dt>{heatmap.data.active_days === 1 ? 'dia ativo' : 'dias ativos'}</dt>
              <dd className="font-display text-xl text-text">
                {formatCount(heatmap.data.active_days)}
              </dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt>maior sequência</dt>
              <dd className="font-display text-xl text-text">
                {formatCount(heatmap.data.longest_streak)}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="text-sm text-muted">
          Sua atividade aparece aqui quando você registrar uma sessão ou uma conclusão.
        </p>
      )}
      <p className="text-sm">
        <Link to={`/estatisticas/ano/${String(year)}`} className="text-accent hover:underline">
          Resumo de {year}
        </Link>
      </p>
    </section>
  );
}
