/** As peças em 3D dos efeitos, montadas por conta: engrenagem, dado, lâmina, cristal, peixe, cubo, carta e avião. */
export type Mesh =
  | 'engrenagem'
  | 'roda'
  | 'pinhao'
  | 'dado'
  | 'lamina'
  | 'cristal'
  | 'peixe'
  | 'cubo'
  | 'carta'
  | 'aviao'
  | 'esfera'
  | 'tambor'
  | 'morcego'
  | 'tubo'
  | 'brasao';
/** `quadro`: um retângulo por cópia. `fita`: uma tira de passos por cópia. */
export type Geometry = Mesh | 'quadro' | 'fita';

type Point = readonly [number, number, number];
type Spot = readonly [number, number];
const TAU = Math.PI * 2;

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Point): Point => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};

/** Junta triângulos soltos: posição, normal e a coordenada da pintura. */
function builder() {
  const data: number[] = [];
  const corner = (point: Point, normal: Point, spot: Spot) =>
    data.push(...point, ...normal, ...spot);
  const face = (points: readonly Point[], spots?: readonly Spot[], normals?: readonly Point[]) => {
    const [a, b, c] = points;
    if (!a || !b || !c) return;
    const flat = unit(cross(minus(b, a), minus(c, a)));
    for (let i = 1; i + 1 < points.length; i += 1)
      for (const at of [0, i, i + 1])
        corner(points[at] ?? a, normals?.[at] ?? flat, spots?.[at] ?? [0, 0]);
  };
  return { data, face };
}

/** Roda de dentes com furo e raios. */
function gear(
  teeth: number,
  { rim, hub, spokes, thick }: { rim: number; hub: number; spokes: number; thick: number },
) {
  const { data, face } = builder();
  const outline: { angle: number; out: number }[] = [];
  const deep = 2.3 / teeth;
  for (let tooth = 0; tooth < teeth; tooth += 1)
    for (const [part, out] of [
      [0.02, 1 - deep],
      [0.2, 1 - deep],
      [0.32, 1],
      [0.64, 1],
      [0.76, 1 - deep],
      [0.94, 1 - deep],
    ] as const)
      outline.push({ angle: ((tooth + part) / teeth) * TAU, out });
  const at = (angle: number, radius: number, z: number): Point => [
    Math.cos(angle) * radius,
    Math.sin(angle) * radius,
    z,
  ];
  outline.forEach(({ angle, out }, index) => {
    const next = outline[(index + 1) % outline.length];
    if (!next) return;
    const to = next.angle < angle ? next.angle + TAU : next.angle;
    for (const z of [thick, -thick]) {
      const ring = [at(angle, rim, z), at(angle, out, z), at(to, next.out, z), at(to, rim, z)];
      face(z > 0 ? ring : ring.reverse());
    }
    face([
      at(angle, out, thick),
      at(angle, out, -thick),
      at(to, next.out, -thick),
      at(to, next.out, thick),
    ]);
    face([at(to, rim, thick), at(to, rim, -thick), at(angle, rim, -thick), at(angle, rim, thick)]);
  });
  const round = 40;
  for (let step = 0; step < round; step += 1) {
    const [a, b] = [(step / round) * TAU, ((step + 1) / round) * TAU];
    for (const z of [thick * 1.5, -thick * 1.5]) {
      const ring = [at(a, hub * 0.45, z), at(a, hub, z), at(b, hub, z), at(b, hub * 0.45, z)];
      face(z > 0 ? ring : ring.reverse());
    }
    face([
      at(a, hub, thick * 1.5),
      at(a, hub, -thick * 1.5),
      at(b, hub, -thick * 1.5),
      at(b, hub, thick * 1.5),
    ]);
    face([
      at(b, hub * 0.45, thick * 1.5),
      at(b, hub * 0.45, -thick * 1.5),
      at(a, hub * 0.45, -thick * 1.5),
      at(a, hub * 0.45, thick * 1.5),
    ]);
  }
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const angle = (spoke / spokes) * TAU + 0.2;
    const [wide, thin] = [0.075, 0.055];
    const side = (radius: number, half: number, way: number, z: number): Point => [
      Math.cos(angle) * radius - Math.sin(angle) * half * way,
      Math.sin(angle) * radius + Math.cos(angle) * half * way,
      z,
    ];
    for (const z of [thick * 0.7, -thick * 0.7]) {
      const bar = [
        side(hub * 0.9, wide, -1, z),
        side(rim * 1.02, thin, -1, z),
        side(rim * 1.02, thin, 1, z),
        side(hub * 0.9, wide, 1, z),
      ];
      face(z > 0 ? bar : bar.reverse());
    }
    for (const way of [1, -1]) {
      const z = thick * 0.7;
      const edge = [
        side(hub * 0.9, wide, way, z),
        side(rim * 1.02, thin, way, z),
        side(rim * 1.02, thin, way, -z),
        side(hub * 0.9, wide, way, -z),
      ];
      face(way > 0 ? edge.reverse() : edge);
    }
  }
  return data;
}

