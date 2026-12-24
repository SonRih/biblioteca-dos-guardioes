import { cn } from '../cn';

/**
 * Emblema da marca: escudo (guardiões) com um controle sobre uma fileira de teclas
 * (jogos, com o PC em primeiro lugar). SVG próprio; o mesmo desenho está em
 * `public/favicon.svg` e serve de base para o ícone de instalação (Fase 14).
 */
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
      <g transform="translate(6.6 8.2) scale(.92)">
        <path
          d="M4 0h12c2 0 3 1.5 3.6 4l1 4.2c.4 1.8-.6 3-2 3-1.1 0-1.8-.7-2.5-1.6-.6-.8-1.3-1.2-2.2-1.2H6.1c-.9 0-1.6.4-2.2 1.2C3.2 10.3 2.5 11 1.4 11c-1.4 0-2.4-1.2-2-3L.4 4C1 1.5 2 0 4 0Z"
          fill="var(--color-accent)"
        />
        <path d="M3.6 4.6h3.6v1.2H3.6zM4.8 3.4h1.2v3.6H4.8z" fill="var(--color-surface)" />
        <circle cx="14.6" cy="4.4" r=".85" fill="var(--color-surface)" />
        <circle cx="16.8" cy="6.3" r=".85" fill="var(--color-surface)" />
      </g>
      <rect x="9.6" y="21.4" width="3.6" height="3.4" rx=".8" fill="var(--color-accent-hover)" />
      <rect x="14.2" y="21.4" width="3.6" height="3.4" rx=".8" fill="var(--color-accent-hover)" />
      <rect x="18.8" y="21.4" width="3.6" height="3.4" rx=".8" fill="var(--color-accent-hover)" />
    </svg>
  );
}

/** Emblema + nome. O texto é real (acessível e selecionável). */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span
        className={cn(
          'font-display text-base tracking-tight whitespace-nowrap sm:text-xl',
          compact && 'max-sm:hidden',
        )}
      >
        Biblioteca dos <span className="text-accent">Guardiões</span>
      </span>
    </span>
  );
}
