/**
 * Caso de uso "importar jogo da fonte para o catálogo" (Edge Function
 * catalog-import, ADR-041, ADR-011 item 7): sob demanda, um jogo por vez,
 * idempotente pela referência externa. Nunca mexe em dados pessoais.
 */
import { z } from 'npm:zod@4.6.6';

import {
  CatalogRequestError,
  mapDimension,
  type CatalogDeps,
  type CatalogMatch,
} from './search.ts';
import { SourceUnavailable, type MetadataGame, type UnavailableReason } from './types.ts';

/** O que a importação grava no catálogo (já na taxonomia própria). */
export interface CatalogGameInput {
  source: 'IGDB';
  externalId: string;
  url: string | null;
  title: string;
  firstRelease: MetadataGame['firstRelease'];
  coverUrl: string | null;
  bannerUrl: string | null;
  trackingHint: MetadataGame['trackingHint'];
  /** O primeiro é o gênero principal. */
  genreIds: string[];
  platformIds: string[];
  relations: MetadataGame['relations'];
}

export interface ImportDeps extends Pick<
  CatalogDeps,
  'source' | 'allow' | 'dimensions' | 'recordHealth' | 'log'
> {
  /** Jogo do catálogo que já tem a referência (e se está na biblioteca de quem importa). */
  findByRef(userId: string, externalId: string): Promise<CatalogMatch | null>;
  /** Grava atomicamente; se a referência já existir, devolve o jogo existente. */
  save(game: CatalogGameInput): Promise<{ gameId: string; created: boolean }>;
}

export const importRequestSchema = z.object({
  source: z.literal('IGDB'),
  externalId: z.string().regex(/^[1-9]\d{0,11}$/),
});

export type ImportResponse =
  | { status: 'ok'; gameId: string; created: boolean; userGameId: string | null }
  | { status: 'unavailable'; source: 'IGDB'; reason: UnavailableReason };

export async function importCatalogGame(
  deps: ImportDeps,
  userId: string,
  body: unknown,
): Promise<ImportResponse> {
  const parsed = importRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new CatalogRequestError('invalid_request');
  }
  const { externalId } = parsed.data;
  if (!(await deps.allow(userId, 'import'))) {
    throw new CatalogRequestError('rate_limited');
  }

  // Já no catálogo: reaproveita, mesmo com a fonte fora do ar.
  const existing = await deps.findByRef(userId, externalId);
  if (existing) {
    return {
      status: 'ok',
      gameId: existing.gameId,
      created: false,
      userGameId: existing.userGameId,
    };
  }

  const source = deps.source;
  if (!source) {
    return { status: 'unavailable', source: 'IGDB', reason: 'unconfigured' };
  }
  let game: MetadataGame | null;
  try {
    game = await source.getGame(externalId);
    await deps.recordHealth(true, null).catch(() => undefined);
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
  if (!game) {
    throw new CatalogRequestError('not_found');
  }

  const dimensions = await deps.dimensions();
  // Gênero principal = o primeiro informado pela fonte que existe na taxonomia.
  const genreOrder = new Map(game.genreExternalIds.map((id, index) => [id, index]));
  const genres = [...dimensions.genres]
    .filter(([sourceId]) => genreOrder.has(sourceId))
    .sort(([a], [b]) => (genreOrder.get(a) ?? 0) - (genreOrder.get(b) ?? 0))
    .map(([, entry]) => entry.id);

  const saved = await deps.save({
    source: 'IGDB',
    externalId: game.externalId,
    url: game.url,
    title: game.title,
    firstRelease: game.firstRelease,
    coverUrl: game.coverUrl,
    bannerUrl: game.bannerUrl,
    trackingHint: game.trackingHint,
    genreIds: [...new Set(genres)],
    platformIds: mapDimension(game.platformExternalIds, dimensions.platforms).map((p) => p.id),
    relations: game.relations.slice(0, 50),
  });
  deps.log('catalog_game_imported', { created: saved.created });
  return { status: 'ok', gameId: saved.gameId, created: saved.created, userGameId: null };
}
