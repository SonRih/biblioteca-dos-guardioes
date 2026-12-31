import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { CharacterLook } from '../../../domain/characters/look';
import { MODELS } from '../model-files';
import { loadPacked } from '../packed';
import { given } from './dado';
import { finishMaterial, type Light } from './luz';

const fromApp = (file: string) => loadPacked(given(MODELS[`./modelos/${file}.bin`]));
/** O cinza em que as peças do mascote foram pintadas. */
const NEUTRAL = '#ededed';

/**
 * O mascote ao lado do personagem inteiro (ADR-121): a mesma peça do palco comum, com a luz deste. A cor de cada ponto vem
 * na malha, em raiz quadrada, e o quarto valor diz quanto dele segue a cor escolhida.
 */
export async function openPet(
  name: NonNullable<CharacterLook['pet']>,
  light: Light,
  read: (file: string) => Promise<ArrayBuffer> = fromApp,
) {
  const { scene } = await new GLTFLoader().parseAsync(await read(`mascote-${name}`), '');
  scene.updateMatrixWorld(true);
  const group = new Group();
  const paints: ((color: Color) => void)[] = [];
  const spent: { dispose: () => void }[] = [];
  scene.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    const geometry = item.geometry as BufferGeometry;
    const tone = geometry.getAttribute('color');
    const finish = geometry.getAttribute('_acabamento');
    const shown = new BufferAttribute(new Float32Array(tone.count * 3), 3);
    geometry.setAttribute('color', shown);
    const neutral = new Color(NEUTRAL).r;
    paints.push(({ r, g, b }) => {
      for (let i = 0; i < tone.count; i += 1) {
        const own = tone.getW(i);
        const corner = 0.7 + 0.3 * finish.getW(i);
        const mix = (value: number, dye: number) =>
          value * value * 1.6 * (1 - own + (own * dye) / neutral) * corner;
        shown.setXYZ(i, mix(tone.getX(i), r), mix(tone.getY(i), g), mix(tone.getZ(i), b));
      }
      shown.needsUpdate = true;
    });
    const lamp = (item.material as Material).name.startsWith('luz');
    const material = lamp
      ? new MeshBasicMaterial({ vertexColors: true })
      : finishMaterial(
          new MeshStandardMaterial({ name: 'placa', vertexColors: true }),
          light,
          new Vector3(),
        );
    const mesh = new Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(item.matrixWorld);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.castShadow = !lamp;
    mesh.receiveShadow = !lamp;
    group.add(mesh);
    spent.push(geometry, material);
  });
  return {
    name,
    group,
    tint(color: string) {
      const dye = new Color(color);
      for (const paint of paints) paint(dye);
    },
    dispose() {
      group.removeFromParent();
      for (const item of spent) item.dispose();
    },
  };
}
export type Pet = Awaited<ReturnType<typeof openPet>>;
