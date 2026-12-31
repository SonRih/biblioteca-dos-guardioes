import { Matrix4, Quaternion, type Skeleton, Vector3, Vector4 } from 'three';

import type { ClosedSkin } from '../../../domain/characters/catalog';
import type { BoneData } from './corpo';
import { given } from './dado';

/**
 * Cabelo e tecido com movimento próprio (ADR-121).
 *
 * Cada mecha é uma corrente de ossos com mola: quer voltar ao penteado, chega atrasada e assenta. A capa é uma grade
 * de pontos ligados entre si, como um pano. Os dois são empurrados para fora dos volumes do corpo e do chão, e a capa
 * tem uma trava a mais: nenhum ponto dela passa para a frente do corpo, por mais brusco que seja o golpe.
 */

type Three = [number, number, number];
type Anchor = [number, Three][];
/** Como `scripts/arte/alta/encaixa.py` grava: os números são índices de osso. */
export interface SpringSheet {
  correntes: { ossos: number[]; ponta: Three; pai: number; tipo?: 'fita' }[];
  panos: {
    linhas: number;
    colunas: number;
    ossos: number[];
    pai: number;
    rigidez: number;
    arrasto: number;
    peso: number;
    raio: number;
    /** `saia` dá a volta no quadril; sem isto, é capa e fica nas costas. */
    tipo?: 'capa' | 'saia';
    fechada?: boolean;
  }[];
  /** Cápsulas: cada ponta segue a média dos ossos dados. O raio pode mudar de uma ponta para a outra. */
  colisores: { n: string; a: Anchor; b: Anchor; r: number | [number, number] }[];
}
/** O temperamento do cabelo de cada um. */
export interface Temper {
  /** Força do penteado. */
  stiff: number;
  /** Quanto cai. */
  heavy: number;
  /** Quanto assenta. */
  drag: number;
  /** Quanto a mecha pode se afastar do penteado (1 é o normal). */
  spread: number;
}
export const TEMPERS: Record<ClosedSkin, Temper> = {
  alvorada: { stiff: 0.11, heavy: 0.22, drag: 0.14, spread: 0.65 },
  vazio: { stiff: 0.05, heavy: 0.5, drag: 0.14, spread: 0.75 },
  relampago: { stiff: 0.15, heavy: 0.05, drag: 0.14, spread: 0.6 },
  rastreadora: { stiff: 0.08, heavy: 0.3, drag: 0.12, spread: 0.7 },
};

/** Forças e velocidades são por sexagésimo de segundo; cada passo anda uma parte disso, na taxa que a tela tiver. */
const BEAT = 1 / 60;
const GRAVITY = 9.8 * 1.85 * BEAT * BEAT;
/** O passo mais longo que se dá de uma vez, e quanto tempo se recupera depois de um engasgo. */
const LONGEST = 1 / 59;
const CATCH_UP = 1 / 15;
/** Com mais que isto entre dois quadros, a pessoa não viu o meio do caminho. */
const AWAY = 0.5;
const FLOOR = 0.035;
/** Em aparelho lento o corpo anda aos saltos; o cabelo não pode sair voando. */
const TOP_SPEED = { lock: 0.036, cloth: 0.1 };
/** Quanto cabelo e capa já vão junto com o corpo, em vez de ficar para trás: é o que segura o balanço num golpe. */
const TOGETHER = { lock: 0.5, cloth: 0.3 };
/** Girar o boneco com o dedo não é o corpo se mexendo: só esta parte do giro balança cabelo e capa. */
const SPIN_SHARE = 0.12;
/** Até quanto cada ligação do pano encolhe, e com que força ela corrige. */
const LIMITS = {
  warp: [0.92, 1],
  weft: [0.8, 1],
  bias: [0.78, 0.5],
  fold: [0.86, 0.35],
  width: [0.72, 0.35],
} as const;
/** Numa passada larga, a saia precisa ceder na volta: sem isto a perna fura o pano. */
const GIVE: Partial<Record<keyof typeof LIMITS, number>> = {
  warp: 1.1,
  weft: 1.8,
  bias: 1.6,
  fold: 1.8,
};
const ONE = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);
const STILL = new Quaternion();
const v = () => new Vector3();

