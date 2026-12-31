import { lazy, Suspense, useState } from 'react';

import { collectionStep, showpiece, type CharacterLook } from '../../domain/characters/look';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { CharacterFigure } from './CharacterFigure';
import { EntranceFx } from './Entrance';
import { Pedestal } from './Pedestal';
import { standOf } from './stands';

/** O 3D pesa: só é baixado quando alguém pede para girar (ADR-104). */
const Turntable = lazy(() => import('./Turntable').catch(() => ({ default: Unreachable })));

/** Sem internet na primeira vez, a parte 3D não chega: fica o desenho, e o resto da tela segue. */
function Unreachable({ look }: { look: CharacterLook }) {
  return (
    <div className="relative size-full">
      <CharacterFigure look={look} effects={false} className="absolute inset-0" />
      <p className="absolute inset-x-0 bottom-0 rounded-lg bg-black/70 px-3 py-2 text-center text-sm">
        O 3D não chegou. Confira a internet e recarregue a página.
      </p>
    </div>
  );
}

/** O personagem em 3D no pedestal, com o desenho de sempre enquanto a parte 3D chega. */
export function TurnStage({ look, aside = false }: { look: CharacterLook; aside?: boolean }) {
  return (
    <div className="relative size-full">
      <Pedestal glow stand={standOf(look)} />
      <Suspense
        fallback={<CharacterFigure look={look} effects={false} className="relative size-full" />}
      >
        <Turntable look={look} greet moves aside={aside} className="size-full" />
      </Suspense>
      {(showpiece(look) ?? collectionStep(look)) && <EntranceFx key={look.outfit} look={look} />}
    </div>
  );
}

/** Abre a skin numa janela para girar e ver as costas. */
export function TurnButton({
  look,
  name,
  className,
}: {
  look: CharacterLook;
  name: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className={className ?? ''}
        aria-label={`Girar ${name} em 3D`}
        onClick={() => {
          setOpen(true);
        }}
      >
        Girar em 3D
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
          <TurnStage look={look} />
        </div>
      </Dialog>
    </>
  );
}
