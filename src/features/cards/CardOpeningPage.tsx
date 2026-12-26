import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { RARITY_LABELS, type GameCard } from '../../domain/cards/cards';
import type { CardNews } from '../../domain/cards/news';
import { cn } from '../../shared/cn';
import { Burst } from '../../shared/fx/Effects';
import { EffectsControls } from '../../shared/fx/EffectsControls';
import { useLiveEffects } from '../../shared/fx/prefs';
import { playItem, playOpening, playShake } from '../../shared/fx/sound';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Spinner } from '../../shared/ui/Spinner';
import { ShowcaseControl } from './CardDetail';
import { GameCardFace } from './CardFace';
import { Envelope } from './Envelope';
import { useCardNews, useMarkCardsSeen } from './use-cards';

const RAYS: Record<GameCard['rarity'], { ray: string; colors: string[] }> = {
  COMUM: { ray: 'rgb(200 206 220 / 0.12)', colors: ['#c9cfdb', '#ffffff', '#8a8f9c'] },
  RARA: { ray: 'rgb(111 180 255 / 0.18)', colors: ['#6fb4ff', '#ffffff', '#2f7bea'] },
  EPICA: { ray: 'rgb(197 138 255 / 0.2)', colors: ['#c58aff', '#ff7ad9', '#ffffff'] },
  LENDARIA: {
    ray: 'rgb(255 214 140 / 0.24)',
    colors: ['#ffdc8a', '#f0a63a', '#ffffff', '#ff7a3a'],
  },
};

