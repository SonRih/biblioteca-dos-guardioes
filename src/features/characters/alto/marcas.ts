import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';

import type { MARKS, Value } from '../../../domain/characters/catalog';
import { BROW_SHAPES, type BrowName, type EyeShape, type MouthName } from './rosto';

/**
 * O que é desenhado na pele (ADR-122): marcas, barba por fazer, batom e pupilas. Tudo é traçado em medidas do modelo,
 * visto de frente, e vira uma camada fina por cima do rosto.
 */

export type MarkName = Value<typeof MARKS>;
/** O pedaço do rosto que o desenho cobre, de frente. */
const FIELD = { left: -0.2, right: 0.2, bottom: 2.56, top: 3.0 } as const;
const WIDE = 1024;
const HIGH = Math.round((WIDE * (FIELD.top - FIELD.bottom)) / (FIELD.right - FIELD.left));
const UNIT = WIDE / (FIELD.right - FIELD.left);

/** De que lugar da imagem um ponto do rosto tira a cor. */
export const faceUv = (x: number, y: number): [number, number] => [
  (x - FIELD.left) / (FIELD.right - FIELD.left),
  1 - (y - FIELD.bottom) / (FIELD.top - FIELD.bottom),
];

type Pen = CanvasRenderingContext2D;
type Spot = readonly [number, number];
/** Um desenho e a cor que ele segue; sem `tint`, traz as próprias cores. */
export interface Paint {
  draw: (pen: Pen) => void;
  tint?: 'marca' | 'cabelo';
}

/** Sorteio que sai sempre igual: a sarda não muda de lugar a cada abertura. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}
/** Uma linha macia pelos pontos, que engrossa no meio. */
function stroke(pen: Pen, spots: readonly Spot[], wide: number, taper = true) {
  const steps = 40;
  const at = (t: number): Spot => {
    const n = spots.length - 1;
    const i = Math.min(Math.floor(t * n), n - 1);
    const f = t * n - i;
    const p = (k: number) => spots[Math.min(Math.max(i + k, 0), n)] ?? [0, 0];
    const mix = (axis: 0 | 1) => {
      const [a, b, c, d] = [p(-1)[axis], p(0)[axis], p(1)[axis], p(2)[axis]];
      return (
        0.5 *
        (2 * b +
          (c - a) * f +
          (2 * a - 5 * b + 4 * c - d) * f * f +
          (3 * b - a - 3 * c + d) * f ** 3)
      );
    };
    return [mix(0), mix(1)];
  };
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps;
    const [a, b] = [at(i / steps), at((i + 1) / steps)];
    pen.lineWidth = wide * (taper ? 0.25 + 0.75 * Math.sin(Math.PI * t) : 1);
    pen.beginPath();
    pen.moveTo(...a);
    pen.lineTo(...b);
    pen.stroke();
  }
}
const shape = (pen: Pen, spots: readonly Spot[]) => {
  pen.beginPath();
  spots.forEach((spot, i) => {
    if (i) pen.lineTo(...spot);
    else pen.moveTo(...spot);
  });
  pen.closePath();
  pen.fill();
};
const dot = (pen: Pen, [x, y]: Spot, r: number, ry = r) => {
  pen.beginPath();
  pen.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  pen.fill();
};
const soft = (pen: Pen, [x, y]: Spot, r: number, color: string, alpha: number, ry = r) => {
  pen.save();
  pen.translate(x, y);
  pen.scale(1, ry / r);
  const glow = pen.createRadialGradient(0, 0, 0, 0, 0, r);
  const hex = (k: number) =>
    `${color}${Math.round(alpha * k * 255)
      .toString(16)
      .padStart(2, '0')}`;
  glow.addColorStop(0, hex(1));
  glow.addColorStop(0.5, hex(0.62));
  glow.addColorStop(1, hex(0));
  pen.fillStyle = glow;
  pen.fillRect(-r, -r, r * 2, r * 2);
  pen.restore();
};
const both = (draw: (side: 1 | -1) => void) => {
  draw(1);
  draw(-1);
};
const star = (pen: Pen, [x, y]: Spot, r: number, tips = 5, inner = 0.42) => {
  shape(
    pen,
    Array.from({ length: tips * 2 }, (_, i): Spot => {
      const a = (i * Math.PI) / tips;
      const k = i % 2 ? r * inner : r;
      return [x + Math.sin(a) * k, y + Math.cos(a) * k];
    }),
  );
};

