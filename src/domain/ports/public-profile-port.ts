import type { ProfileViewer, PublicProfile } from '../profile/types';

/**
 * Leitura do perfil público pela RLS. `null` = não encontrado OU sem permissão
 * (para anônimos, perfil privado e inexistente são indistinguíveis).
 */
export interface PublicProfilePort {
  getProfile(username: string, viewer: ProfileViewer): Promise<PublicProfile | null>;
  getAvatarUrl(path: string, viewer: ProfileViewer): Promise<string | null>;
}
