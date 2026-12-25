import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import {
  chestName,
  giftPending,
  nextChestText,
  type GiftItem,
  type YearGift,
} from '../../domain/stats/gift';
import { PLAYER_STYLES, type PlayerStyle } from '../../domain/stats/player-style';
import type { Retrospective } from '../../domain/stats/retrospective';
import { cn } from '../../shared/cn';
import { playItem, playOpening, playShake } from '../../shared/fx/sound';
import { motionAllowed } from '../../shared/motion';
import { formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useUserClock } from '../journey/use-journey';
import { ProfileBanner } from '../profile/ProfileBanner';
import { STYLE_ART } from '../progress/style-art';
import { Chest, ChestBackdrop } from './Chest';
import { GiftGoals } from './GiftGoals';
import { vars } from './motion';
import { useClaimYearGift } from './use-retrospective';

const GIFT_TYPE_LABELS: Record<GiftItem['type'], string> = {
  TITLE: 'Título',
  AVATAR_BORDER: 'Moldura da foto',
  PROFILE_BANNER: 'Banner do perfil',
};

const CONFETTI_COLORS = ['#f0a63a', '#e9c46a', '#e2552c', '#8ff0d2', '#a777e3', '#ffe3ec'];

function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 70 }, (_, index) => {
        const angle = index * 2.399;
        const reach = 18 + ((index * 37) % 34);
        return (
          <span
            key={index}
            className="retro-confetti absolute left-1/2 top-[62%] h-4 w-2 rounded-[1px]"
            style={{
              backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
              ...vars({
                '--x': `${(Math.cos(angle) * reach).toFixed(1)}vw`,
                '--y': `${(Math.sin(angle) * reach - 30).toFixed(1)}vh`,
                '--r': `${String((index * 97) % 900)}deg`,
                '--d': `${String((index % 7) * 25)}ms`,
              }),
            }}
          />
        );
      })}
    </div>
  );
}

function useMyFace() {
  const profile = useAccount().data?.profile;
  return { displayName: profile?.displayName ?? 'Você', path: profile?.avatarPath ?? null };
}

