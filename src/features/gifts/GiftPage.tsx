import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';

import { openGifts, type GameEvent, type WardrobeItem } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { formatDayMonth } from '../../shared/format';
import { Lights, Particles, ShowCanvas } from '../../shared/fx/Effects';
import { EffectsControls } from '../../shared/fx/EffectsControls';
import { useLiveEffects } from '../../shared/fx/prefs';
import { blast, charge, comet } from '../../shared/fx/show';
import { playCharge, playItem, playMusic, playOpening, stopMusic } from '../../shared/fx/sound';
import { useShow } from '../../shared/fx/use-show';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Spinner } from '../../shared/ui/Spinner';
import { useClaimGift, useWardrobe } from '../progress/use-progress';
import { Arrival, OpenButton, ReviewButton } from './Arrival';
import { giftArt, type GiftArt } from './gift-art';
import { GiftBox } from './GiftBox';
import { inOrder, prizeLight } from './items';
import { Together } from './Together';
import { Unboxing } from './Unboxing';
import { useGiftOwner } from './use-gift';

type Step =
  | { at: 'closed' }
  | { at: 'charging' }
  | { at: 'opening' }
  | { at: 'item'; index: number }
  | { at: 'done' };

const FOCUS_SCENE = 'absolute inset-0 size-full object-cover object-[50%_42%]';
/** A luz entra na caixa por este tempo; depois a tampa voa e, em seguida, sai o primeiro item. Em milissegundos. */
const [CHARGE, BLAST] = [1700, 900];

/** A cena atrás de tudo. É a mesma do começo ao fim: na abertura a câmera chega perto e a luz baixa. */
function Backdrop({ art, at }: { art: GiftArt; at: Step['at'] }) {
  const live = useLiveEffects();
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-[#03040c]">
      {/* Em pé, no celular, a cena desce um pouco: o céu abre espaço para o título. */}
      <div
        className={cn(
          'absolute inset-0 origin-[50%_72%] transition-[scale] duration-[2200ms] ease-out portrait:top-[7%]',
          live && 'gift-push',
          at !== 'closed' && 'scale-125',
        )}
      >
        <img src={art.scene} alt="" className={FOCUS_SCENE} />
        <Lights layers={art.lights} className={FOCUS_SCENE} />
      </div>
      <div className="absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-[#03040c] via-[#03040c]/70 via-35% to-transparent" />
      <div
        className={cn(
          'absolute inset-0 bg-[#040c1a] transition-opacity duration-700',
          {
            closed: 'opacity-0',
            charging: 'opacity-55',
            opening: 'opacity-0',
            item: 'opacity-75',
            done: 'opacity-90',
          }[at],
        )}
      />
      {at === 'item' && (
        <div className="gift-rays absolute left-1/2 top-[38%] size-[150vmax] -translate-x-1/2 -translate-y-1/2 rounded-full [--ray:rgb(255_214_140/0.13)]" />
      )}
      <Particles kind={art.particles} />
    </div>
  );
}

