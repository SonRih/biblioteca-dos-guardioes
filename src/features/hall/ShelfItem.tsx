import type { ReactNode } from 'react';

import { cn } from '../../shared/cn';

/**
 * Prateleira iluminada dos Zerados (pedido do dono, 23/12): tampo visto de cima, frente escura e
 * uma fita de LED âmbar que ilumina para baixo — esse brilho cai sobre o topo dos jogos da
 * prateleira de baixo, o efeito em cascata. Tudo decorativo.
 */
export function ShelfBar({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none [perspective:400px]', className)}>
      {/* Tampo, visto um pouco de cima. */}
      <div className="h-2.5 origin-bottom bg-gradient-to-b from-[#3d3d44] to-[#2a2a30] [transform:rotateX(55deg)]" />
      {/* Frente da prateleira com a fita de LED embaixo. */}
      <div className="relative h-3 bg-gradient-to-b from-[#232328] to-[#17171b] shadow-[0_6px_14px_-4px_rgb(0_0_0/0.8)]">
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-accent shadow-[0_0_8px_2px_rgb(240_166_58/0.7)]" />
      </div>
      {/* Luz do LED caindo sobre a prateleira de baixo. */}
      <div className="h-24 bg-gradient-to-b from-accent/20 via-accent/5 to-transparent mix-blend-screen" />
    </div>
  );
}

/**
 * Um jogo de pé sobre o seu pedaço de prateleira. Os pedaços passam metade do espaço entre
 * colunas (1 rem) para cada lado e se encostam, formando a prateleira da fileira inteira.
 */
export function ShelfItem({ children }: { children: ReactNode }) {
  return (
    <li className="relative">
      <div className="relative z-10">{children}</div>
      <ShelfBar className="absolute inset-x-[-0.5rem] top-full z-0" />
    </li>
  );
}
