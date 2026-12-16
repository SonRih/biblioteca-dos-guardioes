/**
 * Referências de lojas no IGDB (`external_games`): id da loja → id do jogo no IGDB.
 * Usado para ligar appids da Steam e ids do GOG ao catálogo por vínculo exato (ADR-064, ADR-065).
 */
import type { IgdbClient } from './client.ts';

/** `external_game_source` no IGDB. */
export const IGDB_STORE_SOURCE = { STEAM: 1, GOG: 5 } as const;
export type IgdbStore = keyof typeof IGDB_STORE_SOURCE;

const CHUNK = 500;
/** Só ids numéricos entram na consulta Apicalypse (nada de texto livre na query). */
const NUMERIC_ID = /^[0-9]{1,15}$/;

export async function igdbIdsForStore(
  client: IgdbClient,
  store: IgdbStore,
  refIds: string[],
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const ids = [...new Set(refIds.filter((id) => NUMERIC_ID.test(id)))];
  for (let start = 0; start < ids.length; start += CHUNK) {
    const list = ids
      .slice(start, start + CHUNK)
      .map((id) => `"${id}"`)
      .join(',');
    const rows = await client.query(
      'external_games',
      `fields uid,game; where external_game_source = ${String(IGDB_STORE_SOURCE[store])} & uid = (${list}); limit ${String(CHUNK)};`,
    );
    if (!Array.isArray(rows)) {
      continue;
    }
    for (const row of rows) {
      const item = row as { uid?: unknown; game?: unknown };
      if (typeof item.uid === 'string' && typeof item.game === 'number') {
        found.set(item.uid, String(item.game));
      }
    }
  }
  return found;
}
