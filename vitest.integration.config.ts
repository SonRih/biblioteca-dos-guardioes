import { defineConfig } from 'vitest/config';

/**
 * Testes de integração das Edge Functions contra o Supabase local completo
 * (`pnpm exec supabase start`). Rodam em série: compartilham o mesmo banco.
 */
export default defineConfig({
  test: {
    include: ['supabase/functions/tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
