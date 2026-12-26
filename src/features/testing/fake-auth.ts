import { vi } from 'vitest';

import type { AuthEvent, AuthSession } from '../../domain/auth/types';
import type { AuthPort } from '../../domain/ports/auth-port';
import type { AppDependencies } from '../core/dependencies-context';
import { createFakeAccount } from './fake-account';
import { createFakeCatalog } from './fake-catalog';
import { createFakeData } from './fake-data';
import { createFakeGame } from './fake-game';
import { createFakeJourney } from './fake-journey';
import { createFakeCollections } from './fake-collections';
import { createFakeStats } from './fake-stats';
import { createFakeProgress } from './fake-progress';
import { createFakeIntegrations } from './fake-integrations';
import { createFakePrices } from './fake-prices';
import { createFakeLab } from './fake-lab';
import { createFakeCompanions } from './fake-companions';
import { createFakeReview } from './fake-review';
import { createFakePurchases } from './fake-purchases';
import { createFakeTimer } from './fake-timer';
import { createFakeFeed } from './fake-feed';
import { createFakeSocial } from './fake-social';
import { createFakeWishlist } from './fake-wishlist';
import { createFakeSync } from './fake-sync';
import { createFakeLibrary } from './fake-library';
import { createFakePublicProfiles } from './fake-public-profile';

type Listener = (event: AuthEvent, session: AuthSession | null) => void;

export const SESSION_A: AuthSession = {
  userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'alice@teste.local',
  providers: ['email'],
};

/**
 * AuthPort em memória para testes de UI. `emit` simula eventos do provedor;
 * os métodos são `vi.fn` para inspecionar chamadas e forçar erros.
 */
export function createFakeAuth(initial: AuthSession | null = null) {
  let session = initial;
  const listeners = new Set<Listener>();

  const emit = (event: AuthEvent, next: AuthSession | null) => {
    session = next;
    listeners.forEach((listener) => {
      listener(event, next);
    });
  };

  const auth = {
    getSession: vi.fn(() => Promise.resolve(session)),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    signUp: vi.fn(() => Promise.resolve({ needsEmailConfirmation: true })),
    signInWithPassword: vi.fn((email: string) => {
      emit('signed_in', { userId: SESSION_A.userId, email, providers: ['email'] });
      return Promise.resolve();
    }),
    signInWithGoogle: vi.fn(() => Promise.resolve()),
    signOut: vi.fn(() => {
      emit('signed_out', null);
      return Promise.resolve();
    }),
    requestPasswordReset: vi.fn(() => Promise.resolve()),
    updatePassword: vi.fn<(password: string, nonce?: string) => Promise<void>>(() =>
      Promise.resolve(),
    ),
    changePassword: vi.fn<(currentPassword: string, newPassword: string) => Promise<void>>(() =>
      Promise.resolve(),
    ),
    requestReauthentication: vi.fn(() => Promise.resolve()),
  } satisfies AuthPort;

  return { auth, emit };
}

export function createFakeDependencies(
  auth: AuthPort,
  overrides: Partial<AppDependencies['features']> = {},
  extras: Partial<
    Pick<
      AppDependencies,
      | 'account'
      | 'media'
      | 'data'
      | 'publicProfile'
      | 'library'
      | 'game'
      | 'journey'
      | 'stats'
      | 'catalog'
      | 'collections'
      | 'wishlist'
      | 'progress'
      | 'timer'
      | 'purchases'
      | 'companions'
      | 'lab'
      | 'review'
      | 'prices'
      | 'integrations'
      | 'social'
      | 'feed'
      | 'sync'
      | 'appUpdate'
    >
  > = {},
): AppDependencies {
  return {
    auth,
    // Conta já com onboarding concluído, salvo quando o teste passar outra.
    account: extras.account ?? createFakeAccount().account,
    data: extras.data ?? createFakeData().data,
    publicProfile: extras.publicProfile ?? createFakePublicProfiles().port,
    library: extras.library ?? createFakeLibrary().library,
    game: extras.game ?? createFakeGame().game,
    journey: extras.journey ?? createFakeJourney().journey,
    stats: extras.stats ?? createFakeStats().stats,
    catalog: extras.catalog ?? createFakeCatalog().catalog,
    collections: extras.collections ?? createFakeCollections().collections,
    wishlist: extras.wishlist ?? createFakeWishlist().wishlist,
    progress: extras.progress ?? createFakeProgress().progress,
    timer: extras.timer ?? createFakeTimer().timer,
    purchases: extras.purchases ?? createFakePurchases().purchases,
    companions: extras.companions ?? createFakeCompanions().companions,
    lab: extras.lab ?? createFakeLab().lab,
    review: extras.review ?? createFakeReview().review,
    prices: extras.prices ?? createFakePrices().prices,
    integrations: extras.integrations ?? createFakeIntegrations().integrations,
    social: extras.social ?? createFakeSocial().social,
    feed: extras.feed ?? createFakeFeed().feed,
    sync: extras.sync ?? createFakeSync().sync,
    appUpdate: extras.appUpdate ?? {
      getSnapshot: () => false,
      subscribe: () => () => undefined,
      apply: () => undefined,
    },
    media: extras.media ?? {
      cropAvatar: (file) => Promise.resolve(file),
      prepareCapture: (file) =>
        Promise.resolve({
          image: file,
          mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
          width: 1920,
          height: 1080,
          thumbnail: new Blob(['miniatura'], { type: 'image/webp' }),
        }),
    },
    features: { googleAuth: false, ...overrides },
  };
}
