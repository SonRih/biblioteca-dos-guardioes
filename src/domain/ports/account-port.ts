import type { OnboardingInput } from '../account/schemas';
import type { Account, Settings, UsernameAvailability, VisibilitySettings } from '../account/types';

export interface ProfileUpdate {
  username?: string;
  displayName?: string;
  bio?: string | null;
}

export type SettingsUpdate = Partial<VisibilitySettings> & { timezone?: string };

/**
 * Conta do usuário logado: perfil, bio, configurações e avatar (ADR-026).
 * Tudo passa pela RLS; falhas são `AccountFailure`.
 */
export interface AccountPort {
  getAccount(userId: string): Promise<Account>;
  isUsernameAvailable(username: string): Promise<UsernameAvailability>;
  completeOnboarding(input: OnboardingInput): Promise<void>;
  updateProfile(userId: string, update: ProfileUpdate): Promise<void>;
  updateSettings(userId: string, update: SettingsUpdate): Promise<Settings>;
  /** Envia a imagem já processada e aponta o perfil para ela; remove a anterior. */
  replaceAvatar(userId: string, image: Blob, previousPath: string | null): Promise<string>;
  removeAvatar(userId: string, path: string): Promise<void>;
  /** URL temporária (o bucket é privado). */
  getAvatarUrl(path: string): Promise<string>;
}
