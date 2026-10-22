import type { Collection, CollectionInput } from '../collections/collections';
import type { Visibility } from '../account/types';

/**
 * Listas pessoais (ADR-047). Ids de criação são UUID v7 do cliente (ADR-020).
 * Falhas são `LibraryFailure`. Remoções vão para a lixeira e devolvem o lote
 * para desfazer (`DataPort.restoreBatch`).
 */
export interface CollectionsPort {
  /** Listas ativas do próprio usuário, com os jogos na ordem manual. */
  listMine(): Promise<Collection[]>;
  create(collectionId: string, input: CollectionInput, sortOrder: number): Promise<void>;
  update(
    collectionId: string,
    changes: Partial<CollectionInput> & {
      visibility?: Visibility;
      coverUserGameId?: string | null;
    },
  ): Promise<void>;
  trash(collectionId: string): Promise<string>;
  /** Idempotente: já presente, nada muda. */
  addGame(collectionId: string, userGameId: string, entryId: string): Promise<void>;
  /** Devolve o lote (desfazer) ou `null` se o jogo não estava na lista. */
  removeGame(collectionId: string, userGameId: string): Promise<string | null>;
  /** A lista completa dos jogos, na nova ordem. */
  reorder(collectionId: string, userGameIds: string[]): Promise<void>;
}
