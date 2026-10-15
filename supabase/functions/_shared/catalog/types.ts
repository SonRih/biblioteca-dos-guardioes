/**
 * Domínio do catálogo no servidor (ADR-026, ADR-041): tipos e a porta
 * `GameMetadataSource`. Sem dependências: nada de Deno, Supabase ou `fetch`.
 * Fontes externas (IGDB hoje) implementam a porta em adaptadores próprios.
 */

export type DatePrecision = 'DAY' | 'MONTH' | 'YEAR' | 'UNKNOWN';

/** Data parcial (doc 04 §2.4): MONTH guarda o dia 1; YEAR, 1º de janeiro. */
export interface PartialDate {
  date: string | null;
  precision: DatePrecision;
}

/** O que o título é em relação a outros (ADR-011 item 3: versões não são duplicatas). */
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

/** Tipos que ficam agrupados sob o jogo de origem na busca. */
export const NESTED_KINDS: readonly GameKind[] = ['EDITION', 'DLC', 'EXPANSION', 'BUNDLE', 'PORT'];

export type TrackingHint = 'STORY' | 'OPEN_ENDED';

export interface ExternalParent {
  externalId: string;
  title: string;
}

/** Candidato da fonte, já normalizado (o que a busca mostra). */
export interface MetadataCandidate {
  externalId: string;
  title: string;
  firstRelease: PartialDate;
  coverUrl: string | null;
  kind: GameKind;
  /** "Gold Edition", "Deluxe"… quando a fonte informa. */
  editionTitle: string | null;
  /** Jogo de origem (edição, DLC, remake, port…). */
  parent: ExternalParent | null;
  /** Ids da dimensão na fonte; o serviço traduz para a taxonomia própria. */
  platformExternalIds: number[];
  genreExternalIds: number[];
  trackingHint: TrackingHint | null;
}

/** Relação que a importação cria se o outro jogo já estiver no catálogo. */
export interface ExternalRelation {
  relation: 'REMAKE_OF' | 'REMASTER_OF' | 'PORT_OF' | 'EDITION_OF';
  /** `to`: este jogo é REMAKE_OF/… do outro; `from`: o outro é REMAKE_OF/… deste. */
  direction: 'to' | 'from';
  externalId: string;
}

/** Jogo completo para importar ao catálogo (sob demanda, ADR-011 item 7). */
export interface MetadataGame extends MetadataCandidate {
  bannerUrl: string | null;
  url: string | null;
  relations: ExternalRelation[];
}

/**
 * Indisponibilidade da fonte. A UI só distingue "sem credencial" de
 * "instável"; o detalhe técnico nunca sai do servidor.
 */
export type UnavailableReason = 'unconfigured' | 'unstable';

export class SourceUnavailable extends Error {
  readonly reason: UnavailableReason;
  /** Código interno estável para log e saúde da conexão (sem dados do provedor). */
  readonly code: string;

  constructor(reason: UnavailableReason, code: string) {
    super(`${reason}:${code}`);
    this.name = 'SourceUnavailable';
    this.reason = reason;
    this.code = code;
  }
}

/** Porta das fontes de metadados de jogos (ADR-026 item 4). */
export interface GameMetadataSource {
  readonly source: 'IGDB';
  search(term: string): Promise<MetadataCandidate[]>;
  /** `null` quando a fonte não tem o id (ou o tipo não é aceito). */
  getGame(externalId: string): Promise<MetadataGame | null>;
}
