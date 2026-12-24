import { USER_GAME_STATUSES } from '../../../domain/library/types';
import { bucketFor, completionBucket, type StatsQuery } from '../../../domain/stats/filters';
import type {
  CompletionPlatforms,
  CompletionStats,
  Overview,
  PlaytimeStats,
} from '../../../domain/stats/types';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { ColumnChart } from '../../../shared/charts/ColumnChart';
import { DonutChart } from '../../../shared/charts/DonutChart';
import { LineChart } from '../../../shared/charts/LineChart';
import { STATUS_LABELS } from '../../library/labels';
import {
  bucketLabels,
  formatCount,
  formatDelta,
  formatHoursAxis,
  formatTime,
  periodLabel,
  plural,
} from '../format';
import { QueryBlock, StatList, ViewSection, type StatItem } from '../parts';
import {
  previousQuery,
  useCompletionPlatforms,
  useCompletionStats,
  useOverview,
  usePlaytimeStats,
} from '../use-stats';

/** Tempo do período: sessões + deltas de snapshot (aproximados), nunca rateio. */
const periodSeconds = (overview: Overview) =>
  overview.playtime.sessions_seconds + overview.playtime.approx_seconds;

/** O que ficou fora do período nas conclusões (regra 2, ADR-043). */
function completionsOutside(outside: { unknown: number; partial: number }) {
  const parts = [
    outside.unknown > 0 && plural(outside.unknown, 'conclusão sem data', 'conclusões sem data'),
    outside.partial > 0 &&
      `${plural(outside.partial, 'conclusão com data parcial', 'conclusões com data parcial')} que não cabe inteira no período`,
  ].filter(Boolean);
  return parts.length > 0 ? `Ficaram de fora: ${parts.join(' e ')}.` : null;
}

