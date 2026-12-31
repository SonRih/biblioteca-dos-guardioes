import { fit, sprite, TAU } from './particles';

/**
 * O palco de luz das aberturas (ADR-125): uma tela por cima da cena, onde a carga, a explosão e os itens que voam se desenham. Cada
 * coisa que acontece é um ator: diz o que pinta em cada instante e avisa quando acabou. Sem ator, nada roda.
 */
export type Actor = (context: CanvasRenderingContext2D, time: number, size: Size) => boolean;
export interface Size {
  width: number;
  height: number;
  /** O menor lado, para o efeito ter o mesmo tamanho aparente em qualquer tela. */
  unit: number;
}
export type Spot = readonly [x: number, y: number];

const { cos, sin, min, max, PI, random } = Math;
const between = (low: number, high: number) => low + random() * (high - low);
const clamp = (value: number) => min(1, max(0, value));
const easeOut = (t: number, power = 3) => 1 - (1 - clamp(t)) ** power;

/** Bola de luz de uma cor, com o miolo branco. */
const orbs = new Map<string, () => HTMLCanvasElement>();
function orb(color: string): HTMLCanvasElement {
  let made = orbs.get(color);
  if (!made) {
    made = sprite(96, (context, size) => {
      const half = size / 2;
      const gradient = context.createRadialGradient(half, half, 0, half, half, half);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.16, '#ffffff');
      gradient.addColorStop(0.3, color);
      gradient.addColorStop(1, 'transparent');
      context.fillStyle = gradient;
      context.fillRect(0, 0, size, size);
    });
    orbs.set(color, made);
  }
  return made();
}

/** Brilho de quatro pontas. */
const glint = sprite(64, (context, size) => {
  const half = size / 2;
  const gradient = context.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,240,196,0.55)');
  gradient.addColorStop(1, 'transparent');
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(half, 0);
  context.quadraticCurveTo(half * 1.06, half * 0.94, size, half);
  context.quadraticCurveTo(half * 1.06, half * 1.06, half, size);
  context.quadraticCurveTo(half * 0.94, half * 1.06, 0, half);
  context.quadraticCurveTo(half * 0.94, half * 0.94, half, 0);
  context.fill();
});

function light(
  context: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  [x, y]: Spot,
  width: number,
  alpha: number,
  height = width,
) {
  if (alpha <= 0 || width <= 0) return;
  context.globalAlpha = min(1, alpha);
  context.drawImage(image, x - width / 2, y - height / 2, width, height);
}

const pick = (colors: readonly string[], index: number) =>
  colors[index % colors.length] ?? '#ffffff';

/**
 * A carga: a luz do lugar inteiro é puxada para dentro da caixa, que acende cada vez mais. Fica até `end`. `at` é a boca da caixa.
 */
