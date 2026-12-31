import { useEffect, useMemo, useRef, type RefObject } from 'react';

import { useLiveEffects } from './prefs';
import { createShow, type Actor, type Show, type Spot } from './show';

/** O palco de luz de uma abertura: quem abre manda, e ele desenha por cima da cena. */
export interface ShowControls {
  canvas: RefObject<HTMLCanvasElement | null>;
  play: (...actors: Actor[]) => void;
  clear: () => void;
  /** O meio de um elemento, no palco: de onde a luz sai ou aonde ela chega. */
  spot: (element: Element | null, across?: number, down?: number) => Spot;
}

/** Com os efeitos desligados, nada aparece. */
export function useShow(): ShowControls {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<Show | null>(null);
  const live = useLiveEffects();
  useEffect(
    () => () => {
      show.current?.stop();
      show.current = null;
    },
    [],
  );
  return useMemo(
    () => ({
      canvas,
      play: (...actors) => {
        if (!live || !canvas.current) return;
        show.current ??= createShow(canvas.current);
        show.current.add(...actors);
      },
      clear: () => {
        show.current?.clear();
      },
      spot: (element, across = 0.5, down = 0.5) => {
        const stage = canvas.current?.getBoundingClientRect();
        const box = element?.getBoundingClientRect();
        const { clientWidth = 0, clientHeight = 0 } = canvas.current ?? {};
        if (!stage?.width || !box?.width) return [clientWidth / 2, clientHeight * 0.6];
        // Dentro de uma área com `zoom`, a medida na tela não é a da tela de desenho.
        const zoom = clientWidth / stage.width;
        return [
          (box.left + box.width * across - stage.left) * zoom,
          (box.top + box.height * down - stage.top) * zoom,
        ];
      },
    }),
    [live],
  );
}
