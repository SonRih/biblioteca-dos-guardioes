import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useDependencies } from '../core/dependencies-context';

export const libraryKeys = {
  platforms: ['platforms'] as const,
  genres: ['genres'] as const,
  search: (query: string) => ['game-search', query] as const,
};

/** Dimensões do catálogo mudam raramente: cache longo. */
export function usePlatforms() {
  const { library } = useDependencies();
  return useQuery({
    queryKey: libraryKeys.platforms,
    queryFn: () => library.listPlatforms(),
    staleTime: 60 * 60 * 1000,
  });
}

export function useGenres() {
  const { library } = useDependencies();
  return useQuery({
    queryKey: libraryKeys.genres,
    queryFn: () => library.listGenres(),
    staleTime: 60 * 60 * 1000,
  });
}

function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return debounced;
}

/** Busca no catálogo e nos jogos manuais visíveis (a partir de 2 caracteres). */
export function useGameSearch(query: string) {
  const { library } = useDependencies();
  const term = useDebounced(query.trim(), 300);
  return {
    term,
    ...useQuery({
      queryKey: libraryKeys.search(term),
      queryFn: () => library.searchGames(term),
      enabled: term.length >= 2,
      staleTime: 30_000,
    }),
  };
}
