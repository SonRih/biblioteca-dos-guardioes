import { DIFFICULTY_MAX } from '../journey/schemas';
import type { DatePrecision } from '../library/types';
import type { CompletionRowResult } from './types';

/** Nota da planilha para o jogo 10+ (ADR-085): o servidor grava 10 com o selo. */
export const RATING_MASTERPIECE = 11;

export const ZERADOS_MAX_BYTES = 2 * 1024 * 1024;
export const ZERADOS_MAX_ROWS = 5000;
export const ZERADOS_BATCH_SIZE = 200;

export type ZeradosField =
  | 'title'
  | 'releaseYear'
  | 'date'
  | 'platform'
  | 'mode'
  | 'rating'
  | 'duration'
  | 'kind'
  | 'fullBox'
  | 'coopBox'
  | 'difficulty'
  | 'partners'
  | 'note';

export interface ZeradosFieldInfo {
  field: ZeradosField;
  label: string;
  required: boolean;
  /** Campo de caixa de seleção (TRUE/FALSE, sim/não, x, ✓). */
  box?: boolean;
  /** Nunca aceita uma coluna de caixas de seleção (14.3A). */
  noBox?: boolean;
}

export const ZERADOS_FIELDS: ZeradosFieldInfo[] = [
  { field: 'title', label: 'Jogo', required: true, noBox: true },
  { field: 'releaseYear', label: 'Ano de lançamento (ajuda a achar o jogo)', required: false },
  { field: 'date', label: 'Data (dia, mês/ano ou ano)', required: false },
  { field: 'platform', label: 'Plataforma ou console', required: false },
  { field: 'mode', label: 'Modo (solo, coop…)', required: false },
  { field: 'rating', label: 'Nota (1 a 10, aceita 7,5)', required: false },
  { field: 'duration', label: 'Tempo para zerar (6h20, 6:20, 30h, 8,5)', required: false },
  { field: 'kind', label: 'Tipo (100%, história, extras…)', required: false, noBox: true },
  { field: 'fullBox', label: 'Foi 100%? (caixa)', required: false, box: true },
  { field: 'coopBox', label: 'Foi co-op? (caixa)', required: false, box: true },
  { field: 'difficulty', label: 'Dificuldade', required: false, noBox: true },
  { field: 'partners', label: 'Com quem (nomes)', required: false, noBox: true },
  { field: 'note', label: 'Observação', required: false, noBox: true },
];

