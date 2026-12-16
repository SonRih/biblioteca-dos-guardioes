/**
 * Procurar no IGDB os jogos da biblioteca importada (ADR-065). Exige JWT; o usuário vem só do
 * token. Em lotes pequenos e sequenciais (limite do IGDB), com cota por usuário e retomada: o
 * estado fica no banco. Ligação por appid/GOG é exata; o resto é sugestão que o dono aceita.
 */
import { CatalogRequestError } from '../_shared/catalog/search.ts';
import { allowedOrigins, corsHeaders, errorResponse, json, readJsonBody } from '../_shared/http.ts';
import { handleLink } from '../_shared/import-link/link.ts';
import { linkDeps } from '../_shared/import-link/runtime.ts';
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
  const body = await readJsonBody(request);
  if (body === undefined) {
    return errorResponse('invalid_request', cors);
  }

  try {
    return json(await handleLink(linkDeps(admin, auth.token, auth.user.id), body), 200, cors);
  } catch (error) {
    if (error instanceof CatalogRequestError) {
      return errorResponse(error.code, cors);
    }
    console.error('import-link falhou', { error: error instanceof Error ? error.name : 'erro' });
    return errorResponse('internal_error', cors);
  }
});
