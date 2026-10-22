import { formatDuration } from '../../shared/format';

const monthShort = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const monthLong = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayShort = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const dayLong = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });

const asDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);

/** Tempo legível; zero vira "0 h" (não "—") nos totais. */
export function formatTime(seconds: number): string {
  return seconds > 0 ? formatDuration(seconds) : '0 h';
}

/** Eixo de tempo compacto em horas inteiras. */
export function formatHoursAxis(seconds: number): string {
  return `${String(Math.round(seconds / 3600))} h`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value);
}

/** Rótulo curto e completo de um bucket da série. */
export function bucketLabels(start: string, bucket: 'day' | 'week' | 'month' | 'year') {
  const date = asDate(start);
  switch (bucket) {
    case 'year':
      return { tick: start.slice(0, 4), label: start.slice(0, 4) };
    case 'month':
      return { tick: monthShort.format(date).replace('.', ''), label: monthLong.format(date) };
    case 'week':
      return { tick: dayShort.format(date), label: `Semana de ${dayLong.format(date)}` };
    case 'day':
      return { tick: String(date.getUTCDate()), label: dayLong.format(date) };
  }
}

export const WEEKDAY_LABELS = [
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
  'domingo',
];

/** "1 conclusão" / "3 conclusões". */
export function plural(count: number, one: string, many: string): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

/** Diferença para o período anterior: "+3", "−2 h", "igual". */
export function formatDelta(current: number, previous: number, format: (value: number) => string) {
  const diff = current - previous;
  if (diff === 0) {
    return 'igual ao período anterior';
  }
  return `${diff > 0 ? '+' : '−'}${format(Math.abs(diff))} em relação ao período anterior`;
}
