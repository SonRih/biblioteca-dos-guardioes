import type {
  AcceptResult,
  CompletionImportRow,
  CompletionRowResult,
  GameSourceTime,
  ImportRun,
  ImportStatus,
  ImportVisibilityOverview,
  ImportSuggestion,
  ImportSummary,
  LinkAcceptOutcome,
  LinkOutcome,
  ManualGame,
  SuggestItem,
  SuggestOutcome,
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
  /** As últimas importações que criaram algo, da mais nova para a mais antiga. */
  listRuns(limit: number): Promise<ImportRun[]>;
  undoLast(): Promise<UndoResult>;
  /** Conecta pelo SteamID64, link do perfil ou nome personalizado e lê a biblioteca (Edge Function). */
  steamConnect(profile: string): Promise<SteamOutcome>;
  /** Relê a biblioteca da conta Steam já conectada. */
  steamSync(): Promise<SteamOutcome>;
  /** Liga/desliga "Sincronizar a Steam ao abrir o app" (opt-in do próprio usuário, ADR-064). */
  setSyncOnOpen(accountId: string, enabled: boolean): Promise<void>;
  /** Quantos importados estão mais restritos que o padrão do dono (aviso da Biblioteca). */
  importVisibilityOverview(): Promise<ImportVisibilityOverview>;
  /** "Aplicar o padrão": só os candidatos, só até o teto da seção "biblioteca". Devolve quantos mudaram. */
  applyImportVisibilityDefault(): Promise<number>;
  /** "Manter como está": o aviso não volta. Nada muda nos jogos. */
  dismissImportVisibilityPrompt(): Promise<void>;
  /** Prévia da planilha de zerados: não grava nada. */
  previewCompletions(rows: CompletionImportRow[]): Promise<CompletionRowResult[]>;
  /** Confirma (origin IMPORT, sem XP); `runId` agrupa os lotes para desfazer de uma vez. */
  commitCompletions(rows: CompletionImportRow[], runId: string): Promise<CompletionRowResult[]>;
  /**
   * Um lote da busca no IGDB para os jogos sem par (Fase 12.1, ADR-065): vínculo exato por
   * appid/GOG e sugestão por título + ano. O estado fica no servidor; repetir retoma.
   */
  igdbSearchBatch(accountId: string): Promise<LinkOutcome>;
  /** Aceita a sugestão do IGDB de uma entrada: importa o jogo para o catálogo e liga. */
  igdbAcceptEntry(entryId: string): Promise<LinkAcceptOutcome>;
  /** Um lote do "aceitar alta confiança" (título idêntico e ano igual); `processed` = aceitas. */
  igdbAcceptHigh(accountId: string): Promise<LinkOutcome>;
  /** "Não é este": a entrada volta para "sem par". */
  igdbReject(entryId: string): Promise<void>;
  /** Melhor candidato do IGDB para cada item (até 10), sem gravar nada. */
  igdbSuggest(items: SuggestItem[]): Promise<SuggestOutcome>;
  /** Jogos manuais do dono que estão na biblioteca. */
  manualGames(limit: number, offset: number): Promise<ManualGame[]>;
  /** Tempo por fonte/loja de um jogo da biblioteca. */
  gameSources(userGameId: string): Promise<GameSourceTime[]>;
}
