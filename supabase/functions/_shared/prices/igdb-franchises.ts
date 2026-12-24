/**
 * Franquias no IGDB (ADR-088): a franquia principal de cada jogo (`franchise`, senão a primeira de
 * `franchises`, senão a série em `collections`) e os jogos lançados dela. Só leitura do IGDB; quem
 * grava é o servidor (franchises_apply).
 */
import type { IgdbClient } from '../igdb/client.ts';
import { igdbImageUrl } from '../igdb/mapper.ts';
import { cleanText } from './text.ts';

const NUMERIC_ID = /^[0-9]{1,15}$/;
/** Jogo principal, remake e remaster (IGDB `game_type`/`category`); edições e DLCs ficam de fora. */
const MAIN_TYPES = new Set([0, 8, 9]);
/** Franquias por chamada: cada uma custa uma consulta ao IGDB. */
const MAX_FRANCHISES = 8;
const MAX_MEMBERS = 150;

export interface FranchiseRef {
  igdbId: number;
  kind: 'FRANCHISE' | 'COLLECTION';
  name: string;
  slug: string | null;
}

export interface FranchiseMember {
  igdb_game_id: number;
  title: string;
  release_year: number | null;
  cover_url: string | null;
}

export interface FranchiseData {
  igdb_id: number;
  kind: 'FRANCHISE' | 'COLLECTION';
  name: string;
  slug: string | null;
  members?: FranchiseMember[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function refOf(value: unknown, kind: FranchiseRef['kind']): FranchiseRef | null {
  if (!isRecord(value) || typeof value.id !== 'number' || typeof value.name !== 'string') {
    return null;
  }
  const name = cleanText(value.name, 200);
  if (!name) return null;
  const slug = typeof value.slug === 'string' ? cleanText(value.slug, 200) : null;
  return { igdbId: value.id, kind, name, slug: slug === '' ? null : slug };
}

/** id do jogo no IGDB → franquia principal (ou null: consultado, sem franquia). */
export function parseGameFranchises(rows: unknown): Map<string, FranchiseRef | null> {
  const result = new Map<string, FranchiseRef | null>();
  if (!Array.isArray(rows)) return result;
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== 'number') continue;
    const list = (key: string) => (Array.isArray(row[key]) ? (row[key] as unknown[]) : []);
    const ref =
      refOf(row.franchise, 'FRANCHISE') ??
      list('franchises')
        .map((item) => refOf(item, 'FRANCHISE'))
        .find(Boolean) ??
      list('collections')
        .map((item) => refOf(item, 'COLLECTION'))
        .find(Boolean) ??
      null;
    result.set(String(row.id), ref);
  }
  return result;
}

export function parseMembers(rows: unknown): FranchiseMember[] {
  if (!Array.isArray(rows)) return [];
  const members: FranchiseMember[] = [];
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== 'number' || typeof row.name !== 'string') continue;
    const type = typeof row.game_type === 'number' ? row.game_type : row.category;
    if (typeof type === 'number' && !MAIN_TYPES.has(type)) continue;
    const title = cleanText(row.name, 300);
    if (!title) continue;
    const year =
      typeof row.first_release_date === 'number'
        ? new Date(row.first_release_date * 1000).getUTCFullYear()
        : null;
    const imageId =
      isRecord(row.cover) &&
      typeof row.cover.image_id === 'string' &&
      /^[A-Za-z0-9_]+$/.test(row.cover.image_id)
        ? row.cover.image_id
        : null;
    members.push({
      igdb_game_id: row.id,
      title,
      release_year: year !== null && year >= 1950 && year <= 2100 ? year : null,
      cover_url: imageId ? igdbImageUrl(imageId, 'cover_big_2x') : null,
    });
    if (members.length >= MAX_MEMBERS) break;
  }
  return members;
}

/**
 * Franquia de cada jogo (por id do IGDB) e, para as franquias encontradas, a lista de jogos
 * lançados. Uma consulta para os jogos e uma por franquia (no máximo 8 por chamada).
 */
export async function franchisesForIgdbIds(
  client: IgdbClient,
  igdbIds: string[],
): Promise<Map<string, FranchiseData | null>> {
  const ids = [...new Set(igdbIds.filter((id) => NUMERIC_ID.test(id)))].slice(0, 100);
  const result = new Map<string, FranchiseData | null>();
  if (ids.length === 0) return result;
  const rows = await client.query(
    'games',
    `fields franchise.name,franchise.slug,franchises.name,franchises.slug,collections.name,collections.slug; where id = (${ids.join(',')}); limit ${String(ids.length)};`,
  );
  const refs = parseGameFranchises(rows);
  const members = new Map<string, FranchiseMember[]>();
  const unique = [
    ...new Map(
      [...refs.values()]
        .filter((ref): ref is FranchiseRef => ref !== null)
        .map((ref) => [`${ref.kind}:${String(ref.igdbId)}`, ref]),
    ).values(),
  ].slice(0, MAX_FRANCHISES);
  for (const ref of unique) {
    const field = ref.kind === 'FRANCHISE' ? 'franchises' : 'collections';
    const list = await client.query(
      'games',
      `fields name,first_release_date,cover.image_id,game_type,category; where ${field} = (${String(ref.igdbId)}) & version_parent = null; sort first_release_date asc; limit ${String(MAX_MEMBERS)};`,
    );
    members.set(`${ref.kind}:${String(ref.igdbId)}`, parseMembers(list));
  }
  for (const id of ids) {
    const ref = refs.get(id);
    if (ref === undefined) continue; // o IGDB não devolveu o jogo: tenta de novo outro dia
    if (ref === null) {
      result.set(id, null);
      continue;
    }
    const key = `${ref.kind}:${String(ref.igdbId)}`;
    result.set(id, {
      igdb_id: ref.igdbId,
      kind: ref.kind,
      name: ref.name,
      slug: ref.slug,
      ...(members.has(key) ? { members: members.get(key) } : {}),
    });
  }
  return result;
}
