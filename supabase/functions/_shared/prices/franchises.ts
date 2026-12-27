/**
 * Atualização das franquias (ADR-109), separada da de preços: a de preços anda devagar, no ritmo da Steam, e
 * deixava quase todas as franquias para trás. Aqui só fala o IGDB, em lotes maiores.
 */
import type { FranchiseData } from './igdb-franchises.ts';
import { RefreshError, type RefreshResult } from './refresh.ts';

export interface FranchiseTargets {
  items: { game_id: string; igdb_id: string }[];
  remaining: number;
}

export interface FranchiseItem {
  game_id: string;
  franchise: FranchiseData | null;
}

export interface FranchiseDeps {
  allow(): Promise<boolean>;
  targets(limit: number): Promise<FranchiseTargets>;
  /** Nulo sem chave do IGDB neste ambiente (ADR-017). */
  find: ((igdbIds: string[]) => Promise<Map<string, FranchiseData | null>>) | null;
  apply(items: FranchiseItem[]): Promise<void>;
}

const BATCH = 60;

export async function refreshFranchises(deps: FranchiseDeps): Promise<RefreshResult> {
  if (!deps.find) throw new RefreshError('not_configured');
  const batch = await deps.targets(BATCH);
  if (batch.items.length === 0) return { updated: 0, remaining: 0, limited: false };
  if (!(await deps.allow())) throw new RefreshError('rate_limited');
  const found = await deps.find(batch.items.map((item) => item.igdb_id));
  // A lista de uma franquia é gravada uma vez por lote.
  const listed = new Set<string>();
  const items = batch.items.flatMap(({ game_id, igdb_id }): FranchiseItem[] => {
    const franchise = found.get(igdb_id);
    if (franchise === undefined) return [];
    if (!franchise) return [{ game_id, franchise }];
    const key = `${franchise.kind}:${String(franchise.igdb_id)}`;
    if (!listed.has(key)) {
      listed.add(key);
      return [{ game_id, franchise }];
    }
    const rest = { ...franchise };
    delete rest.members;
    return [{ game_id, franchise: rest }];
  });
  if (items.length > 0) await deps.apply(items);
  return {
    updated: items.length,
    remaining: Math.max(batch.remaining - items.length, 0),
    limited: false,
  };
}
