import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { rewardsKey } from '../progress/use-progress';
import { useToast } from '../../shared/ui/toast-context';

export const retrospectiveKey = (userId: string, year: number) =>
  ['retrospective', userId, year] as const;

/** Retrospectiva do ano (ADR-087). Sem cache offline: as capturas vêm com URL de 1 h. */
export function useRetrospective(year: number) {
  const { stats } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: retrospectiveKey(userId, year),
    queryFn: () => stats.retrospective(year),
    staleTime: 5 * 60_000,
  });
}

/** Resgata o presente do ano: o banco decide janela, elegibilidade e itens. */
export function useClaimYearGift(year: number) {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: () => progress.claimYearGift(year),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: retrospectiveKey(userId, year) }),
        queryClient.invalidateQueries({ queryKey: rewardsKey(userId) }),
      ]);
    },
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível abrir o presente.',
        description: 'Confira a conexão e tente de novo.',
      });
    },
  });
}
