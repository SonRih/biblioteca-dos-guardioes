/** Movimentos feitos por animador (Quaternius, CC0), passados para o esqueleto de cada personagem. */
import { Matrix4, Quaternion, Vector3 } from 'three';

import type { BoneData, Quadro } from '../../src/features/characters/motor/corpo';

export interface Biblioteca {
  ossos: string[];
  repouso: Record<string, [number, number, number]>;
  clipes: Record<string, { n: number; giros: string; anda: number[] }>;
}
type T3 = [number, number, number];
const DEDOS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const FPS = 30;

const base = (way: Vector3, normal: Vector3) => {
  const y = way.clone().normalize();
  const z = new Vector3().crossVectors(y, normal).normalize();
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z),
  );
};

export interface Arma {
  frente: T3;
  cima: T3;
  /** Os extremos da peça, para ela não atravessar o chão. */
  pontas?: T3[];
}
/** Para onde a arma aponta (ou para onde o escudo olha) e quanto isso vence a mão. */
export interface Mira {
  frente: T3;
  cima: T3;
  forca: number;
}

const ajusta = (a: Quaternion, b: Quaternion, k: number) => a.clone().slerp(b, k);
/** Passa de um instante a outro sem salto. */
export function misturaQuadro(a: Quadro, b: Quadro, k: number): Quadro {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const turns = new Map<string, Quaternion>();
  for (const [n, q] of b.turns) turns.set(n, a.turns.has(n) ? ajusta(a.turns.get(n)!, q, k) : q);
  return {
    turns,
    hip: [0, 1, 2].map((i) => a.hip[i]! * (1 - k) + b.hip[i]! * k) as unknown as Quadro['hip'],
  };
}

interface Guia {
  n: string;
  de: string;
  ajuste?: Quaternion;
}
/** Lê os movimentos e entrega o giro de cada osso do `mapa`, já na medida de quem usa. */
function leitor(bib: Biblioteca, mapa: readonly Guia[], escala: number, soltaClavicula: boolean) {
  const lido = new Map<string, Int16Array>();
  const giros = (nome: string) => {
    let g = lido.get(nome);
    if (!g) {
      const b = Uint8Array.from(atob(bib.clipes[nome]!.giros), (c) => c.charCodeAt(0));
      g = new Int16Array(b.buffer);
      lido.set(nome, g);
    }
    return g;
  };
  const tam = bib.ossos.length * 4;
  const onde = new Map(bib.ossos.map((n, i) => [n, i * 4]));
  const giro = (g: Int16Array, f: number, osso: string) => {
    const i = f * tam + onde.get(osso)!;
    return new Quaternion(g[i]! / 32767, g[i + 1]! / 32767, g[i + 2]! / 32767, g[i + 3]! / 32767);
  };
  // A clavícula do T está erguida: para quem foi modelado de braço baixo, só vale o que ela sai do descanso.
  const noPeito = (g: Int16Array, f: number, osso: string) =>
    giro(g, f, 'spine_03')
      .invert()
      .multiply(giro(g, f, osso));
  const calma = new Map(
    ['clavicle_l', 'clavicle_r'].map((n) => [n, noPeito(giros('Idle_Loop'), 0, n).invert()]),
  );
  return {
    dura: (nome: string) => (bib.clipes[nome]!.n - 1) / FPS,
    /** `espelho` troca os lados: o que a direita fazia, a esquerda faz. */
    le(nome: string, t: number, espelho = false): Quadro {
      const g = giros(nome);
      const { n: total, anda } = bib.clipes[nome]!;
      const f = Math.min(Math.max(t * FPS, 0), total - 1);
      const f0 = Math.floor(f);
      const f1 = Math.min(f0 + 1, total - 1);
      const k = f - f0;
      const turns = new Map<string, Quaternion>();
      for (const { n, de: seu, ajuste } of mapa) {
        const de = espelho ? seu.replace(/_[lr]$/, (l) => (l === '_l' ? '_r' : '_l')) : seu;
        const solta = soltaClavicula && de.startsWith('clavicle');
        const pega = solta ? noPeito : giro;
        const q = pega(g, f0, de)
          .slerp(pega(g, f1, de), k)
          .normalize();
        if (solta) q.multiply(calma.get(de)!);
        if (espelho) q.set(q.x, -q.y, -q.z, q.w);
        if (ajuste) q.multiply(ajuste);
        turns.set(n, q);
      }
      const em = (j: number) => (anda[f0 * 3 + j]! * (1 - k) + anda[f1 * 3 + j]! * k) * escala;
      return { turns, hip: [espelho ? -em(0) : em(0), em(1), em(2)] };
    },
  };
}
export type Clipes = ReturnType<typeof leitor> & {
  aponta: (q: Quadro, qual: string, mira: Mira) => void;
  garra: (q: Quadro, lado: 'L' | 'R', aperto: (dedo: number) => number) => void;
};
/** Quanto cada junta da garra sai de como foi modelada (meio aberta): escancarada e em punho. */
const GARRA = [
  [-24, 34],
  [-18, 28],
  [-14, 20],
] as const;

