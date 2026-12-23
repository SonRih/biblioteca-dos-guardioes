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
import { useCompletionStats, useHeatmap, useOverview, usePlaytimeStats } from '../stats/use-stats';
import { CoverImage } from '../../shared/ui/CoverImage';
import { DailyHighlight } from './DailyHighlight';
import { ActivityMap } from '../stats/views/ActivityView';
import { ActivityInsightsPanel } from '../stats/ActivityInsightsPanel';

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
  visual,
}: {
  label: string;
  value: string;
  children: ReactNode;
  /** Mini gráfico ou imagem à direita: ocupa o espaço que sobrava (pedido do dono, 23/12). */
  visual?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-gradient-to-br from-surface-raised/60 to-surface p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <dt className="truncate text-xs text-muted">{label}</dt>
        <dd className="font-display text-2xl tabular-nums">{value}</dd>
        <dd className="truncate text-xs text-muted">{children}</dd>
      </div>
      {visual && (
        <dd aria-hidden="true" className="flex shrink-0 items-end">
          {visual}
        </dd>
      )}
    </div>
  );
}

/** Barrinhas decorativas (o número ao lado é a leitura): a última marcada em âmbar. */
function MiniBars({ values, current }: { values: number[]; current?: number }) {
  const max = Math.max(1, ...values);
  return (
    <svg width={values.length * 6} height="40" className="block">
      {values.map((value, index) => {
        const height = value > 0 ? Math.max(3, (value / max) * 38) : 2;
        return (
          <rect
            key={index}
            x={index * 6}
            y={40 - height}
            width="4"
            height={height}
            rx="1.5"
            fill={index === current ? '#f0a63a' : value > 0 ? '#7a5610' : '#2c2c31'}
          />
        );
      })}
    </svg>
  );
}

const STATUS_RING = [
  ['COMPLETED', '#86c79a'],
  ['PLAYING', '#f0a63a'],
  ['ON_HOLD', '#9085e9'],
  ['BACKLOG', '#5a5a63'],
  ['DROPPED', '#3a3a40'],
] as const;

/** Anel decorativo da biblioteca por status (a leitura completa fica nas Estatísticas). */
function StatusRing({ byStatus }: { byStatus: Partial<Record<string, number>> }) {
  const total = STATUS_RING.reduce((sum, [key]) => sum + (byStatus[key] ?? 0), 0);
  const r = 16;
  const c = 2 * Math.PI * r;
  const lengths = STATUS_RING.map(([key]) => (total > 0 ? ((byStatus[key] ?? 0) / total) * c : 0));
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
      <circle cx="22" cy="22" r={r} fill="none" stroke="#2c2c31" strokeWidth="7" />
      {STATUS_RING.map(([key, color], index) => (
        <circle
          key={key}
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeDasharray={`${String(lengths[index] ?? 0)} ${String(c)}`}
          strokeDashoffset={-lengths.slice(0, index).reduce((sum, value) => sum + value, 0)}
        />
      ))}
    </svg>
  );
}

/**
 * Crônica do Início em números (Fase 15; doc 18 §2): quatro cartões, cada um com contexto (doc
 * 12: nada de número solto) e um mini gráfico, mais o destaque do dia. A frase completa da crônica segue para leitores de tela.
 */
export function HomeStats() {
  const { today } = useUserClock();
  const year = Number(today.slice(0, 4));
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthLabel = monthName.format(new Date(`${monthStart}T00:00:00Z`));
  const monthQuery = query(monthStart, partialEnd(monthStart, 'MONTH'));
  const yearQuery = query(`${String(year)}-01-01`, `${String(year)}-12-31`);
  const month = useOverview(monthQuery);
  const yearly = useOverview(yearQuery);
  const byMonth = useCompletionStats(yearQuery, 'month');
  const byDay = usePlaytimeStats(monthQuery, 'day');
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
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard
          label={`Zerados em ${String(year)}`}
          value={formatCount(yearly.data.completions.unique_games)}
          visual={
            byMonth.data && (
              <MiniBars
                values={byMonth.data.series.map((point) => point.total)}
                current={Number(today.slice(5, 7)) - 1}
              />
            )
          }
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
          visual={
            byDay.data && (
              <MiniBars
                values={byDay.data.series.map((point) => point.seconds + point.approx_seconds)}
                current={Number(today.slice(8, 10)) - 1}
              />
            )
          }
        >
          {sessions > 0 ? `em ${plural(sessions, 'sessão', 'sessões')}` : 'nenhuma sessão ainda'}
        </StatCard>
        <StatCard
          label="Na biblioteca"
          value={formatCount(month.data.library.total)}
          visual={<StatusRing byStatus={month.data.library.by_status} />}
        >
          {added > 0 ? (
            <>
              <span className="text-accent">+{formatCount(added)}</span> este mês
            </>
          ) : (
            'nenhum novo este mês'
          )}
        </StatCard>
        <StatCard
          label="Jogando agora"
          value={formatCount(playing)}
          visual={
            mission && <CoverImage title={mission.title} url={mission.coverUrl} className="w-9" />
          }
        >
          {mission ? `missão: ${mission.title}` : 'sem jogo principal'}
        </StatCard>
        <DailyHighlight />
      </dl>
      {sentences.length > 0 && <p className="sr-only">{sentences.join(' ')}</p>}
    </section>
  );
}

/**
 * Mapa de atividade do ano (doc 18 §2), ao lado das ações rápidas no Início (Fase 15). Antes, numa
 * coluna estreita, ele precisava rolar para o lado e repetia o título e os números.
 */
export function ActivityCard() {
  const { today } = useUserClock();
  const year = Number(today.slice(0, 4));
  const heatmap = useHeatmap(year, false);

  if (heatmap.isPending) {
    return <Skeleton className="h-48" />;
  }
  if (!heatmap.data) {
    return null;
  }
  return (
    // O cartão ocupa a altura toda da linha: fica do tamanho das ações rápidas ao lado.
    <section
      aria-label={`Atividade em ${String(year)}`}
      className="flex h-full min-w-0 flex-col [&>figure]:flex-1"
    >
      <ActivityMap
        data={heatmap.data}
        layer="events"
        compact
        side={<ActivityInsightsPanel data={heatmap.data} today={today} />}
        action={
          <>
            <Link to="/estatisticas" className="text-accent hover:underline">
              Ver estatísticas
            </Link>
            <Link to={`/estatisticas/ano/${String(year)}`} className="text-accent hover:underline">
              Resumo de {year}
            </Link>
          </>
        }
      />
    </section>
  );
}
