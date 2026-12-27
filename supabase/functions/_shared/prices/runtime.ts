/**
 * Fiação da atualização de preços (ADR-069). A fila do usuário roda com o JWT dele (auth.uid()
 * vem do token); a gravação no catálogo global usa a service role. Segredo só no servidor.
 */
import { configured, igdbRawClient } from '../catalog-runtime.ts';
import type { Json } from '../database.types.ts';
import type { AdminClient } from '../supabase.ts';
import { userClient } from '../steam/runtime.ts';
import { companiesForIgdbIds } from './igdb-companies.ts';
import type { FranchiseDeps, FranchiseTargets } from './franchises.ts';
import { franchisesForIgdbIds } from './igdb-franchises.ts';
import { ItadClient, resolveItadEndpoint, type ItadPort } from './itad.ts';
import type { RefreshDeps, RefreshItem, TargetBatch } from './refresh.ts';
import { resolveStoreEndpoint, SteamStoreClient, type SteamStorePort } from './steam-store.ts';

/** Cota por usuário: 12 lotes (de até 20 jogos) por hora. */
const QUOTA = { limit: 12, windowSeconds: 3600 };
/** Franquias (ADR-109): 30 lotes de até 60 jogos por hora. */
const FRANCHISE_QUOTA = { limit: 30, windowSeconds: 3600 };
const REQUEST_TIMEOUT_MS = 10000;
const COUNTRY = 'BR';
const DEFAULT_INTERVAL_MS = 1100;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

let storeClient: SteamStorePort | undefined;

/** A loja da Steam não tem chave; o cliente (e seu intervalo) é da instância. */
export function steamStore(): SteamStorePort {
  if (!storeClient) {
    const interval = Number(configured('PRICES_STEAM_INTERVAL_MS'));
    storeClient = new SteamStoreClient({
      baseUrl: resolveStoreEndpoint(configured('STEAM_STORE_URL')),
      country: COUNTRY,
      fetch: (input, init) => fetch(input, init),
      sleep,
      now: () => Date.now(),
      timeoutMs: REQUEST_TIMEOUT_MS,
      minIntervalMs: Number.isFinite(interval) && interval >= 0 ? interval : DEFAULT_INTERVAL_MS,
    });
  }
  return storeClient;
}

export function itadClient(): ItadPort | null {
  const key = configured('ITAD_API_KEY');
  if (!key) {
    return null;
  }
  return new ItadClient({
    apiUrl: resolveItadEndpoint(configured('ITAD_API_URL')),
    key,
    fetch: (input, init) => fetch(input, init),
    sleep,
    timeoutMs: REQUEST_TIMEOUT_MS,
  });
}

export function pricesDeps(admin: AdminClient, token: string, userId: string): RefreshDeps {
  const user = userClient(token);
  const igdb = igdbRawClient(admin);
  return {
    steam: steamStore(),
    itad: itadClient(),
    country: COUNTRY,
    async allow() {
      const { data, error } = await admin.rpc('consume_catalog_quota', {
        p_user_id: userId,
        p_action: 'prices',
        p_limit: QUOTA.limit,
        p_window_seconds: QUOTA.windowSeconds,
      });
      if (error) {
        throw new Error('falha ao conferir a cota');
      }
      return data;
    },
    async targets(scope, force, limit): Promise<TargetBatch> {
      const { data, error } = await user.rpc('prices_refresh_targets', {
        p_scope: scope,
        p_limit: limit,
        p_force: force,
      });
      if (error) {
        throw new Error('falha ao ler a fila de preços');
      }
      return data as unknown as TargetBatch;
    },
    async apply(items: RefreshItem[]) {
      const { error } = await admin.rpc('prices_apply', {
        p_items: items as unknown as Json,
        p_country: COUNTRY,
      });
      if (error) {
        throw new Error('falha ao gravar os preços');
      }
    },
    companies: igdb ? (ids) => companiesForIgdbIds(igdb, ids) : undefined,
    recordHealth(source, ok, code) {
      // Sem chave nem dado pessoal no log; só a fonte e o código estável.
      if (!ok) {
        console.warn(JSON.stringify({ event: 'prices_source_failed', source, code }));
      }
      return Promise.resolve();
    },
  };
}

export function franchiseDeps(admin: AdminClient, token: string, userId: string): FranchiseDeps {
  const user = userClient(token);
  const igdb = igdbRawClient(admin);
  return {
    async allow() {
      const { data, error } = await admin.rpc('consume_catalog_quota', {
        p_user_id: userId,
        p_action: 'franchises',
        p_limit: FRANCHISE_QUOTA.limit,
        p_window_seconds: FRANCHISE_QUOTA.windowSeconds,
      });
      if (error) {
        throw new Error('falha ao conferir a cota');
      }
      return data;
    },
    async targets(limit) {
      const { data, error } = await user.rpc('franchise_refresh_targets', { p_limit: limit });
      if (error) {
        throw new Error('falha ao ler a fila de franquias');
      }
      return data as unknown as FranchiseTargets;
    },
    find: igdb ? (ids) => franchisesForIgdbIds(igdb, ids) : null,
    async apply(items) {
      const { error } = await admin.rpc('franchises_apply', { p_items: items as unknown as Json });
      if (error) {
        throw new Error('falha ao gravar as franquias');
      }
    },
  };
}
