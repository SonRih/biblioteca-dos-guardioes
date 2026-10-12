import type { AuthEvent, AuthSession } from '../auth/types';

export interface SignUpInput {
  email: string;
  password: string;
  /** Enviados na metadata do cadastro; o banco valida e usa placeholder se inválidos (ADR-037). */
  username: string;
  displayName: string;
  /** URL para onde o link de confirmação de e-mail leva. */
  emailRedirectTo: string;
}

export interface SignUpResult {
  /** Com confirmação de e-mail ligada, não há sessão até o usuário confirmar. */
  needsEmailConfirmation: boolean;
}

/**
 * Porta de autenticação (ADR-026). A implementação vive em `infrastructure`;
 * a UI a recebe pela raiz de composição (ADR-036). Falhas são `AuthFailure`.
 */
export interface AuthPort {
  getSession(): Promise<AuthSession | null>;
  /** Devolve a função que cancela a inscrição. */
  onAuthStateChange(listener: (event: AuthEvent, session: AuthSession | null) => void): () => void;
  signUp(input: SignUpInput): Promise<SignUpResult>;
  signInWithPassword(email: string, password: string): Promise<void>;
  /** Redireciona o navegador para o provedor. */
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
  /** Sempre resolve igual, exista ou não a conta (sem enumeração). */
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  updatePassword(newPassword: string): Promise<void>;
}
