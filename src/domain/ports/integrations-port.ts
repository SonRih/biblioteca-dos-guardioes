import type {
  AcceptResult,
  CompletionImportRow,
  CompletionRowResult,
  GameSourceTime,
  ImportStatus,
  ImportSuggestion,
  ImportSummary,
  IntegrationAccount,
  IntegrationSource,
  LastRun,
  ResolveAction,
  ReviewEntry,
  ReviewFilter,
  StagedEntry,
  SteamOutcome,
  UndoResult,
} from '../integrations/types';

/**
 * Contas e importação (Fase 12, ADR-061). Só do próprio usuário; segurança no banco.
 * Fontes só sugerem: aceitar cria o jogo com o status que o dono escolheu e nunca gera XP.
 * Falhas são `LibraryFailure`.
 */
export interface IntegrationsPort {
  listAccounts(): Promise<IntegrationAccount[]>;
  connect(
    source: IntegrationSource,
    externalAccountId: string,
    displayName?: string,
  ): Promise<IntegrationAccount>;
  /** Mantém dados pessoais e `origin`; apaga credenciais. */
  disconnect(source: IntegrationSource, removeStaging: boolean): Promise<void>;
  /** Envia um lote (1–500) já validado; devolve o resumo da conta. */
  stage(accountId: string, entries: StagedEntry[]): Promise<ImportSummary>;
  summary(accountId: string): Promise<ImportSummary>;
  review(
    accountId: string,
    filter: ReviewFilter,
    limit: number,
    offset: number,
  ): Promise<ReviewEntry[]>;
  resolveEntry(entryId: string, action: ResolveAction, gameId?: string): Promise<void>;
  /** `entryIds` nulo = todos os ligados por referência exata. */
  accept(accountId: string, entryIds: string[] | null, status: ImportStatus): Promise<AcceptResult>;
  listSuggestions(): Promise<ImportSuggestion[]>;
  resolveSuggestion(suggestionId: string, accept: boolean): Promise<void>;
  lastRun(): Promise<LastRun | null>;
  undoLast(): Promise<UndoResult>;
  /** Conecta pelo SteamID64, link do perfil ou nome personalizado e lê a biblioteca (Edge Function). */
  steamConnect(profile: string): Promise<SteamOutcome>;
  /** Relê a biblioteca da conta Steam já conectada. */
  steamSync(): Promise<SteamOutcome>;
  /** Prévia da planilha de zerados: não grava nada. */
  previewCompletions(rows: CompletionImportRow[]): Promise<CompletionRowResult[]>;
  /** Confirma (origin IMPORT, sem XP); `runId` agrupa os lotes para desfazer de uma vez. */
  commitCompletions(rows: CompletionImportRow[], runId: string): Promise<CompletionRowResult[]>;
  /** Tempo por fonte/loja de um jogo da biblioteca. */
  gameSources(userGameId: string): Promise<GameSourceTime[]>;
}