/** Pontos de costura atravessando uma linha. */
function stitches(pen: Pen, spots: readonly Spot[], every: number, long: number) {
  for (let i = 0; i < spots.length - 1; i += 1) {
    const [a, b] = [spots[i] ?? [0, 0], spots[i + 1] ?? [0, 0]];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uy] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
    for (let d = every * 0.6; d < size; d += every) {
      const [x, y] = [a[0] + ux * d, a[1] + uy * d];
      pen.lineWidth = 0.0026;
      pen.beginPath();
      pen.moveTo(x - uy * long, y + ux * long);
      pen.lineTo(x + uy * long, y - ux * long);
      pen.stroke();
    }
  }
}

const SCAR = '#c9705f';
const scar = (pen: Pen, spots: readonly Spot[], wide = 0.006) => {
  pen.strokeStyle = '#8f4a44';
  stroke(pen, spots, wide * 1.5);
  pen.strokeStyle = SCAR;
  stroke(pen, spots, wide);
  pen.strokeStyle = '#ffd9cc';
  stroke(
    pen,
    spots.map(([x, y]) => [x + 0.0008, y + 0.0012]),
    wide * 0.35,
  );
};
const BLUSH = '#ef6a62';

const MARKED: Partial<Record<MarkName, Paint[]>> = {
  rubor: [
    {
      draw: (pen) => {
        both((s) => {
          soft(pen, [s * 0.103, 2.708], 0.044, BLUSH, 0.5, 0.026);
          pen.strokeStyle = 'rgba(200, 70, 70, 0.45)';
          for (const x of [0.09, 0.103, 0.116])
            stroke(
              pen,
              [
                [s * x, 2.713],
                [s * (x - 0.006), 2.702],
              ],
              0.0024,
            );
        });
      },
    },
  ],
  sardas: [
    {
      draw: (pen) => {
        const roll = dice(11);
        pen.fillStyle = 'rgba(150, 82, 48, 0.62)';
        for (let i = 0; i < 46; i += 1) {
          const x = (roll() * 2 - 1) * 0.125;
          const y = 2.717 + (roll() - 0.5) * 0.038 - Math.abs(x) * 0.05;
          dot(pen, [x, y], 0.0012 + roll() * 0.0016);
        }
      },
    },
  ],
  cicatriz: [
    {
      draw: (pen) => {
        scar(
          pen,
          [
            [-0.122, 2.745],
            [-0.104, 2.715],
            [-0.082, 2.682],
          ],
          0.0065,
        );
      },
    },
  ],
  curativo: [
    {
      draw: (pen) => {
        pen.save();
        pen.translate(-0.02, 2.722);
        pen.rotate(-0.12);
        pen.fillStyle = 'rgba(90, 50, 40, 0.25)';
        pen.beginPath();
        pen.roundRect(-0.0415, -0.0145, 0.083, 0.027, 0.011);
        pen.fill();
        pen.fillStyle = '#e8b98a';
        pen.beginPath();
        pen.roundRect(-0.041, -0.0125, 0.082, 0.025, 0.011);
        pen.fill();
        pen.fillStyle = '#f7ead8';
        pen.fillRect(-0.013, -0.0095, 0.026, 0.019);
        pen.fillStyle = 'rgba(160, 105, 70, 0.6)';
        for (const s of [1, -1])
          for (const x of [0.021, 0.029])
            for (const y of [-0.005, 0.005]) dot(pen, [s * x, y], 0.0012);
        pen.restore();
      },
    },
  ],
  pinta: [
    {
      draw: (pen) => {
        pen.fillStyle = '#3a211b';
        dot(pen, [0.062, 2.672], 0.0042);
      },
    },
  ],
  pintura: [
    {
      tint: 'marca',
      draw: (pen) => {
        pen.fillStyle = '#ffffff';
        both((s) => {
          for (const [y, long] of [
            [2.722, 0.062],
            [2.7, 0.05],
          ] as const)
            shape(pen, [
              [s * 0.062, y + 0.004],
              [s * (0.066 + long), y + 0.012],
              [s * (0.068 + long), y + 0.001],
              [s * 0.064, y - 0.0085],
            ]);
        });
      },
    },
  ],
  circuito: [
    {
      tint: 'marca',
      draw: (pen) => {
        pen.strokeStyle = '#ffffff';
        pen.fillStyle = '#ffffff';
        const lines: Spot[][] = [
          [
            [-0.16, 2.74],
            [-0.13, 2.74],
            [-0.115, 2.72],
            [-0.115, 2.66],
          ],
          [
            [-0.15, 2.7],
            [-0.135, 2.7],
            [-0.135, 2.665],
            [-0.1, 2.64],
          ],
          [
            [-0.1, 2.86],
            [-0.1, 2.885],
            [-0.07, 2.905],
            [-0.035, 2.905],
          ],
          [
            [-0.115, 2.69],
            [-0.09, 2.69],
            [-0.08, 2.7],
          ],
        ];
        pen.lineWidth = 0.0032;
        for (const line of lines) {
          pen.beginPath();
          line.forEach((spot, i) => {
            if (i) pen.lineTo(...spot);
            else pen.moveTo(...spot);
          });
          pen.stroke();
          dot(pen, line.at(-1) ?? [0, 0], 0.0052);
        }
      },
    },
  ],
  covinhas: [
    {
      draw: (pen) => {
        both((s) => {
          soft(pen, [s * 0.072, 2.68], 0.013, '#a85a50', 0.5);
          pen.strokeStyle = 'rgba(140, 66, 60, 0.75)';
          stroke(
            pen,
            [
              [s * 0.07, 2.69],
              [s * 0.076, 2.68],
              [s * 0.071, 2.67],
            ],
            0.0032,
          );
        });
      },
    },
  ],
  vitiligo: [
    {
      draw: (pen) => {
        pen.fillStyle = 'rgba(255, 238, 226, 0.92)';
        const patches: [Spot, number][] = [
          [[0.085, 2.77], 0.04],
          [[0.118, 2.735], 0.03],
          [[-0.045, 2.66], 0.028],
          [[-0.02, 2.632], 0.024],
          [[-0.11, 2.86], 0.03],
          [[-0.08, 2.885], 0.022],
        ];
        const roll = dice(5);
        for (const [[x, y], r] of patches)
          shape(
            pen,
            Array.from({ length: 16 }, (_, i): Spot => {
              const a = (i / 16) * Math.PI * 2;
              const k = r * (0.75 + roll() * 0.45);
              return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.85];
            }),
          );
      },
    },
  ],
  olheiras: [
    {
      draw: (pen) => {
        both((s) => {
          soft(pen, [s * 0.076, 2.738], 0.036, '#6a4a6a', 0.55, 0.013);
          pen.strokeStyle = 'rgba(96, 60, 90, 0.6)';
          stroke(
            pen,
            [
              [s * 0.05, 2.74],
              [s * 0.076, 2.73],
              [s * 0.102, 2.738],
            ],
            0.003,
          );
        });
      },
    },
  ],
  tatuagem: [
    {
      tint: 'marca',
      draw: (pen) => {
        pen.strokeStyle = '#ffffff';
        pen.fillStyle = '#ffffff';
        // Uma lâmina que contorna o olho e desce em pontas pela bochecha.
        for (const [spots, wide] of [
          [
            [
              [0.05, 2.872],
              [0.09, 2.866],
              [0.122, 2.838],
              [0.13, 2.79],
            ],
            0.0095,
          ],
          [
            [
              [0.13, 2.79],
              [0.126, 2.75],
              [0.108, 2.72],
              [0.082, 2.7],
            ],
            0.0105,
          ],
          [
            [
              [0.122, 2.742],
              [0.112, 2.706],
              [0.094, 2.676],
            ],
            0.0075,
          ],
          [
            [
              [0.108, 2.72],
              [0.09, 2.715],
              [0.062, 2.722],
            ],
            0.006,
          ],
          [
            [
              [0.068, 2.884],
              [0.086, 2.898],
              [0.094, 2.92],
            ],
            0.006,
          ],
        ] as [Spot[], number][])
          stroke(pen, spots, wide);
        dot(pen, [0.05, 2.712], 0.0036);
        dot(pen, [0.038, 2.706], 0.0024);
      },
    },
  ],
  estrelinhas: [
    {
      tint: 'marca',
      draw: (pen) => {
        pen.fillStyle = '#ffffff';
        both((s) => {
          star(pen, [s * 0.112, 2.72], 0.0115);
          star(pen, [s * 0.088, 2.706], 0.0075);
          star(pen, [s * 0.13, 2.7], 0.006);
        });
      },
    },
  ],
  garras: [
    {
      draw: (pen) => {
        for (const d of [0, 0.022, 0.044])
          scar(
            pen,
            [
              [0.05 + d, 2.755 + d * 0.1],
              [0.066 + d, 2.71],
              [0.07 + d, 2.662 + d * 0.3],
            ],
            0.0062,
          );
      },
    },
  ],
  olho: [
    {
      draw: (pen) => {
        scar(
          pen,
          [
            [0.066, 2.862],
            [0.076, 2.82],
            [0.08, 2.76],
            [0.09, 2.702],
          ],
          0.007,
        );
      },
    },
  ],
  queixo: [
    {
      draw: (pen) => {
        scar(
          pen,
          [
            [0.012, 2.642],
            [0.022, 2.626],
            [0.03, 2.608],
          ],
          0.006,
        );
      },
    },
  ],
  raio: [
    {
      tint: 'marca',
      draw: (pen) => {
        pen.fillStyle = '#ffffff';
        shape(pen, [
          [0.066, 2.922],
          [0.04, 2.888],
          [0.054, 2.888],
          [0.036, 2.852],
          [0.082, 2.898],
          [0.066, 2.898],
          [0.082, 2.922],
        ]);
      },
    },
  ],
  remendo: [
    {
      draw: (pen) => {
        const line: Spot[] = [
          [-0.05, 2.668],
          [-0.078, 2.674],
          [-0.108, 2.692],
          [-0.128, 2.718],
        ];
        pen.strokeStyle = '#5a2f38';
        stroke(pen, line, 0.0036, false);
        stitches(pen, line, 0.0125, 0.0075);
      },
    },
  ],
};

