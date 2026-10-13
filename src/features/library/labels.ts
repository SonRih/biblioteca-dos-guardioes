import type { HoldReason, TrackingMode, UserGameStatus } from '../../domain/library/types';

/** Rótulos em PT-BR, na linguagem pessoal do doc 03. */
export const STATUS_LABELS: Record<UserGameStatus, string> = {
  BACKLOG: 'Na fila',
  PLAYING: 'Jogando',
  ON_HOLD: 'Pausado',
  DROPPED: 'Abandonado',
  COMPLETED: 'Concluído',
};

export const HOLD_REASON_LABELS: Record<HoldReason, string> = {
  WAITING_GROUP: 'Aguardando o grupo',
  WAITING_CONTENT: 'Aguardando atualização ou DLC',
  TAKING_BREAK: 'Dando um tempo',
  OTHER: 'Outro motivo',
};

export const TRACKING_LABELS: Record<TrackingMode, { label: string; hint: string }> = {
  STORY: { label: 'Com final', hint: 'Jogos que você zera (e pode rejogar).' },
  OPEN_ENDED: {
    label: 'Contínuo',
    hint: 'Jogos sem fim definido: multijogador, sandbox, serviço.',
  },
};

export const RELATION_LABELS: Record<string, string> = {
  REMAKE_OF: 'remake',
  REMASTER_OF: 'remaster',
  PORT_OF: 'versão',
  EDITION_OF: 'edição',
  SEQUEL_OF: 'sequência',
};

/** "Pausado · Aguardando o grupo" ou só o status. */
export function statusText(item: {
  status: UserGameStatus;
  holdReason: HoldReason | null;
}): string {
  return item.holdReason
    ? `${STATUS_LABELS[item.status]} · ${HOLD_REASON_LABELS[item.holdReason]}`
    : STATUS_LABELS[item.status];
}