/** Dado de vinte lados, cada face com o próprio lugar na pintura. */
function die() {
  const { data, face } = builder();
  const g = (1 + Math.sqrt(5)) / 2;
  const tops = (
    [
      [-1, g, 0],
      [1, g, 0],
      [-1, -g, 0],
      [1, -g, 0],
      [0, -1, g],
      [0, 1, g],
      [0, -1, -g],
      [0, 1, -g],
      [g, 0, -1],
      [g, 0, 1],
      [-g, 0, -1],
      [-g, 0, 1],
    ] as const
  ).map(unit);
  const sides = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  sides.forEach((side, index) => {
    const [column, row] = [index % 5, Math.floor(index / 5)];
    const spot = (x: number, y: number): Spot => [(column + x) / 5, (row + y) / 4];
    face(
      side.map((top) => tops[top] ?? [0, 0, 0]),
      [spot(0.5, 0.96), spot(0.06, 0.12), spot(0.94, 0.12)],
    );
  });
  return data;
}

/** Uma espada em pé, com a ponta para baixo: a lâmina tem o fio dos dois lados e engrossa um pouco antes da ponta. */
function blade() {
  const { data, face } = builder();
  const cut = [
    [0, 0],
    [0.05, 0.022],
    [0.14, 0.044],
    [0.26, 0.058],
    [0.42, 0.06],
    [0.7, 0.052],
    [0.93, 0.056],
    [1.0, 0.07],
  ] as const;
  cut.slice(1).forEach(([high, wide], index) => {
    const [low, thin] = cut[index] ?? [0, 0];
    for (const z of [1, -1])
      for (const x of [1, -1]) {
        const points: Point[] = [
          [0, low, z * thin * 0.26],
          [x * thin, low, 0],
          [x * wide, high, 0],
          [0, high, z * wide * 0.26],
        ];
        const spots: Spot[] = [
          [0, low],
          [1, low],
          [1, high],
          [0, high],
        ];
        if (z * x > 0) face(points, spots);
        else face([...points].reverse(), [...spots].reverse());
      }
  });
  /** Uma barra de seção quadrada, reta ou curva, que afina até a outra ponta. */
  const bar = (from: Point, to: Point, thick: number, thin: number, mark: number) => {
    const way = unit(minus(to, from));
    const flat: Point = [-way[1], way[0], 0];
    const at = ([x, y, z]: Point, size: number, a: number, b: number): Point => [
      x + flat[0] * size * a,
      y + flat[1] * size * a,
      z + size * b,
    ];
    const spots: Spot[] = [
      [mark, 1.1],
      [mark, 1.1],
      [mark, 1.1],
      [mark, 1.1],
    ];
    for (const [a, b, c, d] of [
      [-1, 1, 1, 1],
      [1, 1, 1, -1],
      [1, -1, -1, -1],
      [-1, -1, -1, 1],
    ] as const)
      face(
        [
          at(from, thick, a, b),
          at(to, thin, a, b),
          at(to, thin, c, d),
          at(from, thick, c, d),
        ].reverse(),
        spots,
      );
  };
  for (const x of [1, -1]) {
    bar([0, 1.03, 0], [x * 0.09, 1.02, 0], 0.028, 0.022, 0.5);
    bar([x * 0.085, 1.02, 0], [x * 0.17, 0.95, 0], 0.022, 0.006, 0.8);
  }
  bar([0, 1.04, 0], [0, 1.24, 0], 0.019, 0.016, 0.2);
  bar([0, 1.23, 0], [0, 1.29, 0], 0.02, 0.034, 0.7);
  bar([0, 1.29, 0], [0, 1.34, 0], 0.034, 0.004, 0.9);
  return data;
}

