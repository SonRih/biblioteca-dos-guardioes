import {
  isAccountFailure,
  type AccountErrorCode,
  type UsernameAvailability,
} from '../../domain/account/types';

const MESSAGES: Record<AccountErrorCode, string> = {
  username_taken: 'Esse nome de usuário já está em uso.',
  username_reserved: 'Esse nome de usuário é reservado. Escolha outro.',
  invalid_input: 'Algum dado não foi aceito. Confira os campos.',
  file_too_large: 'A imagem é grande demais.',
  file_type: 'Use uma imagem JPEG, PNG ou WebP.',
  not_found: 'Não encontramos seus dados. Recarregue a página.',
  network: 'Não foi possível falar com o servidor. Verifique sua conexão.',
  unknown: 'Algo deu errado. Tente de novo em instantes.',
};

export function accountErrorMessage(error: unknown): string {
  return MESSAGES[isAccountFailure(error) ? error.code : 'unknown'];
}

/** Erro de username vindo do servidor, para mostrar no próprio campo. */
export function usernameServerError(error: unknown): string | undefined {
  if (
    isAccountFailure(error) &&
    (error.code === 'username_taken' || error.code === 'username_reserved')
  ) {
    return MESSAGES[error.code];
  }
  return undefined;
}

export const USERNAME_STATUS: Record<UsernameAvailability, { text: string; ok: boolean }> = {
  available: { text: 'Disponível.', ok: true },
  current: { text: 'É o seu nome de usuário atual.', ok: true },
  taken: { text: MESSAGES.username_taken, ok: false },
  reserved: { text: MESSAGES.username_reserved, ok: false },
  invalid: { text: 'Use 3 a 30 caracteres: letras minúsculas, números e _.', ok: false },
};
