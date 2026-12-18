import { useId } from 'react';
import { formatRatingOutOf } from '../../domain/library/rating';
import { Link } from 'react-router';

import type { HallCard as HallCardData } from '../../domain/journey/hall-of-fame';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { PLAY_MODE_LABELS } from '../journey/labels';

/**
 * Card do Zerados (doc 17: "últimos zerados" com informações úteis e
 * cards maiores): capa grande, "Zerado N×", primeira e última data com a
 * precisão informada, tempo e modo da última conclusão, nota e uma captura.
 */
export function HallCard({ card, compact = false }: { card: HallCardData; compact?: boolean }) {
  const headingId = useId();
  const many = card.count > 1;
  return (
    <article
      aria-labelledby={headingId}
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-border-strong bg-surface"
    >
      <div className="relative">
        <CoverImage title={card.title} url={card.coverUrl} className="w-full rounded-none" />
        <span className="absolute right-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-sm font-medium text-accent">
          {many ? `Zerado ${String(card.count)}×` : 'Zerado'}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 id={headingId} className="font-display text-lg leading-tight">
          <Link to={`/zerados/${card.userGameId}`} className="hover:text-accent">
            {card.title}
          </Link>
        </h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {many ? (
            <>
              <div>
                <dt className="text-muted">Primeira</dt>
                <dd>{formatPartialDate(card.first)}</dd>
              </div>
              <div>
                <dt className="text-muted">Última</dt>
                <dd>{formatPartialDate(card.last)}</dd>
              </div>
            </>
          ) : (
            <div className="col-span-2">
              <dt className="text-muted">Concluído em</dt>
              <dd>{formatPartialDate(card.last)}</dd>
            </div>
          )}
          {card.lastDurationSeconds !== null && (
            <div>
              <dt className="text-muted">{many ? 'Tempo da última' : 'Tempo'}</dt>
              <dd>{formatDuration(card.lastDurationSeconds)}</dd>
            </div>
          )}
          <div>
            <dt className="text-muted">Modo</dt>
            <dd>{PLAY_MODE_LABELS[card.lastMode]}</dd>
          </div>
          {card.rating !== null && (
            <div>
              <dt className="text-muted">Nota</dt>
              <dd>
                {formatRatingOutOf(card.rating)}
                {card.ratingFromCompletions && (
                  <span className="ml-1 text-xs text-muted">(média das conclusões)</span>
                )}
              </dd>
            </div>
          )}
        </dl>
        {!compact && card.highlight?.thumbUrl && (
          <figure className="mt-auto flex flex-col gap-1">
            <img
              src={card.highlight.thumbUrl}
              alt={card.highlight.caption ?? `Captura de ${card.title}`}
              loading="lazy"
              decoding="async"
              className="aspect-video w-full rounded-lg object-cover"
            />
            {card.highlight.caption && (
              <figcaption className="truncate text-xs text-muted">
                {card.highlight.caption}
              </figcaption>
            )}
          </figure>
        )}
      </div>
    </article>
  );
}
