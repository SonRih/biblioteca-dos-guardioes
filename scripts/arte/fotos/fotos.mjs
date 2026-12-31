/* global window */
// Tira as fotos que vão com o app, com o motor dele, no Chrome sem janela (ADR-122).
//   CHROME=<caminho> node scripts/arte/fotos/fotos.mjs <pasta de rascunho> [gente|pecas|mascotes|cenas] [nomes…]
// Precisa de esbuild e @playwright/test. Depois: python3 scripts/arte/fotos/guarda.py <pasta de rascunho>
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

import { chromium } from '@playwright/test';

const { build } = await import(process.env.ESBUILD ?? 'esbuild');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../..');
const characters = join(root, 'src/features/characters');
const [out, what = 'tudo', ...only] = process.argv.slice(2);

const { outputFiles } = await build({
  entryPoints: [join(here, 'fotos.ts')],
  bundle: true,
  format: 'esm',
  write: false,
  nodePaths: [join(root, 'node_modules')],
  // Os endereços das peças são do app; aqui os arquivos vêm do disco.
  define: { 'import.meta.glob': 'semArquivos' },
  banner: { js: 'const semArquivos = () => ({});' },
  loader: { '.webp': 'empty' },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-background-networking',
    '--disable-component-update',
    '--no-first-run',
  ],
});
/** Uma página nova de tempos em tempos: a memória da anterior volta inteira. */
async function open() {
  const page = await browser.newPage();
  page.setDefaultTimeout(0);
  page.on('pageerror', (error) => console.log('ERRO', error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(message.text().slice(0, 600));
  });
  await page.exposeFunction('arquivo', (name) => {
    const data = readFileSync(join(characters, name));
    return (name.endsWith('.bin') ? gunzipSync(data) : data).toString('base64');
  });
  await page.setContent('<body></body>');
  await page.addScriptTag({ type: 'module', content: outputFiles[0].text });
  await page.waitForFunction(() => 'peca' in window);
  return page;
}

const jobs = [];
let page = await open();
const wanted = (name) =>
  only.length === 0 ||
  only.some(
    (item) =>
      name === item ||
      name.split('/').pop() === item ||
      (item.endsWith('-') && name.startsWith(item)),
  );
// Quem aparece nas cenas de `cenas.py`, virado para o meio dela.
const CAST = { cavaleiro: 0.72, arqueira: 0.36, mago: -0.36, samurai: -0.72 };
if (what === 'cenas')
  for (const [name, yaw] of Object.entries(CAST))
    jobs.push([`cenas/${name}`, 'cena', `modelos/${name}`, yaw]);
if (what === 'gente' || what === 'tudo')
  for (const name of (await page.evaluate(() => window.gente())).filter(wanted))
    for (const pose of name.startsWith('skins/') ? ['pe'] : ['pe', 'rosto', 'esq', 'dir'])
      jobs.push([`${name}-${pose}`, 'pessoa', name, pose]);
if (what === 'pecas' || what === 'tudo') {
  const files = readdirSync(join(characters, 'alto/pecas')).map((file) =>
    file.replace(/\.bin$/, ''),
  );
  const info = JSON.parse(readFileSync(join(characters, 'alto/pecas/pecas.json')));
  const parts = { calca: 'baixo', calcado: 'pes', luvas: 'maos' };
  const catalog = readFileSync(join(root, 'src/domain/characters/catalog.ts')).toString();
  /** Os valores de uma lista do catálogo. */
  const values = (name) =>
    [
      ...catalog
        .split(`export const ${name} = [`)[1]
        .split('] as const')[0]
        .matchAll(/value: '([^']+)'/g),
    ].map(([, value]) => value);
  const names = [
    ...files.filter((name) => info[name] && !name.startsWith('boca-')),
    ...Object.entries(parts).flatMap(([folder, part]) =>
      files
        .filter((name) => info[name]?.partes?.includes(part))
        .map((name) => name.replace('roupa', folder)),
    ),
    ...values('EYES').map((value) => `olhos-${value}`),
    ...values('BROWS').map((value) => `sobrancelha-${value}`),
    ...values('MOUTHS').map((value) => `boca-${value}`),
    ...values('MARKS').map((value) => `marca-${value}`),
    'barba-rala',
  ];
  for (const name of names.filter(wanted)) jobs.push([`pecas/${name}`, 'peca', name]);
}
// O mascote sozinho: adulto sem traje e cada fase, do filhote ao adulto de armadura.
if (what === 'mascotes' || what === 'tudo')
  for (const name of (await page.evaluate(() => window.bichos())).filter(wanted))
    for (const stage of [null, 0, 1, 2, 3])
      jobs.push([
        `mascotes/${name}${stage === null ? '' : `-${stage + 1}`}`,
        'mascote',
        name,
        stage,
      ]);
for (const folder of ['modelos', 'skins', 'pecas', 'mascotes', 'cenas'])
  mkdirSync(join(out, folder), { recursive: true });
let done = 0;
for (const [file, call, ...rest] of jobs) {
  try {
    const data = await page.evaluate(([name, args]) => window[name](...args), [call, rest]);
    writeFileSync(join(out, `${file}.png`), Buffer.from(data, 'base64'));
  } catch (error) {
    console.log('FALHOU', file, error.message.slice(0, 300));
  }
  done += 1;
  if (done % 25 === 0) {
    console.log(done, 'de', jobs.length);
    await page.close();
    page = await open();
  }
}
await browser.close();
console.log('PRONTO', done);
