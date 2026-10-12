import { isAuthFailure, type AuthErrorCode } from '../../domain/auth/types';

/**
 * Mensagens de erro em PT-BR. Login inválido não diz se o e-mail existe
 * (doc 05: erros genéricos, sem enumeração).
 */
const MESSAGES: Record<AuthErrorCode, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos.',
  weak_password: 'Essa senha é fraca demais. Use pelo menos 8 caracteres, com letras e números.',
  same_password: 'A nova senha precisa ser diferente da atual.',
  rate_limited: 'Muitas tentativas em pouco tempo. Espere um pouco e tente de novo.',
  session_expired: 'Sua sessão expirou. Entre de novo.',
  reauthentication_needed: 'Por segurança, entre de novo antes de trocar a senha.',
  network: 'Não foi possível falar com o servidor. Verifique sua conexão.',
  unknown: 'Algo deu errado. Tente de novo em instantes.',
};

export function authErrorMessage(error: unknown): string {
  return MESSAGES[isAuthFailure(error) ? error.code : 'unknown'];
}
