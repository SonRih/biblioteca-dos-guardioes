import { useQuery } from '@tanstack/react-query';

import type { ProfileViewer, PublicProfileState } from '../../domain/profile/types';
import { useDependencies } from '../core/dependencies-context';

/** Estado das seções do perfil para quem olha (o servidor decide; nada é calculado aqui). */
export function usePublicProfileState(userId: string, viewer: ProfileViewer) {
  const { publicProfile } = useDependencies();
  return useQuery({
    queryKey: ['public-state', viewer, userId],
    queryFn: () => publicProfile.getState(userId, viewer),
    staleTime: 60 * 1000,
    enabled: userId !== '',
  });
}

/** Quem está olhando, em palavras, para as mensagens ("com amigos", "publicamente"). */
export function audienceOf(state: PublicProfileState): string {
  return state.level >= 1 ? 'com amigos' : 'publicamente';
}
