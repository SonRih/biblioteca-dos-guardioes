import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { SERIES_COLORS, SERIES_HIGHLIGHT } from './palette';

export interface BarListItem {
  key: string;
  label: string;
  value: number;
  /** Texto extra ao lado do valor ("3 jogos"). */
  hint?: string;
  /** Destino do rótulo (ex.: a página do jogo). Sem ele, o rótulo é só texto. */
  to?: string;
  /** Sem destino, abre algo (ex.: a lista dos jogos por trás do número). */
  onSelect?: () => void;
  /** Capa ou ícone antes do rótulo. */
  leading?: ReactNode;
}

interface BarListProps {
  label: string;
  items: BarListItem[];
  format: (value: number) => string;
}

/**
 * Barras horizontais com rótulo e valor visíveis (rankings e distribuições):
 * uma lista comum, legível sem cor e sem mouse (ADR-044).
 */
export function BarList({ label, items, format }: BarListProps) {
  const max = Math.max(0, ...items.map((item) => item.value));
  return (
    <ol aria-label={label} className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {item.leading}
              {item.to ? (
                <Link to={item.to} className="truncate hover:text-accent hover:underline">
                  {item.label}
                </Link>
              ) : item.onSelect ? (
                <button
                  type="button"
                  onClick={item.onSelect}
                  className="truncate text-left hover:text-accent hover:underline"
                  aria-label={`${item.label}: ver os jogos`}
                >
                  {item.label}
                </button>
              ) : (
                <span className="truncate">{item.label}</span>
              )}
            </span>
            <span className="shrink-0 tabular-nums text-muted">
              <span className="text-text">{format(item.value)}</span>
              {item.hint && ` · ${item.hint}`}
            </span>
          </div>
          <div aria-hidden="true" className="h-2 rounded-full bg-surface-raised">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${String(max > 0 ? Math.max(2, (item.value / max) * 100) : 0)}%`,
                backgroundImage: `linear-gradient(90deg, ${SERIES_COLORS.primary}, ${SERIES_HIGHLIGHT.primary})`,
              }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
