import type { ReactNode } from 'react';

import {
  claimable,
  currentMission,
  missions,
  type Track,
  type WardrobePiece,
  type WardrobeSkin,
} from '../../domain/wardrobe/wardrobe';
import { Button } from '../../shared/ui/Button';
import { useChooseQuest, useClaimSkin, useWardrobe } from '../progress/use-progress';
import { QuestList, QuestSteps } from './QuestList';

/** Recompensa que ainda falta (ADR-125): as etapas da missão e o que dá para fazer com ela agora. */
export function MissionAction({
  item,
  track,
  waiting = null,
  onClaimed,
}: {
  item: WardrobeSkin | WardrobePiece;
  track: Track;
  /** A etapa anterior da coleção, ainda não resgatada. */
  waiting?: WardrobeSkin | null;
  /** Quem mostra a conquista do próprio jeito; sem isto, sai um recado. */
  onClaimed?: () => void;
}) {
  const wardrobe = useWardrobe().data;
  const claim = useClaimSkin();
  const choose = useChooseQuest();
  if (claimable(item) && !waiting) {
    return (
      <Button
        loading={claim.isPending}
        onClick={() => {
          claim.mutate(
            { id: item.id, name: item.name, quiet: onClaimed !== undefined },
            { onSuccess: () => onClaimed?.() },
          );
        }}
      >
        Resgatar
      </Button>
    );
  }
  const level = wardrobe?.level ?? 1;
  const current = wardrobe && currentMission(missions(wardrobe), track);
  const started = item.quests.some(({ value }) => value > 0);
  let next: ReactNode;
  if (waiting) {
    next = <p className="text-sm font-medium">Resgate {waiting.name} para liberar.</p>;
  } else if (item.minLevel !== null && level < item.minLevel) {
    next = (
      <p className="text-sm font-medium">
        A missão abre no nível {item.minLevel}. Você está no {level}.
      </p>
    );
  } else if (item.chosen) {
    next = wardrobe?.choosing && (
      <p className="text-sm font-medium text-accent">É a sua missão de agora</p>
    );
  } else {
    next = (
      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          loading={choose.isPending}
          onClick={() => {
            choose.mutate({ id: item.id, name: item.name });
          }}
        >
          {started ? 'Retomar esta missão' : 'Escolher esta missão'}
        </Button>
        {current && (
          <p className="text-sm text-muted">
            Entra no lugar de {current.name}, que fica guardada como está.
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {started || item.chosen ? (
        <QuestList quests={item.quests} />
      ) : (
        <QuestSteps quests={item.quests} />
      )}
      {next}
    </div>
  );
}
