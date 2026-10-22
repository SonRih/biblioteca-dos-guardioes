import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PurchaseInput } from '../../domain/purchases/purchases';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

const purchasesRoot = (userId: string) => ['purchases', userId] as const;

/** Compras do jogo (só do próprio usuário, ADR-053). */
export function useGamePurchases(userGameId: string) {
  const { purchases } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...purchasesRoot(userId), 'game', userGameId],
    queryFn: () => purchases.listForGame(userGameId),
  });
}

/** Jogos com compra, para o filtro "Sem preço informado". */
export function usePricedGameIds(enabled: boolean) {
  const { purchases } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...purchasesRoot(userId), 'priced'],
    queryFn: async () => new Set(await purchases.listPricedGameIds()),
    enabled,
  });
}

export function useCostStats(period: { from: string; to: string } | null) {
  const { purchases } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...purchasesRoot(userId), 'stats', period?.from ?? null, period?.to ?? null],
    queryFn: () => purchases.costStats(period),
  });
}

/** Salvar e remover (com "Desfazer" pelo lote da lixeira). */
export function usePurchaseMutations(userGameId: string) {
  const { purchases, data } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const refresh = () => queryClient.invalidateQueries({ queryKey: purchasesRoot(userId) });

  const save = useMutation({
    mutationFn: (variables: { purchaseId: string; input: PurchaseInput; isNew: boolean }) =>
      purchases.save(variables.purchaseId, userGameId, variables.input, variables.isNew),
    onSuccess: (_result, { isNew }) => {
      toast.show({ tone: 'success', title: isNew ? 'Compra registrada.' : 'Compra salva.' });
    },
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível salvar a compra.',
        description: 'Confira o valor e tente de novo.',
      });
    },
    onSettled: refresh,
  });

  const trash = useMutation({
    mutationFn: (purchaseId: string) => purchases.trash(purchaseId),
    onSuccess: (batchId) => {
      toast.show({
        tone: 'info',
        title: 'Compra removida.',
        action: {
          label: 'Desfazer',
          onAction: async () => {
            await data.restoreBatch(batchId);
            await refresh();
          },
        },
      });
    },
    onError: () => {
      toast.show({ tone: 'error', title: 'Não foi possível remover a compra.' });
    },
    onSettled: refresh,
  });

  return { save, trash };
}
