import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import type {
  ActivityType,
  CommunityCapture,
  CommunityPage,
  CommunityReview,
  FeedKind,
  FeedPageData,
  FeedScope,
  GalleryFilter,
  NewPost,
} from '../../domain/feed/types';
import { feedTypes } from '../../domain/feed/types';
import { isLibraryFailure } from '../../domain/library/types';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { SOCIAL_KEY } from '../friends/use-social';

const FEED_KEY = ['feed'] as const;
const feedKey = (userId: string, ...rest: string[]) => [...FEED_KEY, userId, ...rest] as const;

/** Feed paginado por cursor (mais novo primeiro). Sem tempo real: relê ao voltar à aba. */
export function useFeed(scope: FeedScope, kind: FeedKind = 'TUDO') {
  const { feed } = useDependencies();
  const userId = useCurrentUserId();
  return useInfiniteQuery({
    queryKey: feedKey(userId, 'list', scope, kind),
    queryFn: ({ pageParam }) => feed.list(scope, pageParam, feedTypes(kind)),
    initialPageParam: null as FeedPageData['next'],
    getNextPageParam: (last) => last.next,
  });
}

/** Galeria de capturas e análises (ADR-111), paginadas como o feed. */
export function useCommunityCaptures(scope: FeedScope, filter: GalleryFilter) {
  const { feed } = useDependencies();
  const userId = useCurrentUserId();
  return useInfiniteQuery({
    queryKey: feedKey(userId, 'captures', scope, JSON.stringify(filter)),
    queryFn: ({ pageParam }) => feed.captures(scope, pageParam, filter),
    placeholderData: keepPreviousData,
    initialPageParam: null as CommunityPage<CommunityCapture>['next'],
    getNextPageParam: (last) => last.next,
  });
}

export function useCommunityReviews(scope: FeedScope, filter: GalleryFilter) {
  const { feed } = useDependencies();
  const userId = useCurrentUserId();
  return useInfiniteQuery({
    queryKey: feedKey(userId, 'reviews', scope, JSON.stringify(filter)),
    queryFn: ({ pageParam }) => feed.reviews(scope, pageParam, filter),
    placeholderData: keepPreviousData,
    initialPageParam: null as CommunityPage<CommunityReview>['next'],
    getNextPageParam: (last) => last.next,
  });
}

export function useFriendsPlaying() {
  const { feed } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: feedKey(userId, 'playing'), queryFn: () => feed.playing() });
}

export function useActivityComments(activityId: string, enabled: boolean) {
  const { feed } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: feedKey(userId, 'comments', activityId),
    queryFn: () => feed.comments(activityId),
    enabled,
  });
}

export function useFeedPreferences() {
  const { feed } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: feedKey(userId, 'preferences'),
    queryFn: () => feed.preferences(),
  });
}

function feedErrorMessage(error: unknown): string {
  if (isLibraryFailure(error)) {
    if (error.code === 'rate_limited') {
      return 'Você chegou ao limite de hoje. Tente de novo amanhã.';
    }
    if (error.code === 'not_found') {
      return 'Essa atividade não está mais disponível.';
    }
    if (error.code === 'network') {
      return 'Sem conexão. Verifique a internet e tente de novo.';
    }
  }
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}

/** Reação, comentário e preferências; depois de cada uma o feed e o contador são relidos. */
export function useFeedActions() {
  const { feed } = useDependencies();
  const queryClient = useQueryClient();
  const toast = useToast();
  const userId = useCurrentUserId();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [...FEED_KEY, userId] }),
      queryClient.invalidateQueries({ queryKey: SOCIAL_KEY }),
    ]);
  const onError = (error: unknown) => {
    toast.show({ tone: 'error', title: feedErrorMessage(error) });
  };

  const react = useMutation({
    mutationFn: ({ activityId, on }: { activityId: string; on: boolean }) =>
      feed.react(activityId, on),
    // Otimista: o botão responde na hora; o servidor confirma na releitura.
    onMutate: ({ activityId, on }) => {
      queryClient.setQueriesData<InfiniteData<FeedPageData>>(
        { queryKey: [...FEED_KEY, userId, 'list'] },
        (current) =>
          current && {
            ...current,
            pages: current.pages.map((page) => ({
              ...page,
              items: page.items.map((item) =>
                item.activityId === activityId && item.iReacted !== on
                  ? { ...item, iReacted: on, reactionCount: item.reactionCount + (on ? 1 : -1) }
                  : item,
              ),
            })),
          },
      );
    },
    onError,
    onSettled: refresh,
  });
  const addComment = useMutation({
    mutationFn: ({ activityId, body }: { activityId: string; body: string }) =>
      feed.addComment(activityId, body),
    onError,
    onSettled: refresh,
  });
  const deleteComment = useMutation({
    mutationFn: (commentId: string) => feed.deleteComment(commentId),
    onError,
    onSettled: refresh,
  });
  const savePreferences = useMutation({
    mutationFn: (types: Partial<Record<ActivityType, boolean>>) => feed.savePreferences(types),
    onError,
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Preferências do feed salvas.' });
    },
    onSettled: refresh,
  });
  const publish = useMutation({
    mutationFn: (post: NewPost) => feed.publish(post),
    onError,
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Publicado para os seus amigos.' });
    },
    onSettled: refresh,
  });
  const deletePost = useMutation({
    mutationFn: (postId: string) => feed.deletePost(postId),
    onError,
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Publicação apagada.' });
    },
    onSettled: refresh,
  });
  const markSeen = useMutation({
    mutationFn: () => feed.markSeen(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: SOCIAL_KEY }),
  });

  return { react, addComment, deleteComment, savePreferences, publish, deletePost, markSeen };
}
