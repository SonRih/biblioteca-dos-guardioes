import { cn } from '../cn';

/** Emblema da marca: escudo (guardiões) com um livro aberto (biblioteca). SVG próprio. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <path
        d="M16 2 28 6v9c0 7.5-5.2 12.8-12 15C9.2 27.8 4 22.5 4 15V6Z"
        fill="var(--color-surface)"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9 12c2.5-1 5-.7 7 .6V22c-2-1.2-4.5-1.4-7-.6Z" fill="var(--color-accent)" />
      <path d="M23 12c-2.5-1-5-.7-7 .6V22c2-1.2 4.5-1.4 7-.6Z" fill="var(--color-accent-hover)" />
    </svg>
  );
}

/** Emblema + nome. O texto é real (acessível e selecionável). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className="font-display text-base tracking-tight whitespace-nowrap sm:text-xl">
        Biblioteca dos <span className="text-accent">Guardiões</span>
      </span>
    </span>
  );
}
