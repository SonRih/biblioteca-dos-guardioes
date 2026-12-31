import { PARTNERSHIP_TIERS, partnershipLevel } from '../../domain/companions/partnership';
import { ROOMS, type FriendshipRoom } from './rooms';

/** A sala do próximo nível (motivo para zerar mais um juntos); nula para quem já está na última. */
export function nextRoom(games: number): FriendshipRoom | null {
  const { next } = partnershipLevel(games);
  return ROOMS[PARTNERSHIP_TIERS.findIndex((tier) => tier === next)] ?? null;
}
