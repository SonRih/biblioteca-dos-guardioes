import type {
  BlockedUser,
  Friend,
  FriendRequest,
  ProfileCard,
  Relationship,
  RelationshipState,
  SocialCounters,
} from '../social/types';

/** Amizades e bloqueios pelas RPCs da ADR-056 (o cliente nunca lê `friendships` direto). */
export interface SocialPort {
  /** Cartões mínimos cujo nome de usuário começa com `query` (já normalizada). */
  searchProfiles(query: string): Promise<ProfileCard[]>;
  listFriends(): Promise<Friend[]>;
  listRequests(): Promise<FriendRequest[]>;
  listBlocked(): Promise<BlockedUser[]>;
  relationship(userId: string): Promise<Relationship>;
  counters(): Promise<SocialCounters>;
  /** Devolve o estado como quem pediu o vê (`OUTGOING` ou `FRIENDS`). */
  request(username: string): Promise<RelationshipState>;
  respond(friendshipId: string, accept: boolean): Promise<void>;
  cancel(friendshipId: string): Promise<void>;
  remove(userId: string): Promise<void>;
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
}
