import { bucketsFor, type StatsQuery } from '../../../domain/stats/filters';
import type { PlaytimeStats, Ranking } from '../../../domain/stats/types';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { ColumnChart } from '../../../shared/charts/ColumnChart';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import {
  bucketLabels,
  formatDelta,
  formatHoursAxis,
  formatTime,
  plural,
  WEEKDAY_LABELS,
} from '../format';
import { QueryBlock, ViewSection } from '../parts';
import { previousQuery, useOverview, usePlaytimeStats, useRanking } from '../use-stats';

type Bucket = PlaytimeStats['bucket'];

const BUCKET_LABELS: Record<Bucket, string> = {
  day: 'Dia',
  week: 'Semana',
  month: 'Mês',
  year: 'Ano',
};

function TimeSeries({ data }: { data: PlaytimeStats }) {
  const hasApprox = data.approx_seconds > 0;
  const total = data.total_seconds + data.approx_seconds;
  return (
    <ChartFigure
      title="Tempo jogado"
      description={`Horas por ${BUCKET_LABELS[data.bucket].toLowerCase()}, pela data em que você jogou.`}
      summary={
        total > 0
          ? `${formatTime(total)} em ${plural(data.session_count, 'sessão', 'sessões')}; média de ${formatTime(data.avg_session_seconds)} por sessão, a maior com ${formatTime(data.longest_session_seconds)}.`
          : null
      }
      footnote={
        hasApprox
          ? `A parte hachurada (${formatTime(data.approx_seconds)}) é aproximada: diferença entre registros de tempo total, na data do mais novo.`
          : null
      }
      table={{
        columns: hasApprox ? ['Período', 'Sessões', 'Aproximado'] : ['Período', 'Tempo'],
        rows: data.series.map((point) => [
          bucketLabels(point.start, data.bucket).label,
          formatTime(point.seconds),
          ...(hasApprox ? [formatTime(point.approx_seconds)] : []),
        ]),
      }}
      empty={total === 0 ? 'Nenhum tempo com data neste período.' : null}
    >
      <ColumnChart
        label="Tempo jogado"
        series={[
          { name: 'Sessões', tone: 'primary' },
          ...(hasApprox ? [{ name: 'Aproximado', tone: 'approx' as const }] : []),
        ]}
        data={data.series.map((point) => ({
          ...bucketLabels(point.start, data.bucket),
          values: hasApprox ? [point.seconds, point.approx_seconds] : [point.seconds],
        }))}
        format={formatTime}
        formatAxis={formatHoursAxis}
      />
    </ChartFigure>
  );
}

function Rhythm({ data }: { data: PlaytimeStats }) {
  const weekdays = WEEKDAY_LABELS.map((label, index) => ({
    label,
    seconds: data.by_weekday.find((day) => day.weekday === index + 1)?.seconds ?? 0,
  }));
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    seconds: data.by_hour.find((item) => item.hour === hour)?.seconds ?? 0,
  }));
  const busiestDay = [...weekdays].sort((a, b) => b.seconds - a.seconds)[0];
  const busiestHour = [...hours].sort((a, b) => b.seconds - a.seconds)[0];
  const hasHours = hours.some((item) => item.seconds > 0);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFigure
        title="Dia da semana"
        description="Tempo das sessões por dia da semana."
        summary={busiestDay?.seconds ? `Você joga mais às ${busiestDay.label}s.` : null}
        table={{
          columns: ['Dia', 'Tempo'],
          rows: weekdays.map((day) => [day.label, formatTime(day.seconds)]),
        }}
        empty={busiestDay?.seconds ? null : 'Sem sessões neste período.'}
      >
        <ColumnChart
          label="Tempo por dia da semana"
          series={[{ name: 'Sessões', tone: 'primary' }]}
          data={weekdays.map((day) => ({
            label: day.label,
            tick: day.label.slice(0, 3),
            values: [day.seconds],
          }))}
          format={formatTime}
          formatAxis={formatHoursAxis}
          height={160}
        />
      </ChartFigure>
      <ChartFigure
        title="Horário"
        description="Pela hora de início, só nas sessões em que você informou quando começou."
        summary={
          busiestHour?.seconds
            ? `Seu horário mais comum começa às ${String(busiestHour.hour)} h.`
            : null
        }
        footnote={
          data.sessions_without_start > 0
            ? `${plural(data.sessions_without_start, 'sessão sem horário de início ficou', 'sessões sem horário de início ficaram')} de fora.`
            : null
        }
        table={{
          columns: ['Hora', 'Tempo'],
          rows: hours
            .filter((item) => item.seconds > 0)
            .map((item) => [`${String(item.hour)} h`, formatTime(item.seconds)]),
        }}
        empty={hasHours ? null : 'Nenhuma sessão com horário de início neste período.'}
      >
        <ColumnChart
          label="Tempo por hora de início"
          series={[{ name: 'Sessões', tone: 'primary' }]}
          data={hours.map((item) => ({
            label: `${String(item.hour)} h`,
            tick: String(item.hour),
            values: [item.seconds],
          }))}
          format={formatTime}
          formatAxis={formatHoursAxis}
          height={160}
        />
      </ChartFigure>
    </div>
  );
}

