/** Utilitários de autenticação sem dependências (testados com Vitest). */

/** Token do cabeçalho `Authorization: Bearer <jwt>`. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  // String vazia (só espaços) é tratada como ausente por quem chama.
  return match?.[1]?.trim() ?? null;
}

/** Payload de um JWT já validado pelo Auth (aqui só decodificado, nunca confiado sozinho). */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) {
    return null;
  }
  try {
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const parsed: unknown = JSON.parse(atob(padded));
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Login recente: o claim `amr` traz o instante (Unix, segundos) de cada
 * autenticação da sessão. Vale o mais recente.
 */
export function isRecentLogin(
  payload: Record<string, unknown> | null,
  nowSeconds: number,
  maxAgeSeconds: number,
): boolean {
  const amr = payload?.amr;
  if (!Array.isArray(amr)) {
    return false;
  }
  const latest = Math.max(
    ...amr.map((entry: unknown) => {
      const timestamp = (entry as { timestamp?: unknown } | null)?.timestamp;
      return typeof timestamp === 'number' ? timestamp : 0;
    }),
    0,
  );
  return latest > 0 && nowSeconds - latest <= maxAgeSeconds;
}

/** Comparação em tempo constante (segredo do expurgo). */
export function safeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    diff |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return diff === 0;
}