export function charge(at: Spot, colors: readonly string[]): { actor: Actor; end: () => void } {
  let over = false;
  const born = (index: number, first = false) => ({
    angle: random() * TAU,
    far: between(0.45, 1.05),
    life: between(0.7, 1.25),
    from: first ? -random() * 1.1 : 0,
    turn: between(0.5, 1.5),
    size: between(1.4, 3.6),
    color: pick(colors, index),
  });
  const motes = Array.from({ length: 110 }, (_, index) => ({ ...born(index, true), start: 0 }));
  const rays = Array.from({ length: 13 }, (_, index) => ({
    angle: PI + ((index + 0.5) / 13) * PI,
    wide: between(0.03, 0.08),
    phase: random() * TAU,
  }));
  return {
    end: () => {
      over = true;
    },
    actor: (context, time, { unit }) => {
      if (over) return false;
      const power = clamp(time / 1.5) ** 2;
      context.globalCompositeOperation = 'lighter';
      for (const { angle, wide, phase } of rays) {
        const length = unit * (0.12 + 0.62 * power) * (0.75 + 0.25 * sin(time * 9 + phase));
        const lean = angle + 0.05 * sin(time * 3 + phase);
        const tip: Spot = [at[0] + cos(lean) * length, at[1] + sin(lean) * length];
        const gradient = context.createLinearGradient(at[0], at[1], tip[0], tip[1]);
        gradient.addColorStop(0, '#fff3cc');
        gradient.addColorStop(1, 'transparent');
        context.globalAlpha = 0.05 + 0.34 * power;
        context.fillStyle = gradient;
        context.beginPath();
        context.moveTo(at[0], at[1]);
        for (const side of [-wide, wide]) {
          context.lineTo(at[0] + cos(lean + side) * length, at[1] + sin(lean + side) * length);
        }
        context.fill();
      }
      motes.forEach((mote, index) => {
        let age = time - mote.start + mote.from;
        if (age > mote.life) {
          Object.assign(mote, born(index), { start: time });
          age = 0;
        }
        if (age < 0) return;
        const k = age / mote.life;
        const where = (u: number): Spot => {
          const far = mote.far * unit * (1 - u ** 2.3);
          const angle = mote.angle + mote.turn * u * u;
          return [at[0] + cos(angle) * far, at[1] + sin(angle) * far * 0.8];
        };
        const [x, y] = where(k);
        const [px, py] = where(max(0, k - 0.05));
        context.globalAlpha = min(1, k * 4) * 0.9;
        context.strokeStyle = k > 0.75 ? '#fff6dc' : mote.color;
        context.lineWidth = mote.size * (1 - k * 0.5);
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(x, y);
        context.stroke();
      });
      const glow = unit * (0.16 + 0.46 * power + 0.02 * sin(time * 31));
      light(context, orb(pick(colors, 1)), at, glow * 1.7, 0.3 + 0.6 * power, glow * 0.95);
      context.globalCompositeOperation = 'source-over';
      return true;
    },
  };
}

/** Fitas e brilhos que sobem de um ponto, abrem e caem. */
export function ribbons(at: Spot, colors: readonly string[], count = 150): Actor {
  let last = 0;
  let sparks: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    seed: number;
    life: number;
    size: number;
    color: string;
    ribbon: boolean;
  }[] = [];
  return (context, time, { height }) => {
    const reach = max(420, min(height, 1100));
    if (sparks.length === 0) {
      if (last > 0) return false;
      sparks = Array.from({ length: count }, (_, index) => {
        const angle = -PI / 2 + (random() - 0.5) * PI * 1.15;
        const speed = reach * between(0.45, 1.6);
        return {
          x: at[0],
          y: at[1],
          vx: cos(angle) * speed,
          vy: sin(angle) * speed,
          seed: random(),
          life: between(1.5, 3.5),
          size: between(7, 16),
          color: pick(colors, index),
          ribbon: index % 5 < 3,
        };
      });
    }
    const seconds = min(0.05, max(0.001, time - last));
    last = time;
    const drag = 0.12 ** seconds;
    for (const spark of sparks) {
      const { seed } = spark;
      spark.vx *= drag;
      spark.vy = spark.vy * drag + reach * 0.62 * seconds;
      spark.x += (spark.vx + sin(time * 5 + seed * TAU) * 26) * seconds;
      spark.y += spark.vy * seconds;
      const left = 1 - time / spark.life;
      if (left <= 0) continue;
      if (spark.ribbon) {
        context.save();
        context.globalAlpha = min(1, left * 3);
        context.translate(spark.x, spark.y);
        context.rotate(seed * TAU + time * (seed - 0.5) * 9);
        // A fita vira no ar: a largura abre e fecha.
        context.scale(cos(time * (6 + seed * 6)), 1);
        context.fillStyle = spark.color;
        context.fillRect(-spark.size * 0.3, -spark.size * 0.7, spark.size * 0.6, spark.size * 1.4);
        context.restore();
      } else {
        light(
          context,
          glint(),
          [spark.x, spark.y],
          spark.size * 3 * (0.4 + left * 0.6),
          left * 1.6,
        );
      }
    }
    sparks = sparks.filter((spark) => time < spark.life && spark.y < height + 40);
    return sparks.length > 0;
  };
}

/** Um anel de luz que se abre. `flat` achata: visto quase de lado, no chão. */
function ring(at: Spot, color: string, reach: number, life: number, flat: number, wait = 0): Actor {
  return (context, time, { unit }) => {
    const t = (time - wait) / life;
    if (t < 0) return true;
    if (t >= 1) return false;
    const radius = unit * reach * easeOut(t);
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.translate(at[0], at[1]);
    context.scale(1, flat);
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.globalAlpha = (1 - t) ** 1.5 * 0.55;
    context.strokeStyle = color;
    context.lineWidth = unit * 0.055 * (1 - t) + 1;
    context.stroke();
    context.globalAlpha = (1 - t) ** 1.5;
    context.strokeStyle = '#fff8e4';
    context.lineWidth = unit * 0.012 * (1 - t) + 1;
    context.stroke();
    context.restore();
    return true;
  };
}

