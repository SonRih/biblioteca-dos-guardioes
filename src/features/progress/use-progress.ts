import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

import { XP_HISTORY_PAGE } from '../../domain/progress/xp';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

/**
 * Raiz das chaves de progresso. Toda mutação invalida esta raiz (AppProviders):
 * o XP nasce no servidor junto com a escrita da jornada (ADR-050).
 */
export const PROGRESS_KEY = ['progress'] as const;
export const progressKey = (userId: string) => [...PROGRESS_KEY, userId, 'level'] as const;
export const historyKey = (userId: string) => [...PROGRESS_KEY, userId, 'history'] as const;
export const achievementsKey = (userId: string) =>
  [...PROGRESS_KEY, userId, 'achievements'] as const;

export function useXpProgress() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: progressKey(userId), queryFn: () => progress.getProgress() });
}

/** Medalhas com tiers e progresso (ADR-051); avaliadas no servidor. */
export function useAchievements() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: achievementsKey(userId),
    queryFn: () => progress.listAchievements(),
  });
}

export function useXpHistory() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  return useInfiniteQuery({
    queryKey: historyKey(userId),
    queryFn: ({ pageParam }) => progress.listHistory(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length >= XP_HISTORY_PAGE ? lastPage.at(-1)?.createdAt : undefined,
  });
}

/**
 * Aviso discreto ao subir de nível: compara com o nível visto antes nesta
 * sessão. A primeira leitura não avisa (não é subida, é chegada).
 */
export function useLevelUpNotice() {
  const level = useXpProgress().data?.level;
  const toast = useToast();
  const navigate = useNavigate();
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (level === undefined) {
      return;
    }
    if (seen.current !== null && level > seen.current) {
      toast.show({
        tone: 'success',
        title: `Você chegou ao nível ${String(level)}.`,
        description: 'Veja o que rendeu XP em Seu progresso.',
        action: {
          label: 'Ver progresso',
          onAction: () => {
            void navigate('/progresso');
          },
        },
      });
    }
    seen.current = level;
  }, [level, toast, navigate]);
}