interface Spot {
  matrix: Matrix4;
  spot: Vector3;
}
interface Body {
  name: string;
  radius: [number, number];
  /** As duas pontas: no quadro anterior, neste, e no passo que está sendo dado. */
  ends: { spots: Spot[]; was: Vector3; is: Vector3; now: Vector3 }[];
}
/** Um volume que não é do corpo da pessoa: de onde a onde vai, no mundo, e o raio. */
export interface Volume {
  from: Vector3;
  to: Vector3;
  wide: number;
}
interface Point {
  p: Vector3;
  /** Quanto anda por sexagésimo de segundo. */
  speed: Vector3;
  rest: Vector3;
  /** Quanto além de cada volume este ponto fica: nunca mais do que onde ele já nasce. */
  reach: { body: Body; spare: number }[];
}

export function createSprings(
  skeleton: Skeleton,
  bones: readonly BoneData[],
  sheet: SpringSheet,
  temper: Temper,
) {
  const joint = (index: number) => ({
    index,
    matrix: given(skeleton.bones[index]).matrixWorld,
    at: new Vector3(...(given(bones[index]).at as Three)),
  });
  type Joint = ReturnType<typeof joint>;
  const named = (name: string) => joint(bones.findIndex(({ n }) => n === name));
  const [t1, t2, t3, t4] = [v(), v(), v(), v()] as const;
  const [q1, q2] = [new Quaternion(), new Quaternion()] as const;
  const m1 = new Matrix4();
  const write = ({ matrix, at }: Joint, spot: Vector3, turn: Quaternion) =>
    matrix.compose(spot, turn, ONE).multiply(m1.makeTranslation(-at.x, -at.y, -at.z));

  // ------------------------------------------------------------ volumes do corpo
  const middle = (spots: readonly Spot[], out: Vector3) => {
    out.set(0, 0, 0);
    for (const { matrix, spot } of spots) out.add(t1.copy(spot).applyMatrix4(matrix));
    return out.divideScalar(spots.length);
  };
  const bodies: Body[] = sheet.colisores.map(({ n, a, b, r }) => ({
    name: n,
    radius: typeof r === 'number' ? [r, r] : r,
    ends: [a, b].map((ends) => ({
      spots: ends.map(([bone, spot]) => ({
        matrix: joint(bone).matrix,
        spot: new Vector3(...spot),
      })),
      was: v(),
      is: v(),
      now: v(),
    })),
  }));
  /** Quanto falta para `p` sair da cápsula (negativo: está dentro); deixa em `t2` a direção para fora. */
  const beyond = (p: Vector3, from: Vector3, to: Vector3, [r0, r1]: [number, number]) => {
    t2.copy(to).sub(from);
    const k = Math.min(Math.max(t3.copy(p).sub(from).dot(t2) / (t2.lengthSq() || 1), 0), 1);
    t2.multiplyScalar(k).add(from).sub(p).negate();
    return t2.length() - r0 * (1 - k) - r1 * k;
  };
  const far = (p: Vector3, { ends: [a, b], radius }: Body) =>
    beyond(p, given(a).now, given(b).now, radius);

  // ------------------------------------------------------------ pontos que se movem
  const points: Point[] = [];
  const createPoint = (rest: Vector3, margin: number, free: RegExp): Point => {
    const spots = ({ ends }: Body) =>
      ends.map(({ spots: list }) =>
        list.reduce((sum, { spot }) => sum.add(spot), v()).divideScalar(list.length),
      );
    const point = {
      p: v(),
      speed: v(),
      rest,
      reach: bodies
        .filter(({ name }) => !free.test(name))
        .map((body) => {
          const [a, b] = spots(body);
          const own = beyond(rest, given(a), given(b), body.radius) - 0.003;
          return { body, spare: Math.min(margin, own) };
        })
        .filter(({ body: { radius }, spare }) => spare > -Math.min(...radius)),
    };
    points.push(point);
    return point;
  };
  let ground = FLOOR;
  const land = (p: Vector3) => {
    if (p.y < ground) p.y = ground;
  };
  const push = ({ p, reach }: Point) => {
    for (const { body, spare } of reach) {
      const lack = spare - far(p, body);
      const away = t2.length();
      if (lack > 0 && away > 1e-5) p.addScaledVector(t2, lack / away);
    }
    land(p);
  };
  /** Segue como vinha, freando, com um teto de velocidade. */
  const drift = ({ p, speed }: Point, drag: number, top: number, beat: number) => {
    speed.multiplyScalar((1 - drag) ** beat);
    if (speed.length() > top) speed.setLength(top);
    p.addScaledVector(speed, beat);
  };

  /** Um osso que carrega cabelo ou pano, com a posição e o giro de cada passo. */
  const createHolder = (own: Joint) => ({
    own,
    was: { spot: v(), turn: new Quaternion() },
    is: { spot: v(), turn: new Quaternion() },
    now: { spot: v(), turn: new Quaternion() },
    /** `now` do passo anterior. */
    prior: { spot: v(), turn: new Quaternion() },
  });
  type Holder = ReturnType<typeof createHolder>;
  const holders: Holder[] = [];
  const holder = (own: Joint) => {
    let made = holders.find((item) => item.own.index === own.index);
    if (!made) {
      made = createHolder(own);
      holders.push(made);
    }
    return made;
  };
  /** Onde este ponto do modelo está, preso ao osso, no passo atual. */
  const carried = ({ own, now }: Holder, rest: Vector3, out: Vector3) =>
    out.copy(rest).sub(own.at).applyQuaternion(now.turn).add(now.spot);

  /** Leva o ponto por uma parte do que o osso acabou de andar e girar. */
  const bring = ({ p, speed }: Point, { now, prior }: Holder, share: number) => {
    q2.copy(prior.turn).invert().premultiply(now.turn);
    t1.copy(p).sub(prior.spot).applyQuaternion(q2).add(now.spot);
    p.lerp(t1, share);
    speed.applyQuaternion(q2.slerp(STILL, 1 - share));
  };

  const chains = sheet.correntes.map(({ ossos, ponta, pai, tipo }) => {
    const joints = ossos.map(joint);
    const ribbon = tipo === 'fita';
    const ends = [...joints.slice(1).map(({ at }) => at), new Vector3(...ponta)];
    const long = joints.reduce((sum, { at }, i) => sum + at.distanceTo(given(ends[i])), 0);
    // Mecha curta é firme; comprida, mole. E cada elo é mais solto que o anterior.
    const firm = Math.min(Math.max(0.55 / Math.max(long, 0.1), 0.6), 2.2);
    return {
      parent: holder(joint(pai)),
      ribbon,
      links: joints.map((own, i) => {
        const end = given(ends[i]);
        return {
          own,
          point: createPoint(end, 0.012, /antebraco|coxa|canela|pe\.|entre/),
          arm: end.clone().sub(own.at),
          size: own.at.distanceTo(end),
          stiff: ribbon ? 0.012 : Math.min(temper.stiff * firm * 0.8 ** i, 0.5),
          // Quanto cada elo pode fugir do anterior: sem isto a mecha dobra em laço.
          cone: Math.cos(ribbon ? 0.8 : Math.min(0.55 + 0.16 * i, 1.1) * temper.spread),
        };
      }),
    };
  });

  /** O corpo do bicho em que a pessoa vai montada (ADR-123): o pano se deita por cima e dos lados dele. */
  const mount: Body[] = [];
  const still = new Matrix4();

  interface Tie {
    a: Point;
    b: Point;
    /** A primeira linha é presa ao ombro. */
    holdA: boolean;
    holdB: boolean;
    size: number;
    kind: keyof typeof LIMITS;
  }
  const hips = holder(named('root'));
  const cloths = sheet.panos.map((cloth) => {
    const { linhas: rows, colunas: cols } = cloth;
    const skirt = cloth.tipo === 'saia';
    const ring = skirt && cloth.fechada === true;
    const next = (col: number, step: number) =>
      ring ? (col + step + cols) % cols : Math.min(Math.max(col + step, 0), cols - 1);
    const parent = holder(joint(cloth.pai));
    const knots = cloth.ossos.map((bone, k) => {
      const own = joint(bone);
      // A trava: do ombro para baixo, a referência passa do peito para o quadril.
      const low = Math.min(
        Math.max((parent.own.at.y - own.at.y) / (parent.own.at.y - hips.own.at.y), 0),
        1,
      );
      const limit = (at: Vector3, slack: number) => Math.max(own.at.z - at.z + slack, -0.05);
      return {
        own,
        row: Math.floor(k / cols),
        col: k % cols,
        point: createPoint(
          own.at,
          cloth.raio,
          skirt ? /cabeca|pescoco|braco/ : /cabeca|pescoco|antebraco/,
        ),
        turn: new Quaternion(),
        low,
        /** Na saia: para que lado este ponto fica, e a que distância do eixo do corpo. */
        out: v()
          .set(own.at.x, 0, own.at.z - hips.own.at.z)
          .normalize(),
        wide: Math.hypot(own.at.x, own.at.z - hips.own.at.z),
        drop: own.at.y - hips.own.at.y,
        /** Quanto este ponto pode vir para a frente, no eixo do corpo. */
        limit: limit(parent.own.at, 0.03) * (1 - low) + limit(hips.own.at, 0.06) * low,
      };
    });
    type Knot = (typeof knots)[number];
    const knot = (row: number, col: number) => given(knots[row * cols + col]);
    const ties: Tie[] = [];
    const tie = (from: [number, number], to: [number, number], kind: Tie['kind']) => {
      const [a, b] = [knot(...from), knot(...to)];
      ties.push({
        a: a.point,
        b: b.point,
        holdA: a.row === 0,
        holdB: b.row === 0,
        size: a.own.at.distanceTo(b.own.at),
        kind,
      });
    };
    for (let i = 0; i < rows; i += 1)
      for (let j = 0; j < cols; j += 1) {
        if (i + 1 < rows) tie([i, j], [i + 1, j], 'warp');
        const [one, two] = [next(j, 1), ring ? next(j, 2) : j + 2];
        if (one !== j) tie([i, j], [i, one], 'weft');
        if (i + 1 < rows && one !== j) {
          tie([i, j], [i + 1, one], 'bias');
          tie([i, one], [i + 1, j], 'bias');
        }
        if (i + 2 < rows) tie([i, j], [i + 2, j], 'fold');
        if (two < cols) tie([i, j], [i, two], 'fold');
        if (skirt) continue;
        // A largura inteira: a capa pode fechar um pouco, não virar corda.
        if (j === 0) tie([i, 0], [i, cols - 1], 'width');
        if (j === 1) tie([i, 1], [i, cols - 2], 'width');
      }
    const around = knots.map(({ row, col }) => ({
      left: knot(row, next(col, -1)),
      right: knot(row, next(col, 1)),
      up: knot(Math.max(row - 1, 0), col),
      down: knot(Math.min(row + 1, rows - 1), col),
    }));
    /** A orientação do pano num nó: um eixo pela trama, outro para baixo. */
    const facing = (near: (typeof around)[number], where: 'p' | 'rest', out: Quaternion) => {
      const x = t1.copy(near.right.point[where]).sub(near.left.point[where]);
      const y = t2.copy(near.up.point[where]).sub(near.down.point[where]);
      const z = t3.crossVectors(x, y).normalize();
      y.normalize();
      x.crossVectors(y, z);
      return out.setFromRotationMatrix(m1.makeBasis(x, y, z));
    };
    knots.forEach(({ turn }, k) => facing(given(around[k]), 'rest', turn).invert());

    /** O meio do corpo na altura deste nó e para onde ele está virado ali. */
    const ahead = ({ low, out, drop }: Knot, way: Vector3, spot: Vector3) => {
      if (skirt) {
        // Na saia, "para a frente" é para dentro: cada ponto só pode ficar do lado em que nasceu.
        spot.set(0, drop, 0).applyQuaternion(hips.now.turn).add(hips.now.spot);
        return way.copy(out).negate().applyQuaternion(hips.now.turn);
      }
      spot.copy(parent.now.spot).lerp(hips.now.spot, low);
      way
        .set(0, 0, 1)
        .applyQuaternion(parent.now.turn)
        .multiplyScalar(1 - low);
      return way
        .add(t1.set(0, 0, 1).applyQuaternion(hips.now.turn).multiplyScalar(low))
        .normalize();
    };
    const core = v();
    /** Tira um ponto de dentro de um volume, sempre para o lado de `t4` para trás. */
    const leave = (p: Vector3, body: Body, spare: number) => {
      const lack = spare - far(p, body);
      if (lack <= 0) return;
      const away = t2.length();
      const radius = away + lack;
      const front = t2.dot(t4);
      // Do lado das costas sai pelo caminho mais curto; do outro, volta para trás.
      if (front <= 0 && away > 1e-5) p.addScaledVector(t2, (radius - away) / away);
      else p.addScaledVector(t4, -front - Math.sqrt(front * front + radius * radius - away * away));
    };
    /** Para fora do corpo, sempre pelas costas, e nunca além do meio dele. */
    const guard = (item: Knot) => {
      const { p, reach } = item.point;
      for (const { body, spare } of reach) {
        // Perna que sobe leva o pano junto: a frente da coxa passa a ser para cima.
        const limb = skirt && /^(coxa|canela|pe)\./.test(body.name) && body.ends[0]?.spots[0];
        if (limb) t4.copy(item.out).negate().transformDirection(limb.matrix);
        else ahead(item, t4, core);
        leave(p, body, spare);
      }
      ahead(item, t4, core);
      const over = t2.copy(p).sub(core).dot(t4) - (skirt ? -item.wide * 0.5 : item.limit);
      if (over > 0) p.addScaledVector(t4, -over);
      land(p);
    };
    return {
      ...cloth,
      skirt,
      parent,
      knots,
      ties,
      /** Os vãos por onde uma perna passaria. */
      gaps: ties.filter(({ kind, holdA }) => kind !== 'fold' && kind !== 'width' && !holdA),
      ahead,
      guard,
      show() {
        knots.forEach(({ own, turn, point }, k) => {
          facing(given(around[k]), 'p', q1).multiply(turn);
          write(own, point.p, q1);
        });
      },
    };
  });

  // ------------------------------------------------------------ um passo de tempo
  let time = 0;
  const wind = v();
  /** O vento vem em rajadas, e não igual em todo lugar. */
  const gust = (k: number) =>
    GRAVITY * (0.72 + 0.28 * Math.sin(time * 3.1 + k * 0.7) * Math.sin(time * 1.3 + k * 0.23));

  /** `beat` nulo só reposiciona: o corpo mudou de lugar, mas o tempo não passou. */
  function stepChains(mode: 'reset' | 'hold' | 'step', beat = 0) {
    const force = beat * beat;
    for (const { parent, links, ribbon } of chains) {
      const first = links[0];
      if (!first) continue;
      q1.copy(parent.now.turn);
      const spot = carried(parent, first.own.at, t4);
      links.forEach(({ own, point, arm, size, stiff, cone }, i) => {
        const { p, speed } = point;
        const start = own.index * 3;
        if (mode === 'step' && !ribbon) bring(point, parent, TOGETHER.lock);
        // Para onde a mola quer ir: a direção do penteado, girada com o elo de cima.
        const want = t1.copy(arm).applyQuaternion(q1).add(spot);
        if (mode === 'reset') {
          p.copy(want);
          speed.set(0, 0, 0);
        } else if (mode === 'step') {
          p.toArray(origins, start);
          drift(point, ribbon ? 0.12 : temper.drag, TOP_SPEED.lock, beat);
          p.addScaledVector(t3.copy(want).sub(p), stiff * force);
          p.y -= GRAVITY * (ribbon ? 1 : temper.heavy) * force;
          p.addScaledVector(wind, gust(own.index) * (ribbon ? 0.3 : 1) * force);
          const breeze = Math.sin(time * 1.7 + own.index * 1.3) * Math.sin(time * 0.63 + own.index);
          p.x += breeze * 0.0003 * (i + 1) * force;
          p.z -= Math.abs(breeze) * 0.00018 * (i + 1) * force;
        }
        for (let n = 0; n < 2; n += 1) {
          p.sub(spot).setLength(size).add(spot);
          if (mode !== 'reset') push(point);
        }
        // O elo gira o mínimo para apontar para o ponto, dentro do seu cone.
        t2.copy(arm).applyQuaternion(q1).normalize();
        t3.copy(p).sub(spot).normalize();
        const along = t2.dot(t3);
        if (along < cone) {
          t3.addScaledVector(t2, -along);
          if (t3.lengthSq() < 1e-8) t3.set(0, -1, 0).addScaledVector(t2, t2.y);
          t3.setLength(Math.sqrt(1 - cone * cone)).addScaledVector(t2, cone);
        }
        p.copy(t3).multiplyScalar(size).add(spot);
        if (mode === 'step') speed.copy(p).sub(t1.fromArray(origins, start)).divideScalar(beat);
        q1.premultiply(q2.setFromUnitVectors(t2, t3));
        write(own, spot, q1);
        spot.copy(p);
      });
    }
  }
  const origins = new Float32Array(bones.length * 3);

  function stepCloths(mode: 'reset' | 'step', beat = 0) {
    const force = beat * beat;
    for (const { knots, ties, gaps, guard, parent, rigidez, arrasto, peso, skirt } of cloths) {
      knots.forEach(({ point, row, own }, k) => {
        const { p, speed, rest } = point;
        if (mode === 'reset' || row === 0) {
          carried(parent, rest, p);
          speed.set(0, 0, 0);
          return;
        }
        bring(point, parent, TOGETHER.cloth);
        p.toArray(origins, own.index * 3);
        carried(parent, rest, t1);
        drift(point, arrasto, TOP_SPEED.cloth, beat);
        p.addScaledVector(t3.copy(t1).sub(p), (rigidez / row) * force);
        p.y -= GRAVITY * peso * force;
        p.addScaledVector(wind, gust(k) * Math.min(row / 3, 1) * force);
        if (!skirt) p.z += Math.sin(time * 1.1 + k * 0.6) * 0.0004 * row * force;
      });
      if (mode === 'reset') continue;
      const free = knots.filter(({ row }) => row > 0);
      for (let round = 0; round < 8; round += 1) {
        for (const { a, b, holdA, holdB, size, kind } of ties) {
          if (holdA && holdB) continue;
          t1.copy(b.p).sub(a.p);
          const long = t1.length() || 1e-6;
          // Esticar não pode; encolher, só um pouco: é o que faz a prega.
          const [least, pull] = LIMITS[kind];
          const most = skirt ? (GIVE[kind] ?? 1) : 1;
          const goal = Math.max(Math.min(long, size * most), size * least);
          if (goal === long) continue;
          t1.multiplyScalar(((long - goal) / long) * pull);
          if (!holdA) a.p.addScaledVector(t1, holdB ? 1 : 0.5);
          if (!holdB) b.p.addScaledVector(t1, holdA ? -1 : -0.5);
        }
        if (skirt || round % 3 === 1) free.forEach(guard);
      }
      // O meio de cada vão também não atravessa: a perna não passa entre dois pontos.
      for (const { a, b } of skirt ? [] : gaps) {
        t4.copy(a.p).add(b.p).multiplyScalar(0.5);
        for (const { body, spare } of a.reach) {
          const other = b.reach.find((item) => item.body === body);
          if (!other) continue;
          const lack = Math.min(spare, other.spare) - far(t4, body);
          const away = t2.length();
          if (lack <= 0 || away < 1e-5) continue;
          t2.multiplyScalar(lack / away);
          a.p.add(t2);
          b.p.add(t2);
          t4.add(t2);
        }
      }
      free.forEach(guard);
      for (const { point, own } of free)
        point.speed
          .copy(point.p)
          .sub(t1.fromArray(origins, own.index * 3))
          .divideScalar(beat);
    }
  }

  // ------------------------------------------------------------ do quadro anterior para este
  const locate = () => {
    for (const { ends } of bodies)
      for (const end of ends) {
        end.was.copy(end.is);
        middle(end.spots, end.is);
      }
    for (const { own, was, is } of holders) {
      was.spot.copy(is.spot);
      was.turn.copy(is.turn);
      is.turn.setFromRotationMatrix(own.matrix);
      is.spot.copy(own.at).applyMatrix4(own.matrix);
    }
  };
  const between = (k: number) => {
    for (const { ends } of bodies) for (const { was, is, now } of ends) now.lerpVectors(was, is, k);
    for (const { was, is, now, prior } of holders) {
      prior.spot.copy(now.spot);
      prior.turn.copy(now.turn);
      now.spot.lerpVectors(was.spot, is.spot, k);
      now.turn.slerpQuaternions(was.turn, is.turn, k);
    }
  };
  /** Gira tudo junto com o palco, em volta do eixo do personagem. */
  const spin = (angle: number) => {
    if (Math.abs(angle) < 1e-6) return;
    q2.setFromAxisAngle(UP, angle);
    for (const { p, speed } of points) {
      p.applyQuaternion(q2);
      speed.applyQuaternion(q2);
    }
    for (const { ends } of bodies) for (const { is } of ends) is.applyQuaternion(q2);
    for (const { is, now } of holders)
      for (const place of [is, now]) {
        place.spot.applyQuaternion(q2);
        place.turn.premultiply(q2);
      }
  };

  /** Depois de um sumiço (outra aba, carregamento), cabelo e pano chegam junto com o corpo, já caídos. */
  const arrive = () => {
    between(1);
    const join = (point: Point, parent: Holder) => {
      bring(point, parent, 1);
      point.speed.set(0, 0, 0);
    };
    for (const { links, parent } of chains) for (const { point } of links) join(point, parent);
    for (const { knots, parent } of cloths) for (const { point } of knots) join(point, parent);
    for (const { ends } of bodies) for (const { was, is } of ends) was.copy(is);
    for (const { was, is } of holders) {
      was.spot.copy(is.spot);
      was.turn.copy(is.turn);
    }
  };

  /** As pernas, para a saia desviar delas também entre um nó e outro: as pontas de cada volume, com a grossura. */
  const limbs = bodies.filter(({ name }) => /^(coxa|canela|pe)\./.test(name));
  const legs = limbs.flatMap(({ radius }) => radius.map((r) => new Vector4(0, 0, 0, r)));
  const showLegs = () => {
    limbs.forEach(({ ends }, i) => {
      ends.forEach(({ now: { x, y, z } }, k) => {
        const end = given(legs[i * 2 + k]);
        end.set(x, y, z, end.w);
      });
    });
  };

  let fresh = true;
  let facing = 0;
  return {
    legs,
    /** Onde está o bicho neste instante: cada volume dele, de uma ponta à outra, e a grossura. */
    ride: (volumes: readonly Volume[]) => {
      volumes.forEach(({ from, to, wide }, i) => {
        let body = mount[i];
        if (!body) {
          const end = () => ({
            spots: [{ matrix: still, spot: v() }],
            was: v(),
            is: v(),
            now: v(),
          });
          const made: Body = { name: 'montaria', radius: [wide, wide], ends: [end(), end()] };
          mount.push(made);
          bodies.push(made);
          for (const { knots } of cloths)
            for (const { point } of knots) point.reach.push({ body: made, spare: 0.03 });
          body = made;
        }
        body.radius = [wide, wide];
        [from, to].forEach((spot, k) => given(given(body.ends[k]).spots[0]).spot.copy(spot));
      });
    },
    /** Volta tudo ao repouso no próximo instante (troca de personagem, salto no tempo). `on`: onde o pano se apoia. */
    reset(on = FLOOR) {
      fresh = true;
      ground = on;
    },
    /** `air` é o vento, em vezes o peso das coisas; `angle`, para onde o palco está virado. */
    step(seconds: number, air: Vector3, angle: number) {
      const turned = Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing));
      facing = angle;
      const still = seconds < 1e-4;
      if (!fresh) spin(turned * (still ? 1 : 1 - SPIN_SHARE));
      locate();
      wind.copy(air);
      if (fresh) {
        fresh = false;
        between(1);
        stepChains('reset');
        stepCloths('reset');
      } else if (still) {
        between(1);
        stepChains('hold');
      } else {
        if (seconds > AWAY) arrive();
        const span = Math.min(seconds, CATCH_UP);
        const steps = Math.ceil(span / LONGEST);
        const beat = span / steps / BEAT;
        for (let i = 1; i <= steps; i += 1) {
          time += span / steps;
          between(i / steps);
          stepChains('step', beat);
          stepCloths('step', beat);
        }
      }
      for (const cloth of cloths) cloth.show();
      showLegs();
      // Um instante sem lugar certo passaria adiante para sempre: o próximo recomeça do penteado.
      fresh = points.some(({ p }) => Number.isNaN(p.x));
    },
    /** Para os testes: quanto o ponto mais à frente dos panos passa do meio do corpo (negativo: está atrás). */
    ahead() {
      const [way, spot] = [v(), v()];
      const reach = cloths
        .filter(({ skirt }) => !skirt)
        .flatMap(({ knots, ahead }) =>
          knots
            .filter(({ row }) => row > 0)
            .map((item) => ahead(item, way, spot).dot(t2.copy(item.point.p).sub(spot))),
        );
      return Math.max(-Infinity, ...reach);
    },
  };
}
