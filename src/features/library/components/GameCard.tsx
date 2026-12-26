import { useState } from 'react';
import { consolidatedRating, formatRatingOutOf } from '../../../domain/library/rating';
import { Link } from 'react-router';

import { itemRating, type LibraryItem } from '../../../domain/library/library';
import { cn } from '../../../shared/cn';
import { formatDuration } from '../../../shared/format';
import { useLongPress } from '../../../shared/use-long-press';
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
    <ul aria-label="Lojas e plataformas" className="flex flex-wrap gap-1">
      {shown.map((name) => (
        <li
          key={name}
          className="rounded-full border border-white/20 bg-background/40 px-2 text-xs text-text/80"
        >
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

/**
 * Forma do cartão "capa sangrando" (opção H escolhida pelo dono em 23/12): cantos diagonais
 * suaves, 20 px no superior esquerdo e no inferior direito e 4 px nos outros dois.
 */
const CARD_SHAPE = 'rounded-tl-[20px] rounded-br-[20px] rounded-tr-[4px] rounded-bl-[4px]';

/** Cartão da grade: a capa é a protagonista e as informações ficam sobre ela (doc 12, Fase 15). */
export function GameCard({
  item,
  stores = [],
  selection,
  compact = false,
  onHold,
}: {
  item: LibraryItem;
  stores?: string[];
  selection?: Selection;
  /** Capas pequenas: só o título; o resto fica na página do jogo. */
  compact?: boolean;
  /** Tocar e segurar no celular começa a seleção por este jogo. */
  onHold?: (() => void) | undefined;
}) {
  const hold = useLongPress(onHold);
  const rating = itemRating(item);
  // Só o ano: a data pode ter sido declarada sem dia ou mês, e a Biblioteca não recebe a precisão.
  const finished = item.status === 'COMPLETED' ? item.lastCompletedOn?.slice(0, 4) : undefined;
  return (
    <article
      {...hold}
      aria-label={item.title}
      className={cn(
        onHold && 'touch-manipulation select-none [-webkit-touch-callout:none]',
        selection?.checked && 'outline-3 -outline-offset-3 outline-accent',
        'group relative isolate overflow-hidden bg-surface-raised transition-[transform,box-shadow] duration-200 motion-safe:hover:-translate-y-1 hover:shadow-[0_12px_32px_-12px_rgb(240_166_58/0.55)]',
        CARD_SHAPE,
        item.masterpiece && MASTERPIECE_FRAME,
      )}
    >
      <Link to={gamePath(item)} tabIndex={-1} aria-hidden="true" className="block">
        <CoverImage title={item.title} url={item.coverUrl} bare />
      </Link>
      {/* Degradê para o texto ficar legível sobre qualquer capa. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-b from-transparent via-background/80 to-background"
      />

      {/* Selecionando, o cartão inteiro marca: no celular ninguém precisa acertar a caixinha. */}
      {selection && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 z-[5] cursor-pointer"
          onClick={selection.onToggle}
        />
      )}
      <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
        <div className="flex flex-col items-start gap-1.5">
          {item.featuredSlot !== null && !compact && (
            <span className="rounded-tl-[2px] rounded-tr-[8px] rounded-bl-[8px] rounded-br-[2px] whitespace-nowrap bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent shadow">
              {item.featuredSlot === 1 ? 'Missão atual' : 'Destaque'}
            </span>
          )}
          {selection && <SelectBox item={item} selection={selection} className="z-10" />}
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {item.favorite && (
            <span
              aria-label="Favorito"
              role="img"
              className="rounded-full bg-background/80 px-1.5 text-accent"
            >
              ★
            </span>
          )}
          {item.masterpiece && <MasterpieceBadge />}
          {/* Ações discretas: aparecem ao passar o mouse; no toque e no teclado ficam sempre à mão. */}
          <div
            className={cn(
              compact && 'hidden',
              'flex gap-1 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100',
            )}
          >
            <ListsButton item={item} className="px-1.5 py-0.5 text-xs" />
            <ActionsButton item={item} className="px-1.5 py-0.5 text-xs" />
          </div>
        </div>
      </div>

      <div
        className={cn('absolute inset-x-0 bottom-0 flex flex-col gap-1', compact ? 'p-2' : 'p-3')}
      >
        <h3
          className={cn(
            'line-clamp-2 leading-tight',
            compact ? 'text-xs' : 'font-display text-sm sm:text-base',
          )}
          title={item.title}
        >
          <Link to={gamePath(item)} className="hover:text-accent">
            {item.title}
          </Link>
        </h3>
        <p className={cn('truncate text-xs', STATUS_TONES[item.status], compact && 'sr-only')}>
          {/* Zerado mostra o ano e a nota; o tempo jogado continua na página e na lista. */}
          {finished ? `Zerado em ${finished}` : statusText(item)}
          {finished
            ? rating !== null && (
                <span className="font-semibold text-gold"> nota {formatRatingOutOf(rating)}</span>
              )
            : item.playtimeSeconds > 0 && (
                <span className="text-muted"> · {formatDuration(item.playtimeSeconds)}</span>
              )}
        </p>
        <div
          className={cn(
            'mt-1 flex',
            compact && 'hidden',
            'flex-wrap items-center justify-between gap-1.5',
          )}
        >
          <StoreBadges stores={stores} />
          {/* Só o que você está jogando mostra o botão sempre; nos outros ele aparece ao passar o
              mouse ou no foco (24/12). No toque, fica na página do jogo. */}
          <div
            className={cn(
              item.status !== 'PLAYING' &&
                'hidden [@media(hover:hover)]:group-focus-within:block [@media(hover:hover)]:group-hover:block',
            )}
          >
            <StartSessionButton item={item} size="sm" />
          </div>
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
