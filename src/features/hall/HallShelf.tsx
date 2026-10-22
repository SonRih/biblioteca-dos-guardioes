import { hallShelf } from '../../domain/journey/hall-of-fame';
import type { StatsQuery } from '../../domain/stats/filters';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useCompletionStats } from '../stats/use-stats';

/** Vida toda, sem filtros: a estante conta todas as conclusões com ano. */
const LIFETIME: StatsQuery = {
  period: null,
  platformId: null,
  genreId: null,
  status: null,
  trackingMode: null,
  includeImports: true,
};

const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

/**
 * Estante por ano (Fase 7C, ADR-049): os contadores vêm da série anual de
 * `stats_completions` (o banco conta; o cliente não busca as conclusões).
 * Escolher um ano filtra o Hall por ele.
 */
export function HallShelf({
  selectedYear,
  onSelect,
}: {
  selectedYear: string | undefined;
  onSelect: (year: string) => void;
}) {
  const stats = useCompletionStats(LIFETIME, 'year');
  if (stats.isPending) {
    return <Skeleton className="h-24" />;
  }
  // A estante é um resumo: sem ela, o Hall continua completo.
  if (stats.isError) {
    return null;
  }
  const shelf = hallShelf(stats.data.series);
  if (shelf.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="titulo-estante" className="flex flex-col gap-3">
      <h2 id="titulo-estante" className="text-sm font-medium text-muted">
        Estante por ano
      </h2>
      <ul className="flex gap-3 overflow-x-auto pb-2">
        {shelf.map((item) => {
          const year = String(item.year);
          const selected = selectedYear === year;
          return (
            <li key={year} className="shrink-0">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  onSelect(selected ? '' : year);
                }}
                className={`flex min-w-36 flex-col gap-1 rounded-xl border-b-4 px-4 py-3 text-left transition-colors ${
                  selected
                    ? 'border-accent bg-accent/15'
                    : 'border-border-strong bg-surface hover:bg-surface-raised'
                }`}
              >
                <span className="font-display text-2xl">{year}</span>
                <span className="text-sm">{plural(item.total, 'conclusão', 'conclusões')}</span>
                <span className="text-xs text-muted">
                  {plural(item.replays, 'replay', 'replays')} · {item.coop} em co-op
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
