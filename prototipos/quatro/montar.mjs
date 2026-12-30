// Monta a página: node prototipos/quatro/montar.mjs <modelos> <imagens> <saída>
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const [modelos, img, out] = process.argv.slice(2);
rmSync(out, { recursive: true, force: true });
await build({
  entryPoints: [join(here, 'pagina.ts')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  outfile: join(out, 'js', 'pagina.js'),
  logLevel: 'error',
});
mkdirSync(join(out, 'modelos'), { recursive: true });
for (const quem of ['heroi', 'vilao', 'lutador', 'agente'])
  for (const fim of ['.glb', '-leve.glb', '.json'])
    cpSync(join(modelos, quem + fim), join(out, 'modelos', quem + fim));
cpSync(img, join(out, 'img'), { recursive: true });
cpSync(join(here, 'index.html'), join(out, 'index.html'));
