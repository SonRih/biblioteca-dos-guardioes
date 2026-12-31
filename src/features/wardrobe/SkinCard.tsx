import { useState, type ReactNode } from 'react';

import { fullLegend, showpiece, type CharacterLook } from '../../domain/characters/look';
import { skinModel } from '../../domain/wardrobe/models';
import {
  claimable,
  displaySkin,
  SKIN_MOTTOS,
  stageOpen,
  wearSkin,
  type WardrobeSkin,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useToast } from '../../shared/ui/toast-context';
import { CharacterFigure } from '../characters/CharacterFigure';
import { StagePicker } from '../characters/StagePicker';
import { TurnButton } from '../characters/TurnButton';
import { useCompanionActions } from '../companions/use-companions';
import { eventInfo } from './event';
import { HowEarned } from './HowEarned';
import { MissionAction } from './MissionAction';
import { RarityLabel } from './Rarity';
import { RARITY_FRAMES } from './rarity-frames';

/** Uma skin: vestir, resgatar ou a missão que a dá. */
export function SkinCard({
  skin,
  look,
  waiting = null,
  onClaimed,
}: {
  skin: WardrobeSkin;
  look: CharacterLook;
  /** A etapa anterior da coleção, ainda não resgatada. */
  waiting?: WardrobeSkin | null;
  onClaimed: () => void;
}) {
  const { setLook } = useCompanionActions();
  const toast = useToast();
  const owned = skin.unlockedAt !== null;
  const worn = look.outfit === skin.piece && look.hat === skin.piece;
  // Só a lendária feita de peças tem estágios; o personagem pronto já vem completo (ADR-120).
  const legend = fullLegend({ outfit: skin.piece, hat: skin.piece }) !== null;
  // Skin de festa também se apresenta (ADR-107): cartão largo e entrada própria.
  const show = showpiece(wearSkin(look, skin.piece)) !== null;
  const wide = skin.legendary || show;
  const frame = skin.rarity ? RARITY_FRAMES[skin.rarity] : undefined;
  const [stage, setStage] = useState(worn ? look.stage : null);
  const wearing = worn && look.stage === stage;
  const dressed = { ...wearSkin(look, skin.piece), stage };
  // Na vitrine, a foto de quem apresenta a skin; em 3D, ela aparece em quem vai usar.
  const shown = wearing ? dressed : { ...skinModel(skin.piece), stage };
  let action: ReactNode;
  if (owned && !stageOpen(stage, skin.finished)) {
    action = <p className="text-sm text-muted">Você está vendo como ela vai ficar.</p>;
  } else if (owned) {
    action = (
      <Button
        variant={wearing ? 'secondary' : 'primary'}
        disabled={wearing}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: dressed },
            {
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível vestir a skin.' });
              },
            },
          );
        }}
      >
        {wearing ? 'Vestindo' : 'Vestir'}
      </Button>
    );
  } else if (skin.eventSeries) {
    action = <p className="text-sm text-muted">{eventInfo(skin.eventSeries)?.source}</p>;
  } else {
    action = <MissionAction item={skin} track="SKIN" waiting={waiting} onClaimed={onClaimed} />;
  }
  return (
    <li
      id={skin.id}
      data-skin={skin.piece}
      className={cn(
        'relative isolate flex scroll-mt-40 flex-col gap-4 overflow-hidden rounded-2xl border p-3 sm:p-5',
        wide && 'col-span-2 sm:flex-row sm:items-center',
        frame?.border ?? 'border-border',
      )}
      style={
        frame && {
          backgroundImage: `radial-gradient(circle at ${wide ? '26% 50%' : '50% 30%'}, ${frame.light}, transparent 62%)`,
        }
      }
    >
      <CharacterFigure
        look={shown}
        className={cn(
          'mx-auto w-full',
          wide ? 'max-w-80 shrink-0 sm:w-[48%]' : 'max-w-68',
          !owned &&
            !skin.chosen &&
            (waiting !== null || !claimable(skin)) &&
            'opacity-80 saturate-[0.65]',
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3
          className={cn(
            'font-display text-lg leading-tight sm:text-xl',
            skin.legendary && 'text-gold',
            wide && 'sm:text-2xl',
          )}
        >
          {skin.name}
          <RarityLabel rarity={skin.rarity} className="mt-1" />
        </h3>
        {SKIN_MOTTOS[skin.piece] && (
          <p className="text-sm text-muted">{SKIN_MOTTOS[skin.piece]}.</p>
        )}
        {legend && owned && (
          <StagePicker value={stage} finished={skin.finished} onChange={setStage} />
        )}
        <HowEarned item={skin} />
        {action}
        <div className="mt-auto flex flex-wrap gap-2">
          <TurnButton
            look={wearing ? dressed : { ...displaySkin(look, skin.piece), stage }}
            name={skin.name}
            className="flex-1 whitespace-nowrap"
          />
        </div>
      </div>
    </li>
  );
}
