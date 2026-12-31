import type { CharacterLook } from '../../domain/characters/look';
import { skinModel } from '../../domain/wardrobe/models';
import { displayLook, type SkinPiece } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { CharacterFigure } from '../characters/CharacterFigure';
import { OnStand } from '../characters/OnStand';
import { petPhoto } from '../characters/photos';
import { petIn, withPiece } from './wear';

/** A recompensa como ela é: a skin em quem a apresenta, o mascote sozinho, e o efeito ou o pedestal em quem vai usar. */
export function RewardArt({
  skin,
  assetRef,
  look,
  ghost = false,
  className,
}: {
  skin: SkinPiece | null;
  assetRef: string | null;
  look: CharacterLook;
  /** Só o vulto: ainda não foi escolhida. */
  ghost?: boolean;
  className?: string;
}) {
  const shape = cn(className, ghost && 'opacity-70 brightness-0');
  if (skin) {
    return <CharacterFigure look={skinModel(skin)} effects={!ghost} className={shape} />;
  }
  const pet = petIn(assetRef ?? '');
  const photo = pet && petPhoto(pet);
  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className={cn('object-contain', shape)}
      />
    );
  }
  const worn = withPiece(displayLook(look), assetRef ?? '', true);
  if (!worn) return null;
  return assetRef?.startsWith('pedestal-') ? (
    <span className={cn('relative block aspect-[4/5]', shape)}>
      <span className="absolute inset-x-[13%] top-[5%]">
        <OnStand look={worn} />
      </span>
    </span>
  ) : (
    <CharacterFigure look={worn} className={shape} />
  );
}
