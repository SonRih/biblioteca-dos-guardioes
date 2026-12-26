import { Link } from 'react-router';

import { Envelope } from './Envelope';
import { useCardNews } from './use-cards';

/** Envelopes por abrir, no Início e em Minhas cartas (ADR-102). */
export function CardsWaiting() {
  const news = useCardNews() ?? [];
  const [first] = news;
  if (!first) return null;
  const evolved = first.before !== null;
  return (
    <Link
      to="/cartas/abrir"
      className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-[#c58aff]/60 bg-[radial-gradient(circle_at_12%_50%,rgb(176_88_205/0.42),transparent_48%),linear-gradient(100deg,#241129,#141117_70%)] px-4 py-2 text-white transition-colors hover:border-[#c58aff] sm:gap-8 sm:px-8"
    >
      <Envelope idle className="-mt-11 w-28 shrink-0 sm:-mt-17 sm:w-44" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display text-xl leading-tight sm:text-3xl">
          {news.length > 1
            ? `${String(news.length)} cartas para abrir`
            : evolved
              ? 'Uma carta sua evoluiu'
              : 'Você ganhou uma carta'}
        </span>
        <span className="line-clamp-2 text-sm text-white/85 sm:text-lg">
          {first.card.hall.title}
          {news.length > 1 && ' e outras'}
        </span>
      </span>
      <span className="hidden h-11 shrink-0 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent group-hover:bg-accent-hover sm:inline-flex">
        Abrir
      </span>
    </Link>
  );
}
