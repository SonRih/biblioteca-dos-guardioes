import { useEffect, useRef, type PointerEvent } from 'react';

const HOLD_MS = 480;
const SLACK_PX = 10;

/**
 * Tocar e segurar, só no toque (no mouse, os botões já aparecem). O toque que segurou não vira clique:
 * quem usa coloca `onClickCapture` junto.
 */
export function useLongPress(action: (() => void) | undefined) {
  const timer = useRef<number | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const fired = useRef(false);
  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancel, []);
  if (!action) return {};
  return {
    onPointerDown: (event: PointerEvent) => {
      fired.current = false;
      if (event.pointerType !== 'touch') return;
      start.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = window.setTimeout(() => {
        fired.current = true;
        timer.current = null;
        action();
      }, HOLD_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      const { x, y } = start.current;
      if (Math.hypot(event.clientX - x, event.clientY - y) > SLACK_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (!fired.current) return;
      fired.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onContextMenu: (event: { preventDefault: () => void }) => {
      // O menu do navegador abriria por cima da seleção.
      if (fired.current || timer.current !== null) event.preventDefault();
    },
  };
}
