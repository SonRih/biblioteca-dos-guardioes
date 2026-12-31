import { useEffect, useRef, useState } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { pacer } from '../../shared/fx/particles';
import { useLiveEffects } from '../../shared/fx/prefs';
import { motionAllowed } from '../../shared/motion';
import { isCloseUp, type View } from './alto/camera';
import type { Arrival } from './alto/chegada';
import { PET_ACTS } from './alto/mascote';
import { createStage, type Move, STAGE_WIDE, type Stage3D } from './alto/palco';
import { Aura } from './Aura';
import { type AuraPlace, BOX, STANDING } from './aura/caixa';
import { type Grade, IMPACT } from './aura/chegada';
import { CharacterFigure } from './CharacterFigure';

/** Um tico de lado, como na foto: de frente seco, o boneco parece achatado. */
const FRONT = 0.16;
/** Sozinho, uma volta a cada dezoito segundos; depois de um toque, espera um pouco para recomeçar. */
const IDLE_SPEED = (Math.PI * 2) / 18;
const IDLE_WAIT = 2500;
const HALF = Math.PI;
const FULL = Math.PI * 2;
/** Voltas por ponto arrastado: a largura do palco dá pouco mais de meia volta. */
const DRAG = 0.011;

const BUTTON =
  'pointer-events-auto inline-flex h-11 min-w-11 items-center justify-center whitespace-nowrap rounded-lg border border-white/25 bg-black/60 px-3 text-sm font-medium backdrop-blur-sm hover:border-white/70 disabled:opacity-40';

/** Intervalo entre dois desenhos: inteiro, e pela metade no aparelho que não acompanha. */
const FULL_PACE = 12;
const HALF_PACE = 32;
/** Quanto dura, no máximo, um movimento pedido, com a volta ao repouso. */
const ACT_TIME = 6000;

/** O corpo na tela do palco, dos pés ao alto da cabeça, em porcentagem da altura. */
const [FEET, CROWN] = [7, 94];
/** Some aos poucos nas quatro bordas do palco, que ocupa este pedaço da tela, na largura e na altura. */
function vignette(
  [left, right]: readonly [number, number],
  [top, bottom]: readonly [number, number],
  inset = 0,
) {
  const fade = (way: string, start: number, end: number) => {
    const [from, to] = [start + (end - start) * inset, end - (end - start) * inset];
    const soft = (to - from) * 0.16;
    const at = (place: number) => `${(place * 100).toFixed(1)}%`;
    return `linear-gradient(to ${way}, transparent ${at(from)}, black ${at(from + soft)}, black ${at(to - soft)}, transparent ${at(to)})`;
  };
  return `${fade('right', left, right)}, ${fade('bottom', top, bottom)}`;
}
const STAGE_WINDOW = vignette([0, 1], [0, 1]);
/** A tela do efeito é maior que a do corpo: a janela é a mesma, no lugar certo dela, e um pouco menor, para o efeito sumir antes. */
const AURA_WINDOW = vignette(
  [(1 - STAGE_WIDE / BOX.wide) / 2, (1 + STAGE_WIDE / BOX.wide) / 2],
  [(BOX.tall - 1 + BOX.rise) / 2 / BOX.tall, (BOX.tall + 1 + BOX.rise) / 2 / BOX.tall],
  0.09,
);
const FALLING = 'linear-gradient(transparent, black 14%, black 84%, transparent)';
/** O que a chegada muda na tela pronta: o vulto e o clarão, o corpo que se forma de baixo para cima, e o tremor. */
function dress(host: HTMLElement, arrival: Arrival | null) {
  const { light = 1, shown = 1, shake = 0, lift = 0, close = false } = arrival ?? {};
  const canvas = host.querySelector('canvas');
  const scene = host.parentElement;
  if (!canvas || !scene) return;
  canvas.style.filter = Math.abs(light - 1) > 0.01 ? `brightness(${light.toFixed(3)})` : '';
  const line = FEET + shown * (CROWN - FEET);
  // Caindo ou de muito perto, o corpo passa da borda: ele some aos poucos, sem corte.
  let mask = '';
  if (close) mask = STAGE_WINDOW;
  else if (shown < 1)
    mask = `linear-gradient(to top, black ${line.toFixed(1)}%, transparent ${(line + 3).toFixed(1)}%)`;
  else if (lift > 0.02) mask = FALLING;
  canvas.style.maskImage = mask;
  // De perto, o efeito em volta some junto, e o pedestal sai de cena.
  for (const aura of scene.querySelectorAll<HTMLElement>(':scope > canvas')) {
    aura.style.maskImage = close ? AURA_WINDOW : '';
  }
  host.toggleAttribute('data-perto', close);
  scene.style.transform =
    Math.abs(shake) > 0.01
      ? `translate(${(shake * 5).toFixed(1)}px, ${(shake * 8).toFixed(1)}px)`
      : '';
}

