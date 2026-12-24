import { useState } from 'react';
import { Link } from 'react-router';

import type { YearGift } from '../../domain/stats/retrospective';
import { cn } from '../../shared/cn';
import { formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useUserClock } from '../journey/use-journey';
import { ProfileBanner } from '../profile/ProfileBanner';
import { vars } from './motion';
import { useClaimYearGift } from './use-retrospective';

const GIFT_TYPE_LABELS: Record<YearGift['items'][number]['type'], string> = {
  TITLE: 'Título',
  AVATAR_BORDER: 'Moldura da foto',
  PROFILE_BANNER: 'Banner do perfil',
};

function GiftItemPreview({ item }: { item: YearGift['items'][number] }) {
  const account = useAccount();
  const profile = account.data?.profile;
  if (item.type === 'PROFILE_BANNER') {
    return (
      <div className="relative h-20 w-full overflow-hidden rounded-lg sm:h-32">
        <ProfileBanner art={item.asset_ref} />
      </div>
    );
  }
  return (
    <div className="flex h-20 items-center justify-center sm:h-32">
      {item.type === 'AVATAR_BORDER' ? (
        <Avatar
          displayName={profile?.displayName ?? 'Você'}
          path={profile?.avatarPath ?? null}
          border={item.asset_ref}
          size="lg"
        />
      ) : (
        <span className="rounded-full border border-gold/60 bg-gold/10 px-4 py-1.5 font-display text-gold">
          {item.name}
        </span>
      )}
    </div>
  );
}

/** Caixa própria em SVG: a tampa salta quando o presente abre. */
function GiftBox({ state }: { state: 'closed' | 'opening' | 'open' }) {
  return (
    <svg
      viewBox="0 0 240 230"
      aria-hidden="true"
      className={cn(
        'overflow-visible',
        state === 'open' ? 'w-[min(40vw,22vh)]' : 'w-[min(56vw,32vh)]',
        state === 'closed' && 'retro-box-idle',
        state === 'opening' && 'retro-box-shake',
      )}
    >
      <ellipse cx="120" cy="220" rx="100" ry="9" fill="#000" opacity="0.45" />
      <path d="M30 100h180v104a12 12 0 0 1-12 12H42a12 12 0 0 1-12-12Z" fill="#c9421f" />
      <path d="M120 100h90v104a12 12 0 0 1-12 12h-78Z" fill="#a83316" />
      <path d="M102 100h36v116h-36Z" fill="#f0a63a" />
      <g className={state === 'open' ? 'retro-lid-off' : undefined}>
        <path d="M20 66a8 8 0 0 1 8-8h184a8 8 0 0 1 8 8v36H20Z" fill="#e2552c" />
        <path d="M120 58h92a8 8 0 0 1 8 8v36H120Z" fill="#c9421f" />
        <path d="M100 58h40v44h-40Z" fill="#ffc261" />
        <path
          d="M120 58C96 6 44 6 48 36c3 20 44 24 72 22Zm0 0c24-52 76-52 72-22-3 20-44 24-72 22Z"
          fill="#ffc261"
        />
        <path
          d="M113 50C98 26 68 20 68 34c0 10 24 16 45 16Zm14 0c15-24 45-30 45-16 0 10-24 16-45 16Z"
          fill="#b87316"
        />
        <circle cx="120" cy="54" r="11" fill="#f0a63a" />
      </g>
    </svg>
  );
}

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
            className="retro-confetti absolute left-1/2 top-[42%] h-4 w-2 rounded-[1px]"
            style={{
              backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
              ...vars({
                '--x': `${(Math.cos(angle) * reach).toFixed(1)}vw`,
                '--y': `${(Math.sin(angle) * reach - 14).toFixed(1)}vh`,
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

export function GiftScene({ gift }: { gift: YearGift }) {
  const claim = useClaimYearGift(gift.year);
  const { today } = useUserClock();
  const [justOpened, setJustOpened] = useState(false);
  const closes = formatLocalDate(gift.closes_on, 'long');
  const available = gift.window_open && gift.eligible;
  const revealed = gift.claimed || justOpened;

  if (!revealed) {
    return (
      <div className="m-auto flex w-full max-w-2xl flex-col items-center gap-6 text-center">
        <h1 className="font-display text-3xl text-balance sm:text-5xl">
          Seu presente de {gift.year}
        </h1>
        <GiftBox state={claim.isPending ? 'opening' : 'closed'} />
        <p className="max-w-md text-lg text-balance">
          {available
            ? `Um título, uma moldura e um banner que só existem em ${String(gift.year)}. Dá para abrir até ${closes}.`
            : !gift.window_open
              ? gift.opens_on > today
                ? `O presente de ${String(gift.year)} abre em ${formatLocalDate(gift.opens_on, 'long')}.`
                : `A janela do presente de ${String(gift.year)} fechou em ${closes}. Cada ano tem o seu, e ele não volta.`
              : `O presente de ${String(gift.year)} é de quem zerou pelo menos um jogo no ano. Registre uma conclusão de ${String(gift.year)} até ${closes} e volte aqui para abrir o seu.`}
        </p>
        {available && (
          <Button
            loading={claim.isPending}
            onClick={() => {
              claim.mutate(undefined, {
                onSuccess: () => {
                  setJustOpened(true);
                },
              });
            }}
          >
            Abrir o presente
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      {justOpened && <Confetti />}
      <div className="m-auto flex w-full max-w-4xl flex-col items-center gap-6 text-center">
        <h1 className="font-display text-3xl text-balance sm:text-5xl">
          Seu presente de {gift.year}
        </h1>
        {justOpened && (
          <div className="pt-8 max-sm:hidden">
            <GiftBox state="open" />
          </div>
        )}
        <ul className="grid w-full gap-3 sm:grid-cols-3 sm:gap-4">
          {gift.items.map((item, index) => (
            <li
              key={item.id}
              className={cn(
                'grid grid-cols-2 items-center gap-3 rounded-xl border-2 border-gold/70 bg-[#1a1408] p-3 sm:flex sm:flex-col sm:items-stretch',
                justOpened && 'retro-flip',
              )}
              style={vars({ '--d': `${String(450 + index * 220)}ms` })}
            >
              <GiftItemPreview item={item} />
              <div>
                <p className="text-sm text-gold">{GIFT_TYPE_LABELS[item.type]}</p>
                <p className="font-display text-lg">{item.name}</p>
              </div>
            </li>
          ))}
        </ul>
        <p>É seu para sempre, e esta edição não volta.</p>
        <Link
          to="/configuracoes/perfil"
          className="inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-hover"
        >
          Equipar no perfil
        </Link>
      </div>
    </>
  );
}
