import { FunctionsHttpError, type PostgrestError } from '@supabase/supabase-js';

import { DataFailure, type DataErrorCode, type TrashEntity } from '../../domain/data/types';
import type { DataPort } from '../../domain/ports/data-port';
import type { AppSupabaseClient } from './client';

/** Códigos devolvidos pelas Edge Functions (`{ error }`) que a UI explica. */
const FUNCTION_ERRORS: Partial<Record<string, DataErrorCode>> = {
  rate_limited: 'rate_limited',
  reauthentication_required: 'reauthentication_required',
  reauthentication_failed: 'reauthentication_failed',
  confirmation_mismatch: 'confirmation_mismatch',
};

async function fromFunctionError(error: unknown): Promise<DataFailure> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).json()) as { error?: unknown };
      const code = typeof body.error === 'string' ? FUNCTION_ERRORS[body.error] : undefined;
      return new DataFailure(code ?? 'unknown');
    } catch {
      return new DataFailure('unknown');
    }
  }
  if (error instanceof TypeError) {
    return new DataFailure('network');
  }
  return new DataFailure('unknown');
}

/** Erros das RPCs da lixeira (mensagens fixas do banco, nunca exibidas cruas). */
export function fromRestoreError(error: Partial<PostgrestError>): DataFailure {
  if (error.code === '23505') {
    return new DataFailure('restore_conflict');
  }
  if (error.code === 'P0001' && error.message?.includes('30 dias')) {
    return new DataFailure('trash_expired');
  }
  if (error.code === 'P0001' && error.message?.includes('restaure-o primeiro')) {
    return new DataFailure('restore_parent_first');
  }
  return new DataFailure('unknown');
}

export function createSupabaseDataAdapter(
  client: AppSupabaseClient,
  supabaseUrl: string,
): DataPort {
  return {
    async listTrash() {
      const { data, error } = await client.rpc('list_trash');
      if (error) {
        throw new DataFailure('unknown');
      }
      return data.map((row) => ({
        batchId: row.batch_id,
        deletedAt: row.deleted_at,
        expiresAt: row.expires_at,
        entity: row.entity as TrashEntity,
        gameTitle: row.game_title,
        itemCount: row.item_count,
      }));
    },

    async restoreBatch(batchId) {
      const { data, error } = await client.rpc('restore_trash', { p_batch_id: batchId });
      if (error) {
        throw fromRestoreError(error);
      }
      return data;
    },

    async requestExport() {
      const response = await client.functions.invoke<{
        downloadPath: string;
        expiresAt: string;
      }>('export-data', { method: 'POST', body: {} });
      const error: unknown = response.error;
      const data = response.data;
      if (error || !data) {
        throw await fromFunctionError(error);
      }
      // A função devolve o caminho; o host é o mesmo Supabase que o app usa.
      return { downloadUrl: `${supabaseUrl}${data.downloadPath}`, expiresAt: data.expiresAt };
    },

    async deleteAccount(input) {
      const response = await client.functions.invoke('delete-account', {
        method: 'POST',
        body: input,
      });
      const error: unknown = response.error;
      if (error) {
        throw await fromFunctionError(error);
      }
    },
  };
}
