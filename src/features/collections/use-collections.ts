import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Collection, CollectionInput } from '../../domain/collections/collections';
import type { Visibility } from '../../domain/account/types';
import { isLibraryFailure } from '../../domain/library/types';
import { uuidv7 } from '../../shared/id';
import { useToast, type ToastInput } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

export const collectionsKey = (userId: string) => ['collections', userId] as const;

function failureDescription(error: unknown): string {
  if (isLibraryFailure(error) && error.code === 'invalid_input') {
    return 'Algum dado ficou fora dos limites. Confira e tente de novo.';
  }
  if (isLibraryFailure(error) && error.code === 'network') {
    return 'Sem conexão. Nada mudou; tente de novo.';
  }
  return 'Nada mudou. Tente de novo.';
}

/** Listas do usuário (ADR-047), com os jogos na ordem manual. */
export function useCollections() {
  const { collections } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: collectionsKey(userId),
    queryFn: () => collections.listMine(),
  });
}

/**
 * Escrita nas listas com atualização otimista do cache; erro desfaz e avisa.
 * `success` devolve o aviso (com "Desfazer" quando houver lote).
 */
function useCollectionMutation<V, R>(
  mutationFn: (variables: V) => Promise<R>,
  options: {
    optimistic?: (lists: Collection[], variables: V) => Collection[];
    success?: (variables: V, result: R) => ToastInput | null;
  } = {},
) {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = collectionsKey(userId);
  return useMutation({
    mutationFn,
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Collection[]>(key);
      if (previous && options.optimistic) {
        queryClient.setQueryData<Collection[]>(key, options.optimistic(previous, variables));
      }
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
      toast.show({
        tone: 'error',
        title: 'Não foi possível salvar.',
        description: failureDescription(error),
      });
    },
    onSuccess: (result, variables) => {
      const input = options.success?.(variables, result);
      if (input) {
        toast.show(input);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/** Ação "Desfazer" de um lote da lixeira. */
function useUndoAction() {
  const { data } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return (batchId: string) => ({
    label: 'Desfazer',
    onAction: async () => {
      await data.restoreBatch(batchId);
      await queryClient.invalidateQueries({ queryKey: collectionsKey(userId) });
    },
  });
}

export function useCreateCollection() {
  const { collections } = useDependencies();
  return useCollectionMutation(
    (variables: { collectionId: string; input: CollectionInput; sortOrder: number }) =>
      collections.create(variables.collectionId, variables.input, variables.sortOrder),
    {
      optimistic: (lists, { collectionId, input, sortOrder }) => [
        ...lists,
        {
          id: collectionId,
          name: input.name,
          description: input.description,
          visibility: 'PRIVATE',
          sortOrder,
          coverUserGameId: null,
          userGameIds: [],
          createdAt: new Date().toISOString(),
        },
      ],
      success: ({ input }) => ({ tone: 'success', title: `Lista "${input.name}" criada.` }),
    },
  );
}

export function useUpdateCollection() {
  const { collections } = useDependencies();
  return useCollectionMutation(
    (variables: {
      collectionId: string;
      changes: Partial<CollectionInput> & {
        visibility?: Visibility;
        coverUserGameId?: string | null;
      };
    }) => collections.update(variables.collectionId, variables.changes),
    {
      optimistic: (lists, { collectionId, changes }) =>
        lists.map((item) => (item.id === collectionId ? { ...item, ...changes } : item)),
      success: () => ({ tone: 'success', title: 'Lista salva.' }),
    },
  );
}

export function useTrashCollection() {
  const { collections } = useDependencies();
  const undo = useUndoAction();
  return useCollectionMutation(
    (variables: { collectionId: string; name: string }) =>
      collections.trash(variables.collectionId),
    {
      optimistic: (lists, { collectionId }) => lists.filter((item) => item.id !== collectionId),
      success: ({ name }, batchId) => ({
        tone: 'info',
        title: `Lista "${name}" na lixeira.`,
        description: 'Fica na lixeira por 30 dias. Os jogos continuam na biblioteca.',
        action: undo(batchId),
      }),
    },
  );
}

export function useAddToCollection() {
  const { collections } = useDependencies();
  return useCollectionMutation(
    (variables: { collectionId: string; userGameId: string; listName: string }) =>
      collections.addGame(variables.collectionId, variables.userGameId, uuidv7()),
    {
      optimistic: (lists, { collectionId, userGameId }) =>
        lists.map((item) =>
          item.id === collectionId && !item.userGameIds.includes(userGameId)
            ? { ...item, userGameIds: [...item.userGameIds, userGameId] }
            : item,
        ),
      success: ({ listName }) => ({ tone: 'success', title: `Adicionado a "${listName}".` }),
    },
  );
}

export function useRemoveFromCollection() {
  const { collections } = useDependencies();
  const undo = useUndoAction();
  return useCollectionMutation(
    (variables: { collectionId: string; userGameId: string; listName: string }) =>
      collections.removeGame(variables.collectionId, variables.userGameId),
    {
      optimistic: (lists, { collectionId, userGameId }) =>
        lists.map((item) =>
          item.id === collectionId
            ? { ...item, userGameIds: item.userGameIds.filter((id) => id !== userGameId) }
            : item,
        ),
      success: ({ listName }, batchId) =>
        batchId ? { tone: 'info', title: `Tirado de "${listName}".`, action: undo(batchId) } : null,
    },
  );
}

export function useReorderCollection() {
  const { collections } = useDependencies();
  return useCollectionMutation(
    (variables: { collectionId: string; userGameIds: string[] }) =>
      collections.reorder(variables.collectionId, variables.userGameIds),
    {
      optimistic: (lists, { collectionId, userGameIds }) =>
        lists.map((item) => (item.id === collectionId ? { ...item, userGameIds } : item)),
    },
  );
}

/** Jogos das listas que a pessoa ainda não tem (ADR-113). A chave fica sob a das listas. */
export function useWantedGames() {
  const { collections } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...collectionsKey(userId), 'wanted'],
    queryFn: () => collections.listWanted(),
  });
}

export function useWantedActions() {
  const { collections } = useDependencies();
  const add = useCollectionMutation(
    ({ collectionId, gameId }: { collectionId: string; gameId: string; listName: string }) =>
      collections.addWanted(collectionId, gameId),
    { success: ({ listName }) => ({ tone: 'success', title: `Adicionado a "${listName}".` }) },
  );
  const remove = useCollectionMutation(({ id }: { id: string }) => collections.removeWanted(id));
  return { add, remove };
}