/** Riscos de luz que partem de um ponto. `up` manda quase todos para cima. */
function streaks(
  at: Spot,
  colors: readonly string[],
  count: number,
  reach: number,
  up = false,
): Actor {
  const list = Array.from({ length: count }, (_, index) => ({
    angle: up ? -PI / 2 + (random() - 0.5) * PI * 1.5 : random() * TAU,
    far: between(0.35, 1),
    life: between(0.4, 1.05),
    wide: between(1.4, 4),
    color: pick(colors, index),
  }));
  return (context, time, { unit }) => {
    let alive = false;
    context.globalCompositeOperation = 'lighter';
    context.lineCap = 'round';
    for (const { angle, far, life, wide, color } of list) {
      const t = time / life;
      if (t >= 1) continue;
      alive = true;
      const tip = unit * reach * far * easeOut(t);
      const tail = unit * reach * far * easeOut(t - 0.22);
      context.globalAlpha = (1 - t) * 0.95;
      context.strokeStyle = color;
      context.lineWidth = wide * (1 - t * 0.7);
      context.beginPath();
      context.moveTo(at[0] + cos(angle) * tail, at[1] + sin(angle) * tail);
      context.lineTo(at[0] + cos(angle) * tip, at[1] + sin(angle) * tip);
      context.stroke();
    }
    context.globalCompositeOperation = 'source-over';
    return alive;
  };
}

/** Em quantas fatias a coluna de luz se desfaz. */
const FADES = 24;
/** O clarão na tela toda e a coluna de luz que sobe da caixa. */
function flare(at: Spot, color: string): Actor {
  return (context, time, { width, height, unit }) => {
    if (time > 1.5) return false;
    context.globalCompositeOperation = 'lighter';
    const flash = Math.exp(-time * 5.5);
    light(context, orb('#ffd88a'), at, unit * (2.2 + time * 1.4), flash * 1.1);
    if (time < 0.14) {
      context.globalAlpha = 0.6 * (1 - time / 0.14);
      context.fillStyle = '#fff6da';
      context.fillRect(0, 0, width, height);
    }
    const column = 0.75 * clamp(time / 0.1) * (1 - clamp((time - 0.5) / 1)) ** 1.4;
    const wide = unit * (0.11 + 0.1 * easeOut(time / 0.4)) * (0.94 + 0.06 * sin(time * 40));
    const gradient = context.createLinearGradient(at[0] - wide, 0, at[0] + wide, 0);
    gradient.addColorStop(0, 'transparent');
    gradient.addColorStop(0.32, color);
    gradient.addColorStop(0.5, '#fffaf0');
    gradient.addColorStop(0.68, color);
    gradient.addColorStop(1, 'transparent');
    context.fillStyle = gradient;
    // Embaixo ela se desfaz aos poucos: a caixa sai de cena antes da luz.
    const slice = Math.ceil((at[1] * 0.3) / FADES);
    const top = Math.round(at[1]) - slice * FADES;
    context.globalAlpha = column;
    context.fillRect(at[0] - wide, 0, wide * 2, top);
    for (let step = 0; step < FADES; step += 1) {
      context.globalAlpha = column * (1 - (step + 0.5) / FADES);
      context.fillRect(at[0] - wide, top + step * slice, wide * 2, slice);
    }
    context.globalCompositeOperation = 'source-over';
    return true;
  };
}

