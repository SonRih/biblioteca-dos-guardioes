import { useCallback, useEffect, useState } from 'react';

/**
 * Janela incremental para listas longas (Fase 14.3C, ADR-077): mostra `step` itens e mais `step` quando
 * o fim da lista aparece na tela (ou no botão "Mostrar mais"). Volta ao começo quando `resetKey`
 * muda (outro filtro, outra busca). Sem IntersectionObserver (testes, navegador antigo), só o botão.
 */
export function useWindow(total: number, step: number, resetKey: string) {
  const [state, setState] = useState({ key: resetKey, count: step });
  const current = state.key === resetKey ? state.count : step;
  if (state.key !== resetKey) {
    setState({ key: resetKey, count: step });
  }
  const more = useCallback(() => {
    setState((previous) => ({
      key: resetKey,
      count: (previous.key === resetKey ? previous.count : step) + step,
    }));
  }, [resetKey, step]);
  // Ref de callback: o elemento do fim da lista, observado enquanto houver mais para mostrar.
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);
  const hasMore = total > current;
  useEffect(() => {
    if (!hasMore || !sentinel || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) more();
      },
      { rootMargin: '600px' },
    );
    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [hasMore, more, sentinel]);
  return { count: Math.min(current, total), hasMore, more, watchEnd: setSentinel };
}