/** "Rara para Épica" e "nível 1 para 2": só o que mudou. */
function changes({ card, before }: CardNews): string {
  if (!before) return '';
  const parts = [
    before.rarity !== card.rarity &&
      `De ${RARITY_LABELS[before.rarity].one.toLowerCase()} para ${RARITY_LABELS[card.rarity].one.toLowerCase()}`,
    before.level !== card.level &&
      `moldura do nível ${String(before.level)} para o ${String(card.level)}`,
  ].filter(Boolean);
  const text = parts.length > 0 ? parts.join(', ') : `Zerado ${String(card.hall.count)} vezes`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

type Step = 'sealed' | 'opening' | 'out';

function One({
  item,
  index,
  left,
  onOpened,
  onNext,
}: {
  item: CardNews;
  index: number;
  left: number;
  onOpened: () => void;
  onNext: () => void;
}) {
  const { card, before } = item;
  const [step, setStep] = useState<Step>('sealed');
  const live = useLiveEffects();
  const timer = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  const open = () => {
    if (step !== 'sealed') return;
    onOpened();
    if (!live) {
      setStep('out');
      return;
    }
    playShake();
    setStep('opening');
    timer.current = window.setTimeout(() => {
      setStep('out');
      playOpening();
      if (before)
        timer.current = window.setTimeout(() => {
          playItem(index + 4);
        }, 1300);
    }, 1050);
  };
  const { ray, colors } = RAYS[card.rarity];
  return (
    <div className="relative m-auto flex w-full max-w-5xl flex-col items-center gap-6 text-center">
      {step !== 'out' ? (
        <>
          <h1 className="font-display text-3xl text-balance sm:text-5xl">
            {before ? 'Uma carta sua evoluiu' : 'Você ganhou uma carta'}
          </h1>
          <button
            type="button"
            aria-label="Abrir o envelope"
            disabled={step === 'opening'}
            onClick={open}
            className="rounded-3xl"
          >
            <Envelope
              open={step === 'opening'}
              idle={step === 'sealed'}
              className="w-[min(86vw,56vh)]"
            >
              <GameCardFace card={before ?? card} />
            </Envelope>
          </button>
          <Button
            className={cn('h-12 px-8 text-lg', step === 'opening' && 'invisible')}
            onClick={open}
          >
            Abrir
          </Button>
        </>
      ) : (
        <>
          <div
            aria-hidden="true"
            style={{ '--ray': ray } as React.CSSProperties}
            className="gift-rays pointer-events-none absolute left-1/2 top-[38%] -z-10 size-[150vmax] -translate-x-1/2 -translate-y-1/2 rounded-full"
          />
          <div className="relative w-[min(64vw,38vh)]">
            {before && (
              <div aria-hidden="true" className="card-old absolute inset-0">
                <GameCardFace card={before} />
              </div>
            )}
            <div className={before ? 'card-new' : 'gift-rise'}>
              <GameCardFace card={card} />
            </div>
          </div>
          <div aria-live="polite" className="flex flex-col gap-1">
            <h1 className="font-display text-3xl text-balance sm:text-5xl">{card.hall.title}</h1>
            <p className="text-lg">
              {before
                ? changes(item)
                : `Carta nº ${String(card.number)}, ${RARITY_LABELS[card.rarity].one.toLowerCase()}. ${card.reasons[0] ?? 'Seu primeiro final neste jogo'}.`}
            </p>
          </div>
          <div className="flex flex-col items-center gap-4">
            {left > 0 ? (
              <Button className="h-12 px-6" onClick={onNext}>
                Próximo envelope ({left})
              </Button>
            ) : (
              <Link
                to="/cartas"
                className="inline-flex h-12 items-center rounded-md bg-accent px-6 font-medium text-on-accent hover:bg-accent-hover"
              >
                Ver o álbum
              </Link>
            )}
            <div className="[&>div]:items-center [&_button]:self-center">
              <ShowcaseControl userGameId={card.hall.userGameId} />
            </div>
          </div>
          <Burst key={card.hall.userGameId} colors={colors} from={[0.5, 0.42]} />
        </>
      )}
    </div>
  );
}

function Opening({ news }: { news: CardNews[] }) {
  // A fila é a de quando a página abriu: abrir uma carta a tira da lista, mas não da tela.
  const [queue] = useState(news);
  const [index, setIndex] = useState(0);
  const mark = useMarkCardsSeen();
  const navigate = useNavigate();
  const item = queue[index];
  if (!item) return null;
  const left = queue.length - index - 1;
  return (
    <>
      <One
        key={item.card.hall.userGameId}
        item={item}
        index={index}
        left={left}
        onOpened={() => {
          mark.mutate([item.card.hall.userGameId]);
        }}
        onNext={() => {
          setIndex((now) => now + 1);
        }}
      />
      {left > 1 && (
        <button
          type="button"
          className="mx-auto mt-6 h-11 px-4 text-white/85 underline underline-offset-4"
          onClick={() => {
            mark.mutate(queue.slice(index).map(({ card }) => card.hall.userGameId));
            void navigate('/cartas?ordem=recentes');
          }}
        >
          Abrir todas de uma vez
        </button>
      )}
    </>
  );
}

/** Abertura das cartas novas em tela cheia (ADR-102). `?jogo=` põe a carta daquele jogo na frente. */
export function CardOpeningPage() {
  const news = useCardNews();
  const game = useSearchParams()[0].get('jogo');
  useEffect(() => {
    document.title = 'Cartas novas — Biblioteca dos Guardiões';
  }, []);
  const [started, setStarted] = useState<CardNews[] | null>(null);
  if (started === null && news && news.length > 0) {
    setStarted(
      [...news].sort(
        (a, b) => Number(b.card.hall.userGameId === game) - Number(a.card.hall.userGameId === game),
      ),
    );
  }
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_at_50%_38%,#4a2358,#1a0d20_55%,#0c0a0f)] px-4 pb-8 pt-4 text-white sm:px-8">
      <div className="z-10 mb-4 flex items-center justify-between">
        <EffectsControls />
        <Link
          to="/cartas"
          aria-label="Fechar"
          className="flex size-11 items-center justify-center rounded-full text-3xl leading-none"
        >
          ×
        </Link>
      </div>
      {started ? (
        <Opening news={started} />
      ) : news ? (
        <div className="m-auto">
          <EmptyState
            title="Nenhum envelope por abrir"
            description="Quando você registrar uma conclusão, a carta chega aqui."
            action={
              <Link to="/cartas" className="text-accent hover:underline">
                Ver o álbum
              </Link>
            }
          />
        </div>
      ) : (
        <div className="m-auto">
          <Spinner label="Procurando cartas novas" className="size-8" />
        </div>
      )}
    </main>
  );
}
