import { useState } from 'react';

import { COMPLETION_KINDS, PLAY_MODES } from '../../../domain/journey/types';
import type { StatsQuery } from '../../../domain/stats/filters';
import type { CompletionGameGroup, CompletionStats } from '../../../domain/stats/types';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { ColumnChart } from '../../../shared/charts/ColumnChart';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../../journey/labels';
import { GamesListDialog, type GamesListTarget } from '../GamesListDialog';
import { bucketLabels, formatCount, formatDelta, formatTime, plural } from '../format';
import { QueryBlock, StatList, ViewSection } from '../parts';
import { ConsoleGrid, YearsStrip } from './YearsAndConsoles';
import {
  previousQuery,
  useCompletionPlatforms,
  useCompletionStats,
  useOverview,
  useRanking,
} from '../use-stats';

/** Mês até dois anos; ano para a vida toda e intervalos longos. */
function completionBucket(query: StatsQuery): CompletionStats['bucket'] {
  if (!query.period) {
    return 'year';
  }
  return Date.parse(query.period.to) - Date.parse(query.period.from) > 731 * 86_400_000
    ? 'year'
    : 'month';
}

/** "+3 conclusões sem data", na linguagem do que ficou fora (regra 2). */
function completionFootnote(outside: CompletionStats['outside']): string | null {
  const parts = [
    outside.unknown > 0 && plural(outside.unknown, 'sem data', 'sem data'),
    outside.partial > 0 &&
      plural(
        outside.partial,
        'com data parcial que cruza o período',
        'com datas parciais que cruzam o período',
      ),
    outside.not_in_series > 0 &&
      `${plural(outside.not_in_series, 'só com o ano', 'só com o ano')} (no total, fora da série mensal)`,
  ].filter(Boolean);
  return parts.length > 0 ? `Fora do gráfico: ${parts.join('; ')}.` : null;
}

function Breakdown({
  title,
  entries,
}: {
  title: string;
  entries: {
    key: string;
    label: string;
    value: number;
    to?: string;
    onSelect?: () => void;
  }[];
}) {
  const items = entries.filter((entry) => entry.value > 0);
  return (
    <ChartFigure
      title={title}
      table={{
        columns: ['', 'Conclusões'],
        rows: items.map((item) => [item.label, formatCount(item.value)]),
      }}
      empty={items.length === 0 ? 'Nenhuma conclusão.' : null}
    >
      <BarList label={title} items={items} format={formatCount} />
    </ChartFigure>
  );
}

