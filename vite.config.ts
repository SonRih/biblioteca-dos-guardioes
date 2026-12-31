import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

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
    "worker-src 'self'",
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

/**
 * Gera `dist/sw.js` a partir de `sw/sw.template.js` (ADR-059): lista de arquivos do build para o
 * pré-cache e versão = hash do conteúdo. Sem dependência nova; só o app shell, nunca API.
 */
export function buildServiceWorker(template: string, files: { path: string; content: Buffer }[]) {
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
  const hash = createHash('sha256');
  for (const file of sorted) {
    hash.update(file.path).update(file.content);
  }
  // As artes e o 3D (biblioteca e modelos, ADR-104) ficam de fora: o celular baixaria tudo de uma vez,
  // sem a pessoa abrir as telas. Cada arquivo entra no cache quando é usado pela primeira vez.
  const precache = sorted
    .map((file) => `/${file.path}`)
    .filter((path) => path !== '/sw.js' && !/\.(webp|png|bin|json)$|\/motor-3d-/.test(path));
  return template
    .replace('__VERSION__', hash.digest('hex').slice(0, 12))
    .replace('__PRECACHE__', JSON.stringify(precache));
}

function listFiles(root: string, dir = root): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(root, path) : [path];
  });
}

function appShellServiceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'bdg-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = listFiles(outDir)
        .map((path) => ({ path: relative(outDir, path).split('\\').join('/'), absolute: path }))
        .filter((file) => file.path !== 'sw.js' && !file.path.endsWith('.map'))
        .map((file) => ({ path: file.path, content: readFileSync(file.absolute) }));
      const template = readFileSync('sw/sw.template.js', 'utf8');
      writeFileSync(join(outDir, 'sw.js'), buildServiceWorker(template, files));
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), contentSecurityPolicy(mode), appShellServiceWorker()],
  // Mesma origem de auth.site_url/additional_redirect_urls (supabase/config.toml).
  server: { host: '127.0.0.1', port: 3000, strictPort: true },
  preview: { host: '127.0.0.1', port: 3000, strictPort: true },
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas estáveis em pedaços próprios: o cache do navegador sobrevive
        // aos deploys do app e o pacote inicial fica abaixo do aviso de 500 kB.
        codeSplitting: {
          groups: [
            { name: 'vendor-supabase', test: /node_modules.*@supabase/ },
            {
              name: 'vendor-router-query',
              test: /node_modules.*[\\/](react-router|@tanstack)[\\/]/,
            },
            { name: 'vendor-react', test: /node_modules.*[\\/](react|react-dom|scheduler)[\\/]/ },
            // Só quem abre um personagem em 3D ou monta um novo baixa o motor.
            { name: 'motor-3d', test: /node_modules.*[\\/]three[\\/]/ },
          ],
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
