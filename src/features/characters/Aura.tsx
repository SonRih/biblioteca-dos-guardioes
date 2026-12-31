import { useEffect, useRef } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { useLiveEffects } from '../../shared/fx/prefs';
import { type AuraPlace, BOX_STYLE } from './aura/caixa';
import { auraOf } from './auras';

/**
 * O efeito em volta do personagem (ADR-124): a luz da cor dele, que aparece na hora, e o desenho em duas telas, uma atrás e outra
 * na frente. O motor só desce quando alguém na tela tem efeito.
 */
export function Aura({
  look,
  place,
  close = false,
}: {
  look: CharacterLook;
  place: AuraPlace;
  /** Câmera de perto: o da frente esconderia o que se está escolhendo. */
  close?: boolean;
}) {
  const behind = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const live = useLiveEffects();
  const aura = auraOf(look);
  const name = aura?.name ?? null;
  useEffect(() => {
    if (!name) return undefined;
    let stop: (() => void) | null = null;
    let gone = false;
    import('./aura/tela').then(
      ({ runAura }) => {
        if (!gone && behind.current && front.current)
          stop = runAura([behind.current, front.current], name, place, { animate: live });
      },
      () => {
        // Sem o motor fica a luz.
      },
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [name, place, live]);
  if (!aura) return null;
  return (
    <>
      <span
        className="pointer-events-none absolute inset-x-[2%] top-[8%] -z-20 aspect-square rounded-full opacity-30"
        style={{ background: `radial-gradient(closest-side, ${aura.color}, transparent)` }}
      />
      <span
        className="pointer-events-none absolute inset-x-[6%] bottom-[2%] -z-20 h-[13%] rounded-[50%] opacity-60"
        style={{ background: `radial-gradient(closest-side, ${aura.color}, transparent)` }}
      />
      {name && (
        <>
          <canvas
            ref={behind}
            aria-hidden="true"
            data-efeito={name}
            className={cn(
              'pointer-events-none absolute -z-10 max-w-none transition-opacity duration-500',
              close && 'opacity-50',
            )}
            style={BOX_STYLE}
          />
          <canvas
            ref={front}
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute max-w-none transition-opacity duration-500',
              close && 'opacity-0',
            )}
            style={BOX_STYLE}
          />
        </>
      )}
    </>
  );
}
