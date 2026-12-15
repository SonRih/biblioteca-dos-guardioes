import type { CompletionKind, MomentType, Participant, PlayMode } from '../../domain/journey/types';
import type { DatePrecision } from '../../domain/library/types';

export const COMPLETION_KIND_LABELS: Record<CompletionKind, string> = {
  MAIN: 'História principal',
  MAIN_PLUS_EXTRAS: 'História + extras',
  FULL: '100%',
  CHALLENGE: 'Desafio',
  OTHER: 'Outro',
};

export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  SOLO: 'Solo',
  COOP_LOCAL: 'Co-op local',
  COOP_ONLINE: 'Co-op online',
};

export const MOMENT_TYPE_LABELS: Record<MomentType, string> = {
  MOMENT: 'Momento',
  MILESTONE: 'Marco',
  FUNNY: 'Engraçado',
  OTHER: 'Outro',
};

export const PRECISION_LABELS: Record<DatePrecision, string> = {
  DAY: 'Dia',
  MONTH: 'Mês',
  YEAR: 'Ano',
  UNKNOWN: 'Não lembro',
};

/** Selo de data parcial ao lado da data (doc 18 §4.2: nada fingido como dia exato). */
export function precisionHint(precision: DatePrecision): string | null {
  return precision === 'MONTH' ? 'só o mês' : precision === 'YEAR' ? 'só o ano' : null;
}

/** Participante como o dono lê: amigo marcado mostra a resposta ("aguardando" até aceitar). */
export function participantLabel(participant: Participant): string {
  if (participant.status === 'PENDING') return `${participant.name} (aguardando)`;
  if (participant.status === 'DECLINED') return `${participant.name} (recusou)`;
  return participant.name;
}
