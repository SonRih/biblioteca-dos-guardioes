import {
  passwordResetRequestSchema,
  passwordUpdateSchema,
  signInSchema,
  signUpSchema,
  type PasswordResetRequestValues,
  type PasswordUpdateValues,
  type SignInValues,
  type SignUpValues,
} from '../../domain/auth/schemas';
import type { AuthPort, SignUpResult } from '../../domain/ports/auth-port';

/**
 * Casos de uso de conta (ADR-026): validam com Zod e chamam a porta. As rotas
 * de retorno são montadas a partir da origem da aplicação.
 */
export const AUTH_ROUTES = {
  callback: '/auth/callback',
  resetPassword: '/redefinir-senha',
} as const;

export function signUp(
  auth: AuthPort,
  values: SignUpValues,
  origin: string,
): Promise<SignUpResult> {
  const data = signUpSchema.parse(values);
  return auth.signUp({
    email: data.email,
    password: data.password,
    username: data.username,
    displayName: data.displayName,
    emailRedirectTo: `${origin}${AUTH_ROUTES.callback}`,
  });
}

export function signIn(auth: AuthPort, values: SignInValues): Promise<void> {
  const data = signInSchema.parse(values);
  return auth.signInWithPassword(data.email, data.password);
}

export function signInWithGoogle(auth: AuthPort, origin: string): Promise<void> {
  return auth.signInWithGoogle(`${origin}${AUTH_ROUTES.callback}`);
}

export function requestPasswordReset(
  auth: AuthPort,
  values: PasswordResetRequestValues,
  origin: string,
): Promise<void> {
  const data = passwordResetRequestSchema.parse(values);
  return auth.requestPasswordReset(data.email, `${origin}${AUTH_ROUTES.resetPassword}`);
}

export function updatePassword(auth: AuthPort, values: PasswordUpdateValues): Promise<void> {
  const data = passwordUpdateSchema.parse(values);
  return auth.updatePassword(data.password);
}
