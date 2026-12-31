import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';

import type { EventPrize, GameEvent, PrizeType } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Avatar } from '../account/components/Avatar';
import { TurnStage } from '../characters/TurnButton';
import { ProfileBanner } from '../profile/ProfileBanner';
import { bestOfEach, dressed, ITEM_TEXT, type GiftOwner } from './items';
import { useWearGift } from './use-gift';

const LINK =
  'inline-flex h-11 items-center justify-center rounded-lg border border-white/40 bg-black/40 px-5 font-semibold text-white hover:border-white/80';

/** Tudo no lugar: o personagem vestido, em 3D, e o perfil como fica. */
export function Together({
  title = 'Tudo isto é seu',
  banner,
  prizes,
  owner,
  other = null,
  onAgain,
  children,
}: {
  title?: string;
  /** Atrás do nome, quando não veio nenhum. */
  banner: string;
  prizes: readonly EventPrize[];
  owner: GiftOwner;
  /** Outro presente ainda fechado, se houver. */
  other?: GameEvent | null;
  onAgain: () => void;
  /** O que mais há para dizer, no fim. */
  children: ReactNode;
}) {
  const wear = useWearGift();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const mine = bestOfEach(prizes);
  const named = (type: PrizeType) => mine.find((prize) => prize.type === type);
  const [name, border, art] = [named('TITLE'), named('AVATAR_BORDER'), named('PROFILE_BANNER')];
  const decor = named('ROOM_DECOR') !== undefined;
  const profile = [name, border, art].some(Boolean);
  return (
    <div className="relative m-auto grid w-full max-w-7xl items-center gap-6 2xl:max-w-[96rem] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20 2xl:gap-28 short:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] short:items-start">
      {/* A lista pode ser mais alta que a tela: a pessoa fica à vista enquanto ela rola. */}
      <div className="mx-auto aspect-[4/5] h-[44vh] max-w-full max-lg:mb-[6vh] short:mb-0 lg:sticky lg:top-6 lg:mb-0 lg:h-[min(var(--palco-fim,74vh),60rem)] lg:self-start short:h-[78vh]">
        <TurnStage look={dressed(owner.look, prizes)} />
      </div>
      <div className="flex flex-col gap-5">
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-display text-3xl text-balance text-white outline-none max-lg:text-center sm:text-5xl"
        >
          {wear.isSuccess ? 'Tudo no lugar' : title}
        </h1>
        {profile && (
          <div className="relative isolate flex min-h-40 items-end overflow-hidden rounded-2xl border border-gold/60 p-4 text-left sm:min-h-56 sm:p-6">
            <ProfileBanner art={art?.assetRef ?? banner} shaded={false} />
            <span className="absolute inset-0 bg-gradient-to-r from-[#040c1a]/90 via-[#040c1a]/60 via-45% to-transparent" />
            <div className="relative flex items-center gap-5 sm:gap-7">
              <Avatar
                displayName={owner.displayName}
                path={owner.avatarPath}
                border={border?.assetRef ?? null}
                size="lg"
              />
              <div>
                <p className="text-gold">{name?.name}</p>
                <p className="font-display text-2xl leading-tight text-white sm:text-3xl">
                  {owner.displayName}
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 max-lg:justify-center">
          {wear.isSuccess ? (
            <>
              {profile && (
                <Link to="/perfil" className={LINK}>
                  Ver meu perfil
                </Link>
              )}
              <Link to="/companheiros" className={LINK}>
                {decor ? 'Ver a sala' : 'Ver no Salão'}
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
          {other && (
            <Link to={`/presente/${other.key}`} className={cn(LINK, 'border-gold text-gold')}>
              Abrir o de {other.name}
            </Link>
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
          className="grid gap-x-8 gap-y-1.5 text-left text-white sm:grid-cols-2"
        >
          {prizes.map((prize) => (
            <li key={prize.id} className="flex flex-col">
              <span className="font-semibold">{prize.name}</span>
              <span className="text-sm text-gold">{ITEM_TEXT[prize.type].label}</span>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </div>
  );
}
