/**
 * Atualiza preços e dados de loja dos jogos DA BIBLIOTECA e DA WISHLIST de quem pede (ADR-069).
 * Exige JWT; o usuário vem só do token. No máximo 1x por dia por jogo (1 h com `force`), em lotes
 * pequenos com retomada: a tela chama de novo enquanto `remaining` > 0. Falhas esperadas voltam
 * em 200 com `status: 'error'` e um código estável. O escopo `franchises` busca só as franquias (ADR-109).
 */
import { SourceUnavailable } from '../_shared/catalog/types.ts';
import { allowedOrigins, corsHeaders, errorResponse, json, readJsonBody } from '../_shared/http.ts';
import { refreshFranchises } from '../_shared/prices/franchises.ts';
import { franchiseDeps, pricesDeps } from '../_shared/prices/runtime.ts';
import { RefreshError, refreshPrices, type RefreshScope } from '../_shared/prices/refresh.ts';
import { adminClient, authenticate } from '../_shared/supabase.ts';

const SCOPES: readonly RefreshScope[] = ['wishlist', 'library', 'all'];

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
  const scope = input?.scope ?? 'all';
  const force = input?.force ?? false;
  if (
    typeof scope !== 'string' ||
    (scope !== 'franchises' && !SCOPES.includes(scope as RefreshScope)) ||
    typeof force !== 'boolean'
  ) {
    return errorResponse('invalid_request', cors);
  }

  try {
    const result =
      scope === 'franchises'
        ? await refreshFranchises(franchiseDeps(admin, auth.token, auth.user.id))
        : await refreshPrices(
            pricesDeps(admin, auth.token, auth.user.id),
            scope as RefreshScope,
            force,
          );
    return json({ status: 'ok', ...result }, 200, cors);
  } catch (error) {
    if (error instanceof RefreshError) {
      return json({ status: 'error', code: error.code }, 200, cors);
    }
    if (error instanceof SourceUnavailable) {
      console.warn(JSON.stringify({ event: 'franchises_source_failed', code: error.code }));
      return json({ status: 'error', code: 'source_unavailable' }, 200, cors);
    }
    console.error('prices-refresh falhou', {
      scope,
      error: error instanceof Error ? error.message : 'erro',
    });
    return errorResponse('internal_error', cors);
  }
});
