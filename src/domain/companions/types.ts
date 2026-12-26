import type { CharacterLook } from '../characters/look';
import type { PlayMode } from '../journey/types';
import type { DatePrecision } from '../library/types';
import type { HeroPose } from './display';

/**
 * Companheiro de jornada (Fase 14.2A, ADR-071): quem joga com o usuário, cadastrado uma vez.
 * Privado do dono; pode estar ligado a um amigo do site (a ligação só vale enquanto forem amigos).
 */
export interface Companion {
  id: string;
  name: string;
  nickname: string | null;
  note: string | null;
  color: string | null;
  icon: string | null;
  /** Foto do herói (bucket privado; só o dono vê). */
  photoPath: string | null;
  /** Personagem que o dono montou (ADR-092); nulo = o boneco padrão dele. */
  look: CharacterLook | null;
  /** Título em exibição (ADR-099), conquistado pelo que zeraram juntos. */
  titleKey: string | null;
  /** Sala escolhida, de 1 a 5; nulo acompanha o nível de parceria. */
  roomLevel: number | null;
  /** Pose no pedestal; nulo = de pé. */
  pose: HeroPose | null;
  /** Fixado em destaque no Salão (no máximo um). */
  pinned: boolean;
  linkedUserId: string | null;
  linkedUsername: string | null;
  linkedDisplayName: string | null;
  completionsCount: number;
  gamesCount: number;
  /** Jogos diferentes zerados juntos nos últimos 12 meses (destaque automático). */
  gamesLast12m: number;
  firstCompletedOn: string | null;
  lastCompletedOn: string | null;
  /** Soma do tempo para zerar das conclusões juntos que têm tempo informado (doc 18). */
  togetherSeconds: number;
  withDuration: number;
}

/** Um zeramento recente feito junto (Salão, Fase 14.4C). */
export interface TogetherCompletion {
  completionId: string;
  userGameId: string;
  title: string;
  coverUrl: string | null;
  completedOn: string | null;
  precision: DatePrecision;
  heroes: { id: string; name: string }[];
}

/** Números da parceria (Fase 14.4C, doc 18 regra 35). */
export interface CompanionOverview {
  heroes: number;
  gamesTogether: number;
  completionsTogether: number;
  /** Conclusões juntos com data (numerador da taxa de co-op). */
  togetherDated: number;
  /** Conclusões com data (denominador da taxa de co-op). */
  datedCompletions: number;
  togetherSeconds: number;
  togetherWithDuration: number;
  recent: TogetherCompletion[];
}

export interface CompanionInput {
  id: string;
  name: string;
  nickname?: string | null;
  note?: string | null;
  color?: string | null;
  icon?: string | null;
}

/** Conclusão feita com um companheiro (cada jogo é clicável no app). */
export interface CompanionCompletion {
  completionId: string;
  userGameId: string;
  gameId: string;
  title: string;
  coverUrl: string | null;
  completedOn: string | null;
  precision: DatePrecision;
  kind: string;
  mode: PlayMode;
  rating: number | null;
}

export type CompanionErrorCode =
  | 'name_taken'
  | 'in_use'
  | 'not_friends'
  | 'friend_already_linked'
  | 'different_friends'
  | 'not_found'
  | 'photo_invalid'
  | 'not_owned'
  | 'invalid_input'
  | 'network'
  | 'unknown';

export class CompanionFailure extends Error {
  readonly code: CompanionErrorCode;

  constructor(code: CompanionErrorCode) {
    super(code);
    this.name = 'CompanionFailure';
    this.code = code;
  }
}

export function isCompanionFailure(error: unknown): error is CompanionFailure {
  return error instanceof CompanionFailure;
}

export const COMPANION_ERROR_MESSAGES: Record<CompanionErrorCode, string> = {
  name_taken: 'Você já tem um companheiro com esse nome (maiúsculas e acentos não contam).',
  in_use: 'Esse companheiro tem conclusões. Junte com outro para não perder o histórico.',
  not_friends: 'Só dá para ligar a quem é seu amigo no app.',
  friend_already_linked: 'Esse amigo já está ligado a outro companheiro.',
  different_friends: 'Os dois estão ligados a amigos diferentes; desligue um antes de juntar.',
  not_found: 'Esse companheiro não existe mais.',
  photo_invalid: 'Não foi possível usar essa foto. Use JPEG, PNG ou WebP de até 10 MB.',
  not_owned: 'Essa peça ainda não é sua. Troque a roupa ou o chapéu para salvar.',
  invalid_input: 'Confira o nome e os campos preenchidos.',
  network: 'Sem conexão agora. Nada mudou; tente de novo.',
  unknown: 'Não foi possível concluir agora. Nada mudou; tente de novo.',
};

/** Nome com apelido: "SonecaDC (Soneca)". */
export function companionLabel(companion: Pick<Companion, 'name' | 'nickname'>): string {
  return companion.nickname ? `${companion.name} (${companion.nickname})` : companion.name;
}

/** Mesma regra do banco: sem maiúsculas, sem acentos e espaços colapsados. */
export function companionKey(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function findCompanionByName<T extends Pick<Companion, 'name'>>(
  companions: readonly T[],
  name: string,
): T | undefined {
  const key = companionKey(name);
  return companions.find((companion) => companionKey(companion.name) === key);
}
