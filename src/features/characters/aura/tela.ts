import type { AuraPlace } from './caixa';
import { arrivalLayers, type Grade } from './chegada';
import { STYLES, type StyleName } from './estilos';
import { type Colors, createMotor, type Layer, type Motor, type Style } from './motor';

/**
 * Mantém vivos os efeitos que estão à vista (ADR-124). Um relógio só para todos: a cada quadro ele desenha quem está esperando há
 * mais tempo, até onde o aparelho aguenta. Muitos na tela, cada um troca menos vezes por segundo; nenhum trava a página.
 */
let motor: Motor | null | undefined;
function engine(): Motor | null {
  if (motor === undefined) {
    try {
      motor = createMotor();
    } catch {
      motor = null;
    }
  }
  return motor;
}

interface Running {
  last: number;
  seen: boolean;
  paint: (seconds: number) => void;
  resize: () => void;
}
const all = new Set<Running>();
/** Quanto tempo por quadro vai para os efeitos, e o intervalo entre dois desenhos do mesmo. */
const BUDGET = 9;
const PACES = [30, 45, 80] as const;
/** Quantos pontos da imagem para cada ponto da página, e o máximo de largura. */
const SCALES = [1, 0.72, 0.5] as const;
const WIDEST = 1000;
const STEP = 32;
let level = 0;
let frame = 0;
let before = 0;
let slow = 0;
let counted = 0;

function tick(now: number) {
  frame = requestAnimationFrame(tick);
  // O aparelho que não acompanha ganha efeitos menores e mais lentos, antes de a página engasgar.
  const passed = now - before;
  before = now;
  if (passed < 400) {
    counted += 1;
    if (passed > 30) slow += 1;
    if (counted >= 60) {
      if (slow > 36 && level < PACES.length - 1) {
        level += 1;
        for (const one of all) one.resize();
      }
      counted = 0;
      slow = 0;
    }
  }
  const due = [...all]
    .filter((one) => one.seen && now - one.last >= (PACES[level] ?? 80))
    .sort((a, b) => a.last - b.last);
  const until = performance.now() + BUDGET;
  for (const one of due) {
    one.last = now;
    try {
      one.paint(now / 1000);
    } catch {
      // Este aparelho não monta este efeito: fica a luz, e os outros seguem.
      all.delete(one);
    }
    if (performance.now() > until) break;
  }
}
function wake() {
  cancelAnimationFrame(frame);
  if (!document.hidden && [...all].some(({ seen }) => seen)) {
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);

/** Três tons a partir de uma cor: fundo, cor viva e quase branco. */
function tones(color: string): Colors {
  const parts = [1, 3, 5].map((from) => parseInt(color.slice(from, from + 2), 16));
  const top = Math.max(...parts, 1);
  const hex = (mix: (part: number) => number) =>
    `#${parts.map((part) => Math.round(mix(part)).toString(16).padStart(2, '0')).join('')}`;
  const bright = (part: number) => (part / top) * 255;
  return [
    hex((part) => bright(part) * 0.4),
    hex((part) => bright(part) * 0.9 + 25),
    hex((part) => 255 - (255 - bright(part)) * 0.28),
  ];
}
const EMPTY: Style = { bloom: 0.8, layers: [] };

/** Um instante bonito, para quem desligou os efeitos. */
const STILL = 3;
/** Quanto a imagem parada espera a silhueta chegar. */
const PATIENCE = 2500;

/** Liga o efeito nas duas telas, a de trás e a da frente. Devolve como desligar. */
export function runAura(
  [behind, front]: readonly [HTMLCanvasElement, HTMLCanvasElement],
  { name, color }: { name: StyleName | null; color: string },
  place: AuraPlace,
  { animate, onReady }: { animate: boolean; onReady: () => void },
): () => void {
  const style: Style = name ? STYLES[name] : EMPTY;
  // A entrada usa as cores da luz que o efeito põe na borda do corpo; sem efeito, os tons da cor da skin.
  const colors = style.layers.at(-1)?.colors ?? tones(color);
  let scene: { grade: Grade; layers: readonly Layer[] } | null = null;
  const extra = () => {
    const arrival = place.arrival?.() ?? null;
    if (arrival && scene?.grade !== arrival.grade)
      scene = { grade: arrival.grade, layers: arrivalLayers(arrival.grade, colors) };
    return {
      power: place.power?.() ?? 1,
      layers: arrival && scene ? scene.layers : [],
      seconds: arrival?.seconds ?? 0,
    };
  };
  let ready = false;
  /** Desenha um instante; verdadeiro quando saiu inteiro. */
  const paint = (seconds: number): boolean => {
    const made = engine();
    if (!made || !behind.width) return false;
    const [view, who, more] = [place.view(), place.who(), extra()];
    const outcomes = [
      made.draw(behind, style, -1, seconds, view, who, more),
      made.draw(front, style, 1, seconds, view, who, more),
    ];
    // O aparelho tomou a tela de fora: a próxima vez monta outra.
    if (outcomes.includes('perdeu')) motor = undefined;
    const whole = outcomes.every((outcome) => outcome === 'pronto');
    if (whole && !ready) {
      ready = true;
      onReady();
    }
    return whole;
  };
  const start = Math.random() * 40;
  const own: Running = {
    last: 0,
    seen: false,
    paint: (seconds) => {
      paint(start + seconds);
    },
    resize: () => {
      const { clientWidth: width, clientHeight: height } = behind;
      if (!width || !height) return;
      const dense = Math.min(window.devicePixelRatio || 1, 1.5) * (SCALES[level] ?? 0.5);
      const scale = Math.min(dense, WIDEST / width);
      for (const canvas of [behind, front]) {
        // Tamanhos redondos: cartões quase iguais dividem as mesmas telas de trabalho.
        canvas.width = Math.ceil((width * scale) / STEP) * STEP;
        canvas.height = Math.ceil((height * scale) / STEP) * STEP;
      }
      own.paint(performance.now() / 1000);
    },
  };
  let waiting = 0;
  if (!animate) {
    const since = performance.now();
    own.paint = () => {
      const whole = paint(STILL);
      window.clearTimeout(waiting);
      if ((!whole || !place.who()) && performance.now() - since < PATIENCE)
        waiting = window.setTimeout(() => {
          own.paint(0);
        }, 120);
    };
  }
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(own.resize);
  sizes?.observe(behind);
  const views =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          own.seen = entries.some((entry) => entry.isIntersecting);
          if (animate) wake();
        });
  views?.observe(behind);
  if (animate) all.add(own);
  own.resize();
  return () => {
    all.delete(own);
    window.clearTimeout(waiting);
    sizes?.disconnect();
    views?.disconnect();
    if (all.size === 0) cancelAnimationFrame(frame);
  };
}