/** Cristal de seis lados com ponta. */
function crystal() {
  const { data, face } = builder();
  const ring = (y: number, radius: number, turn = 0) =>
    Array.from({ length: 6 }, (_, side): Point => {
      const angle = (side / 6) * TAU + turn;
      const wobble = 1 + 0.16 * Math.sin(side * 2.4 + 1);
      return [Math.cos(angle) * radius * wobble, y, Math.sin(angle) * radius * wobble];
    });
  const [low, high] = [ring(0, 0.17), ring(0.72, 0.2)];
  const top: Point = [0.03, 1, 0.02];
  for (let side = 0; side < 6; side += 1) {
    const next = (side + 1) % 6;
    const [a, b, c, d] = [low[side], low[next], high[next], high[side]];
    if (!a || !b || !c || !d) continue;
    face(
      [b, a, d, c],
      [
        [0, 0],
        [1, 0],
        [1, 0.72],
        [0, 0.72],
      ],
    );
    face(
      [c, d, top],
      [
        [0, 0.72],
        [1, 0.72],
        [0.5, 1],
      ],
    );
  }
  return data;
}

/** Peixe de lado, com o focinho para +x: o corpo é redondo e a cauda, achatada. */
function fish() {
  const { data, face } = builder();
  const cuts = [
    [0.5, 0.0, 0.0],
    [0.44, 0.07, 0.045],
    [0.3, 0.135, 0.075],
    [0.1, 0.15, 0.08],
    [-0.12, 0.105, 0.055],
    [-0.3, 0.045, 0.024],
    [-0.36, 0.035, 0.012],
  ] as const;
  const round = 10;
  const at = (cut: readonly number[], step: number): [Point, Point, Spot] => {
    const angle = (step / round) * TAU;
    const [x = 0, tall = 0, wide = 0] = cut;
    return [
      [x, Math.sin(angle) * tall, Math.cos(angle) * wide],
      unit([0.15, Math.sin(angle) / 1.6, Math.cos(angle)]),
      [x + 0.5, Math.sin(angle) * 0.5 + 0.5],
    ];
  };
  cuts.slice(1).forEach((cut, index) => {
    const before = cuts[index] ?? cut;
    for (let step = 0; step < round; step += 1) {
      const q = [
        at(before, step),
        at(before, step + 1),
        at(cut, step + 1),
        at(cut, step),
      ].reverse();
      face(
        q.map(([point]) => point),
        q.map(([, , spot]) => spot),
        q.map(([, normal]) => normal),
      );
    }
  });
  const fin = (points: readonly Point[]) => {
    const spots = points.map(([x, y]): Spot => [x + 0.5, y + 0.5]);
    face(
      points,
      spots,
      points.map((): Point => [0, 0, 1]),
    );
    face(
      [...points].reverse(),
      [...spots].reverse(),
      points.map((): Point => [0, 0, -1]),
    );
  };
  fin([
    [-0.34, 0, 0],
    [-0.44, 0.1, 0],
    [-0.62, 0.19, 0],
    [-0.52, 0.02, 0],
  ]);
  fin([
    [-0.34, 0, 0],
    [-0.52, 0.02, 0],
    [-0.6, -0.16, 0],
    [-0.44, -0.09, 0],
  ]);
  fin([
    [0.16, 0.13, 0],
    [-0.02, 0.25, 0],
    [-0.14, 0.22, 0],
    [-0.12, 0.1, 0],
  ]);
  return data;
}

function cube() {
  const { data, face } = builder();
  const spots: Spot[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const turns = [
    ([x, y, z]: Point): Point => [x, y, z],
    ([x, y, z]: Point): Point => [z, y, -x],
    ([x, y, z]: Point): Point => [-x, y, -z],
    ([x, y, z]: Point): Point => [-z, y, x],
    ([x, y, z]: Point): Point => [x, z, -y],
    ([x, y, z]: Point): Point => [x, -z, y],
  ];
  const front: Point[] = [
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0.5, 0.5, 0.5],
    [-0.5, 0.5, 0.5],
  ];
  for (const turn of turns) face(front.map(turn), spots);
  return data;
}

