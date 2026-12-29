import { useEffect, useRef, useState } from 'react';

import {
  closedSkin,
  collectionStep,
  showpiece,
  type CharacterLook,
} from '../../domain/characters/look';
import { SKIN_MOTTOS, type Rarity, type SkinPiece } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Particles } from '../../shared/fx/Effects';
import { useLiveEffects } from '../../shared/fx/prefs';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { AURA_STYLES } from '../characters/aura-styles';
import { CharacterFigure } from '../characters/CharacterFigure';
import { EnteringFigure, Opening } from '../characters/Entrance';
import { Pedestal } from '../characters/Pedestal';
import { standOf } from '../characters/stands';
import { useCompanionActions } from '../companions/use-companions';
import { RarityLabel } from './Rarity';

export interface Revealed {
  piece: SkinPiece;
  name: string;
  rarity: Rarity | null;
  look: CharacterLook;
}

/** Quando a silhueta vira personagem, em milissegundos: o mesmo tempo está em `styles.css`. */
const TURN = 1300;

/** Só a primeira luz da cor: o fundo e o aro usam o mesmo tom. */
const tone = (rgb: string) => `rgb(${rgb})`;

/**
 * A skin que acabou de ser conquistada (ADR-116): a luz baixa, as partículas da coleção chegam, a
 * silhueta sobe no pedestal e ganha cor com a entrada dela; só então vêm o nome e os botões. Com os
 * efeitos desligados, tudo já está lá.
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
    if (lit) {
      actions.current?.querySelector('button')?.focus({ preventScroll: true });
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setLit(true);
    }, TURN);
    return () => {
      window.clearTimeout(timer);
    };
  }, [lit]);
  const kind =
    showpiece(skin.look) ?? closedSkin(skin.look) ?? collectionStep(skin.look)?.legend ?? 'dourada';
  const { glow, floor, particles } = AURA_STYLES[kind];
  const grand = skin.rarity === 'LEGENDARY' || skin.rarity === 'UNIQUE' || completed !== undefined;
  const colors = [tone(floor), tone(glow), '#ffffff'];
  return (
    <Dialog open stage title={skin.name} onClose={onClose}>
      <div
        data-revelacao={lit ? 'pronta' : 'chegando'}
        className={cn(
          'relative isolate flex min-h-dvh flex-col items-center justify-center gap-14 overflow-hidden px-6 py-16 text-center lg:flex-row lg:gap-[6vw] lg:text-left',
          live && 'revela',
        )}
        style={{ '--cor': tone(glow), '--luz': tone(floor) } as React.CSSProperties}
      >
        <div aria-hidden="true" className="revela-fundo absolute inset-0 -z-20" />
        {particles[0] && (
          <div aria-hidden="true" className="revela-ar absolute inset-0 -z-10">
            <Particles kind={particles[0].kind} amount={0.55} size={1.3} />
          </div>
        )}
        <div aria-hidden="true" className="relative aspect-[4/5] h-[min(52dvh,44rem)] lg:h-[74dvh]">
          <Pedestal glow color={tone(floor)} stand={standOf(skin.look)} />
          <div className={cn('relative', !lit && 'revela-vulto')}>
            {lit && live && (
              // A silhueta espera atrás até a entrada terminar: o pedestal nunca fica vazio.
              <CharacterFigure
                look={skin.look}
                pose="vitoria"
                effects={false}
                className="revela-sobra absolute inset-0"
              />
            )}
            <EnteringFigure look={skin.look} play={lit && live ? 1 : 0} pose="vitoria" />
          </div>
          {/* Fitas só no que é raro de verdade: lendária, edição única ou coleção fechada. */}
          {live && grand && (
            <span className="absolute -inset-x-[45%] -inset-y-[12%]">
              <Opening colors={colors} after={TURN + 700} />
            </span>
          )}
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
