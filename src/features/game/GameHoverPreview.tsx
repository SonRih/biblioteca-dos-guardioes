import { useEffect, useRef, useState, type ReactNode } from 'react';

import { formatRatingOutOf } from '../../domain/library/rating';
import { releaseYear } from '../../domain/catalog/types';
import { cn } from '../../shared/cn';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../journey/labels';
import { useHallOfFame } from '../journey/use-journey';
import { STATUS_LABELS } from '../library/labels';
import { useGenres, usePlatforms } from '../library/library-queries';
import { useMyLibrary } from '../library/use-library';

/** Largura do painel (px) e espera antes de abrir (não pisca ao passar o mouse por cima). */
const PANEL_WIDTH = 320;
const OPEN_DELAY_MS = 300;

/** Só em telas com mouse de verdade: no celular, tocar abre a página do jogo, como sempre. */
function canHover(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/** O que o painel mostra: dados da biblioteca e, se zerado, do Zerados (tudo já em cache). */
function PreviewPanel({ userGameId }: { userGameId: string }) {
  const library = useMyLibrary();
  const hall = useHallOfFame();
  const platforms = usePlatforms();
  const genres = useGenres();
  const item = library.data?.find((game) => game.userGameId === userGameId);
  const card = hall.data?.find((game) => game.userGameId === userGameId);
  if (!item && !card) {
    return <p className="p-4 text-sm text-muted">Carregando…</p>;
  }
  const title = item?.title ?? card?.title ?? '';
  const year = item ? releaseYear(item.firstRelease) : null;
  const image = item?.bannerUrl ?? card?.highlight?.thumbUrl ?? null;
  const platformNames = (item?.platformIds ?? card?.platformIds ?? [])
    .map((id) => platforms.data?.find((platform) => platform.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const genreNames = (item?.genreIds ?? [])
    .map((id) => genres.data?.find((genre) => genre.id === id)?.name)
    .filter((name): name is string => Boolean(name))
    .slice(0, 3);
  const rating = item?.rating ?? card?.rating ?? null;
  const masterpiece = (item?.masterpiece ?? card?.masterpiece ?? false) && rating === 10;

  return (
    <>
      {image ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className="aspect-video w-full object-cover"
        />
      ) : (
        <div className="flex justify-center bg-surface-raised p-3">
          <CoverImage
            title={title}
            url={item?.coverUrl ?? card?.coverUrl ?? null}
            className="w-24"
          />
        </div>
      )}
      <div className="flex flex-col gap-3 p-4">
        <div>
          <p className="font-display text-lg leading-tight">{title}</p>
          <p className="text-xs text-muted">
            {[year ? String(year) : null, ...genreNames].filter(Boolean).join(' · ')}
          </p>
        </div>
        <dl className="flex flex-col gap-1.5 text-sm">
          {item && <Row label="Status">{STATUS_LABELS[item.status]}</Row>}
          {platformNames.length > 0 && <Row label="Onde">{platformNames.join(', ')}</Row>}
          {item && item.playtimeSeconds > 0 && (
            <Row label="Tempo de jogo">{formatDuration(item.playtimeSeconds)}</Row>
          )}
          {card && (
            <>
              <Row label={card.count > 1 ? `Zerado ${String(card.count)}×` : 'Zerado em'}>
                {card.count > 1
                  ? `${formatPartialDate(card.first)} → ${formatPartialDate(card.last)}`
                  : formatPartialDate(card.last)}
              </Row>
              {card.lastDurationSeconds !== null && (
                <Row label="Tempo para zerar">{formatDuration(card.lastDurationSeconds)}</Row>
              )}
              <Row label="Como">
                {[...new Set(card.modes)].map((mode) => PLAY_MODE_LABELS[mode]).join(', ')}
              </Row>
              {card.kinds.some((kind) => kind !== 'MAIN') && (
                <Row label="Tipo">
                  {[...new Set(card.kinds)].map((kind) => COMPLETION_KIND_LABELS[kind]).join(', ')}
                </Row>
              )}
            </>
          )}
          {rating !== null && (
            <Row label="Nota">
              {masterpiece ? (
                <span className="font-semibold text-gold">10+ · obra-prima</span>
              ) : (
                formatRatingOutOf(rating)
              )}
            </Row>
          )}
        </dl>
        {card?.highlight?.thumbUrl && image !== card.highlight.thumbUrl && (
          <figure className="flex flex-col gap-1">
            <img
              src={card.highlight.thumbUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="aspect-video w-full rounded-md object-cover"
            />
            {card.highlight.caption && (
              <figcaption className="truncate text-xs text-muted">
                {card.highlight.caption}
              </figcaption>
            )}
          </figure>
        )}
      </div>
    </>
  );
}

/**
 * Passar o mouse sobre um card de jogo abre, ao lado, um painel com mais informação e imagens
 * (banner, captura em destaque, datas, tempo, nota), sem abrir a página do jogo (Fase 14.6F).
 * Abre para o lado com espaço. Só com mouse; no celular e para leitores de tela nada muda (a
 * informação está na página do jogo, e o painel não recebe foco nem cliques).
 */
export function GameHoverPreview({
  userGameId,
  children,
  className,
}: {
  userGameId: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [side, setSide] = useState<'right' | 'left' | null>(null);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );

  const open = () => {
    if (!canHover()) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      setSide(rect.right + PANEL_WIDTH + 16 <= window.innerWidth ? 'right' : 'left');
    }, OPEN_DELAY_MS);
  };
  const close = () => {
    window.clearTimeout(timer.current);
    setSide(null);
  };

  return (
    <div
      ref={ref}
      className={cn('relative h-full', side && 'z-30', className)}
      onMouseEnter={open}
      onMouseLeave={close}
    >
      {children}
      {side && (
        <div
          aria-hidden="true"
          data-testid="game-hover-preview"
          style={{ width: PANEL_WIDTH }}
          className={cn(
            'pointer-events-none absolute top-0 overflow-hidden rounded-xl border border-border-strong bg-surface shadow-2xl',
            side === 'right' ? 'left-full ml-3' : 'right-full mr-3',
          )}
        >
          <PreviewPanel userGameId={userGameId} />
        </div>
      )}
    </div>
  );
}
