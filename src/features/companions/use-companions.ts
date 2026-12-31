import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  COMPANION_ERROR_MESSAGES,
  isCompanionFailure,
  type Companion,
  type CompanionInput,
} from '../../domain/companions/types';
import { DEFAULT_LOOK, type CharacterLook } from '../../domain/characters/look';
import { heroRoom } from '../../domain/companions/display';
import { partnershipRank } from '../../domain/companions/partnership';
import type { HeroDisplay } from '../../domain/ports/companions-port';
import { accountKeys, useAccount, useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { featuredHero } from './featured';
import { heroLook } from './figures';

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

/** O personagem do próprio jogador (ADR-092). */
export function useMyLook(): CharacterLook {
  return useAccount().data?.settings.look ?? DEFAULT_LOOK;
}

/** Os visuais guardados do próprio jogador (ADR-096). */
export function useVersions() {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['character-versions', userId],
    queryFn: () => companions.versions(),
  });
}

export function useVersionActions() {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const onSettled = () =>
    queryClient.invalidateQueries({ queryKey: ['character-versions', userId] });
  return {
    save: useMutation({
      mutationFn: (args: { id: string | null; name: string; look: CharacterLook }) =>
        companions.saveVersion(args.id, args.name, args.look),
      onSettled,
    }),
    remove: useMutation({
      mutationFn: (id: string) => companions.removeVersion(id),
      onSettled,
    }),
  };
}

/** A sala da dupla como está hoje: o tamanho dela e quem está no sofá vêm do herói em destaque. */
export function useMyRoom() {
  const heroes = useCompanions().data ?? [];
  const hero = featuredHero(heroes);
  return {
    level: hero ? heroRoom(hero) : 0,
    friend: hero ? heroLook(hero, heroes) : null,
  };
}

/** Trocar a sala que aparece. A do nível atual é a padrão: volta a crescer junto com a amizade. */
export function useRoomChoice(companion: Companion) {
  const { setDisplay } = useCompanionActions();
  const rank = Math.max(1, partnershipRank(companion.gamesCount));
  return {
    shown: Math.max(1, heroRoom(companion)),
    pending: setDisplay.isPending,
    choose: (level: number) => {
      setDisplay.mutate({
        companionId: companion.id,
        display: { ...companion, roomLevel: level === rank ? null : level },
      });
    },
  };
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

/** Os títulos da dupla (ADR-099). */
export function useHeroTitles(companionId: string) {
  const { companions } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...companionsRoot(userId), 'titles', companionId],
    queryFn: () => companions.titles(companionId),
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
    setDisplay: useMutation({
      mutationFn: (args: { companionId: string; display: HeroDisplay }) =>
        companions.setDisplay(args.companionId, args.display),
      onSettled: () =>
        queryClient.invalidateQueries({ queryKey: [...companionsRoot(userId), 'list'] }),
    }),
    setLook: useMutation({
      mutationFn: (args: { companionId: string | null; look: CharacterLook | null }) =>
        companions.setLook(args.companionId, args.look),
      onSettled: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: [...companionsRoot(userId), 'list'] }),
          queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) }),
        ]);
      },
    }),
    setPhoto: useMutation({
      mutationFn: (args: { companionId: string; image: Blob | null }) =>
        companions.setPhoto(args.companionId, args.image),
      onSettled: refresh,
    }),
  };
}
