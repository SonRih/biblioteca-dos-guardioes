/**
 * Partículas dos itens e das festas (ADR-095): um canvas leve, sem biblioteca. Cada tipo diz como uma
 * partícula nasce, anda e se desenha; o motor cuida do resto e para quando ninguém está vendo.
 */
interface Particle {
  x: number;
  y: number;
  /** 0 = longe, 1 = perto: perto é maior, mais rápido e mais claro. */
  depth: number;
  /** Sorteio fixo da partícula, para variar fase, cor e forma. */
  seed: number;
  /** Segundos de vida. */
  age: number;
}

interface ParticleKind {
  /** Partículas a cada 100 mil pixels de área. */
  density: number;
  /** Só um punhado, mesmo numa área enorme. */
  most: number;
  step: (particle: Particle, seconds: number, width: number, height: number) => void;
  draw: (context: CanvasRenderingContext2D, particle: Particle, unit: number) => void;
}

const TAU = Math.PI * 2;

/** Desenha uma vez num canvas à parte: carimbar é bem mais barato que redesenhar. */
function sprite(size: number, paint: (context: CanvasRenderingContext2D, size: number) => void) {
  let made: HTMLCanvasElement | null = null;
  return () => {
    if (!made) {
      made = document.createElement('canvas');
      made.width = size;
      made.height = size;
      const context = made.getContext('2d');
      if (context) paint(context, size);
    }
    return made;
  };
}

