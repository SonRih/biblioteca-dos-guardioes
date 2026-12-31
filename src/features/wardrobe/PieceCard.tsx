import type { ReactNode } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { claimable, displayLook, type WardrobePiece } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useToast } from '../../shared/ui/toast-context';
import { TurnButton } from '../characters/TurnButton';
import { useCompanionActions } from '../companions/use-companions';
import { HowEarned } from './HowEarned';
import { MissionAction } from './MissionAction';
import { RarityLabel } from './Rarity';
import { RARITY_FRAMES } from './rarity-frames';
import { RewardArt } from './RewardArt';
import { withPiece } from './wear';

/** Efeito ou pedestal (ADR-097, ADR-125): usar, resgatar ou a missão que o dá. */
export function PieceCard({
  piece,
  look,
  onClaimed,
}: {
  piece: WardrobePiece;
  look: CharacterLook;
  onClaimed: () => void;
}) {
  const { setLook } = useCompanionActions();
  const toast = useToast();
  const worn = withPiece(displayLook(look), piece.assetRef, true);
  if (!worn) return null;
  const stand = piece.type === 'CHARACTER_STAND';
  const on = stand ? worn.stand === look.stand : worn.aura === look.aura;
  const owned = piece.unlockedAt !== null;
  const frame = RARITY_FRAMES[piece.rarity ?? 'UNCOMMON'];
  let action: ReactNode;
  if (owned) {
    action = (
      <Button
        variant={on ? 'secondary' : 'primary'}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: withPiece(look, piece.assetRef, !on) },
            {
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível trocar. Nada mudou.' });
              },
            },
          );
        }}
      >
        {on ? 'Tirar' : 'Usar'}
      </Button>
    );
  } else {
    action = <MissionAction item={piece} track="EXTRA" onClaimed={onClaimed} />;
  }
  return (
    <li
      id={piece.id}
      data-item={piece.assetRef}
      className={cn(
        'relative isolate flex scroll-mt-40 flex-col gap-4 overflow-hidden rounded-2xl border p-3 sm:p-5',
        frame.border,
      )}
      style={{
        backgroundImage: `radial-gradient(circle at 50% 30%, ${frame.light}, transparent 62%)`,
      }}
    >
      <RewardArt
        skin={null}
        assetRef={piece.assetRef}
        look={look}
        className={cn(
          'mx-auto w-full',
          stand ? 'max-w-64' : 'max-w-52',
          !owned && !piece.chosen && !claimable(piece) && 'opacity-80 saturate-[0.65]',
        )}
      />
      <div className="mt-auto flex flex-1 flex-col gap-3">
        <h3 className="font-display text-lg leading-tight sm:text-xl">
          {piece.name}
          <RarityLabel rarity={piece.rarity} className="mt-1" />
        </h3>
        <HowEarned item={piece} />
        {action}
        <div className="mt-auto flex flex-wrap gap-2">
          <TurnButton look={worn} name={piece.name} className="flex-1 whitespace-nowrap" />
        </div>
      </div>
    </li>
  );
}
