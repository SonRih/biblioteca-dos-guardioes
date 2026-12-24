import { Link } from 'react-router';

import { retroWindowOpen, retroYearFor } from '../../domain/stats/retrospective';
import { useUserClock } from '../journey/use-journey';

/** Convite do Início durante a janela do presente (15/12 a 31/01), na cor da abertura. */
export function RetrospectiveInvite() {
  const { today } = useUserClock();
  const year = retroYearFor(today);
  if (!retroWindowOpen(year, today)) {
    return null;
  }
  return (
    <Link
      to={`/retrospectiva/${String(year)}`}
      className="group relative isolate flex min-h-28 items-center overflow-hidden rounded-2xl bg-accent p-5 text-on-accent hover:bg-accent-hover sm:min-h-32 sm:px-7"
    >
      <span className="flex max-w-[60%] flex-col gap-1">
        <span className="font-display text-xl leading-tight sm:text-3xl">
          Sua retrospectiva {year}
        </span>
        <span className="text-sm font-medium sm:text-base">
          Reviva o ano e abra o presente no final.
        </span>
      </span>
      <span
        aria-hidden="true"
        className="absolute -bottom-[0.14em] right-2 -z-10 font-display text-[clamp(6rem,14vw,13rem)] leading-[0.8] tracking-[-0.06em] text-on-accent/15 transition-transform duration-300 group-hover:-translate-x-2"
      >
        {String(year).slice(2)}
      </span>
    </Link>
  );
}
