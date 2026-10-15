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
  | 'not_found'
  | 'rate_limited'
  | 'internal_error';

const STATUS: Record<ErrorCode, number> = {
  method_not_allowed: 405,
  unauthorized: 401,
  reauthentication_required: 401,
  reauthentication_failed: 401,
  confirmation_mismatch: 400,
  invalid_request: 400,
  not_found: 404,
  rate_limited: 429,
  internal_error: 500,
};

export function errorResponse(code: ErrorCode, headers: Record<string, string> = {}): Response {
  return json({ error: code }, STATUS[code], headers);
}

/** Corpos acima disso são recusados antes do parse (pedidos do app são pequenos). */
export const MAX_JSON_BODY_BYTES = 16 * 1024;

/** Corpo JSON da requisição; `undefined` se grande demais ou inválido. */
export async function readJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_JSON_BODY_BYTES) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
