import { Link } from 'react-router';

import type { LibraryItem } from '../../../domain/library/library';
import { formatDuration, formatLocalDate } from '../../../shared/format';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { StartSessionButton } from '../../timer/components';

/** O que está em andamento, no alto da estante (26/12): achar e registrar sem filtrar nada. */
export function PlayingNow({ items }: { items: LibraryItem[] }) {
  const playing = items
    .filter((item) => item.status === 'PLAYING')
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))
    .slice(0, 12);
  if (playing.length === 0) return null;
  return (
    <section aria-labelledby="titulo-jogando-agora" className="flex flex-col gap-3">
      <h2 id="titulo-jogando-agora" className="font-display text-lg">
        Jogando agora
      </h2>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:px-0">
        {playing.map((item) => (
          <li
            key={item.userGameId}
            className="flex w-72 shrink-0 snap-start items-center gap-3 rounded-xl border border-border bg-surface p-2.5"
          >
            <CoverImage title={item.title} url={item.coverUrl} className="w-14 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <Link
                to={`/biblioteca/jogo/${item.userGameId}`}
                className="w-full truncate font-medium hover:text-accent"
                title={item.title}
              >
                {item.title}
              </Link>
              <p className="w-full truncate text-xs text-muted">
                {item.lastSessionOn
                  ? `${formatDuration(item.playtimeSeconds)}, última em ${formatLocalDate(item.lastSessionOn)}`
                  : 'Nenhuma sessão registrada'}
              </p>
              <StartSessionButton item={item} size="sm" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
