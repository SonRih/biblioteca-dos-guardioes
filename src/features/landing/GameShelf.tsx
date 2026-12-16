/**
 * Prateleira de caixas de jogos (Fase 11.1B, ampliada na 12A), arte 100% própria em SVG:
 * capas inventadas e abstratas (formas e gradientes), sem títulos, logotipos ou marcas.
 * Duas prateleiras: a maioria em estojo de PC, algumas mais baixas em formato de console
 * (faixa neutra no topo). Lombada visível, sombra, reflexo no tampo e luz âmbar por baixo.
 */
type Art =
  'sun' | 'peaks' | 'rings' | 'band' | 'grid' | 'moon' | 'waves' | 'diamond' | 'stripes' | 'hex';

interface Box {
  kind: 'pc' | 'console';
  art: Art;
  /** Cor de destaque da capa (paleta preto/grafite/âmbar, com variações discretas). */
  tone: string;
  tilt?: number;
}

const AMBER = '#f0a63a';
const BRONZE = '#b8742a';
const CREAM = '#e9d9b4';
const STEEL = '#7f8fa3';
const EMBER = '#d9552b';

const SHELVES: Box[][] = [
  [
    { kind: 'pc', art: 'sun', tone: AMBER },
    { kind: 'pc', art: 'peaks', tone: CREAM },
    { kind: 'console', art: 'band', tone: AMBER },
    { kind: 'pc', art: 'rings', tone: BRONZE },
    { kind: 'pc', art: 'diamond', tone: STEEL },
  ],
  [
    { kind: 'console', art: 'grid', tone: AMBER },
    { kind: 'pc', art: 'moon', tone: CREAM },
    { kind: 'pc', art: 'waves', tone: AMBER },
    { kind: 'pc', art: 'hex', tone: EMBER, tilt: 6 },
  ],
];

const SIZE = { pc: { w: 84, h: 124 }, console: { w: 78, h: 102 } } as const;
const SPINE = 9;
const GAP = 10;
const START = 22;
const FLOORS = [196, 388] as const;
const GAMEPAD =
  'M4 0h12c2 0 3 1.5 3.6 4l1 4.2c.4 1.8-.6 3-2 3-1.1 0-1.8-.7-2.5-1.6-.6-.8-1.3-1.2-2.2-1.2H6.1c-.9 0-1.6.4-2.2 1.2C3.2 10.3 2.5 11 1.4 11c-1.4 0-2.4-1.2-2-3L.4 4C1 1.5 2 0 4 0Z';

/** Polígono fechado a partir de pares [x, y]. */
const poly = (...points: [number, number][]) =>
  `${points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')}Z`;

