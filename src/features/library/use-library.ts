import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Visibility } from '../../domain/account/types';
import type { LibraryItem } from '../../domain/library/library';
import type { HoldReason, PartialDate, UserGameStatus } from '../../domain/library/types';
import { uuidv7 } from '../../shared/id';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

export const myLibraryKey = (userId: string) => ['library', userId] as const;

export function useMyLibrary() {
  const { library } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: myLibraryKey(userId), queryFn: () => library.listMyLibrary() });
}

/**
 * Mutação com atualização otimista: aplica `update` na lista em cache, desfaz
 * se o servidor recusar e recarrega no fim (o servidor é a verdade).
 */
function useOptimistic<V>(
  mutationFn: (variables: V) => Promise<unknown>,
  update: (items: LibraryItem[], variables: V) => LibraryItem[],
  success?: (variables: V) => string,
) {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = myLibraryKey(userId);
  return useMutation({
    mutationFn,
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<LibraryItem[]>(key);
      if (previous) {
        queryClient.setQueryData<LibraryItem[]>(key, update(previous, variables));
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
      toast.show({
        tone: 'error',
        title: 'Não foi possível salvar.',
        description: 'Nada mudou. Tente de novo.',
      });
    },
    onSuccess: (_data, variables) => {
      if (success) {
        toast.show({ tone: 'success', title: success(variables) });
      }
    },
    // Status e conclusões também aparecem no detalhe e na jornada do jogo.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: ['game', userId] }),
        queryClient.invalidateQueries({ queryKey: ['journey', userId] }),
        queryClient.invalidateQueries({ queryKey: ['hall', userId] }),
        queryClient.invalidateQueries({ queryKey: ['stats', userId] }),
        queryClient.invalidateQueries({ queryKey: ['franchises', userId] }),
      ]),
  });
}

const patch = (items: LibraryItem[], id: string, changes: Partial<LibraryItem>) =>
  items.map((item) => (item.userGameId === id ? { ...item, ...changes } : item));

export interface StatusChange {
  item: LibraryItem;
  status: Exclude<UserGameStatus, 'COMPLETED'>;
  holdReason: HoldReason | null;
  /** Data do fato com precisão; ausente = hoje (doc 06 §1). */
  when?: PartialDate;
}

export function useChangeStatus() {
  const { library } = useDependencies();
  return useOptimistic<StatusChange>(
    ({ item, status, holdReason, when }) =>
      library.setStatus(item.userGameId, uuidv7(), status, holdReason, when),
    (items, { item, status, holdReason }) =>
      patch(items, item.userGameId, {
        status,
        holdReason,
        statusChangedAt: new Date().toISOString(),
      }),
  );
}

export function useCompleteGame() {
  const { library } = useDependencies();
  return useOptimistic<{ item: LibraryItem; completedOn: PartialDate }>(
    ({ item, completedOn }) => library.completeGame(item.userGameId, uuidv7(), completedOn),
    (items, { item }) =>
      patch(items, item.userGameId, {
        status: 'COMPLETED',
        holdReason: null,
        completionCount: item.completionCount + 1,
      }),
    ({ item }) => `${item.title} concluído. Parabéns!`,
  );
}

export function useToggleFavorite() {
  const { library } = useDependencies();
  return useOptimistic<LibraryItem>(
    (item) => library.setFavorite(item.userGameId, !item.favorite),
    (items, item) => patch(items, item.userGameId, { favorite: !item.favorite }),
  );
}

export function useSetFeatured() {
  const { library } = useDependencies();
  return useOptimistic<{ item: LibraryItem; slot: number | null }>(
    ({ item, slot }) => library.setFeatured(item.userGameId, slot),
    (items, { item, slot }) =>
      items.map((other) =>
        other.userGameId === item.userGameId
          ? { ...other, featuredSlot: slot }
          : slot !== null && other.featuredSlot === slot
            ? { ...other, featuredSlot: null }
            : other,
      ),
    ({ item, slot }) =>
      slot === 1
        ? `${item.title} é sua missão atual.`
        : slot === null
          ? `${item.title} saiu dos destaques.`
          : `${item.title} está nos destaques.`,
  );
}

/** Lixeira com "Desfazer" no aviso (restaura o lote, ADR-019). */
export function useTrashGame() {
  const { library, data } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = myLibraryKey(userId);
  return useMutation({
    mutationFn: (item: LibraryItem) => library.trash(item.userGameId),
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<LibraryItem[]>(key);
      if (previous) {
        queryClient.setQueryData<LibraryItem[]>(
          key,
          previous.filter((other) => other.userGameId !== item.userGameId),
        );
      }
      return { previous };
    },
    onError: (_error, _item, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
      toast.show({ tone: 'error', title: 'Não foi possível mover para a lixeira.' });
    },
    onSuccess: (batchId, item) => {
      toast.show({
        tone: 'info',
        title: `${item.title} foi para a lixeira.`,
        description: 'Fica lá por 30 dias.',
        action: {
          label: 'Desfazer',
          onAction: async () => {
            await data.restoreBatch(batchId);
            await queryClient.invalidateQueries({ queryKey: key });
          },
        },
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/** Visibilidade em lote (RPC no servidor); recarrega a biblioteca ao fim. */
export function useSetGamesVisibility() {
  const { library } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { ids: string[]; visibility: Visibility }) =>
      library.setGamesVisibility(input.ids, input.visibility),
    onSettled: () => queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
  });
}
