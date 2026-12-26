import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';

import { cn } from '../../shared/cn';
import { useShareImage } from '../../shared/share/use-share-image';
import { useToast } from '../../shared/ui/toast-context';
import {
  availableCards,
  CARD_HEIGHT,
  CARD_LABELS,
  CARD_WIDTH,
  describeCard,
  renderCard,
  type CardData,
  type CardKind,
} from './share-card';

/** Os cartões do ano, prontos para guardar ou mandar. A imagem é feita aqui e não sai sozinha. */
export function ShareScene({ data }: { data: CardData }) {
  const toast = useToast();
  const cards = availableCards(data);
  const [kind, setKind] = useState<CardKind>('resumo');
  const view = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<CardKind | null>(null);

  useEffect(() => {
    let current = true;
    renderCard(kind, data)
      .then((card) => {
        const ctx = view.current?.getContext('2d');
        if (!current || !card || !ctx) return;
        ctx.drawImage(card, 0, 0);
        setReady(kind);
      })
      .catch(() => {
        if (current) toast.show({ tone: 'error', title: 'Não foi possível montar este cartão.' });
      });
    return () => {
      current = false;
    };
  }, [kind, data, toast]);

  const name = `retrospectiva-${String(data.retro.recap.year)}-${kind}.png`;

  return (
    <div className="m-auto grid w-full max-w-5xl items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
      <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:gap-6 lg:text-left">
        <h1 className="font-display text-2xl leading-tight text-balance sm:text-4xl lg:text-5xl">
          Leve o seu ano com você
        </h1>
        <div
          role="group"
          aria-label="Escolher o cartão"
          className="flex flex-wrap justify-center gap-2 lg:justify-start"
        >
          {cards.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={kind === option}
              onClick={() => {
                setKind(option);
              }}
              className={cn(
                'h-10 rounded-full border-2 px-4 text-sm font-semibold focus-visible:outline-current sm:text-base',
                kind === option
                  ? 'border-[#ffb84d] bg-[#ffb84d] text-[#1a1204]'
                  : 'border-current/40',
              )}
            >
              {CARD_LABELS[option]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-3 max-lg:hidden">
          <Actions view={view} name={name} ready={ready === kind} />
        </div>
        <p className="max-w-sm text-sm opacity-80 max-lg:hidden">
          A imagem é feita no seu aparelho. Ela só sai daqui se você baixar ou compartilhar.
        </p>
        <Link to="/cartas" className="font-semibold underline underline-offset-4">
          Ver minhas cartas
        </Link>
      </div>
      <div className="flex flex-col items-center gap-4">
        <canvas
          ref={view}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          role="img"
          aria-label={describeCard(kind, data)}
          className={cn(
            'retro-deal h-[min(46vh,110vw)] w-auto rounded-2xl bg-black/30 shadow-[0_40px_80px_-20px_rgb(0_0_0/0.8)] transition-opacity duration-200 lg:h-[min(66vh,46rem)]',
            ready !== kind && 'opacity-40',
          )}
        />
        <div className="flex flex-wrap justify-center gap-3 lg:hidden">
          <Actions view={view} name={name} ready={ready === kind} />
        </div>
      </div>
    </div>
  );
}

function Actions({
  view,
  name,
  ready,
}: {
  view: RefObject<HTMLCanvasElement | null>;
  name: string;
  ready: boolean;
}) {
  const { shareable, save } = useShareImage(view, name);
  const style =
    'h-11 rounded-full px-5 font-semibold focus-visible:outline-current disabled:opacity-50';
  return (
    <>
      <button
        type="button"
        disabled={!ready}
        onClick={() => void save(false)}
        className={cn(style, 'bg-white text-[#2b1145]')}
      >
        Baixar imagem
      </button>
      {shareable && (
        <button
          type="button"
          disabled={!ready}
          onClick={() => void save(true)}
          className={cn(style, 'border-2 border-current')}
        >
          Compartilhar
        </button>
      )}
    </>
  );
}
