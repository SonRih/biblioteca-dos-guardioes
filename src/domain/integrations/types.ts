/** Integrações e importação (Fase 12, ADR-061). Fontes só sugerem; nada aqui altera status ou nota. */

import type { Visibility } from '../account/types';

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
  /** Opt-in (desligado por padrão): sincronizar a Steam ao abrir o app, no máximo 1x por dia. */
  syncOnOpen: boolean;
  /** Steam: nível e data de criação da conta (só leitura, Fase 14A). */
  steamLevel: number | null;
  steamAccountCreatedAt: string | null;
}

/**
 * Importados que o dono nunca editou e que ficaram mais restritos que o padrão atual (Fase 13.1A).
 * Corrigir é decisão dele: nada muda sozinho.
 */
export interface ImportVisibilityOverview {
  games: number;
  completions: number;
  /** Para onde iriam: o padrão do dono, limitado pela seção "biblioteca" do perfil. */
  targetGame: Visibility;
  defaultGame: Visibility;
  librarySection: Visibility;
  dismissed: boolean;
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
  /** Sem par que ainda não foram procurados no IGDB (Fase 12.1). */
  igdbPending: number;
  /** Sugestões do IGDB com título idêntico e ano igual. */
  highConfidence: number;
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

/** Candidato do IGDB para uma entrada: ainda não é um jogo do catálogo (ADR-065). */
export interface IgdbSuggestion {
  id: string;
  title: string;
  year: number | null;
  coverUrl: string | null;
}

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
  /** Sugestão do IGDB (título + ano) aguardando o dono. */
  igdb: IgdbSuggestion | null;
  /** A busca no IGDB já passou por esta entrada. */
  igdbChecked: boolean;
  /** Tipo sugerido pela fonte (demo, programa…). Só vira tipo do jogo se o dono escolher. */
  appType: ProductType | null;
  /** Título idêntico e ano igual: entra no "aceitar em lote". */
  highConfidence: boolean;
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

export type ProductType = 'GAME' | 'DEMO' | 'PROGRAM' | 'DLC' | 'SOUNDTRACK' | 'OTHER';

export type ResolveAction =
  'confirm' | 'link' | 'create_manual' | 'create_demo' | 'create_program' | 'dismiss' | 'restore';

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

/** Uma importação feita (histórico da central): quanto entrou, de onde e se foi desfeita. */
export interface ImportRun {
  id: string;
  createdAt: string;
  /** `null` = planilha de zerados ou fonte já removida. */
  source: IntegrationSource | null;
  games: number;
  completions: number;
  undone: boolean;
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
  /** Quando o app leu esta fonte pela última vez. */
  syncedAt: string | null;
  /** Tempo das últimas 2 semanas (só a Steam informa). */
  playtime2WeeksSeconds: number | null;
}

/** Rótulos do tipo do produto (demos, programas… ficam marcados e fora do valor da biblioteca). */
export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  GAME: 'Jogo',
  DEMO: 'Demo',
  PROGRAM: 'Programa',
  DLC: 'DLC',
  SOUNDTRACK: 'Trilha sonora',
  OTHER: 'Outro produto',
};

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
  /** Plataforma escolhida na prévia (catálogo ou personalizada do dono, criada ali); vence o slug. */
  platformId?: string | null;
  /** Ano de lançamento: só ajuda a casar com o catálogo (14.3A). */
  releaseYear?: number | null;
  /** Dificuldade declarada (até 40 caracteres, 14.3A). */
  difficulty?: string | null;
  mode: 'SOLO' | 'COOP_LOCAL' | 'COOP_ONLINE';
  rating: number | null;
  note: string | null;
  /** Tempo para zerar, em segundos. */
  durationSeconds?: number | null;
  kind?: 'MAIN' | 'MAIN_PLUS_EXTRAS' | 'FULL' | 'CHALLENGE' | 'OTHER';
  /** Parceiros por nome (convidados); o dono pode ligá-los a amigos depois. */
  partners?: string[];
  /** Marcar como Concluído um jogo que já está na biblioteca (declarado pelo dono na prévia). */
  markCompleted?: boolean;
  /** Jogo confirmado pelo dono (sugestão do catálogo aceita). */
  gameId?: string | null;
  /** Criar jogo novo como Concluído (declarado na tela). */
  create?: boolean;
}

/** COMPLETABLE = conclusão já registrada com dados a completar; UPDATED = dados completados. */
export type CompletionRowStatus =
  | 'FOUND'
  | 'SUGGESTED'
  | 'NOT_FOUND'
  | 'DUPLICATE'
  | 'COMPLETABLE'
  | 'IMPORTED'
  | 'UPDATED'
  | 'SKIPPED';

export type CompletionFill =
  'duration' | 'rating' | 'kind' | 'mode' | 'platform' | 'note' | 'partners' | 'difficulty';

export interface CompletionRowResult {
  line: number;
  title: string;
  status: CompletionRowStatus;
  gameId: string | null;
  gameTitle: string | null;
  inLibrary: boolean;
  /** Status atual do jogo na biblioteca (se já está nela). */
  gameStatus: string | null;
  /** A nota iria para "Sua avaliação" (o jogo ainda não tem uma). */
  gameRatingWillSet: boolean;
  /** O jogo na biblioteca ainda não está Concluído. */
  statusPending: boolean;
  /** O que seria completado numa conclusão já registrada (só o que está vazio). */
  fills: CompletionFill[];
  /** Nomes de "Com quem" que ainda não são companheiros: viram companheiros ao importar. */
  newPartners: string[];
  newGame: boolean;
  markedCompleted: boolean;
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

/** Resultado de um lote da busca no IGDB. Falhas esperadas não são exceções (ADR-065). */
export type LinkOutcome =
  | { status: 'ok'; processed: number; remaining: number }
  | {
      status: 'unavailable';
      reason: 'unconfigured' | 'unstable';
      processed: number;
      remaining: number;
    }
  | { status: 'rate_limited' };

export type LinkAcceptOutcome =
  | { status: 'ok'; gameId: string }
  | { status: 'not_in_igdb' }
  | { status: 'not_found' }
  | { status: 'unavailable'; reason: 'unconfigured' | 'unstable' }
  | { status: 'rate_limited' };

export interface SuggestItem {
  key: string;
  title: string;
  year?: number | null;
}

export type SuggestOutcome =
  | { status: 'ok'; results: { key: string; candidate: IgdbSuggestion | null }[] }
  | { status: 'unavailable'; reason: 'unconfigured' | 'unstable' }
  | { status: 'rate_limited' };

/** Jogo manual do dono, candidato a ser ligado ao catálogo pela fusão reversível. */
export interface ManualGame {
  gameId: string;
  userGameId: string;
  title: string;
  year: number | null;
}

export const LINK_MESSAGES = {
  unstable:
    'O IGDB não respondeu agora. O que já foi ligado ficou salvo; tente de novo em alguns minutos.',
  unconfigured: 'A busca no IGDB ainda não está configurada neste ambiente.',
  rate_limited:
    'Muitas buscas seguidas. Espere alguns minutos e continue de onde parou: nada se perdeu.',
} as const;
