import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import type { ProfileViewer } from '../../domain/profile/types';
import { useDependencies } from '../core/dependencies-context';
import { formatCount, formatTime, plural } from '../stats/format';
import { StatList } from '../stats/parts';
import { played } from '../stats/sentences';
import { ActivityMap } from '../stats/views/ActivityView';
import { ActivityInsightsPanel } from '../stats/ActivityInsightsPanel';

/**
 * Estatísticas no perfil público (Fase 6C, ADR-046): o ano corrente, só se a
 * seção for visível para quem olha e só sobre o que é visível. O banco decide;
 * sem permissão, nada é mostrado nem explicado (a configuração é do dono).
 */
export function PublicStatsSection({
  userId,
  viewer,
  children,
}: {
  userId: string;
  viewer: ProfileViewer;
  /** O resto da página, sabendo se as estatísticas apareceram. */
  children: (hasStats: boolean) => ReactNode;
}) {
  const { publicProfile } = useDependencies();
  const year = new Date().getFullYear();
  const stats = useQuery({
    queryKey: ['public-stats', viewer, userId, year],
    queryFn: () => publicProfile.getStats(userId, year, viewer),
    staleTime: 5 * 60 * 1000,
  });
  if (!stats.data) {
    return <>{children(false)}</>;
  }
  const { overview, heatmap, totals } = stats.data;
  return (
    <>
      <section aria-labelledby="titulo-estatisticas-publicas" className="flex flex-col gap-4">
        <h2 id="titulo-estatisticas-publicas" className="font-display text-2xl">
          Estatísticas de {year}
        </h2>
        <StatList
          label={`Números de ${String(year)}`}
          items={[
            {
              label: 'Tempo registrado',
              value: formatTime(played(overview)),
              hint: `sessões e registros de ${String(year)}`,
            },
            ...(totals && totals.year.total_seconds > 0
              ? [
                  {
                    label: `Jogados em ${String(year)}`,
                    value: formatTime(totals.year.total_seconds),
                    hint: `total acumulado de ${plural(totals.year.games, 'jogo', 'jogos')} jogados no ano (lojas + sessões)`,
                  },
                ]
              : []),
            ...(totals && totals.lifetime.total_seconds > 0
              ? [
                  {
                    label: 'toda a vida',
                    value: formatTime(totals.lifetime.total_seconds),
                    hint: 'todas as fontes, sem repetir a mesma hora',
                  },
                ]
              : []),
            {
              label: 'jogos concluídos',
              value: formatCount(overview.completions.unique_games),
              hint:
                overview.completions.coop > 0
                  ? `${formatCount(overview.completions.coop)} em co-op`
                  : null,
            },
            { label: 'dias ativos', value: formatCount(heatmap.active_days) },
            {
              label: 'na biblioteca',
              value: plural(overview.library.total, 'jogo', 'jogos'),
            },
          ]}
        />
        <ActivityMap
          data={heatmap}
          layer="events"
          compact
          side={
            <ActivityInsightsPanel data={heatmap} today={new Date().toLocaleDateString('sv')} />
          }
        />
      </section>
      {children(true)}
    </>
  );
}
