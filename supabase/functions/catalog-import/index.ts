/**
 * Importa um jogo do IGDB para o catálogo, sob demanda (ADR-011 item 7,
 * ADR-041). Exige JWT; o usuário vem só do token. O catálogo é escrito pela
 * service role numa RPC atômica e idempotente pela referência externa. Não
 * mexe na biblioteca: adicionar continua sendo add_to_library, pelo usuário.
 */
import { importDeps } from '../_shared/catalog-runtime.ts';
import { importCatalogGame } from '../_shared/catalog/import.ts';
import { CatalogRequestError } from '../_shared/catalog/search.ts';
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
    return json(await importCatalogGame(importDeps(admin), auth.user.id, body), 200, cors);
  } catch (error) {
    if (error instanceof CatalogRequestError) {
      return errorResponse(error.code, cors);
    }
    console.error('catalog-import falhou', { error: error instanceof Error ? error.name : 'erro' });
    return errorResponse('internal_error', cors);
  }
});
