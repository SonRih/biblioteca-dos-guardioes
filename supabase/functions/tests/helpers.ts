import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '../_shared/database.types.ts';

interface LocalEnv {
  url: string;
  anonKey: string;
  serviceKey: string;
  purgeSecret: string;
}

let cached: LocalEnv | undefined;

/** URL e chaves do Supabase local (`supabase status`) e o segredo do expurgo (supabase/.env). */
export function localEnv(): LocalEnv {
  if (cached) {
    return cached;
  }
  const output = execSync('pnpm exec supabase status -o json', { encoding: 'utf8' });
  const status = JSON.parse(output.slice(output.indexOf('{'))) as Record<string, string>;
  const dotenv = readFileSync('supabase/.env', 'utf8');
  // Como o CLI, vale a última definição da variável.
  const purgeSecret = [...dotenv.matchAll(/^PURGE_TRASH_SECRET=(.*)$/gm)].at(-1)?.[1]?.trim() ?? '';
  const url = status.API_URL;
  const anonKey = status.ANON_KEY;
  const serviceKey = status.SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) {
    throw new Error('Supabase local não está rodando (pnpm exec supabase start).');
  }
  cached = { url, anonKey, serviceKey, purgeSecret };
  return cached;
}

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export function admin(): SupabaseClient<Database> {
  const env = localEnv();
  return createClient<Database>(env.url, env.serviceKey, NO_SESSION);
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  username: string;
  token: string;
  client: SupabaseClient<Database>;
}

/** Cria um usuário confirmado (admin API) e faz login. */
export async function createUser(prefix: string): Promise<TestUser> {
  const env = localEnv();
  const suffix = randomUUID().slice(0, 8);
  const email = `${prefix}-${suffix}@integracao.local`;
  const username = `${prefix}_${suffix}`.slice(0, 30);
  const password = 'senha1234';
  const created = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, display_name: prefix },
  });
  if (created.error) {
    throw created.error;
  }
  const client = createClient<Database>(env.url, env.anonKey, NO_SESSION);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) {
    throw session.error;
  }
  return {
    id: created.data.user.id,
    email,
    password,
    username,
    token: session.data.session.access_token,
    client,
  };
}

export async function callFunction(
  name: string,
  options: { token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; body: Record<string, unknown> }> {
  const env = localEnv();
  const response = await fetch(`${env.url}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: env.anonKey,
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    body: JSON.stringify(options.body ?? {}),
  });
  const text = await response.text();
  return { status: response.status, body: parseJson(text) };
}

function parseJson(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: text };
  }
}

/** WebP 1×1 válido, para uploads de teste. */
export const TINY_WEBP = Buffer.from(
  'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA',
  'base64',
);
