/** Sem `matchMedia` (testes) ou com movimento reduzido, tudo já aparece no estado final. */
export function motionAllowed(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
