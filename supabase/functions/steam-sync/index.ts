/**
 * Conexão e leitura da biblioteca Steam (ADR-064). Exige JWT; o usuário vem só do token.
 * Sem senha da Steam: só SteamID64 ou link do perfil, e a Steam Web API pública.
 * Falhas esperadas voltam em 200 com `status: 'error'` e um código estável.
 */
import { allowedOrigins, corsHeaders, errorResponse, json, readJsonBody } from '../_shared/http.ts';
import { steamDeps } from '../_shared/steam/runtime.ts';
import { connectSteam, SteamRequestError, syncSteam } from '../_shared/steam/sync.ts';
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
  const input =
    typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null;
  const action = input?.action;
  if (action !== 'connect' && action !== 'sync') {
    return errorResponse('invalid_request', cors);
  }

  try {
    const deps = steamDeps(admin, auth.token, auth.user.id);
    const result =
      action === 'connect' ? await connectSteam(deps, input?.profile) : await syncSteam(deps);
    return json({ status: 'ok', ...result }, 200, cors);
  } catch (error) {
    if (error instanceof SteamRequestError) {
      return json({ status: 'error', code: error.code }, 200, cors);
    }
    console.error('steam-sync falhou', { error: error instanceof Error ? error.name : 'erro' });
    return errorResponse('internal_error', cors);
  }
});