/** Os nomes dos ossos no padrão VRM, para modelos feitos em outras ferramentas. */
const VRM: Record<string, string> = {
  hips: 'pelvis',
  spine: 'spine_01',
  chest: 'spine_02',
  upperChest: 'spine_03',
  neck: 'neck_01',
  head: 'Head',
};
for (const [lado, s] of [
  ['left', 'l'],
  ['right', 'r'],
] as const) {
  Object.assign(VRM, {
    [`${lado}Shoulder`]: `clavicle_${s}`,
    [`${lado}UpperArm`]: `upperarm_${s}`,
    [`${lado}LowerArm`]: `lowerarm_${s}`,
    [`${lado}Hand`]: `hand_${s}`,
    [`${lado}UpperLeg`]: `thigh_${s}`,
    [`${lado}LowerLeg`]: `calf_${s}`,
    [`${lado}Foot`]: `foot_${s}`,
  });
  for (const [dedo, nome] of [
    ['Thumb', 'thumb'],
    ['Index', 'index'],
    ['Middle', 'middle'],
    ['Ring', 'ring'],
    ['Little', 'pinky'],
  ] as const)
    (dedo === 'Thumb'
      ? ['Metacarpal', 'Proximal', 'Distal']
      : ['Proximal', 'Intermediate', 'Distal']
    ).forEach((parte, i) => (VRM[`${lado}${dedo}${parte}`] = `${nome}_0${i + 1}_${s}`));
}
export const criaClipesVrm = (bib: Biblioteca, perna: number): Clipes => ({
  ...leitor(
    bib,
    Object.entries(VRM).map(([n, de]) => ({ n, de })),
    perna / (bib.repouso['thigh_l']![1] - bib.repouso['foot_l']![1]),
    false,
  ),
  aponta: () => undefined,
  garra: () => undefined,
});

