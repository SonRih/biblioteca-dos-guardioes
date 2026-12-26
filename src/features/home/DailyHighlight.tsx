import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import {
  dailyHighlight,
  drawHighlight,
  highlightId,
  type Highlight,
} from '../../domain/home/highlight';
import { formatMoney } from '../../domain/wishlist/wishlist';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useUserClock } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { useWishlist } from '../wishlist/use-wishlist';
import { motionAllowed } from '../../shared/motion';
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
 * oferta da wishlist, desejo, sugestão da fila ou o seu recorde. Muda uma vez por dia; "sortear outro"
 * é ao acaso e não repete.
 */
export function DailyHighlight() {
  const { today } = useUserClock();
  const library = useMyLibrary();
  const wishlist = useWishlist();
  const [drawn, setDrawn] = useState<Highlight | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  /** Quem já saiu nesta visita: o sorteio não repete até passar por todos. */
  const seen = useRef<string[]>([]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearInterval(timer.current);
    },
    [],
  );

  const items = library.data ?? [];
  const wanted = wishlist.data ?? [];
  const highlight = drawn ?? dailyHighlight(items, wanted, today);
  const view = content(highlight);
  const choices =
    items.filter((item) => item.status === 'BACKLOG').length +
    wanted.filter((item) => item.converted === null).length;

  const draw = () => {
    const current = highlightId(highlight);
    if (seen.current.length === 0 && current) {
      seen.current.push(current);
    }
    const next = drawHighlight(items, wanted, today, seen.current);
    const id = next && highlightId(next);
    if (!next || !id) {
      return;
    }
    seen.current = seen.current.length >= choices ? [id] : [...seen.current, id];
    if (!motionAllowed()) {
      setDrawn(next);
      return;
    }
    // Roleta curta: alguns títulos passam antes de parar no sorteado.
    let spins = 0;
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      spins += 1;
      if (spins >= 9) {
        window.clearInterval(timer.current);
        setRolling(null);
        setDrawn(next);
        return;
      }
      const flash = drawHighlight(items, wanted, today, []);
      setRolling(flash ? content(flash).title : null);
    }, 65);
  };
  return (
    <div className="festa-neve festa-neve-fina col-span-2 lg:col-span-1">
      <div className="relative flex h-full items-center gap-3 overflow-hidden rounded-2xl border border-accent/40 bg-gradient-to-br from-accent/15 via-surface to-[#9085e9]/10 p-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-xs font-semibold text-accent">{view.label}</p>
          <div className="truncate font-display text-base">
            {rolling ? (
              <span aria-hidden="true" className="text-text/70">
                {rolling}
              </span>
            ) : (
              <Link to={view.to} className="hover:text-accent">
                {view.title}
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="truncate">{view.hint}</span>
            {choices > 1 && (
              <button
                type="button"
                disabled={rolling !== null}
                onClick={draw}
                className="shrink-0 rounded-md border border-border-strong px-1.5 py-0.5 text-text hover:border-accent hover:text-accent tap"
              >
                Sortear outro
              </button>
            )}
          </div>
        </div>
        {view.cover !== null && rolling === null && (
          <div aria-hidden="true" className="shrink-0">
            <CoverImage title={view.title} url={view.cover} className="w-10" />
          </div>
        )}
      </div>
    </div>
  );
}