/** Carta de cantos redondos: a frente usa a metade esquerda da pintura e o verso, a direita. */
function card() {
  const { data, face } = builder();
  const [wide, tall, round] = [0.36, 0.5, 0.06];
  const outline: Spot[] = [];
  for (const [x, y, from] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ] as const)
    for (let step = 0; step <= 4; step += 1) {
      const angle = ((from + step / 4) * Math.PI) / 2;
      outline.push([
        x * (wide - round) + Math.cos(angle) * round,
        y * (tall - round) + Math.sin(angle) * round,
      ]);
    }
  const spot = ([x, y]: Spot, half: number): Spot => [
    (x / wide / 2 + 0.5) * 0.5 + half,
    y / tall / 2 + 0.5,
  ];
  face(
    outline.map(([x, y]): Point => [x, y, 0.004]),
    outline.map((one) => spot(one, 0)),
  );
  const back = [...outline].reverse();
  face(
    back.map(([x, y]): Point => [x, y, -0.004]),
    back.map(([x, y]) => spot([-x, y], 0.5)),
  );
  return data;
}

/** Escudo de brasão: a frente abaulada, com a borda chanfrada. */
function crest() {
  const { data, face } = builder();
  const outline: Spot[] = [
    [0, 0.5],
    [-0.43, 0.36],
    [-0.43, 0.04],
  ];
  for (let step = 1; step <= 7; step += 1) {
    const angle = (step / 7) * (Math.PI / 2);
    outline.push([-0.43 * Math.cos(angle), 0.04 - 0.54 * Math.sin(angle) ** 1.15]);
  }
  const mirrored = outline
    .slice(1, -1)
    .reverse()
    .map(([x, y]): Spot => [-x, y]);
  const loop = [...outline, ...mirrored];
  const at = ([x, y]: Spot, size: number, z: number): Point => [x * size, y * size, z];
  const spot = ([x, y]: Spot, size: number): Spot => [x * size + 0.5, y * size + 0.5];
  loop.forEach((one, index) => {
    const next = loop[(index + 1) % loop.length] ?? one;
    for (const way of [1, -1]) {
      // O meio, um degrau mais alto que a borda; depois a chanfra, até a beira fina.
      const middle: Point[] = [
        [0, 0, 0.085 * way],
        at(one, 0.86, 0.055 * way),
        at(next, 0.86, 0.055 * way),
      ];
      const slope = [
        at(one, 0.86, 0.055 * way),
        at(one, 1, 0.012 * way),
        at(next, 1, 0.012 * way),
        at(next, 0.86, 0.055 * way),
      ];
      const [inner, edge]: [Spot[], Spot[]] = [
        [[0.5, 0.5], spot(one, 0.86), spot(next, 0.86)],
        [spot(one, 0.86), spot(one, 1), spot(next, 1), spot(next, 0.86)],
      ];
      face(way > 0 ? middle : middle.reverse(), way > 0 ? inner : inner.reverse());
      face(way > 0 ? slope : slope.reverse(), way > 0 ? edge : edge.reverse());
    }
  });
  return data;
}

/** Avião de papel com o bico para +x: duas asas e a dobra de baixo. */
function plane() {
  const { data, face } = builder();
  const both = (points: readonly Point[], mark: number) => {
    const spots = points.map((): Spot => [mark, 0]);
    face(points, spots);
    face([...points].reverse(), spots);
  };
  for (const way of [1, -1]) {
    both(
      [
        [0.62, 0.02, 0],
        [-0.42, 0.1, way * 0.4],
        [-0.38, 0.03, way * 0.05],
      ],
      0.2 + way * 0.1,
    );
    both(
      [
        [0.62, 0.02, 0],
        [-0.38, 0.03, way * 0.05],
        [-0.34, -0.14, 0],
      ],
      0.7,
    );
  }
  return data;
}

/** Uma bola: lanterna, ovo, enfeite, conta, planeta ou abóbora, conforme quem pinta. */
function ball() {
  const { data, face } = builder();
  const [round, high] = [28, 16];
  const at = (side: number, level: number): Point => {
    const [a, b] = [(side / round) * TAU, (level / high) * Math.PI];
    return [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)];
  };
  for (let level = 0; level < high; level += 1)
    for (let side = 0; side < round; side += 1) {
      const points = [
        at(side, level + 1),
        at(side + 1, level + 1),
        at(side + 1, level),
        at(side, level),
      ];
      const spots: Spot[] = [
        [side, level + 1],
        [side + 1, level + 1],
        [side + 1, level],
        [side, level],
      ].map(([x = 0, y = 0]): Spot => [x / round, 1 - y / high]);
      face(points, spots, points);
    }
  return data;
}

