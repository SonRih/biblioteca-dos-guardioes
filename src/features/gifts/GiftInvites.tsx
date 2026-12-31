import { Link } from 'react-router';

import { openGifts, type GameEvent } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { formatDayMonth } from '../../shared/format';
import { ProfileBanner } from '../profile/ProfileBanner';
import { useWardrobe } from '../progress/use-progress';
import { giftArt, type GiftArt } from './gift-art';
import { GiftBox } from './GiftBox';
import { useGiftOwner } from './use-gift';

/** O presente esperando, com a cena dele atrás. */
function Invite({ gift, art, alone }: { gift: GameEvent; art: GiftArt; alone: boolean }) {
  const { displayName } = useGiftOwner();
  return (
    <Link
      to={`/presente/${gift.key}`}
      className={cn(
        'group relative isolate flex min-h-48 items-end overflow-hidden rounded-3xl border border-gold/60 p-5 sm:min-h-72 sm:p-8',
        alone && 'xl:min-h-80 2xl:min-h-96',
      )}
    >
      <span className="absolute inset-0 -z-20">
        <ProfileBanner art={art.banner} shaded={false} />
      </span>
      <span className="absolute inset-0 -z-10 bg-gradient-to-r from-[#040c1a]/90 via-[#040c1a]/50 via-45% to-transparent" />
      <span className="flex max-w-[62%] flex-col items-start gap-1.5 text-white sm:max-w-[52%]">
        <span
          className={cn(
            'font-display text-2xl leading-tight text-balance sm:text-4xl',
            alone && '2xl:text-5xl',
          )}
        >
          {art.greeting}, {displayName}
        </span>
        <span className="text-sm sm:text-lg">
          Tem um presente seu aqui.
          {gift.endsOn && ` Abra até ${formatDayMonth(gift.endsOn)}.`}
        </span>
        <span className="mt-2 inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent group-hover:bg-accent-hover">
          Abrir o presente
        </span>
      </span>
      <GiftBox
        art={art.box}
        state="closed"
        className={cn(
          'absolute bottom-[-7%] right-[-1%] w-[46%] max-w-56 sm:max-w-80',
          alone ? 'sm:right-auto sm:left-[45%] sm:w-[24%]' : 'sm:w-[34%]',
        )}
      />
    </Link>
  );
}

/** Os presentes fechados. `always` mostra também os já abertos, para rever, enquanto a data deixa. */
export function GiftInvites({ always = false }: { always?: boolean }) {
  const gifts = openGifts(useWardrobe().data).flatMap((gift) => {
    const art = giftArt(gift.key);
    return art ? [{ gift, art }] : [];
  });
  const closed = gifts.filter(({ gift }) => !gift.claimed);
  const opened = always ? gifts.filter(({ gift }) => gift.claimed) : [];
  if (closed.length + opened.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      {closed.length > 0 && (
        <div className={cn('grid gap-4', closed.length > 1 && 'xl:grid-cols-2')}>
          {closed.map(({ gift, art }) => (
            <Invite key={gift.key} gift={gift} art={art} alone={closed.length === 1} />
          ))}
        </div>
      )}
      {opened.length > 0 && (
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          {opened.map(({ gift }) => (
            <Link
              key={gift.key}
              to={`/presente/${gift.key}`}
              className="text-accent underline underline-offset-4"
            >
              Rever a abertura: {gift.name}
            </Link>
          ))}
        </p>
      )}
    </div>
  );
}
