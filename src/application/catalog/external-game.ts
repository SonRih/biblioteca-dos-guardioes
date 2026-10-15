import { CatalogFailure, type ExternalCandidate } from '../../domain/catalog/types';
import { LibraryFailure, type AddToLibraryInput } from '../../domain/library/types';
import type { CatalogPort } from '../../domain/ports/catalog-port';
import type { GamePort } from '../../domain/ports/game-port';
import type { LibraryPort } from '../../domain/ports/library-port';
import { addExistingGame, type AddGameKeys } from '../library/add-game';

type CandidateRef = Pick<ExternalCandidate, 'source' | 'externalId'>;

/**
 * Jogo do catálogo para um candidato da fonte (ADR-041): importa sob demanda
 * ou reaproveita o que já existe. Fonte fora do ar vira `CatalogFailure('unavailable')`.
 */
export async function resolveExternalGame(
  catalog: CatalogPort,
  candidate: CandidateRef,
): Promise<{ gameId: string; userGameId: string | null }> {
  const outcome = await catalog.importExternal(candidate.source, candidate.externalId);
  if (outcome.status === 'unavailable') {
    throw new CatalogFailure('unavailable');
  }
  return { gameId: outcome.gameId, userGameId: outcome.userGameId };
}

/** Escolher um resultado do IGDB: importa para o catálogo e segue o fluxo normal de adicionar. */
export async function addExternalGame(
  catalog: CatalogPort,
  library: LibraryPort,
  keys: AddGameKeys,
  candidate: CandidateRef,
  input: Omit<AddToLibraryInput, 'gameId'>,
): Promise<string> {
  const { gameId, userGameId } = await resolveExternalGame(catalog, candidate);
  if (userGameId) {
    throw new LibraryFailure('already_in_library');
  }
  return addExistingGame(library, keys, { ...input, gameId });
}

/**
 * Vínculo sugerido de um jogo manual (ADR-011 item 5): só depois da
 * confirmação do usuário, importa o jogo e usa a fusão existente (auditada e
 * reversível). Se o jogo do catálogo já estiver na biblioteca, `keep` diz qual
 * registro continua. Devolve o user_game que continua.
 */
export async function linkManualToExternal(
  catalog: CatalogPort,
  game: GamePort,
  mergeId: string,
  manual: { gameId: string; userGameId: string },
  candidate: CandidateRef,
  keep: 'manual' | 'catalog',
): Promise<string> {
  const { gameId, userGameId } = await resolveExternalGame(catalog, candidate);
  const keepUserGameId = userGameId ? (keep === 'manual' ? manual.userGameId : userGameId) : null;
  await game.mergeIntoCatalog(mergeId, manual.gameId, gameId, keepUserGameId);
  return keepUserGameId ?? manual.userGameId;
}
