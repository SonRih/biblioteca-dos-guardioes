/**
 * Exportação dos dados do usuário (ADR-019, doc 05): JSON + CSV num zip,
 * entregue por link assinado de curta duração. O usuário é sempre o do token.
 */
import { zipSync } from 'npm:fflate@0.8.3';

import { buildExportFiles, type ExportDocument } from '../_shared/export-files.ts';
import { allowedOrigins, corsHeaders, errorResponse, json } from '../_shared/http.ts';
import { adminClient, authenticate } from '../_shared/supabase.ts';

const LINK_TTL_SECONDS = 10 * 60;
/** Uma exportação a cada 5 minutos por usuário (consulta pesada). */
const MIN_INTERVAL_MS = 5 * 60 * 1000;
const BUCKET = 'exports';

Deno.serve(async (request) => {
  const cors = corsHeaders(request, allowedOrigins(Deno.env.get('APP_ORIGINS')));
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (request.method !== 'POST') {
    return errorResponse('method_not_allowed', cors);
  }

  const admin = adminClient();
  const auth = await authenticate(request, admin);
  if (!auth) {
    return errorResponse('unauthorized', cors);
  }
  const userId = auth.user.id;

  const since = new Date(Date.now() - MIN_INTERVAL_MS).toISOString();
  const recent = await admin
    .from('data_requests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('type', 'EXPORT')
    .neq('status', 'FAILED')
    .gte('requested_at', since);
  if (recent.error) {
    return errorResponse('internal_error', cors);
  }
  if ((recent.count ?? 0) > 0) {
    return errorResponse('rate_limited', cors);
  }

  const created = await admin
    .from('data_requests')
    .insert({ user_id: userId, type: 'EXPORT', status: 'PROCESSING' })
    .select('id')
    .single();
  if (created.error) {
    return errorResponse('internal_error', cors);
  }
  const requestId = created.data.id;

  try {
    const exported = await admin.rpc('export_user_data', { p_user_id: userId });
    if (exported.error) {
      throw exported.error;
    }
    const archive = zipSync(buildExportFiles(exported.data as unknown as ExportDocument), {
      level: 6,
    });

    const path = `${userId}/${requestId}.zip`;
    const uploaded = await admin.storage
      .from(BUCKET)
      .upload(path, archive, { contentType: 'application/zip', upsert: false });
    if (uploaded.error) {
      throw uploaded.error;
    }

    const signed = await admin.storage
      .from(BUCKET)
      .createSignedUrl(path, LINK_TTL_SECONDS, { download: 'biblioteca-dos-guardioes-dados.zip' });
    if (signed.error) {
      throw signed.error;
    }

    const done = await admin
      .from('data_requests')
      .update({ status: 'DONE', completed_at: new Date().toISOString(), export_path: path })
      .eq('id', requestId);
    if (done.error) {
      throw done.error;
    }

    // Caminho relativo: o host interno do runtime não é o que o navegador acessa.
    const url = new URL(signed.data.signedUrl);
    return json(
      {
        requestId,
        downloadPath: `${url.pathname}${url.search}`,
        expiresAt: new Date(Date.now() + LINK_TTL_SECONDS * 1000).toISOString(),
      },
      200,
      cors,
    );
  } catch (error) {
    console.error('export-data falhou', {
      requestId,
      error: error instanceof Error ? error.name : 'erro',
    });
    await admin
      .from('data_requests')
      .update({ status: 'FAILED', completed_at: new Date().toISOString() })
      .eq('id', requestId);
    return errorResponse('internal_error', cors);
  }
});
