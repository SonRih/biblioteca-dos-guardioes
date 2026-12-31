import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { atStage, callPet, type CharacterLook } from '../../domain/characters/look';
import { PET_STAGES, petKind, RIDE_LEVEL, type PetName } from '../../domain/characters/pets';
import { claimable, displayLook, type WardrobePiece } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useToast } from '../../shared/ui/toast-context';
import { PetLevel, PetStages } from '../characters/PetGrowth';
import { petPhoto } from '../characters/photos';
import { TurnButton } from '../characters/TurnButton';
import { useCompanionActions } from '../companions/use-companions';
import { useClaimSkin } from '../progress/use-progress';
import { QuestList } from './QuestList';
import { RarityLabel } from './Rarity';
import { RARITY_FRAMES, rarityLight } from './rarity-frames';

const ADULT = PET_STAGES.length - 1;

/** Um mascote (ADR-123): o nível dele e as fases, ou como ganhar. */
export function PetCard({
  piece,
  name,
  look,
}: {
  piece: WardrobePiece;
  name: PetName;
  look: CharacterLook;
}) {
  const claim = useClaimSkin();
  const { setLook } = useCompanionActions();
  const toast = useToast();
  const { motto, mount } = petKind(name);
  const owned = piece.unlockedAt !== null;
  const growth = owned ? piece.growth : null;
  const level = growth?.level ?? null;
  const rarity = piece.rarity ?? 'UNCOMMON';
  const together = look.pet === name;
  const now = PET_STAGES.findLastIndex(({ from }) => (level ?? 0) >= from);
  // Por ganhar, aparece como fica um dia; ganho, como está hoje.
  const photo = level === null ? petPhoto(name) : petPhoto(name, now);
  let action: ReactNode;
  if (owned) {
    action = (
      <Button
        variant={together ? 'secondary' : 'primary'}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: callPet(look, together ? null : name, level ?? 1) },
            {
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível trocar. Nada mudou.' });
              },
            },
          );
        }}
      >
        {together ? 'Deixar em casa' : 'Levar comigo'}
      </Button>
    );
  } else if (claimable(piece)) {
    action = (
      <Button
        loading={claim.isPending}
        onClick={() => {
          claim.mutate({ id: piece.id, name: piece.name });
        }}
      >
        Resgatar
      </Button>
    );
  } else {
    action = <QuestList quests={piece.quests} />;
  }
  return (
    <li
      id={piece.id}
      data-item={piece.assetRef}
      className={cn(
        'flex flex-col gap-4 rounded-2xl border bg-surface p-3 sm:p-5 lg:flex-row',
        RARITY_FRAMES[rarity].border,
      )}
    >
      <div
        className="flex w-full shrink-0 items-center justify-center self-stretch rounded-xl lg:w-[38%]"
        style={{ backgroundImage: rarityLight(rarity) }}
      >
        {photo && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className={cn(
              'aspect-square w-full max-w-64 object-contain 2xl:max-w-80 drop-shadow-[0_14px_16px_rgb(0_0_0/0.45)]',
              !owned && !claimable(piece) && 'saturate-[0.6]',
            )}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3 className="font-display text-lg leading-tight sm:text-xl">
          {piece.name}
          <RarityLabel rarity={piece.rarity} className="mt-1" />
        </h3>
        <p className="text-sm text-muted">
          {motto}.{mount && ` Carrega você a partir do nível ${String(RIDE_LEVEL)}.`}
        </p>
        {growth && <PetLevel growth={growth} />}
        <PetStages name={name} level={level} />
        <div className="mt-auto flex flex-col gap-2">
          {action}
          <div className="flex flex-wrap gap-2">
            {together && (
              <Link
                to="/personagem?parte=mascote"
                className="inline-flex h-9 flex-1 items-center justify-center rounded-md border border-border-strong bg-surface-raised px-3 text-sm font-medium whitespace-nowrap hover:border-accent/60"
              >
                Traje e cores
              </Link>
            )}
            <TurnButton
              look={atStage(callPet(displayLook(look), name, 1), ADULT)}
              name={piece.name}
              label={mount ? 'Ver adulto, com você montado' : 'Ver adulto em 3D'}
              className="flex-1 whitespace-nowrap"
            />
          </div>
        </div>
      </div>
    </li>
  );
}