const HEADER_HINTS: Record<ZeradosField, RegExp> = {
  title: /^(jogo|game|t[ií]tulo|title|nome|name)$/i,
  releaseYear:
    /^(lan[cç]\.?|lan[cç]amento|ano de lan[cç]amento|ano lan[cç]\.?|release|release year|released)$/i,
  // "Ano" sozinho é a data; "Ano de lançamento" nunca (14.3A).
  date: /^(data|date|zerado em|zerou em|conclu[ií]do em|quando|ano(?!\s*(de\s+)?lan[cç]))/i,
  platform: /^(plataforma|platform|console|loja|sistema)$/i,
  mode: /^(modo|mode)$/i,
  rating: /^(nota|rating|avalia[cç][aã]o|score)$/i,
  duration: /^(tmz|tempo|dura[cç][aã]o|horas?|time to beat|hltb)/i,
  kind: /^(tipo|100\s?%|condi[cç][aã]o)/i,
  fullBox: /^(100\s?%|completo|platina)/i,
  coopBox: /^(co-?op|cooperativo)/i,
  difficulty: /^(dificuldade|difficulty|dif\.?)$/i,
  partners: /^(com quem|parceiros?|companheiros?|feat|co-?op$|jogou com)/i,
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

// ---------------------------------------------------------------------------
// Caixas de seleção (14.3A)
// ---------------------------------------------------------------------------

const TRUE_TOKENS = new Set([
  'true',
  'verdadeiro',
  'sim',
  's',
  'yes',
  'y',
  'x',
  '✓',
  '✔',
  '☑',
  '✅',
]);
const FALSE_TOKENS = new Set(['false', 'falso', 'nao', 'não', 'n', 'no', '✗', '✘', '☐', '❌', '-']);

/** `true`/`false` para um valor de caixa de seleção; `null` se não for um. */
export function boxValue(raw: string): boolean | null {
  const text = raw.trim().toLowerCase();
  if (TRUE_TOKENS.has(text)) return true;
  if (FALSE_TOKENS.has(text)) return false;
  return null;
}

/**
 * Colunas de caixa de seleção: quase todos (90%) os valores preenchidos são booleanos. Uma coluna assim
 * nunca vira "Com quem" nem "Observação" (o "TRUE" da coluna co-op não é um companheiro).
 */
export function booleanColumns(rows: string[][]): Set<number> {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const result = new Set<number>();
  for (let column = 0; column < width; column += 1) {
    let filled = 0;
    let boxes = 0;
    for (const row of rows) {
      const value = (row[column] ?? '').trim();
      if (value === '') continue;
      filled += 1;
      if (boxValue(value) !== null) boxes += 1;
    }
    // "x" e "-" sozinhos são comuns em colunas de texto: só com 2+ valores preenchidos.
    if (filled >= 2 && boxes / filled >= 0.9) result.add(column);
  }
  return result;
}

export type ColumnMapping = Partial<Record<ZeradosField, number>>;

/** Sugere o mapeamento pelo nome das colunas (e pelo conteúdo, para as caixas); o dono pode trocar. */
export function guessMapping(headers: string[], rows: string[][] = []): ColumnMapping {
  const boxes = booleanColumns(rows);
  const mapping: ColumnMapping = {};
  for (const { field, box } of ZERADOS_FIELDS) {
    const index = headers.findIndex(
      (header, position) =>
        HEADER_HINTS[field].test(header.trim()) &&
        !Object.values(mapping).includes(position) &&
        // Caixas só nos campos de caixa; os demais nunca recebem uma coluna de caixas.
        (box ? boxes.has(position) : !boxes.has(position)),
    );
    if (index >= 0) mapping[field] = index;
  }
  return mapping;
}

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------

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

/** Ano com 2 dígitos: até o ano atual vira 20aa; depois, 19aa (14.3A). */
function expandYear(twoDigits: number, today: Date) {
  return twoDigits <= today.getUTCFullYear() % 100 ? 2000 + twoDigits : 1900 + twoDigits;
}

/**
 * Aceita 2024-05-01, 01/05/2024, 16/12/26, 05/2024, 05/24, 2024-05, "mai/2024", "maio de 2024" e 2024.
 * Vazio = data desconhecida. Datas futuras são recusadas.
 */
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
  } else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/.exec(text))) {
    [day, month, year] = [Number(match[1]), Number(match[2]), expandYear(Number(match[3]), today)];
  } else if ((match = /^(\d{1,2})[/.-](\d{4})$/.exec(text))) {
    [month, year] = [Number(match[1]), Number(match[2])];
  } else if ((match = /^(\d{1,2})\/(\d{2})$/.exec(text))) {
    [month, year] = [Number(match[1]), expandYear(Number(match[2]), today)];
  } else if ((match = /^(\d{4})-(\d{1,2})$/.exec(text))) {
    [year, month] = [Number(match[1]), Number(match[2])];
  } else if ((match = /^([a-zçã]+)\.?(?:\s+de\s+|\s*[/-]\s*|\s+)(\d{4}|\d{2})$/.exec(text))) {
    const named = MONTHS[match[1] ?? ''];
    if (!named) return null;
    const digits = match[2] ?? '';
    [month, year] = [
      named,
      digits.length === 2 ? expandYear(Number(digits), today) : Number(digits),
    ];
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

/** Ano de lançamento (`2019`); vazio ou ilegível = sem ano (nunca recusa a linha). */
export function parseReleaseYear(raw: string, today = new Date()): number | null {
  const match = /^(\d{4})/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  return year >= 1950 && year <= today.getUTCFullYear() + 1 ? year : null;
}

// ---------------------------------------------------------------------------
// Plataformas: o console específico da tabela `platforms` (13B)
// ---------------------------------------------------------------------------

/** Chave da plataforma: sem acento, sem espaço e sem pontuação ("Xbox 360" → "xbox360"). */
const platformKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const PLATFORM_ALIASES: Record<string, string[]> = {
  steam: ['steam'],
  epic: ['epic', 'epicgames', 'epicgamesstore', 'egs'],
  gog: ['gog', 'gogcom', 'goggalaxy'],
  pc: ['pc', 'computador', 'notebook', 'pcwindows', 'pcmaster'],
  windows: ['windows', 'win'],
  mac: ['mac', 'macos', 'osx'],
  linux: ['linux'],
  playstation: ['playstation', 'ps', 'sony'],
  ps1: ['ps1', 'psx', 'psone', 'playstation1'],
  ps2: ['ps2', 'playstation2'],
  ps3: ['ps3', 'playstation3'],
  ps4: ['ps4', 'playstation4', 'ps4pro'],
  ps5: ['ps5', 'playstation5'],
  'ps-vita': ['psvita', 'vita', 'playstationvita'],
  psp: ['psp', 'playstationportable'],
  xbox: ['xbox', 'microsoft'],
  'xbox-original': ['xboxoriginal', 'xboxclassico', 'xboxclassic'],
  'xbox-360': ['x360', 'xbox360', '360', 'xb360'],
  'xbox-one': ['xboxone', 'xone', 'xb1', 'xbone'],
  'xbox-series': [
    'xboxseries',
    'xboxseriesx',
    'xboxseriess',
    'xboxseriesxs',
    'seriesx',
    'seriess',
    'seriesxs',
    'xsx',
    'xss',
  ],
  nintendo: ['nintendo'],
  'switch-2': ['switch2', 'nintendoswitch2', 'ns2'],
  switch: ['switch', 'nintendoswitch', 'ns', 'switcholed', 'switchlite'],
  'wii-u': ['wiiu', 'nintendowiiu'],
  wii: ['wii', 'nintendowii'],
  '3ds': ['3ds', 'n3ds', 'new3ds', '2ds', 'nintendo3ds', '3dsxl', 'new3dsxl'],
  ds: ['ds', 'nds', 'dsi', 'dslite', 'dsixl', 'nintendods'],
  gamecube: ['gamecube', 'gc', 'ngc', 'gcn', 'nintendogamecube'],
  n64: ['n64', 'nintendo64'],
  snes: ['snes', 'supernintendo', 'superfamicom', 'sfc', 'supernes'],
  nes: ['nes', 'famicom', 'nintendinho', 'nintendoentertainmentsystem'],
};

const PLATFORM_BY_KEY = new Map(
  Object.entries(PLATFORM_ALIASES).flatMap(([slug, aliases]) =>
    aliases.map((alias) => [alias, slug] as const),
  ),
);

/** Console específico da tabela `platforms` (`ps2`, `xbox-360`, `ds`…); `null` se não há par. */
export function knownPlatformSlug(raw: string): string | null {
  const key = platformKey(raw);
  return key === '' ? null : (PLATFORM_BY_KEY.get(key) ?? null);
}

/** Slug da plataforma; sem par vira "Outra" (`other`); vazio = sem plataforma. */
export function platformSlug(raw: string): string | null {
  if (raw.trim() === '') return null;
  return knownPlatformSlug(raw) ?? 'other';
}

/** Nome limpo de uma plataforma sem par (vira plataforma personalizada, se o dono quiser). */
export function cleanPlatformName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 40);
}

