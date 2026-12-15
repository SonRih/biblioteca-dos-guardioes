/**
 * Social (Fase 9, doc 10, ADR-056). O banco devolve o relacionamento como
 * quem pede o vê: recusa e bloqueio de outra pessoa nunca aparecem.
 */

/** `SELF`: o próprio perfil. `BLOCKED`: só quando quem olha bloqueou. */
export type RelationshipState = 'SELF' | 'NONE' | 'OUTGOING' | 'INCOMING' | 'FRIENDS' | 'BLOCKED';

export interface Relationship {
  state: RelationshipState;
  /** Pedido em aberto (enviado ou recebido), para aceitar, recusar ou cancelar. */
  friendshipId: string | null;
}

/** Cartão mínimo do perfil (ADR-018, item 6): o que autenticados veem de qualquer pessoa. */
export interface ProfileCard {
  userId: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
}

export interface Friend extends ProfileCard {
  since: string;
}

export interface FriendRequest extends ProfileCard {
  friendshipId: string;
  direction: 'INCOMING' | 'OUTGOING';
  requestedAt: string;
}

export interface BlockedUser extends ProfileCard {
  blockedAt: string;
}

/** Contadores do menu, sem tempo real (a tela refaz a consulta). */
export interface SocialCounters {
  pendingRequests: number;
}

/** Busca por nome de usuário: sem "@", minúsculas, só os caracteres válidos. */
export function normalizeUsernameQuery(query: string): string {
  return query
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

/** Busca começa com 2 caracteres, para não listar a base inteira. */
export const USERNAME_SEARCH_MIN = 2;
