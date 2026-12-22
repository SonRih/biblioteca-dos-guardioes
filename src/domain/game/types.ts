import type { DatePrecision, HoldReason, UserGameStatus } from '../library/types';

/** Fontes de snapshot de tempo (ADR-016). MANUAL é o total declarado à mão. */
export const PLAYTIME_SOURCES = ['MANUAL', 'STEAM', 'GOG', 'EPIC', 'PLAYNITE', 'OTHER'] as const;
export type PlaytimeSource = (typeof PLAYTIME_SOURCES)[number];

/** Uma linha do detalhamento: fonte de snapshot ou a soma das sessões. */
export interface PlaytimeEntry {
  source: PlaytimeSource | 'SESSIONS';
  totalSeconds: number;
  asOf: string | null;
  included: boolean;
  /** Agregadora fora do total porque há fonte específica (ADR-016 §4). */
  autoExcluded: boolean;
}

export interface StatusEvent {
  id: string;
  fromStatus: UserGameStatus | null;
  toStatus: UserGameStatus;
  holdReason: HoldReason | null;
  note: string | null;
  occurredAt: string;
  localDate: string | null;
  datePrecision: DatePrecision;
}

export interface PrivateNote {
  id: string;
  body: string;
}

export interface PlatformLink {
  /** Id da linha em user_game_platforms (para remover). */
  id: string;
  platformId: string;
}

/** Fusão de um jogo manual no catálogo envolvendo este user_game (ADR-011). */
export interface GameMerge {
  id: string;
  /** MERGE: manual vinculado ao catálogo. RELINK: troca de um jogo do catálogo por outro (ADR-084). */
  kind: 'MERGE' | 'RELINK';
  fromGameId: string;
  fromTitle: string | null;
  toGameId: string;
  mergedAt: string;
  revertedAt: string | null;
}

/** De onde vêm os dados de um jogo de catálogo (atribuição, ADR-041 §8). */
export interface ExternalLink {
  source: 'IGDB';
  url: string | null;
}

/** O que a página do jogo precisa além do item da biblioteca. */
export interface GameDetail {
  userGameId: string;
  summary: string | null;
  externalLinks: ExternalLink[];
  review: string | null;
  excludedSources: PlaytimeSource[];
  forcedSources: PlaytimeSource[];
  platforms: PlatformLink[];
  /** Plataformas do jogo no catálogo (onde ele roda), à parte das que o dono tem. */
  catalogPlatformIds: string[];
  note: PrivateNote | null;
  history: StatusEvent[];
  merges: GameMerge[];
  playtime: PlaytimeEntry[];
}
