import type { DatePrecision } from '../library/types';
import type { CompletionRowResult } from './types';

export const ZERADOS_MAX_BYTES = 2 * 1024 * 1024;
export const ZERADOS_MAX_ROWS = 5000;
export const ZERADOS_BATCH_SIZE = 200;

export type ZeradosField =
  'title' | 'date' | 'platform' | 'mode' | 'rating' | 'duration' | 'kind' | 'partners' | 'note';

export const ZERADOS_FIELDS: { field: ZeradosField; label: string; required: boolean }[] = [
  { field: 'title', label: 'Jogo', required: true },
  { field: 'date', label: 'Data (dia, mês/ano ou ano)', required: false },
  { field: 'platform', label: 'Plataforma', required: false },
  { field: 'mode', label: 'Modo (solo, coop…)', required: false },
  { field: 'rating', label: 'Nota (1 a 10, aceita 7,5)', required: false },
  { field: 'duration', label: 'Tempo para zerar (6h20, 6:20, 30h, 8,5)', required: false },
  { field: 'kind', label: 'Tipo (100%, história, extras…)', required: false },
  { field: 'partners', label: 'Com quem (nomes)', required: false },
  { field: 'note', label: 'Observação', required: false },
];

const HEADER_HINTS: Record<ZeradosField, RegExp> = {
  title: /^(jogo|game|t[ií]tulo|title|nome|name)$/i,
  date: /^(data|date|zerado em|zerou em|conclu[ií]do em|quando|ano)/i,
  platform: /^(plataforma|platform|console|loja)$/i,
  mode: /^(modo|mode)$/i,
  rating: /^(nota|rating|avalia[cç][aã]o|score)$/i,
  duration: /^(tmz|tempo|dura[cç][aã]o|horas?|time to beat|hltb)/i,
  kind: /^(tipo|100\s?%|condi[cç][aã]o)/i,
  partners: /^(com quem|parceiros?|feat|co-?op$|jogou com)/i,
  note: /^(observa[cç][aã]o|observa[cç][oõ]es|obs|notes?|coment[aá]rio)/i,
};

export interface ParsedTable {
  headers: string[];
  rows: string[][];
  fatal: string | null;
}

/** CSV simples (RFC 4180): aspas, vírgula, ponto e vírgula ou tab; detecta o separador pela primeira linha. */
export function parseCsv(text: string, bytes = text.length): ParsedTable {
  const fail = (fatal: string): ParsedTable => ({ headers: [], rows: [], fatal });
  if (bytes > ZERADOS_MAX_BYTES) return fail('O arquivo é grande demais (limite de 2 MB).');
  const input = text.replace(/^\uFEFF/, '');
  const firstLine = input.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [';', '\t', ','].reduce(
    (best, candidate) =>
      firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best,
    ',',
  );
  const table: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const char = input.charAt(i);
    if (quoted) {
      if (char === '"' && input.charAt(i + 1) === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input.charAt(i + 1) === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim() !== '')) table.push(row);
      row = [];
      if (table.length > ZERADOS_MAX_ROWS + 1) {
        return fail(`A planilha tem linhas demais (limite de ${String(ZERADOS_MAX_ROWS)}).`);
      }
    } else {
      field += char;
    }
  }
  if (quoted) return fail('O arquivo tem aspas sem fechar. Confira a planilha exportada.');
  row.push(field);
  if (row.some((cell) => cell.trim() !== '')) table.push(row);
  const [headers, ...rows] = table;
  if (!headers || rows.length === 0) return fail('Não encontrei linhas com jogos.');
  if (rows.length > ZERADOS_MAX_ROWS) {
    return fail(`A planilha tem linhas demais (limite de ${String(ZERADOS_MAX_ROWS)}).`);
  }
  return { headers: headers.map((header) => header.trim()), rows, fatal: null };
}

export type ColumnMapping = Partial<Record<ZeradosField, number>>;

