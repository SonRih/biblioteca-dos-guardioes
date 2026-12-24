import { useEffect, useState } from 'react';

import { cn } from '../../shared/cn';
import { formatLocalDate } from '../../shared/format';
import { PageHeader } from '../../shared/ui/PageHeader';
import { CHANGE_KIND_LABELS, CHANGELOG, type ChangeKind } from './entries';
import { markChangesSeen } from './seen';

const KIND_STYLES: Record<ChangeKind, string> = {
  novo: 'border-accent/40 bg-accent/15 text-accent',
  melhoria: 'border-[#9085e9]/40 bg-[#9085e9]/15 text-[#c4bdf7]',
  correcao: 'border-success/40 bg-success/15 text-success',
};

const KINDS: ChangeKind[] = ['novo', 'melhoria', 'correcao'];

const FILTERS: { id: ChangeKind | 'todas'; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'novo', label: 'Novidades' },
  { id: 'melhoria', label: 'Melhorias' },
  { id: 'correcao', label: 'Correções' },
];

/** Novidades (changelog): as atualizações do app agrupadas por dia, a mais recente primeiro. */
export function ChangelogPage() {
  const [filter, setFilter] = useState<ChangeKind | 'todas'>('todas');
  useEffect(() => {
    markChangesSeen();
  }, []);

  const entries = CHANGELOG.map((entry) => ({
    ...entry,
    changes:
      filter === 'todas' ? entry.changes : entry.changes.filter((change) => change.kind === filter),
  })).filter((entry) => entry.changes.length > 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Novidades"
        description="O que mudou na Biblioteca dos Guardiões, dia a dia."
      >
        <div
          role="group"
          aria-label="Filtrar por tipo"
          className="flex flex-wrap gap-1 rounded-2xl border border-border bg-surface p-1"
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => {
                setFilter(item.id);
              }}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm transition-colors sm:px-3.5',
                filter === item.id
                  ? 'bg-accent font-semibold text-on-accent'
                  : 'text-muted hover:bg-surface-raised hover:text-text',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </PageHeader>
      <ol className="relative flex flex-col gap-6 md:before:absolute md:before:bottom-0 md:before:left-[10.5rem] md:before:top-2 md:before:w-px md:before:bg-border">
        {entries.map((entry, index) => (
          <li key={entry.date} className="grid gap-3 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-12">
            <div className="flex items-center gap-2 md:flex-col md:items-end md:pt-5">
              <time dateTime={entry.date} className="font-display text-sm text-text">
                {formatLocalDate(entry.date, 'long')}
              </time>
              {index === 0 && filter === 'todas' && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                  Mais recente
                </span>
              )}
            </div>
            <article
              aria-labelledby={`novidade-${entry.date}`}
              className="relative rounded-2xl border border-border bg-gradient-to-b from-surface-raised/70 to-surface p-5"
            >
              {/* Ponto na linha do tempo. */}
              <span
                aria-hidden="true"
                className="absolute -left-[1.95rem] top-6 hidden size-3 rounded-full border-2 border-background bg-accent md:block"
              />
              <h2 id={`novidade-${entry.date}`} className="font-display text-lg">
                {entry.title}
              </h2>
              {/* Por tipo, com a etiqueta uma vez só; o leitor de tela ouve o tipo em cada linha. */}
              <div className="mt-4 flex flex-col gap-5">
                {KINDS.map((kind) => ({
                  kind,
                  changes: entry.changes.filter((change) => change.kind === kind),
                }))
                  .filter((group) => group.changes.length > 0)
                  .map(({ kind, changes }) => (
                    <div
                      key={kind}
                      className="grid gap-2.5 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-4"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-fit w-fit rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                          KIND_STYLES[kind],
                        )}
                      >
                        {CHANGE_KIND_LABELS[kind]}
                      </span>
                      <ul className="grid gap-x-10 gap-y-2 text-sm leading-relaxed text-text/85 xl:grid-cols-2">
                        {changes.map((change) => (
                          <li key={change.text} className="text-pretty">
                            <span className="sr-only">{CHANGE_KIND_LABELS[kind]}: </span>
                            {change.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}
