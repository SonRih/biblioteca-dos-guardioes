/**
 * Saúde das conexões (ADR-017 item 8, ADR-041): disponível, sem credencial ou
 * instável. Exige JWT. Nada técnico sai daqui (sem códigos, instantes ou
 * mensagens do provedor). Não chama a fonte: lê o último resultado registrado.
 */
import { igdbStatus } from '../_shared/catalog-runtime.ts';
import { allowedOrigins, corsHeaders, errorResponse, json } from '../_shared/http.ts';
import { adminClient, authenticate } from '../_shared/supabase.ts';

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

  try {
    return json({ connections: [{ source: 'IGDB', status: await igdbStatus(admin) }] }, 200, cors);
  } catch (error) {
    console.error('connections-health falhou', {
      error: error instanceof Error ? error.name : 'erro',
    });
    return errorResponse('internal_error', cors);
  }
});