/** Barba por fazer: fios curtos e uma sombra, no desenho da barba. */
const STUBBLE: Paint = {
  tint: 'cabelo',
  draw: (pen) => {
    const inside = (x: number, y: number) => {
      const jaw = 2.6 + 1.9 * x * x;
      const top = 2.655 + 3.6 * Math.max(Math.abs(x) - 0.05, 0) ** 1.1;
      const beard =
        y > jaw - 0.02 && y < Math.min(top, 2.76) && Math.abs(x) > 0.02 + (y - 2.66) * 0.6;
      const chin = y < 2.652 && Math.abs(x) < 0.07;
      const lip = Math.abs(x) < 0.044 && y > 2.681 && y < 2.694;
      return beard || chin || lip;
    };
    const roll = dice(23);
    pen.lineCap = 'round';
    for (let i = 0; i < 9000; i += 1) {
      const [x, y] = [(roll() * 2 - 1) * 0.16, 2.575 + roll() * 0.19];
      if (!inside(x, y)) continue;
      pen.strokeStyle = `rgba(255, 255, 255, ${(0.22 + roll() * 0.32).toFixed(2)})`;
      pen.lineWidth = 0.0011;
      const a = x * 5 + (roll() - 0.5) * 0.7;
      const long = 0.0022 + roll() * 0.0024;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.sin(a) * long, y - Math.cos(a) * long);
      pen.stroke();
    }
  },
};
const LIPS: Partial<Record<MouthName, Paint>> = {
  batom: {
    draw: (pen) => {
      pen.fillStyle = 'rgba(196, 38, 66, 0.88)';
      pen.beginPath();
      pen.moveTo(-0.037, 2.669);
      pen.quadraticCurveTo(-0.013, 2.681, 0, 2.6755);
      pen.quadraticCurveTo(0.013, 2.681, 0.037, 2.669);
      pen.quadraticCurveTo(0, 2.6475, -0.037, 2.669);
      pen.fill();
      soft(pen, [0.006, 2.6575], 0.011, '#ffd0d8', 0.6, 0.004);
      pen.strokeStyle = 'rgba(110, 16, 34, 0.9)';
      stroke(
        pen,
        [
          [-0.036, 2.669],
          [0, 2.6655],
          [0.036, 2.669],
        ],
        0.0026,
      );
    },
  },
  gatinho: {
    draw: (pen) => {
      pen.strokeStyle = '#7a3a36';
      stroke(
        pen,
        [
          [-0.03, 2.675],
          [-0.016, 2.661],
          [0, 2.671],
        ],
        0.004,
        false,
      );
      stroke(
        pen,
        [
          [0.03, 2.675],
          [0.016, 2.661],
          [0, 2.671],
        ],
        0.004,
        false,
      );
    },
  },
};

