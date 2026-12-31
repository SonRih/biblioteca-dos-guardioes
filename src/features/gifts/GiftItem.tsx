import { PRESETS, type CharacterLook } from '../../domain/characters/look';
import type { EventPrize, WardrobeItem } from '../../domain/wardrobe/wardrobe';
import { Avatar } from '../account/components/Avatar';
import { RoomScene } from '../companions/RoomScene';
import { useMyRoom } from '../companions/use-companions';
import { ProfileBanner } from '../profile/ProfileBanner';
import type { GiftOwner } from './items';
import { KeepsakeCard } from './KeepsakeCard';

/** A sala da própria pessoa; sem herói em destaque ainda, um modelo faz companhia. */
function Room({ look, decor }: { look: CharacterLook; decor: string | null }) {
  const { level, friend } = useMyRoom();
  return (
    <RoomScene
      level={level}
      mine={look}
      friend={friend ?? PRESETS[0]?.look ?? null}
      decor={decor}
      // No celular aparece o lado da decoração; com largura, a sala inteira.
      className="absolute left-[-16%] top-0 h-full sm:left-1/2 sm:-translate-x-1/2"
    />
  );
}

/** O item como ele fica: na foto da pessoa, no perfil e na sala. O que é do personagem aparece nele (`PrizeShow`). */
export function GiftItem({
  prize,
  owner,
  item,
}: {
  prize: EventPrize;
  owner: GiftOwner;
  /** O registro guardado, quando já foi ganho (o cartão tem o texto dele). */
  item: WardrobeItem | undefined;
}) {
  switch (prize.type) {
    case 'KEEPSAKE':
      return (
        <KeepsakeCard
          assetRef={prize.assetRef ?? ''}
          keepsake={item?.keepsake ?? null}
          name={owner.displayName}
          className="w-[min(88vw,46rem)] -rotate-1"
        />
      );
    case 'AVATAR_BORDER':
      return (
        <div className="p-16 scale-[1.7] sm:p-24 sm:scale-[2.4]">
          <Avatar
            displayName={owner.displayName}
            path={owner.avatarPath}
            border={prize.assetRef}
            size="xl"
          />
        </div>
      );
    case 'PROFILE_BANNER':
      return (
        <div className="relative aspect-[5/2] w-[min(90vw,58rem)] overflow-hidden rounded-2xl border-2 border-gold/70 shadow-2xl shadow-black/60">
          <ProfileBanner art={prize.assetRef} shaded={false} />
        </div>
      );
    case 'ROOM_DECOR':
      return (
        <div className="relative aspect-video w-[90vw] overflow-hidden sm:aspect-[5/2] sm:w-[min(90vw,150vh,72rem)] rounded-2xl border-2 border-gold/70 shadow-2xl shadow-black/60">
          <Room look={owner.look} decor={prize.assetRef} />
        </div>
      );
    case 'TITLE':
      return (
        <div className="max-w-[90vw] rounded-2xl border-2 border-gold bg-[#0d2a20]/95 px-7 py-8 text-center font-display shadow-[0_0_80px_rgb(240_188_78/0.4)] sm:px-16 sm:py-12">
          <p className="text-xl text-gold sm:text-4xl">{prize.name}</p>
          <p className="mt-1 text-4xl text-balance text-white sm:text-7xl">{owner.displayName}</p>
        </div>
      );
    default:
      return null;
  }
}
