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

/** Quem está olhando: a sessão atual, ou um visitante sem conta (pré-visualização). */
export type ProfileViewer = 'session' | 'anonymous';
