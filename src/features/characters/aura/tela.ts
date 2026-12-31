import type { AuraPlace } from './caixa';
import { STYLES, type StyleName } from './estilos';
import { createMotor, type Motor } from './motor';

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
    one.paint(now / 1000);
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

/** Um instante bonito, para quem desligou os efeitos. */
const STILL = 3;
/** Quanto a imagem parada espera a silhueta chegar. */
const PATIENCE = 2500;

/** Liga o efeito nas duas telas, a de trás e a da frente. Devolve como desligar. */
export function runAura(
  [behind, front]: readonly [HTMLCanvasElement, HTMLCanvasElement],
  name: StyleName,
  place: AuraPlace,
  { animate }: { animate: boolean },
): () => void {
  const style = STYLES[name];
  const paint = (seconds: number) => {
    const made = engine();
    if (!made || !behind.width) return;
    const [view, who] = [place.view(), place.who()];
    const fine =
      made.draw(behind, style, -1, seconds, view, who) &&
      made.draw(front, style, 1, seconds, view, who);
    // O aparelho tomou a tela de fora: a próxima vez monta outra.
    if (!fine) motor = undefined;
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
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      own.paint(performance.now() / 1000);
    },
  };
  let waiting = 0;
  if (!animate) {
    const since = performance.now();
    own.paint = () => {
      paint(STILL);
      window.clearTimeout(waiting);
      if (!place.who() && performance.now() - since < PATIENCE)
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
