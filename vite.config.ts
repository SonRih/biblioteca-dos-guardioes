import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * CSP do build, em <meta>, com a URL exata do Supabase do ambiente
 * (VITE_SUPABASE_URL). Soma-se ao cabeçalho de vercel.json (base estrita com
 * frame-ancestors, que só vale em cabeçalho): o navegador aplica as duas, então
 * vale a mais restrita. Só no build: o servidor de desenvolvimento do Vite usa
 * script inline e websocket próprios.
 */
export function buildCsp(supabaseUrl: string): string {
  const origin = new URL(supabaseUrl).origin;
  const websocket = origin.replace(/^http/, 'ws');
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    // Capas por URL externa (ADR-040): qualquer imagem https; scripts e conexões seguem fechados.
    `img-src 'self' data: blob: https: ${origin}`,
    `connect-src 'self' ${origin} ${websocket}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

function contentSecurityPolicy(mode: string): Plugin {
  return {
    name: 'bdg-content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      const url = loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL;
      if (!url) {
        throw new Error('VITE_SUPABASE_URL é obrigatória no build (CSP).');
      }
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp(url) },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), contentSecurityPolicy(mode)],
  // Mesma origem de auth.site_url/additional_redirect_urls (supabase/config.toml).
  server: { host: '127.0.0.1', port: 3000, strictPort: true },
  preview: { host: '127.0.0.1', port: 3000, strictPort: true },
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas estáveis em pedaços próprios: o cache do navegador sobrevive
        // aos deploys do app e o pacote inicial fica abaixo do aviso de 500 kB.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) {
            return undefined;
          }
          if (id.includes('@supabase')) {
            return 'vendor-supabase';
          }
          if (/[\\/](react-router|@tanstack)[\\/]/.test(id)) {
            return 'vendor-router-query';
          }
          if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/shared/testing/setup.ts'],
    // Testes de app inteira carregam páginas lazy a frio; com os arquivos em
    // paralelo, o primeiro teste de cada arquivo passa dos 5 s padrão.
    testTimeout: 15_000,
    // Edge Functions importam pacotes com o especificador do Deno (`npm:`); nos testes,
    // o mesmo pacote do node_modules (versão fixada igual, ver deno-shims.d.ts).
    alias: { 'npm:zod@4.6.6': 'zod' },
    include: [
      'src/**/*.test.{ts,tsx}',
      'supabase/functions/_shared/**/*.test.ts',
      'tests/site/**/*.test.ts',
    ],
  },
}));
