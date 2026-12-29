import { useEffect, useRef } from 'react';

import { cn } from '../cn';
import { runFlow, type Flow } from './flow';
import { runBurst, runParticles, type ParticleName } from './particles';
import { useLiveEffects } from './prefs';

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

/** Fogo, sombra, raio e os outros efeitos contínuos (ADR-119). Parado quando a pessoa desliga os efeitos. */
export function FlowLayer({ flow, className }: { flow: Flow; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useLiveEffects();
  useEffect(() => {
    if (!canvas.current) return undefined;
    return runFlow(canvas.current, flow, { animate: live });
  }, [flow, live]);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-fluxo={flow.kind}
      className={cn('pointer-events-none absolute', className)}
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
  className,
}: {
  /** Primeiro todas as do turno 1, depois as do turno 2. */
  layers: readonly string[];
  /** Quantas imagens há em cada turno. */
  pairs?: number;
  /** Acesas e paradas (miniaturas). */
  still?: boolean;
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
        live ? (index < pairs ? 'fx-blink' : 'fx-blink fx-blink-turn') : 'opacity-90',
        className,
      )}
    />
  ));
}

/** Explosão de fitas e brilhos, uma vez, ao aparecer. Sem efeitos, não aparece. */
export function Burst({
  colors,
  from,
  className,
}: {
  colors: readonly string[];
  from?: readonly [number, number];
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useLiveEffects();
  useEffect(() => {
    if (!canvas.current || !live) return undefined;
    return runBurst(canvas.current, { colors, ...(from && { from }) });
    // Uma vez só: mudar cores ou origem depois não repete a explosão.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 size-full', className)}
    />
  );
}