/** Sugere o mapeamento pelo nome das colunas; o dono pode trocar. */
export function guessMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const { field } of ZERADOS_FIELDS) {
    const index = headers.findIndex(
      (header, position) =>
        HEADER_HINTS[field].test(header.trim()) && !Object.values(mapping).includes(position),
    );
    if (index >= 0) mapping[field] = index;
  }
  return mapping;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  março: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
};

export interface ParsedDate {
  date: string | null;
  precision: DatePrecision;
}

const pad = (value: number) => String(value).padStart(2, '0');

function validDay(year: number, month: number, day: number) {
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** Aceita 2024-05-01, 01/05/2024, 05/2024, 2024-05, "mai/2024", "maio de 2024" e 2024. Vazio = data desconhecida. */
export function parsePartialDate(raw: string, today = new Date()): ParsedDate | null {
  const text = raw.trim().toLowerCase();
  if (text === '') return { date: null, precision: 'UNKNOWN' };
  let year: number;
  let month: number | null = null;
  let day: number | null = null;
  let match: RegExpExecArray | null;
  if ((match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text))) {
    [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text))) {
    [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})[/.-](\d{4})$/.exec(text))) {
    [month, year] = [Number(match[1]), Number(match[2])];
  } else if ((match = /^(\d{4})-(\d{1,2})$/.exec(text))) {
    [year, month] = [Number(match[1]), Number(match[2])];
  } else if ((match = /^([a-zçã]+)\.?(?:\s+de\s+|\s*[/-]\s*|\s+)(\d{4})$/.exec(text))) {
    const named = MONTHS[match[1] ?? ''];
    if (!named) return null;
    [month, year] = [named, Number(match[2])];
  } else if ((match = /^(\d{4})$/.exec(text))) {
    year = Number(match[1]);
  } else {
    return null;
  }
  if (year < 1970 || year > today.getUTCFullYear()) return null;
  if (month !== null && (month < 1 || month > 12)) return null;
  if (month === null) return { date: `${String(year)}-01-01`, precision: 'YEAR' };
  if (day === null) {
    return year === today.getUTCFullYear() && month > today.getUTCMonth() + 1
      ? null
      : { date: `${String(year)}-${pad(month)}-01`, precision: 'MONTH' };
  }
  if (!validDay(year, month, day)) return null;
  const iso = `${String(year)}-${pad(month)}-${pad(day)}`;
  return iso > today.toISOString().slice(0, 10) ? null : { date: iso, precision: 'DAY' };
}

const PLATFORM_SLUGS: [RegExp, string][] = [
  [/^steam$/i, 'steam'],
  [/^epic/i, 'epic'],
  [/^gog/i, 'gog'],
  [/^(pc|windows|computador)$/i, 'pc'],
  [/^(ps\s?\d?|playstation.*|ps vita|psp)$/i, 'playstation'],
  [/^(xbox.*|x360|series [xs])$/i, 'xbox'],
  [/^(switch|nintendo.*|wii.*|3ds|ds|gamecube|n64|snes|nes)$/i, 'nintendo'],
];

export function platformSlug(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  for (const [pattern, slug] of PLATFORM_SLUGS) if (pattern.test(text)) return slug;
  return 'other';
}

export type ZeradosMode = 'SOLO' | 'COOP_LOCAL' | 'COOP_ONLINE';

export function parseMode(raw: string): ZeradosMode {
  const text = raw.trim().toLowerCase();
  if (text.includes('online')) return 'COOP_ONLINE';
  if (['coop', 'co-op', 'local', 'multi'].some((word) => text.includes(word))) return 'COOP_LOCAL';
  return 'SOLO';
}

/**
 * Tempo para zerar em segundos: `6h20`, `6:20`, `10h00m`, `30h`, `1h49`, `0h20`, `45min` e decimal em horas
 * (`8,5`). Vazio ou zero = sem tempo (nulo); ilegível ou acima de 1000 h = `undefined`.
 */
