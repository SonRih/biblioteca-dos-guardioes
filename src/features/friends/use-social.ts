import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isLibraryFailure } from '../../domain/library/types';
import { USERNAME_SEARCH_MIN } from '../../domain/social/types';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

/** Raiz das chaves sociais: toda mutação de amizade invalida tudo daqui. */
export const SOCIAL_KEY = ['social'] as const;
const socialKey = (userId: string, ...rest: string[]) => [...SOCIAL_KEY, userId, ...rest] as const;

/** Sem tempo real (decisão do dono): o contador é relido a cada minuto e ao voltar à aba. */
const COUNTERS_REFETCH_MS = 60_000;

export function useFriends() {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: socialKey(userId, 'friends'), queryFn: () => social.listFriends() });
}

/** Jogo de agora e última atividade de cada amigo (ADR-114). */
export function useFriendsOverview() {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: socialKey(userId, 'overview'),
    queryFn: () => social.friendsOverview(),
  });
}

export function useFriendRequests() {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: socialKey(userId, 'requests'),
    queryFn: () => social.listRequests(),
  });
}

export function useBlockedUsers() {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: socialKey(userId, 'blocked'), queryFn: () => social.listBlocked() });
}

export function useParticipationInvites() {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: socialKey(userId, 'invites'),
    queryFn: () => social.listInvites(),
  });
}

export function useProfileSearch(query: string) {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: socialKey(userId, 'search', query),
    queryFn: () => social.searchProfiles(query),
    enabled: query.length >= USERNAME_SEARCH_MIN,
    staleTime: 60_000,
  });
}

export function useSocialCounters() {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: socialKey(userId, 'counters'),
    queryFn: () => social.counters(),
    refetchInterval: COUNTERS_REFETCH_MS,
    refetchOnWindowFocus: true,
  });
}

/** Relacionamento com outra pessoa (botão do perfil). Só dentro da sessão. */
export function useRelationship(otherUserId: string) {
  const { social } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: socialKey(userId, 'relationship', otherUserId),
    queryFn: () => social.relationship(otherUserId),
  });
}

function socialErrorMessage(error: unknown): string {
  if (isLibraryFailure(error)) {
    if (error.code === 'rate_limited') {
      return 'Você chegou ao limite de pedidos de hoje. Tente de novo amanhã.';
    }
    if (error.code === 'not_found') {
      return 'Não encontramos essa pessoa ou esse pedido.';
    }
    if (error.code === 'rejected') {
      return 'Desbloqueie essa pessoa antes de pedir amizade.';
    }
    if (error.code === 'network') {
      return 'Sem conexão. Verifique a internet e tente de novo.';
    }
  }
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}

/**
 * Ações de amizade. Depois de qualquer uma, listas, contador e relacionamento
 * são relidos (tudo sob SOCIAL_KEY).
 */
export function useSocialActions() {
  const { social } = useDependencies();
  const queryClient = useQueryClient();
  const toast = useToast();
  const options = {
    // Amizade muda o que a RLS libera (FRIENDS): o perfil público é relido também.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SOCIAL_KEY }),
        queryClient.invalidateQueries({
          predicate: (query) => String(query.queryKey[0]).startsWith('public-'),
        }),
      ]),
    onError: (error: unknown) => {
      toast.show({ tone: 'error', title: socialErrorMessage(error) });
    },
  };

  const request = useMutation({
    mutationFn: (username: string) => social.request(username),
    ...options,
    onSuccess: (state) => {
      toast.show({
        tone: 'success',
        title: state === 'FRIENDS' ? 'Vocês agora são amigos.' : 'Pedido de amizade enviado.',
      });
    },
  });
  const respond = useMutation({
    mutationFn: ({ friendshipId, accept }: { friendshipId: string; accept: boolean }) =>
      social.respond(friendshipId, accept),
    ...options,
  });
  const cancel = useMutation({
    mutationFn: (friendshipId: string) => social.cancel(friendshipId),
    ...options,
  });
  const remove = useMutation({
    mutationFn: (userId: string) => social.remove(userId),
    ...options,
  });
  const block = useMutation({
    mutationFn: (userId: string) => social.block(userId),
    ...options,
  });
  const unblock = useMutation({
    mutationFn: (userId: string) => social.unblock(userId),
    ...options,
  });

  const respondInvite = useMutation({
    mutationFn: ({ participantId, accept }: { participantId: string; accept: boolean }) =>
      social.respondInvite(participantId, accept),
    ...options,
    onSuccess: (_data, { accept }) => {
      toast.show({
        tone: 'success',
        title: accept ? 'Participação confirmada.' : 'Participação removida.',
      });
    },
  });

  return { request, respond, cancel, remove, block, unblock, respondInvite };
}
