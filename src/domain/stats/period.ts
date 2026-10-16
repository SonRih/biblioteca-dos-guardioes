import type { DatePrecision } from '../library/types';

/**
 * Regras de período das estatísticas, espelho das funções SQL
 * `private.partial_end`, `private.fits_period` e `private.overlaps_period`
 * (doc 18 §4, ADR-043). Datas em `YYYY-MM-DD`.
 */
export interface Period {
  from: string;
  to: string;
}

function addMonths(date: string, months: number): Date {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1 + months, day));
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

/** Último dia coberto por uma data parcial. */
export function partialEnd(date: string, precision: Exclude<DatePrecision, 'UNKNOWN'>): string {
  if (precision === 'DAY') {
    return date;
  }
  const next = addMonths(date, precision === 'MONTH' ? 1 : 12);
  next.setUTCDate(next.getUTCDate() - 1);
  return iso(next);
}

/** O fato cabe no período? Sem período (vida toda), tudo cabe, inclusive "sem data". */
export function fitsPeriod(
  date: string | null,
  precision: DatePrecision,
  period: Period | null,
): boolean {
  if (!period) {
    return true;
  }
  if (date === null || precision === 'UNKNOWN') {
    return false;
  }
  return date >= period.from && partialEnd(date, precision) <= period.to;
}

/** Data parcial que cruza o período sem caber nele ("2024" num filtro de março). */
export function overlapsPeriod(
  date: string | null,
  precision: DatePrecision,
  period: Period | null,
): boolean {
  if (!period || date === null || precision === 'UNKNOWN') {
    return false;
  }
  return (
    date <= period.to &&
    partialEnd(date, precision) >= period.from &&
    !fitsPeriod(date, precision, period)
  );
}

/** Data local (YYYY-MM-DD) de um instante num fuso IANA (regra 3). */
export function localDateOf(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** Período anterior equivalente: ano → ano anterior; mês → mês anterior; intervalo → mesmo tamanho antes. */
export function previousPeriod(period: Period): Period {
  const days =
    (Date.parse(`${period.to}T00:00:00Z`) - Date.parse(`${period.from}T00:00:00Z`)) / 86_400_000 +
    1;
  const isWholeYear =
    period.from.endsWith('-01-01') && period.to === partialEnd(period.from, 'YEAR');
  const isWholeMonth =
    period.from.endsWith('-01') && period.to === partialEnd(period.from, 'MONTH');
  if (isWholeYear || isWholeMonth) {
    const from = iso(addMonths(period.from, isWholeYear ? -12 : -1));
    return { from, to: partialEnd(from, isWholeYear ? 'YEAR' : 'MONTH') };
  }
  const to = new Date(Date.parse(`${period.from}T00:00:00Z`) - 86_400_000);
  const from = new Date(to.getTime() - (days - 1) * 86_400_000);
  return { from: iso(from), to: iso(to) };
}
