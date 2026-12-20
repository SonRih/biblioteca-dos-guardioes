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

/** Resposta do amigo marcado (ADR-014). O dono vê o estado real; terceiros só `ACCEPTED`. */
export type ParticipantInviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

/**
 * Participante da conclusão. Sem `userId`, é um nome solto (GUEST), dado privado do
 * dono (ADR-014). Com `userId`, é um amigo marcado (USER): nasce pendente e `name`
 * é o nome de exibição atual dele.
 */
export interface Participant {
  id: string;
  name: string;
  userId?: string;
  status?: ParticipantInviteStatus;
}

/** Nomes soltos e amigos marcados como a tela os mostra logo após salvar (o servidor confirma depois). */
export function participantsFromInput(
  completionId: string,
  input: Pick<CompletionInput, 'participants' | 'friendIds'>,
  existing: readonly Participant[] = [],
  friendNames: ReadonlyMap<string, string> = new Map(),
): Participant[] {
  const friendIds =
    input.friendIds ?? existing.flatMap((item) => (item.userId ? [item.userId] : []));
  const friends = friendIds.map(
    (userId): Participant =>
      existing.find((item) => item.userId === userId) ?? {
        id: `${completionId}-u-${userId}`,
        name: friendNames.get(userId) ?? 'Amigo',
        userId,
        status: 'PENDING',
      },
  );
  const guests = input.participants.map((name, index) => ({
    id: `${completionId}-p${String(index)}`,
    name,
  }));
  return [...guests, ...friends];
}

export interface Completion {
  id: string;
  completedOn: PartialDate;
  kind: CompletionKind;
  mode: PlayMode;
  platformId: string | null;
  durationSeconds: number | null;
  rating: number | null;
  /** Dificuldade declarada (14.3A); segue a visibilidade da conclusão, como a nota. */
  difficulty?: string | null;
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
/** Captura enviada pelo usuário (doc 06 §6). URLs assinadas, de curta duração. */
export interface Capture {
  id: string;
  caption: string | null;
  takenOn: PartialDate;
  completionId: string | null;
  momentId: string | null;
  visibility: Visibility;
  width: number | null;
  height: number | null;
  /** Original (visualização ampliada). */
  url: string | null;
  /** Miniatura da galeria; sem miniatura, a galeria usa o original. */
  thumbUrl: string | null;
  createdAt: string;
}

/** Conquista do jogo registrada à mão (ADR-027). */
export interface Achievement {
  id: string;
  name: string;
  description: string | null;
  unlockedOn: PartialDate;
  iconUrl: string | null;
  createdAt: string;
}

export interface Journey {
  userGameId: string;
  sessions: Session[];
  completions: Completion[];
  moments: Moment[];
  captures: Capture[];
  achievements: Achievement[];
}

export interface MomentInput {
  type: MomentType;
  title: string | null;
  body: string | null;
  occurredOn: PartialDate;
  completionId: string | null;
  /** Nulo = padrão do usuário (ao criar) ou manter (ao editar). */
  visibility: Visibility | null;
}

/** Imagem já preparada no cliente (compressão e miniatura, ADR-042). */
export interface CaptureUpload {
  image: Blob;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  thumbnail: Blob | null;
}

export interface CaptureDetails {
  caption: string | null;
  takenOn: PartialDate;
  completionId: string | null;
  momentId: string | null;
  visibility: Visibility | null;
}

export interface AchievementInput {
  name: string;
  description: string | null;
  unlockedOn: PartialDate;
  iconUrl: string | null;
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
  /** Dificuldade (até 40 caracteres). Ausente = manter; nulo = nenhuma. */
  difficulty?: string | null;
  notes: string | null;
  /** Nulo = padrão do usuário (ao criar) ou manter (ao editar). */
  visibility: Visibility | null;
  participants: string[];
  /** Amigos marcados (ids de perfil). Nulo = não mexer; vazio = nenhum. */
  friendIds: string[] | null;
  /** Só ao criar: marca o jogo como Concluído se ainda não estiver. */
  markCompleted: boolean;
}
