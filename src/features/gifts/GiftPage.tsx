import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router';

import {
  openGift,
  type EventPrize,
  type GameEvent,
  type PrizeType,
  type WardrobeItem,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { formatDayMonth } from '../../shared/format';
import { Burst, Lights, Particles } from '../../shared/fx/Effects';
import { EffectsControls } from '../../shared/fx/EffectsControls';
import { useLiveEffects } from '../../shared/fx/prefs';
import { playItem, playMusic, playOpening, playShake, stopMusic } from '../../shared/fx/sound';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Spinner } from '../../shared/ui/Spinner';
import { Avatar } from '../account/components/Avatar';
import { CharacterFigure } from '../characters/CharacterFigure';
import { ProfileBanner } from '../profile/ProfileBanner';
import { useClaimGift, useWardrobe } from '../progress/use-progress';
import { giftArt, type GiftArt } from './gift-art';
import { GiftBox } from './GiftBox';
import { GiftItem } from './GiftItem';
import { dressed, ITEM_TEXT, type GiftOwner } from './items';
import { useGiftOwner, useWearGift } from './use-gift';

type Step =
  | { at: 'closed' }
  | { at: 'shaking' }
  | { at: 'opening' }
  | { at: 'item'; index: number }
  | { at: 'done' };

const percent = (fraction: number) => `${(fraction * 100).toFixed(1)}%`;

/** Do cartão à skin: o que é lido primeiro, o que muda a pessoa inteira por último. */
const ORDER: readonly PrizeType[] = [
  'KEEPSAKE',
  'TITLE',
  'AVATAR_BORDER',
  'PROFILE_BANNER',
  'ROOM_DECOR',
  'CHARACTER_AURA',
  'CHARACTER_SKIN',
];

const LINK =
  'inline-flex h-11 items-center justify-center rounded-lg border border-white/40 bg-black/40 px-5 font-semibold text-white hover:border-white/80';
const FOCUS_SCENE = 'absolute inset-0 size-full object-cover object-[50%_42%]';

/** A cena atrás de tudo. É a mesma do começo ao fim: na abertura a câmera chega perto e a luz baixa. */
function Backdrop({ art, at }: { art: GiftArt; at: Step['at'] }) {
  const live = useLiveEffects();
  const dark = at === 'item' || at === 'done';
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-[#03040c]">
      {/* Em pé, no celular, a cena desce um pouco: o céu abre espaço para o título. */}
      <div
        className={cn(
          'absolute inset-0 origin-[50%_72%] transition-[scale] duration-[2200ms] ease-out portrait:top-[7%]',
          live && 'gift-push',
          at !== 'closed' && 'scale-115',
        )}
      >
        <img src={art.scene} alt="" className={FOCUS_SCENE} />
        <Lights layers={art.lights} className={FOCUS_SCENE} />
      </div>
      <div className="absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-[#03040c] via-[#03040c]/70 via-35% to-transparent" />
      <div
        className={cn(
          'absolute inset-0 bg-[#040c1a] transition-opacity duration-700',
          dark ? 'opacity-75' : 'opacity-0',
        )}
      />
      <Particles kind={art.particles} />
    </div>
  );
}

