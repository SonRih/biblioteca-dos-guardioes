/* global window */
// Fotografa as peças com o motor do app, no Chrome sem janela.
//   node scripts/arte/fotos/fotos.mjs <pasta dos .glb> <saída> <pe|vitoria|rosto|esq|dir>[-f] [nomes…]
// Precisa de esbuild e @playwright/test. Continua de onde parou: pula o que já existe em <saída>.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));

export async function openStudio(models) {
  const { outputFiles } = await build({
    entryPoints: [join(here, 'estudio.ts')],
    bundle: true,
    format: 'esm',
    write: false,
    nodePaths: [join(here, '../../../node_modules')],
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.log('ERRO', error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(message.text().slice(0, 600));
  });
  await page.exposeFunction('peca', (name) => {
    const file = join(models, `${name}.glb`);
    return existsSync(file) ? readFileSync(file).toString('base64') : null;
  });
  await page.exposeFunction('ossos', () => readFileSync(join(models, 'esqueleto.json'), 'utf8'));
  await page.setContent('<body></body>');
  await page.addScriptTag({ type: 'module', content: outputFiles[0].text });
  await page.waitForFunction(() => 'foto' in window);
  return { browser, page };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [models, out, folder, ...names] = process.argv.slice(2);
  const [shot, female] = folder.split('-');
  const body = female ? 'f' : 'm';
  mkdirSync(out, { recursive: true });
  const list = readdirSync(models)
    .filter((file) => file.endsWith('.glb'))
    .map((file) => file.slice(0, -4))
    .filter(
      (name) => names.length === 0 || names.some((start) => new RegExp(`^(${start})`).test(name)),
    );
  const manifest = join(out, `${folder}.json`);
  const tints = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {};
  let studio = null;
  let count = 0;
  for (const name of list) {
    const file = join(out, `${folder}@${name}.png`);
    if (existsSync(file)) continue;
    // Uma página nova de tempos em tempos devolve a memória.
    if (count % 60 === 0) {
      await studio?.browser.close();
      studio = await openStudio(models);
    }
    count += 1;
    const result = await studio.page.evaluate(
      ([a, b, c]) => window.foto(a, b, c),
      [shot, body, name],
    );
    if (!result) continue;
    if (result.mask)
      writeFileSync(join(out, `${folder}@${name}.m.png`), Buffer.from(result.mask, 'base64'));
    for (const [turn, data] of Object.entries(result.lamps)) {
      writeFileSync(join(out, `${folder}@luz-${name}-${turn}.png`), Buffer.from(data, 'base64'));
    }
    writeFileSync(file, Buffer.from(result.art, 'base64'));
    tints[name] = result.tint;
    writeFileSync(manifest, JSON.stringify(tints));
  }
  await studio?.browser.close();
  console.log(`${folder}: ${count} fotos`);
}