function glowDot(inner: string, outer: string) {
  return sprite(48, (context, size) => {
    const half = size / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(0.35, outer);
    gradient.addColorStop(1, 'transparent');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
}

const softFlake = glowDot('rgba(255,255,255,1)', 'rgba(226,240,255,0.55)');

/** Floco de seis braços, para os que passam perto. */
const armFlake = sprite(64, (context, size) => {
  context.translate(size / 2, size / 2);
  context.strokeStyle = 'rgba(244,250,255,0.95)';
  context.lineCap = 'round';
  context.shadowColor = 'rgba(190,225,255,0.9)';
  context.shadowBlur = 5;
  context.lineWidth = 3.2;
  for (let arm = 0; arm < 6; arm += 1) {
    context.rotate(TAU / 6);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -size * 0.38);
    context.moveTo(0, -size * 0.22);
    context.lineTo(size * 0.09, -size * 0.31);
    context.moveTo(0, -size * 0.22);
    context.lineTo(-size * 0.09, -size * 0.31);
    context.stroke();
  }
});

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

function stamp(
  context: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  particle: Particle,
  size: number,
  alpha: number,
  turn = 0,
) {
  context.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (turn === 0) {
    context.drawImage(image, particle.x - size / 2, particle.y - size / 2, size, size);
    return;
  }
  context.save();
  context.translate(particle.x, particle.y);
  context.rotate(turn);
  context.drawImage(image, -size / 2, -size / 2, size, size);
  context.restore();
}

/** Saiu por baixo ou pelos lados: volta por cima, em outro lugar. */
function recycle(particle: Particle, width: number, height: number, margin: number) {
  if (particle.y > height + margin) {
    particle.y = -margin;
    particle.x = Math.random() * width;
  }
  if (particle.x < -margin) particle.x = width + margin;
  if (particle.x > width + margin) particle.x = -margin;
}

/** Avião de papel visto de lado, com a dobra na sombra. O bico aponta para a direita. */
const planes = ['#ffffff', '#ffe07a', '#8fd3ff', '#ffa6c6'].map((color) =>
  sprite(72, (context, size) => {
    const shape = (fill: string, points: readonly (readonly [number, number])[]) => {
      context.fillStyle = fill;
      context.beginPath();
      for (const [x, y] of points) context.lineTo(x * size, y * size);
      context.closePath();
      context.fill();
    };
    shape(color, [
      [0.98, 0.42],
      [0.04, 0.16],
      [0.26, 0.46],
    ]);
    shape('rgba(40,60,90,0.45)', [
      [0.98, 0.42],
      [0.26, 0.46],
      [0.3, 0.78],
      [0.4, 0.54],
    ]);
    shape(color, [
      [0.98, 0.42],
      [0.4, 0.54],
      [0.3, 0.78],
      [0.62, 0.62],
    ]);
  }),
);

const ember = glowDot('rgba(255,250,224,1)', 'rgba(255,190,70,0.8)');

/** Sobe, some e nasce de novo embaixo. `spread`: a fração da largura em que nasce. */
function rise(
  particle: Particle,
  seconds: number,
  [width, height]: readonly [number, number],
  { speed, life, spread }: { speed: number; life: number; spread: number },
) {
  if (particle.age > life * (0.6 + particle.seed * 0.8)) {
    particle.age = 0;
    particle.x = width * (0.5 + (Math.random() - 0.5) * spread);
    particle.y = height * (0.72 + Math.random() * 0.22);
  }
  particle.y -= speed * (0.6 + particle.depth * 0.8) * seconds;
}
/** Quanto falta da vida de quem sobe, de 1 a 0. */
const left = ({ age, seed }: Particle, life: number) =>
  Math.max(0, 1 - age / (life * (0.6 + seed * 0.8)));

const KINDS = {
  /** Neve caindo devagar, em três profundidades. */
  neve: {
    density: 26,
    most: 240,
    step(particle, seconds, width, height) {
      const { depth, seed, age } = particle;
      particle.y += (14 + depth * 40) * seconds;
      particle.x += Math.sin(age * (0.5 + seed) + seed * TAU) * (6 + depth * 14) * seconds;
      recycle(particle, width, height, 12);
    },
    draw(context, particle, unit) {
      const { depth, seed, age } = particle;
      if (depth > 0.86) {
        stamp(context, armFlake(), particle, (9 + seed * 9) * unit, 0.9, age * (seed - 0.5));
      } else {
        stamp(context, softFlake(), particle, (3 + depth * 9) * unit, 0.4 + depth * 0.6);
      }
    },
  },
  /** Pontos de luz que sobem devagar. */
  fagulha: {
    density: 14,
    most: 90,
    step(particle, seconds, width, height) {
      rise(particle, seconds, [width, height], { speed: height * 0.26, life: 2.8, spread: 0.8 });
      particle.x += Math.sin(particle.age * 2 + particle.seed * TAU) * 12 * seconds;
    },
    draw(context, particle, unit) {
      const rest = left(particle, 2.8);
      const flicker = 0.7 + 0.3 * Math.sin(particle.age * 14 + particle.seed * TAU);
      stamp(
        context,
        ember(),
        particle,
        (4 + particle.depth * 9) * unit,
        Math.min(1, rest * 2) * flicker,
      );
    },
  },
  /** Aviões de papel que cruzam a cena, subindo e descendo. */
  aviao: {
    density: 5,
    most: 22,
    step(particle, seconds, width, height) {
      const { depth, seed, age } = particle;
      particle.x += (34 + depth * 60) * seconds;
      particle.y -= Math.cos(age * 1.6 + seed * TAU) * (12 + depth * 20) * seconds;
      if (particle.x > width + 30) {
        particle.x = -30;
        particle.y = height * (0.1 + Math.random() * 0.75);
      }
    },
    draw(context, particle, unit) {
      const { depth, seed, age } = particle;
      const plane = planes[Math.floor(seed * 97) % planes.length] ?? softFlake;
      const turn = -0.12 - Math.cos(age * 1.6 + seed * TAU) * 0.3;
      stamp(context, plane(), particle, (15 + depth * 20) * unit, 0.95, turn);
    },
  },
  /** Morcegos que atravessam batendo as asas. */
  morcego: {
    density: 5,
    most: 18,
    step(particle, seconds, width, height) {
      const { depth, seed, age } = particle;
      const way = seed > 0.5 ? 1 : -1;
      particle.x += way * (26 + depth * 44) * seconds;
      particle.y += Math.sin(age * 2.4 + seed * TAU) * 22 * seconds;
      if (particle.x > width + 24 || particle.x < -24) {
        particle.x = way > 0 ? -24 : width + 24;
        particle.y = height * (0.06 + Math.random() * 0.6);
      }
    },
    draw(context, { x, y, depth, seed, age }, unit) {
      const size = (9 + depth * 9) * unit;
      const flap = Math.sin(age * 13 + seed * TAU);
      context.globalAlpha = 0.95;
      context.fillStyle = '#1c1230';
      context.strokeStyle = 'rgba(190,150,255,0.55)';
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(x, y - size * 0.3);
      for (const side of [1, -1]) {
        const tip = y - size * 0.55 * flap;
        if (side === -1) context.moveTo(x, y - size * 0.3);
        context.quadraticCurveTo(
          x + side * size * 0.6,
          tip - size * 0.5,
          x + side * size * 1.3,
          tip,
        );
        context.quadraticCurveTo(
          x + side * size * 0.9,
          tip + size * 0.12,
          x + side * size * 0.8,
          tip + size * 0.42,
        );
        context.quadraticCurveTo(x + side * size * 0.45, y, x, y + size * 0.42);
      }
      context.fill();
      context.stroke();
    },
  },
} satisfies Record<string, ParticleKind>;

export type ParticleName = keyof typeof KINDS;

/** Ajusta os pontos do canvas ao tamanho na tela. Num ultrawide, no máximo 2400 de largura. */
function fit(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(1.5, window.devicePixelRatio || 1, 2400 / Math.max(1, width));
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width, height };
}

/**
 * Alivia o aparelho que não dá conta: a cada 45 quadros, se a média ficou abaixo de 40 por segundo,
 * chama `ease` (no máximo três vezes). Voltar de outra aba dá um quadro enorme, que não conta.
 */
export function pacer(ease: () => void): (elapsed: number) => void {
  let frames = 0;
  let total = 0;
  let eased = 0;
  return (elapsed) => {
    if (eased === 3 || elapsed > 400) return;
    frames += 1;
    total += elapsed;
    if (frames < 45) return;
    if (total / frames > 25) {
      eased += 1;
      ease();
    }
    frames = 0;
    total = 0;
  };
}

