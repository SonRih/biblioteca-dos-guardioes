/**
 * Respostas HTTP das Edge Functions. Erros são códigos estáveis em PT-BR-neutro
 * (`{ error: 'reauthentication_required' }`), sem detalhes internos (doc 05).
 */

/** Origens do app que podem chamar as funções pelo navegador. */
export function allowedOrigins(env: string | undefined): string[] {
  const raw = env ?? 'http://127.0.0.1:3000,http://localhost:3000';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function corsHeaders(request: Request, origins: string[]): Record<string, string> {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = {
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    vary: 'origin',
  };
  if (origin && origins.includes(origin)) {
    headers['access-control-allow-origin'] = origin;
  }
  return headers;
}

export function json(
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

export type ErrorCode =
  | 'method_not_allowed'
  | 'unauthorized'
  | 'reauthentication_required'
  | 'reauthentication_failed'
  | 'confirmation_mismatch'
  | 'invalid_request'
  | 'rate_limited'
  | 'internal_error';

const STATUS: Record<ErrorCode, number> = {
  method_not_allowed: 405,
  unauthorized: 401,
  reauthentication_required: 401,
  reauthentication_failed: 401,
  confirmation_mismatch: 400,
  invalid_request: 400,
  rate_limited: 429,
  internal_error: 500,
};

export function errorResponse(code: ErrorCode, headers: Record<string, string> = {}): Response {
  return json({ error: code }, STATUS[code], headers);
}
