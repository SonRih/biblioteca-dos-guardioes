import { type MeshStandardMaterial, SkinnedMesh, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { FigureName } from '../../../domain/characters/catalog';
import type { ClipLibrary } from './clipes';
import type { Light } from './luz';
import { TEMPERS } from './molas';
import { assemble, type Edges, type Part, type Sheet } from './montagem';
import { ROLES } from './papeis';

/** De onde vêm os arquivos de cada figura. */
export interface FigureSource {
  sheet: (figure: FigureName) => Promise<Sheet>;
  model: (figure: FigureName) => Promise<ArrayBuffer>;
  clips: () => Promise<ClipLibrary>;
}

/** Quem é mais alto que os outros entra um pouco menor, para caber no mesmo quadro. */
export const FIGURE_SIZE: Partial<Record<FigureName, number>> = { alvorada: 0.93, vazio: 0.84 };
type Pair = readonly [number, number];
/** Na arma, a partir do punho: [ao longo dela, para o lado]. O fio da lâmina, ou a boca do cano. */
const EDGES: Partial<Record<FigureName, { edge?: readonly [Pair, Pair]; barrel?: Pair }>> = {
  alvorada: {
    edge: [
      [0.55, 0],
      [1.66, 0],
    ],
  },
  vazio: {
    edge: [
      [1.62, -0.35],
      [1.3, -1.36],
    ],
  },
  rastreadora: { barrel: [0.115, 0.66] },
};
const WEAPON = 'arma.R';
/** Os pontos da arma no lugar em que ela foi modelada: `cima` é o rumo da lâmina, `frente` o do cano. */
function edgesOf(name: FigureName, { ossos, armas }: Sheet): Edges {
  const { edge, barrel } = EDGES[name] ?? {};
  const weapon = armas?.[WEAPON];
  const fist = ossos.find(({ n }) => n === WEAPON)?.at;
  if (!weapon || !fist) return {};
  const up = new Vector3(...weapon.cima);
  const side = new Vector3(1, 0, 0).addScaledVector(up, -up.x).normalize();
  const spot = (along: number, aside: number, ahead = 0) =>
    new Vector3(...fist)
      .addScaledVector(up, along)
      .addScaledVector(side, aside)
      .addScaledVector(new Vector3(...weapon.frente), ahead)
      .toArray() as [number, number, number];
  return {
    ...(edge && { blade: [spot(...edge[0]), spot(...edge[1])] }),
    ...(barrel && {
      muzzle: { from: spot(barrel[0], 0, barrel[1]), to: spot(barrel[0], 0, barrel[1] + 1) },
    }),
  };
}
export const loader = new GLTFLoader();
// A política de segurança do site não deixa ler a textura com `fetch`: ela entra como imagem comum.
loader.register((parser) => {
  parser.textureLoader = new TextureLoader(parser.options.manager);
  return { name: 'texturas' };
});

export async function openFigure(name: FigureName, source: FigureSource, light: Light) {
  const [sheet, file, library] = await Promise.all([
    source.sheet(name),
    source.model(name),
    source.clips(),
  ]);
  const { scene } = await loader.parseAsync(file, '');
  const parts: Part[] = [];
  scene.traverse((item) => {
    if (!(item instanceof SkinnedMesh)) return;
    const { geometry, morphTargetDictionary } = item as SkinnedMesh;
    parts.push({
      geometry,
      material: item.material as MeshStandardMaterial,
      ...(morphTargetDictionary && { morphs: morphTargetDictionary }),
    });
  });
  return assemble({
    sheet,
    library,
    parts,
    role: ROLES[name],
    temper: TEMPERS[name],
    edges: edgesOf(name, sheet),
    light,
  });
}
