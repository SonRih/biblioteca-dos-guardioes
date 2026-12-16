// Conferência local antes do primeiro deploy (pnpm deploy:check).
//
// SÓ LÊ arquivos do repositório e roda o build de produção. Nunca chama a nuvem, nunca usa
// credenciais e nunca imprime valores de .env.local (nem o arquivo é aberto). O deploy em si
// é do dono do produto (docs/19-DEPLOY.md).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const results = [];
const check = (name, fn) => {
  try {
    const detail = fn();
    results.push({ ok: true, name, detail: detail ?? '' });
  } catch (error) {
    results.push({ ok: false, name, detail: error instanceof Error ? error.message : 'falhou' });
  }
};

const files = (dir, accept) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(path, accept);
    return accept(path) ? [path] : [];
  });

// 1. Migrations em ordem: nome no padrão, carimbos únicos e crescentes.
check('Migrations em ordem', () => {
  const NAME = /^(\d{14})_[a-z0-9_]+\.sql$/;
  const names = readdirSync('supabase/migrations').filter((name) => name.endsWith('.sql'));
  const bad = names.filter((name) => !NAME.test(name));
  if (bad.length > 0) throw new Error(`nome fora do padrão: ${bad.join(', ')}`);
  const stamps = names.map((name) => NAME.exec(name)?.[1] ?? '');
  const sorted = [...stamps].sort();
  if (new Set(stamps).size !== stamps.length) throw new Error('carimbo repetido');
  if (names.join() !== [...names].sort().join()) throw new Error('listagem fora de ordem');
  return `${String(names.length)} migrations, última ${sorted.at(-1) ?? ''}`;
});

// 2. Nenhum segredo nem chave de serviço no que vai para o navegador ou para a Vercel.
check('Sem segredo ou chave de serviço em src/, .env.example e vercel.json', () => {
  const PATTERNS = [
    [/service_role/i, 'service_role'],
    [/SUPABASE_SERVICE_ROLE_KEY/, 'SUPABASE_SERVICE_ROLE_KEY'],
    [/sb_secret_[A-Za-z0-9_-]{8,}/, 'secret key do Supabase (sb_secret_…)'],
    [/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, 'JWT embutido'],
    [/PURGE_TRASH_SECRET|IGDB_CLIENT_SECRET/, 'segredo de Edge Function'],
  ];
  const targets = [
    ...files('src', (path) => /\.(ts|tsx|css|html)$/.test(path) && !/\.test\./.test(path)),
    '.env.example',
    'vercel.json',
  ];
  const found = [];
  for (const path of targets) {
    const text = readFileSync(path, 'utf8');
    for (const [pattern, label] of PATTERNS) {
      // A composição do app cita "service_role" justamente para RECUSAR essa chave (ADR-030).
      if (path === join('src', 'app', 'composition.ts') && label === 'service_role') continue;
      if (pattern.test(text)) found.push(`${path}: ${label}`);
    }
  }
  // Os valores de .env.example têm de estar vazios (o arquivo só lista nomes).
  for (const line of readFileSync('.env.example', 'utf8').split('\n')) {
    const match = /^(VITE_SUPABASE_URL|VITE_SUPABASE_PUBLISHABLE_KEY)=(.+)$/.exec(line);
    if (match) found.push(`.env.example: ${match[1] ?? ''} tem valor`);
  }
  if (found.length > 0) throw new Error(found.join('; '));
  return `${String(targets.length)} arquivos conferidos`;
});

// 3. vercel.json e CSP como o teste espera (rewrites SPA, cabeçalhos, CSP estrita).
check('vercel.json e CSP', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const global = config.headers?.find((entry) => entry.source === '/(.*)');
  const value = (key) => global?.headers?.find((item) => item.key === key)?.value ?? '';
  const csp = value('Content-Security-Policy');
  const required = [
    "default-src 'self'",
    "script-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    'upgrade-insecure-requests',
  ];
  const missing = required.filter((item) => !csp.includes(item));
  if (missing.length > 0) throw new Error(`CSP sem: ${missing.join(', ')}`);
  if (/unsafe-(inline|eval)|\*(?!\.supabase\.co)/.test(csp.replace(/https:\s/g, ''))) {
    throw new Error('CSP com unsafe-* ou curinga fora do Supabase');
  }
  for (const key of ['X-Content-Type-Options', 'X-Frame-Options', 'Strict-Transport-Security']) {
    if (!value(key)) throw new Error(`cabeçalho ausente: ${key}`);
  }
  const rewrites = JSON.stringify(config.rewrites);
  if (rewrites !== JSON.stringify([{ source: '/(.*)', destination: '/index.html' }])) {
    throw new Error('rewrite da SPA diferente do esperado');
  }
  return 'cabeçalhos e rewrite ok (o teste tests/site/vercel-json.test.ts cobre o detalhe)';
});