export function facePaints(mark: MarkName, mouth: MouthName, stubble: boolean): Paint[] {
  return [
    ...(MARKED[mark] ?? []),
    ...(stubble ? [STUBBLE] : []),
    ...(LIPS[mouth] ? [LIPS[mouth]] : []),
  ];
}

/** As sobrancelhas: uma pincelada com fios, na cor do cabelo. */
export function browPaint(name: BrowName): Paint {
  const { line, thick, uneven = 0, cut, joined } = BROW_SHAPES[name];
  return {
    tint: 'cabelo',
    draw: (pen) => {
      const roll = dice(31);
      const [a, b, c] = line;
      const at = (t: number): Spot => {
        // Uma curva que passa pelos três pontos.
        const m = (axis: 0 | 1) => 2 * b[axis] - (a[axis] + c[axis]) / 2;
        const mix = (axis: 0 | 1) =>
          (1 - t) ** 2 * a[axis] + 2 * t * (1 - t) * m(axis) + t * t * c[axis];
        return [mix(0), mix(1)];
      };
      const wide = (t: number) =>
        t < 0.5
          ? thick[0] + (thick[1] - thick[0]) * t * 2
          : thick[1] + (thick[2] - thick[1]) * (t * 2 - 1) ** 1.4;
      both((s) => {
        const lift = uneven * (s > 0 ? 1 : -0.35);
        pen.fillStyle = 'rgba(255, 255, 255, 0.92)';
        const steps = Array.from({ length: 25 }, (_, i) => i / 24);
        shape(pen, [
          ...steps.map((t): Spot => [s * at(t)[0], at(t)[1] + wide(t) * 0.55 + lift]),
          ...steps.toReversed().map((t): Spot => [s * at(t)[0], at(t)[1] - wide(t) * 0.45 + lift]),
        ]);
        pen.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        for (let i = 0; i < 46; i += 1) {
          const t = roll() * 0.94;
          const [x, y] = at(t);
          const w = wide(t);
          const long = w * (0.75 + roll() * 0.5);
          pen.lineWidth = 0.0013;
          pen.beginPath();
          pen.moveTo(s * x, y + lift - w * 0.35);
          pen.lineTo(
            s * (x + long * (0.25 + t * 0.9)),
            y + lift - w * 0.35 + long * (1 - t * 0.55),
          );
          pen.stroke();
        }
        if (cut) {
          pen.globalCompositeOperation = 'destination-out';
          pen.lineWidth = 0.0055;
          pen.beginPath();
          pen.moveTo(s * 0.0935, 2.8);
          pen.lineTo(s * 0.102, 2.85);
          pen.stroke();
          pen.globalCompositeOperation = 'source-over';
        }
      });
      if (joined) {
        pen.fillStyle = 'rgba(255, 255, 255, 0.8)';
        shape(pen, [
          [-0.024, 2.815],
          [0.024, 2.815],
          [0.02, 2.804],
          [-0.02, 2.804],
        ]);
      }
    },
  };
}

