import { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

import type { ClosedSkin } from '../../../domain/characters/catalog';
import type { CharacterLook } from '../../../domain/characters/look';
import { ACTS, type Act } from './atos';
import { createFraming, type View } from './camera';
import { createBursts } from './efeitos';
import { type Costume, openCostume, trailOf } from './figurino';
import { createLight } from './luz';
import { openPet, type Pet } from './mascote';
import { actsOf } from './papeis';

/** Escudo e garra ocupam o lugar do mascote: com eles, ele fica um pouco mais para fora e para a frente. */
const PET_SPOT: Partial<Record<ClosedSkin, [number, number, number]>> = {
  alvorada: [0.2, 0, 0.45],
  vazio: [0.25, 0, 0.35],
};

export interface Move {
  act: Act;
  label: string;
}
export interface Stage3D {
  /** Veste a aparência e devolve os movimentos que ela sabe fazer. */
  wear: (look: CharacterLook) => Promise<readonly Move[] | null>;
  /** Gira para este ângulo, em radianos; zero é de frente. */
  turn: (angle: number) => void;
  /** Um instante da vida do personagem. */
  live: (seconds: number) => void;
  play: (act: Act, seconds: number) => void;
  /** Aproxima da parte que a pessoa está mexendo. */
  look: (view: View, still: boolean) => void;
  /** O aparelho não acompanha: sai a sombra e o contorno. */
  lighten: () => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

/** O palco dos personagens (ADR-121 e ADR-122): um corpo, a luz, a câmera e os efeitos dos golpes. */
export function createStage(canvas: HTMLCanvasElement): Stage3D {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(17.4, 0.8, 1, 40);
  const framing = createFraming(camera);
  const light = createLight(renderer);
  const floor = new Group();
  scene.add(light.sun, light.sun.target, floor);
  const bursts = createBursts(floor);
  let worn: Costume | null = null;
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
    const { figure, closed } = worn;
    const moment = figure.actor.at(now);
    const passed = Math.max(now - before, 0);
    before = now;
    framing.step(passed);
    figure.move(moment, angle + moment.yaw, passed, fresh);
    fresh = false;
    figure.emit(moment, now, bursts);
    bursts.at(now);
    if (pet) {
      const [x, y, z] = (closed && PET_SPOT[closed]) ?? [0, 0, 0];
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
      order += 1;
      const mine = order;
      const [costume, friend] = await Promise.all([
        worn?.suits(look) ? worn : openCostume(look, light),
        // Sem o mascote, o personagem aparece do mesmo jeito.
        look.pet === (pet?.name ?? null) || !look.pet
          ? null
          : openPet(look.pet, light).catch(() => null),
      ]);
      if (mine !== order || gone) {
        if (costume !== worn) costume.figure.dispose();
        friend?.dispose();
        return null;
      }
      if (friend || !look.pet) {
        pet?.dispose();
        pet = friend;
        if (pet) scene.add(pet.group);
      }
      pet?.tint(look.petColor);
      if (costume !== worn) {
        worn?.figure.dispose(true);
        bursts.clear();
        const { figure, size, closed } = costume;
        light.suit(closed);
        for (const line of figure.lines) line.visible = !lighter;
        floor.add(...figure.meshes);
        floor.scale.setScalar(size);
        worn = costume;
        fresh = true;
      }
      bursts.dye(light.suit(costume.closed) ?? trailOf(look));
      draw();
      return actsOf(costume.figure.role);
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
    play(act, seconds) {
      if (!ACTS.includes(act)) return;
      now = seconds;
      worn?.figure.actor.play(act, seconds);
      draw();
    },
    look(view, still) {
      framing.look(view, still);
      if (still) draw();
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
      framing.resize(width / height);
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
