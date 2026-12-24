import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  /** `id` do h1, para o `aria-labelledby` da seção. */
  id?: string;
  description?: ReactNode;
  /** Ações da página, à direita no computador. */
  children?: ReactNode;
}

/** Cabeçalho único das páginas (24/12): mesmo tamanho, mesma distância, ações no mesmo lugar. */
export function PageHeader({ title, id, description, children }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 id={id} className="font-display text-3xl sm:text-4xl">
          {title}
        </h1>
        {description && <div className="max-w-2xl text-pretty text-muted">{description}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 sm:gap-3">{children}</div>}
    </header>
  );
}