/** Liga as partículas num canvas. Devolve como desligar. */
export function runParticles(
  canvas: HTMLCanvasElement,
  name: ParticleName,
  {
    amount = 1,
    size = 1,
    animate = true,
  }: { amount?: number; size?: number; animate?: boolean } = {},
): () => void {
  const context = canvas.getContext('2d');
  if (!context || typeof ResizeObserver === 'undefined') {
    return () => undefined;
  }
  const kind: ParticleKind = KINDS[name];
  let particles: Particle[] = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let onScreen = true;
  const pace = pacer(() => {
    amount /= 2;
    particles.length = Math.ceil(particles.length / 2);
  });

  const born = (): Particle => ({
    x: Math.random() * width,
    y: Math.random() * height,
    depth: Math.random(),
    seed: Math.random(),
    age: Math.random() * 3,
  });

  const paint = () => {
    context.clearRect(0, 0, width, height);
    // Num retrato pequeno o floco encolhe junto.
    const unit = size * Math.min(1, Math.max(0.45, Math.min(width, height) / 420));
    for (const particle of particles) kind.draw(context, particle, unit);
    context.globalAlpha = 1;
  };

  const tick = (now: number) => {
    // Voltar para a aba não dá um salto: no máximo um passo de 50 ms.
    const seconds = Math.min(0.05, (now - last) / 1000);
    pace(now - last);
    last = now;
    for (const particle of particles) {
      particle.age += seconds;
      kind.step(particle, seconds, width, height);
    }
    paint();
    frame = requestAnimationFrame(tick);
  };

  const update = () => {
    cancelAnimationFrame(frame);
    if (animate && onScreen && !document.hidden && particles.length > 0) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const resize = () => {
    ({ width, height } = fit(canvas, context));
    const wanted = Math.round(
      Math.min(kind.most, Math.max(10, ((width * height) / 100_000) * kind.density)) * amount,
    );
    const count = width > 0 && height > 0 ? wanted : 0;
    particles = Array.from({ length: count }, (_, index) => particles[index] ?? born());
    paint();
    update();
  };

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const views =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          onScreen = entries.some((entry) => entry.isIntersecting);
          update();
        });
  views?.observe(canvas);
  document.addEventListener('visibilitychange', update);
  resize();

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    views?.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}

interface Spark extends Particle {
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
  /** Fita que gira; senão, brilho. */
  ribbon: boolean;
}

/**
 * Uma explosão só, para quando algo se abre: fitas e brilhos sobem de um ponto, abrem e caem. Termina
 * sozinha. Devolve como interromper.
 */
export function runBurst(
  canvas: HTMLCanvasElement,
  {
    colors,
    from = [0.5, 0.62],
    count = 150,
  }: {
    colors: readonly string[];
    /** De onde sai, em fração do canvas. */
    from?: readonly [number, number];
    count?: number;
  },
): () => void {
  const context = canvas.getContext('2d');
  if (!context) {
    return () => undefined;
  }
  const { width, height } = fit(canvas, context);
  const reach = Math.max(420, Math.min(height, 1100));
  let sparks = Array.from({ length: count }, (_, index): Spark => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
    const speed = reach * (0.45 + Math.random() * 1.15);
    return {
      x: width * from[0],
      y: height * from[1],
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      depth: Math.random(),
      seed: Math.random(),
      age: 0,
      life: 1.5 + Math.random() * 2,
      size: 7 + Math.random() * 9,
      color: colors[index % colors.length] ?? '#ffffff',
      ribbon: index % 5 < 3,
    };
  });
  let last = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    const seconds = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    const drag = 0.12 ** seconds;
    context.clearRect(0, 0, width, height);
    for (const spark of sparks) {
      spark.age += seconds;
      spark.vx *= drag;
      spark.vy = spark.vy * drag + reach * 0.62 * seconds;
      spark.x += (spark.vx + Math.sin(spark.age * 5 + spark.seed * TAU) * 26) * seconds;
      spark.y += spark.vy * seconds;
      const left = 1 - spark.age / spark.life;
      if (left <= 0) continue;
      if (spark.ribbon) {
        context.save();
        context.globalAlpha = Math.min(1, left * 3);
        context.translate(spark.x, spark.y);
        context.rotate(spark.seed * TAU + spark.age * (spark.seed - 0.5) * 9);
        // A fita vira no ar: a largura abre e fecha.
        context.scale(Math.cos(spark.age * (6 + spark.seed * 6)), 1);
        context.fillStyle = spark.color;
        context.fillRect(-spark.size * 0.3, -spark.size * 0.7, spark.size * 0.6, spark.size * 1.4);
        context.restore();
      } else {
        stamp(context, glint(), spark, spark.size * 3 * (0.4 + left * 0.6), left * 1.6);
      }
    }
    context.globalAlpha = 1;
    sparks = sparks.filter((spark) => spark.age < spark.life && spark.y < height + 40);
    if (sparks.length > 0) frame = requestAnimationFrame(tick);
  });
  return () => {
    cancelAnimationFrame(frame);
    context.clearRect(0, 0, width, height);
  };
}
