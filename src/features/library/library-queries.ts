import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { searchVariants } from '../../domain/catalog/search-variants';
import { uuidv7 } from '../../shared/id';
import { useToast } from '../../shared/ui/toast-context';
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
export function useGameSearch(query: string, options: { broad?: boolean } = {}) {
  const { library } = useDependencies();
  const broad = options.broad ?? false;
  const term = useDebounced(query.trim(), 300);
  return {
    term,
    ...useQuery({
      queryKey: [...libraryKeys.search(term), broad],
      queryFn: async () => {
        let found = await library.searchGames(term);
        if (broad) {
          // Busca ampla (14.1B): tenta variações simples quando nada foi achado.
          for (const variant of searchVariants(term).slice(1)) {
            if (found.length > 0) break;
            found = await library.searchGames(variant);
          }
        }
        return found;
      },
      enabled: term.length >= 2,
      staleTime: 30_000,
    }),
  };
}

/**
 * Cria a plataforma personalizada do usuário (ou devolve a que já existe com o mesmo nome) e
 * atualiza a lista. Só online (ADR-067).
 */
export function useCreateCustomPlatform() {
  const { library } = useDependencies();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (name: string) => library.createCustomPlatform(uuidv7(), name),
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível criar a plataforma.',
        description: 'Confira a conexão e tente de novo.',
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: libraryKeys.platforms }),
  });
}
