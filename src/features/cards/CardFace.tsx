import type { PointerEvent, ReactNode } from 'react';

import {
  RARITY_LABELS,
  type CardLevel,
  type GameCard,
  type Rarity,
  type YearCard,
} from '../../domain/cards/cards';
import type { CharacterLook } from '../../domain/characters/look';
import { formatGameRating, formatRating } from '../../domain/library/rating';
import type { PartialDate } from '../../domain/library/types';
import { cn } from '../../shared/cn';
import { motionAllowed } from '../../shared/motion';
import { CharacterFigure } from '../characters/CharacterFigure';
import { keepsakeArt } from '../gifts/gift-art';

/** A carta se inclina para o ponteiro, e o brilho das mais raras corre junto. */
function follow(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || !motionAllowed()) {
    return;
  }
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  const { style } = event.currentTarget;
  style.setProperty('--px', String(x));
  style.setProperty('--py', String(y));
  style.setProperty('--rx', `${String((0.5 - y) * 14)}deg`);
  style.setProperty('--ry', `${String((x - 0.5) * 16)}deg`);
}
function release(event: PointerEvent<HTMLElement>) {
  for (const name of ['--px', '--py', '--rx', '--ry']) {
    event.currentTarget.style.removeProperty(name);
  }
}

/** O corpo da carta: moldura da raridade, arte inteira e a faixa de baixo. */
export function CardShell({
  rarity,
  level = 1,
  art,
  className,
  children,
}: {
  rarity: Rarity | 'ANO' | 'UNICA' | 'PRATA' | 'ABERTA';
  /** Nível da moldura (ADR-102): enfeites nos cantos, fio de ouro e, no 4, luz correndo. */
  level?: CardLevel;
  art: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      data-raridade={rarity}
      data-nivel={level}
      onPointerMove={follow}
      onPointerLeave={release}
      className={cn('game-card', className)}
    >
      <span className="game-card-inner">
        {art}
        <span className="game-card-shine" />
        <span className="absolute inset-0 bg-gradient-to-t from-black via-black/55 via-35% to-transparent to-65%" />
        {children}
      </span>
      {level > 1 && <span className="game-card-frame" />}
    </span>
  );
}

function Cover({ title, url }: { title: string; url: string | null }) {
  return url ? (
    <img
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className="absolute inset-0 size-full object-cover"
    />
  ) : (
    <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#3a2f4d] to-[#15151a] p-4 text-center font-display text-2xl text-white/70">
      {title}
    </span>
  );
}

/** "09/2024", "2024" ou "sem data": na carta pequena a data por extenso não cabe. */
function shortDate({ date, precision }: PartialDate): string {
  if (!date) return 'sem data';
  return precision === 'YEAR' ? date.slice(0, 4) : `${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

/** Frente da carta de um jogo. Os textos crescem com a carta (`cqw`). */
export function GameCardFace({
  card,
  numbered = true,
  className,
}: {
  card: GameCard;
  /** Número e data do álbum; no perfil, a carta é menor e vai sem os dois. */
  numbered?: boolean;
  className?: string;
}) {
  const { hall } = card;
  return (
    <CardShell
      rarity={card.rarity}
      level={card.level}
      className={className ?? ''}
      art={<Cover title={hall.title} url={hall.coverUrl} />}
    >
      {numbered && (
        <span className="absolute top-[4cqw] left-[4cqw] rounded-full bg-black/70 px-[3cqw] py-[1cqw] text-[max(0.6875rem,5.5cqw)] leading-tight text-white tabular-nums">
          Nº {card.number}
        </span>
      )}
      {hall.rating !== null && (
        <span className="game-card-gem absolute top-[3cqw] right-[3cqw] grid size-[19cqw] place-items-center font-display text-[8cqw]">
          <span className="sr-only">nota </span>
          {hall.masterpiece ? formatGameRating(10, true) : formatRating(hall.rating)}
        </span>
      )}
      <span className="absolute inset-x-[6cqw] bottom-[5cqw] flex flex-col gap-[1cqw] text-left text-white">
        <span className="line-clamp-2 font-display text-[8.5cqw] leading-[1.1] text-balance">
          {hall.title}
        </span>
        <span className="flex items-baseline justify-between gap-2 text-[max(0.6875rem,5.8cqw)] leading-tight">
          <span className="game-card-ink font-semibold">
            {RARITY_LABELS[card.rarity].one}
            {card.level > 1 && <> nível {card.level}</>}
          </span>
          {numbered && <span className="truncate text-white/80">{shortDate(hall.first)}</span>}
        </span>
      </span>
    </CardShell>
  );
}

/** Cartão de festa no álbum (ADR-101): a frente é a cena dele; o texto se lê ao abrir. */
export function KeepsakeFace({ assetRef, className }: { assetRef: string; className?: string }) {
  const art = keepsakeArt(assetRef);
  if (!art) return null;
  return (
    <CardShell
      rarity="UNICA"
      className={className ?? ''}
      art={
        <img
          src={art.scene}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover object-[50%_38%]"
        />
      }
    >
      <span className="absolute inset-x-[6cqw] bottom-[5cqw] flex flex-col gap-[1cqw] text-left text-white">
        <span className="font-display text-[8.5cqw] leading-[1.1] text-balance">
          Cartão de Natal
        </span>
        <span className="flex items-baseline justify-between gap-2 text-[max(0.6875rem,5.8cqw)] leading-tight">
          <span className="game-card-ink font-semibold">Edição única</span>
          <span className="text-white/80">{art.card.year}</span>
        </span>
      </span>
    </CardShell>
  );
}

/** Carta do ano: o personagem do jogador na frente do melhor jogo daquele ano. */
export function YearCardFace({
  card,
  name,
  look,
  className,
}: {
  card: YearCard;
  name: string;
  look: CharacterLook;
  className?: string;
}) {
  return (
    <CardShell
      rarity="ANO"
      className={className ?? ''}
      art={<Cover title={card.best.title} url={card.best.coverUrl} />}
    >
      <CharacterFigure look={look} className="absolute bottom-[24cqw] left-[12cqw] w-[76cqw]" />
      <span className="absolute inset-x-0 bottom-0 h-[52cqw] bg-gradient-to-t from-black via-black/80 via-45% to-transparent" />
      <span className="game-card-ink absolute top-[4cqw] left-[6cqw] font-display text-[13cqw] leading-none [text-shadow:0_2px_8px_rgb(0_0_0/0.8)]">
        {card.year}
      </span>
      <span className="absolute inset-x-[6cqw] bottom-[5cqw] flex flex-col text-left text-white">
        <span className="line-clamp-1 font-display text-[9cqw] leading-tight">{name}</span>
        <span className="text-[max(0.6875rem,5.8cqw)] leading-tight">
          {card.games === 1 ? '1 jogo zerado' : `${String(card.games)} jogos zerados`}
        </span>
        <span className="line-clamp-1 text-[max(0.6875rem,5.8cqw)] leading-tight text-white/80">
          Jogo do ano: {card.best.title}
        </span>
      </span>
    </CardShell>
  );
}
