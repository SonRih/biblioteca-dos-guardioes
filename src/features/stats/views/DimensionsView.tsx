import { useState } from 'react';

import type { StatsQuery } from '../../../domain/stats/filters';
import type { Distribution, Measure } from '../../../domain/stats/types';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { formatCount, formatTime } from '../format';
import { QueryBlock, ViewSection } from '../parts';
import { useDistribution } from '../use-stats';

type Dim = 'genre' | 'platform' | 'release_decade';

const DIM_OPTIONS: { value: Dim; label: string }[] = [
  { value: 'genre', label: 'Gêneros' },
  { value: 'platform', label: 'Plataformas' },
  { value: 'release_decade', label: 'Lançamentos' },
];

const NONE_LABEL: Record<Dim, string> = {
  genre: 'Sem gênero',
  platform: 'Sem plataforma',
  release_decade: 'Sem data de lançamento',
};

const MEASURES: { measure: Measure; title: string; description: string }[] = [
  { measure: 'games', title: 'Na biblioteca', description: 'Jogos que você tem.' },
  { measure: 'played', title: 'Jogados', description: 'Jogos com tempo no período.' },
  { measure: 'completions', title: 'Concluídos', description: 'Conclusões no período.' },
  { measure: 'playtime', title: 'Tempo', description: 'Tempo jogado no período.' },
];

function DistributionFigure({
  data,
  title,
  description,
  dimension,
}: {
  data: Distribution;
  title: string;
  description: string;
  dimension: Dim | 'platform_family';
}) {
  const format = data.measure === 'playtime' ? formatTime : formatCount;
  const items = data.items
    .filter((item) => item.value > 0)
    .map((item) => ({
      key: item.key ?? 'none',
      label: item.label ?? NONE_LABEL[dimension === 'platform_family' ? 'platform' : dimension],
      value: item.value,
      games: item.games,
      hint:
        data.measure === 'playtime' || data.measure === 'completions'
          ? `${formatCount(item.games)} ${item.games === 1 ? 'jogo' : 'jogos'}`
          : undefined,
    }));
  return (
    <ChartFigure
      title={title}
      description={description}
      footnote={
        data.multi_membership
          ? 'Um jogo com mais de um valor conta em cada um; a soma passa do total.'
          : null
      }
      table={{
        columns: ['', data.measure === 'playtime' ? 'Tempo' : 'Quantidade', 'Jogos'],
        rows: items.map((item) => [item.label, format(item.value), formatCount(item.games)]),
      }}
      empty={items.length === 0 ? 'Nada neste período.' : null}
    >
      <BarList label={title} items={items.slice(0, 12)} format={format} />
    </ChartFigure>
  );
}

function MeasureFigure({
  query,
  dimension,
  measure,
  primaryOnly,
}: {
  query: StatsQuery;
  dimension: Dim | 'platform_family';
  measure: (typeof MEASURES)[number];
  primaryOnly: boolean;
}) {
  const distribution = useDistribution(query, dimension, measure.measure, primaryOnly);
  return (
    <QueryBlock query={distribution} label={measure.title.toLowerCase()}>
      {(data) => (
        <DistributionFigure
          data={data}
          title={measure.title}
          description={measure.description}
          dimension={dimension}
        />
      )}
    </QueryBlock>
  );
}

export function DimensionsView({ query }: { query: StatsQuery }) {
  const [dimension, setDimension] = useState<Dim>('genre');
  const [primaryOnly, setPrimaryOnly] = useState(false);
  const [byFamily, setByFamily] = useState(false);
  return (
    <ViewSection title="Gêneros e plataformas">
      <div className="flex flex-wrap items-end gap-4">
        <SegmentedControl
          label="Ver por"
          options={DIM_OPTIONS}
          value={dimension}
          onChange={setDimension}
        />
        {dimension === 'genre' && (
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={primaryOnly}
              onChange={(event) => {
                setPrimaryOnly(event.target.checked);
              }}
            />
            Só o gênero principal de cada jogo
          </label>
        )}
        {dimension === 'platform' && (
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={byFamily}
              onChange={(event) => {
                setByFamily(event.target.checked);
              }}
            />
            Agrupar por família (PlayStation, Xbox, Nintendo, PC)
          </label>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {MEASURES.map((measure) => (
          <MeasureFigure
            key={measure.measure}
            query={query}
            dimension={dimension === 'platform' && byFamily ? 'platform_family' : dimension}
            measure={measure}
            primaryOnly={dimension === 'genre' && primaryOnly}
          />
        ))}
      </div>
    </ViewSection>
  );
}
