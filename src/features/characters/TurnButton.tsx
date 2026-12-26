import { lazy, Suspense, useState } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { CharacterFigure } from './CharacterFigure';
import { Pedestal } from './Pedestal';

/** O 3D pesa: só é baixado quando alguém pede para girar (ADR-104). */
const Turntable = lazy(() => import('./Turntable'));

/** O personagem em 3D no pedestal, com o desenho de sempre enquanto a parte 3D chega. */
export function TurnStage({ look, aside = false }: { look: CharacterLook; aside?: boolean }) {
  return (
    <div className="relative size-full">
      <Pedestal glow />
      <Suspense
        fallback={<CharacterFigure look={look} effects={false} className="relative size-full" />}
      >
        <Turntable look={look} greet aside={aside} className="size-full" />
      </Suspense>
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
        className="max-w-xl overflow-x-hidden"
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className="mx-auto aspect-[4/5] h-[min(62dvh,34rem)] max-w-full">
          <TurnStage look={look} />
        </div>
      </Dialog>
    </>
  );
}
