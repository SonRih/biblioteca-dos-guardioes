/**
 * Fiação das Edge Functions do catálogo (ADR-041): liga o caso de uso às
 * implementações reais (IGDB, Vault, RPCs só da service role). O que é de
 * instância (token em memória, limite de taxa) vive no módulo e é reaproveitado
 * entre requisições da mesma instância.
 */
import { connectionStatus, type ConnectionStatus } from './catalog/health.ts';
import type { ImportDeps } from './catalog/import.ts';
import type { CatalogAction, CatalogDeps, CatalogMatch, Dimensions } from './catalog/search.ts';
import type { GameMetadataSource } from './catalog/types.ts';
import {
  IGDB_API_URL,
  IgdbClient,
  resolveEndpoint,
  TWITCH_TOKEN_URL,
  type TokenStore,
} from './igdb/client.ts';
import { RateLimiter } from './igdb/rate-limiter.ts';
import { IgdbMetadataSource } from './igdb/source.ts';
import type { AdminClient } from './supabase.ts';

/** Cotas por usuário (janela de 1 minuto). */
const QUOTAS: Record<CatalogAction, number> = { search: 40, import: 20 };
const QUOTA_WINDOW_SECONDS = 60;
const DIMENSIONS_TTL_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

// Limite do IGDB: 4 requisições por segundo e até 8 abertas.
const limiter = new RateLimiter({
  perSecond: 4,
  maxConcurrent: 8,
  maxWaitMs: 3000,
  now: () => Date.now(),
  sleep,
});

let source: GameMetadataSource | null | undefined;
let igdbClient: IgdbClient | null | undefined;

/**
 * Variável preenchida. Sem valor no .env local, o CLI pode repassar o texto
 * `env(NOME)` sem substituir: isso também conta como ausente.
 */
export function configured(name: string): string | undefined {
  const value = Deno.env.get(name)?.trim();
  return value && !value.startsWith('env(') ? value : undefined;
}

function vaultTokenStore(admin: AdminClient): TokenStore {
  return {
    async load() {
      const { data, error } = await admin.rpc('integration_app_token', { p_source: 'IGDB' });
      const row = data?.[0];
      if (error || !row?.access_token || !row.expires_at) {
        return null;
      }
      return { accessToken: row.access_token, expiresAt: Date.parse(row.expires_at) };
    },
    async save(token) {
      const { error } = await admin.rpc('save_integration_app_token', {
        p_source: 'IGDB',
        p_access_token: token.accessToken,
        p_expires_at: new Date(token.expiresAt).toISOString(),
      });
      if (error) {
        throw new Error('falha ao guardar o token');
      }
    },
  };
}

/** Cliente IGDB da instância; `null` quando as credenciais não existem neste ambiente. */
export function igdbRawClient(admin: AdminClient): IgdbClient | null {
  if (igdbClient !== undefined) {
    return igdbClient;
  }
  const clientId = configured('IGDB_CLIENT_ID');
  const clientSecret = configured('IGDB_CLIENT_SECRET');
  if (!clientId || !clientSecret) {
    igdbClient = null;
    return igdbClient;
  }
  igdbClient = new IgdbClient({
    clientId,
    clientSecret,
    // Vazios em produção; o CI e o E2E apontam para o IGDB simulado.
    apiUrl: resolveEndpoint(configured('IGDB_API_URL'), IGDB_API_URL),
    tokenUrl: resolveEndpoint(configured('IGDB_TOKEN_URL'), TWITCH_TOKEN_URL),
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    sleep,
    limiter,
    tokenStore: vaultTokenStore(admin),
    timeoutMs: REQUEST_TIMEOUT_MS,
  });
  return igdbClient;
}

/** Fonte IGDB da instância; `null` quando as credenciais não existem neste ambiente. */
export function metadataSource(admin: AdminClient): GameMetadataSource | null {
  if (source !== undefined) {
    return source;
  }
  const client = igdbRawClient(admin);
  source = client ? new IgdbMetadataSource(client) : null;
  return source;
}

let dimensionsCache: { value: Dimensions; loadedAt: number } | undefined;

