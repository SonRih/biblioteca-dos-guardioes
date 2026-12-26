import { useState } from 'react';
import { Link } from 'react-router';

import type { CardSet, SetSlot } from '../../domain/cards/sets';
import escudo from '../../shared/arte/escudo.webp';
import trofeu from '../../shared/arte/trofeu.webp';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { CardShell } from './CardFace';
import { useCardSets } from './use-cards';

const FIRST = 6;

const progressText = ({ done, goal, tier }: CardSet) =>
  goal === null
    ? 'Página de ouro'
    : `${String(done)} de ${String(goal)}${tier ? ' para o ouro' : ''}`;

/** A carta do conjunto: quatro capas dele, com o troféu ou o escudo quando a página fecha. */
function SetFace({ set }: { set: CardSet }) {
  const covers = [...set.slots].sort((a, b) => Number(b.done) - Number(a.done)).slice(0, 4);
  return (
    <CardShell
      rarity={set.tier === 'OURO' ? 'ANO' : set.tier === 'PRATA' ? 'PRATA' : 'ABERTA'}
      level={set.tier === 'OURO' ? 3 : 1}
      art={
        <span className={cn('absolute inset-0 grid grid-cols-2', !set.tier && 'opacity-60')}>
          {covers.map((slot, index) => (
            <span key={index} className="relative overflow-hidden bg-[#1d1d24]">
              {slot.coverUrl && (
                <img
                  src={slot.coverUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className={cn(
                    'absolute inset-0 size-full object-cover',
                    !slot.done && 'opacity-35 grayscale',
                  )}
                />
              )}
            </span>
          ))}
        </span>
      }
    >
      {set.tier && (
        <img
          src={set.tier === 'OURO' ? trofeu : escudo}
          alt=""
          className="absolute inset-x-[16cqw] top-[24cqw] w-[68cqw] drop-shadow-[0_6px_14px_rgb(0_0_0/0.85)]"
        />
      )}
      <span className="absolute inset-x-[6cqw] bottom-[5cqw] flex flex-col gap-[1cqw] text-left text-white">
        <span className="line-clamp-2 font-display text-[8.5cqw] leading-[1.1] text-balance">
          {set.name}
        </span>
        <span className="flex items-baseline justify-between gap-2 text-[max(0.6875rem,5.8cqw)] leading-tight">
          <span className="game-card-ink font-semibold">
            {set.kind === 'FRANQUIA' ? 'Franquia' : 'Gênero'}
          </span>
          <span className="text-white/80">
            {set.goal === null ? 'Completa' : `${String(set.done)} de ${String(set.goal)}`}
          </span>
        </span>
        {set.goal !== null && (
          <span aria-hidden="true" className="h-[2cqw] overflow-hidden rounded-full bg-white/20">
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${String(Math.min(100, (set.done / set.goal) * 100))}%` }}
            />
          </span>
        )}
      </span>
    </CardShell>
  );
}

function Pocket({ slot }: { slot: SetSlot }) {
  const cover = slot.title ? (
    <CoverImage
      bare
      title={slot.title}
      url={slot.coverUrl}
      className={cn('rounded-md', !slot.done && 'opacity-35 grayscale')}
    />
  ) : (
    <span className="block aspect-[3/4] rounded-md border border-dashed border-border-strong" />
  );
  return (
    <li title={slot.title || undefined}>
      {slot.userGameId ? (
        <Link
          to={`/biblioteca/jogo/${slot.userGameId}`}
          aria-label={`${slot.title}${slot.done ? '' : ', falta zerar'}`}
          className="block rounded-md"
        >
          {cover}
        </Link>
      ) : (
        <>
          {cover}
          <span className="sr-only">
            {slot.title ? `${slot.title}, fora da biblioteca` : 'Espaço vazio'}
          </span>
        </>
      )}
    </li>
  );
}

const RULES = {
  FRANQUIA: 'Prata: zerar todos os que você tem, a partir de dois. Ouro: zerar a franquia inteira.',
  GENERO: 'Prata: 9 jogos zerados do gênero. Ouro: 27.',
};

/** Páginas do álbum por franquia e gênero (ADR-102). Tocar abre a página, com os bolsos vazios à vista. */
export function CardSets({ grid }: { grid: string }) {
  const sets = useCardSets();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<CardSet | null>(null);
  if (sets.length === 0) return null;
  const closed = sets.filter((set) => set.tier).length;
  return (
    <section aria-labelledby="titulo-conjuntos" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-conjuntos" className="font-display text-2xl">
          Conjuntos
        </h2>
        <p className="text-muted">
          Feche a página de uma franquia ou de um gênero e ganhe a carta dela.{' '}
          {closed > 0 && `Você já tem ${String(closed)}.`}
        </p>
      </div>
      <ul className={grid}>
        {(all ? sets : sets.slice(0, FIRST)).map((set) => (
          <li key={set.key}>
            <button
              type="button"
              onClick={() => {
                setOpen(set);
              }}
              className="block w-full rounded-2xl p-1"
            >
              <SetFace set={set} />
            </button>
          </li>
        ))}
      </ul>
      {sets.length > FIRST && (
        <Button
          variant="secondary"
          className="self-start"
          aria-expanded={all}
          onClick={() => {
            setAll((now) => !now);
          }}
        >
          {all ? 'Mostrar menos' : `Ver os ${String(sets.length)} conjuntos`}
        </Button>
      )}
      <Dialog
        open={open !== null}
        onClose={() => {
          setOpen(null);
        }}
        title={open?.name ?? ''}
        description={open ? `${progressText(open)}. ${RULES[open.kind]}` : ''}
        className="max-w-3xl"
      >
        {open && (
          <ul
            aria-label={`Jogos de ${open.name}`}
            className="grid grid-cols-3 gap-3 rounded-xl bg-black/30 p-4 sm:grid-cols-5"
          >
            {open.slots.map((slot, index) => (
              <Pocket key={`${slot.title}-${String(index)}`} slot={slot} />
            ))}
          </ul>
        )}
      </Dialog>
    </section>
  );
}