/** A carta do ano: não é prêmio guardado, é feita na hora com os dados da pessoa. */
function YearCard({ retro, style }: { retro: Retrospective; style: YearGift['style'] }) {
  const me = useMyFace();
  const { recap } = retro;
  const top = recap.top_games[0];
  const cover = top?.cover_url ?? retro.longest_completion?.cover_url ?? null;
  const game = top?.title ?? retro.longest_completion?.title ?? null;
  const hours = Math.floor(
    (recap.overview.playtime.sessions_seconds + recap.overview.playtime.approx_seconds) / 3600,
  );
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
      <p className="font-display text-2xl leading-tight text-balance sm:text-3xl">
        {me.displayName}
      </p>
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

function ItemPreview({ item }: { item: GiftItem }) {
  const me = useMyFace();
  if (item.type === 'PROFILE_BANNER') {
    return (
      <div className="relative aspect-[5/2] w-[min(86vw,36rem)] overflow-hidden rounded-2xl border-2 border-gold/70 shadow-2xl shadow-black/60">
        <ProfileBanner art={item.asset_ref} shaded={false} />
      </div>
    );
  }
  if (item.type === 'AVATAR_BORDER') {
    return (
      <div className="p-6 sm:scale-125">
        <Avatar displayName={me.displayName} path={me.path} border={item.asset_ref} size="xl" />
      </div>
    );
  }
  return (
    <p className="rounded-2xl border-2 border-gold bg-[#1a1408] px-6 py-8 font-display text-3xl text-balance text-gold shadow-[0_0_60px_rgb(240_166_58/0.35)] sm:px-12 sm:text-5xl">
      {item.name}
    </p>
  );
}

/** Tudo junto, como fica no perfil: a melhor peça de cada tipo que saiu do baú. */
function ProfilePreview({ items }: { items: GiftItem[] }) {
  const me = useMyFace();
  const pick = (type: GiftItem['type']) => items.find((item) => item.type === type);
  return (
    <div className="relative isolate flex min-h-44 items-end overflow-hidden rounded-2xl border border-gold/50 p-4 text-left sm:min-h-60 sm:p-6">
      <ProfileBanner art={pick('PROFILE_BANNER')?.asset_ref ?? 'banner-graphite'} />
      <div className="relative flex items-center gap-4 sm:gap-6">
        <Avatar
          displayName={me.displayName}
          path={me.path}
          border={pick('AVATAR_BORDER')?.asset_ref ?? null}
          size="lg"
        />
        <div>
          <p className="text-gold">{pick('TITLE')?.name}</p>
          <p className="font-display text-2xl leading-tight sm:text-3xl">{me.displayName}</p>
        </div>
      </div>
    </div>
  );
}

type Step = { at: 'closed' } | { at: 'opening' } | { at: 'prize'; index: number } | { at: 'done' };

const HEADING = 'font-display text-3xl text-balance sm:text-5xl';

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
 * O fim da Retrospectiva: um baú que a pessoa abre (ADR-091). O servidor já disse o tamanho e o que
 * tem dentro; aqui a tampa sobe, a carta do ano sai primeiro e os prêmios vêm um a um. Quem já
 * abriu pode ver a abertura de novo.
 */
export function GiftScene({ retro, style }: { retro: Retrospective; style: PlayerStyle | null }) {
  const { gift } = retro;
  const claim = useClaimYearGift(gift.year);
  const { today } = useUserClock();
  const [step, setStep] = useState<Step>({ at: 'closed' });
  /** O que sai nesta abertura: só o que é novo, ou tudo quando é para rever. */
  const [prizes, setPrizes] = useState<GiftItem[]>([]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );

  const pending = gift.window_open && gift.eligible && giftPending(gift);
  const canOpen = gift.items.length > 0 && (gift.claimed || (gift.window_open && gift.eligible));
  const styleKey = gift.style ?? (style?.key && style.key !== 'COLECIONADOR' ? style.key : null);

  function open() {
    const started = performance.now();
    const reveal = (items: GiftItem[]) => {
      setPrizes(items);
      const wait = motionAllowed() ? Math.max(0, 1100 - (performance.now() - started)) : 0;
      timer.current = window.setTimeout(() => {
        playOpening();
        setStep({ at: 'prize', index: 0 });
      }, wait);
    };
    playShake();
    setStep({ at: 'opening' });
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
        setStep({ at: 'closed' });
      },
    });
  }

  if (step.at === 'done') {
    const mine = gift.items.filter((item) => gift.tier === null || item.owned);
    const shown = mine.length > 0 ? mine : prizes;
    const next = gift.window_open ? nextChestText(gift) : null;
    return (
      <>
        <ChestBackdrop tier={gift.tier} open={false} />
        <div className="relative m-auto flex w-full max-w-6xl flex-col gap-6">
          <h1 className={cn(HEADING, 'text-center')}>O que o seu {gift.year} rendeu</h1>
          <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
            <div className="flex flex-col gap-4">
              <ProfilePreview items={shown} />
              <ul className="flex flex-col gap-1.5">
                {shown.map((item) => (
                  <li key={item.id} className="flex justify-between gap-4">
                    <span className="font-semibold">{item.name}</span>
                    <span className="shrink-0 text-gold">{GIFT_TYPE_LABELS[item.type]}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/configuracoes/perfil"
                  className="inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-hover"
                >
                  Equipar no perfil
                </Link>
                <Button variant="secondary" onClick={open}>
                  Abrir de novo
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {gift.goals.length > 0 && (
                <div className="rounded-2xl bg-black/45 p-5">
                  <GiftGoals gift={gift} />
                </div>
              )}
              <p className="text-lg text-balance">
                {next
                  ? `${next} Dá para completar até ${formatLocalDate(gift.closes_on, 'long')}.`
                  : 'É seu para sempre, e esta edição não volta.'}
              </p>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (step.at === 'prize') {
    const prize = step.index === 0 ? null : prizes[step.index - 1];
    const last = step.index >= prizes.length;
    const content: ReactNode = prize ? (
      <ItemPreview item={prize} />
    ) : (
      <YearCard retro={retro} style={styleKey} />
    );
    return (
      <>
        <ChestBackdrop tier={gift.tier} open />
        {step.index === 0 && <Confetti />}
        <div className="relative m-auto flex w-full max-w-4xl flex-col items-center gap-2 sm:gap-4 text-center">
          <h1 className="sr-only">Seu presente de {gift.year}</h1>
          <div className="flex h-[min(40vh,27rem)] sm:h-[min(44vh,24.5rem)] items-center justify-center">
            <div
              key={step.index}
              className="retro-unbox"
              style={vars({ '--d': step.index === 0 ? '520ms' : '0ms' })}
            >
              {content}
            </div>
          </div>
          <div aria-live="polite" className="relative z-10 min-h-14">
            <p className="text-gold">
              {prize ? GIFT_TYPE_LABELS[prize.type] : 'Feita com o seu ano'}
            </p>
            <p className="font-display text-xl sm:text-2xl">
              {prize?.type === 'TITLE'
                ? 'Aparece junto do seu nome'
                : prize
                  ? prize.name
                  : `Sua carta de ${String(gift.year)}`}
            </p>
          </div>
          <Chest
            tier={gift.tier}
            state="open"
            className="-mt-1 w-[min(52vw,20vh)] max-sm:[@media(max-height:700px)]:w-[14vh] sm:w-[min(52vw,23vh,14rem)]"
          />
          <Button
            onClick={() => {
              playItem(step.index);
              setStep(last ? { at: 'done' } : { at: 'prize', index: step.index + 1 });
            }}
          >
            {last
              ? 'Ver tudo junto'
              : `Tirar mais um (${String(prizes.length - step.index)} no baú)`}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      {canOpen && <ChestBackdrop tier={gift.tier} open={false} />}
      <div className="relative m-auto flex w-full max-w-3xl flex-col items-center gap-4 text-center">
        <h1 className={HEADING}>Seu presente de {gift.year}</h1>
        <Chest
          tier={gift.tier}
          state={step.at}
          className={cn('w-[min(72vw,38vh)]', !canOpen && 'opacity-60 grayscale')}
        />
        {canOpen && (
          <p className="relative font-display text-2xl text-gold sm:text-3xl">
            {chestName(gift.tier)}
          </p>
        )}
        <p className="relative max-w-md text-lg text-balance">
          {canOpen ? availableText(gift, pending) : closedText(gift, today)}
        </p>
        {canOpen && (
          <div className="relative flex flex-wrap justify-center gap-3">
            <Button loading={step.at === 'opening'} onClick={open}>
              {pending ? 'Abrir o baú' : 'Abrir de novo'}
            </Button>
            {gift.claimed && step.at === 'closed' && (
              <Button
                variant="secondary"
                onClick={() => {
                  setStep({ at: 'done' });
                }}
              >
                Ver meus prêmios
              </Button>
            )}
          </div>
        )}
        {!canOpen && gift.window_open && gift.goals.length > 0 && (
          <div className="relative w-full rounded-2xl bg-black/45 p-5">
            <GiftGoals gift={gift} />
          </div>
        )}
      </div>
    </>
  );
}
