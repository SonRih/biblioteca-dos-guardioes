import { cn } from '../../shared/cn';
import fechado from './arte/envelope-fechado.webp';
import frente from './arte/envelope-frente.webp';
import tras from './arte/envelope-tras.webp';
import type { ReactNode } from 'react';

const LAYER = 'absolute inset-0 size-full transition-opacity duration-200';

/** O envelope em camadas (`scripts/arte/envelope.py`): aberto, a carta sobe entre o fundo e a frente. */
export function Envelope({
  open = false,
  idle = false,
  className,
  children,
}: {
  open?: boolean;
  /** Balança de leve, esperando. */
  idle?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative block aspect-square', idle && 'gift-idle', className)}
    >
      <img src={tras} alt="" className={cn(LAYER, !open && 'opacity-0')} />
      {open && (
        <span className="card-out absolute left-[31%] top-[41%] block w-[38%]">{children}</span>
      )}
      <img src={frente} alt="" className={cn(LAYER, !open && 'opacity-0')} />
      <img src={fechado} alt="" className={cn(LAYER, open && 'opacity-0')} />
    </span>
  );
}
