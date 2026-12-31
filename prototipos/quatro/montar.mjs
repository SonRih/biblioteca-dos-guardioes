// Monta a página: node prototipos/quatro/montar.mjs <modelos> <saída>
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const [modelos, out] = process.argv.slice(2);
rmSync(out, { recursive: true, force: true });
await build({
  entryPoints: [join(here, 'pagina.ts')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  outdir: join(out, 'js'),
  logLevel: 'error',
});
mkdirSync(join(out, 'modelos'), { recursive: true });
for (const quem of ['base-m', 'base-f', 'lutador', 'agente', 'heroi', 'vilao'])
  for (const fim of ['.glb', '-leve.glb', '.json'])
    cpSync(join(modelos, quem + fim), join(out, 'modelos', quem + fim));
cpSync(join(modelos, 'movimentos.json'), join(out, 'modelos/movimentos.json'));
cpSync(join(here, 'index.html'), join(out, 'index.html'));
