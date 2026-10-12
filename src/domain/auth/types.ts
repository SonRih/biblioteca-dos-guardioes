/** Sessão autenticada, independente do provedor (ADR-026). */
export interface AuthSession {
  userId: string;
  email: string | null;
  /** Provedores de login da conta (ex.: "email", "google"). "email" = tem senha. */
  providers: string[];
}

/**
 * Falhas de autenticação que a interface sabe explicar. Qualquer outra vira
 * `unknown`; detalhes do provedor nunca chegam à tela (doc 05: erros genéricos).
 */
export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'weak_password'
  | 'same_password'
  | 'rate_limited'
  | 'session_expired'
  | 'reauthentication_needed'
  | 'network'
  | 'unknown';

export class AuthFailure extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AuthFailure';
    this.code = code;
  }
}

export function isAuthFailure(error: unknown): error is AuthFailure {
  return error instanceof AuthFailure;
}

/** Eventos que a interface precisa distinguir. */
export type AuthEvent = 'signed_in' | 'signed_out' | 'password_recovery' | 'updated';
