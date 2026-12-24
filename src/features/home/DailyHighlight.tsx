import { useState } from 'react';
import { Link } from 'react-router';

import { dailyHighlight, type Highlight } from '../../domain/home/highlight';
import { formatMoney } from '../../domain/wishlist/wishlist';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useUserClock } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { useWishlist } from '../wishlist/use-wishlist';
import { formatTime, plural } from '../stats/format';

function content(highlight: Highlight) {
  switch (highlight.kind) {
    case 'wishlist-price':
      return {
        label: 'Na sua faixa de preço!',
        title: highlight.item.title,
        hint: highlight.item.currentPrice
          ? `agora por ${formatMoney(highlight.item.currentPrice.amount, highlight.item.currency)}`
          : 'confira a oferta',
        to: '/wishlist',
        cover: highlight.item.coverUrl,
      };
    case 'wishlist':
      return {
        label: 'Da sua lista de desejos',
        title: highlight.item.title,
        hint: highlight.item.note ?? 'um dia ele chega',
        to: '/wishlist',
        cover: highlight.item.coverUrl,
      };
    case 'backlog':
      return {
        label: 'Sugestão do dia',
        title: highlight.item.title,
        hint:
          highlight.waitingDays > 0
            ? `na fila há ${plural(highlight.waitingDays, 'dia', 'dias')}`
            : 'entrou na fila hoje',
        to: `/biblioteca/jogo/${highlight.item.userGameId}`,
        cover: highlight.item.coverUrl,
      };
    case 'record':
      return {
        label: 'Seu recorde',
        title: highlight.item.title,
        hint: `${formatTime(highlight.item.playtimeSeconds)} de jogo`,
        to: `/biblioteca/jogo/${highlight.item.userGameId}`,
        cover: highlight.item.coverUrl,
      };
    case 'empty':
      return {
        label: 'Destaque do dia',
        title: 'Sua estante está vazia',
        hint: 'adicione o primeiro jogo',
        to: '/biblioteca/adicionar',
        cover: null,
      };
  }
}

/**
 * Destaque do dia (pedido do dono, 23/12): uma "caixinha de loot" no Início que sempre tem algo —
 * oferta da wishlist, desejo, sugestão da fila ou o seu recorde. Muda uma vez por dia; dá para
 * sortear outro.
 */
export function DailyHighlight() {
  const { today } = useUserClock();
  const library = useMyLibrary();
  const wishlist = useWishlist();
  const [seed, setSeed] = useState(0);
  const highlight = dailyHighlight(library.data ?? [], wishlist.data ?? [], today, seed);
  const view = content(highlight);
  const canReroll = highlight.kind === 'backlog' || highlight.kind === 'wishlist';
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-accent/40 bg-gradient-to-br from-accent/15 via-surface to-[#9085e9]/10 p-4 col-span-2 lg:col-span-1">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-xs font-semibold text-accent">{view.label}</p>
        <div className="truncate font-display text-base">
          <Link to={view.to} className="hover:text-accent">
            {view.title}
          </Link>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="truncate">{view.hint}</span>
          {canReroll && (
            <button
              type="button"
              onClick={() => {
                setSeed((value) => value + 1);
              }}
              className="shrink-0 rounded-md border border-border-strong px-1.5 py-0.5 text-text hover:border-accent hover:text-accent"
            >
              Sortear outro
            </button>
          )}
        </div>
      </div>
      {view.cover !== null && (
        <div aria-hidden="true" className="shrink-0">
          <CoverImage title={view.title} url={view.cover} className="w-10" />
        </div>
      )}
    </div>
  );
}
