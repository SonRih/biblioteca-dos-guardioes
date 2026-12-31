import { useEffect, useRef, useState } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import {
  lookColor,
  SKIN_MOTTOS,
  type Rarity,
  type SkinPiece,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { useLiveEffects } from '../../shared/fx/prefs';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { TurnStage } from '../characters/TurnButton';
import { useCompanionActions } from '../companions/use-companions';
import { RarityLabel } from './Rarity';

export interface Revealed {
  piece: SkinPiece;
  name: string;
  rarity: Rarity | null;
  look: CharacterLook;
}

/**
 * A skin que acabou de ser conquistada (ADR-116 e ADR-124): a luz baixa e ela chega em 3D, com a entrada da raridade dela; só então
 * vêm o nome e os botões. Com os efeitos desligados, tudo já está lá.
 */
export function SkinReveal({
  skin,
  completed,
  onClose,
}: {
  skin: Revealed;
  /** Nome da coleção que esta skin acabou de completar. */
  completed?: string | undefined;
  onClose: () => void;
}) {
  const live = useLiveEffects();
  const { setLook } = useCompanionActions();
  const [lit, setLit] = useState(!live);
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (lit) actions.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [lit]);
  const color = lookColor(skin.look);
  return (
    <Dialog open stage title={skin.name} onClose={onClose}>
      <div
        data-revelacao={lit ? 'pronta' : 'chegando'}
        className={cn(
          'relative isolate flex min-h-dvh flex-col items-center justify-center gap-14 overflow-hidden px-6 py-16 text-center lg:flex-row lg:gap-[6vw] lg:text-left',
          live && 'revela',
        )}
        style={{ '--cor': color, '--luz': color } as React.CSSProperties}
      >
        <div aria-hidden="true" className="revela-fundo absolute inset-0 -z-20" />
        <div className="relative aspect-[4/5] h-[min(52dvh,44rem)] lg:h-[74dvh]">
          <TurnStage
            look={skin.look}
            entrance={live}
            onArrive={() => {
              setLit(true);
            }}
          />
        </div>
        <div
          ref={actions}
          className={cn(
            'flex max-w-md flex-col items-center gap-3 lg:items-start',
            !lit && 'invisible',
            lit && live && 'revela-texto',
          )}
        >
          <RarityLabel rarity={skin.rarity} large />
          <p className="font-display text-4xl leading-tight text-balance sm:text-5xl 2xl:text-6xl">
            {skin.name}
          </p>
          {SKIN_MOTTOS[skin.piece] && <p className="text-lg">{SKIN_MOTTOS[skin.piece]}.</p>}
          {completed && (
            <p className="text-gold">
              Coleção {completed} completa. O pedestal dela agora serve para qualquer roupa.
            </p>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Button
              loading={setLook.isPending}
              onClick={() => {
                setLook.mutate({ companionId: null, look: skin.look }, { onSuccess: onClose });
              }}
            >
              Vestir agora
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Depois
            </Button>
          </div>
          {setLook.isError && (
            <p role="alert">Não foi possível vestir a skin. Ela já é sua: tente de novo.</p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
