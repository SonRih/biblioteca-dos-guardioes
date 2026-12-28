import type { CompletionKind, PlayMode } from '../journey/types';
import type { PartialDate } from '../library/types';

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

/** O que um amigo deixa ver agora (ADR-114). Não diz se ele está conectado: o app não sabe. */
export interface FriendOverview {
  userId: string;
  game: { title: string; coverUrl: string | null; bannerUrl: string | null } | null;
  lastActivityAt: string | null;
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
  /** Convites de participação em conclusões de amigos, ainda sem resposta (9B). */
  pendingInvites: number;
  /** Reações e comentários novos nas suas atividades (Fase 9C). */
  feedNews: number;
}

/**
 * Convite de um amigo que marcou você numa conclusão dele (ADR-014). Só traz o que ele
 * marcou: jogo, data e modo. Aceitar não copia nada para a sua biblioteca.
 */
export interface ParticipationInvite {
  participantId: string;
  status: 'PENDING' | 'ACCEPTED';
  invitedAt: string;
  completionId: string;
  completedOn: PartialDate;
  completionKind: CompletionKind;
  mode: PlayMode;
  gameId: string;
  gameTitle: string;
  coverUrl: string | null;
  owner: ProfileCard;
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
