import { useId, type ReactNode } from 'react';

import { cn } from '../cn';

export interface ChartTable {
  columns: string[];
  rows: string[][];
}

interface ChartFigureProps {
  title: string;
  /** O que o gráfico mostra (unidade, período). */
  description?: string;
  /** Resumo em texto: a leitura principal, para todos (doc 18: análise explícita). */
  summary?: ReactNode;
  /** Alternativa em tabela, sempre disponível. */
  table: ChartTable;
  /** O que ficou de fora ("+3 conclusões sem data"). */
  footnote?: ReactNode;
  children: ReactNode;
  /** Links ao lado do título (ex.: "Ver estatísticas"). */
  action?: ReactNode;
  /** Sem dados: mostra a mensagem no lugar do gráfico (e da tabela). */
  empty?: string | null;
  /** Cartão baixo: nota e tabela dividem uma linha só. */
  dense?: boolean;
}

/**
 * Contêiner de gráfico acessível (ADR-044): figura nomeada pelo título,
 * descrição, resumo textual, nota do que ficou de fora e "Ver como tabela".
 */
export function ChartFigure({
  title,
  description,
  summary,
  table,
  footnote,
  children,
  action,
  empty,
  dense = false,
}: ChartFigureProps) {
  const id = useId();
  return (
    <figure
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-desc` : undefined}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border border-border bg-gradient-to-b from-surface-raised/70 to-surface p-5 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.04)]',
        dense ? 'gap-3' : 'gap-4',
      )}
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 id={`${id}-title`} className="font-display text-base sm:text-lg">
            {title}
          </h3>
          {action && <div className="flex gap-4 text-sm">{action}</div>}
        </div>
        {description && (
          <p id={`${id}-desc`} className={cn('text-muted', dense ? 'text-xs' : 'text-sm')}>
            {description}
          </p>
        )}
      </div>
      {empty ? (
        <p className="py-6 text-center text-sm text-muted">{empty}</p>
      ) : (
        <>
          {children}
          {summary && <p className="text-sm text-muted [&_strong]:text-text">{summary}</p>}
          <div
            className={
              dense
                ? 'mt-auto flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 [&_details[open]]:w-full'
                : 'contents'
            }
          >
            {footnote && <p className="text-xs text-muted">{footnote}</p>}
            <details className={dense ? 'text-xs' : 'text-sm'}>
              <summary className="cursor-pointer text-muted hover:text-text">
                Ver como tabela
              </summary>
              <div className="mt-2 max-h-72 overflow-auto">
                <table className="w-full text-left">
                  <caption className="sr-only">{title}</caption>
                  <thead>
                    <tr>
                      {table.columns.map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className="border-b border-border py-1 pr-3 font-medium"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, index) => (
                      <tr key={`${row[0] ?? ''}-${String(index)}`}>
                        {row.map((cell, cellIndex) => (
                          <td
                            key={cellIndex}
                            className="border-b border-border/60 py-1 pr-3 tabular-nums"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </>
      )}
    </figure>
  );
}
