import { Link } from 'react-router';

import { openGift } from '../../domain/wardrobe/wardrobe';
import { formatDayMonth } from '../../shared/format';
import { ProfileBanner } from '../profile/ProfileBanner';
import { useWardrobe } from '../progress/use-progress';
import { giftArt } from './gift-art';
import { GiftBox } from './GiftBox';
import { useGiftOwner } from './use-gift';

/** O presente esperando, com a vila acesa atrás. No Início, some depois de aberto. */
export function GiftInvite({ always = false }: { always?: boolean }) {
  const gift = openGift(useWardrobe().data);
  const { displayName } = useGiftOwner();
  const art = giftArt(gift?.series);
  if (!gift || !art || (gift.claimed && !always)) {
    return null;
  }
  return (
    <Link
      to="/presente"
      className="group relative isolate flex min-h-48 items-end overflow-hidden rounded-3xl border border-gold/60 p-5 sm:min-h-72 sm:p-8 xl:min-h-80 2xl:min-h-96"
    >
      <span className="absolute inset-0 -z-20">
        <ProfileBanner art={art.banner} shaded={false} />
      </span>
      <span className="absolute inset-0 -z-10 bg-gradient-to-r from-[#040c1a]/90 via-[#040c1a]/50 via-45% to-transparent" />
      <span className="flex max-w-[62%] flex-col items-start gap-1.5 text-white sm:max-w-[52%]">
        <span className="font-display text-2xl leading-tight text-balance sm:text-4xl 2xl:text-5xl">
          {art.greeting}, {displayName}
        </span>
        <span className="text-sm sm:text-lg">
          {gift.claimed
            ? `Você já abriu. Dá para rever a abertura até ${formatDayMonth(gift.endsOn)}.`
            : `Tem um presente seu aqui. Abra até ${formatDayMonth(gift.endsOn)}.`}
        </span>
        <span className="mt-2 inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent group-hover:bg-accent-hover">
          {gift.claimed ? 'Ver o presente' : 'Abrir o presente'}
        </span>
      </span>
      <GiftBox
        art={art.box}
        state="closed"
        className="absolute bottom-[-7%] right-[-1%] w-[46%] max-w-56 sm:right-auto sm:left-[45%] sm:w-[24%] sm:max-w-80"
      />
    </Link>
  );
}
