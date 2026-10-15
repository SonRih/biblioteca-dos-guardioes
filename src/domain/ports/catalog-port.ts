import type {
  ConnectionHealth,
  ExternalSearchOutcome,
  ExternalSource,
  ImportOutcome,
} from '../catalog/types';

/**
 * Catálogo a partir de fontes externas (ADR-026, ADR-041), pelas Edge
 * Functions. Fonte fora do ar não é erro: vem como `unavailable`. Falhas de
 * pedido são `CatalogFailure`.
 */
export interface CatalogPort {
  searchExternal(
    query: string,
    options?: { year?: number; link?: boolean },
  ): Promise<ExternalSearchOutcome>;
  /** Cria (ou reaproveita) o jogo no catálogo; não mexe na biblioteca. */
  importExternal(source: ExternalSource, externalId: string): Promise<ImportOutcome>;
  connectionsHealth(): Promise<ConnectionHealth[]>;
}
