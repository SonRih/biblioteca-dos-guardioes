import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Fronteiras entre camadas (ADR-026).
 *
 * | Camada         | Pode importar                                   |
 * |----------------|-------------------------------------------------|
 * | app (UI)       | app, features, application, domain, shared      |
 * | features (UI)  | features, application, domain, shared           |
 * | application    | application, domain, shared                     |
 * | domain         | domain, shared                                  |
 * | infrastructure | infrastructure, application, domain, shared     |
 * | shared         | shared                                          |
 *
 * - Nenhuma camada de UI importa `infrastructure`.
 * - Única exceção: a raiz de composição `src/app/composition.ts` (ADR-036), que
 *   liga adaptadores às portas. Como pertence a `app`, só `app` pode importá-la.
 * - SDKs de dados (`@supabase/*`, `dexie`) só em `infrastructure`.
 * - `domain` e `application` não importam React nem usam `fetch` / I/O de rede.
 */
const LAYERS = ['app', 'features', 'application', 'domain', 'infrastructure', 'shared'];

// Raiz de composição (ADR-036). Caminho exato: nenhum outro arquivo herda a exceção.
const COMPOSITION_FILE = 'src/app/composition.ts';

const allowLayers = (from, to) => ({
  from: { element: { type: from } },
  allow: { to: { element: { types: { anyOf: to } } } },
});

const INFRASTRUCTURE_ONLY_MODULES = ['@supabase/**', 'dexie', 'dexie/**'];
const UI_MODULES = ['react', 'react/**', 'react-dom', 'react-dom/**'];
const NETWORK_GLOBALS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'];

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'supabase/.temp',
    'supabase/.branches',
    // Gerado por `pnpm db:types`; não é editado à mão (o CI verifica que está atualizado).
    'src/infrastructure/supabase/database.types.ts',
    'supabase/functions/_shared/database.types.ts',
  ]),

  {
    files: ['**/*.{js,ts,tsx}'],
    extends: [js.configs.recommended],
  },

  // Service worker do app shell (ADR-059): JS puro, com os globais de worker.
  {
    files: ['sw/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        __PRECACHE__: 'readonly',
      },
    },
  },

  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  {
    files: ['eslint.config.js', 'vite.config.ts'],
    languageOptions: { globals: globals.node },
  },

  // Scripts locais de desenvolvimento (ex.: seed do demo); rodam no Node.
  {
    files: ['scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },

  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat['recommended-latest'], reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },

  // Lint de fronteiras (ADR-026).
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'boundaries/elements': LAYERS.map((layer) => ({
        type: layer,
        pattern: `src/${layer}`,
        partialMatch: false,
      })),
      // Categoria por arquivo; o padrão casa com o caminho completo a partir da raiz.
      'boundaries/files': [{ category: 'composition', pattern: COMPOSITION_FILE }],
      'import/resolver': {
        typescript: { project: ['tsconfig.app.json'] },
      },
    },
    rules: {
      // Todo arquivo em src/ pertence a uma camada.
      'boundaries/no-unknown-files': 'error',
      'boundaries/no-unknown-dependencies': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          // Avalia também pacotes externos (por padrão só dependências locais).
          checkAllOrigins: true,
          message:
            'Fronteira de camadas (ADR-026): {{from.element.types}} não pode importar "{{dependency.source}}".',
          policies: [
            allowLayers('app', ['app', 'features', 'application', 'domain', 'shared']),
            {
              from: { element: { type: 'app' }, file: { categories: 'composition' } },
              allow: { to: { element: { type: 'infrastructure' } } },
            },
            allowLayers('features', ['features', 'application', 'domain', 'shared']),
            allowLayers('application', ['application', 'domain', 'shared']),
            allowLayers('domain', ['domain', 'shared']),
            allowLayers('infrastructure', ['infrastructure', 'application', 'domain', 'shared']),
            allowLayers('shared', ['shared']),

            // Pacotes externos: permitidos por padrão, com as exceções abaixo.
            { allow: { to: { module: { origin: 'external' } } } },
            {
              from: { element: { type: '!infrastructure' } },
              disallow: {
                to: { module: { origin: 'external', source: INFRASTRUCTURE_ONLY_MODULES } },
              },
            },
            {
              from: { element: { types: { anyOf: ['domain', 'application'] } } },
              disallow: { to: { module: { origin: 'external', source: UI_MODULES } } },
            },
          ],
        },
      ],
    },
  },

  // domain e application não fazem I/O de rede (ADR-026).
  {
    files: ['src/domain/**/*.{ts,tsx}', 'src/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...NETWORK_GLOBALS.map((name) => ({
          name,
          message:
            'domain/application não fazem I/O de rede; use uma porta implementada em infrastructure (ADR-026).',
        })),
      ],
      'no-restricted-properties': [
        'error',
        ...['window', 'globalThis', 'self'].map((object) => ({
          object,
          property: 'fetch',
          message:
            'domain/application não fazem I/O de rede; use uma porta implementada em infrastructure (ADR-026).',
        })),
      ],
    },
  },

  prettier,
]);
