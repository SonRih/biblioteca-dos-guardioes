import { useEffect, useState } from 'react';

import { cn } from '../../shared/cn';
import { formatLocalDate } from '../../shared/format';
import { CHANGE_KIND_LABELS, CHANGELOG, type ChangeKind } from './entries';
import { markChangesSeen } from './seen';

const KIND_STYLES: Record<ChangeKind, string> = {
  novo: 'border-accent/40 bg-accent/15 text-accent',
  melhoria: 'border-[#9085e9]/40 bg-[#9085e9]/15 text-[#c4bdf7]',
  correcao: 'border-success/40 bg-success/15 text-success',
};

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
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">Changelog</p>
          <h1 className="font-display text-3xl sm:text-4xl">Novidades</h1>
          <p className="text-muted">O que mudou na Biblioteca dos Guardiões, dia a dia.</p>
        </div>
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
      </header>
      <ol className="relative flex flex-col gap-6 md:before:absolute md:before:bottom-0 md:before:left-[9.5rem] md:before:top-2 md:before:w-px md:before:bg-border">
        {entries.map((entry, index) => (
          <li key={entry.date} className="grid gap-3 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-8">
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
                className="absolute -left-[2.3rem] top-6 hidden size-3 rounded-full border-2 border-background bg-accent md:block"
              />
              <h2 id={`novidade-${entry.date}`} className="font-display text-lg">
                {entry.title}
              </h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {entry.changes.map((change) => (
                  <li key={change.text} className="flex items-start gap-3 text-sm">
                    <span
                      className={cn(
                        'mt-0.5 w-20 shrink-0 rounded-full border px-2 py-0.5 text-center text-xs font-semibold',
                        KIND_STYLES[change.kind],
                      )}
                    >
                      {CHANGE_KIND_LABELS[change.kind]}
                    </span>
                    <span className="text-muted">{change.text}</span>
                  </li>
                ))}
              </ul>
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}
