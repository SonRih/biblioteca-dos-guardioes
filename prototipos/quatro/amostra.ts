/** O modelo de exemplo: feito em ferramenta de anime (VRoid Studio), movido pelos mesmos clipes. */
import { type VRM, VRMHumanBoneName, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Object3D, Quaternion, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { criaAtor } from './atos';
import { type Biblioteca, criaClipesVrm } from './clipes';
import type { Figura } from './motor';

/** De quem cada osso depende, do mais perto ao mais longe: modelos simples não têm todos. */
const PAIS: Record<string, string[]> = {
  spine: ['hips'],
  chest: ['spine', 'hips'],
  upperChest: ['chest', 'spine', 'hips'],
  neck: ['upperChest', 'chest', 'spine'],
  head: ['neck'],
};
for (const l of ['left', 'right']) {
  PAIS[`${l}Shoulder`] = ['upperChest', 'chest', 'spine'];
  PAIS[`${l}UpperArm`] = [`${l}Shoulder`, 'upperChest', 'chest'];
  PAIS[`${l}LowerArm`] = [`${l}UpperArm`];
  PAIS[`${l}Hand`] = [`${l}LowerArm`];
  PAIS[`${l}UpperLeg`] = ['hips'];
  PAIS[`${l}LowerLeg`] = [`${l}UpperLeg`];
  PAIS[`${l}Foot`] = [`${l}LowerLeg`];
  for (const d of ['Index', 'Middle', 'Ring', 'Little']) {
    PAIS[`${l}${d}Proximal`] = [`${l}Hand`];
    PAIS[`${l}${d}Intermediate`] = [`${l}${d}Proximal`];
    PAIS[`${l}${d}Distal`] = [`${l}${d}Intermediate`];
  }
  PAIS[`${l}ThumbMetacarpal`] = [`${l}Hand`];
  PAIS[`${l}ThumbProximal`] = [`${l}ThumbMetacarpal`];
  PAIS[`${l}ThumbDistal`] = [`${l}ThumbProximal`];
}
const ROSTO = { piscar: 'blink', raiva: 'angry', sorriso: 'happy', grito: 'aa' } as const;
const TAMANHO = 3.05;

export async function abreAmostra(buf: ArrayBuffer, bib: Biblioteca): Promise<Figura> {
  const loader = new GLTFLoader();
  loader.register((leitor) => {
    leitor.textureLoader = new TextureLoader(leitor.options.manager);
    return new VRMLoaderPlugin(leitor);
  });
  const gltf = await loader.parseAsync(buf, '');
  const vrm = gltf.userData.vrm as VRM;
  VRMUtils.rotateVRM0(vrm);
  VRMUtils.combineSkeletons(gltf.scene);
  const velho = vrm.meta.metaVersion === '0';
  const corpo = vrm.humanoid;
  const altura = (n: VRMHumanBoneName) =>
    corpo.getRawBoneNode(n)!.getWorldPosition(new Vector3()).y;
  vrm.scene.updateMatrixWorld(true);
  const perna = altura('leftUpperLeg') - altura('leftFoot');
  const escala = TAMANHO / (altura('head') * 1.17);
  const grupo = new Object3D();
  grupo.add(vrm.scene);
  grupo.scale.setScalar(escala);
  vrm.scene.traverse((o) => {
    o.frustumCulled = false;
    o.castShadow = true;
  });
  const clipes = criaClipesVrm(bib, perna);
  const quadril = corpo.getNormalizedBoneNode('hips')!;
  const repouso = quadril.position.clone();
  const mundo = new Map<string, Quaternion>();
  const ossos = Object.values(VRMHumanBoneName).filter(
    (n) => corpo.getNormalizedBoneNode(n) && (n === 'hips' || PAIS[n]),
  );
  return {
    objetos: [grupo],
    alto: TAMANHO,
    centro: 1.62,
    folga: 1.22,
    ator: criaAtor('amostra', clipes),
    ponto: (osso, p) => {
      const n = osso === 'wrist.R' ? 'rightMiddleProximal' : 'leftMiddleProximal';
      return corpo.getRawBoneNode(n)!.getWorldPosition(p);
    },
    cabeca: (p) => {
      corpo.getRawBoneNode('head')!.getWorldPosition(p);
      p.y += 0.16;
      return p;
    },
    laminas: null,
    move({ quadro, rosto }, giro, passo, parado) {
      grupo.rotation.y = giro;
      // Modelos do padrão antigo olham para trás: o giro entra espelhado.
      for (const [n, q] of quadro.turns)
        mundo.set(n, velho ? new Quaternion(-q.x, q.y, -q.z, q.w) : q);
      for (const n of ossos) {
        const no = corpo.getNormalizedBoneNode(n)!;
        const q = mundo.get(n);
        if (!q) continue;
        const pai = PAIS[n]?.find((p) => corpo.getNormalizedBoneNode(p as VRMHumanBoneName));
        no.quaternion.copy(q);
        if (pai) no.quaternion.premultiply(mundo.get(pai)!.clone().invert());
      }
      const s = velho ? -1 : 1;
      quadril.position.set(
        repouso.x + quadro.hip[0] * s,
        repouso.y + quadro.hip[1],
        repouso.z + quadro.hip[2] * s,
      );
      for (const [nosso, deles] of Object.entries(ROSTO))
        vrm.expressionManager?.setValue(deles, rosto[nosso as keyof typeof ROSTO] ?? 0);
      if (parado) {
        grupo.updateMatrixWorld(true);
        vrm.update(0);
        vrm.springBoneManager?.reset();
        for (let i = 0; i < 40; i += 1) vrm.update(0.033);
      } else vrm.update(passo);
    },
  };
}