/** Está de costas quando a volta passou de um quarto para qualquer lado. */
const isBack = (angle: number) => Math.cos(angle) < 0;

/** Leva o ângulo até o alvo e deixa a inércia do arrasto morrer sozinha. */
function createSpin(stage: Stage3D, onSide: (back: boolean) => void) {
  let angle = FRONT;
  let speed = 0;
  let target: number | null = null;
  let frame = 0;
  let last = 0;
  let idle = false;
  let idleFrom = 0;
  const show = () => {
    stage.turn(angle);
    onSide(isBack(angle));
  };
  const step = (now: number) => {
    const time = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (target !== null) {
      angle += (target - angle) * (1 - Math.exp(-time * 5));
      if (Math.abs(target - angle) < 0.004) {
        angle = target;
        target = null;
      }
    } else {
      angle += speed * time;
      speed *= Math.exp(-time * 3);
      if (Math.abs(speed) < 0.05) speed = 0;
      if (idle && speed === 0 && now >= idleFrom) angle += IDLE_SPEED * time;
    }
    show();
    frame = target !== null || speed !== 0 || idle ? requestAnimationFrame(step) : 0;
  };
  const touched = () => {
    idleFrom = performance.now() + IDLE_WAIT;
  };
  const run = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  return {
    show,
    /** Girar devagar sem ninguém mexer (Salão, ADR-114). */
    idle(on: boolean) {
      idle = on;
      if (on) run();
    },
    grab() {
      touched();
      target = null;
      speed = 0;
    },
    drag(by: number) {
      touched();
      angle += by;
      show();
    },
    release(velocity: number) {
      if (!motionAllowed()) return;
      speed = Math.max(-9, Math.min(9, velocity));
      if (speed !== 0) run();
    },
    go(to: number) {
      touched();
      speed = 0;
      if (motionAllowed()) {
        target = to;
        run();
      } else {
        target = null;
        angle = to;
        show();
      }
    },
    /** Um passo de um oitavo de volta, contado de onde o último passo ia parar. */
    nudge(way: 1 | -1) {
      this.go((target ?? angle) + (way * Math.PI) / 4);
    },
    /** Para a frente ou para as costas, sempre pelo caminho mais curto. */
    face(back: boolean) {
      const goal = back ? FRONT + HALF : FRONT;
      this.go(goal + Math.round((angle - goal) / FULL) * FULL);
    },
    stop() {
      cancelAnimationFrame(frame);
    },
  };
}

/**
 * O personagem em 3D (ADR-104): arrastar gira, e os botões levam às costas ou um passo para cada
 * lado. Até as peças chegarem, ou num aparelho sem 3D, fica a foto.
 */
