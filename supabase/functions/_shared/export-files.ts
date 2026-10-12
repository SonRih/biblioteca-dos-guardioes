/**
 * Arquivos da exportação (ADR-019): `dados.json` com tudo e um CSV por tabela,
 * mais a conta e a lista de arquivos do Storage. Puro: o zip é feito por quem chama.
 */

export interface ExportDocument {
  format_version: number;
  generated_at: string;
  user_id: string;
  account: Record<string, unknown>;
  tables: Record<string, Record<string, unknown>[]>;
  storage_files: Record<string, unknown>[];
}

/** BOM: planilhas abrem os acentos corretamente. */
const BOM = String.fromCharCode(0xfeff);

// Células que começam assim viram fórmula em planilhas (CSV injection).
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  let text: string;
  if (typeof value === 'string') {
    text = value;
  } else if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    text = value.toString();
  } else {
    text = JSON.stringify(value);
  }
  if (FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV (RFC 4180, separador vírgula, CRLF) com as colunas na ordem de aparição. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const columns: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!columns.includes(key)) {
        columns.push(key);
      }
    }
  }
  const lines = [columns.map(cell).join(',')];
  for (const row of rows) {
    lines.push(columns.map((column) => cell(row[column])).join(','));
  }
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

const README = `Biblioteca dos Guardiões — exportação dos seus dados

- dados.json: tudo o que guardamos sobre você, num só arquivo.
- csv/*.csv: uma planilha por tipo de dado (mesmo conteúdo do JSON).
- csv/conta.csv: dados da sua conta.
- csv/arquivos_storage.csv: lista das imagens que você enviou (capturas e avatar).
  As imagens em si podem ser baixadas pelo aplicativo.

Datas em UTC (ISO 8601). Este link expira em poucos minutos; o arquivo é apagado em 24 horas.
`;

export function buildExportFiles(doc: ExportDocument): Record<string, Uint8Array> {
  const encoder = new TextEncoder();
  const files: Record<string, Uint8Array> = {
    'LEIA-ME.txt': encoder.encode(README),
    'dados.json': encoder.encode(JSON.stringify(doc, null, 2)),
    'csv/conta.csv': encoder.encode(toCsv([doc.account])),
    'csv/arquivos_storage.csv': encoder.encode(toCsv(doc.storage_files)),
  };
  for (const [table, rows] of Object.entries(doc.tables)) {
    files[`csv/${table}.csv`] = encoder.encode(toCsv(rows));
  }
  return files;
}
