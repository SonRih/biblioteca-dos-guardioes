/**
 * Franquias no IGDB (ADR-088 e ADR-109): a franquia ou série mais específica que aparece no título do jogo,
 * senão a principal, e os jogos lançados dela. Só leitura do IGDB; quem grava é o servidor
 * (franchises_apply).
 */
import type { IgdbClient } from '../igdb/client.ts';
import { igdbImageUrl } from '../igdb/mapper.ts';
import { cleanText } from './text.ts';

const NUMERIC_ID = /^[0-9]{1,15}$/;
/** Jogo principal, remake e remaster (IGDB `game_type`/`category`); edições e DLCs ficam de fora. */
const MAIN_TYPES = new Set([0, 8, 9]);
/** Edição ampliada e versão portada também são o jogo original; DLC e pacote, não. */
const SAME_GAME_TYPES = new Set([8, 9, 10, 11]);
/** Listas de jogos por chamada: cada uma custa uma consulta ao IGDB. O que não couber fica para a próxima. */
const MAX_LISTS = 16;
/** Série menor que isto não vale uma franquia só dela: fica a mais ampla. */
const MIN_SERIES = 3;
const MAX_MEMBERS = 150;
const GROUP_FIELDS = (prefix = '') =>
  ['franchise', 'franchises', 'collections']
    .flatMap((field) => [`${prefix}${field}.name`, `${prefix}${field}.slug`])
    .join(',');

const MEMBER_FIELDS = [
  'name,first_release_date,cover.image_id,game_type,category,summary,genres,platforms.name',
  'artworks.image_id,screenshots.image_id',
  'involved_companies.developer,involved_companies.publisher,involved_companies.company.name',
  GROUP_FIELDS(),
].join(',');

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
  /** Para a janela da franquia (ADR-110): o jogo como se fosse da biblioteca. */
  released_on?: string | null;
  banner_url?: string | null;
  genre_ids?: number[];
  platforms?: string[];
  developers?: string[];
  publishers?: string[];
  summary?: string | null;
}

export interface FranchiseData {
  igdb_id: number;
  kind: 'FRANCHISE' | 'COLLECTION';
  name: string;
  slug: string | null;
  members?: FranchiseMember[];
  /** Jogo da lista que este representa, quando a biblioteca tem uma edição dele (GOTY, Deluxe…). */
  base_igdb_id?: number | null;
}

/** Jogo do IGDB com as franquias e séries de que ele, ou o original da edição, faz parte. */
interface GameGroups {
  id: number;
  name: string;
  /** Da mais ampla para a mais específica: franquia principal, outras franquias, séries. */
  groups: FranchiseRef[];
  /** O jogo original, quando este é uma edição. */
  parents: number[];
}

interface ListedMember {
  member: FranchiseMember;
  groups: FranchiseRef[];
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

const keyOf = (ref: FranchiseRef) => `${ref.kind}:${String(ref.igdbId)}`;

function groupsOf(row: Record<string, unknown>): FranchiseRef[] {
  const list = (key: string) => (Array.isArray(row[key]) ? (row[key] as unknown[]) : []);
  const refs = [
    refOf(row.franchise, 'FRANCHISE'),
    ...list('franchises').map((item) => refOf(item, 'FRANCHISE')),
    ...list('collections').map((item) => refOf(item, 'COLLECTION')),
  ].filter((ref): ref is FranchiseRef => ref !== null);
  return [...new Map(refs.map((ref) => [keyOf(ref), ref])).values()];
}

export function parseGameGroups(rows: unknown): Map<string, GameGroups> {
  const result = new Map<string, GameGroups>();
  if (!Array.isArray(rows)) return result;
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== 'number') continue;
    const type = typeof row.game_type === 'number' ? row.game_type : row.category;
    const parents = [
      row.version_parent,
      typeof type === 'number' && SAME_GAME_TYPES.has(type) ? row.parent_game : null,
    ].filter(isRecord);
    const groups = [row, ...parents].flatMap(groupsOf);
    result.set(String(row.id), {
      id: row.id,
      name: typeof row.name === 'string' ? row.name : '',
      groups: [
        ...groups.filter((ref) => ref.kind === 'FRANCHISE'),
        ...groups.filter((ref) => ref.kind === 'COLLECTION'),
      ],
      parents: parents.flatMap((parent) => (typeof parent.id === 'number' ? [parent.id] : [])),
    });
  }
  return result;
}

