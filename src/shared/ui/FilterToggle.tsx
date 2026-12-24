import { cn } from '../cn';

/** Botão que abre e fecha os filtros, com quantos estão valendo. */
export function FilterToggle({
  open,
  count,
  controls,
  onToggle,
  className,
}: {
  open: boolean;
  count: number;
  /** `id` do bloco de filtros. */
  controls: string;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm transition-colors',
        open || count > 0
          ? 'border-accent/60 bg-accent/10 text-text'
          : 'border-border-strong bg-surface text-muted hover:text-text',
        className,
      )}
    >
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path d="M3 6h14M6 10h8M8.5 14h3" />
      </svg>
      Filtros
      {count > 0 && (
        <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent">
          {count}
          <span className="sr-only">{count === 1 ? ' ativo' : ' ativos'}</span>
        </span>
      )}
    </button>
  );
}
