import { useState } from 'react';
import { Link } from 'react-router';

import { NO_FILTER, type CommunityReview, type FeedScope } from '../../domain/feed/types';
import { formatRating } from '../../domain/library/rating';
import { cn } from '../../shared/cn';
import { formatDuration } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { Avatar } from '../account/components/Avatar';
import { GalleryFilters } from './GalleryFilters';
import { useCommunityCaptures, useCommunityReviews } from './use-feed';

function LoadMore({
  query,
}: {
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
}) {
  if (!query.hasNextPage) return null;
  return (
    <Button
      variant="secondary"
      className="self-center"
      loading={query.isFetchingNextPage}
      onClick={() => {
        query.fetchNextPage();
      }}
    >
      Carregar mais
    </Button>
  );
}

const NOTHING = 'Nada com esses filtros.';
const FAILED = 'Não foi possível carregar agora. Tente de novo em instantes.';

/** Todas as capturas suas e dos amigos, numa parede de imagens. */
export function CaptureGallery({ scope }: { scope: FeedScope }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const query = useCommunityCaptures(scope, filter);
  const [viewing, setViewing] = useState<number | null>(null);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const current = viewing === null ? undefined : items[viewing];

  if (query.isPending) return <Skeleton className="h-96 w-full" />;
  if (query.isError) return <p className="text-muted">{FAILED}</p>;
  if (items.length === 0 && filter === NO_FILTER) {
    return (
      <EmptyState
        title="Nenhuma captura ainda"
        description="As imagens que você envia nas páginas dos jogos aparecem aqui. As dos amigos também, quando eles deixam."
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <GalleryFilters scope={scope} value={filter} onChange={setFilter} />
      {items.length === 0 && <p className="py-10 text-center text-muted">{NOTHING}</p>}
      <ul
        aria-label="Capturas"
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-2"
      >
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              aria-label={`Ampliar ${item.caption ?? 'captura'}, ${item.gameTitle}, de ${item.author.displayName}`}
              onClick={() => {
                setViewing(index);
              }}
              className="group relative block aspect-video w-full overflow-hidden rounded-lg bg-surface-raised text-left"
            >
              {item.thumbUrl && (
                <img
                  src={item.thumbUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition-[filter] group-hover:brightness-110"
                />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background to-transparent px-3 pt-8 pb-2">
                <span className="block truncate text-sm font-medium">{item.gameTitle}</span>
                <span className="block truncate text-sm text-text/75">
                  {item.author.displayName}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
      <Dialog
        open={current !== undefined}
        onClose={() => {
          setViewing(null);
        }}
        title={current?.gameTitle ?? ''}
        description={current?.caption ?? undefined}
        className="max-w-6xl"
      >
        {current && viewing !== null && (
          <div className="flex flex-col gap-4">
            <img
              src={current.url ?? current.thumbUrl ?? undefined}
              alt={current.caption ?? `Captura de ${current.gameTitle}`}
              className="max-h-[68dvh] w-full rounded-lg bg-black object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                to={`/u/${current.author.username}`}
                className="flex items-center gap-2 hover:text-accent"
              >
                <Avatar displayName={current.author.displayName} path={current.author.avatarPath} />
                {current.author.displayName}
              </Link>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={viewing === 0}
                  onClick={() => {
                    setViewing(viewing - 1);
                  }}
                >
                  Anterior
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={viewing === items.length - 1}
                  onClick={() => {
                    setViewing(viewing + 1);
                  }}
                >
                  Próxima
                </Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function ReviewCard({ item }: { item: CommunityReview }) {
  const [open, setOpen] = useState(false);
  const long = item.review.length > 420;
  const facts = [
    item.playtimeSeconds > 0 ? `${formatDuration(item.playtimeSeconds)} jogadas` : null,
    item.completionCount === 1
      ? 'zerou uma vez'
      : item.completionCount > 1
        ? `zerou ${String(item.completionCount)} vezes`
        : null,
  ].filter(Boolean);
  return (
    <article
      aria-label={`Análise de ${item.gameTitle}, por ${item.author.displayName}`}
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface"
    >
      <div className="relative isolate flex items-end gap-4 p-4 pt-14">
        {(item.bannerUrl ?? item.coverUrl) && (
          <img
            src={item.bannerUrl ?? item.coverUrl ?? undefined}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-surface via-surface/75 to-surface/10"
        />
        <CoverImage
          title={item.gameTitle}
          url={item.coverUrl}
          className="w-20 shrink-0 shadow-xl"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl leading-snug text-balance">{item.gameTitle}</h3>
          {facts.length > 0 && <p className="text-sm text-text/80">{facts.join(', ')}</p>}
        </div>
        {item.rating !== null && (
          <p className="shrink-0 rounded-md bg-background/85 px-3 py-2 text-center">
            <span className="block font-display text-2xl text-accent">
              {formatRating(item.rating)}
              {item.masterpiece && '+'}
            </span>
            <span className="text-xs text-muted">nota</span>
          </p>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-2">
        <p
          className={cn(
            'whitespace-pre-line break-words leading-relaxed',
            long && !open && 'line-clamp-6',
          )}
        >
          {item.review}
        </p>
        {long && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
            }}
            className="w-fit text-sm text-accent hover:underline"
          >
            {open ? 'Mostrar menos' : 'Ler tudo'}
          </button>
        )}
        <Link
          to={`/u/${item.author.username}`}
          className="mt-auto flex w-fit items-center gap-2 text-sm hover:text-accent"
        >
          <Avatar displayName={item.author.displayName} path={item.author.avatarPath} />
          {item.author.displayName}
        </Link>
      </div>
    </article>
  );
}

/** O que você e seus amigos escreveram sobre os jogos. */
export function ReviewList({ scope }: { scope: FeedScope }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const query = useCommunityReviews(scope, filter);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  if (query.isPending) return <Skeleton className="h-96 w-full" />;
  if (query.isError) return <p className="text-muted">{FAILED}</p>;
  if (items.length === 0 && filter === NO_FILTER) {
    return (
      <EmptyState
        title="Nenhuma análise ainda"
        description="Escreva o que achou na página de um jogo da sua biblioteca e a análise aparece aqui."
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <GalleryFilters scope={scope} value={filter} onChange={setFilter} ratings />
      {items.length === 0 && <p className="py-10 text-center text-muted">{NOTHING}</p>}
      <ul
        aria-label="Análises"
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))] items-start gap-4"
      >
        {items.map((item) => (
          <li key={item.id}>
            <ReviewCard item={item} />
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </div>
  );
}
