import type { ProfileViewer, PublicProfile } from '../profile/types';
import type { Heatmap, Overview } from '../stats/types';

/** Estatísticas do perfil público (ADR-046): números do ano e mapa de atividade. */
export interface PublicStats {
  overview: Overview;
  heatmap: Heatmap;
}

/**
 * Leitura do perfil público pela RLS. `null` = não encontrado OU sem permissão
 * (para anônimos, perfil privado e inexistente são indistinguíveis).
 */
export interface PublicProfilePort {
  getProfile(username: string, viewer: ProfileViewer): Promise<PublicProfile | null>;
  getAvatarUrl(path: string, viewer: ProfileViewer): Promise<string | null>;
  /** `null` = a seção Estatísticas não é visível para quem olha (o banco decide). */
  getStats(userId: string, year: number, viewer: ProfileViewer): Promise<PublicStats | null>;
}
