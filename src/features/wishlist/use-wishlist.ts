import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isLibraryFailure } from '../../domain/library/types';
import type { WishlistInput } from '../../domain/wishlist/wishlist';
import { uuidv7 } from '../../shared/id';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { myLibraryKey } from '../library/use-library';

export const wishlistKey = (userId: string) => ['wishlist', userId] as const;

export function wishlistErrorMessage(error: unknown): string {
  if (isLibraryFailure(error) && error.code === 'already_in_library') {
    return 'Este jogo já está na sua wishlist.';
  }
  if (isLibraryFailure(error) && error.code === 'invalid_input') {
    return 'Algum valor ficou fora dos limites. Confira e tente de novo.';
  }
  if (isLibraryFailure(error) && error.code === 'network') {
    return 'Sem conexão. Nada mudou; tente de novo.';
  }
  return 'Nada mudou. Tente de novo.';
}

export function useWishlist() {
  const { wishlist } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: wishlistKey(userId), queryFn: () => wishlist.listMine() });
}

function useInvalidate() {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: wishlistKey(userId) }),
      queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      // "Comprei" com preço cria a compra (ADR-053).
      queryClient.invalidateQueries({ queryKey: ['purchases', userId] }),
      // A janela da franquia diz o que está na wishlist (ADR-110).
      queryClient.invalidateQueries({ queryKey: ['franchises', userId] }),
    ]);
}

/** Adiciona o jogo à wishlist. O erro fica com quem chamou (formulário). */
export function useAddToWishlist() {
  const { wishlist } = useDependencies();
  const invalidate = useInvalidate();
  const toast = useToast();
  return useMutation({
    // `gameId`: do catálogo, ou resolvido na hora (importação sob demanda do IGDB, ADR-041).
    mutationFn: async (variables: {
      gameId: () => Promise<string>;
      title: string;
      input: WishlistInput;
    }) => wishlist.add(uuidv7(), await variables.gameId(), variables.input),
    onSuccess: (_result, { title }) => {
      toast.show({ tone: 'success', title: `${title} está na sua wishlist.` });
    },
    onSettled: invalidate,
  });
}

export function useUpdateWishlistItem() {
  const { wishlist } = useDependencies();
  const invalidate = useInvalidate();
  const toast = useToast();
  return useMutation({
    mutationFn: (variables: { itemId: string; input: WishlistInput; priceChecked: boolean }) =>
      wishlist.update(variables.itemId, variables.input, variables.priceChecked),
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Wishlist salva.' });
    },
    onSettled: invalidate,
  });
}

export function useTrashWishlistItem() {
  const { wishlist, data } = useDependencies();
  const invalidate = useInvalidate();
  const toast = useToast();
  return useMutation({
    mutationFn: (variables: { itemId: string; title: string }) => wishlist.trash(variables.itemId),
    onSuccess: (batchId, { title }) => {
      toast.show({
        tone: 'info',
        title: `${title} saiu da wishlist.`,
        description: 'Fica na lixeira por 30 dias.',
        action: {
          label: 'Desfazer',
          onAction: async () => {
            await data.restoreBatch(batchId);
            await invalidate();
          },
        },
      });
    },
    onError: (error) => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível remover.',
        description: wishlistErrorMessage(error),
      });
    },
    onSettled: invalidate,
  });
}

/** "Comprei": o jogo entra na biblioteca; o item fica como comprado. */
export function useConvertWishlistItem() {
  const { wishlist } = useDependencies();
  const invalidate = useInvalidate();
  const toast = useToast();
  return useMutation({
    mutationFn: (variables: {
      itemId: string;
      title: string;
      status: 'BACKLOG' | 'PLAYING';
      platformId: string | null;
      paidAmount: number | null;
    }) =>
      wishlist.convert(variables.itemId, uuidv7(), {
        status: variables.status,
        platformId: variables.platformId,
        paidAmount: variables.paidAmount,
      }),
    onSuccess: (_userGameId, { title }) => {
      toast.show({ tone: 'success', title: `${title} foi para a sua biblioteca.` });
    },
    onError: (error) => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível registrar a compra.',
        description: wishlistErrorMessage(error),
      });
    },
    onSettled: invalidate,
  });
}
