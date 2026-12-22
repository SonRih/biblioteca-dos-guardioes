/**
 * Caso de uso "buscar na fonte externa" (Edge Function catalog-search,
 * ADR-041). Sem I/O próprio: fonte, cache, limite por usuário, consultas ao
 * banco e saúde da conexão chegam injetados, o que permite testar sem rede.
 */
import { z } from 'npm:zod@4.6.6';

import {
  groupUnderParents,
  linkSuggestions,
  titleVariants,
  TYPO_MIN_SIMILARITY,
  typoSearchTerms,
  typoSimilarity,
  mergeHomonyms,
  normalizeTitle,
  preferRecognizable,
  rankCandidates,
} from './matching.ts';
import {
  GAME_KINDS,
  SourceUnavailable,
  type GameKind,
  type GameMetadataSource,
  type MetadataCandidate,
  type UnavailableReason,
} from './types.ts';

export type CatalogAction = 'search' | 'import';

/** Jogo do catálogo que já tem a referência externa, e se ele já está na biblioteca de quem busca. */
export interface CatalogMatch {
  gameId: string;
  userGameId: string | null;
}

export interface DimensionEntry {
  /** id na taxonomia própria. */
  id: string;
  name: string;
}

/**
 * id da dimensão na fonte → entrada na taxonomia própria. Mapas na ordem de
 * exibição da taxonomia (a ordem da fonte é ignorada).
 */
export interface Dimensions {
  platforms: Map<number, DimensionEntry>;
  genres: Map<number, DimensionEntry>;
}

export interface CatalogDeps {
  /** `null`: credenciais ausentes neste ambiente. */
  source: GameMetadataSource | null;
  cache: {
    get(key: string): Promise<unknown>;
    put(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  };
  /** Limite por usuário; `false` = excedeu. */
  allow(userId: string, action: CatalogAction): Promise<boolean>;
  lookup(userId: string, externalIds: string[]): Promise<Map<string, CatalogMatch>>;
  dimensions(): Promise<Dimensions>;
  /** Saúde da conexão (sem detalhes do provedor). */
  recordHealth(ok: boolean, code: string | null): Promise<void>;
  log(event: string, fields: Record<string, string | number | boolean>): void;
}

/** Candidato como a API devolve ao app. */
export interface SearchCandidate {
  source: 'IGDB';
  externalId: string;
  title: string;
  firstRelease: MetadataCandidate['firstRelease'];
  coverUrl: string | null;
  kind: GameKind;
  editionTitle: string | null;
  parent: MetadataCandidate['parent'];
  platforms: string[];
  genres: string[];
  trackingHint: MetadataCandidate['trackingHint'];
  catalogGameId: string | null;
  userGameId: string | null;
}

export type SearchResult = SearchCandidate & { children: SearchCandidate[] };

export type SearchResponse =
  | { status: 'ok'; source: 'IGDB'; results: SearchResult[] }
  | { status: 'unavailable'; source: 'IGDB'; reason: UnavailableReason };

export type CatalogRequestErrorCode = 'invalid_request' | 'rate_limited' | 'not_found';

export class CatalogRequestError extends Error {
  readonly code: CatalogRequestErrorCode;

  constructor(code: CatalogRequestErrorCode) {
    super(code);
    this.code = code;
    this.name = 'CatalogRequestError';
  }
}

export const searchRequestSchema = z.object({
  query: z.string().trim().min(2).max(100),
  /** Ano conhecido (desempate e sugestão de vínculo). */
  year: z.number().int().min(1950).max(2100).optional(),
  /** Sugestões de vínculo para um jogo manual em vez da lista de busca. */
  link: z.boolean().optional(),
});

export type SearchRequest = z.infer<typeof searchRequestSchema>;

/** Respostas da fonte ficam pouco tempo em cache: o catálogo externo muda devagar. */
export const SEARCH_CACHE_TTL_SECONDS = 10 * 60;
const MAX_RESULTS = 20;

const cachedCandidatesSchema = z.array(
  z.object({
    externalId: z.string().min(1),
    title: z.string().min(1),
    firstRelease: z.object({
      date: z.string().nullable(),
      precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
    }),
    coverUrl: z.string().nullable(),
    kind: z.enum(GAME_KINDS),
    editionTitle: z.string().nullable(),
    parent: z.object({ externalId: z.string(), title: z.string() }).nullable(),
    platformExternalIds: z.array(z.number()),
    genreExternalIds: z.array(z.number()),
    trackingHint: z.enum(['STORY', 'OPEN_ENDED']).nullable(),
  }),
);

export function searchCacheKey(source: string, query: string): string {
  return `${source.toLowerCase()}:search:v1:${normalizeTitle(query)}`;
}

async function sourceCandidates(
  deps: CatalogDeps,
  source: GameMetadataSource,
  query: string,
): Promise<MetadataCandidate[]> {
  const key = searchCacheKey(source.source, query);
  const cached = cachedCandidatesSchema.safeParse(await deps.cache.get(key).catch(() => null));
  if (cached.success) {
    return cached.data;
  }
  const candidates = await source.search(query);
  await deps.recordHealth(true, null).catch(() => undefined);
  await deps.cache.put(key, candidates, SEARCH_CACHE_TTL_SECONDS).catch(() => undefined);
  return candidates;
}

/** Entradas da taxonomia própria para os ids da fonte, na ordem da taxonomia, sem repetir. */
export function mapDimension(ids: number[], map: Map<number, DimensionEntry>): DimensionEntry[] {
  const wanted = new Set(ids);
  const seen = new Set<string>();
  return [...map]
    .filter(
      ([sourceId, entry]) => wanted.has(sourceId) && !seen.has(entry.id) && seen.add(entry.id),
    )
    .map(([, entry]) => entry);
}

function names(ids: number[], map: Map<number, DimensionEntry>): string[] {
  return mapDimension(ids, map).map((entry) => entry.name);
}

export async function searchCatalog(
  deps: CatalogDeps,
  userId: string,
  body: unknown,
): Promise<SearchResponse> {
  const parsed = searchRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new CatalogRequestError('invalid_request');
  }
  const request = parsed.data;
  if (!(await deps.allow(userId, 'search'))) {
    throw new CatalogRequestError('rate_limited');
  }
  const source = deps.source;
  if (!source) {
    return { status: 'unavailable', source: 'IGDB', reason: 'unconfigured' };
  }

