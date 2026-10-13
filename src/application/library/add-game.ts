import {
  LibraryFailure,
  type AddToLibraryInput,
  type ManualGameInput,
} from '../../domain/library/types';
import type { LibraryPort } from '../../domain/ports/library-port';
import { uuidv7 } from '../../shared/id';

/**
 * Adicionar jogo (doc 07): ids gerados no cliente (UUID v7) servem de chave de
 * idempotência; reenviar a mesma operação não duplica nada.
 */
export interface AddGameKeys {
  gameId: string;
  userGameId: string;
  completionId: string;
}

export function newAddGameKeys(): AddGameKeys {
  return { gameId: uuidv7(), userGameId: uuidv7(), completionId: uuidv7() };
}

export async function addExistingGame(
  library: LibraryPort,
  keys: AddGameKeys,
  input: AddToLibraryInput,
): Promise<string> {
  if (input.status === 'COMPLETED' && !input.completion) {
    throw new LibraryFailure('invalid_input', 'COMPLETED exige a conclusão');
  }
  return library.addToLibrary(
    keys.userGameId,
    input.status === 'COMPLETED' ? keys.completionId : null,
    input,
  );
}

/** Cria o jogo manual e já o adiciona à biblioteca (duas RPCs idempotentes). */
export async function addManualGame(
  library: LibraryPort,
  keys: AddGameKeys,
  game: ManualGameInput,
  input: Omit<AddToLibraryInput, 'gameId'>,
): Promise<string> {
  await library.createManualGame(keys.gameId, game);
  return addExistingGame(library, keys, { ...input, gameId: keys.gameId });
}
