import { useState } from 'react';
import { consolidatedRating, formatRatingOutOf } from '../../../domain/library/rating';
import { Link } from 'react-router';

import type { LibraryItem } from '../../../domain/library/library';
import { cn } from '../../../shared/cn';
import { formatDuration } from '../../../shared/format';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { MASTERPIECE_FRAME, MasterpieceBadge } from '../../../shared/ui/MasterpieceBadge';
import { statusText } from '../labels';
import { ListsButton } from '../../collections/components';
import { StartSessionButton } from '../../timer/components';
import { GameActionsDialog } from './GameActionsDialog';

const STATUS_TONES: Record<LibraryItem['status'], string> = {
  PLAYING: 'text-accent',
  COMPLETED: 'text-success',
  ON_HOLD: 'text-text',
  BACKLOG: 'text-muted',
  DROPPED: 'text-muted line-through decoration-muted/60',
};

const gamePath = (item: LibraryItem) => `/biblioteca/jogo/${item.userGameId}`;

function FeaturedBadge({ slot }: { slot: number }) {
  return (
    <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-on-accent shadow">
      {slot === 1 ? 'Missão atual' : 'Destaque'}
    </span>
  );
}

function ActionsButton({ item, className }: { item: LibraryItem; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Ações de ${item.title}`}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
        className={cn(
          'rounded-md border border-border-strong bg-background/80 px-2 py-1 text-sm text-muted hover:text-text',
          className,
        )}
      >
        •••
      </button>
      <GameActionsDialog
        item={item}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

/** Lojas/plataformas do jogo, em selos discretos (Fase 12): onde você tem esse jogo. */
export function StoreBadges({ stores }: { stores: string[] }) {
  if (stores.length === 0) return null;
  const shown = stores.slice(0, 3);
  return (
    <ul aria-label="Lojas e plataformas" className="mt-1 flex flex-wrap gap-1">
      {shown.map((name) => (
        <li key={name} className="rounded-full border border-border-strong px-2 text-xs text-muted">
          {name}
        </li>
      ))}
      {stores.length > shown.length && (
        <li className="px-1 text-xs text-muted">+{stores.length - shown.length}</li>
      )}
    </ul>
  );
}

/** Seleção para ações em lote (Fase 13.1A). */
export interface Selection {
  checked: boolean;
  onToggle: () => void;
}

function SelectBox({
  item,
  selection,
  className,
}: {
  item: LibraryItem;
  selection: Selection;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'flex size-8 cursor-pointer items-center justify-center rounded-md border border-border-strong bg-background/90',
        className,
      )}
    >
      <input
        type="checkbox"
        aria-label={`Selecionar ${item.title}`}
        className="size-4 accent-accent"
        checked={selection.checked}
        onChange={selection.onToggle}
      />
    </label>
  );
}

/** Cartão da grade: a capa é a protagonista (doc 12). */
export function GameCard({
  item,
  stores = [],
  selection,
}: {
  item: LibraryItem;
  stores?: string[];
  selection?: Selection;
}) {
  return (
    <article aria-label={item.title} className="group flex flex-col gap-2">
      <div className={cn('relative rounded-md', item.masterpiece && MASTERPIECE_FRAME)}>
        <Link to={gamePath(item)} tabIndex={-1} aria-hidden="true">
          <CoverImage title={item.title} url={item.coverUrl} />
        </Link>
        {item.featuredSlot !== null && <FeaturedBadge slot={item.featuredSlot} />}
        {item.masterpiece && (
          <MasterpieceBadge className={cn('absolute right-2', item.favorite ? 'top-9' : 'top-2')} />
        )}
        {item.favorite && (
          <span
            aria-label="Favorito"
            role="img"
            className="absolute right-2 top-2 rounded-full bg-background/80 px-1.5 text-accent"
          >
            ★
          </span>
        )}
        {selection && (
          <SelectBox
            item={item}
            selection={selection}
            className={cn('absolute left-2 z-10', item.featuredSlot === null ? 'top-2' : 'top-10')}
          />
        )}
        <ListsButton item={item} className="absolute bottom-2 left-2" />
        <ActionsButton item={item} className="absolute bottom-2 right-2" />
      </div>
      <div className="min-w-0">
        <h3 className="truncate font-medium" title={item.title}>
          <Link to={gamePath(item)} className="hover:text-accent">
            {item.title}
          </Link>
        </h3>
        <p className={cn('truncate text-sm', STATUS_TONES[item.status])}>{statusText(item)}</p>
        {item.playtimeSeconds > 0 && (
          <p className="text-xs text-muted">{formatDuration(item.playtimeSeconds)} jogadas</p>
        )}
        <StoreBadges stores={stores} />
        <div className="mt-2">
          <StartSessionButton item={item} size="sm" />
        </div>
      </div>
    </article>
  );
}

/** Linha da lista: mais informação por jogo. */
export function GameRow({
  item,
  platformNames,
  selection,
}: {
  item: LibraryItem;
  platformNames: string;
  selection?: Selection;
}) {
  const rating = consolidatedRating(
    item.rating,
    item.completionRatingAvg,
    item.completionRatingCount,
  );
  return (
    <li className="flex items-center gap-4 py-3">
      {selection && <SelectBox item={item} selection={selection} />}
      <CoverImage title={item.title} url={item.coverUrl} className="w-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {item.favorite && (
            <span aria-label="Favorito" role="img" className="mr-1 text-accent">
              ★
            </span>
          )}
          <Link to={gamePath(item)} className="hover:text-accent">
            {item.title}
          </Link>
          {item.featuredSlot !== null && (
            <span className="ml-2 rounded-full border border-accent/60 px-2 text-xs text-accent">
              {item.featuredSlot === 1 ? 'Missão atual' : 'Destaque'}
            </span>
          )}
        </p>
        <p className={cn('truncate text-sm', STATUS_TONES[item.status])}>{statusText(item)}</p>
      </div>
      <p className="hidden w-40 truncate text-sm text-muted md:block">{platformNames || '—'}</p>
      <p className="hidden w-20 text-right text-sm text-muted sm:block">
        {formatDuration(item.playtimeSeconds)}
      </p>
      <p
        className="hidden w-12 text-right text-sm text-muted sm:block"
        title={rating?.source === 'COMPLETIONS' ? 'Média das notas das conclusões' : undefined}
      >
        {rating ? formatRatingOutOf(rating.value) : '—'}
        {rating?.source === 'COMPLETIONS' && (
          <span className="sr-only"> (média das conclusões)</span>
        )}
      </p>
      <ListsButton item={item} />
      <ActionsButton item={item} />
    </li>
  );
}
