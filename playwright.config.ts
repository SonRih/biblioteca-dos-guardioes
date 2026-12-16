import { defineConfig, devices } from '@playwright/test';

/**
 * E2E contra o build de produção (`vite preview`, com a CSP do build) e o
 * Supabase local completo (Auth, Storage, Mailpit). O `.env.local` aponta o
 * app para o Supabase local; as Edge Functions do catálogo usam o IGDB simulado
 * (IGDB_API_URL/IGDB_TOKEN_URL em supabase/.env no CI). `E2E_SCREENSHOTS=1`
 * grava os prints do relatório em docs/relatorios/img/.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: 'dark',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    // IGDB simulado (ADR-041): as Edge Functions o usam via IGDB_API_URL/IGDB_TOKEN_URL.
    // No CI ele já sobe antes do Supabase; aqui é reaproveitado.
    {
      command: 'node supabase/functions/tests/fake-igdb.ts',
      url: 'http://127.0.0.1:54399/health',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    // Steam simulada (ADR-064), como o IGDB: sem chave nem rede reais.
    {
      command: 'node supabase/functions/tests/fake-steam.ts',
      url: 'http://127.0.0.1:54398/health',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: 'pnpm build && pnpm preview',
      url: 'http://127.0.0.1:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
