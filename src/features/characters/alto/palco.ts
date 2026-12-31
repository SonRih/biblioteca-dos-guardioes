import { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

import type { FigureName } from '../../../domain/characters/catalog';
import { FIGURE_PAINTS, figureOf } from '../../../domain/characters/look';
import { frameStanding } from '../motor/estudio';
import type { Stage3D } from '../scene3d';
import { FIGURE_FILES } from './arquivos';
import { ACTS, type Act } from './atos';
import { createBursts } from './efeitos';
import { FIGURE_SIZE, openFigure } from './figura';
import { createLight } from './luz';
import { openPet, type Pet } from './mascote';
import type { Figure } from './montagem';

/** Escudo e garra ocupam o lugar do mascote: com eles, ele fica um pouco mais para fora e para a frente. */
const PET_SPOT: Partial<Record<FigureName, [number, number, number]>> = {
  alvorada: [0.2, 0, 0.45],
  vazio: [0.25, 0, 0.35],
};

/** O palco dos personagens de acabamento alto (ADR-121), com o mesmo contrato do palco comum. */
export function createHighStage(canvas: HTMLCanvasElement): Stage3D {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(17.4, 0.8, 1, 40);
  const light = createLight(renderer);
  const floor = new Group();
  scene.add(light.sun, light.sun.target, floor);
  const bursts = createBursts(floor);
  let worn: { name: FigureName; figure: Figure } | null = null;
  let pet: Pet | null = null;
  let order = 0;
  let angle = 0;
  let now = 0;
  let before = 0;
  let fresh = true;
  let gone = false;
  let lighter = false;
  /** Quando o último instante vivo foi desenhado: enquanto eles vêm, girar não precisa de um desenho a mais. */
  let lived = -Infinity;

  const draw = () => {
    if (gone || !worn) return;
    const { figure } = worn;
    const moment = figure.actor.at(now);
    const passed = Math.max(now - before, 0);
    before = now;
    figure.move(moment, angle + moment.yaw, passed, fresh);
    fresh = false;
    figure.emit(moment, now, bursts);
    bursts.at(now);
    if (pet) {
      const [x, y, z] = PET_SPOT[worn.name] ?? [0, 0, 0];
      pet.group.rotation.y = angle;
      pet.group.position
        .set(x, y + Math.sin(now * 1.7) * 0.03, z)
        .applyAxisAngle(pet.group.up, angle);
    }
    light.uniforms.uClarao.value = bursts.flash(now, light.uniforms.uClaraoDe.value, camera);
    renderer.render(scene, camera);
  };

  return {
    async wear(look) {
      const name = figureOf(look);
      if (!name) throw new Error('este personagem usa o palco comum');
      order += 1;
      const mine = order;
      const [figure, friend] = await Promise.all([
        worn?.name === name ? worn.figure : openFigure(name, FIGURE_FILES, light),
        // Sem o mascote, o personagem aparece do mesmo jeito.
        look.pet === (pet?.name ?? null) || !look.pet
          ? null
          : openPet(look.pet, light).catch(() => null),
      ]);
      if (mine !== order || gone) {
        if (figure !== worn?.figure) figure.dispose();
        friend?.dispose();
        return;
      }
      if (friend || !look.pet) {
        pet?.dispose();
        pet = friend;
        if (pet) scene.add(pet.group);
      }
      pet?.tint(look.petColor);
      if (figure !== worn?.figure) {
        worn?.figure.dispose();
        bursts.clear();
        bursts.dye(light.suit(name));
        for (const line of figure.lines) line.visible = !lighter;
        floor.add(...figure.meshes);
        floor.scale.setScalar(FIGURE_SIZE[name] ?? 1);
        worn = { name, figure };
        fresh = true;
      }
      if (look.outfit === 'guardiao')
        for (const [part, key] of FIGURE_PAINTS) figure.tint(part, look[key]);
      draw();
    },
    turn(next) {
      angle = next;
      if (performance.now() - lived > 100) draw();
    },
    live(seconds) {
      now = seconds;
      lived = performance.now();
      draw();
    },
    play(move, seconds) {
      if (!(ACTS as readonly string[]).includes(move)) return;
      now = seconds;
      worn?.figure.actor.play(move as Act, seconds);
      draw();
    },
    lighten() {
      lighter = true;
      for (const line of worn?.figure.lines ?? []) line.visible = false;
      light.sun.castShadow = false;
      renderer.setPixelRatio(1);
      draw();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      frameStanding(camera, width / height);
      camera.updateMatrixWorld(true);
      draw();
    },
    dispose() {
      gone = true;
      worn?.figure.dispose();
      pet?.dispose();
      bursts.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