/** O brilho do olho: um reflexo grande em cima e um pequeno do outro lado. */
export const GLINT: Paint = {
  draw: (pen) => {
    both((s) => {
      const [x, y] = [s * 0.0735, 2.772];
      pen.fillStyle = 'rgba(255, 255, 255, 0.96)';
      dot(pen, [x - 0.0085, y + 0.0095], 0.0062, 0.0072);
      pen.fillStyle = 'rgba(255, 255, 255, 0.8)';
      dot(pen, [x + 0.009, y - 0.0095], 0.0034);
    });
  },
};

/** Uma pupila especial, no meio de cada olho. */
export function pupilPaint(pupil: NonNullable<EyeShape['pupil']>): Paint {
  return {
    draw: (pen) => {
      both((s) => {
        const [x, y] = [s * 0.0735, 2.772];
        pen.fillStyle = 'rgba(12, 8, 18, 0.95)';
        if (pupil === 'fenda') {
          pen.beginPath();
          pen.ellipse(x, y, 0.0042, 0.019, 0, 0, Math.PI * 2);
          pen.fill();
          return;
        }
        dot(pen, [x, y], 0.0135);
        pen.fillStyle = pupil === 'estrela' ? '#ffe27a' : '#ff5a86';
        if (pupil === 'estrela') star(pen, [x, y], 0.0135, 5, 0.45);
        else {
          pen.beginPath();
          pen.moveTo(x, y - 0.011);
          pen.bezierCurveTo(x - 0.019, y + 0.002, x - 0.009, y + 0.015, x, y + 0.0055);
          pen.bezierCurveTo(x + 0.009, y + 0.015, x + 0.019, y + 0.002, x, y - 0.011);
          pen.fill();
        }
      });
    },
  };
}

/** Desenha e entrega a textura, com as medidas do modelo no lugar de pontos de tela. */
export function paintTexture({ draw }: Paint): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.setTransform(UNIT, 0, 0, -UNIT, -FIELD.left * UNIT, FIELD.top * UNIT);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    draw(pen);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  return texture;
}
