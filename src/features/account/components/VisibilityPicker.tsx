import { useId } from 'react';

import { VISIBILITIES, type Visibility } from '../../../domain/account/types';
import { cn } from '../../../shared/cn';

const VISIBILITY_LABELS: Record<Visibility, string> = {
  PRIVATE: 'Só eu',
  FRIENDS: 'Amigos',
  PUBLIC: 'Público',
};

interface VisibilityPickerProps {
  legend: string;
  description?: string;
  value: Visibility;
  onChange: (value: Visibility) => void;
  disabled?: boolean;
}

/**
 * Escolha de visibilidade (doc 12): rádios nativos (setas trocam a opção) num
 * radiogroup nomeado pelo rótulo visível e descrito pelo texto de apoio.
 */
export function VisibilityPicker({
  legend,
  description,
  value,
  onChange,
  disabled,
}: VisibilityPickerProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = description ? `${id}-desc` : undefined;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p id={labelId} className="font-medium">
          {legend}
        </p>
        {description && (
          <p id={descriptionId} className="text-sm text-muted">
            {description}
          </p>
        )}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        className="inline-flex shrink-0 self-start rounded-md border border-border-strong p-0.5 sm:self-auto"
      >
        {VISIBILITIES.map((option) => (
          <label
            key={option}
            className={cn(
              'cursor-pointer rounded px-3 py-1 text-sm transition-colors',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
              value === option ? 'bg-accent text-on-accent' : 'text-muted hover:text-text',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={id}
              value={option}
              checked={value === option}
              disabled={disabled}
              onChange={() => {
                onChange(option);
              }}
            />
            {VISIBILITY_LABELS[option]}
          </label>
        ))}
      </div>
    </div>
  );
}
