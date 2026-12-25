import { Link } from 'react-router';

import { useUserClock } from '../journey/use-journey';
import { useWardrobe } from '../progress/use-progress';
import { eventInfo, eventWhen, questEvents } from './event';

/** Convite do Início: duas semanas antes do evento e enquanto o baú dele não foi aberto. */
export function EventInvite() {
  const { today } = useUserClock();
  const soon = Date.parse(today) + 14 * 86_400_000;
  const event = questEvents(useWardrobe().data?.events ?? []).find(
    (candidate) => candidate.picked === null && Date.parse(candidate.startsOn) <= soon,
  );
  if (!event) {
    return null;
  }
  return (
    <Link
      to="/guarda-roupa"
      className="relative isolate flex min-h-32 items-end overflow-hidden rounded-2xl p-5 sm:min-h-40 sm:px-7"
    >
      <img
        src={eventInfo(event.series)?.art}
        alt=""
        className="absolute inset-0 -z-10 size-full object-cover object-[72%_50%]"
      />
      <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/40 via-45% to-transparent" />
      <span className="flex max-w-[70%] flex-col gap-1 text-white">
        <span className="font-display text-xl leading-tight sm:text-3xl">{event.name}</span>
        <span className="text-sm sm:text-base">
          {event.done >= event.needs ? 'Seu baú está pronto para abrir.' : eventWhen(event, today)}
        </span>
      </span>
    </Link>
  );
}
