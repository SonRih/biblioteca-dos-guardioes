import { Link } from 'react-router';

import type { HoldReason } from '../../../domain/library/types';
import type { StatsQuery } from '../../../domain/stats/filters';
import type { BacklogStats } from '../../../domain/stats/types';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { ColumnChart } from '../../../shared/charts/ColumnChart';
import { LineChart } from '../../../shared/charts/LineChart';
import { HOLD_REASON_LABELS } from '../../library/labels';
import { bucketLabels, daysBetween, formatCount, plural } from '../format';
import { QueryBlock, StatList, ViewSection } from '../parts';
import { useBacklogStats } from '../use-stats';

const reasonLabel = (reason: string | null) =>
  reason ? HOLD_REASON_LABELS[reason as HoldReason] : 'Sem motivo informado';

const days = (value: number | null) =>
  value === null ? '—' : plural(Math.round(value), 'dia', 'dias');

function Backlog({ data, today }: { data: BacklogStats; today: string }) {
  return (
    <div className="flex flex-col gap-4">
      <StatList
        label="Backlog hoje"
        items={[
          { label: 'no backlog hoje', value: formatCount(data.backlog_now) },
          {
            label: 'idade média do backlog',
            value: days(data.backlog_avg_age_days),
            hint: 'desde que cada jogo entrou no backlog',
          },
          {
            label: 'pausados',
            value: formatCount(data.paused.reduce((sum, item) => sum + item.count, 0)),
          },
          {
            label: 'abandonados no período',
            value: formatCount(data.dropped.reduce((sum, item) => sum + item.count, 0)),
            hint: 'só os que você marcou como abandonados',
          },
        ]}
      />
      <ChartFigure
        title="Tamanho do backlog"
        description="Jogos no backlog no fim de cada mês, pelo histórico de status que você declarou."
        summary={
          data.series.length > 1
            ? `De ${formatCount(data.series[0]?.backlog ?? 0)} para ${formatCount(data.series[data.series.length - 1]?.backlog ?? 0)} jogos no período.`
            : null
        }
        table={{
          columns: ['Mês', 'Backlog'],
          rows: data.series.map((point) => [
            bucketLabels(point.at, 'month').label,
            formatCount(point.backlog),
          ]),
        }}
        empty={data.series.length === 0 ? 'Sem histórico de status neste período.' : null}
      >
        <LineChart
          label="Tamanho do backlog"
          data={data.series.map((point) => ({
            ...bucketLabels(point.at, 'month'),
            value: point.backlog,
          }))}
          format={formatCount}
        />
      </ChartFigure>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFigure
          title="Do backlog à conclusão"
          description="Jogos que já passaram por cada etapa, como você declarou."
          table={{
            columns: ['Etapa', 'Jogos'],
            rows: [
              ['Backlog', formatCount(data.funnel.backlog)],
              ['Jogando', formatCount(data.funnel.playing)],
              ['Concluído', formatCount(data.funnel.completed)],
            ],
          }}
        >
          <BarList
            label="Do backlog à conclusão"
            format={formatCount}
            items={[
              { key: 'b', label: 'Estiveram no backlog', value: data.funnel.backlog },
              { key: 'p', label: 'Começaram a jogar', value: data.funnel.playing },
              { key: 'c', label: 'Concluíram', value: data.funnel.completed },
            ]}
          />
        </ChartFigure>
        <ChartFigure
          title="Pausados por motivo"
          description="Com o tempo médio desde a pausa."
          table={{
            columns: ['Motivo', 'Jogos', 'Média'],
            rows: data.paused.map((item) => [
              reasonLabel(item.reason),
              formatCount(item.count),
              days(item.avg_days),
            ]),
          }}
          empty={data.paused.length === 0 ? 'Nenhum jogo pausado.' : null}
        >
          <BarList
            label="Pausados por motivo"
            format={formatCount}
            items={data.paused.map((item) => ({
              key: item.reason ?? 'none',
              label: reasonLabel(item.reason),
              value: item.count,
              hint: `média de ${days(item.avg_days)}`,
            }))}
          />
        </ChartFigure>
      </div>
      {data.paused_games.length > 0 && (
        <section aria-label="Em pausa" className="rounded-xl border border-border bg-surface p-4">
          <h3 className="font-display text-lg">Em pausa</h3>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {data.paused_games.map((game) => (
              <li key={game.user_game_id} className="flex flex-wrap justify-between gap-2">
                <Link to={`/biblioteca/jogo/${game.user_game_id}`} className="hover:text-accent">
                  {game.title}
                </Link>
                <span className="text-muted">
                  {reasonLabel(game.reason)} · há {days(daysBetween(game.since, today))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ChartFigure
        title="Abandonados"
        description="Quando você marcou um jogo como abandonado, por mês."
        table={{
          columns: ['Mês', 'Jogos'],
          rows: data.dropped.map((item) => [
            bucketLabels(item.month, 'month').label,
            formatCount(item.count),
          ]),
        }}
        empty={data.dropped.length === 0 ? 'Nenhum abandono declarado neste período.' : null}
      >
        <ColumnChart
          label="Abandonados por mês"
          series={[{ name: 'Abandonados', tone: 'secondary' }]}
          data={data.dropped.map((item) => ({
            ...bucketLabels(item.month, 'month'),
            values: [item.count],
          }))}
          format={formatCount}
          height={140}
        />
      </ChartFigure>
    </div>
  );
}

export function BacklogView({ query, today }: { query: StatsQuery; today: string }) {
  const backlog = useBacklogStats(query);
  return (
    <ViewSection title="Backlog e pausas">
      <p className="text-sm text-muted">
        Nada aqui é inferido: pausa e abandono só contam quando você os declarou.
      </p>
      <QueryBlock query={backlog} label="o backlog">
        {(data) => <Backlog data={data} today={today} />}
      </QueryBlock>
    </ViewSection>
  );
}
