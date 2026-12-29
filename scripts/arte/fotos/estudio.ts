/**
 * As fotos das peças (ADR-118), com o mesmo motor do app: a imagem 2D e o 3D saem iguais. Roda no Chrome, chamado por
 * `fotos.mjs`. Cada foto é uma camada em cor neutra; o app pinta e empilha.
 */
import {
  Color,
  type Mesh,
  MeshBasicMaterial,
  NoBlending,
  type Object3D,
  ShadowMaterial,
  SkinnedMesh,
} from 'three';

import {
  createStudio,
  frameStanding,
  type BodyKind,
  type Bones,
  type Garment,
} from '../../../src/features/characters/motor/estudio';
import { sitting, standing, VICTORY } from '../../../src/features/characters/motor/movimentos';

type Shot = 'pe' | 'vitoria' | 'rosto' | 'esq' | 'dir';
const SIZES: Record<Shot, [number, number]> = {
  pe: [720, 900],
  vitoria: [720, 900],
  rosto: [640, 640],
  esq: [720, 730],
  dir: [720, 730],
};
/** O recorte de cada lugar do sofá na imagem do quarto (2000 × 760), em fração. */
const SEATS = { esq: [0.155, 0.515], dir: [0.42, 0.78] } as const;
const ON_FACE = /^(barba|cabelo|chapeu|olhos|sobrancelha|boca|marca|oculos|mascara|brinco|noite)-/;
/** Fazem sombra na testa. */
const SHADES = /^(cabelo-.+-mechas|chapeu-.+)$/;
const SHARP = 2;

const canvas = document.createElement('canvas');
const b64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

declare global {
  interface Window {
    peca: (name: string) => Promise<string | null>;
    ossos: () => Promise<string>;
    foto: (shot: Shot, body: BodyKind, name: string) => Promise<Result | null>;
    retrato: (
      shot: Shot,
      body: BodyKind,
      layers: [string, string | null][],
      yaw?: number,
    ) => Promise<string>;
  }
}
interface Result {
  tint: 'tudo' | 'parte' | 'nada';
  art: string;
  mask?: string;
  lamps: Record<string, string>;
}

const bones = JSON.parse(await window.ossos()) as Bones;
const studio = createStudio(
  canvas,
  bones,
  async (name) => {
    const data = await window.peca(name);
    return data === null ? null : b64(data);
  },
  { shadows: 2048, keep: true },
);
const { renderer, scene, camera } = studio;
renderer.setPixelRatio(1);

function frame(shot: Shot) {
  const [width, height] = SIZES[shot];
  renderer.setSize(width * SHARP, height * SHARP, false);
  scene.position.set(0, 0, 0);
  scene.scale.setScalar(1);
  camera.clearViewOffset();
  if (shot === 'esq' || shot === 'dir') {
    camera.aspect = 2000 / 760;
    camera.fov = (2 * Math.atan((18 / 39) * (760 / 2000)) * 180) / Math.PI;
    camera.position.set(0.3, 3.1, 13.5);
    camera.lookAt(0.3, 1.86, 0);
    const [from, to] = SEATS[shot];
    camera.setViewOffset(2000, 760, from * 2000, 0, (to - from) * 2000, 760 * 0.96);
    camera.updateProjectionMatrix();
    scene.scale.setScalar(1.2);
    scene.position.set(shot === 'esq' ? -0.99 : 0.99, 0, 0.02);
  } else {
    frameStanding(camera, width / height);
    if (shot === 'rosto') {
      camera.fov = 4.35;
      camera.position.set(0, 2.72, 13.2);
      camera.lookAt(0, 2.63, 0);
      camera.updateProjectionMatrix();
    }
  }
}

const settled = new Set<string>();
function pose(shot: Shot, body: BodyKind) {
  const key = `${shot}/${body}`;
  if (settled.has(key)) return;
  settled.clear();
  settled.add(key);
  const stance =
    shot === 'vitoria'
      ? VICTORY
      : shot === 'esq' || shot === 'dir'
        ? sitting(shot === 'esq' ? 'left' : 'right')
        : standing(true, true);
  studio.rig(body).settle(stance, shot === 'esq' || shot === 'dir' ? 0 : 0.1);
}

const garments = new Map<string, Garment | null>();
async function get(name: string, body: BodyKind) {
  const key = `${body}/${name}`;
  if (!garments.has(key)) garments.set(key, await studio.make(name, null, body));
  return garments.get(key) ?? null;
}

