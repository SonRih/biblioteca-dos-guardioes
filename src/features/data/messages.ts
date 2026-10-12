import { isDataFailure, type DataErrorCode, type TrashEntity } from '../../domain/data/types';

const MESSAGES: Record<DataErrorCode, string> = {
  rate_limited: 'Você pediu uma exportação há pouco. Espere alguns minutos e tente de novo.',
  reauthentication_required:
    'Por segurança, entre de novo (há no máximo 10 minutos) e repita a exclusão.',
  reauthentication_failed: 'Senha incorreta.',
  confirmation_mismatch: 'O nome de usuário digitado não confere.',
  trash_expired: 'O prazo de 30 dias desse item já passou.',
  restore_conflict:
    'Esse jogo já está na sua biblioteca de novo. Remova o atual antes de restaurar.',
  restore_parent_first:
    'Esse item pertence a um jogo que também está na lixeira. Restaure o jogo primeiro.',
  network: 'Não foi possível falar com o servidor. Verifique sua conexão.',
  unknown: 'Algo deu errado. Tente de novo em instantes.',
};

export function dataErrorMessage(error: unknown): string {
  return MESSAGES[isDataFailure(error) ? error.code : 'unknown'];
}

export const TRASH_ENTITY_LABELS: Record<TrashEntity, string> = {
  user_game: 'Jogo da biblioteca',
  completion: 'Conclusão',
  session: 'Sessão',
  moment: 'Momento',
  capture: 'Captura',
  achievement: 'Conquista do jogo',
  user_game_platform: 'Plataforma',
  private_note: 'Nota privada',
  participant: 'Participante',
};