function RankingFigure({
  title,
  ranking,
  empty,
  description,
  noneLabel = 'Sem nome',
  covers = false,
}: {
  title: string;
  ranking: Ranking;
  empty: string;
  description?: string;
  noneLabel?: string;
  covers?: boolean;
}) {
  const items = ranking.items.map((item, index) => ({
    key: item.user_game_id ?? item.key ?? String(index),
    label: item.title ?? item.label ?? item.name ?? noneLabel,
    value: item.value ?? item.count ?? 0,
    leading: covers ? (
      <CoverImage title={item.title ?? ''} url={item.cover_url ?? null} className="w-6 shrink-0" />
    ) : undefined,
  }));
  return (
    <ChartFigure
      title={title}
      description={description}
      table={{
        columns: ['', 'Tempo'],
        rows: items.map((item) => [item.label, formatTime(item.value)]),
      }}
      empty={items.length === 0 ? empty : null}
    >
      <BarList label={title} items={items} format={formatTime} />
    </ChartFigure>
  );
}

export function TimeView({
  query,
  compare,
  bucket,
  onBucket,
}: {
  query: StatsQuery;
  compare: boolean;
  bucket: Bucket;
  onBucket: (bucket: Bucket) => void;
}) {
  const playtime = usePlaytimeStats(query, bucket);
  const before = compare ? previousQuery(query) : null;
  const previous = useOverview(before);
  const topGames = useRanking(query, 'top_games_by_time', 10);
  const topPlatforms = useRanking(query, 'top_platforms_by_time', 10);
  const topGenres = useRanking(query, 'top_genres_by_time', 10);
  const options = bucketsFor(query.period);
  // Mesma regra do stats_rankings (ADR-043 §6): vida toda sem plataforma = total da ADR-016.
  const lifetimeTotals = !query.period && !query.platformId;
  return (
    <ViewSection title="Tempo">
      <p className="text-sm text-muted">
        Só sessões e diferenças entre registros de tempo total, cada uma na data em que aconteceu.
        Tempo sem data nunca é distribuído entre dias ou meses.
      </p>
      {options.length > 1 && (
        <SegmentedControl
          label="Agrupar por"
          options={options.map((value) => ({ value, label: BUCKET_LABELS[value] }))}
          value={bucket}
          onChange={onBucket}
        />
      )}
      <QueryBlock query={playtime} label="o tempo jogado">
        {(data) => (
          <>
            {before && previous.data && (
              <p className="text-sm">
                {formatDelta(
                  data.total_seconds + data.approx_seconds,
                  previous.data.playtime.sessions_seconds + previous.data.playtime.approx_seconds,
                  formatTime,
                )}
                .
              </p>
            )}
            <TimeSeries data={data} />
            <Rhythm data={data} />
          </>
        )}
      </QueryBlock>
      <div className="grid gap-4 lg:grid-cols-3">
        <QueryBlock query={topGames} label="os jogos mais jogados">
          {(data) => (
            <RankingFigure
              title="Jogos mais jogados"
              ranking={data}
              empty="Nenhum tempo."
              description={
                lifetimeTotals
                  ? 'Na vida toda, o total de cada jogo, incluindo o tempo sem data.'
                  : 'Sessões e diferenças de registros de tempo, no período.'
              }
              covers
            />
          )}
        </QueryBlock>
        <QueryBlock query={topPlatforms} label="as plataformas">
          {(data) => (
            <RankingFigure
              title="Plataformas"
              ranking={data}
              empty="Nenhum tempo."
              noneLabel="Sem plataforma"
            />
          )}
        </QueryBlock>
        <QueryBlock query={topGenres} label="os gêneros">
          {(data) => (
            <RankingFigure
              title="Gêneros"
              ranking={data}
              empty="Nenhum tempo."
              noneLabel="Sem gênero"
            />
          )}
        </QueryBlock>
      </div>
    </ViewSection>
  );
}