export type ZeradosMode = 'SOLO' | 'COOP_LOCAL' | 'COOP_ONLINE';

export function parseMode(raw: string): ZeradosMode {
  const text = raw.trim().toLowerCase();
  if (text.includes('online')) return 'COOP_ONLINE';
  if (['coop', 'co-op', 'local', 'multi'].some((word) => text.includes(word))) return 'COOP_LOCAL';
  return 'SOLO';
}

/**
 * Tempo para zerar em segundos: `6h20`, `6:20`, `10h00m`, `30h`, `1h49`, `0h20`, `0h40m`, `45min` e decimal
 * em horas (`8,5`). Vazio ou zero = sem tempo (nulo); ilegível ou acima de 1000 h = `undefined`.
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

/** Verbos de "zerar" (imperativo, infinitivo ou passado): são História, nunca 100% (14.3A). */
const FINISH_VERBS =
  /\b(complete|completar|completei|conclua|concluir|conclui|termine|terminar|terminei|zere|zerar|zerei|finalize|finalizar|finalizei|derrote|derrotar|chegue|chegar|venca|vencer|venci|passe|passar|salve|salvar)\b/;

/**
 * Tipo da conclusão pelo texto (14.3A):
 * - 100%: "100%", "completo/completa" (adjetivo), "platina", "platinado" ou 🏆;
 * - História + extras: "[+ …]" ou "extras";
 * - Desafio: "desafio";
 * - História: "história", "campanha" ou um verbo de zerar ("Complete o Modo Carreira", "Termine…");
 * - vazio = História; o resto = Outro.
 */
