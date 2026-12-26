import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { mainMission } from '../../domain/library/library';
import { partialEnd } from '../../domain/stats/period';
import type { StatsQuery } from '../../domain/stats/filters';
import { cn } from '../../shared/cn';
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
  to,
  backdrop,
}: {
  label: string;
  value: string;
  children: ReactNode;
  /** Mini gráfico ou imagem à direita: ocupa o espaço que sobrava (pedido do dono, 23/12). */
  visual?: ReactNode;
  /** Para onde o número leva (23/12): o cartão inteiro é clicável. */
  to?: string;
  /** Arte de fundo, à direita e esmaecida. */
  backdrop?: string | null;
}) {
  return (
    <div className="festa-neve festa-neve-fina">
      <div className="group relative flex h-full items-center gap-3 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-raised/60 to-surface p-3 transition-colors hover:border-accent/50 sm:p-4">
        {backdrop && (
          <img
            src={backdrop}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 object-cover opacity-25 [mask-image:linear-gradient(90deg,transparent,black_60%)]"
          />
        )}
        {to && (
          <Link
            to={to}
            aria-label={`${label}: ver detalhes`}
            className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-accent"
          />
        )}
        <div className="relative flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-xs text-muted">{label}</p>
          <div className="whitespace-nowrap font-display text-xl tabular-nums sm:text-2xl">
            {value}
          </div>
          <div className="truncate text-xs text-muted">{children}</div>
        </div>
        {visual && (
          <div aria-hidden="true" className="relative flex shrink-0 items-end max-sm:hidden">
            {visual}
          </div>
        )}
      </div>
    </div>
  );
}

/** Barrinhas decorativas (o número ao lado é a leitura): a última marcada em âmbar. */
function MiniBars({ values, current }: { values: number[]; current?: number }) {
  const max = Math.max(1, ...values);
  // Um mês tem 31 barras: mais finas, para o número ao lado caber numa linha.
  const step = values.length > 12 ? 3 : 6;
  return (
    <svg width={values.length * step} height="40" className="block">
      {values.map((value, index) => {
        const height = value > 0 ? Math.max(3, (value / max) * 38) : 2;
        return (
          <rect
            key={index}
            x={index * step}
            y={40 - height}
            width={step * 0.67}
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
  // A missão primeiro, depois os outros em andamento (capas empilhadas no cartão).
  const playingItems = (library.data ?? [])
    .filter((item) => item.status === 'PLAYING')
    .sort((a, b) => (a === mission ? -1 : b === mission ? 1 : 0));

  return (
    <section aria-label="Sua crônica" className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard
          label={`Zerados em ${String(year)}`}
          value={formatCount(yearly.data.completions.unique_games)}
          to={`/zerados?ano=${String(year)}`}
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
          to={`/estatisticas?visao=tempo&periodo=${today.slice(0, 7)}`}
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
          to="/biblioteca"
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
          to="/biblioteca?status=PLAYING"
          backdrop={mission?.bannerUrl ?? mission?.coverUrl ?? null}
          visual={
            playingItems.length > 0 && (
              <span className="flex">
                {playingItems.slice(0, 3).map((item, index) => (
                  <CoverImage
                    key={item.userGameId}
                    title={item.title}
                    url={item.coverUrl}
                    className={cn('w-10 shadow-lg ring-1 ring-black/60', index > 0 && '-ml-4')}
                  />
                ))}
              </span>
            )
          }
        >
          {mission ? `missão: ${mission.title}` : 'sem jogo principal'}
        </StatCard>
        <DailyHighlight />
      </div>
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
            <Link to="/estatisticas" className="text-accent hover:underline tap">
              Ver estatísticas
            </Link>
            <Link
              to={`/estatisticas/ano/${String(year)}`}
              className="text-accent hover:underline tap"
            >
              Resumo de {year}
            </Link>
          </>
        }
      />
    </section>
  );
}