function GiftShow({
  art,
  gift,
  other,
  items,
}: {
  art: GiftArt;
  gift: GameEvent;
  other: GameEvent | null;
  items: readonly WardrobeItem[];
}) {
  const owner = useGiftOwner();
  const claim = useClaimGift();
  const live = useLiveEffects();
  const { canvas, ...show } = useShow();
  const [step, setStep] = useState<Step>({ at: 'closed' });
  const timers = useRef<number[]>([]);
  const page = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // A lista fica como estava ao chegar: depois do resgate, só o que é da pessoa muda.
  const prizes = useMemo(() => inOrder(gift.prizes), [gift.prizes]);

  // A caixinha de música toca ao chegar, se o som já estiver ligado, e para ao sair.
  useEffect(() => {
    const running = timers.current;
    playMusic(art.music);
    return () => {
      running.forEach((timer) => {
        window.clearTimeout(timer);
      });
      stopMusic();
    };
  }, [art.music]);

  /** Sem os efeitos, nada espera. */
  const after = (wait: number, action: () => void) => {
    timers.current.push(window.setTimeout(action, live ? Math.max(0, wait) : 0));
  };

  /** A luz vai da caixa até o meio do palco, na cor da raridade do item. */
  function send(index: number) {
    const prize = prizes[index];
    if (!prize) return;
    const from = box.current?.offsetParent ? show.spot(box.current, 0.5, 0.4) : null;
    const { clientWidth = 0, clientHeight = 0 } = page.current ?? {};
    show.play(
      comet(
        from ?? [clientWidth / 2, clientHeight * 0.92],
        stage.current ? show.spot(stage.current) : [clientWidth / 2, clientHeight * 0.4],
        prizeLight(prize),
      ),
    );
  }

  function open() {
    const started = performance.now();
    const mouth = show.spot(box.current, 0.48, 0.44);
    const gather = charge(mouth, art.colors);
    show.play(gather.actor);
    stopMusic();
    playCharge();
    setStep({ at: 'charging' });
    const reveal = () => {
      after(CHARGE - (performance.now() - started), () => {
        gather.end();
        show.play(...blast(show.spot(box.current, 0.48, 0.44), art.colors));
        playOpening();
        setStep({ at: 'opening' });
        after(BLAST - 420, () => {
          send(0);
        });
        after(BLAST, () => {
          setStep({ at: 'item', index: 0 });
        });
      });
    };
    if (gift.claimed) {
      reveal();
      return;
    }
    claim.mutate(gift.key, {
      onSuccess: reveal,
      onError: () => {
        gather.end();
        setStep({ at: 'closed' });
      },
    });
  }

  function next(index: number | null) {
    if (index === null) {
      show.clear();
      setStep({ at: 'done' });
      playMusic(art.music);
      return;
    }
    send(index);
    playItem(index);
    setStep({ at: 'item', index });
  }

  let content: ReactNode;
  if (step.at === 'done') {
    content = (
      <Together
        banner={art.banner}
        prizes={prizes}
        owner={owner}
        other={other}
        onAgain={() => {
          setStep({ at: 'closed' });
        }}
      >
        <p className="text-white/85">{art.farewell}</p>
      </Together>
    );
  } else if (step.at === 'item') {
    content = (
      <Unboxing
        title={art.title}
        uses={art.uses}
        container={<GiftBox art={art.box} state="empty" />}
        prizes={prizes}
        index={step.index}
        owner={owner}
        items={items}
        box={box}
        stage={stage}
        onNext={next}
      />
    );
  } else {
    const waiting = step.at === 'closed';
    const text = gift.claimed
      ? 'Você já abriu o seu presente. Tudo o que saiu dele é seu.'
      : art.intro;
    const until =
      gift.endsOn &&
      ` Dá para abrir até ${formatDayMonth(gift.endsOn)}${art.lastDay ? `, ${art.lastDay}` : ''}.`;
    content = (
      <Arrival
        title={`${art.greeting}, ${owner.displayName}`}
        text={`${text}${until ?? ''}`}
        owner={owner}
        waiting={waiting}
        box={box}
        container={
          <GiftBox
            art={art.box}
            state={step.at === 'opening' ? 'open' : step.at}
            className="w-[min(42vh,62vw,40rem)]"
          />
        }
      >
        <OpenButton loading={!waiting} onClick={open}>
          {gift.claimed ? 'Abrir de novo' : 'Abrir o presente'}
        </OpenButton>
        {gift.claimed && (
          <ReviewButton
            onClick={() => {
              next(null);
            }}
          >
            Ver o que ganhei
          </ReviewButton>
        )}
      </Arrival>
    );
  }
  return (
    <main
      ref={page}
      aria-label={gift.name}
      data-passo={step.at}
      className={cn(
        'relative isolate flex min-h-dvh flex-col overflow-x-clip p-4 pt-20 sm:p-8 sm:pt-20 lg:pt-7 short:pt-14',
        live && step.at === 'opening' && 'gift-quake',
      )}
    >
      <Backdrop art={art} at={step.at} />
      <div className="absolute inset-x-4 top-4 z-20 flex items-center justify-between gap-3 sm:inset-x-8">
        <EffectsControls
          onSound={(on) => {
            if (on) playMusic(art.music);
            else stopMusic();
          }}
        />
        <Link
          to="/"
          aria-label="Fechar"
          className="grid size-11 place-items-center rounded-full border border-white/40 bg-black/45 text-white backdrop-blur-sm hover:border-white/80"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 stroke-current stroke-2">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Link>
      </div>
      {content}
      {/* A luz passa por cima da caixa e por trás do que é para ler. */}
      <ShowCanvas canvas={canvas} className="z-[5]" />
    </main>
  );
}

/** Presente em tela cheia (ADR-095). Fora das datas, a página diz isso e volta ao Início. */
export function GiftPage() {
  const wardrobe = useWardrobe();
  const { edicao } = useParams();
  const gifts = openGifts(wardrobe.data).filter(({ key }) => giftArt(key));
  const gift = gifts.find(({ key }) => key === edicao);
  const art = giftArt(gift?.key);

  // Fora do shell (tela cheia), a página cuida do próprio título na aba.
  useEffect(() => {
    document.title = `${gift?.name ?? 'Presente'} — Biblioteca dos Guardiões`;
  }, [gift?.name]);

  if (wardrobe.isPending) {
    return (
      <main className="flex h-dvh items-center justify-center bg-[#0b1c33] text-white">
        <Spinner label="Buscando o presente" className="size-8" />
      </main>
    );
  }
  // Sem dizer qual, vai para o que ainda está fechado, e fica nele até o fim.
  if (!edicao && gifts[0]) {
    return <Navigate to={`/presente/${gifts[0].key}`} replace />;
  }
  if (!wardrobe.data || !gift || !art) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
        <EmptyState
          title={wardrobe.isError ? 'Não foi possível buscar o presente' : 'Nenhum presente agora'}
          description={
            wardrobe.isError
              ? 'Verifique a conexão e recarregue a página.'
              : 'O próximo aparece no Início quando chegar.'
          }
        />
        <Link to="/" className="text-accent hover:underline">
          Voltar ao Início
        </Link>
      </main>
    );
  }
  return (
    <GiftShow
      key={gift.key}
      art={art}
      gift={gift}
      other={gifts.find(({ key, claimed }) => key !== gift.key && !claimed) ?? null}
      items={wardrobe.data.items}
    />
  );
}