export function criaClipes(
  bib: Biblioteca,
  ossos: readonly BoneData[],
  armas: Record<string, Arma> = {},
): Clipes {
  const eu = (n: string) => new Vector3(...(ossos.find((o) => o.n === n)!.at as T3));
  const ele = (n: string) => new Vector3(...bib.repouso[n]!);
  const entre = (a: Vector3, b: Vector3) => b.clone().sub(a);

  /** Para cada osso nosso: que osso o dirige e quanto a pose de modelagem difere do T. */
  const mapa: Guia[] = [];
  const liga = (n: string, de: string, ajuste?: Quaternion) => mapa.push({ n, de, ajuste });
  const par = (de: Vector3, deN: Vector3, para: Vector3, paraN: Vector3) =>
    base(para, paraN).multiply(base(de, deN).invert());
  liga('root', 'pelvis');
  liga('spine05', 'spine_01');
  liga('spine04', 'spine_01');
  liga('spine03', 'spine_02');
  liga('spine02', 'spine_02');
  liga('spine01', 'spine_03');
  liga('neck01', 'neck_01');
  liga('neck02', 'neck_01');
  liga('neck03', 'neck_01');
  liga('head', 'Head');
  const X = new Vector3(1, 0, 0);
  for (const [T, s, lado] of [
    ['L', 'l', 1],
    ['R', 'r', -1],
  ] as const) {
    const [om, co, pu] = ['upperarm01', 'lowerarm01', 'wrist'].map((n) => eu(`${n}.${T}`)) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    const [sOm, sCo, sPu] = ['upperarm', 'lowerarm', 'hand'].map((n) => ele(`${n}_${s}`)) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    const dobra = new Vector3().crossVectors(entre(om, co), entre(co, pu));
    const sDobra = new Vector3(0, -lado, 0);
    liga(`clavicle.${T}`, `clavicle_${s}`);
    liga(`upperarm01.${T}`, `upperarm_${s}`, par(entre(om, co), dobra, entre(sOm, sCo), sDobra));
    liga(`lowerarm01.${T}`, `lowerarm_${s}`, par(entre(co, pu), dobra, entre(sCo, sPu), sDobra));
    const eixo = entre(eu(`finger2-1.${T}`), eu(`finger5-1.${T}`));
    const sEixo = entre(ele(`index_01_${s}`), ele(`pinky_01_${s}`));
    const mao = par(
      entre(pu, eu(`finger3-1.${T}`)),
      eixo,
      entre(sPu, ele(`middle_01_${s}`)),
      sEixo,
    );
    liga(`wrist.${T}`, `hand_${s}`, mao);
    DEDOS.forEach((d, i) => {
      for (const k of [1, 2, 3]) {
        const a = (j: number) => eu(`finger${i + 1}-${j}.${T}`);
        const b = (j: number) => ele(`${d}_0${j}_${s}`);
        // a ponta não tem osso: repete a direção com a mesma curva da anterior
        let nosso = k < 3 ? entre(a(k), a(k + 1)) : entre(a(2), a(3));
        const dele = k < 3 ? entre(b(k), b(k + 1)) : entre(b(2), b(3));
        if (k === 3 && i) {
          const curva = new Quaternion().setFromUnitVectors(
            entre(a(1), a(2)).normalize(),
            entre(a(2), a(3)).normalize(),
          );
          nosso = nosso.clone().applyQuaternion(new Quaternion().slerp(curva, 0.5));
        }
        liga(
          `finger${i + 1}-${k}.${T}`,
          `${d}_0${k}_${s}`,
          i
            ? par(nosso, eixo, dele, sEixo)
            : new Quaternion()
                .setFromUnitVectors(
                  nosso.clone().applyQuaternion(mao).normalize(),
                  dele.clone().normalize(),
                )
                .multiply(mao),
        );
      }
    });
    const [q, j, p] = ['upperleg01', 'lowerleg01', 'foot'].map((n) => eu(`${n}.${T}`)) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    const [sq, sj, sp] = ['thigh', 'calf', 'foot'].map((n) => ele(`${n}_${s}`)) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    liga(`upperleg01.${T}`, `thigh_${s}`, par(entre(q, j), X, entre(sq, sj), X));
    liga(`lowerleg01.${T}`, `calf_${s}`, par(entre(j, p), X, entre(sj, sp), X));
    liga(`foot.${T}`, `foot_${s}`);
  }
  const perna = eu('upperleg01.L').y - eu('foot.L').y;
  const escala = perna / (ele('thigh_l').y - ele('foot_l').y);
  /** Gira a arma até a direção pedida, no eixo do personagem. */
  function aponta(q: Quadro, qual: string, { frente, cima, forca }: Mira) {
    const arma = armas[qual];
    const pai = ossos.find(({ n }) => n === qual)?.p;
    if (!arma || pai === undefined) return;
    const mao = q.turns.get(ossos[pai]!.n)!;
    const alvo = base(new Vector3(...frente), new Vector3(...cima)).multiply(
      base(new Vector3(...arma.frente), new Vector3(...arma.cima)).invert(),
    );
    (q.turns as Map<string, Quaternion>).set(qual, ajusta(mao, alvo, forca));
  }

  const rad = Math.PI / 180;
  /** Os dedos de unha comprida não seguem o clipe: fechados como mão humana, a unha furaria a palma. */
  function garra(q: Quadro, lado: 'L' | 'R', aperto: (dedo: number) => number) {
    const giros = q.turns as Map<string, Quaternion>;
    const pulso = giros.get(`wrist.${lado}`)!;
    const junta = (i: number, j: number) => eu(`finger${i}-${j}.${lado}`);
    const eixo = entre(junta(2, 1), junta(5, 1)).normalize();
    const palma = new Vector3()
      .crossVectors(entre(eu(`wrist.${lado}`), junta(3, 1)), eixo)
      .normalize();
    for (let i = 1; i <= 5; i++) {
      const k = aperto(i);
      if (i === 1) {
        // O polegar guarda o jeito do clipe, só que menos fechado.
        let antes = pulso;
        let meu = pulso;
        for (const j of [1, 2, 3]) {
          const nome = `finger1-${j}.${lado}`;
          const dele = giros.get(nome)!;
          const dobra = antes.clone().invert().multiply(dele);
          meu = meu.clone().multiply(new Quaternion().slerp(dobra, 0.25 + 0.5 * k));
          giros.set(nome, meu);
          antes = dele;
        }
        continue;
      }
      const curva = new Vector3().crossVectors(
        entre(junta(i, 1), junta(i, 2)),
        entre(junta(i, 2), junta(i, 3)),
      );
      const sinal = Math.sign(curva.dot(eixo));
      const leque = new Quaternion().setFromAxisAngle(palma, (3.4 - i) * 0.13 * (1 - k));
      let soma = 0;
      GARRA.forEach(([aberta, punho], j) => {
        soma += (aberta + (punho - aberta) * k) * rad * sinal;
        giros.set(
          `finger${i}-${j + 1}.${lado}`,
          pulso.clone().multiply(leque).multiply(new Quaternion().setFromAxisAngle(eixo, soma)),
        );
      });
    }
  }

  return { ...leitor(bib, mapa, escala, true), aponta, garra };
}