/** Tambor deitado, com a pele virada para a frente. */
function drum() {
  const { data, face } = builder();
  const round = 28;
  const cuts = [
    [-0.5, 0.86],
    [-0.4, 0.98],
    [0, 1.1],
    [0.4, 0.98],
    [0.5, 0.86],
  ] as const;
  for (let side = 0; side < round; side += 1) {
    const [a, b] = [(side / round) * TAU, ((side + 1) / round) * TAU];
    const at = (angle: number, z: number, radius: number): Point => [
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      z,
    ];
    cuts.slice(1).forEach(([z, radius], index) => {
      const [back, thin] = cuts[index] ?? [0, 0];
      const spots: Spot[] = [
        [2, back],
        [2, back],
        [2, z],
        [2, z],
      ];
      face([at(a, back, thin), at(b, back, thin), at(b, z, radius), at(a, z, radius)], spots, [
        at(a, 0, 1),
        at(b, 0, 1),
        at(b, 0, 1),
        at(a, 0, 1),
      ]);
    });
    face(
      [[0, 0, 0.5], at(a, 0.5, 0.86), at(b, 0.5, 0.86)],
      [
        [0, 0],
        [1, 0],
        [1, 0],
      ],
    );
  }
  return data;
}

/** Morcego de asas abertas: quem bate as asas é o efeito, pela distância do corpo. */
function bat() {
  const { data, face } = builder();
  const both = (points: readonly Point[]) => {
    face(points);
    face([...points].reverse());
  };
  for (const way of [1, -1]) {
    both([
      [0, 0.06, 0.1],
      [way * 0.3, 0.1, 0.16],
      [way * 0.26, 0, -0.14],
      [0, 0, -0.1],
    ]);
    both([
      [way * 0.3, 0.1, 0.16],
      [way * 0.72, 0.02, 0.12],
      [way * 0.5, 0, -0.1],
      [way * 0.26, 0, -0.14],
    ]);
    both([
      [way * 0.72, 0.02, 0.12],
      [way * 1.0, -0.02, -0.12],
      [way * 0.74, 0, -0.06],
      [way * 0.5, 0, -0.1],
    ]);
    both([
      [way * 0.02, 0.05, 0.12],
      [way * 0.09, 0.17, 0.12],
      [way * 0.1, 0.03, 0.1],
    ]);
  }
  both([
    [-0.1, 0, 0.12],
    [0.1, 0, 0.12],
    [0.06, 0.01, -0.2],
    [-0.06, 0.01, -0.2],
  ]);
  both([
    [-0.1, 0.06, 0.13],
    [0, -0.07, 0.14],
    [0.1, 0.06, 0.13],
  ]);
  return data;
}

/** Só as medidas de um tubo, da ponta (0) à outra (1) e em volta: o caminho é do efeito. */
function tube() {
  const data: number[] = [];
  const [long, round] = [96, 12];
  for (let step = 0; step < long; step += 1)
    for (let side = 0; side < round; side += 1)
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ] as const)
        data.push(
          (step + x) / long,
          (side + y) / round,
          0,
          0,
          0,
          1,
          (step + x) / long,
          (side + y) / round,
        );
  return data;
}

const MESHES: Record<Mesh, () => number[]> = {
  engrenagem: () => gear(24, { rim: 0.74, hub: 0.2, spokes: 5, thick: 0.05 }),
  roda: () => gear(40, { rim: 0.84, hub: 0.13, spokes: 6, thick: 0.035 }),
  pinhao: () => gear(12, { rim: 0.5, hub: 0.3, spokes: 3, thick: 0.09 }),
  dado: die,
  lamina: blade,
  cristal: crystal,
  peixe: fish,
  cubo: cube,
  carta: card,
  aviao: plane,
  esfera: ball,
  tambor: drum,
  morcego: bat,
  tubo: tube,
  brasao: crest,
};

/** Cada peça vai para o aparelho na primeira vez em que aparece. */
export function geometries(gl: WebGL2RenderingContext) {
  const ready = new Map<Mesh, { array: WebGLVertexArrayObject; count: number }>();
  return (name: Mesh) => {
    let shape = ready.get(name);
    if (!shape) {
      const data = new Float32Array(MESHES[name]());
      const array = gl.createVertexArray();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [slot, size, from] of [
        [0, 3, 0],
        [1, 3, 12],
        [2, 2, 24],
      ] as const) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 32, from);
      }
      shape = { array, count: data.length / 8 };
      ready.set(name, shape);
    }
    return shape;
  };
}
