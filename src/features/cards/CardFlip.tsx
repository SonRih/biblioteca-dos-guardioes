import { useState, type ReactNode } from 'react';

import type { GameCard } from '../../domain/cards/cards';
import { formatGameRating, formatRating } from '../../domain/library/rating';
import { cn } from '../../shared/cn';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { CharacterFigure } from '../characters/CharacterFigure';
import { heroLook } from '../companions/figures';
import { useCompanions } from '../companions/use-companions';
import { participantLabel, PLAY_MODE_LABELS } from '../journey/labels';
import { useJourney } from '../journey/use-journey';
import { CardShell, GameCardFace } from './CardFace';

/** Quem zerou junto em qualquer conclusão, com o personagem de quem é do Salão. */
function Party({ userGameId }: { userGameId: string }) {
  const journey = useJourney(userGameId);
  const heroes = useCompanions().data ?? [];
  const names = [
    ...new Set(
      (journey.data?.completions ?? []).flatMap((item) => item.participants.map(participantLabel)),
    ),
  ];
  if (names.length === 0) return null;
  return (
    <span className="flex flex-wrap items-end gap-[2cqw]">
      {names.slice(0, 4).map((name) => {
        const hero = heroes.find((item) => item.name === name || item.nickname === name);
        return (
          <span key={name} className="flex w-[19cqw] flex-col items-center text-center">
            {hero && (
              <CharacterFigure
                look={heroLook(hero, heroes)}
                pose="rosto"
                scale={0.5}
                className="w-full"
              />
            )}
            <span className="max-w-full truncate text-[4.6cqw]">{name}</span>
          </span>
        );
      })}
      {names.length > 4 && <span className="text-[4.6cqw]">e mais {names.length - 4}</span>}
    </span>
  );
}

/** O verso: a jornada com o jogo, escrita por cima de uma captura da pessoa ou da capa. */
function CardBack({ card }: { card: GameCard }) {
  const { hall } = card;
  // Sem captura, a própria capa abre o verso.
  const photo = hall.highlight?.thumbUrl ?? hall.coverUrl;
  const facts: [string, string][] = [
    ['Zerado', hall.count === 1 ? '1 vez' : `${String(hall.count)} vezes`],
    ...(hall.rating !== null
      ? [
          [
            'Sua nota',
            hall.masterpiece ? formatGameRating(10, true) : formatRating(hall.rating),
          ] as [string, string],
        ]
      : []),
    ...(hall.lastDurationSeconds
      ? [['Tempo', formatDuration(hall.lastDurationSeconds)] as [string, string]]
      : []),
    [hall.count > 1 ? 'Primeira vez' : 'Quando', formatPartialDate(hall.first)],
    ...(hall.count > 1 ? [['Última vez', formatPartialDate(hall.last)] as [string, string]] : []),
    ['Modo', hall.modes.map((mode) => PLAY_MODE_LABELS[mode]).join(', ')],
  ];
  return (
    <CardShell
      rarity={card.rarity}
      level={card.level}
      art={
        <>
          {hall.coverUrl && (
            <img
              src={hall.coverUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 size-full scale-125 object-cover opacity-45 blur-xl"
            />
          )}
          {photo && (
            <img
              src={photo}
              alt={hall.highlight ? (hall.highlight.caption ?? `Captura de ${hall.title}`) : ''}
              className="absolute inset-x-0 top-0 aspect-video w-full object-cover object-[50%_25%] [mask-image:linear-gradient(black_72%,transparent)]"
            />
          )}
        </>
      }
    >
      <span
        className={cn(
          'absolute inset-0 flex flex-col gap-[3.5cqw] bg-black/45 px-[7cqw] pb-[6cqw] text-left text-white',
          photo ? 'pt-[52cqw]' : 'pt-[8cqw]',
        )}
      >
        <span className="line-clamp-2 font-display text-[8cqw] leading-[1.05]">{hall.title}</span>
        <dl className="grid grid-cols-2 gap-x-[4cqw] gap-y-[2.4cqw]">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="game-card-ink text-[4.4cqw] leading-tight">{label}</dt>
              <dd className="font-display text-[5.8cqw] leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
        <span className="mt-auto">
          <Party userGameId={hall.userGameId} />
        </span>
      </span>
    </CardShell>
  );
}

/** A carta de perto: vira ao toque. A face escondida sai da leitura e do teclado. */
export function CardFlip({ card, className }: { card: GameCard; className?: string }) {
  const [back, setBack] = useState(false);
  const face = (hidden: boolean, turned: boolean, children: ReactNode) => (
    <span
      aria-hidden={hidden}
      className={cn(
        'block [backface-visibility:hidden]',
        turned && 'absolute inset-0 [transform:rotateY(180deg)]',
      )}
    >
      {children}
    </span>
  );
  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      <button
        type="button"
        aria-pressed={back}
        aria-label={back ? 'Ver a frente da carta' : 'Ver o verso da carta'}
        onClick={() => {
          setBack((now) => !now);
        }}
        className="block w-full rounded-2xl [perspective:1400px]"
      >
        <span
          className={cn(
            'relative block transition-transform duration-700 ease-[cubic-bezier(0.3,1.2,0.4,1)] [transform-style:preserve-3d]',
            back && '[transform:rotateY(180deg)]',
          )}
        >
          {face(back, false, <GameCardFace card={card} />)}
          {face(!back, true, <CardBack card={card} />)}
        </span>
      </button>
      <p aria-hidden="true" className="text-sm text-muted">
        Toque na carta para virar
      </p>
    </div>
  );
}
