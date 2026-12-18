import { useQuery } from '@tanstack/react-query';

import { searchVariants } from '../../domain/catalog/search-variants';
import { useDependencies } from '../core/dependencies-context';

export const catalogKeys = {
  external: (term: string, year: number | undefined, link: boolean, broad: boolean) =>
    ['external-search', term, year ?? null, link, broad] as const,
  health: ['connections-health'] as const,
};

/**
 * Busca no IGDB pelas Edge Functions (a partir de 2 caracteres). Fonte fora
 * do ar vem como `unavailable` (não é erro); sem novas tentativas automáticas
 * para não estourar a cota.
 */
export function useExternalSearch(
  term: string,
  options: { year?: number; link?: boolean; enabled?: boolean; broad?: boolean } = {},
) {
  const { catalog } = useDependencies();
  const link = options.link ?? false;
  const broad = options.broad ?? false;
  return useQuery({
    queryKey: catalogKeys.external(term, options.year, link, broad),
    queryFn: async () => {
      const search = (text: string) => catalog.searchExternal(text, { year: options.year, link });
      if (!broad) {
        return search(term);
      }
      // Busca ampla: variações só quando a anterior não achou nada (no máximo 4 chamadas).
      let last = await search(term);
      for (const variant of searchVariants(term).slice(1)) {
        if (last.status !== 'ok' || last.results.length > 0) {
          break;
        }
        last = await search(variant);
      }
      return last;
    },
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
