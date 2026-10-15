import type { HallGame } from '../journey/hall-of-fame';
import type { HoldReason, UserGameStatus } from '../library/types';
import type {
  AchievementInput,
  CaptureDetails,
  CaptureUpload,
  CompletionInput,
  Journey,
  MomentInput,
  SessionInput,
} from '../journey/types';

/**
 * Jornada de um jogo (ADR-026, ADR-027): sessões, conclusões, momentos,
 * capturas e conquistas ligados ao `user_game`. Ids de criação são UUID v7 do
 * cliente (ADR-020) e servem de chave de idempotência. Falhas são
 * `LibraryFailure`. Exclusões vão para a lixeira e devolvem o lote para desfazer.
 */
export interface JourneyPort {
  /**
   * Jogos do usuário com conclusões ativas e uma captura de destaque cada
   * (Hall da Fama). Só dados do próprio usuário.
   */
  listHallOfFame(): Promise<HallGame[]>;

  getJourney(userGameId: string): Promise<Journey>;

  /** Registra a sessão; sem data, o servidor usa hoje no fuso do usuário. */
  logSession(userGameId: string, sessionId: string, input: SessionInput): Promise<void>;
  updateSession(sessionId: string, input: SessionInput): Promise<void>;
  trashSession(sessionId: string): Promise<string>;

  /** Cria ou edita a conclusão e os participantes numa transação (RPC save_completion). */
  saveCompletion(userGameId: string, completionId: string, input: CompletionInput): Promise<void>;
  /**
   * Apagar a última conclusão de um jogo Concluído exige o novo status na
   * mesma operação (doc 06 §1.2).
   */
  trashCompletion(
    completionId: string,
    newStatus?: { status: Exclude<UserGameStatus, 'COMPLETED'>; holdReason: HoldReason | null },
  ): Promise<string>;

  /** Cria (`isNew`) ou edita o momento. */
  saveMoment(
    userGameId: string,
    momentId: string,
    input: MomentInput,
    isNew: boolean,
  ): Promise<void>;
  trashMoment(momentId: string): Promise<string>;

  /**
   * Envia a captura: arquivo e miniatura no Storage e depois a linha. Se a
   * linha falhar, os arquivos enviados são removidos (órfãos, ADR-042).
   */
  uploadCapture(
    userGameId: string,
    captureId: string,
    upload: CaptureUpload,
    details: CaptureDetails,
  ): Promise<void>;
  updateCapture(captureId: string, details: CaptureDetails): Promise<void>;
  trashCapture(captureId: string): Promise<string>;

  saveAchievement(
    userGameId: string,
    achievementId: string,
    input: AchievementInput,
    isNew: boolean,
  ): Promise<void>;
  trashAchievement(achievementId: string): Promise<string>;
}
