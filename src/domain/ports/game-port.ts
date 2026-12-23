import type { Visibility } from '../account/types';
import type { GameDetail, PlaytimeSource } from '../game/types';
import type { TrackingMode } from '../library/types';

/** Campos do user_game que o próprio usuário edita direto (grants por coluna). */
export interface GameUpdate {
  trackingMode?: TrackingMode;
  visibility?: Visibility;
  /** 1–10; nulo remove a nota. */
  rating?: number | null;
  /** Selo 10+ (ADR-085): só vale com nota 10; o banco tira o selo de qualquer outra nota. */
  masterpiece?: boolean;
  /** 0–100 declarado; nulo remove. Nunca altera o status. */
  progressPercent?: number | null;
  review?: string | null;
  excludedSources?: PlaytimeSource[];
  forcedSources?: PlaytimeSource[];
}

/**
 * Página do jogo (ADR-026). Falhas são `LibraryFailure`. Escritas com regra
 * (tempo manual, fusão) passam por RPC; ids de criação são UUID v7 do cliente.
 */
export interface GamePort {
  getDetail(userGameId: string): Promise<GameDetail>;
  update(userGameId: string, changes: GameUpdate): Promise<void>;
  /** Cria (com `noteId`) ou atualiza a nota privada. */
  saveNote(userGameId: string, noteId: string, body: string, exists: boolean): Promise<void>;
  addPlatform(userGameId: string, linkId: string, platformId: string): Promise<void>;
  /** Tira a plataforma (lixeira; devolve o lote). */
  removePlatform(linkId: string): Promise<string>;
  /** Total MANUAL declarado (RPC set_manual_playtime). */
  setManualPlaytime(userGameId: string, snapshotId: string, totalSeconds: number): Promise<void>;
  mergeIntoCatalog(
    mergeId: string,
    fromGameId: string,
    toGameId: string,
    keepUserGameId: string | null,
  ): Promise<void>;
  /** Desfaz um vínculo ou uma troca (revert_merge). */
  revertMerge(mergeId: string): Promise<void>;
  /** Troca o jogo do catálogo de um registro (ADR-084): a jornada continua no mesmo user_game. */
  relinkGame(relinkId: string, userGameId: string, toGameId: string): Promise<void>;
}
