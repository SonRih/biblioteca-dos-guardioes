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
  /** `global` encerra a sessão em todos os dispositivos. */
  signOut(scope?: 'local' | 'global'): Promise<void>;
  /** Sempre resolve igual, exista ou não a conta (sem enumeração). */
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  /**
   * Troca a senha. Com login antigo, o Auth exige reautenticação
   * (`reauthentication_needed`): peça o código e reenvie com `nonce`.
   */
  updatePassword(newPassword: string, nonce?: string): Promise<void>;
  /**
   * Troca a senha de quem já tem uma, provando a senha atual: o Auth confere a atual
   * (login) e o servidor confere de novo, quando "Require current password when
   * updating" está ligado. Senha atual errada → `invalid_credentials`.
   */
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** Envia ao e-mail do usuário o código de reautenticação. */
  requestReauthentication(): Promise<void>;
}
