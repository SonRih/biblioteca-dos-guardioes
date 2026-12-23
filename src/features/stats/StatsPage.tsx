import { Link, useSearchParams } from 'react-router';

import { bucketFor, bucketsFor } from '../../domain/stats/filters';
import type { PlaytimeStats } from '../../domain/stats/types';
import { cn } from '../../shared/cn';
import { periodLabel } from './format';
import { StatsFiltersBar } from './StatsFiltersBar';
import { useStatsFilters } from './use-stats';
import { ActivityView } from './views/ActivityView';
import { BacklogView } from './views/BacklogView';
import { CompletionsView } from './views/CompletionsView';
import { CostView } from './views/CostView';
import { DimensionsView } from './views/DimensionsView';
import { MilestonesView } from './views/MilestonesView';
import { PanoramaView } from './views/PanoramaView';
import { TimeView } from './views/TimeView';
import { ValueView } from './views/ValueView';
import { OfflineDataNotice } from '../sync/OfflineDataNotice';

const STATS_VIEWS = [
  { id: 'panorama', label: 'Panorama' },
  { id: 'tempo', label: 'Tempo' },
  { id: 'conclusoes', label: 'Conclusões' },
  { id: 'generos', label: 'Gêneros e plataformas' },
  { id: 'backlog', label: 'Backlog e pausas' },
  { id: 'atividade', label: 'Atividade' },
  { id: 'marcos', label: 'Marcos' },
  { id: 'custo', label: 'Custo por hora' },
  { id: 'valor', label: 'Valor da biblioteca' },
] as const;
type ViewId = (typeof STATS_VIEWS)[number]['id'];

const isView = (value: string | null): value is ViewId =>
  STATS_VIEWS.some((view) => view.id === value);

/**
 * Estatísticas (Fase 6B, doc 18 §3): análise rica com filtros globais na URL.
 * Cada visão carrega só as próprias RPCs; a visão e o agrupamento também ficam
 * na URL, para o link reabrir exatamente o que se via.
 */
export function StatsPage() {
  const [params] = useSearchParams();
  const { filters, query, setFilters, today, compare } = useStatsFilters();
  const visao = params.get('visao');
  const view: ViewId = isView(visao) ? visao : 'panorama';
  const buckets = bucketsFor(query.period);
  const fallback = bucketFor(query.period);
  const bucket: PlaytimeStats['bucket'] =
    filters.agrupar && buckets.includes(filters.agrupar)
      ? filters.agrupar
      : buckets.includes(fallback)
        ? fallback
        : (buckets[0] ?? 'month');

  const viewLink = (id: ViewId) => {
    const next = new URLSearchParams(params);
    if (id === 'panorama') {
      next.delete('visao');
    } else {
      next.set('visao', id);
    }
    const search = next.toString();
    return search ? `?${search}` : '?';
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">Painel</p>
          <h1 className="font-display text-3xl sm:text-4xl">Estatísticas</h1>
          <p className="text-muted">
            Sua jornada {periodLabel(query.period)}: quanto, como e com quem você jogou.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/retrospectiva"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover"
          >
            Retrospectiva
          </Link>
          <Link
            to={`/estatisticas/ano/${today.slice(0, 4)}`}
            className="inline-flex h-10 items-center rounded-lg border border-accent/40 px-4 text-sm text-accent hover:bg-accent/10"
          >
            Ver o resumo de {today.slice(0, 4)}
          </Link>
        </div>
      </header>
      <OfflineDataNotice port="stats" />
      {view !== 'valor' && (
        <StatsFiltersBar filters={filters} today={today} onChange={setFilters} />
      )}
      <nav
        aria-label="Visões"
        className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface p-1"
      >
        {STATS_VIEWS.map((item) => (
          <Link
            key={item.id}
            to={viewLink(item.id)}
            replace
            aria-current={item.id === view ? 'page' : undefined}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors',
              item.id === view
                ? 'bg-accent font-semibold text-on-accent'
                : 'text-muted hover:bg-surface-raised hover:text-text',
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {view === 'panorama' && <PanoramaView query={query} compare={compare} />}
      {view === 'tempo' && (
        <TimeView
          query={query}
          compare={compare}
          bucket={bucket}
          onBucket={(value) => {
            setFilters({ agrupar: value });
          }}
        />
      )}
      {view === 'conclusoes' && <CompletionsView query={query} compare={compare} />}
      {view === 'generos' && <DimensionsView query={query} />}
      {view === 'backlog' && <BacklogView query={query} today={today} />}
      {view === 'atividade' && (
        <ActivityView
          key={query.period?.from ?? 'vida'}
          year={Number((query.period?.from ?? today).slice(0, 4))}
          today={today}
        />
      )}
      {view === 'marcos' && <MilestonesView />}
      {view === 'custo' && <CostView query={query} />}
      {view === 'valor' && (
        <ValueView
          platformId={filters.plataforma ?? null}
          onPlatform={(platformId) => {
            setFilters({ plataforma: platformId ?? undefined });
          }}
        />
      )}
    </div>
  );
}
