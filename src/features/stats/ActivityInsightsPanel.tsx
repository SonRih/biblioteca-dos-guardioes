import { activityInsights } from '../../domain/stats/activity-insights';
import type { Heatmap } from '../../domain/stats/types';
import { formatCount, formatTime, plural } from './format';

const MONTHS = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** Painel ao lado do mapa de atividade: as leituras do ano em números grandes. */
export function ActivityInsightsPanel({ data, today }: { data: Heatmap; today: string }) {
  const insights = activityInsights(data, today);
  const items = [
    { label: 'dias ativos', value: formatCount(insights.activeDays) },
    {
      label: 'sequência atual',
      value: plural(insights.currentStreak, 'dia', 'dias'),
      hint: `recorde de ${plural(insights.longestStreak, 'dia', 'dias')}`,
    },
    {
      label: 'mês mais ativo',
      value: insights.busiestMonth
        ? MONTHS.format(new Date(Date.UTC(data.year, insights.busiestMonth.month, 1)))
        : '—',
      hint: insights.busiestMonth ? plural(insights.busiestMonth.days, 'dia', 'dias') : undefined,
    },
    {
      label: 'dia favorito',
      value: insights.busiestWeekday ? (WEEKDAYS[insights.busiestWeekday.weekday] ?? '—') : '—',
      hint: insights.busiestWeekday
        ? plural(insights.busiestWeekday.days, 'dia ativo', 'dias ativos')
        : undefined,
    },
    { label: 'jogos zerados no mapa', value: formatCount(insights.completedGames) },
    {
      label: 'em sessões',
      value: insights.sessionMinutes > 0 ? formatTime(insights.sessionMinutes * 60) : '—',
    },
  ];
  return (
    <dl
      aria-label={`Leituras da atividade em ${String(data.year)}`}
      className="grid grid-cols-2 gap-x-6 gap-y-2.5 border-border sm:grid-cols-3 xl:w-72 xl:shrink-0 xl:grid-cols-2 xl:border-l xl:pl-6"
    >
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse justify-end gap-0.5">
          <dt className="text-xs text-muted">
            {item.label}
            {item.hint && <span className="block">{item.hint}</span>}
          </dt>
          <dd className="font-display text-xl tabular-nums first-letter:uppercase">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