function Completions({
  data,
  previousTotal,
  query,
}: {
  data: CompletionStats;
  previousTotal: number | null;
  query: StatsQuery;
}) {
  const [byFamily, setByFamily] = useState(false);
  const [target, setTarget] = useState<GamesListTarget | null>(null);
  /** Cada número abre a lista dos jogos (14.2C). */
  const open =
    (title: string, group: CompletionGameGroup, key: string | null = null) =>
    () => {
      setTarget({ title, group, key });
    };
  const platforms = useCompletionPlatforms(query, byFamily ? 'family' : 'specific');
  const coop = (data.by_mode.COOP_LOCAL ?? 0) + (data.by_mode.COOP_ONLINE ?? 0);
  return (
    <div className="flex flex-col gap-4">
      <StatList
        label="Conclusões no período"
        items={[
          {
            label: 'conclusões',
            value: formatCount(data.total),
            hint:
              previousTotal === null ? null : formatDelta(data.total, previousTotal, formatCount),
            onOpen: open('Conclusões no período', 'total'),
          },
          {
            label: 'jogos diferentes',
            value: formatCount(data.unique_games),
            onOpen: open('Jogos zerados no período', 'total'),
          },
          {
            label: 'primeiras vezes',
            value: formatCount(data.first),
            onOpen: open('Primeiras vezes', 'first'),
          },
          {
            label: 'replays',
            value: formatCount(data.replays),
            onOpen: open('Replays', 'replays'),
          },
          {
            label: 'tempo médio para zerar',
            value: data.avg_duration_seconds === null ? '—' : formatTime(data.avg_duration_seconds),
            hint:
              data.total > 0
                ? `em ${plural(data.with_duration, 'conclusão', 'conclusões')} com duração informada`
                : null,
          },
          {
            label: 'nota média por jogo',
            hint: 'nota do jogo ou, sem ela, a média das conclusões',
            value:
              data.avg_rating === null
                ? '—'
                : new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(
                    data.avg_rating,
                  ),
          },
        ]}
      />
      <ChartFigure
        title="Conclusões ao longo do tempo"
        description={`Por ${data.bucket === 'month' ? 'mês' : 'ano'}, pela data em que você zerou. Primeiras vezes e replays empilhados.`}
        summary={
          data.total > 0
            ? `${plural(data.total, 'conclusão', 'conclusões')}: ${plural(data.first, 'primeira vez', 'primeiras vezes')} e ${plural(data.replays, 'replay', 'replays')}; ${formatCount(coop)} em co-op.`
            : null
        }
        footnote={completionFootnote(data.outside)}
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
          label="Conclusões ao longo do tempo"
          series={[
            { name: 'Primeira vez', tone: 'primary' },
            { name: 'Replay', tone: 'secondary' },
          ]}
          data={data.series.map((point) => ({
            ...bucketLabels(point.start, data.bucket),
            values: [point.first, point.replays],
          }))}
          format={formatCount}
        />
      </ChartFigure>
      <ChartFigure
        title="Tempo para zerar dos jogos concluídos no mês"
        description="Soma do tempo para zerar das conclusões de cada mês. Não é tempo jogado naquele mês nem entra no tempo registrado."
        footnote="Só conclusões com tempo para zerar informado."
        table={{
          columns: ['Período', 'Tempo para zerar', 'Conclusões com tempo'],
          rows: data.series.map((point) => [
            bucketLabels(point.start, data.bucket).label,
            formatTime(point.duration_seconds),
            formatCount(point.with_duration),
          ]),
        }}
        empty={
          data.series.every((point) => point.duration_seconds === 0)
            ? 'Nenhuma conclusão com tempo para zerar informado.'
            : null
        }
      >
        <ColumnChart
          label="Tempo para zerar dos jogos concluídos no mês"
          series={[{ name: 'Tempo para zerar', tone: 'secondary' }]}
          data={data.series.map((point) => ({
            ...bucketLabels(point.start, data.bucket),
            values: [point.duration_seconds],
          }))}
          format={formatTime}
        />
      </ChartFigure>
      <div className="grid gap-4 lg:grid-cols-3">
        <Breakdown
          title="Solo × co-op"
          entries={PLAY_MODES.map((mode) => ({
            key: mode,
            label: PLAY_MODE_LABELS[mode],
            value: data.by_mode[mode] ?? 0,
            onSelect: open(PLAY_MODE_LABELS[mode], 'mode', mode),
          }))}
        />
        <Breakdown
          title="Tipo de conclusão"
          entries={COMPLETION_KINDS.map((kind) => ({
            key: kind,
            label: COMPLETION_KIND_LABELS[kind],
            value: data.by_kind[kind] ?? 0,
            onSelect: open(COMPLETION_KIND_LABELS[kind], 'kind', kind),
          }))}
        />
        <div className="flex flex-col gap-2">
          <Breakdown
            title="Plataforma"
            entries={(platforms.data ?? data.by_platform).map((item) => ({
              key: item.platform_id ?? 'none',
              label: item.name ?? 'Sem plataforma',
              value: item.count,
              onSelect: open(
                item.name ?? 'Sem plataforma',
                byFamily ? 'platform_family' : 'platform',
                item.platform_id ?? '',
              ),
            }))}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={byFamily}
              onChange={(event) => {
                setByFamily(event.target.checked);
              }}
            />
            Agrupar por família
          </label>
        </div>
      </div>
      <Breakdown
        title="Por dificuldade"
        entries={[
          ...data.by_difficulty.map((item) => ({
            key: item.key,
            label: item.label,
            value: item.count,
            onSelect: open(`Dificuldade: ${item.label}`, 'difficulty', item.key),
          })),
          ...(data.by_difficulty.length > 0
            ? [
                {
                  key: 'none',
                  label: 'Sem dificuldade',
                  value: data.without_difficulty,
                  onSelect: open('Sem dificuldade', 'difficulty', ''),
                },
              ]
            : []),
        ]}
      />
      <Breakdown
        title="Com quem você mais zerou"
        entries={data.companions.map((item) => ({
          key: item.companion_id ?? item.name,
          label: item.name,
          value: item.count,
          // Cada companheiro abre a página dele, com os jogos zerados juntos.
          ...(item.companion_id ? { to: `/companheiros/${item.companion_id}` } : {}),
        }))}
      />
      <GamesListDialog
        target={target}
        query={query}
        onClose={() => {
          setTarget(null);
        }}
      />
    </div>
  );
}

export function CompletionsView({ query, compare }: { query: StatsQuery; compare: boolean }) {
  const completions = useCompletionStats(query, completionBucket(query));
  const before = compare ? previousQuery(query) : null;
  const previous = useOverview(before);
  const replayed = useRanking(query, 'most_replayed', 10);
  return (
    <ViewSection title="Conclusões">
      <YearsStrip query={query} />
      <QueryBlock query={completions} label="as conclusões">
        {(data) => (
          <Completions
            data={data}
            query={query}
            previousTotal={before && previous.data ? previous.data.completions.total : null}
          />
        )}
      </QueryBlock>
      <ConsoleGrid query={query} />
      <QueryBlock query={replayed} label="os mais rejogados">
        {(data) => {
          const items = data.items
            .filter((item) => (item.count ?? item.value ?? 0) > 1)
            .map((item, index) => ({
              key: item.user_game_id ?? String(index),
              ...(item.user_game_id && { to: `/biblioteca/jogo/${item.user_game_id}` }),
              label: item.title ?? 'Sem nome',
              value: item.count ?? item.value ?? 0,
            }));
          return (
            <ChartFigure
              title="Mais rejogados"
              description="Jogos que você zerou mais de uma vez."
              table={{
                columns: ['Jogo', 'Conclusões'],
                rows: items.map((item) => [item.label, formatCount(item.value)]),
              }}
              empty={items.length === 0 ? 'Nenhum jogo zerado mais de uma vez.' : null}
            >
              <BarList label="Mais rejogados" items={items} format={formatCount} />
            </ChartFigure>
          );
        }}
      </QueryBlock>
    </ViewSection>
  );
}
