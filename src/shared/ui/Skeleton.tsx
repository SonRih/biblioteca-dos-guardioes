import { cn } from '../cn';

/** Bloco de carregamento. Decorativo: o estado de carregamento é anunciado por quem o usa. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-surface-raised', className)}
    />
  );
}
