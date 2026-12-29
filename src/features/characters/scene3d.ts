import { Group, type Object3D } from 'three';

import type { Showpiece } from '../../domain/characters/catalog';
import {
  characterLayers,
  showpiece,
  shownLook,
  showsFringe,
  type CharacterLook,
} from '../../domain/characters/look';
import { cloudColor } from './cloud';
import { isNight } from './draw';
import { MODELS } from './model-files';
import bones from './modelos/esqueleto.json';
import { createStudio, frameStanding, type Bones, type Garment } from './motor/estudio';
import { createActor, type MoveName } from './motor/movimentos';

const files = new Map<string, Promise<ArrayBuffer>>();

/** Cada peça desce uma vez, comprimida; nem toda existe (ex.: careca, mãos sem luva). */
function load(name: string): Promise<ArrayBuffer | null> {
  const url = MODELS[`./modelos/${name}.bin`];
  if (!url) return Promise.resolve(null);
  let file = files.get(url);
  if (!file) {
    file = fetch(url).then((response) => {
      if (!response.ok || !response.body) throw new Error('modelo do personagem não carregou');
      const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
      return new Response(plain).arrayBuffer();
    });
    file.catch(() => files.delete(url));
    files.set(url, file);
  }
  return file;
}

/** O meio do que flutua em volta da pessoa. */
const HEART = 1.85;
type Drift = (loose: Object3D, seconds: number) => void;
/** Roda de frente para quem olha. */
const wheel =
  (speed: number): Drift =>
  ({ rotation }, seconds) => {
    rotation.z = -seconds * speed;
  };
/** Em volta do corpo. */
const orbit =
  (speed: number): Drift =>
  ({ rotation }, seconds) => {
    rotation.y = seconds * speed;
  };
/** Vai e volta, para o que tem lado de cima: lanterna, ovo, fantasma. */
const swing =
  (reach: number): Drift =>
  ({ rotation }, seconds) => {
    rotation.z = Math.sin(seconds * 0.7) * reach;
  };

/** Como se move o que flutua em volta de cada uma. */
const DRIFTS: Record<Showpiece, Drift> = {
  corsario: orbit(0.6),
  ceifador: swing(0.16),
  monge: wheel(0.12),
  estelar: orbit(0.35),
  tempestade: ({ position }, seconds) => {
    position.x = Math.sin(seconds * 0.8) * 0.07;
  },
  trovao: (loose, seconds) => {
    loose.visible = Math.sin(seconds * 9) + Math.sin(seconds * 2.3) > -0.9;
  },
  cabra: swing(0.1),
  natal: wheel(0.1),
  frevo: wheel(0.3),
  toca: swing(0.12),
  arraial: swing(0.12),
  ventos: ({ rotation, position }, seconds) => {
    rotation.y = Math.sin(seconds * 0.6) * 0.3;
    position.y = HEART + Math.sin(seconds * 1.1) * 0.05;
  },
  papelao: wheel(0.14),
  lanterna: swing(0.14),
};

