import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

export type AppSupabaseClient = SupabaseClient<Database>;

export interface SupabaseConfig {
  url: string;
  /** Publishable key (nunca a secret/service role, ADR-030). */
  publishableKey: string;
}

/**
 * Cliente do navegador. PKCE: os links de e-mail e o retorno do OAuth trazem um
 * `code` trocado pela sessão neste mesmo navegador (detectSessionInUrl).
 */
export function createSupabaseBrowserClient(config: SupabaseConfig): AppSupabaseClient {
  return createClient<Database>(config.url, config.publishableKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Cliente sem sessão: enxerga só o que um visitante anônimo enxerga (papel
 * `anon` na RLS). Usado na pré-visualização "como visitante". Nunca persiste
 * nem lê a sessão do app (armazenamento separado).
 */
export function createSupabaseAnonymousClient(config: SupabaseConfig): AppSupabaseClient {
  return createClient<Database>(config.url, config.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'bdg-anonymous-preview',
    },
  });
}
