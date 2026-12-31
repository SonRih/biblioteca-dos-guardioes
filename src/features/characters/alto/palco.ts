import { Group, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';

import { petOf, type CharacterLook } from '../../../domain/characters/look';
import { type AuraPlace, SHADOW_SIZE, type Silhouette } from '../aura/caixa';
import type { Grade } from '../aura/chegada';
import { ACTS, type Act } from './atos';
import { createFraming, isCloseUp, type View, WHOLE } from './camera';
import { type Arrival, ARRIVAL_ACT, ARRIVAL_LENGTH, arrivalAt } from './chegada';
import { createBursts } from './efeitos';
import { type Costume, MODEL_FILES, openCostume, trailOf } from './figurino';
import { createLight } from './luz';
import { openPet, type Pet, PET_ACTS, type PetAct } from './mascote';
import { actsOf } from './papeis';
import { createRider } from './poses';

export type StageAct = Act | PetAct;
export interface Move {
  act: StageAct;
  label: string;
}
/** Quantas molduras do personagem cabem na largura do palco. */
export const STAGE_WIDE = 1.6;
/** Entre uma silhueta e outra, em milissegundos. */
const SHADOW_GAP = 90;

export interface Stage3D {
  /** Veste a aparência e devolve os movimentos que ela sabe fazer. */
  wear: (look: CharacterLook) => Promise<readonly Move[] | null>;
  /** Gira para este ângulo, em radianos; zero é de frente. */
  turn: (angle: number) => void;
  /** Um instante da vida do personagem. */
  live: (seconds: number) => void;
  play: (act: StageAct, seconds: number) => void;
  /** Quem está em cena chega: em luz, do alto ou no escuro, conforme a raridade. */
  enter: (grade: Grade, seconds: number) => void;
  /** O instante da chegada; nulo quando ela já acabou. */
  arrival: () => Arrival | null;
  /** Aproxima da parte que a pessoa está mexendo. */
  look: (view: View, still: boolean) => void;
  /** O aparelho não acompanha: sai a sombra e o contorno, e o pelo fica com menos camadas. */
  lighten: () => void;
  resize: (width: number, height: number) => void;
  /** Para o efeito em volta acompanhar o giro, a câmera e o contorno. */
  place: AuraPlace;
  dispose: () => void;
}

const isPetAct = (act: StageAct): act is PetAct => (PET_ACTS as readonly string[]).includes(act);
/** Até este tamanho, a câmera chega perto do mascote. */
const CLOSE = 1.15;
/** Entre uma nuvem de poeira e outra, no galope. */
const DUST = 0.28;

/** O palco dos personagens (ADR-121, ADR-122 e ADR-123): um corpo, o mascote dele, a luz, a câmera e os efeitos dos golpes. */
export function createStage(canvas: HTMLCanvasElement): Stage3D {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  // No toque o aparelho é menor, e os fios do pelo também: metade das camadas basta.
  const small = window.matchMedia('(pointer: coarse)').matches;
  const scene = new Scene();
  const camera = new PerspectiveCamera(17.4, 0.8, 1, 40);
  const framing = createFraming(camera);
  const light = createLight(renderer);
  const floor = new Group();
  const den = new Group();
  scene.add(light.sun, light.sun.target, floor, den);
  const bursts = createBursts(floor);
  let worn: Costume | null = null;
  let rider: ReturnType<typeof createRider> | null = null;
  let pet: Pet | null = null;
  let order = 0;
  let angle = 0;
  let now = 0;
  let before = 0;
  let dusty = 0;
  let fresh = true;
  let gone = false;
  let lighter = false;
  let view: View = 'corpo';
  /** Quanto a pessoa sai do meio, para o mascote caber. */
  let shift = 0;
  /** Quando o último instante vivo foi desenhado: enquanto eles vêm, girar não precisa de um desenho a mais. */
  let lived = -Infinity;
  const middle = new Vector3();
  let entry: { grade: Grade; since: number; acted: boolean } | null = null;
  let coming: Arrival | null = null;
  /** Um passo da chegada, antes de desenhar. */
  const arrive = (figure: Costume['figure']) => {
    if (!entry) return;
    const time = now - entry.since;
    if (time > ARRIVAL_LENGTH[entry.grade]) {
      entry = null;
      coming = null;
      framing.lead(null);
      return;
    }
    coming = arrivalAt(entry.grade, time, framing.whole());
    framing.lead(coming.shot);
    const at = ARRIVAL_ACT[entry.grade];
    if (at !== null && !entry.acted && time >= at) {
      entry.acted = true;
      // O golpe da lendária é o que deixa rastro; quem não tem, faz o primeiro.
      const strong = ACTS.toReversed().find((act) => figure.role.acts[act].trail) ?? 'golpe';
      figure.actor.play(entry.grade === 'epica' ? 'queda' : strong, entry.since + at);
    }
  };
  /** O contorno de quem está em cena, para o efeito nascer dele: só é copiado se alguém pedir. */
  let shadow: (Silhouette & { image: HTMLCanvasElement }) | null = null;
  let shadowed = 0;
  const copyShadow = () => {
    const time = performance.now();
    if (!shadow || time - shadowed < SHADOW_GAP * (lighter ? 4 : 1)) return;
    const paper = shadow.image.getContext('2d');
    if (!paper) return;
    const { width, height } = shadow.image;
    shadowed = time;
    paper.clearRect(0, 0, width, height);
    paper.drawImage(canvas, 0, 0, width, height);
    shadow.stamp += 1;
  };

  /** De perto, só a pessoa; no corpo inteiro, os dois. */
  const together = () => (pet && !isCloseUp(view) ? pet : null);

  const draw = () => {
    if (gone || !worn) return;
    const { figure, size } = worn;
    const passed = Math.max(now - before, 0);
    before = now;
    arrive(figure);
    const friend = together();
    const aside = friend?.stance().shift ?? 0;
    shift += (aside - shift) * (fresh ? 1 : 1 - Math.exp(-Math.min(passed, 0.1) * 7));
    floor.position.set(-shift * Math.cos(angle), coming?.lift ?? 0, shift * Math.sin(angle));
    den.visible = friend !== null;
    if (pet) {
      if (pet.rides) framing.crowd({ ...WHOLE, ...pet.stance() }, false);
      pet.step(now, passed, angle, floor.position);
      const tall = pet.size();
      pet.middle(middle);
      // Pequeno, a câmera chega perto dele; grande ou com a pessoa montada, os dois já cabem na mesma imagem.
      framing.follow(
        pet.rides || tall > CLOSE
          ? null
          : { high: middle.y + tall * 0.72, near: Math.min(1.75 / tall, 2.9), across: middle.x },
      );
    }
    framing.step(passed);
    const seat = friend?.seat(floor.position, size);
    if (friend && seat && rider) {
      const pulse = friend.pulse();
      rider(seat, { time: now, look: 0, ...pulse }, passed, fresh);
      if (pulse.run > 0.6 && pulse.fly < 0.1 && now > dusty) {
        dusty = now + DUST;
        bursts.dust(now);
      }
    } else {
      const moment = figure.actor.at(now);
      figure.move(moment, angle + moment.yaw, passed, fresh);
      figure.emit(moment, now, bursts);
    }
    fresh = false;
    bursts.at(now);
    light.uniforms.uClarao.value = bursts.flash(now, light.uniforms.uClaraoDe.value, camera);
    renderer.render(scene, camera);
    copyShadow();
  };

  return {
    async wear(look) {
      order += 1;
      const mine = order;
      const wanted = petOf(look);
      const [costume, friend, library] = await Promise.all([
        worn?.suits(look) ? worn : openCostume(look, light),
        // Sem o mascote, o personagem aparece do mesmo jeito.
        !wanted || wanted.name === pet?.name
          ? null
          : openPet(wanted, light, MODEL_FILES.creatures, { few: small || lighter }).catch(
              () => null,
            ),
        MODEL_FILES.pieces.clips(),
      ]);
      if (mine !== order || gone) {
        if (costume !== worn) costume.figure.dispose();
        friend?.dispose();
        return null;
      }
      const mounted = pet?.rides ?? false;
      if (friend || !wanted) {
        pet?.dispose();
        pet = friend;
        if (pet) den.add(...pet.meshes);
      }
      if (wanted) pet?.wear(wanted);
      if (costume !== worn) {
        worn?.figure.dispose(true);
        bursts.clear();
        const { figure, size, closed } = costume;
        light.suit(closed);
        floor.add(...figure.meshes);
        floor.scale.setScalar(size);
        rider = createRider(figure, library);
        worn = costume;
        fresh = true;
      }
      // Montar ou desmontar é um salto: cabelo e pano começam assentados.
      if (mounted !== (pet?.rides ?? false)) fresh = true;
      for (const line of costume.figure.lines) line.visible = !lighter;
      if (lighter) pet?.lighten();
      framing.crowd({ ...WHOLE, ...pet?.stance() }, fresh);
      bursts.dye(light.suit(costume.closed) ?? trailOf(look));
      draw();
      return pet?.rides ? pet.acts() : [...actsOf(costume.figure.role), ...(pet?.acts() ?? [])];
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
      now = seconds;
      if (isPetAct(act)) pet?.play(act, seconds);
      else if (ACTS.includes(act)) worn?.figure.actor.play(act, seconds);
      draw();
    },
    enter(grade, seconds) {
      now = seconds;
      // Montada, a pessoa já chega nas costas do bicho.
      if (!worn || pet?.rides) return;
      entry = { grade, since: seconds, acted: false };
      fresh = true;
      draw();
    },
    arrival: () => coming,
    look(next, still) {
      if (isCloseUp(next) !== isCloseUp(view)) fresh ||= pet?.rides ?? false;
      view = next;
      framing.look(next, still);
      if (still) draw();
    },
    lighten() {
      lighter = true;
      for (const line of worn?.figure.lines ?? []) line.visible = false;
      pet?.lighten();
      light.sun.castShadow = false;
      renderer.setPixelRatio(1);
      draw();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      framing.resize(width / height);
      draw();
    },
    place: {
      view: () => {
        const { high, near, across } = framing.now;
        // Montada, o efeito cresce até envolver os dois; de perto, ele fica do tamanho de sempre.
        const rides = pet?.rides && !isCloseUp(view) ? pet.stance().near : 1;
        return {
          turn: angle,
          high,
          near,
          across: across + shift * Math.cos(angle),
          size: 1 / rides,
        };
      },
      who: () => {
        if (!shadow) {
          const image = document.createElement('canvas');
          image.width = Math.round(SHADOW_SIZE.width * STAGE_WIDE);
          image.height = SHADOW_SIZE.height;
          shadow = { image, wide: STAGE_WIDE, stamp: 0 };
        }
        return shadow.stamp > 0 ? shadow : null;
      },
      power: () => coming?.power ?? 1,
      arrival: () => (entry ? { grade: entry.grade, seconds: now - entry.since } : null),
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
