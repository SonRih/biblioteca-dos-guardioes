// O esqueleto do protótipo: proporção, juntas e poses. Sem malha: só números.
import { Bone, Matrix4, Quaternion, Skeleton, Vector3, Euler } from 'three';

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const DOWN = v(0, -1, 0);

/** Quanto cada parte cresce ou encolhe em relação à malha. A roupa acompanha, porque segue os mesmos ossos. */
export const PROPORCOES = {
  atual: { cabeca: 1, tronco: [1, 1, 1], perna: [1, 1, 1], braco: 1, mao: 1, pe: 1 },
  anime: { cabeca: 1.28, tronco: [0.98, 0.93, 0.98], perna: [1.04, 0.84, 1.04], braco: 0.92, mao: 1.06, pe: 1.05 },
  chibi: { cabeca: 1.72, tronco: [0.98, 0.76, 0.98], perna: [1.12, 0.56, 1.12], braco: 0.78, mao: 1.16, pe: 1.16 },
};

const grupo = (nome) =>
  /^(head|cabelo)/.test(nome) ? 'cabeca'
  : /^(wrist|finger)/.test(nome) ? 'mao'
  : /^(upperarm|lowerarm)/.test(nome) ? 'braco'
  : /^(upperleg|lowerleg)/.test(nome) ? 'perna'
  : /^foot/.test(nome) ? 'pe'
  : 'tronco';

