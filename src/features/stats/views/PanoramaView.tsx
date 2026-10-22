import { USER_GAME_STATUSES } from '../../../domain/library/types';
import type { StatsQuery } from '../../../domain/stats/filters';
import type { Overview } from '../../../domain/stats/types';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { STATUS_LABELS } from '../../library/labels';
import { formatCount, formatDelta, formatTime, periodLabel, plural } from '../format';
import { QueryBlock, StatList, ViewSection, type StatItem } from '../parts';
import { previousQuery, useOverview } from '../use-stats';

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

  const statuses = USER_GAME_STATUSES.filter((status) => overview.library.by_status[status]);
  const outside = completionsOutside(overview.completions.outside);
  const approx = overview.playtime.approx_seconds;

  return (
    <div className="flex flex-col gap-6">
      <StatList label="Números do período" items={items} />
      <div className="flex flex-col gap-1 text-xs text-muted">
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
        {outside && <p>{outside}</p>}
      </div>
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
        <BarList
          label="Jogos por status"
          format={formatCount}
          items={statuses.map((status) => ({
            key: status,
            label: STATUS_LABELS[status],
            value: overview.library.by_status[status] ?? 0,
          }))}
        />
      </ChartFigure>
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
            </>
          )
        }
      </QueryBlock>
    </ViewSection>
  );
}