/** A chegada: a pessoa ao lado da caixa, em frente à cena. */
function Arrival({
  art,
  gift,
  owner,
  at,
  box,
  onOpen,
  onReview,
}: {
  art: GiftArt;
  gift: GameEvent;
  owner: GiftOwner;
  at: 'closed' | 'shaking' | 'opening';
  box: Ref<HTMLDivElement>;
  onOpen: () => void;
  onReview: () => void;
}) {
  const waiting = at === 'closed';
  return (
    <div className="mx-auto flex w-full max-w-6xl grow flex-col items-center text-center">
      {/* Tela bem larga: o título vai para a esquerda, e a estrela fica livre no meio. */}
      <div
        className={cn(
          'transition-opacity duration-300 wide:absolute wide:left-[5vw] wide:top-[15vh] short:top-[4.75rem] wide:w-[30vw] wide:text-left',
          !waiting && 'opacity-0',
        )}
      >
        <h1 className="font-display text-4xl text-balance text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.8)] sm:text-6xl 2xl:text-7xl wide:text-[min(4.5rem,11vh)]">
          {art.greeting}, {owner.displayName}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-balance text-white [text-shadow:0_1px_10px_rgb(0_0_0/0.9)] sm:mt-3 sm:text-xl wide:mx-0 wide:text-[clamp(0.875rem,2.4vh,1.25rem)]">
          {gift.claimed ? 'Você já abriu o seu presente. Tudo o que saiu dele é seu.' : art.intro}{' '}
          Dá para abrir até {formatDayMonth(gift.endsOn)}
          {art.lastDay && `, ${art.lastDay}`}.
        </p>
      </div>
      <div className="mt-auto flex items-end justify-center pt-4">
        <CharacterFigure
          look={waiting ? owner.look : { ...owner.look, mouth: 'dentes' }}
          className="z-10 -mr-[6vh] h-[min(38vh,36rem)] shrink-0 drop-shadow-[0_14px_14px_rgb(10_24_44/0.45)] lg:-mr-[1vh]"
        />
        <div ref={box} className="-mb-[4vh] shrink-0">
          <GiftBox
            art={art.box}
            state={waiting ? 'closed' : at === 'shaking' ? 'shaking' : 'open'}
            className="w-[min(42vh,62vw,40rem)]"
          />
        </div>
      </div>
      <div
        className={cn(
          'relative z-10 mt-5 flex flex-wrap justify-center gap-3 transition-opacity duration-300',
          !waiting && 'opacity-0',
        )}
      >
        <Button
          className="h-14 rounded-xl px-8 text-lg font-semibold shadow-lg shadow-black/30 sm:text-xl"
          loading={!waiting}
          onClick={onOpen}
        >
          {gift.claimed ? 'Abrir de novo' : 'Abrir o presente'}
        </Button>
        {gift.claimed && (
          <button type="button" className={cn(LINK, 'h-14 bg-black/70')} onClick={onReview}>
            Ver o que ganhei
          </button>
        )}
      </div>
    </div>
  );
}