function CoverArt({
  art,
  tone,
  x,
  y,
  w,
  h,
}: {
  art: Art;
  tone: string;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const cx = x + w / 2;
  const cy = y + h * 0.46;
  const base = y + h;
  switch (art) {
    case 'sun':
      return (
        <>
          <circle cx={cx} cy={cy - 4} r={w * 0.2} fill={tone} />
          <rect x={x} y={base - h * 0.22} width={w} height={h * 0.22} fill="#101013" />
          <rect x={x} y={base - h * 0.22} width={w} height="2" fill={tone} opacity="0.6" />
        </>
      );
    case 'peaks':
      return (
        <>
          <path
            d={poly(
              [x, base],
              [x + w * 0.3, y + h * 0.28],
              [x + w * 0.5, base - h * 0.34],
              [x + w * 0.7, y + h * 0.4],
              [x + w, base],
            )}
            fill="#2a2a31"
          />
          <path
            d={poly([x, base], [x + w * 0.28, base - h * 0.4], [x + w * 0.55, base])}
            fill={tone}
            fillOpacity="0.55"
          />
        </>
      );
    case 'rings':
      return (
        <>
          {[0.34, 0.24, 0.14].map((k) => (
            <circle
              key={k}
              cx={cx}
              cy={cy}
              r={w * k}
              fill="none"
              stroke={tone}
              strokeOpacity={k + 0.4}
              strokeWidth="3"
            />
          ))}
          <circle cx={cx} cy={cy} r={w * 0.05} fill={tone} />
        </>
      );
    case 'band':
      return (
        <path
          d={poly(
            [x, base - h * 0.15],
            [x + w, y + h * 0.1],
            [x + w, y + h * 0.36],
            [x, base - h * 0.02],
          )}
          fill={tone}
          fillOpacity="0.85"
        />
      );
    case 'grid':
      return (
        <>
          {[0, 1, 2].flatMap((row) =>
            [0, 1, 2].map((col) => (
              <rect
                key={`${String(row)}-${String(col)}`}
                x={x + w * 0.12 + col * w * 0.28}
                y={y + h * 0.14 + row * h * 0.26}
                width={w * 0.22}
                height={h * 0.2}
                rx="2"
                fill={tone}
                fillOpacity={0.25 + ((row * 3 + col) % 4) * 0.2}
              />
            )),
          )}
        </>
      );
    case 'moon':
      return (
        <>
          <circle cx={cx + 4} cy={cy - 6} r={w * 0.26} fill={tone} />
          <circle cx={cx + 14} cy={cy - 12} r={w * 0.24} fill="#16161a" />
          <rect x={x} y={base - h * 0.16} width={w} height={h * 0.16} fill="#0d0d10" />
        </>
      );
    case 'waves':
      return (
        <>
          {[0.3, 0.45, 0.6, 0.75].map((k) => (
            <path
              key={k}
              d={`M${x.toFixed(1)} ${(y + h * k).toFixed(1)} q${(w / 4).toFixed(1)} -10 ${(w / 2).toFixed(1)} 0 t${(w / 2).toFixed(1)} 0`}
              fill="none"
              stroke={tone}
              strokeOpacity={0.9 - k * 0.5}
              strokeWidth="3"
            />
          ))}
        </>
      );
    case 'diamond':
      return (
        <>
          <path
            d={poly(
              [cx, y + h * 0.16],
              [x + w * 0.82, cy],
              [cx, base - h * 0.2],
              [x + w * 0.18, cy],
            )}
            fill={tone}
            fillOpacity="0.7"
          />
          <path
            d={poly(
              [cx, y + h * 0.3],
              [x + w * 0.66, cy],
              [cx, base - h * 0.34],
              [x + w * 0.34, cy],
            )}
            fill="#16161a"
          />
        </>
      );
    case 'stripes':
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={x}
              y={y + h * 0.14 + i * h * 0.17}
              width={w * (0.9 - i * 0.12)}
              height={h * 0.07}
              fill={tone}
              fillOpacity={0.9 - i * 0.14}
            />
          ))}
        </>
      );
    case 'hex':
      return (
        <>
          {[
            [cx, cy - 10, 0.22],
            [cx - w * 0.2, cy + h * 0.12, 0.16],
            [cx + w * 0.2, cy + h * 0.12, 0.16],
          ].map(([hx, hy, k], i) => {
            const r = w * (k ?? 0.2);
            const a = Math.PI / 3;
            const points = Array.from({ length: 6 }, (_, j): [number, number] => [
              (hx ?? 0) + r * Math.cos(a * j + a / 2),
              (hy ?? 0) + r * Math.sin(a * j + a / 2),
            ]);
            return <path key={i} d={poly(...points)} fill={tone} fillOpacity={0.9 - i * 0.2} />;
          })}
        </>
      );
  }
}

/** Posição x de cada caixa de uma prateleira e onde a fileira termina. */
function layout(boxes: Box[]) {
  return boxes.reduce<{ xs: number[]; end: number }>(
    (acc, box) => ({
      xs: [...acc.xs, acc.end],
      end: acc.end + SPINE + SIZE[box.kind].w + GAP,
    }),
    { xs: [], end: START },
  );
}

