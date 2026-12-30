// Monta a página: node prototipos/quatro/montar.mjs <modelos> <saída> <node_modules com @pixiv/three-vrm>
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const [modelos, out, extra] = process.argv.slice(2);
rmSync(out, { recursive: true, force: true });
await build({
  entryPoints: [join(here, 'pagina.ts')],
  bundle: true,
  splitting: true, // o leitor do modelo de exemplo só baixa quando alguém o escolhe
  minify: true,
  format: 'esm',
  target: 'es2022',
  outdir: join(out, 'js'),
  nodePaths: [join(here, '../../node_modules'), extra],
  chunkNames: '[name]-[hash]',
  logLevel: 'error',
});
mkdirSync(join(out, 'modelos'), { recursive: true });
for (const quem of ['heroi', 'vilao', 'lutador', 'agente'])
  for (const fim of ['.glb', '-leve.glb', '.json'])
    cpSync(join(modelos, quem + fim), join(out, 'modelos', quem + fim));
for (const f of ['amostra.glb', 'movimentos.json'])
  cpSync(join(modelos, f), join(out, 'modelos', f));
cpSync(join(here, 'index.html'), join(out, 'index.html'));