/** Um item por vez, saindo da caixa. */
function Unboxing({
  art,
  prizes,
  index,
  owner,
  items,
  onNext,
}: {
  art: GiftArt;
  prizes: readonly EventPrize[];
  index: number;
  owner: GiftOwner;
  items: readonly WardrobeItem[];
  onNext: (index: number | null) => void;
}) {
  const prize = prizes[index];
  if (!prize) {
    return null;
  }
  const last = index === prizes.length - 1;
  const { label, use } = ITEM_TEXT[prize.type];
  const about = art.uses[prize.type] ?? use;
  return (
    <div className="relative m-auto flex w-full max-w-6xl flex-col items-center gap-3 text-center sm:gap-4 short:flex-row short:justify-center short:gap-6">
      <div
        aria-hidden="true"
        className="gift-rays pointer-events-none absolute left-1/2 top-[34%] -z-10 size-[150vmax] -translate-x-1/2 -translate-y-1/2 rounded-full [--ray:rgb(255_214_140/0.13)]"
      />
      <h1 className="sr-only">{art.title}</h1>
      <div className="flex min-h-[min(54vh,38rem)] items-center justify-center short:min-h-0 short:[zoom:0.6]">
        <div
          key={prize.id}
          className="gift-rise"
          style={index === 0 ? { animationDelay: '620ms' } : undefined}
        >
          <GiftItem
            prize={prize}
            owner={owner}
            item={items.find((candidate) => candidate.id === prize.id)}
          />
        </div>
      </div>
      <div className="flex flex-col items-center gap-3 sm:gap-4">
        <div aria-live="polite" className={cn('relative z-10', index === 0 && 'gift-late')}>
          <p className="text-gold">{label}</p>
          <p className="font-display text-2xl text-white sm:text-4xl">{prize.name}</p>
          <p className="mt-1 text-white/85">{about}</p>
        </div>
        <div
          className={cn('relative flex flex-col items-center gap-2', index === 0 && 'gift-late')}
        >
          <GiftBox
            art={art.box}
            state="empty"
            className="absolute -top-10 right-full mr-2 w-36 max-sm:hidden short:hidden"
          />
          <Button
            className="h-12 min-w-44 rounded-lg px-7 text-lg"
            onClick={() => {
              onNext(last ? null : index + 1);
            }}
          >
            {last ? 'Ver tudo junto' : 'Tirar mais um'}
          </Button>
          <p className="text-sm text-white/85">
            {index + 1} de {prizes.length}
            {!last && (
              <>
                {', '}
                <button
                  type="button"
                  className="tap underline underline-offset-4 hover:text-white"
                  onClick={() => {
                    onNext(null);
                  }}
                >
                  ver tudo de uma vez
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Tudo no lugar: o personagem vestido e o perfil como fica. */
function Together({
  art,
  prizes,
  owner,
  onAgain,
}: {
  art: GiftArt;
  prizes: readonly EventPrize[];
  owner: GiftOwner;
  onAgain: () => void;
}) {
  const wear = useWearGift();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const named = (type: PrizeType) => prizes.find((prize) => prize.type === type);
  return (
    <div className="relative m-auto grid w-full max-w-7xl items-center gap-6 2xl:max-w-[96rem] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12 short:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] short:items-start">
      <CharacterFigure
        look={dressed(owner.look, prizes)}
        className="mx-auto h-[36vh] max-w-full lg:h-[min(76vh,54rem)] short:h-[78vh]"
      />
      <div className="flex flex-col gap-5">
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-display text-3xl text-balance text-white outline-none max-lg:text-center sm:text-5xl"
        >
          {wear.isSuccess ? 'Tudo no lugar' : 'Tudo isto é seu'}
        </h1>
        <div className="relative isolate flex min-h-44 items-end overflow-hidden rounded-2xl border border-gold/60 p-4 text-left sm:min-h-60 sm:p-6">
          <ProfileBanner art={named('PROFILE_BANNER')?.assetRef ?? art.banner} shaded={false} />
          <span className="absolute inset-0 bg-gradient-to-r from-[#040c1a]/90 via-[#040c1a]/60 via-45% to-transparent" />
          <div className="relative flex items-center gap-5 sm:gap-7">
            <Avatar
              displayName={owner.displayName}
              path={owner.avatarPath}
              border={named('AVATAR_BORDER')?.assetRef ?? null}
              size="lg"
            />
            <div>
              <p className="text-gold">{named('TITLE')?.name}</p>
              <p className="font-display text-2xl leading-tight text-white sm:text-3xl">
                {owner.displayName}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {wear.isSuccess ? (
            <>
              <Link to="/perfil" className={LINK}>
                Ver meu perfil
              </Link>
              <Link to="/companheiros" className={LINK}>
                Ver a sala
              </Link>
            </>
          ) : (
            <Button
              className="h-12 rounded-lg px-7 text-lg"
              loading={wear.isPending}
              onClick={() => {
                wear.mutate(prizes);
              }}
            >
              Usar tudo agora
            </Button>
          )}
          <Link to="/guarda-roupa" className={LINK}>
            Escolher no guarda-roupa
          </Link>
          <button type="button" className={cn(LINK, 'border-transparent')} onClick={onAgain}>
            Abrir de novo
          </button>
        </div>
        <ul
          aria-label="O que veio no presente"
          className="grid gap-x-8 gap-y-1.5 text-white sm:grid-cols-2"
        >
          {prizes.map((prize) => (
            <li key={prize.id} className="flex flex-col">
              <span className="font-semibold">{prize.name}</span>
              <span className="text-sm text-gold">{ITEM_TEXT[prize.type].label}</span>
            </li>
          ))}
        </ul>
        <p className="text-white/85">{art.farewell}</p>
      </div>
    </div>
  );
}

function GiftShow({
  art,
  gift,
  items,
}: {
  art: GiftArt;
  gift: GameEvent;
  items: readonly WardrobeItem[];
}) {
  const owner = useGiftOwner();
  const claim = useClaimGift();
  const live = useLiveEffects();
  const [step, setStep] = useState<Step>({ at: 'closed' });
  // A explosão começa com a tampa voando e termina já com o primeiro item na tela.
  const [burst, setBurst] = useState<readonly [number, number] | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const page = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const prizes = [...gift.prizes].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));

  // A caixinha de música toca ao chegar, se o som já estiver ligado, e para ao sair.
  useEffect(() => {
    playMusic(art.music);
    return () => {
      window.clearTimeout(timer.current);
      stopMusic();
    };
  }, [art.music]);

  /** De onde saem as fitas: da boca da caixa, onde quer que ela esteja nesta tela. */
  function mouth(): readonly [number, number] {
    const around = page.current?.getBoundingClientRect();
    const inner = box.current?.getBoundingClientRect();
    if (!around?.width || !inner?.width) {
      return [0.5, 0.6];
    }
    return [
      (inner.left + inner.width * 0.48 - around.left) / around.width,
      (inner.top + inner.height * 0.44 - around.top) / around.height,
    ];
  }

  function open() {
    const started = performance.now();
    const after = (wait: number, action: () => void) => {
      timer.current = window.setTimeout(action, live ? Math.max(0, wait) : 0);
    };
    const reveal = () => {
      after(1250 - (performance.now() - started), () => {
        playOpening();
        setBurst(mouth());
        setStep({ at: 'opening' });
        after(950, () => {
          setStep({ at: 'item', index: 0 });
        });
      });
    };
    stopMusic();
    playShake();
    setStep({ at: 'shaking' });
    if (gift.claimed) {
      reveal();
      return;
    }
    claim.mutate(gift.key, {
      onSuccess: reveal,
      onError: () => {
        setStep({ at: 'closed' });
      },
    });
  }

  function next(index: number | null) {
    setBurst(null);
    if (index === null) {
      setStep({ at: 'done' });
      playMusic(art.music);
      return;
    }
    playItem(index);
    setStep({ at: 'item', index });
  }

  let content: ReactNode;
  if (step.at === 'done') {
    content = (
      <Together
        art={art}
        prizes={prizes}
        owner={owner}
        onAgain={() => {
          setStep({ at: 'closed' });
        }}
      />
    );
  } else if (step.at === 'item') {
    content = (
      <Unboxing
        art={art}
        prizes={prizes}
        index={step.index}
        owner={owner}
        items={items}
        onNext={next}
      />
    );
  } else {
    content = (
      <Arrival
        art={art}
        gift={gift}
        owner={owner}
        at={step.at}
        box={box}
        onOpen={open}
        onReview={() => {
          next(null);
        }}
      />
    );
  }
  return (
    <main
      ref={page}
      aria-label={gift.name}
      data-passo={step.at}
      className="relative isolate flex min-h-dvh flex-col overflow-x-hidden p-4 pt-20 sm:p-8 sm:pt-20 lg:pt-7 short:pt-14"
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
      {burst && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          <span
            className="gift-flash absolute inset-0"
            style={{
              background: `radial-gradient(circle at ${percent(burst[0])} ${percent(burst[1])}, #fff6d8, rgb(255 206 120 / 0.6) 28%, transparent 68%)`,
            }}
          />
          <Burst colors={art.colors} from={burst} />
        </div>
      )}
    </main>
  );
}

/** Presente em tela cheia (ADR-095). Fora das datas, a página diz isso e volta ao Início. */
export function GiftPage() {
  const wardrobe = useWardrobe();
  const gift = openGift(wardrobe.data);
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
  return <GiftShow key={gift.key} art={art} gift={gift} items={wardrobe.data.items} />;
}
