/** Desenvolvedora e publicadora no IGDB (`involved_companies`): complemento quando a Steam não tem o jogo. */
import type { IgdbClient } from '../igdb/client.ts';
import { cleanText } from './text.ts';

const NUMERIC_ID = /^[0-9]{1,15}$/;

export interface Companies {
  developers: string[];
  publishers: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseCompanies(rows: unknown): Map<string, Companies> {
  const result = new Map<string, Companies>();
  if (!Array.isArray(rows)) {
    return result;
  }
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== 'number' || !Array.isArray(row.involved_companies)) {
      continue;
    }
    const developers: string[] = [];
    const publishers: string[] = [];
    for (const link of row.involved_companies) {
      if (!isRecord(link) || !isRecord(link.company) || typeof link.company.name !== 'string') {
        continue;
      }
      const name = cleanText(link.company.name, 120);
      if (!name) {
        continue;
      }
      if (link.developer === true && !developers.includes(name) && developers.length < 10) {
        developers.push(name);
      }
      if (link.publisher === true && !publishers.includes(name) && publishers.length < 10) {
        publishers.push(name);
      }
    }
    result.set(String(row.id), { developers, publishers });
  }
  return result;
}

export async function companiesForIgdbIds(
  client: IgdbClient,
  igdbIds: string[],
): Promise<Map<string, Companies>> {
  const ids = [...new Set(igdbIds.filter((id) => NUMERIC_ID.test(id)))].slice(0, 100);
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await client.query(
    'games',
    `fields involved_companies.company.name,involved_companies.developer,involved_companies.publisher; where id = (${ids.join(',')}); limit ${String(ids.length)};`,
  );
  return parseCompanies(rows);
}
