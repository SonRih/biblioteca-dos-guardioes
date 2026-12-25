import type { CharacterLook } from '../characters/look';

/** Visibilidade (ADR-018). Ordem: da mais para a menos restritiva. */
export const VISIBILITIES = ['PRIVATE', 'FRIENDS', 'PUBLIC'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** Visibilidade efetiva = a mais restritiva da cadeia (ADR-018), como no banco. */
export function effectiveVisibility(...chain: Visibility[]): Visibility {
  return chain.reduce<Visibility>(
    (current, next) =>
      VISIBILITIES.indexOf(next) < VISIBILITIES.indexOf(current) ? next : current,
    'PUBLIC',
  );
}

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  bio: string | null;
  /** Título equipado (ADR-054); faz parte do cartão. */
  title?: string | null;
  /** Borda equipada (`asset_ref`). */
  border?: string | null;
  /** Banner equipado (`asset_ref`, Fase 13A). */
  banner?: string | null;
}

/** Seções com visibilidade configurável (doc 04 §5). */
export interface VisibilitySettings {
  profileVisibility: Visibility;
  libraryVisibility: Visibility;
  defaultGameVisibility: Visibility;
  defaultCompletionVisibility: Visibility;
  defaultMomentVisibility: Visibility;
  defaultCaptureVisibility: Visibility;
  statsVisibility: Visibility;
  achievementsVisibility: Visibility;
}

export interface Settings extends VisibilitySettings {
  timezone: string;
  onboardingCompletedAt: string | null;
  /** Personagem do jogador (ADR-092); nulo = o padrão. */
  look: CharacterLook | null;
}

export interface Account {
  profile: Profile;
  settings: Settings;
}

export type UsernameAvailability = 'available' | 'current' | 'taken' | 'reserved' | 'invalid';

/** Falhas de conta que a interface explica; o resto é `unknown`. */
export type AccountErrorCode =
  | 'username_taken'
  | 'username_reserved'
  | 'invalid_input'
  | 'file_too_large'
  | 'file_type'
  | 'not_found'
  | 'network'
  | 'unknown';

export class AccountFailure extends Error {
  readonly code: AccountErrorCode;

  constructor(code: AccountErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AccountFailure';
    this.code = code;
  }
}

export function isAccountFailure(error: unknown): error is AccountFailure {
  return error instanceof AccountFailure;
}

/** Avatar: tipos aceitos e limite do bucket `avatars` (decisão da Fase 1). */
export const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
/** Lado do avatar gerado pelo recorte quadrado. */
export const AVATAR_SIZE_PX = 512;