export function parseDuration(raw: string): number | null | undefined {
  const text = raw.trim().toLowerCase();
  if (text === '') return null;
  let seconds: number;
  let match: RegExpExecArray | null;
  if ((match = /^(\d+)\s*h\s*(?:(\d{1,2})\s*(?:m|min)?)?$/.exec(text))) {
    const minutes = Number(match[2] ?? 0);
    if (minutes > 59) return undefined;
    seconds = Number(match[1]) * 3600 + minutes * 60;
  } else if ((match = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(text))) {
    if (Number(match[2]) > 59 || Number(match[3] ?? 0) > 59) return undefined;
    seconds = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] ?? 0);
  } else if ((match = /^(\d+)\s*(?:m|min|minutos?)$/.exec(text))) {
    seconds = Number(match[1]) * 60;
  } else if ((match = /^(\d+(?:[.,]\d+)?)$/.exec(text))) {
    seconds = Math.round(Number((match[1] ?? '').replace(',', '.')) * 3600);
  } else {
    return undefined;
  }
  if (seconds === 0) return null;
  return seconds > 1000 * 3600 ? undefined : seconds;
}

export type ZeradosKind = 'MAIN' | 'MAIN_PLUS_EXTRAS' | 'FULL' | 'CHALLENGE' | 'OTHER';

export const KIND_LABELS: Record<ZeradosKind, string> = {
  MAIN: 'História',
  MAIN_PLUS_EXTRAS: 'História + extras',
  FULL: '100%',
  CHALLENGE: 'Desafio',
  OTHER: 'Outro',
};

const plain = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** "100%"/"completo" → FULL; "história"/"campanha" → MAIN; "extras" → MAIN_PLUS_EXTRAS; "desafio" → CHALLENGE; vazio → MAIN. */
export function parseKind(raw: string): ZeradosKind {
  const text = plain(raw);
  if (text === '') return 'MAIN';
  if (text.includes('100') || text.includes('complet') || text.includes('platin')) return 'FULL';
  if (text.includes('extra')) return 'MAIN_PLUS_EXTRAS';
  if (text.includes('desafio') || text.includes('challenge')) return 'CHALLENGE';
  if (text.includes('histor') || text.includes('campanha') || text.includes('main')) return 'MAIN';
  return 'OTHER';
}

/** Nomes separados por vírgula, ponto e vírgula, "e", "+" ou "&", sem vazios e sem repetir. */
export function parsePartners(raw: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const part of raw.split(/[,;+&]|\s+e\s+|\s+and\s+/i)) {
    const name = part.trim();
    if (name !== '' && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      names.push(name);
    }
  }
  return names;
}

export interface ZeradosRow {
  line: number;
  title: string;
  date: string | null;
  precision: DatePrecision;
  platform: string | null;
  mode: ZeradosMode;
  /** O modo veio vazio ou solo e a linha tem companheiros: a prévia sugere co-op online (14.2A). */
  modeSuggested?: boolean;
  rating: number | null;
  /** Tempo para zerar em segundos. */
  durationSeconds: number | null;
  kind: ZeradosKind;
  partners: string[];
  note: string | null;
}

export interface ZeradosMapped {
  rows: ZeradosRow[];
  problems: { line: number; reason: string }[];
}

