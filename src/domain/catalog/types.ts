import type { PartialDate, TrackingMode } from '../library/types';

/**
 * Catálogo vindo de fonte externa (IGDB, ADR-041). O app só conversa com as
 * Edge Functions; a fonte nunca é chamada pelo navegador.
 */
export const EXTERNAL_SOURCES = ['IGDB'] as const;
export type ExternalSource = (typeof EXTERNAL_SOURCES)[number];

/** Fontes que aparecem em "Saúde das conexões" (a Steam só sugere biblioteca e tempo, ADR-064). */
export const HEALTH_SOURCES = ['IGDB', 'STEAM'] as const;
export type HealthSource = (typeof HEALTH_SOURCES)[number];

/** O que o título é em relação a outros (edições e DLCs ficam agrupados). */
export const GAME_KINDS = [
  'MAIN',
  'REMAKE',
  'REMASTER',
  'EDITION',
  'DLC',
  'EXPANSION',
  'BUNDLE',
  'PORT',
  'OTHER',
] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export interface ExternalCandidate {
  source: ExternalSource;
  externalId: string;
  title: string;
  firstRelease: PartialDate;
  coverUrl: string | null;
  kind: GameKind;
  editionTitle: string | null;
  parent: { externalId: string; title: string } | null;
  /** Nomes na taxonomia própria. */
  platforms: string[];
  genres: string[];
  trackingHint: TrackingMode | null;
  /** Já está no catálogo (e, se sim, se está na biblioteca de quem buscou). */
  catalogGameId: string | null;
  userGameId: string | null;
}

export interface ExternalResult extends ExternalCandidate {
  /** Edições, DLCs, expansões e ports do jogo. */
  children: ExternalCandidate[];
}

/** Por que a fonte não respondeu: só o que a UI precisa explicar. */
export type UnavailableReason = 'unconfigured' | 'unstable';

export type ExternalSearchOutcome =
  | { status: 'ok'; results: ExternalResult[] }
  | { status: 'unavailable'; reason: UnavailableReason };

export type ImportOutcome =
  | { status: 'ok'; gameId: string; userGameId: string | null }
  | { status: 'unavailable'; reason: UnavailableReason };

export type ConnectionStatus = 'available' | 'unconfigured' | 'unstable';

export interface ConnectionHealth {
  source: HealthSource;
  status: ConnectionStatus;
}

/** `unavailable`: a fonte não respondeu (ou não está configurada) na hora de importar. */
export type CatalogErrorCode = 'rate_limited' | 'not_found' | 'unavailable' | 'network' | 'unknown';

export class CatalogFailure extends Error {
  readonly code: CatalogErrorCode;

  constructor(code: CatalogErrorCode) {
    super(code);
    this.name = 'CatalogFailure';
    this.code = code;
  }
}

export function isCatalogFailure(error: unknown): error is CatalogFailure {
  return error instanceof CatalogFailure;
}

/** Ano para mostrar e para desempatar o vínculo; `undefined` sem data conhecida. */
export function releaseYear(release: PartialDate): number | undefined {
  return release.date && release.precision !== 'UNKNOWN'
    ? Number(release.date.slice(0, 4))
    : undefined;
}
