import {
  Children,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { cn } from '../../shared/cn';

/**
 * Luz da fita de LED: um cone que nasce na fita e cai sobre a fileira de baixo. Vários pontos no
 * degradê (curva de queda suave, como luz de verdade) em vez de uma faixa linear que parecia borrão.
 */
const SPILL: CSSProperties = {
  background:
    'radial-gradient(ellipse 70% 100% at 50% 0%, rgb(255 176 80 / 0.20) 0%, rgb(255 168 70 / 0.13) 12%, rgb(250 160 60 / 0.075) 28%, rgb(240 150 50 / 0.04) 45%, rgb(240 150 50 / 0.018) 62%, rgb(240 150 50 / 0.006) 80%, transparent 100%)',
  maskImage: 'linear-gradient(90deg, transparent 0%, black 6%, black 94%, transparent 100%)',
};

/**
 * Prateleira iluminada dos Zerados (pedido do dono, 23/12): tampo visto de cima, frente escura e
 * uma fita de LED âmbar com brilho próprio. Decorativa.
 */
export function ShelfBar({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none', className)} style={style}>
      {/* Tampo, visto um pouco de cima. */}
      <div className="h-2 rounded-t-sm bg-gradient-to-b from-[#45454d] to-[#2c2c32]" />
      {/* Frente da prateleira com a fita de LED embaixo. */}
      <div className="relative h-3 bg-gradient-to-b from-[#25252a] to-[#18181c] shadow-[0_8px_16px_-6px_rgb(0_0_0/0.85)]">
        <div className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-[#ffc46b] shadow-[0_0_4px_1px_rgb(255_190_100/0.9),0_0_14px_3px_rgb(240_166_58/0.45)]" />
      </div>
    </div>
  );
}

/** A luz que cai da fita sobre o que está embaixo (fica por cima das capas, só clareando). */
export function ShelfLight({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none h-40 mix-blend-screen', className)}
      style={{ ...SPILL, ...style }}
    />
  );
}

interface Row {
  top: number;
  left: number;
  width: number;
}

/**
 * Grade em prateleiras: mede onde cada fileira termina e desenha UMA prateleira inteira sob ela,
 * do primeiro ao último jogo da fileira (cresce conforme entram jogos). A luz de cada prateleira
 * cai sobre a fileira de baixo — o efeito em cascata.
 */
export function ShelfGrid({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const count = Children.count(children);

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const items = Array.from(list.children).filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && child.dataset.shelfDecor === undefined,
      );
      const byTop = new Map<number, { bottom: number; left: number; right: number }>();
      for (const item of items) {
        const top = item.offsetTop;
        const bottom = top + item.offsetHeight;
        const left = item.offsetLeft;
        const right = left + item.offsetWidth;
        const row = byTop.get(top);
        byTop.set(
          top,
          row
            ? {
                bottom: Math.max(row.bottom, bottom),
                left: Math.min(row.left, left),
                right: Math.max(row.right, right),
              }
            : { bottom, left, right },
        );
      }
      const next = [...byTop.values()]
        .filter((row) => row.right > row.left)
        .map((row) => ({ top: row.bottom, left: row.left - 10, width: row.right - row.left + 20 }));
      setRows((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => {
      observer.disconnect();
    };
  }, [count]);

  return (
    <ul ref={ref} className={cn('relative', className)}>
      {children}
      <li data-shelf-decor="" aria-hidden="true" className="contents">
        {rows.map((row) => (
          <span key={`${String(row.top)}-${String(row.left)}`}>
            <ShelfBar
              className="absolute z-0"
              style={{ top: row.top + 2, left: row.left, width: row.width }}
            />
            <ShelfLight
              className="absolute z-20"
              style={{ top: row.top + 22, left: row.left, width: row.width }}
            />
          </span>
        ))}
      </li>
    </ul>
  );
}
