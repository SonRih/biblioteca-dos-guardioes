// Monta a página do piloto: node prototipos/acabamento/montar.mjs <modelos> <antes> <saída> [node_modules do Babylon]
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const [modelos, antes, out, extra] = process.argv.slice(2);
rmSync(join(out, 'js'), { recursive: true, force: true });
// Um arquivo por motor; os dois da comparação só baixam quando alguém mede.
for (const nome of ['pagina', 'webgpu', 'babylon']) {
  await build({
    entryPoints: [join(here, `${nome}.ts`)],
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2022',
    outfile: join(out, 'js', `${nome}.js`),
    nodePaths: [join(here, '../../node_modules'), ...(extra ? [extra] : [])],
    // O Babylon marca como dispensáveis módulos que ele mesmo carrega depois.
    ignoreAnnotations: nome === 'babylon',
    logLevel: 'error',
    plugins: [
      {
        name: 'motores',
        setup(b) {
          b.onResolve({ filter: /^\.\/(webgpu|babylon)$/ }, ({ path }) => ({
            path: `${path}.js`,
            external: true,
          }));
        },
      },
    ],
  });
}
mkdirSync(join(out, 'modelos'), { recursive: true });
for (const f of ['rua.glb', 'guerra.glb', 'eclipse.glb', 'ossos.json'])
  cpSync(join(modelos, f), join(out, 'modelos', f));
cpSync(antes, join(out, 'antes'), { recursive: true });
cpSync(join(here, 'index.html'), join(out, 'index.html'));
