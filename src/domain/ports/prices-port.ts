import type {
  CatalogPrice,
  LibraryValue,
  MissingPrices,
  RefreshOutcome,
  RefreshScope,
} from '../prices/types';

/**
 * Preços de catálogo e valor da biblioteca (Fase 14, ADR-069). Só online: o servidor calcula e
 * as fontes externas só falam com a Edge Function (nunca com o app).
 */
export interface PricesPort {
  /** Painel "Valor da biblioteca" (stats_library_value); `platformId` filtra por loja/plataforma. */
  libraryValue(platformId: string | null): Promise<LibraryValue>;
  /** "Quanto paguei?": jogos sem preço pago. */
  missingPrices(platformId: string | null, limit: number, offset: number): Promise<MissingPrices>;
  /** Preço atual, melhor preço entre lojas, menor histórico e dados de loja, por jogo do catálogo. */
  catalogPrices(gameIds: string[]): Promise<Record<string, CatalogPrice>>;
  /** Atualiza (prices-refresh) um lote da fila do usuário; chamar de novo enquanto houver `remaining`. */
  refresh(scope: RefreshScope, force: boolean): Promise<RefreshOutcome>;
}