  let candidates: MetadataCandidate[];
  try {
    candidates = await sourceCandidates(deps, source, request.query);
  } catch (error) {
    if (error instanceof SourceUnavailable) {
      deps.log('catalog_source_unavailable', { reason: error.reason, code: error.code });
      if (error.reason === 'unstable') {
        await deps.recordHealth(false, error.code).catch(() => undefined);
      }
      return { status: 'unavailable', source: 'IGDB', reason: error.reason };
    }
    throw error;
  }

  let linked = request.link ? linkSuggestions(request.query, candidates, request.year) : [];
  if (request.link && linked.length === 0) {
    // Sem par com o título inteiro: tenta as variações (sem edição, sem selo da editora, número
    // trocado), uma busca por vez, e para na primeira que sugerir (Fase 14.5, ADR-082).
    try {
      for (const variant of titleVariants(request.query)) {
        linked = linkSuggestions(
          variant,
          await sourceCandidates(deps, source, variant),
          request.year,
        );
        if (linked.length > 0) break;
      }
    } catch (error) {
      if (!(error instanceof SourceUnavailable)) throw error;
    }
  }

  if (!request.link && candidates.length === 0) {
    // Nada com o termo exato: talvez erro de digitação ("Hollow knigth"). Busca pelas palavras mais
    // longas, uma por vez, e mostra só o que se parece com o termo inteiro (Fase 14.6E).
    try {
      for (const word of typoSearchTerms(request.query)) {
        const close = (await sourceCandidates(deps, source, word))
          .map((candidate) => ({
            candidate,
            score: typoSimilarity(request.query, candidate.title),
          }))
          .filter((item) => item.score >= TYPO_MIN_SIMILARITY)
          .sort((a, b) => b.score - a.score);
        if (close.length > 0) {
          candidates = close.map((item) => item.candidate);
          break;
        }
      }
    } catch (error) {
      if (!(error instanceof SourceUnavailable)) throw error;
    }
  }

  const selected = request.link
    ? preferRecognizable(linked).slice(0, 3)
    : rankCandidates(request.query, candidates, request.year)
        .slice(0, MAX_RESULTS)
        .map((ranked) => ranked.item);

  const [matches, dimensions] = await Promise.all([
    deps.lookup(
      userId,
      selected.map((candidate) => candidate.externalId),
    ),
    deps.dimensions(),
  ]);

  const toResult = (candidate: MetadataCandidate): SearchCandidate => {
    const match = matches.get(candidate.externalId);
    return {
      source: 'IGDB',
      externalId: candidate.externalId,
      title: candidate.title,
      firstRelease: candidate.firstRelease,
      coverUrl: candidate.coverUrl,
      kind: candidate.kind,
      editionTitle: candidate.editionTitle,
      parent: candidate.parent,
      platforms: names(candidate.platformExternalIds, dimensions.platforms),
      genres: names(candidate.genreExternalIds, dimensions.genres),
      trackingHint: candidate.trackingHint,
      catalogGameId: match?.gameId ?? null,
      userGameId: match?.userGameId ?? null,
    };
  };

  const results = request.link
    ? selected.map((candidate) => ({ ...toResult(candidate), children: [] }))
    : mergeHomonyms(groupUnderParents(selected)).map((group) => ({
        ...toResult(group),
        children: group.children.map(toResult),
      }));
  return { status: 'ok', source: 'IGDB', results };
}
