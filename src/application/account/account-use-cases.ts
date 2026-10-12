import {
  onboardingSchema,
  profileEditSchema,
  visibilitySettingsSchema,
  type ProfileEditValues,
} from '../../domain/account/schemas';
import {
  AccountFailure,
  AVATAR_MAX_BYTES,
  AVATAR_MIME_TYPES,
  type Profile,
  type VisibilitySettings,
} from '../../domain/account/types';
import type { AccountPort, ProfileUpdate } from '../../domain/ports/account-port';

/** Casos de uso de conta (ADR-026): validam com Zod e chamam a porta. */

export function completeOnboarding(account: AccountPort, values: unknown): Promise<void> {
  return account.completeOnboarding(onboardingSchema.parse(values));
}

/** Envia só o que mudou (evita esbarrar em checagens de campos intactos). */
export async function updateProfile(
  account: AccountPort,
  current: Profile,
  values: ProfileEditValues,
): Promise<void> {
  const data = profileEditSchema.parse(values);
  const update: ProfileUpdate = {};
  if (data.username !== current.username) update.username = data.username;
  if (data.displayName !== current.displayName) update.displayName = data.displayName;
  if (data.bio !== (current.bio ?? '')) update.bio = data.bio;
  if (Object.keys(update).length > 0) {
    await account.updateProfile(current.id, update);
  }
}

export async function updateVisibility(
  account: AccountPort,
  userId: string,
  values: VisibilitySettings,
): Promise<void> {
  await account.updateSettings(userId, visibilitySettingsSchema.parse(values));
}

/** Tamanho máximo da foto escolhida; o arquivo enviado (recortado) respeita o limite do bucket. */
export const AVATAR_INPUT_MAX_BYTES = 10 * 1024 * 1024;

export function validateAvatarInput(file: File): void {
  if (!(AVATAR_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new AccountFailure('file_type');
  }
  if (file.size > AVATAR_INPUT_MAX_BYTES) {
    throw new AccountFailure('file_too_large');
  }
}

/**
 * Troca o avatar: valida a escolha, aplica o recorte quadrado (função injetada,
 * pois depende do navegador) e confere o limite final de 2 MB antes de enviar.
 */
export async function changeAvatar(
  account: AccountPort,
  profile: Profile,
  file: File,
  crop: (file: Blob) => Promise<Blob>,
): Promise<string> {
  validateAvatarInput(file);
  const image = await crop(file);
  if (image.size > AVATAR_MAX_BYTES) {
    throw new AccountFailure('file_too_large');
  }
  return account.replaceAvatar(profile.id, image, profile.avatarPath);
}