/** Aplica o mapeamento. Linha com título vazio, data ilegível ou nota fora de 1–10 vira problema (não entra). */
export function mapRows(
  table: string[][],
  mapping: ColumnMapping,
  today = new Date(),
): ZeradosMapped {
  const cell = (row: string[], field: ZeradosField) => {
    const index = mapping[field];
    return index === undefined ? '' : (row[index] ?? '').trim();
  };
  const rows: ZeradosRow[] = [];
  const problems: ZeradosMapped['problems'] = [];
  table.forEach((row, index) => {
    const line = index + 2; // linha 1 é o cabeçalho
    const title = cell(row, 'title');
    if (title === '' || title.length > 300) {
      problems.push({ line, reason: title === '' ? 'sem nome de jogo' : 'nome grande demais' });
      return;
    }
    const date = parsePartialDate(cell(row, 'date'), today);
    if (!date) {
      problems.push({ line, reason: 'data não reconhecida' });
      return;
    }
    const ratingText = cell(row, 'rating').replace(',', '.');
    let rating: number | null = null;
    if (ratingText !== '') {
      const value = Number(ratingText);
      if (!Number.isFinite(value) || value < 1 || value > 10) {
        problems.push({ line, reason: 'nota fora de 1 a 10' });
        return;
      }
      // Passos de 0,5 (7,5 vale 7,5); 7,3 vira 7,5.
      rating = Math.round(value * 2) / 2;
    }
    const durationSeconds = parseDuration(cell(row, 'duration'));
    if (durationSeconds === undefined) {
      problems.push({ line, reason: 'tempo para zerar não reconhecido' });
      return;
    }
    const partners = parsePartners(cell(row, 'partners'));
    if (partners.length > 20 || partners.some((name) => name.length > 80)) {
      problems.push({ line, reason: 'parceiros demais ou nome grande demais' });
      return;
    }
    const note = cell(row, 'note');
    if (note.length > 5000) {
      problems.push({ line, reason: 'observação grande demais' });
      return;
    }
    // Companheiros com o modo vazio ou "solo": é quase certo que foi co-op. Só sugere (online por
    // padrão); o dono troca na prévia.
    const modeText = cell(row, 'mode');
    let mode = parseMode(modeText);
    let modeSuggested = false;
    if (mode === 'SOLO' && partners.length > 0 && (modeText === '' || /solo/i.test(modeText))) {
      mode = 'COOP_ONLINE';
      modeSuggested = true;
    }
    rows.push({
      line,
      title,
      date: date.date,
      precision: date.precision,
      platform: platformSlug(cell(row, 'platform')),
      mode,
      ...(modeSuggested ? { modeSuggested } : {}),
      rating,
      durationSeconds,
      kind: parseKind(cell(row, 'kind')),
      partners,
      note: note === '' ? null : note,
    });
  });
  return { rows, problems };
}

/** CSV de exemplo para baixar, com todas as colunas que o importador entende. */
export const ZERADOS_TEMPLATE_CSV = [
  'Jogo;Data;Plataforma;Modo;Nota;Tempo para zerar;Tipo;Com quem;Observação',
  'Farol de Vidro;15/03/2023;Steam;Solo;9;12h30;História;;Final bom',
  'Vale das Lanternas;05/2022;PS5;Coop local;8,5;6:20;100%;Ana e Beto;Jogamos no sofá',
  'Rota Zero;2019;PC;Solo;7,5;30h;Extras;;',
  '',
].join('\r\n');

/** Resumo no formato "14 conclusões: 9 jogos novos, 5 que já estavam na biblioteca agora estão Concluído…". */
export function summarizeCompletions(
  results: CompletionRowResult[],
  rows: Map<number, ZeradosRow>,
): string {
  const handled = results.filter((item) =>
    ['IMPORTED', 'UPDATED', 'DUPLICATE'].includes(item.status),
  );
  const count = (predicate: (row: ZeradosRow) => boolean) =>
    handled.filter((item) => {
      const row = rows.get(item.line);
      return row ? predicate(row) : false;
    }).length;
  const parts = [
    [handled.filter((item) => item.newGame).length, 'jogos novos', 'jogo novo'],
    [
      handled.filter((item) => item.markedCompleted).length,
      'que já estavam na biblioteca agora estão Concluído',
      'que já estava na biblioteca agora está Concluído',
    ],
    [count((row) => row.rating !== null), 'com nota', 'com nota'],
    [count((row) => row.durationSeconds !== null), 'com tempo', 'com tempo'],
    [count((row) => row.partners.length > 0), 'com parceiros', 'com parceiros'],
  ] as const;
  const detail = parts
    .filter(([n]) => n > 0)
    .map(([n, plural, singular]) => `${String(n)} ${n === 1 ? singular : plural}`)
    .join(', ');
  const total = handled.length;
  return `${String(total)} ${total === 1 ? 'conclusão' : 'conclusões'}${detail ? `: ${detail}` : ''}.`;
}