export default function Turntable({
  look,
  greet = false,
  aside = false,
  auto = false,
  moves = false,
  view = 'corpo',
  arrival = null,
  cue = '',
  controls = true,
  onArrive,
  className,
}: {
  look: CharacterLook;
  /** Dá uma volta inteira ao aparecer, para mostrar que gira. */
  greet?: boolean;
  /** No celular, os botões vão para o lado: o palco é baixo e eles cobririam os pés. */
  aside?: boolean;
  /** Gira sozinho, com um botão para parar; sem 3D, fica só o desenho, sem aviso. */
  auto?: boolean;
  /** Mostra os movimentos para tocar (ADR-118). */
  moves?: boolean;
  /** A parte que a câmera mostra de perto (ADR-122). */
  view?: View;
  /** Chega com a entrada desta raridade, e um botão repete. Quem troca de roupa no palco entra de novo com a nova. */
  arrival?: Grade | null;
  /** Mudou: a entrada toca outra vez, mesmo que o corpo seja o mesmo (um efeito ou um pedestal novo). */
  cue?: string;
  /** Os botões de girar; sem eles, ainda dá para arrastar. */
  controls?: boolean;
  /** Já dá para ver quem chegou; sem 3D ou sem efeitos, avisa logo. */
  onArrive?: (() => void) | undefined;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage3D | null>(null);
  const spin = useRef<ReturnType<typeof createSpin> | null>(null);
  const greeted = useRef(!greet || arrival !== null);
  const [state, setState] = useState<'abrindo' | 'pronto' | 'sem-3d'>('abrindo');
  /** O que o corpo na tela está vestindo: as peças novas levam um instante para chegar. */
  const [worn, setWorn] = useState('');
  const [acts, setActs] = useState<readonly Move[]>([]);
  const [back, setBack] = useState(false);
  const [place] = useState<AuraPlace>(() => ({
    view: () => stage.current?.place.view() ?? STANDING,
    who: () => stage.current?.place.who() ?? null,
    power: () => stage.current?.place.power() ?? 1,
    arrival: () => stage.current?.place.arrival() ?? null,
  }));

  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    // Uma tela nova a cada montagem: a anterior é devolvida inteira ao aparelho.
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 size-full mask-intersect';
    let created: Stage3D;
    try {
      created = createStage(canvas);
    } catch {
      return undefined; // quem veste, logo abaixo, avisa que não há 3D
    }
    element.append(canvas);
    const motor = createSpin(created, setBack);
    stage.current = created;
    spin.current = motor;
    const fit = () => {
      if (element.clientWidth) created.resize(element.clientWidth, element.clientHeight);
    };
    fit();
    motor.show();
    const watcher = new ResizeObserver(fit);
    watcher.observe(element);
    return () => {
      watcher.disconnect();
      motor.stop();
      created.dispose();
      canvas.remove();
      stage.current = null;
      spin.current = null;
    };
  }, []);

  // Trocar só o efeito em volta não mexe no boneco.
  const key = JSON.stringify({ ...look, aura: null, stand: null });
  useEffect(() => {
    let current = true;
    const dressed =
      stage.current?.wear(JSON.parse(key) as CharacterLook) ??
      Promise.reject(new Error('aparelho sem 3D'));
    dressed.then(
      (known) => {
        if (!current || !known) return;
        setState('pronto');
        setWorn(key);
        setActs(known);
        if (!greeted.current) {
          greeted.current = true;
          if (motionAllowed()) spin.current?.go(FRONT + FULL);
        }
      },
      () => {
        // Já aberto, uma peça que não chegou deixa a anterior no lugar.
        if (!current) return;
        setState((now) => (now === 'abrindo' ? 'sem-3d' : now));
        setWorn(key);
      },
    );
    return () => {
      current = false;
    };
  }, [key]);

  useEffect(() => {
    if (state !== 'pronto') return;
    stage.current?.look(view, !motionAllowed());
  }, [state, view]);

  // Respira e balança sozinho, só na tela. O aparelho que não acompanha fica com o boneco parado, que
  // ainda gira com o dedo e acorda para tocar um movimento.
  const live = useLiveEffects();
  const alive = state === 'pronto' && live;
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => {
    const element = host.current;
    if (!alive || !element) return undefined;
    let frame = 0;
    let last = 0;
    let before = 0;
    let tired = false;
    let awake = 0;
    let lighter = false;
    let dressed = false;
    let rest = FULL_PACE;
    // Não acompanhou: primeiro sai a sombra e o contorno; depois, metade dos desenhos; por fim, fica parado.
    const pace = pacer(() => {
      if (!lighter) {
        lighter = true;
        stage.current?.lighten();
      } else if (rest === FULL_PACE) rest = HALF_PACE;
      else tired = true;
    });
    const step = (now: number) => {
      if (tired && now > awake) return;
      frame = requestAnimationFrame(step);
      if (before) pace(now - before);
      before = now;
      if (now - last < rest) return;
      last = now;
      stage.current?.live(now / 1000);
      const coming = stage.current?.arrival() ?? null;
      if (coming || dressed) dress(element, coming);
      dressed = coming !== null;
      // Durante a chegada, ninguém fica parado.
      if (coming) awake = now + ACT_TIME;
    };
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      before = 0;
      if (entry?.isIntersecting) frame = requestAnimationFrame(step);
    });
    watcher.observe(element);
    wake.current = () => {
      awake = performance.now() + ACT_TIME;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(step);
    };
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      wake.current = null;
    };
  }, [alive]);

  // A entrada toca quando o corpo está pronto e alguém está vendo.
  const enter = (grade: Grade) => {
    spin.current?.go(FRONT);
    stage.current?.enter(grade, performance.now() / 1000);
    wake.current?.();
  };
  const arrived = useRef(onArrive);
  useEffect(() => {
    arrived.current = onArrive;
  });
  /** A última chegada que já acabou; durante uma nova, os botões esperam. */
  const [seen, setSeen] = useState('');
  const coming = [worn, cue, arrival].join('|');
  const arriving = alive && arrival !== null && seen !== coming;
  useEffect(() => {
    if (state === 'abrindo') return undefined;
    if (!alive || !arrival) {
      arrived.current?.();
      return undefined;
    }
    if (worn !== key) return undefined;
    enter(arrival);
    const timer = window.setTimeout(
      () => {
        setSeen(coming);
        arrived.current?.();
      },
      (IMPACT[arrival] + 0.7) * 1000,
    );
    return () => {
      window.clearTimeout(timer);
    };
    // Só quando a roupa nova chega ao palco (`worn`), e não quando ela é pedida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, alive, arrival, cue, worn]);

  // Fora da tela não gira: o navegador já para sozinho quando a aba está escondida.
  const [paused, setPaused] = useState(false);
  const turning = auto && state === 'pronto' && live && !paused;
  useEffect(() => {
    const element = host.current;
    if (!turning || !element) return undefined;
    const watcher = new IntersectionObserver(([entry]) => {
      spin.current?.idle(entry?.isIntersecting ?? false);
    });
    watcher.observe(element);
    return () => {
      watcher.disconnect();
      spin.current?.idle(false);
    };
  }, [turning]);

  const hold = useRef<{ x: number; at: number; velocity: number } | null>(null);
  const ready = state === 'pronto';
  // Com o mascote em cena, os botões são os dele.
  const own = acts.filter(({ act }) => (PET_ACTS as readonly string[]).includes(act));
  const shown = view === 'mascote' && own.length > 0 ? own : acts;
  const letGo = () => {
    const held = hold.current;
    hold.current = null;
    // Parou o dedo antes de soltar: não sai girando.
    if (held && performance.now() - held.at < 80) spin.current?.release(held.velocity);
  };
  return (
    <div className={cn('relative isolate', className)}>
      {/* Quem vai chegar é surpresa até o 3D abrir; sem ele, fica a foto. */}
      {!ready && (state === 'sem-3d' || !arrival) && (
        <CharacterFigure look={look} effects={false} className="absolute inset-0" />
      )}
      <div
        ref={host}
        aria-hidden="true"
        data-3d={state}
        className={cn(
          // Mais larga que o boneco: asa e lança passam da caixa quando ele vira. O que passar dela também some sem corte.
          'absolute inset-y-0 -inset-x-[30%] touch-pan-y select-none mask-intersect',
          ready ? 'cursor-grab active:cursor-grabbing' : 'opacity-0',
          // De perto, o corpo passa da borda: ele some aos poucos, sem corte.
          isCloseUp(view)
            ? '[mask-image:linear-gradient(90deg,transparent,black_5%,black_95%,transparent),linear-gradient(black_80%,transparent)]'
            : '[mask-image:linear-gradient(90deg,transparent,black_5%,black_95%,transparent)]',
        )}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          hold.current = { x: event.clientX, at: performance.now(), velocity: 0 };
          spin.current?.grab();
        }}
        onPointerMove={(event) => {
          const held = hold.current;
          if (!held) return;
          const now = performance.now();
          const by = (event.clientX - held.x) * DRAG;
          const velocity = (by / Math.max(now - held.at, 1)) * 1000;
          hold.current = {
            x: event.clientX,
            at: now,
            velocity: held.velocity * 0.4 + velocity * 0.6,
          };
          spin.current?.drag(by);
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      />
      {ready && (
        <Aura
          look={look}
          place={place}
          close={isCloseUp(view)}
          entering={arrival !== null && live}
        />
      )}
      {moves && ready && live && (
        <div
          className={cn(
            'pointer-events-none absolute z-10 flex gap-1.5 transition-opacity duration-300',
            arriving && 'invisible opacity-0',
            // No criador a faixa de cima tem os botões de desfazer: os movimentos vão para o lado.
            aside
              ? 'top-1/2 right-full -mr-2 -translate-y-1/2 flex-col max-sm:hidden'
              : 'inset-x-0 top-0 flex-wrap justify-center',
          )}
        >
          {arrival && (
            <button
              type="button"
              className={cn(BUTTON, 'h-9 min-w-0 px-2.5')}
              onClick={() => {
                enter(arrival);
              }}
            >
              Entrada
            </button>
          )}
          {shown.map(({ act, label }) => (
            <button
              key={act}
              type="button"
              className={cn(BUTTON, 'h-9 min-w-0 px-2.5')}
              onClick={() => {
                stage.current?.play(act, performance.now() / 1000);
                wake.current?.();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 flex justify-center gap-2 transition-opacity duration-300',
          arriving && 'invisible opacity-0',
          // Girando sozinho, os botões ficam abaixo do pedestal, sem cobrir os pés.
          auto ? 'top-full mt-7' : 'bottom-0',
          aside && 'max-sm:inset-x-auto max-sm:left-full max-sm:flex-col',
        )}
      >
        {!controls ? null : state === 'sem-3d' ? (
          !auto && (
            <p className="rounded-lg bg-black/70 px-3 py-2 text-center text-sm">
              Não deu para abrir o 3D neste aparelho.
            </p>
          )
        ) : (
          <>
            <button
              type="button"
              aria-label="Girar para a esquerda"
              className={BUTTON}
              disabled={!ready}
              onClick={() => spin.current?.nudge(-1)}
            >
              <Arrow />
            </button>
            {auto && live ? (
              <button
                type="button"
                aria-label={paused ? 'Girar sozinho' : 'Parar de girar'}
                className={BUTTON}
                disabled={!ready}
                onClick={() => {
                  setPaused(!paused);
                }}
              >
                {paused ? 'Girar' : 'Parar'}
              </button>
            ) : (
              <button
                type="button"
                className={cn(BUTTON, aside ? 'sm:min-w-36' : 'min-w-36')}
                aria-label={back ? 'Ver a frente' : 'Ver as costas'}
                disabled={!ready}
                onClick={() => spin.current?.face(!back)}
              >
                {ready ? (
                  <>
                    <span className={cn(aside && 'max-sm:hidden')}>
                      {back ? 'Ver a frente' : 'Ver as costas'}
                    </span>
                    {aside && <span className="sm:hidden">{back ? 'Frente' : 'Costas'}</span>}
                  </>
                ) : (
                  'Abrindo…'
                )}
              </button>
            )}
            <button
              type="button"
              aria-label="Girar para a direita"
              className={BUTTON}
              disabled={!ready}
              onClick={() => spin.current?.nudge(1)}
            >
              <Arrow flip />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Arrow({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn('size-5', flip && '-scale-x-100')}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 12c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5" />
      <path d="m15 13-3.5 4 3.5 4" />
    </svg>
  );
}
