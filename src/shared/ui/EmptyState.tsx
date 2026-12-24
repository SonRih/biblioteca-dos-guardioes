import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Arte 3D própria da tela vazia (`shared/arte`). Decorativa. */
  art?: string;
}

export function EmptyState({ title, description, action, art }: EmptyStateProps) {
  if (art) {
    return (
      <div className="flex flex-col items-center gap-x-12 gap-y-4 rounded-2xl border border-border bg-[radial-gradient(ellipse_60%_90%_at_22%_60%,rgb(240_166_58/0.13),transparent_70%)] px-6 py-8 text-center sm:flex-row sm:justify-center sm:px-10 sm:text-left">
        <img src={art} alt="" width={640} height={512} className="w-56 shrink-0 sm:w-72" />
        <div className="flex max-w-md flex-col items-center gap-3 sm:items-start">
          <h2 className="font-display text-2xl">{title}</h2>
          {description && <p className="text-pretty text-muted">{description}</p>}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <div aria-hidden="true" className="h-1 w-10 rounded-full bg-accent/70" />
      <h2 className="font-display text-xl">{title}</h2>
      {description && <p className="max-w-md text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
