import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  REVIEW_BATCH_LIMIT,
  REVIEW_ERROR_MESSAGES,
  isReviewFailure,
  type ReviewApplyResult,
  type ReviewChanges,
  type ReviewFilter,
  type ReviewList,
} from '../../domain/review/types';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { myLibraryKey } from '../library/use-library';

const reviewRoot = (userId: string) => ['review', userId] as const;

/**
 * Os jogos que entraram por importação, com o filtro pronto escolhido, em páginas de 500 (14.3C):
 * 1.474 jogos da Steam cabem em três pedidos, nunca num só.
 */
export function useReviewList(filter: ReviewFilter) {
  const { review } = useDependencies();
  const userId = useCurrentUserId();
  return useInfiniteQuery({
    queryKey: [...reviewRoot(userId), filter],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => review.list(filter, REVIEW_BATCH_LIMIT, pageParam),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
      return last.items.length > 0 && loaded < last.total ? loaded : undefined;
    },
    select: (data): ReviewList => {
      const [first] = data.pages;
      if (!first) throw new Error('sem página');
      return { ...first, items: data.pages.flatMap((page) => page.items) };
    },
  });
}

/** Mensagem calma para a falha de uma ação em lote. */
export function reviewErrorMessage(error: unknown): string {
  return REVIEW_ERROR_MESSAGES[isReviewFailure(error) ? error.code : 'unknown'];
}

/** Aplicar e desfazer mexem na biblioteca, nas conclusões e nas estatísticas: tudo é recarregado. */
export function useReviewActions() {
  const { review } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: reviewRoot(userId) }),
      queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      queryClient.invalidateQueries({ queryKey: ['stats', userId] }),
      queryClient.invalidateQueries({ queryKey: ['companions', userId] }),
    ]);
  const apply = useMutation({
    mutationFn: (input: { ids: string[]; changes: ReviewChanges }) =>
      review.apply(input.ids, input.changes),
    onSettled: refresh,
  });
  const undo = useMutation({
    mutationFn: (undoData: ReviewApplyResult['undo']) => review.undo(undoData),
    onSettled: refresh,
  });
  return { apply, undo };
}
