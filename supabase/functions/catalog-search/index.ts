/**
 * Busca de jogos na fonte externa (IGDB, ADR-041). Exige JWT; o usuário vem
 * só do token. Fonte fora do ar, sem credencial ou no limite → 200 com
 * `status: 'unavailable'`: o app segue com catálogo e cadastro manual.
 */
import { catalogDeps } from '../_shared/catalog-runtime.ts';
import { CatalogRequestError, searchCatalog } from '../_shared/catalog/search.ts';
import { allowedOrigins, corsHeaders, errorResponse, json, readJsonBody } from '../_shared/http.ts';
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
    return json(await searchCatalog(catalogDeps(admin), auth.user.id, body), 200, cors);
  } catch (error) {
    if (error instanceof CatalogRequestError) {
      return errorResponse(error.code, cors);
    }
    console.error('catalog-search falhou', { error: error instanceof Error ? error.name : 'erro' });
    return errorResponse('internal_error', cors);
  }
});
