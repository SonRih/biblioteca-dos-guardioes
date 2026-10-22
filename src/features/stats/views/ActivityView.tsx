import { useState } from 'react';

import type { Heatmap } from '../../../domain/stats/types';
import { CalendarHeatmap } from '../../../shared/charts/CalendarHeatmap';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { formatLocalDate } from '../../../shared/format';
import { Select } from '../../../shared/ui/Select';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { formatCount, formatTime, plural } from '../format';
import { QueryBlock, StatList, ViewSection } from '../parts';
import { useHeatmap } from '../use-stats';

/** Tipos do stream (doc 18 §5) na linguagem da jornada. */
const EVENT_LABELS: Record<string, [string, string]> = {
  SESSION: ['sessão', 'sessões'],
  COMPLETION: ['conclusão', 'conclusões'],
  MOMENT: ['momento', 'momentos'],
  CAPTURE: ['captura', 'capturas'],
  STATUS_CHANGE: ['começou a jogar', 'começou a jogar'],
  GAME_ACHIEVEMENT: ['conquista', 'conquistas'],
};

function describeDay(day: Heatmap['days'][number] | undefined, date: string) {
  const when = formatLocalDate(date, 'long');
  if (!day) {
    return `${when}: sem atividade`;
  }
  const parts = Object.entries(day.by_type).map(([type, count]) => {
    const [one, many] = EVENT_LABELS[type] ?? [type, type];
    return type === 'STATUS_CHANGE' ? one : plural(count, one, many);
  });
  const minutes = day.minutes ? ` · ${formatTime(day.minutes * 60)} jogados` : '';
  return `${when}: ${parts.join(', ')}${minutes}`;
}

/** Mapa de atividade do ano; `compact` é a versão do Início. */
export function ActivityMap({
  data,
  layer,
  compact = false,
}: {
  data: Heatmap;
  layer: 'events' | 'minutes';
  compact?: boolean;
}) {
  const byDate = new Map(data.days.map((day) => [day.date, day]));
  const months = Array.from({ length: 12 }, (_, month) => {
    const prefix = `${String(data.year)}-${String(month + 1).padStart(2, '0')}`;
    const days = data.days.filter((day) => day.date.startsWith(prefix));
    return {
      label: new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(
        new Date(`${prefix}-01T00:00:00Z`),
      ),
      active: days.length,
      minutes: days.reduce((sum, day) => sum + (day.minutes ?? 0), 0),
    };
  });
  const excluded = [
    data.excluded.imports > 0 &&
      `${plural(data.excluded.imports, 'evento importado', 'eventos importados')} (filtro)`,
    data.excluded.partial > 0 &&
      plural(data.excluded.partial, 'evento sem dia exato', 'eventos sem dia exato'),
  ].filter(Boolean);
  return (
    <ChartFigure
      title={`Atividade em ${String(data.year)}`}
      description={
        layer === 'minutes'
          ? 'Cor = minutos jogados no dia (só sessões).'
          : 'Cor = quantos registros da jornada no dia: sessões, conclusões, momentos, capturas, conquistas e quando começou a jogar.'
      }
      summary={
        data.active_days > 0
          ? `${plural(data.active_days, 'dia ativo', 'dias ativos')}; maior sequência de ${plural(data.longest_streak, 'dia', 'dias')}${data.total_minutes > 0 ? `; ${formatTime(data.total_minutes * 60)} em sessões` : ''}.`
          : null
      }
      footnote={excluded.length > 0 ? `Fora do mapa: ${excluded.join(' e ')}.` : null}
      table={{
        columns: ['Mês', 'Dias ativos', 'Tempo'],
        rows: months.map((month) => [
          month.label,
          formatCount(month.active),
          formatTime(month.minutes * 60),
        ]),
      }}
      empty={data.active_days === 0 ? `Nenhum dia ativo em ${String(data.year)}.` : null}
    >
      <CalendarHeatmap
        label={`Atividade em ${String(data.year)}`}
        year={data.year}
        compact={compact}
        days={data.days.map((day) => ({
          date: day.date,
          value: layer === 'minutes' ? (day.minutes ?? 0) : day.events,
        }))}
        describe={(date) => describeDay(byDate.get(date), date)}
      />
    </ChartFigure>
  );
}

export function ActivityView({ year: initialYear, today }: { year: number; today: string }) {
  const current = Number(today.slice(0, 4));
  const [year, setYear] = useState(Math.min(initialYear, current));
  const [layer, setLayer] = useState<'events' | 'minutes'>('events');
  const [imports, setImports] = useState(false);
  const heatmap = useHeatmap(year, imports);
  return (
    <ViewSection title="Mapa de atividade">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Ano</span>
          <Select
            value={String(year)}
            onChange={(event) => {
              setYear(Number(event.target.value));
            }}
          >
            {Array.from({ length: 10 }, (_, index) => current - index).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </label>
        <SegmentedControl
          label="Intensidade"
          options={[
            { value: 'events', label: 'Registros' },
            { value: 'minutes', label: 'Minutos' },
          ]}
          value={layer}
          onChange={setLayer}
        />
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={imports}
            onChange={(event) => {
              setImports(event.target.checked);
            }}
          />
          Incluir importados
        </label>
      </div>
      <QueryBlock query={heatmap} label="o mapa de atividade">
        {(data) => (
          <>
            <StatList
              label="Atividade no ano"
              items={[
                { label: 'dias ativos', value: formatCount(data.active_days) },
                {
                  label: 'maior sequência',
                  value: plural(data.longest_streak, 'dia', 'dias'),
                  hint: 'só informação, sem prêmio nem punição',
                },
                { label: 'em sessões', value: formatTime(data.total_minutes * 60) },
              ]}
            />
            <ActivityMap data={data} layer={layer} />
          </>
        )}
      </QueryBlock>
    </ViewSection>
  );
}
