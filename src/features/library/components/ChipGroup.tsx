import { useId } from 'react';

import { cn } from '../../../shared/cn';

interface ChipGroupProps {
  label: string;
  options: { id: string; name: string }[];
  selected: string[];
  onChange: (selected: string[]) => void;
  hint?: string;
}

/** Seleção múltipla em "chips" (botões com aria-pressed), nomeada pelo rótulo visível. */
export function ChipGroup({ label, options, selected, onChange, hint }: ChipGroupProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="text-sm font-medium">
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const pressed = selected.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => {
                onChange(
                  pressed
                    ? selected.filter((item) => item !== option.id)
                    : [...selected, option.id],
                );
              }}
              className={cn(
                'rounded-full border px-3 py-1 text-sm transition-colors',
                pressed
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-border-strong text-muted hover:text-text',
              )}
            >
              {option.name}
            </button>
          );
        })}
      </div>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
