import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.117.3';

import { bearerToken } from './auth.ts';
import type { Database } from './database.types.ts';

export type AdminClient = SupabaseClient<Database>;

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`variável de ambiente ausente: ${name}`);
  }
  return value;
}

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } } as const;

/** Service role: só dentro das Edge Functions (ADR-030). Nunca devolver dados de outro usuário. */
export function adminClient(): AdminClient {
  return createClient<Database>(
    required('SUPABASE_URL'),
    required('SUPABASE_SERVICE_ROLE_KEY'),
    NO_SESSION,
  );
}

/** Cliente sem privilégios, para conferir a senha na reautenticação. */
export function anonClient(): SupabaseClient<Database> {
  return createClient<Database>(
    required('SUPABASE_URL'),
    required('SUPABASE_ANON_KEY'),
    NO_SESSION,
  );
}

/**
 * Usuário do token. O gateway já valida o JWT (verify_jwt); aqui o Auth confirma
 * que o usuário ainda existe. O id vem só daqui, nunca do corpo da requisição.
 */
export async function authenticate(
  request: Request,
  admin: AdminClient,
): Promise<{ user: User; token: string } | null> {
  const token = bearerToken(request);
  if (!token) {
    return null;
  }
  const { data, error } = await admin.auth.getUser(token);
  if (error) {
    return null;
  }
  return { user: data.user, token };
}

/** Todos os objetos sob `{prefix}/` num bucket (percorre subpastas). */
export async function listAllObjects(
  admin: AdminClient,
  bucket: string,
  prefix: string,
): Promise<string[]> {
  const paths: string[] = [];
  const pending = [prefix];
  while (pending.length > 0) {
    const folder = pending.pop() ?? '';
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin.storage
        .from(bucket)
        .list(folder, { limit: 1000, offset });
      if (error) {
        throw error;
      }
      for (const entry of data) {
        const path = `${folder}/${entry.name}`;
        // Pastas não têm id na listagem do Storage.
        if (entry.id === null) {
          pending.push(path);
        } else {
          paths.push(path);
        }
      }
      if (data.length < 1000) {
        break;
      }
    }
  }
  return paths;
}

/** Remove objetos pela Storage API (nunca por SQL direto), em lotes. */
export async function removeObjects(
  admin: AdminClient,
  bucket: string,
  paths: string[],
): Promise<void> {
  for (let index = 0; index < paths.length; index += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(index, index + 100));
    if (error) {
      throw error;
    }
  }
}
