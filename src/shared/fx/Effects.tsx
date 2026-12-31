import { useEffect, useRef, type RefObject } from 'react';

import { cn } from '../cn';
import { runParticles, type ParticleName } from './particles';
import { useLiveEffects } from './prefs';
import { ribbons } from './show';
import { useShow } from './use-show';

/** Partículas por cima do que estiver no mesmo espaço. Paradas quando a pessoa desliga os efeitos. */
export function Particles({
  kind,
  amount = 1,
  size = 1,
  className,
}: {
  kind: ParticleName;
  /** 1 = o normal; menos que isso para retratos pequenos. */
  amount?: number;
  /** Tamanho de cada partícula. */
  size?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useLiveEffects();
  useEffect(() => {
    if (!canvas.current) return undefined;
    return runParticles(canvas.current, kind, { amount, size, animate: live });
  }, [kind, amount, size, live]);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-efeito={kind}
      className={cn('pointer-events-none absolute inset-0 size-full', className)}
    />
  );
}

/**
 * Pisca-pisca: imagens só de luz, no mesmo enquadramento da arte de baixo, que acendem em turnos.
 * Com os efeitos desligados, ficam todas acesas.
 */
export function Lights({
  layers,
  pairs = 1,
  still = false,
  calm = false,
  className,
}: {
  /** Primeiro todas as do turno 1, depois as do turno 2. */
  layers: readonly string[];
  /** Quantas imagens há em cada turno. */
  pairs?: number;
  /** Acesas e paradas (miniaturas). */
  still?: boolean;
  /** Respiram devagar, como fogo e neon, em vez de piscar. */
  calm?: boolean;
  className?: string;
}) {
  const live = useLiveEffects() && !still;
  return layers.map((src, index) => (
    <img
      key={src}
      src={src}
      alt=""
      decoding="async"
      data-luz={index < pairs ? 1 : 2}
      className={cn(
        'pointer-events-none absolute inset-0 size-full mix-blend-screen',
        live ? (calm ? 'fx-breathe' : 'fx-blink') : 'opacity-90',
        live && index >= pairs && 'fx-turn',
        className,
      )}
    />
  ));
}

/** A tela do palco: ocupa o elemento em volta e não recebe toque. */
export function ShowCanvas({
  canvas,
  className,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
  className?: string;
}) {
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 size-full', className)}
    />
  );
}

/** Explosão de fitas e brilhos, uma vez, ao aparecer. Sem efeitos, não aparece. */
export function Burst({
  colors,
  from: [across, down] = [0.5, 0.62],
  className,
}: {
  colors: readonly string[];
  /** De onde sai, em fração da tela. */
  from?: readonly [number, number];
  className?: string;
}) {
  const { canvas, play } = useShow();
  useEffect(() => {
    const { clientWidth = 0, clientHeight = 0 } = canvas.current ?? {};
    play(ribbons([clientWidth * across, clientHeight * down], colors));
    // Uma vez só: mudar as cores depois não repete a explosão.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <ShowCanvas canvas={canvas} className={cn(className)} />;
}