export function parseKind(raw: string): ZeradosKind {
  const text = plain(raw);
  if (text === '') return 'MAIN';
  if (
    /100\s*%/.test(text) ||
    /\b100\b/.test(text) ||
    /\bcomplet[oa]s?\b/.test(text) ||
    /\bplatin/.test(text) ||
    text.includes('🏆')
  ) {
    return 'FULL';
  }
  if (/\[\s*\+/.test(text) || /\(\s*\+/.test(text) || /\bextras?\b/.test(text)) {
    return 'MAIN_PLUS_EXTRAS';
  }
  if (text.includes('desafio') || text.includes('challenge')) return 'CHALLENGE';
  if (
    text.includes('histor') ||
    text.includes('campanha') ||
    /\bmain\b/.test(text) ||
    /\bstory\b/.test(text) ||
    FINISH_VERBS.test(text)
  ) {
    return 'MAIN';
  }
  return 'OTHER';
}

/** Nomes separados por vírgula, ponto e vírgula, "e", "+" ou "&", sem vazios, sem repetir e sem "TRUE"/"FALSE". */
export function parsePartners(raw: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const part of raw.split(/[,;+&]|\s+e\s+|\s+and\s+/i)) {
    const name = part.trim();
    if (name === '' || boxValue(name) !== null) continue;
    const key = plain(name);
    if (!seen.has(key)) {
      seen.add(key);
      names.push(name);
    }
  }
  return names;
}

const FEAT_BRACKETED = /[[(]\s*(?:feat\.?|ft\.?|featuring)\s*([^\])]*)[\])]/gi;
const FEAT_TRAILING = /(?:^|\s)(?:feat\.|ft\.|featuring)\s+(.+)$/i;
const COOP_TAG = /[[(]\s*co-?op\s*[\])]/gi;

/**
 * `[feat. Ana, Beto]`, `(feat. Ana e Beto)`, `ft. Ana` no texto viram companheiros; `[co-op]` marca o modo.
 * Devolve o texto sem esses trechos.
 */