// 4. verify_jwt desligado só na purge-trash; toda função em supabase/functions existe no doc.
check('verify_jwt desligado só na purge-trash', () => {
  const toml = readFileSync('supabase/config.toml', 'utf8');
  const disabled = [...toml.matchAll(/^\[functions\.([a-z0-9-]+)\]\s*\n((?:[^[\n].*\n?)*)/gm)]
    .filter((match) => /^\s*verify_jwt\s*=\s*false/m.test(match[2] ?? ''))
    .map((match) => match[1]);
  if (disabled.length !== 1 || disabled[0] !== 'purge-trash') {
    throw new Error(`verify_jwt = false em: ${disabled.join(', ') || '(nenhuma)'}`);
  }
  if (/^\s*verify_jwt\s*=\s*false/m.test(toml.replace(/\[functions\.purge-trash\][^[]*/, ''))) {
    throw new Error('verify_jwt = false fora do bloco da purge-trash');
  }
  const functions = readdirSync('supabase/functions').filter(
    (name) =>
      !['_shared', 'tests'].includes(name) &&
      statSync(join('supabase/functions', name)).isDirectory(),
  );
  const doc = readFileSync('docs/19-DEPLOY.md', 'utf8');
  const missing = functions.filter((name) => !doc.includes(name));
  if (missing.length > 0) throw new Error(`funções fora do doc 19: ${missing.join(', ')}`);
  return `funções: ${functions.join(', ')}`;
});

// 5. Buckets e agendamento existem nas migrations (o doc 19 manda conferir no painel).
check('Buckets e job do expurgo nas migrations', () => {
  const sql = readdirSync('supabase/migrations')
    .map((name) => readFileSync(join('supabase/migrations', name), 'utf8'))
    .join('\n');
  const missing = ['avatars', 'captures', 'exports'].filter(
    (bucket) => !new RegExp(`storage\\.buckets[\\s\\S]*?'${bucket}'`).test(sql),
  );
  if (missing.length > 0) throw new Error(`bucket ausente: ${missing.join(', ')}`);
  if (!sql.includes("cron.schedule('purge-trash-daily'"))
    throw new Error('job purge-trash-daily ausente');
  return 'avatars, captures, exports e purge-trash-daily';
});

// 5b. service_role com grants explícitos (Fase 9.2, ADR-038): nenhum privilégio pode depender
// do padrão do ambiente (um projeto com "Grant API access to new tables" desligado não o tem).
check('Grants explícitos para service_role cobrem as tabelas das migrations', () => {
  const names = readdirSync('supabase/migrations').filter((name) => name.endsWith('.sql'));
  const read = (name) => readFileSync(join('supabase/migrations', name), 'utf8');
  const blanket =
    /grant\s+select,\s*insert,\s*update,\s*delete\s+on\s+all\s+tables\s+in\s+schema\s+public\s+to\s+service_role/i;
  const defaults =
    /alter\s+default\s+privileges\s+for\s+role\s+postgres\s+in\s+schema\s+public\s+grant\s+select,\s*insert,\s*update,\s*delete\s+on\s+tables\s+to\s+service_role/i;
  const grantFile = names.find((name) => blanket.test(read(name)));
  if (!grantFile)
    throw new Error('nenhuma migration concede SELECT/INSERT/UPDATE/DELETE a service_role');
  if (!names.some((name) => defaults.test(read(name)))) {
    throw new Error(
      'falta "alter default privileges for role postgres in schema public" para service_role',
    );
  }
  const create = /create\s+table\s+(?:if\s+not\s+exists\s+)?public\./gi;
  let before = 0;
  let after = 0;
  for (const name of names) {
    const count = [...read(name).matchAll(create)].length;
    if (name <= grantFile) before += count;
    else after += count;
  }
  return `${grantFile}: ${String(before)} tabelas cobertas pelo grant e ${String(after)} pelos privilégios padrão`;
});

// 6. O seed de demonstração só aceita o Supabase local.
check('seed:demo recusa Supabase que não é o local', () => {
  const source = readFileSync('scripts/seed-demo.mjs', 'utf8');
  if (!/\['127\.0\.0\.1', 'localhost'\]\.includes\(url\.hostname\)/.test(source)) {
    throw new Error('guarda de host local não encontrada em seed-demo.mjs');
  }
  if (!/Recusado/.test(source)) throw new Error('mensagem de recusa ausente');
  return 'guarda de host local presente';
});

// 7. Build de produção (sem ler .env.local: usa valores fictícios só para o build).
check('Build de produção', () => {
  if (!existsSync('package.json')) throw new Error('rode na raiz do repositório');
  execFileSync('pnpm', ['build'], {
    stdio: 'pipe',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      VITE_SUPABASE_URL: 'https://deploy-check.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_deploy_check',
    },
  });
  return 'tsc -b && vite build passou';
});

// 8. Service worker do app shell (ADR-059): sem cache de API, sw.js sem cache, CSP com worker-src.
check('Service worker do app shell: sem cache de API, sw.js sem cache e CSP com worker-src', () => {
  const template = readFileSync('sw/sw.template.js', 'utf8');
  for (const path of ['/auth/', '/rest/', '/functions/', '/storage/', '/realtime/', '/api/']) {
    if (!template.includes(`'${path}'`)) throw new Error(`o service worker não recusa ${path}`);
  }
  if (!/request\.method !== 'GET'/.test(template))
    throw new Error('o service worker deve tratar só GET');
  if (/skipWaiting\(\);\s*\n\}\);\s*\nself\.addEventListener\('activate'/.test(template)) {
    throw new Error('skipWaiting automático no install');
  }
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const rules = vercel.headers ?? [];
  const swRule = rules.find((rule) => rule.source === '/sw.js');
  const cacheControl = (swRule?.headers ?? []).find(
    (header) => header.key.toLowerCase() === 'cache-control',
  )?.value;
  if (!cacheControl || !/no-cache|no-store/.test(cacheControl)) {
    throw new Error('vercel.json: /sw.js precisa de Cache-Control sem cache');
  }
  const csp = rules
    .flatMap((rule) => rule.headers ?? [])
    .find((header) => header.key.toLowerCase() === 'content-security-policy')?.value;
  if (!csp || !/worker-src 'self'/.test(csp))
    throw new Error("vercel.json: CSP sem worker-src 'self'");
  if (!/worker-src 'self'/.test(readFileSync('vite.config.ts', 'utf8'))) {
    throw new Error("vite.config.ts: CSP de desenvolvimento/preview sem worker-src 'self'");
  }
  return "NEVER cobre as 6 rotas de API, /sw.js sem cache, worker-src 'self' nos dois lugares";
});

