import type { HallGame } from '../journey/hall-of-fame';
import type { ProfileViewer, PublicProfile, PublicProfileState } from '../profile/types';
import type { PartialDate, UserGameStatus } from '../library/types';
import type { ShowcaseMedal } from '../progress/rewards';
import type { GameTotals, Heatmap, Overview } from '../stats/types';

/** Amigo que confirmou a participação numa conclusão (Fase 9.1B): só nome e @. */
export interface ConfirmedParticipant {
  userId: string;
  username: string;
  displayName: string;
}

export interface PublicWishlistGame {
  id: string;
  title: string;
  coverUrl: string | null;
  firstRelease: PartialDate;
}

/** Jogo da seção Biblioteca do perfil (Fase 9A): só título, capa e status. */
export interface PublicLibraryGame {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  status: UserGameStatus;
}

/** Estatísticas do perfil público (ADR-046): números do ano e mapa de atividade. */
export interface PublicStats {
  overview: Overview;
  heatmap: Heatmap;
  /**
   * Total acumulado por jogo (lojas + sessões, ADR-016): dos jogos jogados no ano e de toda a vida,
   * só dos jogos visíveis a quem olha. `null` quando a leitura não está disponível.
   */
  totals?: { year: GameTotals; lifetime: GameTotals } | null;
}

/**
 * Leitura do perfil público pela RLS. `null` = não encontrado OU sem permissão
 * (para anônimos, perfil privado e inexistente são indistinguíveis).
 */
export interface PublicProfilePort {
  getProfile(username: string, viewer: ProfileViewer): Promise<PublicProfile | null>;
  getAvatarUrl(path: string, viewer: ProfileViewer): Promise<string | null>;
  /**
   * Estado das seções para quem olha (RPC `public_profile_state`): aberta ou fechada e quantos
   * itens esse leitor vê. `friend` só funciona para o dono olhando o próprio perfil.
   */
  getState(userId: string, viewer: ProfileViewer): Promise<PublicProfileState | null>;
  /** `null` = a seção Estatísticas não é visível para quem olha (o banco decide). */
  getStats(userId: string, year: number, viewer: ProfileViewer): Promise<PublicStats | null>;
  /** Wishlist visível para quem olha (ADR-048): só jogos, sem preços. Vazia se a seção não for visível. */
  getWishlist(userId: string, viewer: ProfileViewer): Promise<PublicWishlistGame[]>;
  /**
   * Zerados visível para quem olha (Fase 7C): só as conclusões que a RLS
   * libera (conclusão ∧ jogo ∧ biblioteca, a mais restritiva). Sem notas,
   * nota, tempo, plataforma, participantes nem capturas.
   */
  getHall(userId: string, viewer: ProfileViewer): Promise<HallGame[]>;
  /**
   * Biblioteca visível para quem olha (Fase 9A): a RLS de `user_games` decide
   * (jogo ∧ seção Biblioteca, a mais restritiva). Sem nota, review, horas,
   * observações nem compras. Vazia se a seção não for visível.
   */
  getLibrary(userId: string, viewer: ProfileViewer): Promise<PublicLibraryGame[]>;
  /**
   * Amigos que confirmaram participação numa conclusão (Fase 9.1B, RPC
   * `completion_confirmed_participants`): só nome de exibição e @. Pendente e recusado
   * nunca vêm. Visitante sem conta recebe lista vazia.
   */
  getConfirmedParticipants(
    completionId: string,
    viewer: ProfileViewer,
  ): Promise<ConfirmedParticipant[]>;
  /** Vitrine pela seção Medalhas (`achievements_visibility`, ADR-054). Vazia se não for visível. */
  getShowcase(userId: string, viewer: ProfileViewer): Promise<ShowcaseMedal[]>;
  /**
   * As cartas que a pessoa pôs no perfil (ADR-102), só com as conclusões que quem olha pode ver. Trazem a
   * nota do jogo, porque ela faz parte da carta escolhida.
   */
  getCards(userId: string, viewer: ProfileViewer): Promise<HallGame[]>;
}
