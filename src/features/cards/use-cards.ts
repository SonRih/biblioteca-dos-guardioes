import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { cardNews, type CardNews } from '../../domain/cards/news';
import { cardSets } from '../../domain/cards/sets';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { useFranchises } from '../franchises/use-franchises';
import { useHallGames } from '../journey/use-journey';
import { useGenres } from '../library/library-queries';
import { useMyLibrary } from '../library/use-library';

const stateKey = (userId: string) => ['cards', userId, 'state'] as const;
export const cardsOfKey = (userId: string, viewer: string) => ['cards', userId, viewer] as const;

/** Cartas abertas e cartas do perfil. Sem resposta, o álbum funciona igual, só sem envelopes. */
export function useCardState() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: stateKey(userId), queryFn: () => progress.getCardState() });
}

/** Os envelopes esperando, do mais novo ao mais antigo; `undefined` enquanto carrega. */
export function useCardNews(): CardNews[] | undefined {
  const games = useHallGames();
  const state = useCardState();
  return useMemo(() => {
    if (state.isError || games.isError) return [];
    return games.data && state.data ? cardNews(games.data, state.data) : undefined;
  }, [games.data, games.isError, state.data, state.isError]);
}

export function useMarkCardsSeen() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userGameIds: string[]) => progress.markCardsSeen(userGameIds),
    onSettled: () => queryClient.invalidateQueries({ queryKey: stateKey(userId) }),
  });
}

export function useSetCardShowcase() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (userGameIds: string[]) => progress.setCardShowcase(userGameIds),
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Cartas do perfil salvas.' });
    },
    onError: () => {
      toast.show({ tone: 'error', title: 'Não foi possível salvar.', description: 'Nada mudou.' });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['cards', userId] }),
  });
}

/** As páginas do álbum, por franquia e gênero. */
export function useCardSets() {
  const franchises = useFranchises().data;
  const library = useMyLibrary().data;
  const genres = useGenres().data;
  return useMemo(
    () => cardSets(franchises ?? [], library ?? [], genres ?? []),
    [franchises, library, genres],
  );
}
