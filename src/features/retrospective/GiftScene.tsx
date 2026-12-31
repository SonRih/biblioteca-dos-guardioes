import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  chestName,
  chestPrize,
  giftPending,
  nextChestText,
  type YearGift,
} from '../../domain/stats/gift';
import { PLAYER_STYLES, type PlayerStyle } from '../../domain/stats/player-style';
import type { Retrospective } from '../../domain/stats/retrospective';
import type { EventPrize, PrizeType } from '../../domain/wardrobe/wardrobe';
import { ShowCanvas } from '../../shared/fx/Effects';
import { useLiveEffects } from '../../shared/fx/prefs';
import { blast, charge, comet } from '../../shared/fx/show';
import { playCharge, playItem, playOpening } from '../../shared/fx/sound';
import { useShow } from '../../shared/fx/use-show';
import { formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { useAccount } from '../account/account-queries';
import { Arrival, OpenButton, ReviewButton } from '../gifts/Arrival';
import { inOrder, prizeLight } from '../gifts/items';
import { Together } from '../gifts/Together';
import { Unboxing } from '../gifts/Unboxing';
import { useGiftOwner } from '../gifts/use-gift';
import { useUserClock } from '../journey/use-journey';
import { STYLE_ART } from '../progress/style-art';
import { Chest, Shore } from './Chest';
import { GiftGoals } from './GiftGoals';
import { useClaimYearGift } from './use-retrospective';

/** A carta do ano: não é prêmio guardado, é feita na hora com os dados da pessoa. */
function YearCard({ retro, style }: { retro: Retrospective; style: YearGift['style'] }) {
  const name = useAccount().data?.profile.displayName ?? 'Você';
  const { recap } = retro;
  const top = recap.year_games[0];
  const cover = top?.cover_url ?? retro.longest_completion?.cover_url ?? null;
  const game = top?.title ?? retro.longest_completion?.title ?? null;
  const hours = Math.floor(recap.year_seconds / 3600);
  const key = style ?? 'GUARDIAO';
  const facts = [
    [recap.overview.completions.unique_games, 'zerados'],
    [hours, 'horas'],
  ] as const;
  return (
    <div className="relative isolate flex aspect-[5/7] h-[min(39vh,26rem)] sm:h-[min(43vh,24rem)] flex-col justify-end overflow-hidden rounded-2xl border-2 border-gold bg-[#1a1408] p-4 text-left shadow-2xl shadow-black/60">
      {cover && (
        <img src={cover} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/75 via-45% to-black/10" />
      <img
        src={STYLE_ART[key]}
        alt=""
        className="absolute right-1 top-1 h-[26%] w-auto drop-shadow-[0_6px_14px_rgb(0_0_0/0.8)]"
      />
      <p className="absolute left-4 top-3 font-display text-xl max-sm:[@media(max-height:700px)]:hidden text-white drop-shadow-[0_2px_6px_rgb(0_0_0/0.9)] sm:text-2xl">
        {recap.year}
      </p>
      <p className="text-sm text-gold">{PLAYER_STYLES[key].name}</p>
      <p className="font-display text-2xl leading-tight text-balance sm:text-3xl">{name}</p>
      {game && <p className="mt-1 line-clamp-2 text-sm text-white/80">Jogo do ano: {game}</p>}
      <dl className="mt-3 flex items-end gap-5 border-t border-gold/40 pt-2">
        {facts
          .filter(([value]) => value > 0)
          .map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-white/75">{label}</dt>
              <dd className="font-display text-2xl leading-none">
                {value.toLocaleString('pt-BR')}
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
}

type Step =
  | { at: 'closed' }
  | { at: 'charging' }
  | { at: 'opening' }
  | { at: 'card' }
  | { at: 'prize'; index: number }
  | { at: 'done' };

/** As cores da festa da Virada, nas fitas e nos riscos. */
const COLORS = ['#ffd35a', '#fff4d8', '#ff6a8a', '#5ac8ff', '#a98aff'];
/** A luz entra no baú por este tempo; depois a tampa sobe e, em seguida, sai a carta. Em milissegundos. */
const [CHARGE, BLAST] = [1700, 900];
const USES: Partial<Record<PrizeType, string>> = {
  CHARACTER_SKIN: 'Branco e ouro, com os fogos da meia-noite nas costas.',
  CHARACTER_STAND: 'O palco da festa, com o ano aceso, debaixo dos seus pés.',
  CHARACTER_AURA: 'Um fogo atrás do outro no céu do seu personagem, com qualquer roupa.',
};

function closedText(gift: YearGift, today: string): string {
  const closes = formatLocalDate(gift.closes_on, 'long');
  if (!gift.window_open) {
    return gift.opens_on > today
      ? `O presente de ${String(gift.year)} abre em ${formatLocalDate(gift.opens_on, 'long')}.`
      : `A janela do presente de ${String(gift.year)} fechou em ${closes}. Cada ano tem o seu, e ele não volta.`;
  }
  return `O presente de ${String(gift.year)} é de quem zerou pelo menos um jogo no ano. Registre uma conclusão de ${String(gift.year)} até ${closes} e volte aqui para abrir o seu.`;
}

function availableText(gift: YearGift, pending: boolean): string {
  const count = gift.items.filter((item) => !item.owned).length;
  if (!pending) {
    return 'Você já abriu este baú. Os prêmios são seus.';
  }
  const prizes = count === 1 ? '1 prêmio' : `${String(count)} prêmios`;
  const news = gift.claimed ? ' novo' + (count === 1 ? '' : 's') : '';
  const style = gift.style ? `, no estilo ${PLAYER_STYLES[gift.style].name}` : '';
  return `${prizes}${news} para você${style}. Dá para abrir até ${formatLocalDate(gift.closes_on, 'long')}.`;
}

/**
 * O fim da Retrospectiva: um baú que a pessoa abre na praia, na noite da Virada (ADR-091, ADR-125). O servidor já disse o tamanho e o
 * que tem dentro; aqui a luz entra, a tampa sobe, a carta do ano sai primeiro e os prêmios vêm um a um. Quem já abriu pode ver de
 * novo.
 */
export function GiftScene({ retro, style }: { retro: Retrospective; style: PlayerStyle | null }) {
  const { gift } = retro;
  const claim = useClaimYearGift(gift.year);
  const owner = useGiftOwner();
  const live = useLiveEffects();
  const { canvas, ...show } = useShow();
  const { today } = useUserClock();
  const [step, setStep] = useState<Step>({ at: 'closed' });
  /** O que sai nesta abertura: só o que é novo, ou tudo quando é para rever. */
  const [prizes, setPrizes] = useState<readonly EventPrize[]>([]);
  const timers = useRef<number[]>([]);
  const chest = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const running = timers.current;
    return () => {
      running.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, []);

  const pending = gift.window_open && gift.eligible && giftPending(gift);
  const canOpen = gift.items.length > 0 && (gift.claimed || (gift.window_open && gift.eligible));
  const styleKey = gift.style ?? (style?.key && style.key !== 'COLECIONADOR' ? style.key : null);
  const mine = inOrder(
    gift.items.filter((item) => gift.tier === null || item.owned).map(chestPrize),
  );

  /** Sem os efeitos, nada espera. */
  const after = (wait: number, action: () => void) => {
    timers.current.push(window.setTimeout(action, live ? Math.max(0, wait) : 0));
  };
  /** A luz vai do baú até o meio do palco. */
  const send = (color: string) => {
    show.play(comet(show.spot(chest.current, 0.5, 0.4), show.spot(stage.current), color));
  };

  function open() {
    const started = performance.now();
    const gather = charge(show.spot(chest.current, 0.5, 0.42), COLORS);
    show.play(gather.actor);
    playCharge();
    setStep({ at: 'charging' });
    const reveal = (items: YearGift['items']) => {
      setPrizes(inOrder(items.map(chestPrize)));
      after(CHARGE - (performance.now() - started), () => {
        gather.end();
        show.play(...blast(show.spot(chest.current, 0.5, 0.42), COLORS));
        playOpening();
        setStep({ at: 'opening' });
        after(BLAST, () => {
          setStep({ at: 'card' });
        });
      });
    };
    if (!pending) {
      reveal(gift.items.filter((item) => gift.tier === null || item.owned));
      return;
    }
    const before = new Set(gift.items.filter((item) => item.owned).map((item) => item.id));
    claim.mutate(undefined, {
      onSuccess: (opened) => {
        reveal(opened.items.filter((item) => !before.has(item.id)));
      },
      onError: () => {
        gather.end();
        setStep({ at: 'closed' });
      },
    });
  }

  function next(index: number | null) {
    const prize = index === null ? undefined : prizes[index];
    if (index === null || !prize) {
      show.clear();
      setStep({ at: 'done' });
      return;
    }
    send(prizeLight(prize));
    playItem(index);
    setStep({ at: 'prize', index });
  }

  let content: ReactNode;
  if (step.at === 'done') {
    const ahead = gift.window_open ? nextChestText(gift) : null;
    content = (
      <Together
        title={`O que o seu ${String(gift.year)} rendeu`}
        banner="banner-graphite"
        prizes={mine.length > 0 ? mine : prizes}
        owner={owner}
        onAgain={() => {
          setStep({ at: 'closed' });
        }}
      >
        <p className="text-lg text-balance">
          {ahead
            ? `${ahead} Dá para completar até ${formatLocalDate(gift.closes_on, 'long')}.`
            : 'É seu para sempre, e esta edição não volta.'}
        </p>
        {gift.goals.length > 0 && (
          <div className="rounded-2xl bg-black/45 p-5">
            <GiftGoals gift={gift} />
          </div>
        )}
      </Together>
    );
  } else if (step.at === 'prize') {
    content = (
      <Unboxing
        title={`Seu presente de ${String(gift.year)}`}
        uses={USES}
        container={<Chest tier={gift.tier} state="open" className="ml-auto w-4/5 translate-y-9" />}
        prizes={prizes}
        index={step.index}
        owner={owner}
        box={chest}
        stage={stage}
        onNext={next}
      />
    );
  } else if (step.at === 'card') {
    content = (
      <div className="relative m-auto flex w-full max-w-4xl flex-col items-center gap-2 text-center sm:gap-4">
        <h1 className="sr-only">Seu presente de {gift.year}</h1>
        <div
          ref={stage}
          className="gift-rise flex h-[min(40vh,27rem)] items-center justify-center sm:h-[min(44vh,24.5rem)]"
        >
          <YearCard retro={retro} style={styleKey} />
        </div>
        <div aria-live="polite" className="relative z-10 min-h-14">
          <p className="text-gold">Feita com o seu ano</p>
          <p className="font-display text-xl sm:text-2xl">Sua carta de {gift.year}</p>
        </div>
        <div ref={chest}>
          <Chest
            tier={gift.tier}
            state="open"
            className="-mt-1 w-[min(52vw,20vh)] max-sm:[@media(max-height:700px)]:w-[14vh] sm:w-[min(52vw,23vh,14rem)]"
          />
        </div>
        <Button
          onClick={() => {
            next(0);
          }}
        >
          {prizes.length > 0
            ? `Tirar o primeiro prêmio (${String(prizes.length)} no baú)`
            : 'Ver tudo junto'}
        </Button>
      </div>
    );
  } else if (canOpen) {
    const waiting = step.at === 'closed';
    content = (
      <Arrival
        title={`Seu presente de ${String(gift.year)}`}
        text={
          <>
            <span className="block font-display text-2xl text-gold sm:text-3xl">
              {chestName(gift.tier)}
            </span>
            {availableText(gift, pending)}
          </>
        }
        owner={owner}
        waiting={waiting}
        box={chest}
        container={
          <Chest
            tier={gift.tier}
            state={step.at === 'opening' ? 'open' : waiting ? 'closed' : 'charging'}
            className="w-[min(40vh,54vw,38rem)]"
          />
        }
      >
        <OpenButton loading={!waiting} onClick={open}>
          {pending ? 'Abrir o baú' : 'Abrir de novo'}
        </OpenButton>
        {gift.claimed && waiting && (
          <ReviewButton
            onClick={() => {
              setStep({ at: 'done' });
            }}
          >
            Ver meus prêmios
          </ReviewButton>
        )}
      </Arrival>
    );
  } else {
    content = (
      <div className="relative m-auto flex w-full max-w-3xl flex-col items-center gap-4 text-center">
        <h1 className="font-display text-3xl text-balance sm:text-5xl">
          Seu presente de {gift.year}
        </h1>
        <Chest
          tier={gift.tier}
          state="closed"
          className="w-[min(72vw,34vh)] opacity-70 grayscale"
        />
        <p className="max-w-md text-lg text-balance">{closedText(gift, today)}</p>
        {gift.window_open && gift.goals.length > 0 && (
          <div className="w-full rounded-2xl bg-black/45 p-5">
            <GiftGoals gift={gift} />
          </div>
        )}
      </div>
    );
  }
  return (
    <>
      <Shore tier={gift.tier} at={step.at} />
      {/* A barra de cima e os botões de baixo da Retrospectiva deixam menos tela para o palco. */}
      <div className="contents [--palco-fim:64vh] [--palco:41vh] sm:[--palco:47vh]">{content}</div>
      <ShowCanvas canvas={canvas} className="z-[5]" />
    </>
  );
}
