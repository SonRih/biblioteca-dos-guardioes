import { vi } from 'vitest';

import { LibraryFailure } from '../../domain/library/types';
import type { SocialPort } from '../../domain/ports/social-port';
import type {
  BlockedUser,
  Friend,
  FriendOverview,
  FriendRequest,
  ParticipationInvite,
  ProfileCard,
  RelationshipState,
} from '../../domain/social/types';

export function profileCard(overrides: Partial<ProfileCard> = {}): ProfileCard {
  return {
    userId: 'user-bruna',
    username: 'bruna_exemplo',
    displayName: 'Bruna (exemplo)',
    avatarPath: null,
    ...overrides,
  };
}

interface FakeSocialState {
  /** Pessoas que a busca encontra (cartão mínimo). */
  directory?: ProfileCard[];
  friends?: Friend[];
  requests?: FriendRequest[];
  blocked?: BlockedUser[];
  invites?: ParticipationInvite[];
  overview?: FriendOverview[];
}

/**
 * Amizades em memória, do ponto de vista do usuário logado, com as regras da
 * ADR-056: pedir de volta aceita; pedir de novo é idempotente; recusar e
 * bloquear nunca aparecem para o outro (a tela só vê o próprio lado).
 */
export function createFakeSocial(initial: FakeSocialState = {}) {
  const directory = [...(initial.directory ?? [])];
  let friends = [...(initial.friends ?? [])];
  let requests = [...(initial.requests ?? [])];
  let blocked = [...(initial.blocked ?? [])];
  let invites = [...(initial.invites ?? [])];
  let sequence = 0;
  const now = () => new Date().toISOString();

  const stateOf = (userId: string): RelationshipState => {
    if (blocked.some((item) => item.userId === userId)) return 'BLOCKED';
    if (friends.some((item) => item.userId === userId)) return 'FRIENDS';
    const request = requests.find((item) => item.userId === userId);
    return request ? request.direction : 'NONE';
  };
  const cardOf = (userId: string): ProfileCard => {
    const card =
      directory.find((item) => item.userId === userId) ??
      friends.find((item) => item.userId === userId) ??
      requests.find((item) => item.userId === userId) ??
      blocked.find((item) => item.userId === userId);
    if (!card) throw new LibraryFailure('not_found');
    return {
      userId: card.userId,
      username: card.username,
      displayName: card.displayName,
      avatarPath: card.avatarPath,
    };
  };

  const social = {
    searchProfiles: vi.fn<SocialPort['searchProfiles']>((query) =>
      Promise.resolve(directory.filter((item) => item.username.startsWith(query))),
    ),
    listFriends: vi.fn(() => Promise.resolve([...friends])),
    friendsOverview: vi.fn(() => Promise.resolve([...(initial.overview ?? [])])),
    listRequests: vi.fn(() => Promise.resolve([...requests])),
    listBlocked: vi.fn(() => Promise.resolve([...blocked])),
    relationship: vi.fn<SocialPort['relationship']>((userId) =>
      Promise.resolve({
        state: stateOf(userId),
        friendshipId: requests.find((item) => item.userId === userId)?.friendshipId ?? null,
      }),
    ),
    counters: vi.fn(() =>
      Promise.resolve({
        pendingRequests: requests.filter((item) => item.direction === 'INCOMING').length,
        pendingInvites: invites.filter((item) => item.status === 'PENDING').length,
        feedNews: 0,
      }),
    ),
    request: vi.fn<SocialPort['request']>((username) => {
      const card = directory.find((item) => item.username === username);
      if (!card) return Promise.reject(new LibraryFailure('not_found'));
      const state = stateOf(card.userId);
      if (state === 'BLOCKED') return Promise.reject(new LibraryFailure('rejected'));
      if (state === 'FRIENDS' || state === 'OUTGOING') return Promise.resolve(state);
      if (state === 'INCOMING') {
        requests = requests.filter((item) => item.userId !== card.userId);
        friends = [...friends, { ...card, since: now() }];
        return Promise.resolve('FRIENDS');
      }
      sequence += 1;
      requests = [
        ...requests,
        {
          ...card,
          friendshipId: `pedido-${String(sequence)}`,
          direction: 'OUTGOING',
          requestedAt: now(),
        },
      ];
      return Promise.resolve('OUTGOING');
    }),
    respond: vi.fn<SocialPort['respond']>((friendshipId, accept) => {
      const request = requests.find(
        (item) => item.friendshipId === friendshipId && item.direction === 'INCOMING',
      );
      if (!request) return Promise.reject(new LibraryFailure('not_found'));
      requests = requests.filter((item) => item !== request);
      if (accept) friends = [...friends, { ...cardOf(request.userId), since: now() }];
      return Promise.resolve();
    }),
    cancel: vi.fn<SocialPort['cancel']>((friendshipId) => {
      requests = requests.filter((item) => item.friendshipId !== friendshipId);
      return Promise.resolve();
    }),
    remove: vi.fn<SocialPort['remove']>((userId) => {
      friends = friends.filter((item) => item.userId !== userId);
      return Promise.resolve();
    }),
    block: vi.fn<SocialPort['block']>((userId) => {
      const card = cardOf(userId);
      friends = friends.filter((item) => item.userId !== userId);
      requests = requests.filter((item) => item.userId !== userId);
      blocked = [...blocked, { ...card, blockedAt: now() }];
      return Promise.resolve();
    }),
    unblock: vi.fn<SocialPort['unblock']>((userId) => {
      blocked = blocked.filter((item) => item.userId !== userId);
      return Promise.resolve();
    }),
    listInvites: vi.fn(() => Promise.resolve([...invites])),
    respondInvite: vi.fn<SocialPort['respondInvite']>((participantId, accept) => {
      const invite = invites.find((item) => item.participantId === participantId);
      if (!invite) return Promise.reject(new LibraryFailure('not_found'));
      if (accept && invite.status !== 'PENDING')
        return Promise.reject(new LibraryFailure('rejected'));
      invites = accept
        ? invites.map((item) =>
            item.participantId === participantId ? { ...item, status: 'ACCEPTED' as const } : item,
          )
        : invites.filter((item) => item.participantId !== participantId);
      return Promise.resolve();
    }),
  } satisfies SocialPort;

  return { social };
}