function GameBox({ box, id }: { box: Box; id: string }) {
  const { w, h } = SIZE[box.kind];
  const artX = 10;
  const artY = box.kind === 'console' ? 22 : 18;
  const artW = w - 18;
  const artH = h - artY - 10;
  return (
    <>
      {/* lombada: a caixa vista levemente de lado */}
      <path
        d={poly([0, 0], [-SPINE, 5], [-SPINE, h + 5], [0, h])}
        fill="#0d0d10"
        stroke="#2a2a31"
      />
      <rect x={-SPINE} y="5" width="2" height={h} fill={box.tone} opacity="0.5" />
      <rect width={w} height={h} rx="3" fill="#1b1b20" stroke="#3a3a42" />
      <rect
        x="8"
        y="6"
        width={w - 16}
        height={box.kind === 'console' ? 11 : 7}
        rx="1.5"
        fill={box.kind === 'console' ? '#33404f' : '#4a4a52'}
      />
      <rect x={artX} y={artY} width={artW} height={artH} rx="2" fill={`url(#gs-art-${id})`} />
      <svg x={artX} y={artY} width={artW} height={artH} overflow="hidden">
        <CoverArt art={box.art} tone={box.tone} x={0} y={0} w={artW} h={artH} />
      </svg>
      {/* reflexo de luz no plástico + luz âmbar subindo da prateleira */}
      <path
        d={poly([w * 0.58, 0], [w, 0], [w, h * 0.5], [w * 0.3, h])}
        fill="#fff"
        opacity="0.035"
      />
      <rect y={h - 34} width={w} height="34" rx="3" fill="url(#gs-lift)" />
    </>
  );
}

export function GameShelf() {
  return (
    <svg
      viewBox="0 0 560 450"
      aria-hidden="true"
      focusable="false"
      className="mx-auto h-auto w-full max-w-xl"
    >
      <defs>
        <radialGradient id="gs-glow" cx="50%" cy="0%" r="80%">
          <stop offset="0" stopColor={AMBER} stopOpacity="0.7" />
          <stop offset="1" stopColor={AMBER} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gs-plank" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4a52" />
          <stop offset="1" stopColor="#1b1b20" />
        </linearGradient>
        <linearGradient id="gs-lift" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={AMBER} stopOpacity="0" />
          <stop offset="1" stopColor={AMBER} stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id="gs-reflect" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {SHELVES.flatMap((boxes, shelf) =>
          boxes.map((_, index) => (
            <linearGradient
              key={`${String(shelf)}-${String(index)}`}
              id={`gs-art-${String(shelf)}-${String(index)}`}
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <stop offset="0" stopColor={(shelf + index) % 2 ? '#3a2a12' : '#2a2a31'} />
              <stop offset="1" stopColor="#0d0d10" />
            </linearGradient>
          )),
        )}
      </defs>

      {SHELVES.map((boxes, shelf) => {
        const floor = FLOORS[shelf] ?? 196;
        const { xs, end } = layout(boxes);
        return (
          <g key={shelf}>
            {/* luz âmbar por baixo e sombra projetada na parede */}
            <ellipse cx="280" cy={floor + 38} rx="272" ry="30" fill="url(#gs-glow)" />
            <rect x="14" y={floor - 4} width="532" height="6" fill="#000" opacity="0.35" />
            {boxes.map((box, index) => {
              const { h } = SIZE[box.kind];
              const x = (xs[index] ?? 0) + SPINE;
              return (
                <g
                  key={index}
                  transform={`translate(${String(x)} ${String(floor - h)})${
                    box.tilt ? ` rotate(${String(box.tilt)} 0 ${String(h)})` : ''
                  }`}
                >
                  <GameBox box={box} id={`${String(shelf)}-${String(index)}`} />
                  {/* reflexo no tampo da prateleira */}
                  <rect y={h + 2} width={SIZE[box.kind].w} height="14" fill="url(#gs-reflect)" />
                </g>
              );
            })}
            {/* controle apoiado ao lado, na segunda prateleira */}
            {shelf === 1 && (
              <g
                transform={`translate(${String(end + 14)} ${String(floor - 46)}) rotate(-10 30 30) scale(2.5)`}
              >
                <path
                  d={GAMEPAD}
                  fill="#2a2a31"
                  stroke={AMBER}
                  strokeOpacity="0.8"
                  strokeWidth="0.4"
                />
                <path d="M3.6 4.6h3.6v1.2H3.6zM4.8 3.4h1.2v3.6H4.8z" fill={AMBER} />
                <circle cx="14.6" cy="4.4" r=".85" fill={AMBER} />
                <circle cx="16.8" cy="6.3" r=".85" fill={AMBER} />
              </g>
            )}
            <rect x="4" y={floor} width="552" height="14" rx="3" fill="url(#gs-plank)" />
            <rect x="4" y={floor} width="552" height="2" rx="1" fill="#fff" opacity="0.12" />
            <rect x="12" y={floor + 14} width="536" height="4" rx="2" fill={AMBER} opacity="0.85" />
          </g>
        );
      })}
    </svg>
  );
}
