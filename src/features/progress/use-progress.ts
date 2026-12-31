import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

import type { RewardType } from '../../domain/progress/rewards';
import { XP_HISTORY_PAGE } from '../../domain/progress/xp';
import { useToast } from '../../shared/ui/toast-context';
import { accountKeys, useCurrentUserId } from '../account/account-queries';
import { publishLastGenre } from '../characters/cloud';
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

export const rewardsKey = (userId: string) => [...PROGRESS_KEY, userId, 'rewards'] as const;

/** Títulos e bordas com o desbloqueado e o equipado (ADR-054). */
export function useRewards() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({ queryKey: rewardsKey(userId), queryFn: () => progress.listRewards() });
}

/** Skins, missões e evento (ADR-094). */
export function useWardrobe() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  const query = useQuery({
    queryKey: [...PROGRESS_KEY, userId, 'wardrobe'],
    queryFn: () => progress.getWardrobe(),
  });
  const genre = query.data?.lastGenre;
  useEffect(() => {
    if (genre !== undefined) publishLastGenre(genre);
  }, [genre]);
  return query;
}

/** As festas do ano (ADR-100). Sem elas a página segue igual. */
export function useFestivals() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...PROGRESS_KEY, userId, 'festivals'],
    queryFn: () => progress.listFestivals(),
  });
}

/** Escolhe a missão (ADR-125): dali em diante, o que a pessoa registrar conta para ela. */
export function useChooseQuest() {
  const { progress } = useDependencies();
  const toast = useToast();
  return useMutation({
    /** `instead`: a missão que sai do lugar. */
    mutationFn: (reward: { id: string; name: string; instead?: string }) =>
      progress.chooseQuest(reward.id),
    onSuccess: (_result, { name, instead }) => {
      toast.show({
        tone: 'success',
        title: `Missão escolhida: ${name}.`,
        description: instead
          ? `O que você registrar a partir de agora conta para ela. ${instead} fica guardada como está.`
          : 'O que você registrar a partir de agora conta para ela.',
      });
    },
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível escolher esta missão.',
        description: 'A anterior continua valendo.',
      });
    },
  });
}

/**
 * Resgatar: o banco confere tudo; depois, guarda-roupa e prêmios são lidos de novo. `quiet` quando a
 * tela mostra a conquista de outro jeito.
 */
export function useClaimSkin() {
  const { progress } = useDependencies();
  const toast = useToast();
  return useMutation({
    mutationFn: (prize: { id: string; name: string; eventKey?: string; quiet?: boolean }) =>
      prize.eventKey
        ? progress.claimEventPrize(prize.eventKey, prize.id)
        : progress.claimSkin(prize.id),
    onSuccess: (_result, { name, quiet }) => {
      if (!quiet) toast.show({ tone: 'success', title: `${name} agora é seu.` });
    },
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível resgatar.',
        description: 'Nada mudou.',
      });
    },
  });
}

/** Abre o presente (ADR-095). Quem chama mostra a abertura; aqui só o pedido e o erro. */
export function useClaimGift() {
  const { progress } = useDependencies();
  const toast = useToast();
  return useMutation({
    mutationFn: (eventKey: string) => progress.claimGift(eventKey),
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível abrir o presente.',
        description: 'Ele continua aqui. Tente de novo.',
      });
    },
  });
}

/** Põe ou tira a decoração da sala do Salão. */
export function useSetRoomDecor() {
  const { progress } = useDependencies();
  const toast = useToast();
  return useMutation({
    mutationFn: (rewardId: string | null) => progress.setRoomDecor(rewardId),
    onError: () => {
      toast.show({ tone: 'error', title: 'Não foi possível mudar a sala.' });
    },
  });
}

/** Vitrine atual do próprio usuário (a mesma leitura do perfil público). */
export function useMyShowcase() {
  const { publicProfile } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...PROGRESS_KEY, userId, 'showcase'],
    queryFn: () => publicProfile.getShowcase(userId, 'session'),
  });
}

/** Equipar e vitrine: o banco valida; depois, cartão e progresso são lidos de novo. */
const EQUIP_TOASTS: Record<RewardType, string> = {
  TITLE: 'Título salvo.',
  AVATAR_BORDER: 'Moldura salva.',
  PROFILE_BANNER: 'Banner salvo.',
};

export function useEquipReward() {
  const { progress } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (variables: { type: RewardType; rewardId: string | null }) =>
      progress.equipReward(variables.type, variables.rewardId),
    onSuccess: (_result, { type }) => {
      toast.show({ tone: 'success', title: EQUIP_TOASTS[type] });
    },
    onError: () => {
      toast.show({ tone: 'error', title: 'Não foi possível salvar.', description: 'Nada mudou.' });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) }),
  });
}

export function useSetShowcase() {
  const { progress } = useDependencies();
  const toast = useToast();
  return useMutation({
    mutationFn: (unlockIds: string[]) => progress.setShowcase(unlockIds),
    onSuccess: () => {
      toast.show({ tone: 'success', title: 'Vitrine salva.' });
    },
    onError: () => {
      toast.show({ tone: 'error', title: 'Não foi possível salvar.', description: 'Nada mudou.' });
    },
  });
}
