import { useQuery } from '@tanstack/react-query';

import { useDependencies } from '../core/dependencies-context';

export const catalogKeys = {
  external: (term: string, year: number | undefined, link: boolean) =>
    ['external-search', term, year ?? null, link] as const,
  health: ['connections-health'] as const,
};

/**
 * Busca no IGDB pelas Edge Functions (a partir de 2 caracteres). Fonte fora
 * do ar vem como `unavailable` (não é erro); sem novas tentativas automáticas
 * para não estourar a cota.
 */
export function useExternalSearch(
  term: string,
  options: { year?: number; link?: boolean; enabled?: boolean } = {},
) {
  const { catalog } = useDependencies();
  const link = options.link ?? false;
  return useQuery({
    queryKey: catalogKeys.external(term, options.year, link),
    queryFn: () => catalog.searchExternal(term, { year: options.year, link }),
    enabled: term.length >= 2 && (options.enabled ?? true),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useConnectionsHealth() {
  const { catalog } = useDependencies();
  return useQuery({
    queryKey: catalogKeys.health,
    queryFn: () => catalog.connectionsHealth(),
    retry: false,
  });
}
