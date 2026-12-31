/**
 * Cabelo e tecido com movimento próprio.
 *
 * Cada mecha é uma corrente de ossos com mola: quer voltar ao penteado, chega atrasada e assenta. A capa é uma grade de
 * pontos ligados entre si, como um pano. Os dois são empurrados para fora dos volumes do corpo e do chão.
 */
import { Matrix4, Quaternion, type Skeleton, Vector3 } from 'three';

import type { BoneData } from '../../src/features/characters/motor/corpo';

type T3 = [number, number, number];
type Ponta = [number, T3][];
export interface FichaMolas {
  correntes: { ossos: number[]; ponta: T3; pai: number; tipo?: 'fita' }[];
  panos: {
    linhas: number;
    colunas: number;
    ossos: number[];
    pai: number;
    rigidez: number;
    arrasto: number;
    peso: number;
    raio: number;
  }[];
  /** Cápsulas: cada ponta segue a média dos ossos dados. */
  colisores: { n: string; a: Ponta; b: Ponta; r: number }[];
}
/** O jeito do cabelo de cada um: `volta` é a força do penteado; `peso`, quanto cai; `freio`, quanto assenta. */
export interface Jeito {
  volta: number;
  peso: number;
  freio: number;
  /** Quanto a mecha pode se afastar do penteado (1 é o normal). */
  abre: number;
}

const PASSO = 1 / 60;
const GRAVIDADE = 9.8 * 1.85 * PASSO * PASSO;
const CHAO = 0.035;
/** Até quanto cada ligação do pano encolhe, e com que força ela corrige. */
const LIMITE = {
  fio: [0.92, 1],
  trama: [0.8, 1],
  vies: [0.78, 0.5],
  dobra: [0.86, 0.35],
  largura: [0.72, 0.35],
} as const;

