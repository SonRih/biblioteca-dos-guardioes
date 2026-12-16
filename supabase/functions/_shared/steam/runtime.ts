/**
 * Fiação da sincronização com a Steam (ADR-064). As RPCs do dono rodam com o JWT do usuário
 * (auth.uid() vem do token); só a ligação ao catálogo e a saúde usam a service role.
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.117.3';

import { configured, igdbRawClient } from '../catalog-runtime.ts';
import type { Database, Json } from '../database.types.ts';
import type { AdminClient } from '../supabase.ts';
import { resolveSteamEndpoint, SteamClient, type SteamPort } from './client.ts';
import type { SteamSyncDeps } from './sync.ts';

/** Cota por usuário: 6 leituras a cada 10 minutos (a Steam limita a 100 000 chamadas por dia no total). */
const QUOTA = { limit: 6, windowSeconds: 600 };
const REQUEST_TIMEOUT_MS = 10000;
const IGDB_STEAM_SOURCE = 1;
const LINK_CHUNK = 100;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export function steamClient(): SteamPort | null {
  const key = configured('STEAM_WEB_API_KEY');
  if (!key) {
    return null;
  }
  return new SteamClient({
    apiUrl: resolveSteamEndpoint(configured('STEAM_API_URL')),
    key,
    fetch: (input, init) => fetch(input, init),
    sleep,
    timeoutMs: REQUEST_TIMEOUT_MS,
  });
}

/** Há chave neste ambiente? (saúde das conexões) */
export const steamConfigured = () => configured('STEAM_WEB_API_KEY') !== undefined;

export function userClient(token: string): SupabaseClient<Database> {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  return createClient<Database>(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { authorization: `Bearer ${token}` } },
  });
}

/** appid da Steam → id do jogo no IGDB (`external_games`, fonte 1 = Steam). */
async function igdbIdsForApps(admin: AdminClient, appids: string[]): Promise<Map<string, string>> {
  const client = igdbRawClient(admin);
  const found = new Map<string, string>();
  if (!client) {
    return found;
  }
  for (let start = 0; start < appids.length; start += 500) {
    const chunk = appids.slice(start, start + 500);
    const list = chunk.map((id) => `"${id}"`).join(',');
    const rows = await client.query(
      'external_games',
      `fields uid,game; where external_game_source = ${String(IGDB_STEAM_SOURCE)} & uid = (${list}); limit 500;`,
    );
    if (!Array.isArray(rows)) {
      continue;
    }
    for (const row of rows) {
      const item = row as { uid?: unknown; game?: unknown };
      if (typeof item.uid === 'string' && typeof item.game === 'number') {
        found.set(item.uid, String(item.game));
      }
    }
  }
  return found;
}

export function steamDeps(admin: AdminClient, token: string, userId: string): SteamSyncDeps {
  const user = userClient(token);
  return {
    steam: steamClient(),
    async allow() {
      const { data, error } = await admin.rpc('consume_catalog_quota', {
        p_user_id: userId,
        p_action: 'steam',
        p_limit: QUOTA.limit,
        p_window_seconds: QUOTA.windowSeconds,
      });
      if (error) {
        throw new Error('falha ao conferir a cota');
      }
      return data;
    },
    async account() {
      const { data, error } = await user
        .from('integration_accounts')
        .select('id, external_account_id, status')
        .eq('source', 'STEAM')
        .maybeSingle();
      if (error) {
        throw new Error('falha ao ler a conta');
      }
      return data && data.status !== 'DISCONNECTED'
        ? { id: data.id, steamId: data.external_account_id }
        : null;
    },
    async connect(steamId) {
      const { data, error } = await user.rpc('integration_upsert_account', {
        p_source: 'STEAM',
        p_external_account_id: steamId,
        p_display_name: 'Steam',
      });
      if (error) {
        throw new Error('falha ao conectar');
      }
      return { id: data.id };
    },
    async recordError(accountId, code) {
      await user.rpc('integration_record_error', { p_account_id: accountId, p_code: code });
    },
    async stage(accountId, entries) {
      const { data, error } = await user.rpc('import_stage_entries', {
        p_account_id: accountId,
        p_entries: entries as unknown as Json,
      });
      if (error) {
        throw new Error('falha ao gravar a biblioteca');
      }
      return data;
    },
    async linkCatalog(appids) {
      try {
        const bridge = await igdbIdsForApps(admin, appids);
        if (bridge.size === 0) {
          return;
        }
        const igdbIds = [...new Set(bridge.values())];
        const byIgdb = new Map<string, string>();
        for (let start = 0; start < igdbIds.length; start += LINK_CHUNK) {
          const { data } = await admin.rpc('catalog_lookup', {
            p_user_id: userId,
            p_source: 'IGDB',
            p_external_ids: igdbIds.slice(start, start + LINK_CHUNK),
          });
          for (const row of data ?? []) {
            byIgdb.set(row.external_id, row.game_id);
          }
        }
        const pairs = [...bridge.entries()].flatMap(([appid, igdbId]) => {
          const gameId = byIgdb.get(igdbId);
          return gameId ? [{ game_id: gameId, external_id: appid }] : [];
        });
        for (let start = 0; start < pairs.length; start += 200) {
          await admin.rpc('catalog_link_external_refs', {
            p_source: 'STEAM',
            p_pairs: pairs.slice(start, start + 200) as unknown as Json,
          });
        }
      } catch {
        // O IGDB é opcional (ADR-017): sem ele, os jogos ficam como sugestão ou "sem par".
        console.warn(JSON.stringify({ event: 'steam_link_skipped' }));
      }
    },
    async recordHealth(ok, code) {
      await admin.rpc('record_integration_health', {
        p_source: 'STEAM',
        p_ok: ok,
        ...(code ? { p_code: code } : {}),
      });
    },
  };
}
