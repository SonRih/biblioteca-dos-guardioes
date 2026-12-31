// node aperta.mjs <node_modules com @gltf-transform e meshoptimizer> <entra.glb> <sai.glb> ... — encolhe a malha dos modelos (metade do peso)
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [onde, ...pares] = process.argv.slice(2);
const pede = createRequire(join(resolve(onde), 'x.js'));
const abre = (nome) => import(pathToFileURL(pede.resolve(nome)).href);
const { NodeIO, Logger } = await abre('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await abre('@gltf-transform/extensions');
const { reorder } = await abre('@gltf-transform/functions');
const { MeshoptEncoder } = await abre('meshoptimizer');
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (let i = 0; i < pares.length; i += 2) {
  const [entra, sai] = [pares[i], pares[i + 1]];
  const doc = await io.read(entra);
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(sai, doc);
  const mb = (f) => (statSync(f).size / 1e6).toFixed(2);
  console.log(sai.split('/').pop(), mb(entra), '→', mb(sai), 'MB');
}
