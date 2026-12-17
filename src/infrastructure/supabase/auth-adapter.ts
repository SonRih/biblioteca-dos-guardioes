import { AuthError, type AuthChangeEvent, type Session } from '@supabase/supabase-js';

import {
  AuthFailure,
  type AuthErrorCode,
  type AuthEvent,
  type AuthSession,
} from '../../domain/auth/types';
import type { AuthPort } from '../../domain/ports/auth-port';
import type { AppSupabaseClient } from './client';

/** Códigos do Supabase Auth que a interface distingue; o resto vira `unknown`. */
const ERROR_CODES: Record<string, AuthErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'email_not_confirmed',
  weak_password: 'weak_password',
  same_password: 'same_password',
  over_request_rate_limit: 'rate_limited',
  over_email_send_rate_limit: 'rate_limited',
  session_not_found: 'session_expired',
  session_expired: 'session_expired',
  refresh_token_not_found: 'session_expired',
  reauthentication_needed: 'reauthentication_needed',
  reauthentication_not_valid: 'reauthentication_needed',
};

export function toAuthFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) {
    return error;
  }
  if (error instanceof AuthError) {
    const code = error.code ? ERROR_CODES[error.code] : undefined;
    if (code) {
      return new AuthFailure(code);
    }
    if (error.status === 429) {
      return new AuthFailure('rate_limited');
    }
    if (error.name === 'AuthRetryableFetchError') {
      return new AuthFailure('network');
    }
    return new AuthFailure('unknown');
  }
  if (error instanceof TypeError) {
    // fetch falhou antes de chegar ao servidor.
    return new AuthFailure('network');
  }
  return new AuthFailure('unknown');
}

function toSession(session: Session | null): AuthSession | null {
  if (!session) {
    return null;
  }
  const providers: unknown = session.user.app_metadata.providers;
  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    providers: Array.isArray(providers)
      ? providers.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

function toEvent(event: AuthChangeEvent): AuthEvent | null {
  switch (event) {
    case 'INITIAL_SESSION':
    case 'SIGNED_IN':
    case 'TOKEN_REFRESHED':
      return 'signed_in';
    case 'SIGNED_OUT':
      return 'signed_out';
    case 'PASSWORD_RECOVERY':
      return 'password_recovery';
    case 'USER_UPDATED':
      return 'updated';
    default:
      return null;
  }
}

async function run<R extends { error: AuthError | null }>(operation: () => Promise<R>): Promise<R> {
  let result: R;
  try {
    result = await operation();
  } catch (error) {
    throw toAuthFailure(error);
  }
  if (result.error) {
    throw toAuthFailure(result.error);
  }
  return result;
}

export function createSupabaseAuthAdapter(client: AppSupabaseClient): AuthPort {
  return {
    async getSession() {
      const { data } = await run(() => client.auth.getSession());
      return toSession(data.session);
    },

    onAuthStateChange(listener) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        const mapped = toEvent(event);
        if (mapped) {
          listener(mapped, toSession(session));
        }
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },

    async signUp(input) {
      const { data } = await run(() =>
        client.auth.signUp({
          email: input.email,
          password: input.password,
          options: {
            emailRedirectTo: input.emailRedirectTo,
            // Nomes conforme o trigger de cadastro (ADR-037).
            data: { username: input.username, display_name: input.displayName },
          },
        }),
      );
      return { needsEmailConfirmation: data.session === null };
    },

    async signInWithPassword(email, password) {
      await run(() => client.auth.signInWithPassword({ email, password }));
    },

    async signInWithGoogle(redirectTo) {
      await run(() =>
        client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo, scopes: 'openid email profile' },
        }),
      );
    },

    async signOut(scope = 'local') {
      await run(() => client.auth.signOut({ scope }));
    },

    async requestPasswordReset(email, redirectTo) {
      await run(() => client.auth.resetPasswordForEmail(email, { redirectTo }));
    },

    async updatePassword(newPassword, nonce) {
      await run(() =>
        client.auth.updateUser(
          nonce ? { password: newPassword, nonce } : { password: newPassword },
        ),
      );
    },

    async changePassword(currentPassword, newPassword) {
      const { data } = await run(() => client.auth.getSession());
      const email = data.session?.user.email;
      if (!email) {
        throw new AuthFailure('unknown');
      }
      // Prova a senha atual (o Auth confere) antes de trocar; a sessão é renovada.
      await run(() => client.auth.signInWithPassword({ email, password: currentPassword }));
      await run(() =>
        client.auth.updateUser({ password: newPassword, current_password: currentPassword }),
      );
    },

    async requestReauthentication() {
      await run(() => client.auth.reauthenticate());
    },
  };
}
