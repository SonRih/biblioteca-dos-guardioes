import type { CostStats, Purchase, PurchaseInput } from '../purchases/purchases';

/**
 * Compras por cópia (ADR-053), só do próprio usuário. Ids de criação são
 * UUID v7 do cliente (ADR-020). Remover vai para a lixeira e devolve o lote.
 * Falhas são `LibraryFailure`.
 */
export interface PurchasesPort {
  listForGame(userGameId: string): Promise<Purchase[]>;
  /** Jogos com ao menos uma compra ativa (filtro "Sem preço informado"). */
  listPricedGameIds(): Promise<string[]>;
  save(purchaseId: string, userGameId: string, input: PurchaseInput, isNew: boolean): Promise<void>;
  trash(purchaseId: string): Promise<string>;
  /** Custo por hora e gasto (doc 18 regras 14–18); período opcional (os dois ou nenhum). */
  costStats(period: { from: string; to: string } | null): Promise<CostStats>;
}