/** "Batman™: Arkham City" → batman, arkham, city. */
const wordsOf = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’™®©]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const EDITION =
  / (?:game of the year|goty|deluxe|definitive|complete|ultimate|gold|special|collectors|enhanced|premium|standard|legendary|digital|directors cut|edition)$/;

/** O título sem o nome da edição, para achar o jogo original quando o IGDB não liga os dois. */
export function plainTitle(title: string): string {
  let text = wordsOf(title).join(' ');
  while (EDITION.test(text)) text = text.replace(EDITION, '');
  return text;
}

/**
 * A série do jogo, entre as que aparecem no título: um nível abaixo da franquia. "Batman: Arkham Origins" é de
 * "Batman: Arkham": nem de "Batman", ampla demais, nem da subsérie "Batman: Arkham Origins", dentro dela. Sem
 * série, a franquia citada no título. Nulo quando nenhuma aparece.
 */
export function groupInTitle(title: string, groups: FranchiseRef[]): FranchiseRef | null {
  const text = ` ${wordsOf(title).join(' ')} `;
  const cited = groups
    .map((ref) => ({ ref, words: wordsOf(ref.name) }))
    .filter(({ words }) => words.length > 0 && text.includes(` ${words.join(' ')} `));
  const franchise = cited
    .filter(({ ref }) => ref.kind === 'FRANCHISE')
    .reduce<(typeof cited)[number] | null>(
      (best, item) => (item.words.length > (best?.words.length ?? 0) ? item : best),
      null,
    );
  const series = cited
    .filter(
      ({ ref, words }) =>
        ref.kind === 'COLLECTION' && words.length > (franchise?.words.length ?? 0),
    )
    .reduce<(typeof cited)[number] | null>(
      (best, item) => (!best || item.words.length < best.words.length ? item : best),
      null,
    );
  return series?.ref ?? franchise?.ref ?? null;
}

const namesOf = (value: unknown, limit: number): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .filter(isRecord)
            .map((item) => (typeof item.name === 'string' ? cleanText(item.name, 100) : ''))
            .filter(Boolean),
        ),
      ].slice(0, limit)
    : [];

function detailsOf(row: Record<string, unknown>, year: number) {
  const images = [row.artworks, row.screenshots].flatMap((list) =>
    Array.isArray(list) ? list.filter(isRecord) : [],
  );
  const banner = images.find(
    ({ image_id }) => typeof image_id === 'string' && /^[A-Za-z0-9_]+$/.test(image_id),
  );
  const companies = Array.isArray(row.involved_companies)
    ? row.involved_companies.filter(isRecord)
    : [];
  const companiesAs = (role: 'developer' | 'publisher') =>
    namesOf(
      companies.filter((item) => item[role] === true).map((item) => item.company),
      5,
    );
  const day = row.first_release_date as number;
  const summary = typeof row.summary === 'string' ? cleanText(row.summary, 1200) : '';
  return {
    released_on:
      year >= 1950 && year <= 2100 ? new Date(day * 1000).toISOString().slice(0, 10) : null,
    banner_url: banner ? igdbImageUrl(banner.image_id as string, '1080p') : null,
    genre_ids: Array.isArray(row.genres)
      ? row.genres.filter((id): id is number => typeof id === 'number').slice(0, 10)
      : [],
    platforms: namesOf(row.platforms, 20).map((name) =>
      name === 'PC (Microsoft Windows)' ? 'PC' : name,
    ),
    developers: companiesAs('developer'),
    publishers: companiesAs('publisher'),
    summary: summary || null,
  };
}

/** Os jogos lançados de uma franquia: sem DLC, edição, cancelado ou que ainda vai sair. */
export function parseMembers(rows: unknown, now: number): ListedMember[] {
  if (!Array.isArray(rows)) return [];
  const members: ListedMember[] = [];
  for (const row of rows) {
    if (!isRecord(row) || typeof row.id !== 'number' || typeof row.name !== 'string') continue;
    const type = typeof row.game_type === 'number' ? row.game_type : row.category;
    if (typeof type === 'number' && !MAIN_TYPES.has(type)) continue;
    const title = cleanText(row.name, 300);
    if (!title) continue;
    if (typeof row.first_release_date !== 'number' || row.first_release_date * 1000 > now) continue;
    const year = new Date(row.first_release_date * 1000).getUTCFullYear();
    const imageId =
      isRecord(row.cover) &&
      typeof row.cover.image_id === 'string' &&
      /^[A-Za-z0-9_]+$/.test(row.cover.image_id)
        ? row.cover.image_id
        : null;
    members.push({
      member: {
        igdb_game_id: row.id,
        title,
        release_year: year >= 1950 && year <= 2100 ? year : null,
        cover_url: imageId ? igdbImageUrl(imageId, 'cover_big_2x') : null,
        ...detailsOf(row, year),
      },
      groups: groupsOf(row),
    });
    if (members.length >= MAX_MEMBERS) break;
  }
  return members;
}

