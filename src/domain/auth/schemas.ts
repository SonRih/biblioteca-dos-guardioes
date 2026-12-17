import { z } from 'zod';

/**
 * Validação de formulários de conta (UX). As regras espelham o banco e o Auth
 * (doc 04 §5, config.toml), que continuam sendo a barreira real (ADR-026).
 */

// Limite do bcrypt usado pelo Auth: bytes além de 72 são ignorados.
const PASSWORD_MAX = 72;

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Informe seu e-mail.')
  .max(254, 'E-mail longo demais.')
  .pipe(z.email('E-mail inválido.'));

/** Mínimo 8, com letras e números (auth.password_requirements = letters_digits). */
export const newPasswordSchema = z
  .string()
  .min(8, 'A senha precisa de pelo menos 8 caracteres.')
  .max(PASSWORD_MAX, `A senha pode ter no máximo ${String(PASSWORD_MAX)} caracteres.`)
  .regex(/[A-Za-z]/, 'Use pelo menos uma letra.')
  .regex(/\d/, 'Use pelo menos um número.');

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'O nome de usuário precisa de 3 a 30 caracteres.')
  .max(30, 'O nome de usuário precisa de 3 a 30 caracteres.')
  .regex(/^[a-z0-9_]+$/, 'Use só letras minúsculas, números e _.');

/** Caracteres de controle (C0 e DEL), proibidos em nomes exibidos. */
export function hasControlChars(value: string): boolean {
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Informe como quer ser chamado.')
  .max(60, 'O nome de exibição pode ter no máximo 60 caracteres.')
  .refine((value) => !hasControlChars(value), 'O nome contém caracteres inválidos.');

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Informe sua senha.'),
});

export const signUpSchema = z
  .object({
    username: usernameSchema,
    displayName: displayNameSchema,
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não conferem.',
    path: ['confirmPassword'],
  });

export const passwordResetRequestSchema = z.object({ email: emailSchema });

export const passwordUpdateSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não conferem.',
    path: ['confirmPassword'],
  });

/** Trocar a senha de quem já tem uma: pede a atual (Fase 13A). */
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe sua senha atual.'),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não conferem.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.password !== data.currentPassword, {
    message: 'A nova senha precisa ser diferente da atual.',
    path: ['password'],
  });

export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;
export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type PasswordResetRequestValues = z.infer<typeof passwordResetRequestSchema>;
export type PasswordUpdateValues = z.infer<typeof passwordUpdateSchema>;
