import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

/**
 * Navegação de gráfico: o contêiner recebe foco e as setas percorrem as
 * marcas (Home/End vão às pontas). `step` muda o passo vertical (no mapa de
 * calor, ↑/↓ andam um dia e ←/→ uma semana). O mouse usa o mesmo índice.
 */
export function useChartNav(
  count: number,
  options: { vertical?: number; horizontal?: number } = {},
) {
  const [active, setActive] = useState<number | null>(null);
  const horizontal = options.horizontal ?? 1;
  const vertical = options.vertical ?? 0;

  const onKeyDown = (event: KeyboardEvent) => {
    if (count === 0) {
      return;
    }
    const current = active ?? -1;
    const moves: Record<string, number> = {
      ArrowRight: horizontal,
      ArrowLeft: -horizontal,
      ...(vertical ? { ArrowDown: vertical, ArrowUp: -vertical } : {}),
    };
    let next: number | null = null;
    if (event.key in moves) {
      next = current < 0 ? 0 : Math.min(count - 1, Math.max(0, current + (moves[event.key] ?? 0)));
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = count - 1;
    } else if (event.key === 'Escape') {
      setActive(null);
      return;
    }
    if (next !== null) {
      event.preventDefault();
      setActive(next);
    }
  };

  return {
    active,
    setActive,
    containerProps: {
      tabIndex: 0,
      onKeyDown,
      onBlur: () => {
        setActive(null);
      },
      onMouseLeave: () => {
        setActive(null);
      },
    },
  };
}

/** Largura do elemento (ResizeObserver); sem suporte, usa o valor inicial. */
export function useWidth<T extends HTMLElement>(initial = 600) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next) {
        setWidth(Math.round(next));
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { ref, width };
}
