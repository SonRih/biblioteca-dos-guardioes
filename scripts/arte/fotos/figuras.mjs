/* global window */
// Fotografa os personagens de acabamento alto com o motor do app, no Chrome sem janela (ADR-121).
//   node scripts/arte/fotos/figuras.mjs <saída> [nomes…]
// Precisa de esbuild e @playwright/test. Depois: python3 scripts/arte/exportar.py figuras <saída>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

import { chromium } from '@playwright/test';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const characters = join(here, '../../../src/features/characters');

export async function openFigures() {
  const { outputFiles } = await build({
    entryPoints: [join(here, 'figuras.ts')],
    bundle: true,
    format: 'esm',
    write: false,
    nodePaths: [join(here, '../../../node_modules')],
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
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
  await page.waitForFunction(() => 'momento' in window);
  return { browser, page };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...only] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const { browser, page } = await openFigures();
  const names = ['relampago', 'alvorada', 'vazio', 'rastreadora', 'guardiao-m', 'guardiao-f'];
  for (const name of names.filter((item) => only.length === 0 || only.includes(item)))
    for (const shot of ['pe', 'vitoria', 'rosto', 'esq', 'dir']) {
      const { art, dark } = await page.evaluate(([a, b]) => window.figura(a, b), [shot, name]);
      const save = (part, data) =>
        writeFileSync(join(out, `${shot}@${name}${part}.png`), Buffer.from(data, 'base64'));
      save('', art);
      for (const [part, data] of Object.entries(dark)) save(`@${part}`, data);
      console.log(shot, name);
    }
  await browser.close();
}
