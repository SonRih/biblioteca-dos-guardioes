import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  COMPANION_ERROR_MESSAGES,
  isCompanionFailure,
  type CompanionInput,
} from '../../domain/companions/types';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

const companionsRoot = (userId: string) => ['companions', userId] as const;

/** Salão dos Heróis: companheiros do usuário com contagens. */
export function useCompanions() {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...companionsRoot(userId), 'list'],
    queryFn: () => companions.list(),
  });
}

/** Números da parceria e últimos zeramentos juntos (Fase 14.4C). */
export function useCompanionOverview() {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...companionsRoot(userId), 'overview'],
    queryFn: () => companions.overview(),
  });
}

/** Conclusões feitas com um companheiro. */
export function useCompanionCompletions(companionId: string | null) {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...companionsRoot(userId), 'completions', companionId],
    queryFn: () => companions.completions(companionId ?? ''),
    enabled: companionId !== null,
  });
}

/** URL assinada da foto do herói (curta; o cache segue a validade). */
export function useCompanionPhotoUrl(path: string | null) {
  const { companions } = useDependencies();
  return useQuery({
    queryKey: ['companion-photo', path],
    queryFn: () => companions.photoUrl(path ?? ''),
    enabled: path !== null,
    staleTime: 30 * 60 * 1000,
  });
}

/** Mensagem calma para a falha de uma ação sobre companheiros. */
export function companionErrorMessage(error: unknown): string {
  return COMPANION_ERROR_MESSAGES[isCompanionFailure(error) ? error.code : 'unknown'];
}

/** Criar, editar, juntar, ligar e apagar. Tudo atualiza a lista e as estatísticas. */
export function useCompanionActions() {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: companionsRoot(userId) }),
      queryClient.invalidateQueries({ queryKey: ['stats'] }),
    ]);
  };
  return {
    save: useMutation({
      mutationFn: (input: CompanionInput) => companions.save(input),
      onSettled: refresh,
    }),
    merge: useMutation({
      mutationFn: (ids: { fromId: string; intoId: string }) =>
        companions.merge(ids.fromId, ids.intoId),
      onSettled: refresh,
    }),
    link: useMutation({
      mutationFn: (args: { companionId: string; friendUserId: string | null }) =>
        companions.link(args.companionId, args.friendUserId),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (companionId: string) => companions.remove(companionId),
      onSettled: refresh,
    }),
    pin: useMutation({
      mutationFn: (args: { companionId: string; pinned: boolean }) =>
        companions.setPinned(args.companionId, args.pinned),
      onSettled: refresh,
    }),
    setPhoto: useMutation({
      mutationFn: (args: { companionId: string; image: Blob | null }) =>
        companions.setPhoto(args.companionId, args.image),
      onSettled: refresh,
    }),
  };
}
