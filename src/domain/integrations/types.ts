/** Integrações e importação (Fase 12, ADR-061). Fontes só sugerem; nada aqui altera status ou nota. */

export type IntegrationSource = 'STEAM' | 'PLAYNITE' | 'CSV';
export type IntegrationStatus = 'CONNECTED' | 'ERROR' | 'DISCONNECTED';

export interface IntegrationAccount {
  id: string;
  source: IntegrationSource;
  displayName: string | null;
  externalAccountId: string;
  status: IntegrationStatus;
  lastSyncAt: string | null;
  lastErrorCode: string | null;
}

export type ReviewFilter = 'linked' | 'suggested' | 'unmatched' | 'imported' | 'dismissed';

export interface ImportSummary {
  accountId: string;
  total: number;
  /** Já ligados ao catálogo por referência exata. */
  linked: number;
  /** Título + ano: o dono decide. */
  suggested: number;
  unmatched: number;
  imported: number;
  dismissed: number;
}

export interface StagedEntry {
  /** Identificador do jogo na fonte (appid, id do Playnite…), estável entre importações. */
  id: string;
  title: string;
  store: string;
  platformHint?: string | null;
  refSource?: 'STEAM' | 'GOG' | 'EPIC' | null;
  refId?: string | null;
  releaseYear?: number | null;
  playtimeSeconds: number;
  lastPlayedAt?: string | null;
  completedHint?: boolean;
  favoriteHint?: boolean;
}

export type MatchStatus = 'EXACT' | 'CONFIRMED' | 'SUGGESTED' | 'NONE';

export interface ReviewEntry {
  id: string;
  title: string;
  store: string;
  playtimeSeconds: number;
  lastPlayedAt: string | null;
  releaseYear: number | null;
  completedHint: boolean;
  favoriteHint: boolean;
  matchStatus: MatchStatus;
  state: 'PENDING' | 'IMPORTED' | 'DISMISSED';
  game: {
    id: string;
    title: string;
    coverUrl: string | null;
    year: number | null;
    isManual: boolean;
    inLibrary: boolean;
  } | null;
}

/** Status inicial permitido na importação: nunca "Concluído" (doc 08). */
export type ImportStatus = 'BACKLOG' | 'PLAYING' | 'ON_HOLD' | 'DROPPED';

export const IMPORT_STATUS_OPTIONS: { value: ImportStatus; label: string }[] = [
  { value: 'BACKLOG', label: 'Na fila' },
  { value: 'PLAYING', label: 'Jogando' },
  { value: 'ON_HOLD', label: 'Em pausa' },
  { value: 'DROPPED', label: 'Abandonado' },
];

export type ResolveAction = 'confirm' | 'link' | 'create_manual' | 'dismiss' | 'restore';

export interface AcceptResult {
  runId: string | null;
  created: number;
  linkedExisting: number;
}

export interface ImportSuggestion {
  id: string;
  kind: 'ADD_GAME' | 'LINK_GAME' | 'MARK_COMPLETED' | 'OTHER';
  title: string;
  source: string | null;
  hint: string | null;
}

export interface LastRun {
  id: string;
  createdAt: string;
  games: number;
  completions: number;
}

export interface UndoResult {
  undoneGames: number;
  undoneCompletions: number;
  kept: { title: string; reason: string }[];
}

/** Tempo e loja de um jogo, por fonte. */
export interface GameSourceTime {
  source: IntegrationSource;
  store: string;
  playtimeSeconds: number;
  lastPlayedAt: string | null;
}

export const STORE_LABELS: Record<string, string> = {
  steam: 'Steam',
  epic: 'Epic',
  gog: 'GOG',
  xbox: 'Xbox',
  playstation: 'PlayStation',
  nintendo: 'Nintendo',
  ubisoft: 'Ubisoft Connect',
  ea: 'EA app',
  battlenet: 'Battle.net',
  itch: 'itch.io',
  amazon: 'Amazon Games',
  humble: 'Humble',
  other: 'Outra loja',
};

export const SOURCE_LABELS: Record<IntegrationSource, string> = {
  STEAM: 'Steam',
  PLAYNITE: 'Playnite',
  CSV: 'Planilha',
};

/** Linha da planilha de zerados enviada ao servidor (Fase 12D). */
export interface CompletionImportRow {
  line: number;
  title: string;
  date: string | null;
  precision: 'DAY' | 'MONTH' | 'YEAR' | 'UNKNOWN';
  platform: string | null;
  mode: 'SOLO' | 'COOP_LOCAL' | 'COOP_ONLINE';
  rating: number | null;
  note: string | null;
  /** Jogo confirmado pelo dono (sugestão do catálogo aceita). */
  gameId?: string | null;
  /** Criar jogo novo como Concluído (declarado na tela). */
  create?: boolean;
}

export type CompletionRowStatus =
  'FOUND' | 'SUGGESTED' | 'NOT_FOUND' | 'DUPLICATE' | 'IMPORTED' | 'SKIPPED';

export interface CompletionRowResult {
  line: number;
  title: string;
  status: CompletionRowStatus;
  gameId: string | null;
  gameTitle: string | null;
  inLibrary: boolean;
}

export type SteamErrorCode =
  | 'invalid_profile'
  | 'profile_not_found'
  | 'profile_private'
  | 'unavailable'
  | 'rate_limited'
  | 'not_configured'
  | 'not_connected';

/** Resultado da conexão/sincronização com a Steam: falhas esperadas não são exceções. */
export type SteamOutcome =
  { status: 'ok'; games: number } | { status: 'error'; code: SteamErrorCode };

export const STEAM_ERROR_MESSAGES: Record<SteamErrorCode, string> = {
  invalid_profile:
    'Não reconheci esse perfil. Use o SteamID64 (17 números), o link do seu perfil ou o seu nome personalizado.',
  profile_not_found: 'Não encontrei esse perfil na Steam. Confira o link ou o nome.',
  profile_private:
    'Não consegui ver seus jogos. Na Steam, abra Perfil → Editar perfil → Configurações de privacidade e deixe os "Detalhes de jogos" como Público. Depois, sincronize de novo (pode voltar a privado em seguida).',
  unavailable: 'A Steam não respondeu agora. Nada foi alterado; tente de novo em alguns minutos.',
  rate_limited: 'Muitas leituras seguidas. Espere alguns minutos e tente de novo.',
  not_configured: 'A Steam ainda não está configurada neste ambiente.',
  not_connected: 'Conecte o seu perfil da Steam primeiro.',
};
