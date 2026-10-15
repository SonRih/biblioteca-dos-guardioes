/**
 * Campos e filtros das consultas ao IGDB (ADR-041). Sem dependências: o
 * gravador de fixtures (`scripts/record-igdb-fixtures.mjs`) usa as mesmas listas.
 */

/** Campos pedidos na busca: o mínimo para mostrar e agrupar. */
export const SEARCH_FIELDS = [
  'name',
  'first_release_date',
  'game_type',
  'version_title',
  'version_parent.name',
  'parent_game.name',
  'cover.image_id',
  'platforms',
  'genres',
  'game_modes',
  'release_dates.date',
  'release_dates.date_format',
].join(',');

/** Na importação, também banner, link e remakes/remasters (relações). */
export const GAME_FIELDS = [
  SEARCH_FIELDS,
  'artworks.image_id',
  'screenshots.image_id',
  'remakes',
  'remasters',
  'url',
].join(',');

/** `game_type` fora da busca: mod, fork, pacote (skins) e atualização. */
export const EXCLUDED_GAME_TYPES = [5, 12, 13, 14] as const;

export const SEARCH_LIMIT = 25;

/**
 * O termo vai entre aspas na consulta Apicalypse: sem aspas, barra invertida,
 * ponto e vírgula nem caracteres de controle, para não virar outra instrução.
 */
export function sanitizeTerm(term: string): string {
  return term
    .replace(/[\p{Cc}\p{Cf}"\\;]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export function searchQuery(term: string): string {
  return `search "${sanitizeTerm(term)}"; fields ${SEARCH_FIELDS}; where game_type != (${EXCLUDED_GAME_TYPES.join(',')}); limit ${String(SEARCH_LIMIT)};`;
}

export function gameQuery(externalId: string): string {
  return `fields ${GAME_FIELDS}; where id = ${externalId}; limit 1;`;
}
