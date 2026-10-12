import { z } from 'zod';

import { displayNameSchema, usernameSchema } from '../auth/schemas';
import { VISIBILITIES, type VisibilitySettings } from './types';

export const visibilitySchema = z.enum(VISIBILITIES);

export const timezoneSchema = z.string().trim().min(1, 'Escolha um fuso horário.');

export const bioSchema = z
  .string()
  .max(500, 'A bio pode ter no máximo 500 caracteres.')
  .transform((value) => value.trim());

export const visibilitySettingsSchema = z.object({
  profileVisibility: visibilitySchema,
  libraryVisibility: visibilitySchema,
  defaultGameVisibility: visibilitySchema,
  defaultCompletionVisibility: visibilitySchema,
  defaultMomentVisibility: visibilitySchema,
  defaultCaptureVisibility: visibilitySchema,
  statsVisibility: visibilitySchema,
  achievementsVisibility: visibilitySchema,
}) satisfies z.ZodType<VisibilitySettings>;

export const identitySchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  timezone: timezoneSchema,
});

export const onboardingSchema = identitySchema.extend({ visibility: visibilitySettingsSchema });

export const profileEditSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  bio: bioSchema,
});

export type IdentityValues = z.input<typeof identitySchema>;
export type OnboardingInput = z.output<typeof onboardingSchema>;
export type ProfileEditValues = z.input<typeof profileEditSchema>;
export type ProfileEditInput = z.output<typeof profileEditSchema>;

/**
 * Pré-seleção do onboarding (ADR-018 item 11, doc 04 §5): "Amigos" para
 * biblioteca, jogos, conclusões e medalhas; o resto privado. Só vale se o
 * usuário confirmar; sem confirmação, o padrão do sistema continua PRIVATE.
 */
export const ONBOARDING_VISIBILITY_PRESET: VisibilitySettings = {
  profileVisibility: 'PRIVATE',
  libraryVisibility: 'FRIENDS',
  defaultGameVisibility: 'FRIENDS',
  defaultCompletionVisibility: 'FRIENDS',
  defaultMomentVisibility: 'PRIVATE',
  defaultCaptureVisibility: 'PRIVATE',
  statsVisibility: 'PRIVATE',
  achievementsVisibility: 'FRIENDS',
};
