/**
 * Prateleira de caixas de jogos (Fase 11.1B), arte 100% própria em SVG: capas
 * inventadas e abstratas (formas e gradientes), sem títulos, logotipos ou marcas.
 * A maioria em estojo de PC; algumas, mais baixas, em formato de console, com
 * faixa neutra no topo. Luz âmbar por baixo da prateleira e um controle ao lado.
 */
type Art = 'sun' | 'peaks' | 'rings' | 'band' | 'grid' | 'moon';

interface Box {
  kind: 'pc' | 'console';
  art: Art;
  tilt?: number;
}

const BOXES: Box[] = [
  { kind: 'pc', art: 'sun' },
  { kind: 'pc', art: 'peaks' },
  { kind: 'console', art: 'band' },
  { kind: 'pc', art: 'rings' },
  { kind: 'console', art: 'grid' },
  { kind: 'pc', art: 'peaks', tilt: 7 },
];

const SIZE = { pc: { w: 54, h: 80 }, console: { w: 50, h: 66 } } as const;
const FLOOR = 196;
const GAMEPAD =
  'M4 0h12c2 0 3 1.5 3.6 4l1 4.2c.4 1.8-.6 3-2 3-1.1 0-1.8-.7-2.5-1.6-.6-.8-1.3-1.2-2.2-1.2H6.1c-.9 0-1.6.4-2.2 1.2C3.2 10.3 2.5 11 1.4 11c-1.4 0-2.4-1.2-2-3L.4 4C1 1.5 2 0 4 0Z';

/** Polígono fechado a partir de pares [x, y]. */
const poly = (...points: [number, number][]) =>
  `${points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')}Z`;

function CoverArt({ art, w, h, id }: { art: Art; w: number; h: number; id: string }) {
  const top = 12;
  const area = { x: 6, y: top, width: w - 9, height: h - top - 4 };
  const cx = area.x + area.width / 2;
  const base = area.y + area.height;
  return (
    <>
      <rect {...area} rx="1.5" fill={`url(#gs-art-${id})`} />
      {art === 'sun' && (
        <>
          <circle cx={cx} cy={area.y + area.height * 0.42} r={w * 0.2} fill="#f0a63a" />
          <rect x={area.x} y={base - 14} width={area.width} height="14" fill="#16161a" />
        </>
      )}
      {art === 'peaks' && (
        <>
          <path
            d={poly(
              [area.x, base],
              [cx - 6, area.y + 22],
              [cx + 4, base - 20],
              [cx + 12, area.y + 30],
              [area.x + area.width, base],
            )}
            fill="#2a2a31"
          />
          <path d={poly([area.x, base], [cx - 14, base - 26], [cx, base])} fill="#3a2a12" />
        </>
      )}
      {art === 'rings' && (
        <>
          {[18, 12, 6].map((r) => (
            <circle
              key={r}
              cx={cx}
              cy={area.y + area.height * 0.5}
              r={r}
              fill="none"
              stroke="#f0a63a"
              strokeOpacity={r / 24 + 0.3}
              strokeWidth="2"
            />
          ))}
        </>
      )}
      {art === 'moon' && (
        <>
          <circle cx={cx + 4} cy={area.y + area.height * 0.38} r={w * 0.22} fill="#e9d9b4" />
          <circle cx={cx + 9} cy={area.y + area.height * 0.34} r={w * 0.2} fill="#16161a" />
          <rect x={area.x} y={base - 10} width={area.width} height="10" fill="#101013" />
        </>
      )}
      {art === 'band' && (
        <path
          d={poly(
            [area.x, base - 8],
            [area.x + area.width, area.y + 10],
            [area.x + area.width, area.y + 26],
            [area.x, base],
          )}
          fill="#f0a63a"
          fillOpacity="0.85"
        />
      )}
      {art === 'grid' &&
        [0, 1, 2].flatMap((row) =>
          [0, 1, 2].map((col) => (
            <rect
              key={`${String(row)}-${String(col)}`}
              x={area.x + 4 + col * 13}
              y={area.y + 8 + row * 13}
              width="9"
              height="9"
              rx="1"
              fill="#f0a63a"
              fillOpacity={0.25 + ((row * 3 + col) % 4) * 0.2}
            />
          )),
        )}
    </>
  );
}

/** Posição x de cada caixa (6 de folga entre elas) e o fim da fileira, onde fica o controle. */
const LAYOUT = BOXES.reduce<{ xs: number[]; end: number }>(
  (acc, box) => ({
    xs: [...acc.xs, acc.end],
    end: acc.end + SIZE[box.kind].w + 6,
  }),
  { xs: [], end: 14 },
);

export function GameShelf() {
  return (
    <svg
      viewBox="0 0 440 250"
      aria-hidden="true"
      focusable="false"
      className="mx-auto h-auto w-full max-w-lg"
    >
      <defs>
        <radialGradient id="gs-glow" cx="50%" cy="0%" r="75%">
          <stop offset="0" stopColor="#f0a63a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f0a63a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gs-plank" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3a42" />
          <stop offset="1" stopColor="#1b1b20" />
        </linearGradient>
        <linearGradient id="gs-lift" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0a63a" stopOpacity="0" />
          <stop offset="1" stopColor="#f0a63a" stopOpacity="0.16" />
        </linearGradient>
        {BOXES.map((_, index) => (
          <linearGradient key={index} id={`gs-art-${String(index)}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={index % 2 ? '#3a2a12' : '#2a2a31'} />
            <stop offset="1" stopColor="#101013" />
          </linearGradient>
        ))}
      </defs>

      <ellipse cx="220" cy="226" rx="215" ry="26" fill="url(#gs-glow)" />
      <rect x="4" y={FLOOR + 4} width="432" height="10" rx="2" fill="url(#gs-plank)" />
      <rect x="10" y={FLOOR + 14} width="420" height="3" rx="1.5" fill="#f0a63a" opacity="0.75" />

      {BOXES.map((box, index) => {
        const { w, h } = SIZE[box.kind];
        const x = LAYOUT.xs[index] ?? 0;
        return (
          <g
            key={index}
            transform={`translate(${String(x)} ${String(FLOOR - h)})${
              box.tilt ? ` rotate(${String(box.tilt)} 0 ${String(h)})` : ''
            }`}
          >
            <rect width={w} height={h} rx="2.5" fill="#1b1b20" stroke="#3a3a42" />
            <rect width="4" height={h} rx="2" fill="#0d0d10" />
            <rect
              x="6"
              y="3"
              width={w - 9}
              height={box.kind === 'console' ? 7 : 5}
              rx="1"
              fill={box.kind === 'console' ? '#33404f' : '#4a4a52'}
            />
            <CoverArt art={box.art} w={w} h={h} id={String(index)} />
            <rect y={h - 26} width={w} height="26" fill="url(#gs-lift)" />
          </g>
        );
      })}

      <g
        transform={`translate(${String(LAYOUT.end + 12)} ${String(FLOOR - 26)}) rotate(-8 20 22) scale(1.9)`}
      >
        <path d={GAMEPAD} fill="#2a2a31" stroke="#f0a63a" strokeOpacity="0.7" strokeWidth="0.6" />
        <path d="M3.6 4.6h3.6v1.2H3.6zM4.8 3.4h1.2v3.6H4.8z" fill="#f0a63a" />
        <circle cx="14.6" cy="4.4" r=".85" fill="#f0a63a" />
        <circle cx="16.8" cy="6.3" r=".85" fill="#f0a63a" />
      </g>
    </svg>
  );
}
