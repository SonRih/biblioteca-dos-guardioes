import type { DeleteAccountInput, ExportResult, TrashBatch } from '../data/types';

/**
 * Lixeira, exportação e exclusão de conta (ADR-019, ADR-026). Exportação e
 * exclusão rodam em Edge Functions; o usuário é sempre o da sessão.
 * Falhas são `DataFailure`.
 */
export interface DataPort {
  listTrash(): Promise<TrashBatch[]>;
  /** Devolve quantos itens voltaram. */
  restoreBatch(batchId: string): Promise<number>;
  requestExport(): Promise<ExportResult>;
  deleteAccount(input: DeleteAccountInput): Promise<void>;
}