async function loadDimensions(admin: AdminClient): Promise<Dimensions> {
  if (dimensionsCache && Date.now() - dimensionsCache.loadedAt < DIMENSIONS_TTL_MS) {
    return dimensionsCache.value;
  }
  const [platforms, genres] = await Promise.all([
    admin.from('platforms').select('id, igdb_id, name, sort_order, parent_id'),
    admin.from('genres').select('id, igdb_id, name').not('igdb_id', 'is', null).order('name'),
  ]);
  if (platforms.error || genres.error) {
    throw new Error('falha ao ler as dimensões');
  }
  // Ordem de exibição: família, depois a plataforma dentro dela.
  const familyOrder = new Map(platforms.data.map((row) => [row.id, row.sort_order]));
  const family = (row: { parent_id: string | null; sort_order: number }) =>
    (row.parent_id ? familyOrder.get(row.parent_id) : undefined) ?? row.sort_order;
  const ordered = [...platforms.data].sort(
    (a, b) => family(a) - family(b) || a.sort_order - b.sort_order,
  );
  const toMap = (rows: { id: string; igdb_id: number | null; name: string }[]) =>
    new Map(
      rows.flatMap((row) =>
        row.igdb_id === null ? [] : [[row.igdb_id, { id: row.id, name: row.name }] as const],
      ),
    );
  const value = { platforms: toMap(ordered), genres: toMap(genres.data) };
  dimensionsCache = { value, loadedAt: Date.now() };
  return value;
}

export function catalogDeps(admin: AdminClient): CatalogDeps {
  return {
    source: metadataSource(admin),
    cache: {
      async get(key) {
        const { data, error } = await admin.rpc('catalog_cache_get', { p_key: key });
        return error ? null : data;
      },
      async put(key, value, ttlSeconds) {
        await admin.rpc('catalog_cache_put', {
          p_key: key,
          p_payload: value as never,
          p_ttl_seconds: ttlSeconds,
        });
      },
    },
    async allow(userId, action) {
      const { data, error } = await admin.rpc('consume_catalog_quota', {
        p_user_id: userId,
        p_action: action,
        p_limit: QUOTAS[action],
        p_window_seconds: QUOTA_WINDOW_SECONDS,
      });
      if (error) {
        throw new Error('falha ao conferir a cota');
      }
      return data;
    },
    async lookup(userId, externalIds) {
      const matches = new Map<string, CatalogMatch>();
      if (externalIds.length === 0) {
        return matches;
      }
      const { data, error } = await admin.rpc('catalog_lookup', {
        p_user_id: userId,
        p_source: 'IGDB',
        p_external_ids: externalIds,
      });
      if (error) {
        throw new Error('falha ao consultar o catálogo');
      }
      for (const row of data) {
        matches.set(row.external_id, { gameId: row.game_id, userGameId: row.user_game_id });
      }
      return matches;
    },
    dimensions: () => loadDimensions(admin),
    async recordHealth(ok, code) {
      await admin.rpc('record_integration_health', {
        p_source: 'IGDB',
        p_ok: ok,
        ...(code ? { p_code: code } : {}),
      });
    },
    log(event, fields) {
      // Só códigos internos: nunca token, termo buscado ou id de usuário.
      console.warn(JSON.stringify({ event, ...fields }));
    },
  };
}

export function importDeps(admin: AdminClient): ImportDeps {
  const base = catalogDeps(admin);
  return {
    source: base.source,
    allow: (userId, action) => base.allow(userId, action),
    dimensions: () => base.dimensions(),
    recordHealth: (ok, code) => base.recordHealth(ok, code),
    log: (event, fields) => {
      base.log(event, fields);
    },
    async findByRef(userId, externalId) {
      const matches = await base.lookup(userId, [externalId]);
      return matches.get(externalId) ?? null;
    },
    async save(game) {
      const { data, error } = await admin.rpc('catalog_import_game', {
        p_source: game.source,
        p_external_id: game.externalId,
        p_title: game.title,
        p_first_release_precision: game.firstRelease.precision,
        p_genre_ids: game.genreIds,
        p_platform_ids: game.platformIds,
        // Formato que a RPC lê (jsonb_to_recordset com colunas em snake_case).
        p_relations: game.relations.map((relation) => ({
          relation: relation.relation,
          direction: relation.direction,
          external_id: relation.externalId,
        })),
        ...(game.url ? { p_url: game.url } : {}),
        ...(game.firstRelease.date ? { p_first_release_on: game.firstRelease.date } : {}),
        ...(game.coverUrl ? { p_cover_url: game.coverUrl } : {}),
        ...(game.bannerUrl ? { p_banner_url: game.bannerUrl } : {}),
        ...(game.trackingHint ? { p_tracking_hint: game.trackingHint } : {}),
      });
      const row = data?.[0];
      if (error || !row) {
        throw new Error('falha ao gravar no catálogo');
      }
      return { gameId: row.game_id, created: row.created };
    },
  };
}

/** Estado da conexão com o IGDB para Configurações → Saúde das conexões. */
export async function igdbStatus(admin: AdminClient): Promise<ConnectionStatus> {
  const configuredSource = metadataSource(admin) !== null;
  if (!configuredSource) {
    return 'unconfigured';
  }
  const { data, error } = await admin.rpc('integration_health', { p_source: 'IGDB' });
  const row = error ? undefined : data[0];
  return connectionStatus(
    true,
    row ? { lastSuccessAt: row.last_success_at, lastFailureAt: row.last_failure_at } : null,
    Date.now(),
  );
}