export function criaMolas(
  esqueleto: Skeleton,
  ossos: readonly BoneData[],
  ficha: FichaMolas,
  jeito: Jeito,
) {
  const at = ossos.map((o) => new Vector3(...(o.at as T3)));
  const m = esqueleto.bones.map((b) => b.matrixWorld);
  const v = () => new Vector3();
  const [t1, t2, t3, t4] = [v(), v(), v(), v()];
  const [q1, q2] = [new Quaternion(), new Quaternion()];
  const m1 = new Matrix4();
  const UM = new Vector3(1, 1, 1);

  // ------------------------------------------------------------ volumes
  const volumes = ficha.colisores.map(({ a, b, r }) => ({ a, b, r, wa: v(), wb: v() }));
  const media = (ponta: Ponta, alvo: Vector3) => {
    alvo.set(0, 0, 0);
    for (const [osso, p] of ponta) alvo.add(t1.set(...p).applyMatrix4(m[osso]!));
    return alvo.multiplyScalar(1 / ponta.length);
  };
  const situa = () => {
    for (const c of volumes) {
      media(c.a, c.wa);
      media(c.b, c.wb);
    }
  };
  /** Distância de `p` ao eixo da cápsula; deixa em `t2` a direção para fora. */
  const longe = (p: Vector3, wa: Vector3, wb: Vector3) => {
    t2.copy(wb).sub(wa);
    const t = Math.min(Math.max(t3.copy(p).sub(wa).dot(t2) / (t2.lengthSq() || 1), 0), 1);
    t2.multiplyScalar(t).add(wa).sub(p).negate();
    return t2.length();
  };

  // ------------------------------------------------------------ pontos que se movem
  interface Ponto {
    p: Vector3;
    antes: Vector3;
    repouso: Vector3;
    /** Até onde cada volume empurra este ponto: nunca além de onde ele já nasce. */
    raios: Float32Array;
  }
  const novoPonto = (repouso: Vector3, margem: number, livres: RegExp | null): Ponto => ({
    p: v(),
    antes: v(),
    repouso,
    raios: Float32Array.from(volumes, (c, i) => {
      if (livres?.test(ficha.colisores[i]!.n)) return 0;
      const eixo = (ponta: Ponta) =>
        ponta.reduce((s, [, p]) => s.add(t1.set(...p)), v()).multiplyScalar(1 / ponta.length);
      return Math.min(c.r + margem, Math.max(longe(repouso, eixo(c.a), eixo(c.b)) - 0.003, 0));
    }),
  });
  const empurra = ({ p, raios }: Ponto) => {
    volumes.forEach(({ wa, wb }, i) => {
      const r = raios[i]!;
      if (!r) return;
      const d = longe(p, wa, wb);
      if (d < r && d > 1e-5) p.addScaledVector(t2, (r - d) / d);
    });
    if (p.y < CHAO) p.y = CHAO;
  };

  const correntes = ficha.correntes.map(({ ossos: lista, ponta, pai, tipo }) => {
    const fins = [...lista.slice(1).map((o) => at[o]!), new Vector3(...ponta)];
    const comp = lista.reduce((s, o, i) => s + at[o]!.distanceTo(fins[i]!), 0);
    // Mecha curta é firme; comprida, mole. E cada elo é mais solto que o anterior.
    const firme = Math.min(Math.max(0.55 / Math.max(comp, 0.1), 0.6), 2.2);
    return {
      pai,
      fita: tipo === 'fita',
      elos: lista.map((osso, i) => ({
        osso,
        ponto: novoPonto(fins[i]!, 0.012, /antebraco|coxa|canela|entre/),
        braco: fins[i]!.clone().sub(at[osso]!),
        comp: at[osso]!.distanceTo(fins[i]!),
        volta: Math.min(jeito.volta * firme * 0.8 ** i, 0.5),
        // Quanto cada elo pode fugir do anterior: sem isto a mecha dobra em laço.
        abre: Math.cos(tipo === 'fita' ? 0.95 : Math.min(0.55 + 0.16 * i, 1.1) * jeito.abre),
      })),
    };
  });

  const panos = ficha.panos.map((pano) => {
    const { linhas: L, colunas: C } = pano;
    const nos = pano.ossos.map((osso) => ({
      osso,
      ponto: novoPonto(at[osso]!, pano.raio, /cabeca|pescoco|antebraco/),
      giro: new Quaternion(),
    }));
    const id = (i: number, j: number) => i * C + j;
    const liga: {
      a: number;
      b: number;
      d: number;
      tipo: 'fio' | 'trama' | 'vies' | 'dobra' | 'largura';
    }[] = [];
    const une = (a: number, b: number, tipo: (typeof liga)[number]['tipo']) =>
      liga.push({ a, b, tipo, d: at[pano.ossos[a]!]!.distanceTo(at[pano.ossos[b]!]!) });
    for (let i = 0; i < L; i += 1)
      for (let j = 0; j < C; j += 1) {
        if (i + 1 < L) une(id(i, j), id(i + 1, j), 'fio');
        if (j + 1 < C) une(id(i, j), id(i, j + 1), 'trama');
        if (i + 1 < L && j + 1 < C) {
          une(id(i, j), id(i + 1, j + 1), 'vies');
          une(id(i, j + 1), id(i + 1, j), 'vies');
        }
        if (i + 2 < L) une(id(i, j), id(i + 2, j), 'dobra');
        if (j + 2 < C) une(id(i, j), id(i, j + 2), 'dobra');
        // a largura inteira: a capa pode fechar um pouco, não virar corda
        if (j === 0) une(id(i, 0), id(i, C - 1), 'largura');
        if (j === 1) une(id(i, 1), id(i, C - 2), 'largura');
      }
    /** A orientação do pano num nó: um eixo pela trama, outro para baixo. */
    const quadro = (pega: (k: number) => Vector3, i: number, j: number, alvo: Quaternion) => {
      const x = t1.copy(pega(id(i, Math.min(j + 1, C - 1)))).sub(pega(id(i, Math.max(j - 1, 0))));
      const y = t2.copy(pega(id(Math.max(i - 1, 0), j))).sub(pega(id(Math.min(i + 1, L - 1), j)));
      const z = t3.crossVectors(x, y).normalize();
      y.normalize();
      x.crossVectors(y, z);
      return alvo.setFromRotationMatrix(m1.makeBasis(x, y, z));
    };
    nos.forEach((no, k) =>
      quadro((n) => at[pano.ossos[n]!]!, Math.floor(k / C), k % C, no.giro).invert(),
    );
    return { ...pano, nos, liga, quadro };
  });

  const escreve = (osso: number, onde: Vector3, giro: Quaternion) =>
    m[osso]!.compose(onde, giro, UM).multiply(
      m1.makeTranslation(-at[osso]!.x, -at[osso]!.y, -at[osso]!.z),
    );

  // ------------------------------------------------------------ um passo de tempo
  let tempo = 0;
  const vento = v();
  /** O vento vem em rajadas, e não igual em todo lugar. */
  const sopro = (k: number) =>
    GRAVIDADE * (0.72 + 0.28 * Math.sin(tempo * 3.1 + k * 0.7) * Math.sin(tempo * 1.3 + k * 0.23));
  function passoDeCorrente(anda: boolean, solta: boolean) {
    for (const { pai, elos, fita } of correntes) {
      q1.setFromRotationMatrix(m[pai]!);
      const onde = t4.copy(at[elos[0]!.osso]!).applyMatrix4(m[pai]!);
      elos.forEach(({ osso, ponto, braco, comp, volta, abre }, i) => {
        const { p, antes } = ponto;
        // para onde a mola quer ir: a direção do penteado, girada com o elo de cima
        const quer = t1.copy(braco).applyQuaternion(q1).add(onde);
        if (solta) {
          p.copy(quer);
          antes.copy(quer);
        } else if (anda) {
          const k = fita ? 0.012 : volta;
          t2.copy(p)
            .sub(antes)
            .multiplyScalar(1 - (fita ? 0.09 : jeito.freio));
          // em aparelho lento o corpo anda aos saltos; o cabelo não pode sair voando
          if (t2.length() > 0.055) t2.setLength(0.055);
          antes.copy(p);
          p.add(t2).addScaledVector(t3.copy(quer).sub(p), k);
          p.y -= GRAVIDADE * (fita ? 1 : jeito.peso);
          p.addScaledVector(vento, sopro(osso) * (fita ? 0.3 : 1));
          const brisa = Math.sin(tempo * 1.7 + osso * 1.3) * Math.sin(tempo * 0.63 + osso);
          p.x += brisa * 0.00035 * (i + 1);
          p.z -= Math.abs(brisa) * 0.0002 * (i + 1);
        }
        for (let n = 0; n < 2; n += 1) {
          p.sub(onde).setLength(comp).add(onde);
          if (!solta) empurra(ponto);
        }
        // o elo gira o mínimo para apontar para o ponto, dentro do seu cone
        t2.copy(braco).applyQuaternion(q1).normalize();
        t3.copy(p).sub(onde).normalize();
        const reto = t2.dot(t3);
        if (reto < abre) {
          t3.addScaledVector(t2, -reto);
          if (t3.lengthSq() < 1e-8) t3.set(0, -1, 0).addScaledVector(t2, t2.y);
          t3.setLength(Math.sqrt(1 - abre * abre)).addScaledVector(t2, abre);
        }
        p.copy(t3).multiplyScalar(comp).add(onde);
        q1.premultiply(q2.setFromUnitVectors(t2, t3));
        escreve(osso, onde, q1);
        onde.copy(p);
      });
    }
  }
  function passoDePano(anda: boolean, solta: boolean) {
    for (const { nos, liga, pai, rigidez, arrasto, peso, colunas: C } of panos) {
      const M = m[pai]!;
      nos.forEach(({ ponto: { p, antes, repouso } }, k) => {
        t1.copy(repouso).applyMatrix4(M);
        if (solta || k < C) {
          antes.copy(p);
          p.copy(t1);
          if (solta) antes.copy(p);
          return;
        }
        if (!anda) return;
        t2.copy(p)
          .sub(antes)
          .multiplyScalar(1 - arrasto);
        if (t2.length() > 0.13) t2.setLength(0.13);
        antes.copy(p);
        const linha = Math.floor(k / C);
        p.add(t2).addScaledVector(t3.copy(t1).sub(p), rigidez / linha);
        p.y -= GRAVIDADE * peso;
        p.addScaledVector(vento, sopro(k) * Math.min(linha / 3, 1));
        p.z += Math.sin(tempo * 1.1 + k * 0.6) * 0.0004 * linha;
      });
      if (solta || !anda) continue;
      for (let volta = 0; volta < 10; volta += 1) {
        for (const { a, b, d, tipo } of liga) {
          const [A, B] = [nos[a]!.ponto.p, nos[b]!.ponto.p];
          t1.copy(B).sub(A);
          const longo = t1.length() || 1e-6;
          // esticar não pode; encolher, só um pouco: é o que faz a prega
          const [menor, forca] = LIMITE[tipo];
          const certo = longo > d ? d : longo < d * menor ? d * menor : longo;
          if (certo === longo) continue;
          t1.multiplyScalar(((longo - certo) / longo) * forca);
          const [pa, pb] = [a < C, b < C];
          if (pa && pb) continue;
          if (!pa) A.addScaledVector(t1, pb ? 1 : 0.5);
          if (!pb) B.addScaledVector(t1, pa ? -1 : -0.5);
        }
        if (volta % 3 === 2 || volta === 9) nos.forEach(({ ponto }, k) => k >= C && empurra(ponto));
      }
      // o meio de cada vão também não atravessa: a perna não passa entre dois pontos
      for (const { a, b, tipo } of liga) {
        if (tipo === 'dobra' || tipo === 'largura' || a < C) continue;
        const [A, B] = [nos[a]!.ponto, nos[b]!.ponto];
        t4.copy(A.p).add(B.p).multiplyScalar(0.5);
        volumes.forEach(({ wa, wb }, i) => {
          const r = Math.min(A.raios[i]!, B.raios[i]!);
          if (!r) return;
          const d = longe(t4, wa, wb);
          if (d >= r || d < 1e-5) return;
          t2.multiplyScalar((r - d) / d);
          A.p.add(t2);
          B.p.add(t2);
          t4.add(t2);
        });
      }
    }
  }
  function mostraPano() {
    for (const { nos, quadro, colunas: C } of panos)
      nos.forEach(({ osso, giro, ponto }, k) => {
        quadro((n) => nos[n]!.ponto.p, Math.floor(k / C), k % C, q1).multiply(giro);
        escreve(osso, ponto.p, q1);
      });
  }

  let sobra = 0;
  let nova = true;
  return {
    /** Volta tudo ao repouso no próximo quadro (troca de personagem, salto no tempo). */
    solta: () => (nova = true),
    /** `ar` é o vento, em vezes o peso das coisas. */
    anda(segundos: number, ar?: Vector3) {
      situa();
      if (ar) vento.copy(ar);
      if (nova || segundos > 0.5) {
        passoDeCorrente(false, true);
        passoDePano(false, true);
        nova = false;
        sobra = 0;
      }
      sobra = Math.min(sobra + segundos, PASSO * 4);
      let andou = false;
      while (sobra >= PASSO * 0.999) {
        sobra -= PASSO;
        tempo += PASSO;
        passoDeCorrente(true, false);
        passoDePano(true, false);
        andou = true;
      }
      if (!andou) passoDeCorrente(false, false);
      mostraPano();
    },
  };
}
