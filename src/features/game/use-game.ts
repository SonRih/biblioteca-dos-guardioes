import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { linkManualToExternal, relinkToExternal } from '../../application/catalog/external-game';
import { isCatalogFailure, type ExternalCandidate } from '../../domain/catalog/types';
import { isLibraryFailure } from '../../domain/library/types';
import type { GameDetail } from '../../domain/game/types';
import { uuidv7 } from '../../shared/id';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { myLibraryKey } from '../library/use-library';

export const gameDetailKey = (userId: string, userGameId: string) =>
  ['game', userId, userGameId] as const;

export function useGameDetail(userGameId: string) {
  const { game } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: gameDetailKey(userId, userGameId),
    queryFn: () => game.getDetail(userGameId),
  });
}

/**
 * Escrita da página do jogo: no fim recarrega o detalhe e a biblioteca (o
 * servidor recalcula total, histórico etc.). Erro → aviso, nada some.
 */
function useGameMutation<V>(
  userGameId: string,
  mutationFn: (variables: V) => Promise<unknown>,
  success?: (variables: V) => string,
) {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: (_data, variables) => {
      if (success) {
        toast.show({ tone: 'success', title: success(variables) });
      }
    },
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível salvar.',
        description: 'Nada mudou. Tente de novo.',
      });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: gameDetailKey(userId, userGameId) }),
        queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      ]),
  });
}

export function useUpdateGame(userGameId: string) {
  const { game } = useDependencies();
  return useGameMutation(
    userGameId,
    (variables: { changes: Parameters<typeof game.update>[1]; message?: string }) =>
      game.update(userGameId, variables.changes),
    (variables) => variables.message ?? 'Salvo.',
  );
}

export function useSaveNote(userGameId: string, note: GameDetail['note']) {
  const { game } = useDependencies();
  return useGameMutation(
    userGameId,
    (body: string) => game.saveNote(userGameId, note?.id ?? uuidv7(), body, note !== null),
    () => 'Nota guardada. Só você vê.',
  );
}

export function useTogglePlatform(userGameId: string, links: GameDetail['platforms']) {
  const { game } = useDependencies();
  return useGameMutation(userGameId, async (platformId: string) => {
    const link = links.find((item) => item.platformId === platformId);
    if (link) {
      await game.removePlatform(link.id);
    } else {
      await game.addPlatform(userGameId, uuidv7(), platformId);
    }
  });
}

export function useManualPlaytime(userGameId: string) {
  const { game } = useDependencies();
  return useGameMutation(
    userGameId,
    (totalSeconds: number) => game.setManualPlaytime(userGameId, uuidv7(), totalSeconds),
    () => 'Tempo atualizado.',
  );
}

export function useMergeIntoCatalog(userGameId: string) {
  const { game } = useDependencies();
  return useGameMutation(
    userGameId,
    (input: { fromGameId: string; toGameId: string; keepUserGameId: string | null }) =>
      game.mergeIntoCatalog(uuidv7(), input.fromGameId, input.toGameId, input.keepUserGameId),
    () => 'Jogo vinculado ao catálogo.',
  );
}

export function useRevertMerge() {
  const { game } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (mergeId: string) => game.revertMerge(mergeId),
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Vínculo desfeito. O jogo de antes voltou.' });
    },
    onError: (error) => {
      const expired = (error as { code?: string }).code === 'rejected';
      toast.show({
        tone: 'error',
        title: 'Não foi possível desfazer o vínculo.',
        description: expired
          ? 'O registro descartado já saiu da lixeira (prazo de 30 dias).'
          : 'Nada mudou. Tente de novo.',
      });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['game', userId] }),
        queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      ]),
  });
}

/**
 * Vínculo sugerido pelo IGDB (ADR-041): só depois da confirmação, importa o
 * jogo para o catálogo e usa a fusão existente (auditada e reversível).
 * Devolve o user_game que continua.
 */
export function useLinkToExternal(item: { gameId: string; userGameId: string }) {
  const { catalog, game } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      candidate,
      keep,
    }: {
      candidate: ExternalCandidate;
      keep: 'manual' | 'catalog';
    }) => linkManualToExternal(catalog, game, uuidv7(), item, candidate, keep),
    onSuccess: () => {
      toast.show({
        tone: 'success',
        title: 'Jogo vinculado ao IGDB. Dá para desfazer aqui mesmo.',
      });
    },
    onError: (error) => {
      const unavailable = isCatalogFailure(error) && error.code === 'unavailable';
      toast.show({
        tone: 'error',
        title: 'Não foi possível vincular agora.',
        description: unavailable
          ? 'O IGDB não respondeu. Nada mudou; tente de novo em instantes.'
          : 'Nada mudou. Tente de novo.',
      });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['game', userId] }),
        queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      ]),
  });
}

/**
 * Trocar o jogo do catálogo (ADR-084): o dono escolhe o jogo certo (do catálogo ou do IGDB) e o
 * mesmo registro passa a apontar para ele, com a jornada inteira. Dá para desfazer.
 */
export function useRelinkGame(userGameId: string) {
  const { catalog, game } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (target: { gameId: string } | { candidate: ExternalCandidate }) =>
      'gameId' in target
        ? game.relinkGame(uuidv7(), userGameId, target.gameId)
        : relinkToExternal(catalog, game, uuidv7(), userGameId, target.candidate),
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Jogo trocado. Dá para desfazer aqui mesmo.' });
    },
    onError: (error) => {
      const owned = isLibraryFailure(error) && error.code === 'already_in_library';
      const unavailable = isCatalogFailure(error) && error.code === 'unavailable';
      toast.show({
        tone: 'error',
        title: 'Não foi possível trocar o jogo.',
        description: owned
          ? 'Esse jogo já está na sua biblioteca. Nada mudou.'
          : unavailable
            ? 'O IGDB não respondeu. Nada mudou; tente de novo em instantes.'
            : 'Nada mudou. Tente de novo.',
      });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['game', userId] }),
        queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      ]),
  });
}
