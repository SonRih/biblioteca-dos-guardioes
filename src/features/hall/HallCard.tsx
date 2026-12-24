import { useId } from 'react';
import { formatRatingOutOf } from '../../domain/library/rating';
import { Link } from 'react-router';

import type { HallCard as HallCardData } from '../../domain/journey/hall-of-fame';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { cn } from '../../shared/cn';
import { CoverImage } from '../../shared/ui/CoverImage';
import { MASTERPIECE_FRAME, MasterpieceBadge } from '../../shared/ui/MasterpieceBadge';
import { PLAY_MODE_LABELS } from '../journey/labels';
import type { HallDensity } from './hall-density';

/**
 * Card do Zerados.
 *
 * - `density="compacta"` (Fase 14.4A, padrão do Zerados): capa menor, título em
 *   até 2 linhas e uma linha com data da última · tempo · nota. Selo "2×" só com
 *   replay e ícone de co-op com rótulo; sem captura.
 * - `density="detalhada"`: primeira e última data com a precisão informada,
 *   tempo e modo da última conclusão, nota e a captura (no notebook, só no foco
 *   ou ao passar o mouse; no celular, nunca).
 * - `compact` (Início): o card detalhado sem a captura.
 */
export function HallCard({
  card,
  compact = false,
  density = 'detalhada',
}: {
  card: HallCardData;
  compact?: boolean;
  density?: HallDensity;
}) {
  const headingId = useId();
  const many = card.count > 1;
  if (density === 'compacta') {
    return <CompactHallCard card={card} headingId={headingId} />;
  }
  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        // Topo arredondado e base reta: o jogo fica de pé na prateleira (23/12).
        'group flex h-full flex-col overflow-hidden rounded-t-2xl border border-border-strong bg-surface',
        card.masterpiece && MASTERPIECE_FRAME,
      )}
    >
      <div className="relative">
        <CoverImage title={card.title} url={card.coverUrl} className="w-full rounded-none" />
        {card.masterpiece && <MasterpieceBadge className="absolute left-2 top-2" />}
        <span className="absolute right-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-sm font-medium text-accent">
          {many ? `Zerado ${String(card.count)}×` : 'Zerado'}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 id={headingId} className="line-clamp-2 min-h-[2lh] font-display text-lg leading-tight">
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
                {card.masterpiece ? '10+' : formatRatingOutOf(card.rating)}
                {card.ratingFromCompletions && (
                  <span className="ml-1 text-xs text-muted">(média das conclusões)</span>
                )}
              </dd>
            </div>
          )}
        </dl>
        {!compact && card.highlight?.thumbUrl && (
          <figure className="mt-auto hidden flex-col gap-1 md:group-focus-within:flex md:group-hover:flex">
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

/** Card compacto: muitos jogos por tela, só o essencial (Fase 14.4A). */
function CompactHallCard({ card, headingId }: { card: HallCardData; headingId: string }) {
  const many = card.count > 1;
  // A data numa linha e tempo · nota na outra: a nota nunca some por falta de espaço (23/12).
  const details = [
    card.lastDurationSeconds !== null ? formatDuration(card.lastDurationSeconds) : null,
    card.rating !== null ? (card.masterpiece ? '10+' : formatRatingOutOf(card.rating)) : null,
  ].filter((part): part is string => part !== null);
  const together = card.lastMode !== 'SOLO';
  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-t-xl border border-border bg-surface',
        card.masterpiece && MASTERPIECE_FRAME,
      )}
    >
      <div className="relative">
        <CoverImage
          title={card.title}
          url={card.coverUrl}
          className="w-full rounded-none border-0"
        />
        {many && (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-black/75 px-1.5 py-0.5 text-xs font-medium text-accent">
            <span aria-hidden="true">{`${String(card.count)}×`}</span>
            <span className="sr-only">{`Zerado ${String(card.count)}×`}</span>
          </span>
        )}
        {card.masterpiece && (
          <MasterpieceBadge className="absolute bottom-1.5 left-1.5 px-1.5 text-[11px]" />
        )}
        {together && (
          <span
            role="img"
            aria-label={PLAY_MODE_LABELS[card.lastMode]}
            title={PLAY_MODE_LABELS[card.lastMode]}
            className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/75 text-accent"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
              <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 19c0-3 3-5 6-5s6 2 6 5v1H2v-1Zm12.5-4.6c.6-.3 1-.4 1.5-.4 3 0 6 2 6 5v1h-6v-1c0-1.7-.6-3.3-1.5-4.6Z" />
            </svg>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-2">
        {/* Duas linhas reservadas: títulos curtos e longos deixam os cards do mesmo tamanho. */}
        <h3 id={headingId} className="line-clamp-2 min-h-[2lh] text-sm font-medium leading-snug">
          <Link to={`/zerados/${card.userGameId}`} className="hover:text-accent">
            {card.title}
          </Link>
        </h3>
        <p className="min-h-[2lh] text-xs text-muted">
          <span className="block truncate">{formatPartialDate(card.last)}</span>
          <span className="block truncate">{details.join(' · ')}</span>
        </p>
      </div>
    </article>
  );
}
