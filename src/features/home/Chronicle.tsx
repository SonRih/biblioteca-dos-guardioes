import { Link } from 'react-router';

import { partialEnd } from '../../domain/stats/period';
import type { StatsQuery } from '../../domain/stats/filters';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useUserClock } from '../journey/use-journey';
import { chronicleSentences } from '../stats/sentences';
import { useHeatmap, useOverview } from '../stats/use-stats';
import { ActivityMap } from '../stats/views/ActivityView';

const query = (from: string, to: string): StatsQuery => ({
  period: { from, to },
  platformId: null,
  genreId: null,
  status: null,
  trackingMode: null,
  includeImports: true,
});

const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

/**
 * Crônica do Início (Fase 6C, doc 18 §2): frases sobre o mês e o ano e, como
 * único gráfico, o mapa de atividade compacto. A análise fica em Estatísticas.
 */
export function Chronicle() {
  const { today } = useUserClock();
  const year = Number(today.slice(0, 4));
  const monthStart = `${today.slice(0, 7)}-01`;
  const month = useOverview(query(monthStart, partialEnd(monthStart, 'MONTH')));
  const yearly = useOverview(query(`${String(year)}-01-01`, `${String(year)}-12-31`));
  const heatmap = useHeatmap(year, false);

  if (month.isPending || yearly.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando sua crônica">
        <Skeleton className="h-20" />
      </div>
    );
  }
  if (month.isError || yearly.isError) {
    return null;
  }
  const sentences = chronicleSentences(month.data, yearly.data, {
    month: monthName.format(new Date(`${monthStart}T00:00:00Z`)),
    year,
  });

  return (
    <section aria-label="Sua crônica" className="flex flex-col gap-4">
      {sentences.length > 0 ? (
        <div className="flex flex-col gap-1 text-lg">
          {sentences.map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
        </div>
      ) : (
        <p className="text-muted">
          Sua crônica começa quando você registrar uma sessão ou uma conclusão.
        </p>
      )}
      {heatmap.data && heatmap.data.active_days > 0 && (
        <ActivityMap data={heatmap.data} layer="events" compact />
      )}
      <p className="text-sm">
        <Link to="/estatisticas" className="text-accent hover:underline">
          Ver estatísticas
        </Link>
        {' · '}
        <Link to={`/estatisticas/ano/${String(year)}`} className="text-accent hover:underline">
          Resumo de {year}
        </Link>
      </p>
    </section>
  );
}