/** Tapa, mas não aparece. */
const hidden = new MeshBasicMaterial({ colorWrite: false });
/** Só o que recebe a cor escolhida, em branco. */
const dyed = new MeshBasicMaterial({ blending: NoBlending });
dyed.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 tone; varying float vDye;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = tone.a;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vDye;')
    .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(step(0.5, vDye));');
};
const shade = new ShadowMaterial({ color: new Color('#451626'), opacity: 0.34 });
const lampLight = new MeshBasicMaterial();
lampLight.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 tone; varying vec3 vLamp;')
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvLamp = tone.rgb * tone.rgb * 1.6;',
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLamp;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb = vLamp * 1.5;');
};

const added: Object3D[] = [];
const add = (...items: Object3D[]) => {
  scene.add(...items);
  added.push(...items);
};
const clean = () => {
  for (const item of added.splice(0)) item.removeFromParent();
};
/** Uma cópia da malha com outro material, no mesmo esqueleto. */
function copy(mesh: SkinnedMesh, material: Mesh['material'], casts: boolean, order = -1) {
  const twin = new SkinnedMesh(mesh.geometry, material);
  twin.bindMode = mesh.bindMode;
  twin.matrixAutoUpdate = false;
  twin.matrix.copy(mesh.matrix);
  twin.bind(mesh.skeleton, mesh.bindMatrix);
  twin.frustumCulled = false;
  twin.castShadow = casts;
  twin.receiveShadow = true;
  twin.renderOrder = order;
  return twin;
}
const shoot = () => {
  renderer.render(scene, camera);
  return canvas.toDataURL('image/png').slice(22);
};

function tintOf(garment: Garment): Result['tint'] {
  let some = false;
  let none = false;
  for (const { geometry } of garment.meshes) {
    const tone = geometry.getAttribute('tone');
    for (let i = 0; i < tone.count; i += 1) {
      if (tone.getW(i) > 0.5) some = true;
      else none = true;
    }
  }
  return some ? (none ? 'parte' : 'tudo') : 'nada';
}

window.foto = async (shot, body, name) => {
  frame(shot);
  pose(shot, body);
  const garment = await get(name, body);
  if (!garment) return null;
  const slot = name.slice(0, !name.includes('-') ? undefined : name.indexOf('-'));
  const head = name === 'pele' || name === 'pescoco' ? null : await get('pele', body);
  const covers: SkinnedMesh[] = [];
  if (ON_FACE.test(name) && !name.endsWith('-tras')) covers.push(...(head?.meshes ?? []));
  if (slot === 'fase2') {
    const own = name.slice(6);
    for (const other of ['pele', `roupa-${own}`, `frente-${own}`, `chapeu-${own}`]) {
      covers.push(...((await get(other, body))?.meshes ?? []));
    }
  }
  const under = head && covers.length === 0 && !/^(solto|fase3|mascote)$/.test(slot);
  add(...garment.meshes, ...garment.lines);
  for (const mesh of covers) add(copy(mesh, hidden, true));
  if (under) {
    // O queixo faz sombra na roupa, sem aparecer.
    const ghost = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    for (const mesh of head.meshes) add(copy(mesh, ghost, true));
  }
  if (SHADES.test(name) && head) for (const mesh of head.meshes) add(copy(mesh, shade, false, 1));
  if (name === 'pescoco')
    for (const mesh of (await get('pele', body))?.meshes ?? [])
      add(copy(mesh, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), true));
  const result: Result = { tint: tintOf(garment), art: shoot(), lamps: {} };
  clean();
  if (result.tint === 'parte') {
    add(...garment.meshes.map((mesh) => copy(mesh, dyed, false, 0)));
    for (const mesh of covers) add(copy(mesh, hidden, false));
    result.mask = shoot();
    clean();
  }
  for (const turn of [1, 2] as const) {
    const lit = garment.meshes.filter((_, index) =>
      garment.lamps.some((lamp) => lamp.turn === turn && lamp.mesh === index),
    );
    if (lit.length === 0) continue;
    for (const mesh of garment.meshes)
      add(copy(mesh, lit.includes(mesh) ? lampLight : hidden, false, lit.includes(mesh) ? 1 : 0));
    for (const mesh of head?.meshes ?? []) add(copy(mesh, hidden, false));
    result.lamps[String(turn)] = shoot();
    clean();
  }
  return result;
};

/** O personagem inteiro de uma vez, colorido: para conferir. */
window.retrato = async (shot, body, layers, yaw) => {
  frame(shot);
  settled.clear();
  pose(shot, body);
  if (yaw !== undefined) studio.rig(body).settle(standing(true, true), yaw);
  for (const [name, color] of layers) {
    const garment = await get(name, body);
    if (!garment) continue;
    garment.setTint(color ?? '#ededed');
    add(...garment.meshes, ...garment.lines);
  }
  const art = shoot();
  clean();
  for (const garment of garments.values()) garment?.setTint('#ededed');
  settled.clear();
  return art;
};
