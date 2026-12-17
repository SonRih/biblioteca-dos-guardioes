import type { Visibility } from '../account/types';
import type { LibraryItem } from '../library/library';
import type {
  AddToLibraryInput,
  GameSearchResult,
  Genre,
  ManualGameInput,
  HoldReason,
  PartialDate,
  Platform,
  UserGameStatus,
} from '../library/types';

/**
 * Biblioteca (ADR-026). Escritas com chave de idempotência gerada no cliente
 * (UUID v7, ADR-020); a regra vive nas RPCs. Falhas são `LibraryFailure`.
 */
export interface LibraryPort {
  searchGames(query: string): Promise<GameSearchResult[]>;
  /** Catálogo (famílias e consoles/lojas) e as plataformas do próprio usuário (Fase 13B). */
  listPlatforms(): Promise<Platform[]>;
  /**
   * Cria (idempotente) a plataforma personalizada do usuário e devolve o id: nome igual ao de
   * uma plataforma do catálogo ou do próprio usuário devolve a existente (ADR-067). Só online.
   */
  createCustomPlatform(id: string, name: string): Promise<string>;
  renameCustomPlatform(id: string, name: string): Promise<void>;
  listGenres(): Promise<Genre[]>;
  createManualGame(gameId: string, input: ManualGameInput): Promise<void>;
  /** Devolve o id do user_game. */
  addToLibrary(
    userGameId: string,
    completionId: string | null,
    input: AddToLibraryInput,
  ): Promise<string>;
  listMyLibrary(): Promise<LibraryItem[]>;
  /**
   * Muda o status declarado (RPC set_status; `eventId` = idempotência).
   * `when` é a data do fato com precisão; omitida, vale hoje no fuso do usuário.
   */
  setStatus(
    userGameId: string,
    eventId: string,
    status: UserGameStatus,
    holdReason: HoldReason | null,
    when?: PartialDate,
  ): Promise<void>;
  /** Registra uma conclusão e marca COMPLETED (RPC complete_game). */
  completeGame(userGameId: string, completionId: string, completedOn: PartialDate): Promise<void>;
  setFavorite(userGameId: string, favorite: boolean): Promise<void>;
  /**
   * Muda a visibilidade de vários jogos de uma vez (RPC; só os do próprio dono; até 500 por chamada,
   * o adaptador divide). A leitura continua pela cadeia mais restritiva. Devolve quantos mudaram.
   */
  setGamesVisibility(userGameIds: string[], visibility: Visibility): Promise<number>;
  /** `slot` 1 = jogo principal; 2–4 = secundários; nulo remove. */
  setFeatured(userGameId: string, slot: number | null): Promise<void>;
  /** Move para a lixeira (30 dias) e devolve o lote para desfazer. */
  trash(userGameId: string): Promise<string>;
}