export function criarCorpo(dados) {
  const ossos = dados.map((o, i) => ({
    i, nome: o.n, pai: o.p, at: v(...o.at), fim: v(...o.fim), abre: o.abre ? new Quaternion(...o.abre) : null,
    q: new Quaternion(), gira: new Quaternion(), pos: v(), s: v(1, 1, 1), bone: new Bone(),
  }));
  const de = Object.fromEntries(ossos.map((o) => [o.nome, o]));
  for (const o of ossos) o.bone.matrixAutoUpdate = false;
  const skeleton = new Skeleton(ossos.map((o) => o.bone), ossos.map(() => new Matrix4()));
  const cordas = ['capa', 'cabelo'].map((tag) => ossos.filter((o) => o.nome.startsWith(tag)).map((o) => ({ o, dir: v(0, -1, 0), vel: v() })));

  let alvo = PROPORCOES.anime;
  const agora = structuredClone(PROPORCOES.anime);
  const t1 = v(), t2 = v(), t3 = v(), m = new Matrix4(), q1 = new Quaternion(), e1 = new Euler();
  const SOLA = Math.min(de['foot.L'].at.y, de['foot.R'].at.y);

  function medir(dt) {
    const k = 1 - Math.exp(-dt * 7);
    for (const [nome, valor] of Object.entries(alvo)) {
      if (Array.isArray(valor)) valor.forEach((x, i) => { agora[nome][i] += (x - agora[nome][i]) * k; });
      else agora[nome] += (valor - agora[nome]) * k;
    }
    for (const o of ossos) {
      const s = agora[grupo(o.nome)];
      if (Array.isArray(s)) o.s.set(...s); else o.s.setScalar(s);
      if (o.nome.startsWith('neck')) o.s.setScalar(1 + (agora.cabeca - 1) * 0.12 * Number(o.nome.at(-1)));
    }
  }

  const situar = (o) => {
    const p = ossos[o.pai];
    if (p) o.pos.copy(t1.copy(o.at).sub(p.at).multiply(p.s).applyQuaternion(p.q)).add(p.pos);
  };
  const seguir = (o) => { situar(o); o.q.copy(ossos[o.pai].q).multiply(o.gira); };

  /** Uma base com o osso num eixo e a dobra no outro: some a dúvida de torção. */
  const base = (dir, normal, saida) => {
    const y = t2.copy(dir).normalize().clone(), z = t3.crossVectors(y, normal).normalize().clone();
    const x = v().crossVectors(z, y).negate();
    return saida.setFromRotationMatrix(m.makeBasis(x, y, z));
  };
  const virar = (deDir, deNormal, paraDir, paraNormal, saida) =>
    base(paraDir, paraNormal, saida).multiply(base(deDir, deNormal, q1.clone()).invert());

  /** Dois ossos até o alvo, com o joelho ou o cotovelo para o lado pedido. */
  function alcancar(a, b, c, alvoPos, dica) {
    const s = (o) => v().copy(o);
    const l1v = s(b.at).sub(a.at).multiply(a.s), l2v = s(c.at).sub(b.at).multiply(b.s);
    const l1 = l1v.length(), l2 = l2v.length();
    const rumo = s(alvoPos).sub(a.pos);
    const d = Math.min(Math.max(rumo.length(), Math.abs(l1 - l2) * 1.05), (l1 + l2) * 0.998);
    rumo.normalize();
    const ao = (l1 * l1 - l2 * l2 + d * d) / (2 * d), fora = Math.sqrt(Math.max(l1 * l1 - ao * ao, 0));
    const lado = s(dica).addScaledVector(rumo, -s(dica).dot(rumo)).normalize();
    const meio = s(a.pos).addScaledVector(rumo, ao).addScaledVector(lado, fora);
    const fim = s(a.pos).addScaledVector(rumo, d);
    return { meio, fim, normal: v().crossVectors(rumo, lado), l1v, l2v };
  }

  function membro(nomes, alvoPos, dica, dicaBase) {
    const [a, a2, b, b2, c] = nomes.map((n) => de[n]);
    situar(a);
    const { meio, fim, normal, l1v, l2v } = alcancar(a, b, c, alvoPos, dica);
    const reto = v().copy(c.at).sub(a.at).normalize();
    const nBase = v().crossVectors(reto, dicaBase ?? v().copy(b.at).sub(a.at).addScaledVector(reto, -v().copy(b.at).sub(a.at).dot(reto)));
    virar(l1v, nBase, v().copy(meio).sub(a.pos), normal, a.q);
    situar(a2); a2.q.copy(a.q);
    b.pos.copy(meio);
    virar(l2v, nBase, v().copy(fim).sub(meio), normal, b.q);
    situar(b2); b2.q.copy(b.q);
    c.pos.copy(fim);
  }

  const giro = (o, x, y, z) => o.gira.setFromEuler(e1.set(x, y, z, 'YXZ'));

  /** Monta o corpo inteiro a partir de poucos números: por isso a mesma animação serve a qualquer proporção. */
  function posar(p, yaw, dt, vento) {
    medir(dt);
    const root = de.root;
    root.q.setFromAxisAngle(v(0, 1, 0), yaw + p.quadril[4]);
    const vira = root.q.clone();
    const perna = agora.perna[1];
    // Altura do quadril: o tamanho da perna nesta proporção.
    const alto = SOLA * agora.pe + (root.at.y - SOLA) * 1 - (de['upperleg01.L'].at.y - SOLA) * (1 - perna);
    root.pos.set(p.quadril[0], alto + p.quadril[1], p.quadril[2]).applyQuaternion(vira);
    root.q.multiply(q1.setFromEuler(e1.set(p.quadril[3], 0, p.quadril[5], 'YXZ')));
    for (let i = 5; i >= 1; i--) {
      const o = de[`spine0${i}`];
      giro(o, p.costas[0] / 5, p.costas[1] / 5, p.costas[2] / 5);
      seguir(o);
    }
    for (let i = 1; i <= 3; i++) {
      const o = de[`neck0${i}`];
      giro(o, p.cabeca[0] * 0.17, p.cabeca[1] * 0.17, p.cabeca[2] * 0.17);
      seguir(o);
    }
    giro(de.head, p.cabeca[0] * 0.5, p.cabeca[1] * 0.5, p.cabeca[2] * 0.5);
    seguir(de.head);
    const peito = de.spine01;
    for (const [lado, x, mao] of [['L', 1, p.maoE], ['R', -1, p.maoD]]) {
      const cl = de[`clavicle.${lado}`], om = de[`shoulder01.${lado}`], up = de[`upperarm01.${lado}`];
      giro(cl, 0, 0, x * Math.max(0, mao[1] + 0.25) * 0.28); seguir(cl);
      giro(om, 0, 0, 0); seguir(om);
      situar(up);
      const pulso = de[`wrist.${lado}`], cot = de[`lowerarm01.${lado}`];
      const len = (up.at.distanceTo(cot.at) + cot.at.distanceTo(pulso.at)) * agora.braco;
      const alvoPos = v(x * mao[0], mao[1], mao[2]).multiplyScalar(len).applyQuaternion(peito.q).add(up.pos);
      const dica = v(x * mao[3], mao[4], mao[5]).applyQuaternion(peito.q);
      membro([`upperarm01.${lado}`, `upperarm02.${lado}`, `lowerarm01.${lado}`, `lowerarm02.${lado}`, `wrist.${lado}`], alvoPos, dica);
      pulso.q.copy(cot.q).multiply(q1.setFromEuler(e1.set(mao[6], x * mao[7], x * mao[8], 'YXZ')));
      const mais = mao[9];
      for (const o of ossos) {
        if (!o.abre || !o.nome.endsWith(lado)) continue;
        situar(o);
        o.q.copy(pulso.q).multiply(q1.identity().slerp(o.abre, mais));
      }
      const pe = lado === 'L' ? p.peE : p.peD;
      giro(de[`pelvis.${lado}`], 0, 0, 0); seguir(de[`pelvis.${lado}`]);
      const foot = de[`foot.${lado}`];
      const chao = v(foot.at.x * (0.55 + 0.45 * perna) + x * pe[0], foot.at.y * agora.pe + pe[1], foot.at.z + pe[2]).applyQuaternion(vira);
      membro([`upperleg01.${lado}`, `upperleg02.${lado}`, `lowerleg01.${lado}`, `lowerleg02.${lado}`, `foot.${lado}`], chao, v(x * 0.12, 0, 1).applyQuaternion(vira), v(x * 0.12, 0, 1));
      foot.q.copy(vira).multiply(q1.setFromEuler(e1.set(pe[3], 0, 0)));
    }
    // Capa e cabelo comprido: uma corda de ossos com peso, que chega atrasada e não entra no corpo.
    const passo = Math.min(dt, 0.033);
    const inverso = vira.clone().invert();
    for (const corda of cordas) {
      corda.forEach(({ o, dir, vel }, i) => {
        situar(o);
        const pai = ossos[o.pai];
        const antes = o.antes ?? (o.antes = o.pos.clone());
        const anda = t1.copy(o.pos).sub(antes).divideScalar(Math.max(passo, 0.004)).clampLength(0, 6);
        const queda = v(0, -1, 0).lerp(v(0, -1, 0).applyQuaternion(pai.q), i ? 0.45 : 0.75).normalize();
        queda.addScaledVector(anda, -0.09 * (1 + i * 0.35));
        queda.add(v(vento[0] * (i + 1), 0, vento[1] * (i + 1)).applyQuaternion(vira));
        antes.copy(o.pos);
        vel.addScaledVector(t2.copy(queda).normalize().sub(dir), passo * (60 - i * 7)).multiplyScalar(Math.exp(-passo * 6.5));
        dir.addScaledVector(vel, passo * 1.6).normalize();
        const dentro = t3.copy(dir).applyQuaternion(inverso);
        const teto = i ? 0.03 : -0.02;
        if (dentro.z > teto) { dentro.z = teto; dir.copy(dentro.normalize()).applyQuaternion(vira); vel.multiplyScalar(0.7); }
        o.q.setFromUnitVectors(DOWN, dentro.copy(dir).applyQuaternion(inverso)).premultiply(vira);
      });
    }
    for (const o of ossos) {
      o.bone.matrixWorld.compose(o.pos, o.q, o.s);
      o.bone.matrixWorld.multiply(m.makeTranslation(-o.at.x, -o.at.y, -o.at.z));
    }
  }

  return { skeleton, posar, ossos: ossos.length, proporcao(nome) { alvo = PROPORCOES[nome]; }, topo: () => de.head.pos.y + (3.02 - de.head.at.y) * agora.cabeca };
}
