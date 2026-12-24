import type { UseInfiniteQueryResult, UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Skeleton } from '../../shared/ui/Skeleton';

/** Carregando / erro / conteúdo de uma consulta de estatística. */
export function QueryBlock<T>({
  query,
  label,
  children,
  className = 'h-56',
}: {
  /** Consulta comum ou paginada (Revisar o que entrou, 14.3C): só o estado e o dado. */
  query: UseQueryResult<T> | UseInfiniteQueryResult<T>;
  label: string;
  children: (data: T) => ReactNode;
  className?: string;
}) {
  if (query.isPending) {
    return (
      <div aria-busy="true" aria-label={`Carregando ${label}`}>
        <Skeleton className={className} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-xl border border-border bg-surface p-4 text-sm">
        <p>Não foi possível carregar {label}.</p>
        <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  return <>{children(query.data)}</>;
}

export interface StatItem {
  label: string;
  value: string;
  /** Linha extra: detalhe ou diferença para o período anterior. */
  hint?: string | null;
  /** Abre a lista dos jogos por trás do número (14.2C, doc 18 regra 31). */
  onOpen?: () => void;
}

/**
 * Números principais como frases curtas numa lista de definição: valor
 * grande, rótulo pessoal e, no comparativo, a diferença por extenso.
 */
export function StatList({ items, label }: { items: StatItem[]; label: string }) {
  const count = items.length;
  // Sem buraco no fim (24/12): de 5 a 8 números cabem numa linha só no computador; com menos
  // espaço, o primeiro número ocupa o que sobraria.
  const single = count >= 5 && count <= 8;
  return (
    <dl
      aria-label={label}
      className={cn(
        'grid grid-cols-2 gap-3 md:grid-cols-4',
        single && 'xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none',
      )}
    >
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            index === 0 && count % 2 === 1 && 'col-span-2',
            index === 0 && count % 4 === 3 && 'md:col-span-2',
            index === 0 && count % 4 === 1 && count > 1 && 'md:col-span-4',
            index < 2 && count % 4 === 2 && 'md:col-span-2',
            index < 2 && single && 'xl:col-span-1',
            'relative flex flex-col-reverse justify-end gap-1 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-raised to-surface p-4',
          )}
        >
          {/* Brilho âmbar no canto: o cartão de número do painel (Fase 15). */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 size-24 rounded-full bg-accent/10 blur-2xl"
          />
          <dt className="relative text-sm text-muted">
            {item.label}
            {item.hint && <span className="block text-xs">{item.hint}</span>}
          </dt>
          <dd className="relative font-display text-2xl tabular-nums text-text sm:text-3xl">
            {item.onOpen ? (
              <button
                type="button"
                onClick={item.onOpen}
                className="underline decoration-dotted underline-offset-4 hover:text-accent"
                aria-label={`${item.value} ${item.label}: ver os jogos`}
              >
                {item.value}
              </button>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Título de grupo dentro de uma visão. */
export function ViewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2 font-display text-xl">
        <span aria-hidden="true" className="h-5 w-1 rounded-full bg-accent" />
        {title}
      </h2>
      {children}
    </section>
  );
}
