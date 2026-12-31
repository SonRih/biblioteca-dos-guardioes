import { useLayoutEffect, useRef, useState } from 'react';

import {
  missingLabel,
  PARTNERSHIP_TIERS,
  partnershipRank,
} from '../../domain/companions/partnership';
import type { Companion } from '../../domain/companions/types';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { useWardrobe } from '../progress/use-progress';
import { heroLook } from './figures';
import { partyArt, ROOMS, roomArt } from './rooms';
import { RoomScene } from './RoomScene';
import { useCompanions, useMyLook, useRoomChoice } from './use-companions';

/** O que falta para esta sala, ou se ela já é de vocês. */
function status(level: number, games: number): string {
  const missing = (PARTNERSHIP_TIERS[level - 1]?.min ?? 0) - games;
  return missing > 0 ? missingLabel(missing).replace(/^f/, 'F') : 'Já é de vocês';
}

/** A sala inteira, em tela cheia (ADR-126), e as outras quatro: as que já são da dupla e como as próximas vão ficar. */
function Tour({ hero }: { hero: Companion }) {
  const mine = useMyLook();
  const heroes = useCompanions().data ?? [];
  const wardrobe = useWardrobe().data;
  const { shown, pending, choose } = useRoomChoice(hero);
  const [level, setLevel] = useState(shown);
  const { name, holds, room } = roomArt(level);
  const reached = level <= Math.max(1, partnershipRank(hero.gamesCount));
  // No celular a sala e a lista são mais largas que a tela: a sala começa no meio, com os dois à vista, e a lista, na sala deles.
  const strip = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    if (strip.current)
      strip.current.scrollLeft = strip.current.scrollWidth * 0.47 - strip.current.clientWidth / 2;
    const own = list.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list.current && own)
      list.current.scrollLeft =
        own.offsetLeft - list.current.offsetLeft - (list.current.clientWidth - own.offsetWidth) / 2;
  }, []);
  return (
    <div className="relative isolate flex min-h-dvh flex-col justify-center gap-5 overflow-hidden bg-[#05060b] py-16 sm:gap-7">
      <img
        src={room}
        alt=""
        className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-35 blur-3xl"
      />
      <div ref={strip} className="overflow-x-auto [scrollbar-width:none]">
        <div className="relative mx-auto h-[52dvh] w-max sm:h-[min(66dvh,37vw)]">
          <RoomScene
            key={level}
            level={level}
            mine={mine}
            friend={heroLook(hero, heroes)}
            party={partyArt(wardrobe?.events)}
            decor={wardrobe?.decor ?? null}
            className={cn(
              'sala-entra relative h-full overflow-hidden sm:rounded-3xl',
              !reached && 'saturate-50',
            )}
          />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <div aria-live="polite">
            <p className="font-display text-3xl leading-tight sm:text-4xl">{name}</p>
            <p className="text-white/85">Com {holds}.</p>
          </div>
          {!reached ? (
            <p className="font-medium text-gold">{status(level, hero.gamesCount)}</p>
          ) : level === shown ? (
            <p className="font-medium text-accent">É a sala de vocês agora</p>
          ) : (
            <Button
              loading={pending}
              onClick={() => {
                choose(level);
              }}
            >
              Usar esta sala
            </Button>
          )}
        </div>
        <ol
          ref={list}
          aria-label="As cinco salas"
          className="flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-5"
        >
          {ROOMS.map((item, index) => {
            const own = index + 1;
            const open = own <= Math.max(1, partnershipRank(hero.gamesCount));
            return (
              <li key={item.name} className="w-36 shrink-0 sm:w-auto">
                <button
                  type="button"
                  aria-pressed={own === level}
                  className={cn(
                    'flex size-full flex-col overflow-hidden rounded-xl border bg-black/50 text-left text-sm',
                    own === level ? 'border-accent' : 'border-white/20 hover:border-white/60',
                  )}
                  onClick={() => {
                    setLevel(own);
                  }}
                >
                  <img
                    src={item.mini}
                    alt=""
                    className={cn(
                      'aspect-[2/1] w-full object-cover',
                      !open && 'opacity-55 grayscale',
                    )}
                  />
                  <span className="flex flex-col p-2.5">
                    <span className="font-medium">{item.name}</span>
                    <span className={open ? 'text-white/75' : 'text-gold'}>
                      {status(own, hero.gamesCount)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export function RoomTour({
  hero,
  open,
  onClose,
}: {
  hero: Companion;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog stage open={open} title={`A sala de vocês: você e ${hero.name}`} onClose={onClose}>
      <Tour hero={hero} />
    </Dialog>
  );
}
