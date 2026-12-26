/** Duração legível em PT-BR: "31 h", "1 h 30 min", "45 min", "—". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '—';
  }
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${String(minutes)} min`;
  }
  if (hours >= 10 || minutes === 0) {
    return `${String(hours)} h`;
  }
  return `${String(hours)} h ${String(minutes)} min`;
}

const shortDate = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const longDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });

/** Data local (YYYY-MM-DD) curta: "12 de out.". */
export function formatLocalDate(date: string, style: 'short' | 'long' = 'short'): string {
  const value = new Date(`${date}T00:00:00Z`);
  return (style === 'short' ? shortDate : longDate).format(value);
}

const dayMonth = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** Dia e mês por extenso, sem o ano: "6 de janeiro". */
export function formatDayMonth(date: string): string {
  return dayMonth.format(new Date(`${date}T00:00:00Z`));
}

const instantDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

/** Data de um instante (timestamptz) no fuso de quem está vendo. */
export function formatInstantDate(iso: string): string {
  return instantDate.format(new Date(iso));
}

const numericDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

/** Data de um instante em dd/mm/aaaa, no fuso de quem está vendo. */
export function formatNumericDate(iso: string): string {
  return numericDate.format(new Date(iso));
}

const monthYear = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Data parcial (doc 04 §2.4) com a precisão que o usuário informou:
 * "12 de out. de 2026", "outubro de 2015", "2015" ou "Sem data".
 */
export function formatPartialDate(value: {
  date: string | null;
  precision: 'DAY' | 'MONTH' | 'YEAR' | 'UNKNOWN';
}): string {
  if (!value.date || value.precision === 'UNKNOWN') {
    return 'Sem data';
  }
  if (value.precision === 'YEAR') {
    return value.date.slice(0, 4);
  }
  if (value.precision === 'MONTH') {
    return monthYear.format(new Date(`${value.date}T00:00:00Z`));
  }
  return formatLocalDate(value.date, 'long');
}