export function extractFeat(raw: string): { text: string; names: string[]; coop: boolean } {
  const names: string[] = [];
  let text = raw.replace(FEAT_BRACKETED, (_whole, list: string) => {
    names.push(...parsePartners(list));
    return ' ';
  });
  const trailing = FEAT_TRAILING.exec(text);
  if (trailing) {
    names.push(...parsePartners(trailing[1] ?? ''));
    text = text.slice(0, trailing.index);
  }
  let coop = false;
  text = text.replace(COOP_TAG, () => {
    coop = true;
    return ' ';
  });
  return {
    text: text
      .replace(/[[(]\s*[\])]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    names: parsePartners(names.join(',')),
    coop,
  };
}

/** Emoji e símbolos soltos no começo e no fim do título (🔁, ✓, ★) saem antes de casar (14.3A). */
export function cleanTitle(raw: string): string {
  // Um caractere por vez (sem classe com caracteres combinados): emoji, símbolo, seletor de variação.
  const symbol = (char: string) =>
    /[\p{Extended_Pictographic}\p{So}\p{Sk}\s]/u.test(char) ||
    char === '\uFE0F' ||
    char === '\u200D';
  const chars = Array.from(raw);
  let start = 0;
  let end = chars.length;
  while (start < end && symbol(chars[start] ?? '')) start += 1;
  while (end > start && symbol(chars[end - 1] ?? '')) end -= 1;
  const edge = chars.slice(start, end).join('');
  return edge.replace(/\s+/g, ' ').trim();
}

/**
 * Chave de título como `private.normalize_title`: sem acento, minúsculas, sem apóstrofo, pontuação vira
 * espaço. Agrupa replays ("Resident Evil 5" em 3 linhas) antes de ir ao servidor.
 */
export function titleKey(title: string): string {
  return title
    .replace(/[™®©℗℠]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export interface ZeradosRow {
  line: number;
  title: string;
  /** Título como estava na planilha, quando a limpeza tirou emoji ou símbolo (só na prévia). */
  originalTitle?: string;
  /** Ano de lançamento: ajuda a casar com o catálogo e o IGDB (nunca é a data da conclusão). */
  releaseYear: number | null;
  date: string | null;
  precision: DatePrecision;
  platform: string | null;
  /** Plataforma sem par no catálogo: a prévia oferece criar a personalizada com esse nome. */
  platformName?: string;
  mode: ZeradosMode;
  /** O modo veio vazio ou solo e a linha tem companheiros ou caixa de co-op: sugestão (14.2A/14.3A). */
  modeSuggested?: boolean;
  rating: number | null;
  /** Tempo para zerar em segundos. */
  durationSeconds: number | null;
  kind: ZeradosKind;
  difficulty: string | null;
  partners: string[];
  note: string | null;
  /** Grupo de replays: chave do jogo (título normalizado + ano de lançamento). */
  groupKey: string;
  /** Posição desta linha entre as do mesmo jogo, pela data (1 = primeira vez na planilha). */
  replayIndex: number;
  replayCount: number;
  /** Mesma linha (jogo, data e precisão) já apareceu antes na planilha: não é enviada. */
  repeatOf?: number;
}

export interface ZeradosMapped {
  rows: ZeradosRow[];
  problems: { line: number; reason: string; title?: string }[];
}

export interface MapOptions {
  /** Cabeçalhos da planilha (para as colunas extras). */
  headers?: string[];
  /** Colunas não mapeadas que vão para a observação ("Publisher: Creepy Jar"). */
  extras?: number[];
}

/** Aplica o mapeamento. Linha com título vazio, data ilegível ou nota fora de 1–10 vira problema (não entra). */
export function mapRows(
  table: string[][],
  mapping: ColumnMapping,
  today = new Date(),
  options: MapOptions = {},
): ZeradosMapped {
  const boxes = booleanColumns(table);
  const cell = (row: string[], field: ZeradosField) => {
    const index = mapping[field];
    if (index === undefined) return '';
    // Uma coluna de caixas nunca é nome de companheiro nem texto (14.3A).
    if (boxes.has(index) && ZERADOS_FIELDS.some((info) => info.field === field && info.noBox)) {
      return '';
    }
    return (row[index] ?? '').trim();
  };
  const mapped = new Set(Object.values(mapping));
  const extras = (options.extras ?? []).filter((index) => !mapped.has(index));
  const rows: Omit<ZeradosRow, 'replayIndex' | 'replayCount'>[] = [];
  const problems: ZeradosMapped['problems'] = [];
  table.forEach((row, index) => {
    const line = index + 2; // linha 1 é o cabeçalho
    const rawTitle = cell(row, 'title');
    const title = cleanTitle(rawTitle);
    const problem = (reason: string) => {
      problems.push({ line, reason, ...(title ? { title } : {}) });
    };
    if (title === '' || title.length > 300) {
      problem(title === '' ? 'sem nome de jogo' : 'nome grande demais');
      return;
    }
    const date = parsePartialDate(cell(row, 'date'), today);
    if (!date) {
      problem(`data não reconhecida ("${cell(row, 'date')}")`);
      return;
    }
    const ratingText = cell(row, 'rating').replace(',', '.').replace(/\s+/g, '');
    let rating: number | null = null;
    if (ratingText !== '') {
      // 10+ (ADR-085): "11" ou "10+" marcam o jogo especial; o servidor grava 10 com o selo.
      const value = ratingText === '10+' ? RATING_MASTERPIECE : Number(ratingText);
      if (!Number.isFinite(value) || value < 1 || (value > 10 && value !== RATING_MASTERPIECE)) {
        problem('nota fora de 1 a 10 (ou 11 / 10+ para jogo especial)');
        return;
      }
      // Passos de 0,5 (7,5 vale 7,5); 7,3 vira 7,5.
      rating = Math.round(value * 2) / 2;
    }
    const durationSeconds = parseDuration(cell(row, 'duration'));
    if (durationSeconds === undefined) {
      problem(`tempo para zerar não reconhecido ("${cell(row, 'duration')}")`);
      return;
    }
    const kindPart = extractFeat(cell(row, 'kind'));
    const notePart = extractFeat(cell(row, 'note'));
    const partners = parsePartners(
      [cell(row, 'partners'), ...kindPart.names, ...notePart.names].join(','),
    );
    if (partners.length > 20 || partners.some((name) => name.length > 80)) {
      problem('parceiros demais ou nome grande demais');
      return;
    }
    const difficulty = cell(row, 'difficulty').replace(/\s+/g, ' ');
    if (difficulty.length > DIFFICULTY_MAX) {
      problem(`dificuldade grande demais (até ${String(DIFFICULTY_MAX)} caracteres)`);
      return;
    }
    const extraLines = extras.flatMap((column) => {
      const value = (row[column] ?? '').trim();
      if (value === '') return [];
      const named = options.headers?.[column]?.trim() ?? '';
      const header = named === '' ? `Coluna ${String(column + 1)}` : named;
      if (boxes.has(column)) return boxValue(value) ? [`${header}: sim`] : [];
      return [`${header}: ${value}`];
    });
    const note = [cell(row, 'note'), ...extraLines].filter((text) => text !== '').join('\n');
    if (note.length > 5000) {
      problem('observação grande demais');
      return;
    }
    let kind = parseKind(kindPart.text);
    if (boxValue(cell(row, 'fullBox')) === true) kind = 'FULL';
    // Modo: a planilha manda; caixa de co-op, [co-op] ou companheiros com o modo vazio ou "solo" viram
    // sugestão de co-op online (o dono troca na prévia).
    const modeText = cell(row, 'mode');
    let mode = parseMode(modeText);
    let modeSuggested = false;
    const coopHint =
      boxValue(cell(row, 'coopBox')) === true ||
      kindPart.coop ||
      notePart.coop ||
      partners.length > 0;
    if (mode === 'SOLO' && coopHint && (modeText === '' || /solo/i.test(modeText))) {
      mode = 'COOP_ONLINE';
      modeSuggested = true;
    }
    const platformText = cell(row, 'platform');
    const known = knownPlatformSlug(platformText);
    const releaseYear = parseReleaseYear(cell(row, 'releaseYear'), today);
    rows.push({
      line,
      title,
      ...(rawTitle !== title ? { originalTitle: rawTitle } : {}),
      releaseYear,
      date: date.date,
      precision: date.precision,
      platform: platformText === '' ? null : (known ?? 'other'),
      ...(platformText !== '' && !known ? { platformName: cleanPlatformName(platformText) } : {}),
      mode,
      ...(modeSuggested ? { modeSuggested } : {}),
      rating,
      durationSeconds,
      kind,
      difficulty: difficulty === '' ? null : difficulty,
      partners,
      note: note === '' ? null : note,
      groupKey: `${titleKey(title)}|${releaseYear === null ? '' : String(releaseYear)}`,
    });
  });
  return { rows: groupReplays(rows), problems };
}

/**
 * Replays (14.3A): o mesmo jogo em várias linhas vira um jogo com várias conclusões. Numera as linhas de
 * cada jogo pela data e marca a repetida (mesmo jogo, data e precisão), que não é enviada.
 */
function groupReplays(rows: Omit<ZeradosRow, 'replayIndex' | 'replayCount'>[]): ZeradosRow[] {
  const groups = new Map<string, Omit<ZeradosRow, 'replayIndex' | 'replayCount'>[]>();
  for (const row of rows) {
    groups.set(row.groupKey, [...(groups.get(row.groupKey) ?? []), row]);
  }
  const info = new Map<number, Pick<ZeradosRow, 'replayIndex' | 'replayCount' | 'repeatOf'>>();
  for (const list of groups.values()) {
    const seen = new Map<string, number>();
    const unique: number[] = [];
    const repeated: [number, number][] = [];
    const ordered = [...list].sort(
      (a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.line - b.line,
    );
    for (const row of ordered) {
      const key = `${row.date ?? ''}|${row.precision}`;
      const first = seen.get(key);
      if (first === undefined) {
        seen.set(key, row.line);
        unique.push(row.line);
      } else {
        repeated.push([row.line, first]);
      }
    }
    unique.forEach((line, position) => {
      info.set(line, { replayIndex: position + 1, replayCount: unique.length });
    });
    for (const [line, first] of repeated) {
      info.set(line, { replayIndex: 0, replayCount: unique.length, repeatOf: first });
    }
  }
  return rows.map((row) => ({
    ...row,
    ...(info.get(row.line) ?? { replayIndex: 1, replayCount: 1 }),
  }));
}

/** CSV de exemplo para baixar, com todas as colunas que o importador entende. */
export const ZERADOS_TEMPLATE_CSV = [
  'Jogo;Data;Plataforma;Modo;Nota;Tempo para zerar;Tipo;Com quem;Observação;Lançamento;Dificuldade',
  'Farol de Vidro;15/03/2023;Steam;Solo;9;12h30;História;;Final bom;2021;Normal',
  'Vale das Lanternas;05/2022;PS5;Coop local;8,5;6:20;100%;Ana e Beto;Jogamos no sofá;2020;Difícil',
  'Rota Zero;2019;PC;Solo;7,5;30h;Extras;;;2018;',
  '',
].join('\r\n');

/** Situação de cada linha na prévia, para o resumo "280 prontas · 12 sugestões · 8 com problema" (14.3A). */
export type PreviewBucket = 'problem' | 'suggestion' | 'ready' | 'registered' | 'skipped';

export const PREVIEW_BUCKET_LABELS: Record<PreviewBucket, [string, string]> = {
  problem: ['com problema', 'com problema'],
  suggestion: ['sugestão para conferir', 'sugestões para conferir'],
  ready: ['pronta', 'prontas'],
  registered: ['já registrada', 'já registradas'],
  skipped: ['fica de fora', 'ficam de fora'],
};

/** "280 prontas · 12 sugestões para conferir · 8 com problema". */
export function previewSummary(counts: Partial<Record<PreviewBucket, number>>): string {
  const order: PreviewBucket[] = ['ready', 'suggestion', 'problem', 'registered', 'skipped'];
  return order
    .filter((bucket) => (counts[bucket] ?? 0) > 0)
    .map((bucket) => {
      const n = counts[bucket] ?? 0;
      const [singular, pluralLabel] = PREVIEW_BUCKET_LABELS[bucket];
      return `${String(n)} ${n === 1 ? singular : pluralLabel}`;
    })
    .join(' · ');
}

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
