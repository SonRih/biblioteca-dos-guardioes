import { lazy, Suspense, useEffect, useState } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { useLiveEffects } from '../../shared/fx/prefs';
import type { View } from './alto/camera';
import type { Grade } from './aura/chegada';
import { glowOf, gradeOf } from './auras';
import { CharacterFigure } from './CharacterFigure';
import { Pedestal } from './Pedestal';
import { standOf } from './stands';

/** O 3D pesa: só é baixado quando alguém pede para girar (ADR-104). */
const Turntable = lazy(() => import('./Turntable').catch(() => ({ default: Unreachable })));

/** Sem internet na primeira vez, a parte 3D não chega: fica o desenho, e o resto da tela segue. */
function Unreachable({
  look,
  onArrive,
}: {
  look: CharacterLook;
  onArrive?: (() => void) | undefined;
}) {
  useEffect(() => {
    onArrive?.();
    // Uma vez só, ao aparecer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="relative size-full">
      <CharacterFigure look={look} effects={false} className="absolute inset-0" />
      <p className="absolute inset-x-0 bottom-0 rounded-lg bg-black/70 px-3 py-2 text-center text-sm">
        O 3D não chegou. Confira a internet e recarregue a página.
      </p>
    </div>
  );
}

/** O personagem em 3D no pedestal, com a foto enquanto a parte 3D chega. */
export function TurnStage({
  look,
  aside = false,
  view = 'corpo',
  entrance = null,
  cue,
  bare = false,
  onArrive,
}: {
  look: CharacterLook;
  aside?: boolean;
  /** A parte que a câmera mostra de perto; o pedestal só aparece com o corpo inteiro ou o mascote. */
  view?: View;
  /** Chega com a entrada desta raridade. */
  entrance?: Grade | null;
  /** Mudou: entra de novo. */
  cue?: string;
  /** Só o personagem, sem botões. */
  bare?: boolean;
  onArrive?: (() => void) | undefined;
}) {
  return (
    <div className="group/palco relative size-full">
      <Pedestal
        glow
        color={glowOf(look)}
        stand={standOf(look)}
        className={cn(
          // Na entrada da lendária, a câmera começa em cima da pessoa.
          'transition-opacity duration-300 group-has-[[data-perto]]/palco:opacity-0',
          view !== 'corpo' && view !== 'mascote' && 'opacity-0',
        )}
      />
      <Suspense
        fallback={
          !entrance && (
            <CharacterFigure look={look} effects={false} className="relative size-full" />
          )
        }
      >
        <Turntable
          look={look}
          greet
          moves={!bare}
          controls={!bare}
          aside={aside}
          view={view}
          arrival={entrance}
          {...(cue !== undefined && { cue })}
          onArrive={onArrive}
          className="size-full"
        />
      </Suspense>
    </div>
  );
}

/** Abre a skin numa janela: ela faz a entrada dela e depois gira com o dedo. */
export function TurnButton({
  look,
  name,
  label = 'Ver em cena',
  className,
}: {
  look: CharacterLook;
  name: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const live = useLiveEffects();
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className={className ?? ''}
        aria-label={`${label}: ${name}`}
        onClick={() => {
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog
        open={open}
        title={name}
        description="Arraste para girar."
        className="max-w-xl overflow-x-hidden lg:max-w-4xl"
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className="mx-auto aspect-[4/5] h-[min(62dvh,34rem)] max-w-full lg:h-[min(74dvh,60rem)]">
          <TurnStage look={look} entrance={live ? gradeOf(look) : null} />
        </div>
      </Dialog>
    </>
  );
}
