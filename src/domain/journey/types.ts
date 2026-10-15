import type { Visibility } from '../account/types';
import type { PartialDate } from '../library/types';

/** Tipo da conclusão (doc 06 §2.3). FULL = 100% segundo o usuário, não conquistas. */
export const COMPLETION_KINDS = ['MAIN', 'MAIN_PLUS_EXTRAS', 'FULL', 'CHALLENGE', 'OTHER'] as const;
export type CompletionKind = (typeof COMPLETION_KINDS)[number];

export const PLAY_MODES = ['SOLO', 'COOP_LOCAL', 'COOP_ONLINE'] as const;
export type PlayMode = (typeof PLAY_MODES)[number];

/** Momentos e marcos (ADR-015). MILESTONE destaca marcos de jogos contínuos. */
export const MOMENT_TYPES = ['MOMENT', 'MILESTONE', 'FUNNY', 'OTHER'] as const;
export type MomentType = (typeof MOMENT_TYPES)[number];

/** Sessão: data local da jogada (sempre dia), duração de 1 s a 24 h (doc 06 §5.7). */
export interface Session {
  id: string;
  localDate: string;
  durationSeconds: number;
  platformId: string | null;
  note: string | null;
  createdAt: string;
}

/** Participante por nome (GUEST): dado privado do dono da conclusão (ADR-014). */
export interface Participant {
  id: string;
  name: string;
}

export interface Completion {
  id: string;
  completedOn: PartialDate;
  kind: CompletionKind;
  mode: PlayMode;
  platformId: string | null;
  durationSeconds: number | null;
  rating: number | null;
  notes: string | null;
  visibility: Visibility;
  participants: Participant[];
  createdAt: string;
}

export interface Moment {
  id: string;
  type: MomentType;
  title: string | null;
  body: string | null;
  occurredOn: PartialDate;
  completionId: string | null;
  visibility: Visibility;
  createdAt: string;
}

/** O que as abas Jornada e Conclusões leem de um jogo. */
export interface Journey {
  userGameId: string;
  sessions: Session[];
  completions: Completion[];
  moments: Moment[];
}

export interface SessionInput {
  /** YYYY-MM-DD, no fuso do usuário. */
  localDate: string;
  /** Fuso IANA em que `localDate` foi calculada (gravado na criação). */
  timeZone: string;
  durationSeconds: number;
  platformId: string | null;
  note: string | null;
}

export interface CompletionInput {
  completedOn: PartialDate;
  kind: CompletionKind;
  mode: PlayMode;
  platformId: string | null;
  durationSeconds: number | null;
  rating: number | null;
  notes: string | null;
  /** Nulo = padrão do usuário (ao criar) ou manter (ao editar). */
  visibility: Visibility | null;
  participants: string[];
  /** Só ao criar: marca o jogo como Concluído se ainda não estiver. */
  markCompleted: boolean;
}
