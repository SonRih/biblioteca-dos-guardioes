import { LibraryFailure } from '../../domain/library/types';

/** Texto humano para uma rejeição do servidor durante o envio (nunca técnico). */
export function describeSyncError(error: unknown): string {
  if (error instanceof LibraryFailure) {
    switch (error.code) {
      case 'not_found':
        return 'Este item não existe mais (foi removido ou nunca chegou ao servidor).';
      case 'already_in_library':
        return 'Este jogo já está na sua biblioteca.';
      case 'invalid_input':
        return 'O servidor recusou os dados desta alteração.';
      case 'forbidden':
        return 'Você não tem permissão para esta alteração.';
      case 'rejected':
        return 'O servidor não aceitou esta alteração.';
      case 'rate_limited':
        return 'Muitas ações em pouco tempo. Tente de novo daqui a pouco.';
      default:
        return 'Não foi possível enviar esta alteração.';
    }
  }
  return 'Não foi possível enviar esta alteração.';
}

export function isDuplicateFailure(error: unknown): boolean {
  return error instanceof LibraryFailure && error.code === 'already_in_library';
}
