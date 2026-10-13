import { useId } from 'react';

import { cn } from '../cn';

interface SegmentedControlProps<T extends string> {
  label: string;
  description?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Escolha única em segmentos: rádios nativos (setas trocam a opção) num
 * radiogroup nomeado pelo rótulo visível.
 */
export function SegmentedControl<T extends string>({
  label,
  description,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const id = useId();
  const descriptionId = description ? `${id}-desc` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <p id={`${id}-label`} className="text-sm font-medium">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-describedby={descriptionId}
        className="inline-flex flex-wrap gap-1 self-start rounded-md border border-border-strong p-0.5"
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'cursor-pointer rounded px-3 py-1.5 text-sm transition-colors',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
              value === option.value ? 'bg-accent text-on-accent' : 'text-muted hover:text-text',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={id}
              value={option.value}
              checked={value === option.value}
              onChange={() => {
                onChange(option.value);
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
      {description && (
        <p id={descriptionId} className="text-xs text-muted">
          {description}
        </p>
      )}
    </div>
  );
}