function Panorama({ overview, previous }: { overview: Overview; previous: Overview | null }) {
  const delta = (current: number, before: number | undefined, format: (v: number) => string) =>
    previous && before !== undefined ? formatDelta(current, before, format) : null;
  const items: StatItem[] = [
    {
      label: 'jogos na biblioteca',
      value: formatCount(overview.library.total),
    },
    {
      label: 'adicionados no período',
      value: formatCount(overview.library.added_in_period),
      hint: delta(overview.library.added_in_period, previous?.library.added_in_period, formatCount),
    },
    {
      label: 'jogados',
      value: formatTime(periodSeconds(overview)),
      hint:
        delta(
          periodSeconds(overview),
          previous ? periodSeconds(previous) : undefined,
          formatTime,
        ) ?? plural(overview.playtime.session_count, 'sessão', 'sessões'),
    },
    {
      label: 'conclusões',
      value: formatCount(overview.completions.total),
      hint: delta(overview.completions.total, previous?.completions.total, formatCount),
    },
    {
      label: 'jogos concluídos',
      value: formatCount(overview.completions.unique_games),
      hint: delta(
        overview.completions.unique_games,
        previous?.completions.unique_games,
        formatCount,
      ),
    },
    {
      label: 'replays',
      value: formatCount(overview.completions.replays),
      hint: plural(overview.completions.first, 'primeira vez', 'primeiras vezes'),
    },
    {
      label: 'em co-op',
      value: formatCount(overview.completions.coop),
    },
  ];
  if (overview.playtime.lifetime_seconds !== null) {
    items.push({
      label: 'no total declarado',
      value: formatTime(overview.playtime.lifetime_seconds),
      hint: 'inclui o tempo sem data (total manual e primeiro registro de cada fonte)',
    });
  }

  const outside = completionsOutside(overview.completions.outside);
  const approx = overview.playtime.approx_seconds;

  return (
    <div className="flex flex-col gap-6">
      <StatList label="Números do período" items={items} />
      {outside && <p className="-mt-2 text-sm text-muted">{outside}</p>}
      <details className="-mt-2 text-sm text-muted">
        <summary className="w-fit cursor-pointer hover:text-text">
          Como estes números são contados
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {approx > 0 && (
            <p>
              {formatTime(approx)} do tempo vêm da diferença entre registros de tempo total
              (aproximado, na data do registro mais novo).
            </p>
          )}
          {overview.playtime.lifetime_seconds === null && (
            <p>
              O tempo sem data (total manual e primeiro registro de cada fonte) só entra em “Toda a
              vida”.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}

function StatusDonut({ overview }: { overview: Overview }) {
  const statuses = USER_GAME_STATUSES.filter((status) => overview.library.by_status[status]);
  return (
    <ChartFigure
      title="Sua biblioteca por status"
      description="Status de hoje, como você declarou."
      table={{
        columns: ['Status', 'Jogos'],
        rows: statuses.map((status) => [
          STATUS_LABELS[status],
          formatCount(overview.library.by_status[status] ?? 0),
        ]),
      }}
      empty={statuses.length === 0 ? 'Nenhum jogo com estes filtros.' : null}
    >
      <DonutChart
        label="Jogos por status"
        format={formatCount}
        centerValue={formatCount(overview.library.total)}
        centerLabel={overview.library.total === 1 ? 'jogo' : 'jogos'}
        items={statuses.map((status) => ({
          key: status,
          label: STATUS_LABELS[status],
          value: overview.library.by_status[status] ?? 0,
        }))}
      />
    </ChartFigure>
  );
}

/** Tempo do período em linha (painel): o detalhe por dia, semana e horário fica na visão Tempo. */
function TimeTrend({ data }: { data: PlaytimeStats }) {
  const total = data.total_seconds + data.approx_seconds;
  const points = data.series.map((point) => ({
    ...bucketLabels(point.start, data.bucket),
    value: point.seconds + point.approx_seconds,
  }));
  return (
    <ChartFigure
      title="Tempo no período"
      description="Sessões e diferenças entre registros de tempo total, pela data em que você jogou."
      summary={
        total > 0
          ? `${formatTime(total)} em ${plural(data.session_count, 'sessão', 'sessões')}.`
          : null
      }
      table={{
        columns: ['Período', 'Tempo'],
        rows: points.map((point) => [point.label, formatTime(point.value)]),
      }}
      empty={total === 0 ? 'Nenhum tempo com data neste período.' : null}
    >
      <LineChart label="Tempo no período" data={points} format={formatHoursAxis} height={220} />
    </ChartFigure>
  );
}

function CompletionsTrend({ data }: { data: CompletionStats }) {
  return (
    <ChartFigure
      title="Conclusões no período"
      description={`Por ${data.bucket === 'month' ? 'mês' : 'ano'}: primeiras vezes e replays.`}
      summary={
        data.total > 0
          ? `${plural(data.first, 'primeira vez', 'primeiras vezes')} e ${plural(data.replays, 'replay', 'replays')}.`
          : null
      }
      table={{
        columns: ['Período', 'Primeiras', 'Replays'],
        rows: data.series.map((point) => [
          bucketLabels(point.start, data.bucket).label,
          formatCount(point.first),
          formatCount(point.replays),
        ]),
      }}
      empty={data.total === 0 ? 'Nenhuma conclusão com data neste período.' : null}
    >
      <ColumnChart
        label="Conclusões no período"
        series={[
          { name: 'Primeira vez', tone: 'primary' },
          { name: 'Replay', tone: 'secondary' },
        ]}
        data={data.series.map((point) => ({
          ...bucketLabels(point.start, data.bucket),
          values: [point.first, point.replays],
        }))}
        format={formatCount}
        height={220}
      />
    </ChartFigure>
  );
}

function PlatformsTop({ data }: { data: CompletionPlatforms }) {
  const top = [...data].sort((a, b) => b.count - a.count).slice(0, 6);
  return (
    <ChartFigure
      title="Onde você zerou"
      description="Conclusões do período por família de plataforma (as 6 maiores)."
      table={{
        columns: ['Plataforma', 'Conclusões'],
        rows: data.map((item) => [item.name ?? 'Sem plataforma', formatCount(item.count)]),
      }}
      empty={top.length === 0 ? 'Nenhuma conclusão neste período.' : null}
    >
      <BarList
        label="Conclusões por plataforma"
        format={formatCount}
        items={top.map((item, index) => ({
          key: item.platform_id ?? `sem-${String(index)}`,
          label: item.name ?? 'Sem plataforma',
          value: item.count,
        }))}
      />
    </ChartFigure>
  );
}

/** Gráficos do painel (Fase 15): tempo, status, conclusões e plataformas lado a lado. */
function PanoramaCharts({ query, overview }: { query: StatsQuery; overview: Overview }) {
  const playtime = usePlaytimeStats(query, bucketFor(query.period));
  const completions = useCompletionStats(query, completionBucket(query));
  const platforms = useCompletionPlatforms(query, 'family');
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <QueryBlock query={playtime} label="o tempo do período" className="h-72">
          {(data) => <TimeTrend data={data} />}
        </QueryBlock>
        <StatusDonut overview={overview} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <QueryBlock query={completions} label="as conclusões do período" className="h-72">
          {(data) => <CompletionsTrend data={data} />}
        </QueryBlock>
        <QueryBlock query={platforms} label="as plataformas" className="h-72">
          {(data) => <PlatformsTop data={data} />}
        </QueryBlock>
      </div>
    </div>
  );
}

export function PanoramaView({ query, compare }: { query: StatsQuery; compare: boolean }) {
  const overview = useOverview(query);
  const before = compare ? previousQuery(query) : null;
  const previous = useOverview(before);
  return (
    <ViewSection title="Panorama">
      <QueryBlock query={overview} label="o panorama">
        {(data) =>
          before && previous.isPending ? (
            <p className="text-sm text-muted">Carregando o período anterior…</p>
          ) : (
            <>
              {before && previous.data && (
                <p className="text-sm text-muted">
                  Comparando com o período anterior ({periodLabel(before.period)}).
                </p>
              )}
              <Panorama overview={data} previous={before ? (previous.data ?? null) : null} />
              <PanoramaCharts query={query} overview={data} />
            </>
          )
        }
      </QueryBlock>
    </ViewSection>
  );
}
