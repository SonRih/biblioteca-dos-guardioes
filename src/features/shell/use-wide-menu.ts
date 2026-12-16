import { useSyncExternalStore } from 'react';

/** `lg` do Tailwind: a partir daqui o menu mostra todos os itens em linha (Fase 11.1A). */
export const WIDE_MENU_QUERY = '(min-width: 1024px)';

function subscribe(listener: () => void): () => void {
  if (typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  const query = window.matchMedia(WIDE_MENU_QUERY);
  query.addEventListener('change', listener);
  return () => {
    query.removeEventListener('change', listener);
  };
}

/** Sem `matchMedia` (testes), vale o menu curto com "Mais". */
export function useWideMenu(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => typeof window.matchMedia === 'function' && window.matchMedia(WIDE_MENU_QUERY).matches,
    () => false,
  );
}
