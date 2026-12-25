import { Link } from 'react-router';

import type { LibraryItem } from '../../../domain/library/library';
import { useJourney } from '../../journey/use-journey';

const SHOWN = 7;

/** As últimas capturas, logo no topo da visão geral: as imagens são da própria pessoa. */
export function CaptureStrip({ item }: { item: LibraryItem }) {
  const journey = useJourney(item.userGameId);
  const captures = (journey.data?.captures ?? []).filter((capture) => capture.thumbUrl);
  if (captures.length === 0) {
    return null;
  }
  const shown = [...captures]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, SHOWN);
  return (
    <section aria-label="Suas capturas" className="flex flex-col gap-2">
      <ul className="grid grid-flow-col auto-cols-[minmax(11rem,24rem)] gap-3 overflow-x-auto rounded-2xl">
        {shown.map((capture) => (
          <li key={capture.id}>
            <Link to="?aba=capturas" className="group block overflow-hidden rounded-2xl">
              <img
                src={capture.thumbUrl ?? ''}
                alt={capture.caption ?? 'Captura sem legenda'}
                loading="lazy"
                decoding="async"
                className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </Link>
          </li>
        ))}
      </ul>
      {captures.length > shown.length && (
        <Link to="?aba=capturas" className="self-start text-sm text-accent hover:underline">
          Ver as {captures.length} capturas
        </Link>
      )}
    </section>
  );
}
