import type { DatePrecision, PartialDate } from '../library/types';

export const NO_DATE: PartialDate = { date: null, precision: 'UNKNOWN' };

/** Data de hoje (YYYY-MM-DD) num fuso IANA; fuso inválido cai no do navegador. */
export function todayIn(timeZone: string | undefined, now: Date = new Date()): string {
  const format = (zone: string | undefined) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  try {
    return format(timeZone);
  } catch {
    return format(undefined);
  }
}

export interface PartialDateParts {
  precision: DatePrecision;
  /** YYYY-MM-DD (só DAY). */
  day: string;
  /** 1–12 (MONTH). */
  month: string;
  /** 4 dígitos (MONTH e YEAR). */
  year: string;
}

export type PartialDateResult = { ok: true; value: PartialDate } | { ok: false; error: string };

/**
 * Partes do formulário → data parcial normalizada (doc 04 §2.4: mês no dia 1,
 * ano em 1º de janeiro). `today` é a data local do usuário: fatos não ficam no futuro.
 */
export function partialDateFromParts(parts: PartialDateParts, today: string): PartialDateResult {
  const maxYear = Number(today.slice(0, 4));
  const yearOk = (year: string) => /^\d{4}$/.test(year) && Number(year) >= 1970;
  switch (parts.precision) {
    case 'UNKNOWN':
      return { ok: true, value: { date: null, precision: 'UNKNOWN' } };
    case 'DAY': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(parts.day) || Number.isNaN(Date.parse(parts.day))) {
        return { ok: false, error: 'Escolha o dia.' };
      }
      if (parts.day > today) {
        return { ok: false, error: 'A data não pode estar no futuro.' };
      }
      if (!yearOk(parts.day.slice(0, 4))) {
        return { ok: false, error: 'Use uma data a partir de 1970.' };
      }
      return { ok: true, value: { date: parts.day, precision: 'DAY' } };
    }
    case 'MONTH': {
      const year = parts.year.trim();
      const month = Number(parts.month);
      if (!yearOk(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return { ok: false, error: 'Informe o mês e o ano (a partir de 1970).' };
      }
      const date = `${year}-${String(month).padStart(2, '0')}-01`;
      if (date > today) {
        return { ok: false, error: 'A data não pode estar no futuro.' };
      }
      return { ok: true, value: { date, precision: 'MONTH' } };
    }
    case 'YEAR': {
      const year = parts.year.trim();
      if (!yearOk(year)) {
        return { ok: false, error: 'Use um ano com 4 dígitos, a partir de 1970.' };
      }
      if (Number(year) > maxYear) {
        return { ok: false, error: 'O ano não pode estar no futuro.' };
      }
      return { ok: true, value: { date: `${year}-01-01`, precision: 'YEAR' } };
    }
  }
}

/** Data parcial → partes do formulário (para editar). */
export function partsFromPartialDate(value: PartialDate, today: string): PartialDateParts {
  const date = value.date ?? today;
  return {
    precision: value.precision,
    day: value.precision === 'DAY' ? date : today,
    month: value.date ? String(Number(date.slice(5, 7))) : String(Number(today.slice(5, 7))),
    year: value.date ? date.slice(0, 4) : today.slice(0, 4),
  };
}

/**
 * Ordem cronológica de datas parciais: pelo início do período (ano = 1º de
 * janeiro), sem data por último — a mesma ordem do SQL (`order by data`, que
 * põe NULL no fim; doc 18 §4.5).
 */
export function comparePartialDates(a: PartialDate, b: PartialDate): number {
  if (a.date === b.date) {
    return 0;
  }
  if (a.date === null) {
    return 1;
  }
  if (b.date === null) {
    return -1;
  }
  return a.date < b.date ? -1 : 1;
}

/** Ano da data parcial, se houver. */
export function partialYear(value: PartialDate): number | null {
  return value.date ? Number(value.date.slice(0, 4)) : null;
}

/** Partes iniciais do formulário: hoje, com precisão de dia. */
export function todayParts(today: string): PartialDateParts {
  return {
    precision: 'DAY',
    day: today,
    month: String(Number(today.slice(5, 7))),
    year: today.slice(0, 4),
  };
}
