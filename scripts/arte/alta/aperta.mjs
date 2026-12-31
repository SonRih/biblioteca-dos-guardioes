// node aperta.mjs <node_modules com @gltf-transform e meshoptimizer> <entra.glb|.json> <sai.bin> ...
// Prepara um modelo para o app: triângulos em ordem que comprime bem, posições arredondadas (um oitavo de milímetro na escala
// do personagem) e gzip, o mesmo formato das outras peças. O navegador abre sozinho, sem leitor a mais.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const FINO = 8192;
const [onde, ...pares] = process.argv.slice(2);
const pede = createRequire(join(resolve(onde), 'x.js'));
const abre = (nome) => import(pathToFileURL(pede.resolve(nome)).href);
const { NodeIO, Logger } = await abre('@gltf-transform/core');
const { ALL_EXTENSIONS } = await abre('@gltf-transform/extensions');
const { reorder } = await abre('@gltf-transform/functions');
const { MeshoptEncoder } = await abre('meshoptimizer');
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const modelo = async (entra) => {
  const doc = await io.read(entra);
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  const vistos = new Set();
  const arredonda = (dado) => {
    if (!dado || vistos.has(dado) || !(dado.getArray() instanceof Float32Array)) return;
    vistos.add(dado);
    // O zero à direita tira o -0, que não comprime junto com o 0.
    dado.setArray(dado.getArray().map((x) => Math.round(x * FINO) / FINO + 0));
  };
  for (const malha of doc.getRoot().listMeshes())
    for (const parte of malha.listPrimitives()) {
      arredonda(parte.getAttribute('POSITION'));
      for (const alvo of parte.listTargets()) arredonda(alvo.getAttribute('POSITION'));
      const ordem = parte.getIndices();
      if (parte.getAttribute('POSITION').getCount() < 65535)
        ordem.setArray(Uint16Array.from(ordem.getArray()));
    }
  return io.writeBinary(doc);
};
for (let i = 0; i < pares.length; i += 2) {
  const [entra, sai] = [pares[i], pares[i + 1]];
  const dado = entra.endsWith('.glb') ? await modelo(entra) : readFileSync(entra);
  writeFileSync(sai, gzipSync(dado, { level: 9 }));
  const mb = (f) => (statSync(f).size / 1e6).toFixed(2);
  console.log(sai.split('/').pop(), mb(entra), '→', mb(sai), 'MB');
}
