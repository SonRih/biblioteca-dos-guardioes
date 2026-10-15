import { useId } from 'react';

import type { PartialDateParts } from '../../../domain/journey/dates';
import type { DatePrecision } from '../../../domain/library/types';
import { Input } from '../../../shared/ui/Input';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Select } from '../../../shared/ui/Select';
import { PRECISION_LABELS } from '../labels';

const PRECISIONS: DatePrecision[] = ['DAY', 'MONTH', 'YEAR', 'UNKNOWN'];
const PRECISION_OPTIONS = PRECISIONS.map((value) => ({ value, label: PRECISION_LABELS[value] }));

const MONTHS = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2000, index, 1)),
  ),
);

interface PartialDateFieldProps {
  label: string;
  value: PartialDateParts;
  onChange: (value: PartialDateParts) => void;
  /** Data local do usuário (YYYY-MM-DD): limite do seletor de dia. */
  today: string;
  error?: string | undefined;
}

/**
 * Data do fato com precisão (doc 04 §2.4): dia, mês, ano ou "não lembro".
 * Datas parciais são cidadãs de primeira classe (doc 17).
 */
export function PartialDateField({ label, value, onChange, today, error }: PartialDateFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const set = (changes: Partial<PartialDateParts>) => {
    onChange({ ...value, ...changes });
  };
  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        label={label}
        options={PRECISION_OPTIONS}
        value={value.precision}
        onChange={(precision) => {
          set({ precision });
        }}
      />
      {value.precision === 'DAY' && (
        <label className="flex max-w-56 flex-col gap-1 text-sm">
          <span className="sr-only">Dia</span>
          <Input
            type="date"
            max={today}
            value={value.day}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              set({ day: event.target.value });
            }}
          />
        </label>
      )}
      {value.precision === 'MONTH' && (
        <div className="flex gap-2">
          <label className="flex flex-1 flex-col gap-1 text-sm">
            <span className="text-muted">Mês</span>
            <Select
              value={value.month}
              onChange={(event) => {
                set({ month: event.target.value });
              }}
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={String(index + 1)}>
                  {name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex w-28 flex-col gap-1 text-sm">
            <span className="text-muted">Ano</span>
            <Input
              inputMode="numeric"
              maxLength={4}
              value={value.year}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                set({ year: event.target.value });
              }}
            />
          </label>
        </div>
      )}
      {value.precision === 'YEAR' && (
        <label className="flex w-28 flex-col gap-1 text-sm">
          <span className="text-muted">Ano</span>
          <Input
            inputMode="numeric"
            maxLength={4}
            value={value.year}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              set({ year: event.target.value });
            }}
          />
        </label>
      )}
      {value.precision === 'UNKNOWN' && (
        <p className="text-sm text-muted">Tudo bem. Fica registrado sem data, e nada se perde.</p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
