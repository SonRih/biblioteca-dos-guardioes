import { describe, expect, it } from 'vitest';

import { displayNameSchema, newPasswordSchema, usernameSchema } from './schemas';

describe('schemas de conta', () => {
  it('normaliza username para minúsculas e valida o formato do banco', () => {
    expect(usernameSchema.parse(' Alice_01 ')).toBe('alice_01');
    expect(usernameSchema.safeParse('ab').success).toBe(false);
    expect(usernameSchema.safeParse('a'.repeat(31)).success).toBe(false);
    expect(usernameSchema.safeParse('alice-01').success).toBe(false);
  });

  it('exige senha com 8+ caracteres, letras e números', () => {
    expect(newPasswordSchema.safeParse('senha123').success).toBe(true);
    expect(newPasswordSchema.safeParse('curta1').success).toBe(false);
    expect(newPasswordSchema.safeParse('somenteletras').success).toBe(false);
    expect(newPasswordSchema.safeParse('12345678').success).toBe(false);
    expect(newPasswordSchema.safeParse(`a1${'x'.repeat(71)}`).success).toBe(false);
  });

  it('rejeita caracteres de controle no nome de exibição', () => {
    expect(displayNameSchema.parse('  Alice  ')).toBe('Alice');
    expect(displayNameSchema.safeParse('Ali\u0007ce').success).toBe(false);
    expect(displayNameSchema.safeParse('x'.repeat(61)).success).toBe(false);
  });
});
