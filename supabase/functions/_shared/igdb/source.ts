/**
 * Adaptador IGDB da porta `GameMetadataSource` (ADR-026, ADR-041).
 */
import {
  SourceUnavailable,
  type GameMetadataSource,
  type MetadataCandidate,
  type MetadataGame,
} from '../catalog/types.ts';
import type { IgdbClient } from './client.ts';
import { EXCLUDED_GAME_TYPES, gameQuery, sanitizeTerm, searchQuery } from './fields.ts';
import { toCandidate, toGame } from './mapper.ts';
import { igdbGamesSchema, type IgdbGame } from './schemas.ts';

function parseGames(raw: unknown): IgdbGame[] {
  const parsed = igdbGamesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new SourceUnavailable('unstable', 'invalid_response');
  }
  return parsed.data;
}

function isAccepted(game: IgdbGame): boolean {
  return !(EXCLUDED_GAME_TYPES as readonly number[]).includes(game.game_type ?? 0);
}

export class IgdbMetadataSource implements GameMetadataSource {
  readonly source = 'IGDB' as const;

  private readonly client: IgdbClient;

  constructor(client: IgdbClient) {
    this.client = client;
  }

  async search(term: string): Promise<MetadataCandidate[]> {
    if (sanitizeTerm(term).length < 2) {
      return [];
    }
    const raw = await this.client.query('games', searchQuery(term));
    return parseGames(raw).filter(isAccepted).map(toCandidate);
  }

  async getGame(externalId: string): Promise<MetadataGame | null> {
    if (!/^[1-9]\d{0,11}$/.test(externalId)) {
      return null;
    }
    const raw = await this.client.query('games', gameQuery(externalId));
    const game = parseGames(raw).find((entry) => String(entry.id) === externalId);
    return game && isAccepted(game) ? toGame(game) : null;
  }
}
