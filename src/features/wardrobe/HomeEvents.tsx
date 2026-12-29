import { Link } from 'react-router';

import {
  questLabel,
  questTitle,
  skinPiece,
  displaySkin,
  type GameEvent,
} from '../../domain/wardrobe/wardrobe';
import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { CharacterFigure } from '../characters/CharacterFigure';
import { useMyLook } from '../companions/use-companions';
import { useUserClock } from '../journey/use-journey';
import { useWardrobe } from '../progress/use-progress';
import { eventInfo, eventWhen, questEvents } from './event';

function EventCard({
  event,
  look,
  wide,
}: {
  event: GameEvent;
  look: CharacterLook;
  wide: boolean;
}) {
  const { today } = useUserClock();
  const ready = event.open && event.done >= event.needs;
  const skin = event.prizes.map((prize) => skinPiece(prize.assetRef)).find(Boolean);
  return (
    <Link
      to={`/guarda-roupa#${event.key}`}
      className="group relative isolate flex min-h-64 overflow-hidden rounded-2xl border border-accent/50 text-white transition-colors hover:border-accent sm:min-h-72"
    >
      <img
        src={eventInfo(event.series)?.art}
        alt=""
        className="absolute inset-0 -z-10 size-full object-cover object-[72%_50%]"
      />
      <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/65 via-45% to-black/5" />
      <span className="flex min-w-0 max-w-[27rem] flex-1 flex-col justify-center gap-3 p-5 sm:p-7">
        <span>
          <span className="block font-display text-2xl leading-tight sm:text-3xl">
            {event.name}
          </span>
          <span className="text-[#ffd9a0]">
            {event.open
              ? eventWhen(event, today)
              : `Está chegando: ${eventWhen(event, today).toLowerCase()}`}
          </span>
        </span>
        <span className="mb-1 flex flex-col gap-1.5 text-sm">
          {event.quests.map((quest) => (
            <span key={quest.key} className="flex items-baseline gap-3">
              <span className="min-w-0 flex-1">
                {questTitle(quest)}
                <span className={cn(questTitle(quest) && 'block text-xs text-white/75')}>
                  {questLabel(quest)}
                </span>
              </span>
              <span className={cn('shrink-0 tabular-nums', quest.done && 'text-emerald-300')}>
                {quest.done
                  ? 'Feito'
                  : `${String(Math.min(quest.value, quest.target))} de ${String(quest.target)}`}
              </span>
            </span>
          ))}
        </span>
        <span className="inline-flex h-10 items-center self-start rounded-md bg-accent px-4 font-medium text-on-accent group-hover:bg-accent-hover">
          {ready ? 'Abrir o baú' : 'Ver missões e prêmios'}
        </span>
      </span>
      {skin && (
        <span
          aria-hidden="true"
          className={cn(
            'mb-3 ml-auto mr-[6%] hidden w-44 shrink-0 self-end drop-shadow-[0_14px_18px_rgb(0_0_0/0.6)] sm:block',
            wide && 'lg:mr-[12%] lg:w-52',
          )}
        >
          <CharacterFigure look={displaySkin(look, skin)} className="w-full" />
        </span>
      )}
    </Link>
  );
}

/**
 * Festas no Início (ADR-101): aparecem uma semana antes de começar e ficam até o baú ser aberto, com as
 * missões à vista. Quem decide o que já foi anunciado é o servidor.
 */
export function HomeEvents() {
  const look = useMyLook();
  const events = questEvents(useWardrobe().data?.events ?? []).filter(
    (event) => event.picked === null,
  );
  if (events.length === 0) {
    return null;
  }
  return (
    <section
      aria-label="Festas"
      className={cn('grid gap-4', events.length > 1 && 'xl:grid-cols-2')}
    >
      {events.map((event) => (
        <EventCard key={event.key} event={event} look={look} wide={events.length === 1} />
      ))}
    </section>
  );
}
