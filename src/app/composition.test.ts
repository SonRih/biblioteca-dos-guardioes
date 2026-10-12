import { describe, expect, it } from 'vitest';

import { createDependencies } from './composition';

const URL = 'http://127.0.0.1:54321';

function jwt(payload: object): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.assinatura`;
}

describe('createDependencies', () => {
  it('monta as dependências com a publishable key', () => {
    const dependencies = createDependencies({
      VITE_SUPABASE_URL: URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_teste',
    });

    expect(dependencies.features.googleAuth).toBe(false);
    expect(typeof dependencies.auth.signInWithPassword).toBe('function');
  });

  it('recusa a chave secreta no frontend', () => {
    expect(() =>
      createDependencies({
        VITE_SUPABASE_URL: URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_teste',
      }),
    ).toThrow(/VITE_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('recusa a chave service_role (JWT legado) no frontend', () => {
    expect(() =>
      createDependencies({
        VITE_SUPABASE_URL: URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'service_role' }),
      }),
    ).toThrow(/VITE_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('acusa configuração ausente', () => {
    expect(() => createDependencies({})).toThrow(/Configuração do frontend inválida/);
  });

  it('liga o Google só quando configurado', () => {
    const dependencies = createDependencies({
      VITE_SUPABASE_URL: URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_teste',
      VITE_AUTH_GOOGLE_ENABLED: 'true',
    });

    expect(dependencies.features.googleAuth).toBe(true);
  });
});
