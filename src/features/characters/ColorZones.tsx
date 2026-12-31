import { useId, useState } from 'react';

import { OUTFIT_COLORS } from '../../domain/characters/catalog';
import { cn } from '../../shared/cn';
import type { PaintZone } from './alto/traje';

/** Amostras de cor para tocar, com a de fora da lista por último. */
export function Swatches({
  title,
  palette,
  value,
  none,
  onChange,
}: {
  title: string;
  palette: readonly { value: string; label: string }[];
  value: string | null;
  none?: string | undefined;
  onChange: (value: string | null) => void;
}) {
  const custom = value !== null && !palette.some((option) => option.value === value);
  return (
    <div role="group" aria-label={title} className="flex flex-wrap items-center gap-2">
      {none && (
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => {
            onChange(null);
          }}
          className={cn(
            'h-9 rounded-full border px-3 text-sm',
            value === null ? 'border-accent text-accent' : 'border-white/25 hover:border-white/60',
          )}
        >
          {none}
        </button>
      )}
      {palette.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={`${title}: ${option.label}`}
          title={option.label}
          onClick={() => {
            onChange(option.value);
          }}
          className={cn(
            'size-9 rounded-full border border-white/25 transition-transform hover:scale-110',
            value === option.value && 'outline-2 outline-offset-2 outline-accent',
          )}
          style={{ backgroundColor: option.value }}
        />
      ))}
      <label
        className={cn(
          'relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border pr-3 pl-1.5 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
          custom ? 'border-accent text-accent' : 'border-white/25 hover:border-white/60',
        )}
      >
        <span
          aria-hidden="true"
          className="size-6 rounded-full border border-white/25"
          style={{
            background: custom
              ? value
              : 'conic-gradient(#e2322a, #ffc92e, #2f9e4a, #2f9fd8, #7a4fd0, #e0457b, #e2322a)',
          }}
        />
        Outra
        <input
          type="color"
          aria-label={`${title}: outra cor`}
          value={value ?? '#888888'}
          onChange={(event) => {
            onChange(event.target.value.toLowerCase());
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

/** As cores de uma peça (ADR-122): cada parte dela tem o nome e a cor; tocar numa abre as amostras. */
export function ColorZones({
  piece,
  zones,
  onPaint,
  onReset,
}: {
  /** O nome do que está vestido. */
  piece: string;
  zones: readonly PaintZone[];
  onPaint: (zone: string, color: string | null) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const panel = useId();
  const current = zones.find(({ zone }) => zone === open) ?? null;
  const touched = zones.some(({ color, own }) => color !== own);
  if (zones.length === 0) return null;
  return (
    <section
      aria-label={`Cores de ${piece}`}
      className="flex flex-col gap-3 rounded-xl border border-white/12 bg-white/[0.03] p-3 sm:p-4"
    >
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-sm font-medium">Cores</h3>
        {touched && (
          <button
            type="button"
            className="text-sm text-muted underline-offset-4 hover:text-text hover:underline"
            onClick={onReset}
          >
            Cores originais
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {zones.map(({ zone, label, color }) => (
          <button
            key={zone}
            type="button"
            aria-label={`Cor: ${label}`}
            aria-expanded={zone === open}
            aria-controls={panel}
            onClick={() => {
              setOpen(zone === open ? null : zone);
            }}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm',
              zone === open ? 'border-accent text-accent' : 'border-white/20 hover:border-white/50',
            )}
          >
            <span
              aria-hidden="true"
              className="size-7 rounded-full border border-white/25"
              style={{ backgroundColor: color }}
            />
            {label}
          </button>
        ))}
      </div>
      <div id={panel}>
        {current && (
          <Swatches
            title={current.label}
            palette={
              OUTFIT_COLORS.some(({ value }) => value === current.own)
                ? OUTFIT_COLORS
                : [{ value: current.own, label: 'Original' }, ...OUTFIT_COLORS]
            }
            value={current.color}
            onChange={(color) => {
              onPaint(current.zone, color === current.own ? null : color);
            }}
          />
        )}
      </div>
    </section>
  );
}
