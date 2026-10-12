/**
 * Caminho interno seguro para redirecionar depois do login. Aceita só caminhos
 * relativos à aplicação ("/biblioteca?x=1"); rejeita URLs absolutas, "//host" e
 * barras invertidas, que viram redirecionamento aberto.
 */
export function safeRedirectPath(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  return value;
}
