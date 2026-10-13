import type {
  AddToLibraryInput,
  GameSearchResult,
  Genre,
  ManualGameInput,
  Platform,
} from '../library/types';

/**
 * Biblioteca (ADR-026). Escritas com chave de idempotência gerada no cliente
 * (UUID v7, ADR-020); a regra vive nas RPCs. Falhas são `LibraryFailure`.
 */
export interface LibraryPort {
  searchGames(query: string): Promise<GameSearchResult[]>;
  listPlatforms(): Promise<Platform[]>;
  listGenres(): Promise<Genre[]>;
  createManualGame(gameId: string, input: ManualGameInput): Promise<void>;
  /** Devolve o id do user_game. */
  addToLibrary(
    userGameId: string,
    completionId: string | null,
    input: AddToLibraryInput,
  ): Promise<string>;
}