// 9. O sw.js do build existe e só pré-carrega arquivos do app (nunca API).
check('sw.js gerado no build só pré-carrega arquivos do app', () => {
  if (!existsSync('dist/sw.js')) throw new Error('dist/sw.js não foi gerado');
  const built = readFileSync('dist/sw.js', 'utf8');
  const list = /const PRECACHE = (\[[^\]]*\]);/.exec(built)?.[1];
  if (!list) throw new Error('lista de pré-cache não encontrada');
  const entries = JSON.parse(list);
  const bad = entries.filter((entry) =>
    /\/(auth|rest|functions|storage|realtime|api)\//.test(entry),
  );
  if (bad.length > 0) throw new Error(`pré-cache com rota de API: ${bad.join(', ')}`);
  return `${String(entries.length)} arquivos no pré-cache`;
});

console.log('Conferência local antes do deploy (nada foi enviado à nuvem)\n');
for (const { ok, name, detail } of results) {
  console.log(`${ok ? '[ok]    ' : '[FALHOU]'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const failed = results.filter((item) => !item.ok).length;
console.log(
  failed === 0
    ? '\nTudo certo. Os passos em nuvem seguem o docs/19-DEPLOY.md (são seus).'
    : `\n${String(failed)} verificação(ões) falharam. Corrija antes de seguir o doc 19.`,
);
process.exit(failed === 0 ? 0 : 1);
