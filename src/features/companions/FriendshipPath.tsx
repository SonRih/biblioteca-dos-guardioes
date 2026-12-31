import { useState } from 'react';

import {
  missingLabel,
  PARTNERSHIP_TIERS,
  partnershipLevel,
} from '../../domain/companions/partnership';
import type { Companion } from '../../domain/companions/types';
import { cn } from '../../shared/cn';
import { Pedestal } from '../characters/Pedestal';
import { Button } from '../../shared/ui/Button';
import { roomArt } from './rooms';
import { RoomTour } from './RoomTour';
import { useRoomChoice } from './use-companions';

/** O pedestal de cada nível, na ordem das faixas. */
const PEDESTALS = ['de pedra', 'de bronze', 'de aço', 'de mármore', 'de cristal'] as const;

/**
 * A amizade inteira de uma vez (26/12, ADR-126): as cinco salas, o que já foi alcançado e o que falta. Vem só da contagem de jogos
 * zerados juntos. A sala que aparece no Salão pode ser qualquer uma já alcançada.
 */
export function FriendshipPath({ companion }: { companion: Companion }) {
  const { gamesCount: games, color } = companion;
  const { shown, pending, choose } = useRoomChoice(companion);
  const [touring, setTouring] = useState(false);
  const { next, missing } = partnershipLevel(games);
  return (
    <section aria-labelledby="titulo-amizade" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-amizade" className="font-display text-xl">
            Caminho da amizade
          </h2>
          <p className="text-sm text-muted">
            {next
              ? `Cada nível muda a sala e o pedestal. Para ${next.label}, ${missingLabel(missing)}.`
              : 'Vocês chegaram ao nível mais alto.'}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setTouring(true);
          }}
        >
          Ver as salas por dentro
        </Button>
      </div>
      <RoomTour
        hero={companion}
        open={touring}
        onClose={() => {
          setTouring(false);
        }}
      />
      <ol className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {PARTNERSHIP_TIERS.map((tier, index) => {
          const reached = games >= tier.min;
          const current = reached && games < (PARTNERSHIP_TIERS[index + 1]?.min ?? Infinity);
          return (
            <li
              key={tier.label}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex overflow-hidden rounded-xl border bg-surface sm:flex-col',
                current ? 'border-accent' : 'border-border',
              )}
            >
              <img
                src={roomArt(index + 1).mini}
                alt=""
                loading="lazy"
                decoding="async"
                className={cn(
                  'aspect-[5/3] w-2/5 shrink-0 bg-background object-cover sm:w-full',
                  !reached && 'opacity-45 grayscale',
                )}
              />
              <span className="relative flex grow flex-col justify-center gap-0.5 p-3 text-sm sm:justify-start">
                <span
                  className={cn(
                    'absolute right-8 top-9 h-0 w-9 sm:top-7 2xl:right-11 2xl:top-5 2xl:w-14',
                    !reached && 'opacity-60 grayscale',
                  )}
                >
                  <Pedestal level={index + 1} color={color ?? undefined} />
                </span>
                <strong className={cn('font-semibold', current && 'text-accent')}>
                  {tier.label}
                </strong>
                <span className="text-muted">
                  {tier.min === 1 ? '1 jogo junto' : `${String(tier.min)} jogos juntos`}
                </span>
                <span className={cn(!reached && 'text-muted')}>
                  {roomArt(index + 1).name} e pedestal {PEDESTALS[index]}
                </span>
                <span className="text-muted">
                  {current ? 'Vocês estão aqui' : reached ? 'Conquistado' : 'Ainda não'}
                </span>
                {reached && games >= 3 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-1.5"
                    aria-pressed={shown === index + 1}
                    disabled={pending}
                    onClick={() => {
                      choose(index + 1);
                    }}
                  >
                    {shown === index + 1 ? 'Sala em uso' : 'Usar esta sala'}
                    <span className="sr-only">: {tier.label}</span>
                  </Button>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