/** Brasas que sobem devagar depois da explosão. */
function embers(at: Spot, colors: readonly string[]): Actor {
  const list = Array.from({ length: 46 }, (_, index) => ({
    x: between(-0.34, 0.34),
    rise: between(0.35, 1),
    life: between(1.8, 4.2),
    wait: between(0, 0.9),
    size: between(5, 15),
    phase: random() * TAU,
    color: pick(colors, index),
  }));
  return (context, time, { unit, height }) => {
    let alive = false;
    context.globalCompositeOperation = 'lighter';
    for (const { x, rise, life, wait, size, phase, color } of list) {
      const age = time - wait;
      if (age >= life) continue;
      alive = true;
      if (age < 0) continue;
      const t = age / life;
      light(
        context,
        orb(color),
        [
          at[0] + unit * x * (0.4 + easeOut(t) * 1.6) + sin(age * 2 + phase) * 14,
          at[1] - height * 0.7 * rise * easeOut(t, 1.6),
        ],
        size * 2.2,
        min(1, t * 8) * (1 - t) * (0.7 + 0.3 * sin(age * 15 + phase)),
      );
    }
    context.globalCompositeOperation = 'source-over';
    return alive;
  };
}

/** A tampa voa: clarão, coluna de luz, duas ondas, riscos, fitas e brasas. */
export const blast = (at: Spot, colors: readonly string[]): Actor[] => [
  flare(at, pick(colors, 1)),
  ring(at, pick(colors, 1), 1.15, 0.75, 0.5),
  ring(at, pick(colors, 0), 0.8, 0.9, 0.42, 0.12),
  streaks(at, [...colors, '#fff6dc'], 84, 0.95, true),
  ribbons(at, colors),
  embers(at, [pick(colors, 1), '#ffe6b0']),
];

/** Uma luz sai da caixa num arco e estoura no lugar onde o item aparece. */
export function comet(from: Spot, to: Spot, color: string): Actor {
  const bend: Spot = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * 0.35, min(from[1], to[1]) - 60];
  const where = (u: number): Spot => {
    const k = clamp(u);
    const [a, b, c] = [(1 - k) ** 2, 2 * (1 - k) * k, k * k];
    return [a * from[0] + b * bend[0] + c * to[0], a * from[1] + b * bend[1] + c * to[1]];
  };
  const burst = [
    ring(to, color, 0.36, 0.55, 1),
    streaks(to, [color, '#fff6dc'], 34, 0.42),
    (context, time, { unit }) => {
      if (time > 0.6) return false;
      context.globalCompositeOperation = 'lighter';
      light(context, orb(color), to, unit * (0.5 + time), Math.exp(-time * 7) * 1.3);
      context.globalCompositeOperation = 'source-over';
      return true;
    },
  ] satisfies Actor[];
  return (context, time, size) => {
    if (time >= FLIGHT) {
      return burst.map((actor) => actor(context, time - FLIGHT, size)).some(Boolean);
    }
    context.globalCompositeOperation = 'lighter';
    const u = (time / FLIGHT) ** 1.25;
    for (let step = 0; step < 14; step += 1) {
      const k = 1 - step / 14;
      light(context, orb(color), where(u - step * 0.026), size.unit * 0.1 * k, k * k * 0.9);
    }
    context.globalCompositeOperation = 'source-over';
    return true;
  };
}
/** Quanto a luz leva da caixa até o lugar do item, em segundos. */
const FLIGHT = 0.42;

/** Liga o palco numa tela. `add` põe um ator em cena; `clear` tira todos. */
export function createShow(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  let cast: { actor: Actor; since: number }[] = [];
  let frame = 0;
  let size: Size = { width: 0, height: 0, unit: 0 };
  const measure = () => {
    if (!context) return;
    const { width, height } = fit(canvas, context);
    size = { width, height, unit: min(width, height * 1.2, 1200) };
  };
  const tick = (now: number) => {
    if (!context) return;
    context.globalAlpha = 1;
    context.clearRect(0, 0, size.width, size.height);
    cast = cast.filter(({ actor, since }) => actor(context, max(0, now - since) / 1000, size));
    context.globalAlpha = 1;
    frame = cast.length > 0 ? requestAnimationFrame(tick) : 0;
  };
  const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  watcher?.observe(canvas);
  return {
    add(...actors: Actor[]) {
      if (!context) return;
      if (size.width === 0) measure();
      const since = performance.now();
      cast = [...cast, ...actors.map((actor) => ({ actor, since }))];
      if (!frame) frame = requestAnimationFrame(tick);
    },
    clear() {
      cast = [];
    },
    stop() {
      cancelAnimationFrame(frame);
      watcher?.disconnect();
    },
  };
}
export type Show = ReturnType<typeof createShow>;
