import type { AppSupabaseClient } from '../supabase/client';
import type { PullPage } from './engine';

interface PullPayload {
  cursor: number;
  has_more: boolean;
  rows: { t: string; r: Record<string, unknown>; seq: number }[];
}

/** Pull incremental (`sync_pull`): só o próprio usuário, pela RLS e por `auth.uid()`. */
export function createSupabasePull(client: AppSupabaseClient) {
  return async (cursor: number, limit: number): Promise<PullPage> => {
    const { data, error } = await client.rpc('sync_pull', {
      p_cursor: cursor,
      p_limit: limit,
      // XP e medalhas são relidos pelas próprias leituras (com cache), não pelo pull.
      p_with_progress: false,
    });
    if (error) {
      throw error;
    }
    const payload = data as unknown as PullPayload;
    return { rows: payload.rows, cursor: payload.cursor, hasMore: payload.has_more };
  };
}
