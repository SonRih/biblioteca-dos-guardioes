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

const instantDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

/** Data de um instante (timestamptz) no fuso de quem está vendo. */
export function formatInstantDate(iso: string): string {
  return instantDate.format(new Date(iso));
}
