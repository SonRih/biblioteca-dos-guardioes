import { vi } from 'vitest';

import type { AuthEvent, AuthSession } from '../../domain/auth/types';
import type { AuthPort } from '../../domain/ports/auth-port';
import type { AppDependencies } from '../core/dependencies-context';

type Listener = (event: AuthEvent, session: AuthSession | null) => void;

export const SESSION_A: AuthSession = {
  userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'alice@teste.local',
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
      emit('signed_in', { userId: SESSION_A.userId, email });
      return Promise.resolve();
    }),
    signInWithGoogle: vi.fn(() => Promise.resolve()),
    signOut: vi.fn(() => {
      emit('signed_out', null);
      return Promise.resolve();
    }),
    requestPasswordReset: vi.fn(() => Promise.resolve()),
    updatePassword: vi.fn(() => Promise.resolve()),
  } satisfies AuthPort;

  return { auth, emit };
}

export function createFakeDependencies(
  auth: AuthPort,
  overrides: Partial<AppDependencies['features']> = {},
): AppDependencies {
  return { auth, features: { googleAuth: false, ...overrides } };
}
