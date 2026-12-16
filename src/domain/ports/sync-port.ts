import type { ConflictChoice, OutboxItem, SyncSnapshot } from '../sync/types';

/**
 * Sincronização offline da jornada (ADR-058). A fila e o espelho local são do
 * cliente; o servidor continua sendo a autoridade. Nada aqui guarda token.
 */
export interface SyncPort {
  /** Estado atual; o objeto só muda de identidade quando algo muda (para `useSyncExternalStore`). */
  getSnapshot: () => SyncSnapshot;
  /** Avisa mudanças do estado e da fila. Devolve o cancelamento. */
  subscribe: (listener: () => void) => () => void;
  /** Avisa quando os dados mudam (fila, envio, pull): quem mostra telas relê o servidor/cache. */
  subscribeData(listener: () => void): () => void;
  listItems(): Promise<OutboxItem[]>;
  /** Envia o que está na fila e traz as mudanças do servidor. */
  syncNow(): Promise<void>;
  /** Tenta de novo uma entrada `FAILED` (zera as tentativas). */
  retry(id: number): Promise<void>;
  /** Descarta uma entrada e o que ela mudou só neste aparelho. */
  discard(id: number): Promise<void>;
  /** "Manter a minha" reenvia com a nova base; "Usar o do servidor" descarta a entrada. */
  resolveConflict(id: number, choice: ConflictChoice): Promise<void>;
  /** Descarta toda a fila (sair e descartar). */
  discardAll(): Promise<void>;
  /** Limpa o IndexedDB do usuário atual e o estado local (logout e troca de conta). */
  clearLocalData(): Promise<void>;
  /** Último resultado guardado de uma leitura (para mostrar "dados de 15/12, 21h"). */
  cachedAt(key: string): Promise<string | null>;
  /** Uso e cota do armazenamento do navegador (nulo se o navegador não informa). */
  storageEstimate(): Promise<{ usage: number; quota: number } | null>;
}
