/**
 * Expurgo diário (ADR-019): o que passou de 30 dias na lixeira sai de vez,
 * inclusive os arquivos (pela Storage API, nunca por SQL direto); exportações
 * com mais de 24 h são apagadas. Chamado pelo pg_cron (pg_net) com o segredo
 * `x-purge-secret`; sem JWT (verify_jwt = false), por isso o segredo é obrigatório.
 */
import { safeEqual } from '../_shared/auth.ts';
import { errorResponse, json } from '../_shared/http.ts';
import { adminClient, removeObjects } from '../_shared/supabase.ts';

function configuredSecret(): string | null {
  const secret = Deno.env.get('PURGE_TRASH_SECRET') ?? '';
  // Falha fechada: sem segredo (ou com env() não resolvido), ninguém chama.
  if (secret.length < 32 || secret.startsWith('env(')) {
    return null;
  }
  return secret;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return errorResponse('method_not_allowed');
  }
  const secret = configuredSecret();
  const provided = request.headers.get('x-purge-secret') ?? '';
  if (!secret || !safeEqual(provided, secret)) {
    return errorResponse('unauthorized');
  }

  const admin = adminClient();
  try {
    const objects = await admin.rpc('list_expired_trash_objects');
    if (objects.error) {
      throw objects.error;
    }
    const byBucket = new Map<string, string[]>();
    for (const { bucket, path } of objects.data) {
      byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), path]);
    }
    for (const [bucket, paths] of byBucket) {
      await removeObjects(admin, bucket, paths);
    }

    // Só depois de apagar os arquivos: se algo falhar acima, as linhas ficam para amanhã.
    const purged = await admin.rpc('purge_expired_trash');
    if (purged.error) {
      throw purged.error;
    }

    const exportsDue = await admin.rpc('list_expired_exports');
    if (exportsDue.error) {
      throw exportsDue.error;
    }
    await removeObjects(
      admin,
      'exports',
      exportsDue.data.map((row) => row.path),
    );
    const cleared = await admin.rpc('clear_export_paths', {
      p_request_ids: exportsDue.data.map((row) => row.request_id),
    });
    if (cleared.error) {
      throw cleared.error;
    }

    return json(
      {
        purgedRows: purged.data,
        removedObjects: objects.data.length,
        expiredExports: cleared.data,
      },
      200,
    );
  } catch (error) {
    console.error('purge-trash falhou', { error: error instanceof Error ? error.name : 'erro' });
    return errorResponse('internal_error');
  }
});