export interface Stage3D {
  /** Troca a aparência; a anterior fica na tela até a nova estar pronta. Só entra e sai o que mudou. */
  wear(look: CharacterLook): Promise<void>;
  /** Volta em torno do próprio eixo, em radianos: 0 é de frente. */
  turn(angle: number): void;
  /** Um instante do personagem vivo. */
  live(seconds: number): void;
  /** Toca um movimento. */
  play(move: MoveName, seconds: number): void;
  /** Desenho mais leve, sem sombra nem contorno, para o aparelho que não acompanha. */
  lighten(): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/** O palco 3D de um personagem (ADR-104 e ADR-118). Desenha só quando algo muda. */
export function createStage(canvas: HTMLCanvasElement): Stage3D {
  const studio = createStudio(canvas, bones as unknown as Bones, load);
  const { renderer, scene, camera } = studio;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  // O que flutua gira em volta do meio da pessoa, e não segue os ossos.
  const loose = new Group();
  const inner = new Group();
  inner.position.y = -HEART;
  loose.add(inner);
  const body = new Group();
  scene.add(loose, body);
  const actor = createActor();
  const worn = new Map<string, Garment>();
  let shape: 'm' | 'f' = 'm';
  let look: CharacterLook | null = null;
  let show: Showpiece | null = null;
  let busy = { right: true, left: true };
  let current = 0;
  let angle = 0;
  let now = 1;
  let before = 1;
  let gone = false;
  let light = false;

  const draw = () => {
    if (gone || !look) return;
    const pose = actor.pose(now, busy.right, busy.left);
    const step = Math.max(0, now - before);
    before = now;
    studio
      .rig(shape)
      .pose(pose, angle, step, [Math.sin(now * 1.3) * 0.02, -0.035 - Math.sin(now * 0.9) * 0.025]);
    const eyes = pose.eyes ?? look.eyes;
    const mouth = pose.mouth ?? look.mouth;
    for (const [name, garment] of worn) {
      const slot = name.slice(0, name.indexOf('-'));
      const seen =
        slot === 'olhos'
          ? name === `olhos-${eyes}` ||
            (name === `olhos-${look.eyes}` && !worn.has(`olhos-${eyes}`))
          : slot === 'boca'
            ? name === `boca-${mouth}` ||
              (name === `boca-${look.mouth}` && !worn.has(`boca-${mouth}`))
            : true;
      for (const mesh of garment.meshes) mesh.visible = seen;
      for (const line of garment.lines) line.visible = seen && !light;
      for (const { turn, glow } of garment.lamps) {
        glow.value = Math.sin(now * 3 + (turn === 1 ? 0 : Math.PI)) > 0 ? 1 : 0.12;
      }
    }
    loose.rotation.set(0, 0, 0);
    loose.position.set(0, HEART, 0);
    loose.visible = true;
    if (show) DRIFTS[show](loose, now);
    loose.rotation.y += angle;
    renderer.render(scene, camera);
  };

  return {
    async wear(chosen) {
      const next = shownLook(chosen);
      current += 1;
      const mine = current;
      // Debaixo da aba, a mecha que no desenho fica escondida furaria o chapéu; só o capuz a mostra.
      const layers = characterLayers(next, false, { night: isNight(), cloud: cloudColor() }).filter(
        ({ name }) => !name.endsWith('-mechas') || showsFringe(next.hat),
      );
      const wanted = layers.map(({ name, color, floating }) => ({ name, color, floating }));
      // O rosto dos movimentos: piscar, falar, cerrar os lábios.
      wanted.push({ name: 'olhos-fechados', color: null, floating: undefined });
      if (next.mask === null) {
        for (const mouth of ['aberta', 'seria']) {
          wanted.push({ name: `boca-${mouth}`, color: null, floating: undefined });
        }
      }
      const keep = next.body === shape ? worn : new Map<string, Garment>();
      const made = await Promise.all(
        wanted.map(async (piece) => ({
          ...piece,
          garment: keep.get(piece.name) ?? (await studio.make(piece.name, piece.color, next.body)),
        })),
      );
      if (mine !== current || gone) {
        for (const { name, garment } of made) {
          if (garment && worn.get(name) !== garment) studio.drop(garment);
        }
        return;
      }
      const stay = new Set(made.map(({ garment }) => garment));
      for (const [name, garment] of worn) {
        if (!stay.has(garment)) {
          studio.drop(garment);
          worn.delete(name);
        }
      }
      for (const { name, color, floating, garment } of made) {
        if (!garment) continue;
        if (color) garment.setTint(color);
        if (worn.get(name) === garment) continue;
        worn.set(name, garment);
        (floating ? inner : body).add(...garment.meshes, ...garment.lines);
      }
      shape = next.body;
      look = next;
      show = showpiece(next);
      const kit = next.left === 'traje' || next.right === 'traje';
      busy = {
        right: kit ? worn.has(`frente-${next.outfit}`) : next.left !== null,
        left: kit ? worn.has(`frente-${next.outfit}`) : next.right !== null,
      };
      draw();
    },
    turn(next) {
      angle = next;
      draw();
    },
    live(seconds) {
      now = seconds;
      draw();
    },
    play(move, seconds) {
      now = seconds;
      actor.play(move, seconds);
      draw();
    },
    lighten() {
      light = true;
      studio.sun.castShadow = false;
      renderer.setPixelRatio(1);
      draw();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      frameStanding(camera, width / height);
      draw();
    },
    dispose() {
      gone = true;
      for (const garment of worn.values()) studio.drop(garment);
      studio.dispose();
    },
  };
}
