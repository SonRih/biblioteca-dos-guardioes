import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FranchiseGameRef } from '../../domain/stats/franchises';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

export function useFranchises() {
  const { stats } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['franchises', userId],
    queryFn: () => stats.franchises(),
    staleTime: 5 * 60_000,
  });
}

/** Os jogos de uma franquia, com detalhes. A chave fica sob a das franquias: atualizam juntas. */
export function useFranchiseGames(franchiseId: string) {
  const { stats } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['franchises', userId, 'jogos', franchiseId],
    queryFn: () => stats.franchiseGames(franchiseId),
    staleTime: 5 * 60_000,
  });
}

/** Ajustes da própria pessoa numa franquia (ADR-113). */
export function useFranchiseEdits(franchiseId: string) {
  const { stats } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const options = {
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível mudar a franquia.',
        description: 'Nada mudou.',
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['franchises', userId] }),
  };
  const setGame = useMutation({
    mutationFn: ({ game, inside }: { game: FranchiseGameRef; title: string; inside: boolean }) =>
      stats.setFranchiseGame(franchiseId, game, inside),
    onSuccess: (_result, { game, title, inside }) => {
      toast.show({
        tone: 'success',
        title: inside ? `${title} está na franquia.` : `${title} saiu da franquia.`,
        ...(!inside && {
          description: 'Ele continua na sua biblioteca e no catálogo.',
          action: {
            label: 'Desfazer',
            onAction: async () => {
              await stats.setFranchiseGame(franchiseId, game, true);
              await options.onSettled();
            },
          },
        }),
      });
    },
    ...options,
  });
  const reset = useMutation({ mutationFn: () => stats.resetFranchise(franchiseId), ...options });
  return { setGame, reset };
}
