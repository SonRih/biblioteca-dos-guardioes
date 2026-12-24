import { useSyncExternalStore } from 'react';

const QUERY = '(min-width: 64rem)';

const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : null;

function subscribe(onChange: () => void) {
  const list = media();
  list?.addEventListener('change', onChange);
  return () => {
    list?.removeEventListener('change', onChange);
  };
}

/** A partir de 1024 px (breakpoint `lg`) o menu fica no topo; abaixo, na barra de baixo. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? true,
    () => true,
  );
}
