/**
 * Perfil público (ADR-018, ADR-037): tudo aqui é o que a RLS devolveu para
 * quem está olhando. Nada é calculado no cliente a partir de configurações.
 */
export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  /** Título e borda equipados (ADR-054): do cartão, visíveis com ele. */
  title?: string | null;
  border?: string | null;
  /** Banner equipado (`asset_ref`); só vem se `achievements_visibility` liberar para quem olha. */
  banner?: string | null;
  /** `visible` = a RLS liberou a linha da bio para este visitante. */
  bio: { visible: true; text: string | null } | { visible: false };
}

/**
 * Quem está olhando: a sessão atual, um visitante sem conta (pré-visualização: leitura real sem
 * sessão) ou um amigo simulado (pré-visualização do dono; o servidor aplica a regra de amigo,
 * ADR-068). A simulação só restringe o que o dono já vê.
 */
export type ProfileViewer = 'session' | 'anonymous' | 'friend';

/** Estado de uma seção do perfil para quem olha (RPC `public_profile_state`). */
export interface SectionState {
  /** A seção está aberta para este leitor (a visibilidade da seção o permite). */
  open: boolean;
  /** Quantos itens este leitor vê (nunca o total do dono). */
  visible: number;
  /** Há itens que este leitor não vê (só informado com a seção aberta). */
  hasHidden: boolean;
}

export interface PublicProfileState {
  /** 0 = qualquer pessoa, 1 = amigo, 3 = o próprio dono. */
  level: number;
  profileOpen: boolean;
  statsOpen: boolean;
  medalsOpen: boolean;
  library: SectionState;
  hall: SectionState;
  wishlist: SectionState;
}
