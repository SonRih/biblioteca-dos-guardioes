import { vi } from 'vitest';

import type { OnboardingInput } from '../../domain/account/schemas';
import type { Account, Settings, UsernameAvailability } from '../../domain/account/types';
import type { AccountPort, ProfileUpdate, SettingsUpdate } from '../../domain/ports/account-port';
import { SESSION_A } from './fake-auth';

export function makeAccount(
  overrides: { onboarded?: boolean; avatarPath?: string | null } = {},
): Account {
  return {
    profile: {
      id: SESSION_A.userId,
      username: 'alice',
      displayName: 'Alice Guardiã',
      avatarPath: overrides.avatarPath ?? null,
      bio: null,
    },
    settings: {
      timezone: 'America/Sao_Paulo',
      look: null,
      onboardingCompletedAt: overrides.onboarded === false ? null : '2026-10-12T12:00:00Z',
      profileVisibility: 'PRIVATE',
      libraryVisibility: 'PRIVATE',
      defaultGameVisibility: 'PRIVATE',
      defaultCompletionVisibility: 'PRIVATE',
      defaultMomentVisibility: 'PRIVATE',
      defaultCaptureVisibility: 'PRIVATE',
      statsVisibility: 'PRIVATE',
      achievementsVisibility: 'PRIVATE',
    },
  };
}

/** AccountPort em memória: as escritas atualizam a conta devolvida depois. */
export function createFakeAccount(initial: Account = makeAccount()) {
  let current = initial;

  const account = {
    getAccount: vi.fn(() => Promise.resolve(current)),
    isUsernameAvailable: vi.fn<(username: string) => Promise<UsernameAvailability>>(() =>
      Promise.resolve('available'),
    ),
    completeOnboarding: vi.fn((input: OnboardingInput) => {
      current = {
        profile: { ...current.profile, username: input.username, displayName: input.displayName },
        settings: {
          ...current.settings,
          ...input.visibility,
          timezone: input.timezone,
          onboardingCompletedAt: '2026-10-13T12:00:00Z',
        },
      };
      return Promise.resolve();
    }),
    updateProfile: vi.fn((_userId: string, update: ProfileUpdate) => {
      current = { ...current, profile: { ...current.profile, ...update } };
      return Promise.resolve();
    }),
    updateSettings: vi.fn((_userId: string, update: SettingsUpdate) => {
      const settings: Settings = { ...current.settings, ...update };
      current = { ...current, settings };
      return Promise.resolve(settings);
    }),
    replaceAvatar: vi.fn<AccountPort['replaceAvatar']>(() => {
      const path = `${SESSION_A.userId}/avatar/nova.webp`;
      current = { ...current, profile: { ...current.profile, avatarPath: path } };
      return Promise.resolve(path);
    }),
    removeAvatar: vi.fn(() => {
      current = { ...current, profile: { ...current.profile, avatarPath: null } };
      return Promise.resolve();
    }),
    getAvatarUrl: vi.fn((path: string) => Promise.resolve(`https://storage.teste/${path}`)),
  } satisfies AccountPort;

  return { account, current: () => current };
}