/** O jogo da lista que a biblioteca tem: ele mesmo, o original da edição ou o de mesmo título. */
function baseIn(game: GameGroups, members: ListedMember[]): ListedMember | null {
  for (const id of [game.id, ...game.parents]) {
    const found = members.find(({ member }) => member.igdb_game_id === id);
    if (found) return found;
  }
  const title = plainTitle(game.name);
  return members.find(({ member }) => wordsOf(member.title).join(' ') === title) ?? null;
}

/**
 * Franquia de cada jogo (por id do IGDB), com a lista de jogos lançados dela. Uma consulta para os jogos e
 * uma por lista, no máximo 16 por chamada: jogo que ficou de fora não vem no resultado e continua na fila.
 */
export async function franchisesForIgdbIds(
  client: Pick<IgdbClient, 'query'>,
  igdbIds: string[],
  now = Date.now(),
): Promise<Map<string, FranchiseData | null>> {
  const ids = [...new Set(igdbIds.filter((id) => NUMERIC_ID.test(id)))].slice(0, 100);
  const result = new Map<string, FranchiseData | null>();
  if (ids.length === 0) return result;
  const games = parseGameGroups(
    await client.query(
      'games',
      `fields name,game_type,category,${GROUP_FIELDS()},version_parent.id,${GROUP_FIELDS('version_parent.')},parent_game.id,${GROUP_FIELDS('parent_game.')}; where id = (${ids.join(',')}); limit ${String(ids.length)};`,
    ),
  );

  const lists = new Map<string, ListedMember[]>();
  let stopped = false;
  /** A lista da franquia; nula quando a chamada já fez todas as consultas que podia ou o IGDB falhou no meio. */
  const listOf = async (ref: FranchiseRef): Promise<ListedMember[] | null> => {
    const key = keyOf(ref);
    const known = lists.get(key);
    if (known) return known;
    if (stopped || lists.size >= MAX_LISTS) return null;
    const field = ref.kind === 'FRANCHISE' ? 'franchises' : 'collections';
    let rows: unknown;
    try {
      rows = await client.query(
        'games',
        `fields ${MEMBER_FIELDS}; where ${field} = (${String(ref.igdbId)}) & version_parent = null & first_release_date != null & game_type = (${[...MAIN_TYPES].join(',')}); sort first_release_date asc; limit ${String(MAX_MEMBERS + 50)};`,
      );
    } catch (error) {
      // O que já foi lido vale; o resto fica para a próxima chamada.
      if (lists.size === 0) throw error;
      stopped = true;
      return null;
    }
    const members = parseMembers(rows, now);
    lists.set(key, members);
    return members;
  };

  for (const id of ids) {
    const game = games.get(id);
    const broad = game?.groups[0];
    if (!game || !broad) {
      result.set(id, null); // sem franquia, ou o IGDB não conhece mais o jogo
      continue;
    }
    let ref = groupInTitle(game.name, game.groups) ?? broad;
    let members = await listOf(ref);
    if (!members) continue;
    // A edição costuma vir só com a franquia ampla; o jogo original, dentro da lista, diz a série.
    const original = baseIn(game, members);
    const better = groupInTitle(game.name, [...game.groups, ...(original?.groups ?? [])]) ?? ref;
    if (keyOf(better) !== keyOf(ref)) {
      const list = await listOf(better);
      if (!list) continue;
      if (list.length >= MIN_SERIES) [ref, members] = [better, list];
    } else if (members.length < MIN_SERIES && keyOf(ref) !== keyOf(broad)) {
      const list = await listOf(broad);
      if (!list) continue;
      if (list.length > members.length) [ref, members] = [broad, list];
    }
    const base = baseIn(game, members)?.member.igdb_game_id ?? null;
    result.set(id, {
      igdb_id: ref.igdbId,
      kind: ref.kind,
      name: ref.name,
      slug: ref.slug,
      members: members.map(({ member }) => member),
      base_igdb_id: base === game.id ? null : base,
    });
  }
  return result;
}
