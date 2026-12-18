import { Link } from 'react-router';

import type { StatsQuery } from '../../domain/stats/filters';
import type { CompletionGameGroup } from '../../domain/stats/types';
import { formatLocalDate } from '../../shared/format';
import { Dialog } from '../../shared/ui/Dialog';
import { Skeleton } from '../../shared/ui/Skeleton';
import { plural } from './format';
import { useCompletionGames } from './use-stats';

export interface GamesListTarget {
  /** "Primeiras vezes", "Co-op online"… */
  title: string;
  group: CompletionGameGroup;
  key: string | null;
}

/**
 * A lista de jogos por trás de um número das conclusões (14.2C, doc 18 regra 31): cada jogo
 * abre a página dele. Sempre a mesma consulta do número, no mesmo período e filtros.
 */
export function GamesListDialog({
  target,
  query,
  onClose,
}: {
  target: GamesListTarget | null;
  query: StatsQuery;
  onClose: () => void;
}) {
  const list = useCompletionGames(query, target?.group ?? 'total', target?.key ?? null, !!target);
  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      title={target?.title ?? 'Jogos'}
      description="Os jogos por trás desse número, no período e nos filtros escolhidos."
    >
      {list.isPending ? (
        <Skeleton className="h-24" />
      ) : list.isError ? (
        <p className="text-sm">Não foi possível carregar a lista.</p>
      ) : list.data.items.length === 0 ? (
        <p className="text-sm text-muted">Nenhum jogo aqui.</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-muted">
            {plural(list.data.games, 'jogo', 'jogos')} ·{' '}
            {plural(list.data.completions, 'conclusão', 'conclusões')}
          </p>
          <ul aria-label="Jogos" className="flex max-h-96 flex-col gap-1 overflow-y-auto">
            {list.data.items.map((item) => (
              <li
                key={item.user_game_id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <Link
                  to={`/biblioteca/jogo/${item.user_game_id}`}
                  onClick={onClose}
                  className="truncate hover:text-accent hover:underline"
                >
                  {item.title}
                </Link>
                <span className="shrink-0 text-muted">
                  {item.count > 1 && `${String(item.count)}× · `}
                  {item.last_on ? formatLocalDate(item.last_on, 'short') : 'sem data'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
