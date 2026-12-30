/** O que os motores comparados têm em comum: esqueleto, movimentos, luz e enquadramento. */
import { createRig, type BoneData, type Rig } from '../../src/features/characters/motor/corpo';
import { createActor, type MoveName } from '../../src/features/characters/motor/movimentos';

export type Visual = 'rua' | 'guerra' | 'eclipse';
/** Luz de cada apresentação: [fundo alto, fundo baixo, recorte quente, recorte frio]. */
export const AMBIENTE: Record<Visual, { ceu: string; chao: string; quente: string; frio: string }> =
  {
    rua: { ceu: '#2b3352', chao: '#0f1220', quente: '#ff8a5c', frio: '#6fa0ff' },
    guerra: { ceu: '#3a4a5c', chao: '#141a22', quente: '#ffc27a', frio: '#86b8e8' },
    eclipse: { ceu: '#2a1626', chao: '#0a070d', quente: '#ff6a2a', frio: '#8f6bff' },
  };
export const SOL = [-0.66, 0.6, 0.46] as const;

export interface Enquadre {
  alvo: [number, number, number];
  longe: number;
  fov: number;
}
export const ENQUADRES: Record<'corpo' | 'busto' | 'rosto', Enquadre> = {
  corpo: { alvo: [0, 1.72, 0], longe: 12, fov: 19.6 },
  busto: { alvo: [0, 2.35, 0], longe: 12, fov: 8.6 },
  rosto: { alvo: [0, 2.86, 0], longe: 12, fov: 4.7 },
};

/** Parado, a lâmina se abre para fora e não cobre o rosto. */
export let PULSO: [number, number, number] = [0.25, 0, -0.75];
export const pulso = (p: [number, number, number]) => (PULSO = p);

export function criaCorpo(ossos: readonly BoneData[]) {
  const rig: Rig = createRig(ossos);
  const ator = createActor();
  let antes = 0;
  return {
    rig,
    toca: (move: MoveName, agora: number) => ator.play(move, agora),
    passo(agora: number, giro: number, parado = false) {
      const pose = ator.pose(agora, true, true);
      if (pose.right.wrist[0] < 0.2) pose.right.wrist = PULSO;
      if (parado) rig.settle(pose, giro);
      else rig.pose(pose, giro, Math.min(agora - antes, 0.05), [0.01, -0.03]);
      antes = agora;
    },
  };
}
