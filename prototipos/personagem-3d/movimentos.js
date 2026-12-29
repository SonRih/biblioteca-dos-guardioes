// Movimentos: cada um é uma função do tempo que devolve poucos números (alvos de mãos, pés, quadril e cabeça).
const s = Math.sin, c = Math.cos, { PI } = Math;
const suave = (a, b, t) => { const k = Math.min(Math.max((t - a) / (b - a), 0), 1); return k * k * (3 - 2 * k); };

/** mão: alvo x, y, z (em braços, a partir do ombro) · cotovelo x, y, z · pulso x, y, z · dedos abertos */
const SOLTA = [0.2, -0.95, 0.1, 0.55, 0.1, -1, 0, 0, 0, 0.72];
const FIRME = [0.16, -0.62, 0.56, 0.9, -0.5, -0.5, 0, 0, 0, 0];

export function repouso(ocupada) {
  return {
    quadril: [0, 0, 0, 0, 0, 0], costas: [0, 0, 0], cabeca: [0, 0, 0],
    maoE: [...SOLTA], maoD: [...(ocupada ? FIRME : SOLTA)], peE: [0, 0, 0, 0], peD: [0, 0, 0, 0],
    pisca: 0, boca: 'sorriso',
  };
}

const respirar = (p, t) => {
  const ar = s(t * 1.7);
  p.quadril[1] += -0.012 + ar * 0.007;
  p.costas[0] += ar * 0.018;
  p.maoE[1] += ar * 0.012; p.maoD[1] += ar * 0.012;
};

export const MOVIMENTOS = {
  parado: { nome: 'Parado', dura: 0, faz(p, t) {
    respirar(p, t);
    const peso = s(t * 0.55);
    p.quadril[0] = peso * 0.045; p.quadril[5] = peso * 0.03;
    p.costas[2] = -peso * 0.07; p.costas[1] = s(t * 0.4) * 0.05;
    p.cabeca[1] = s(t * 0.47) * 0.22; p.cabeca[0] = s(t * 0.83) * 0.05; p.cabeca[2] = peso * 0.07;
  } },
  saudacao: { nome: 'Saudação', dura: 3.4, faz(p, t) {
    respirar(p, t);
    const k = suave(0, 0.5, t) * (1 - suave(2.8, 3.4, t));
    const alvo = [0.42 + s(t * 9) * 0.13, 0.62, 0.3, 1, -0.35, 0.1, 0.1, 0.5, s(t * 9) * 0.35, 1];
    p.maoE = p.maoE.map((x, i) => x + (alvo[i] - x) * k);
    p.cabeca[2] = -0.16 * k; p.cabeca[1] = 0.1 * k; p.costas[2] = -0.08 * k; p.quadril[0] = -0.03 * k;
    if (k > 0.5) { p.boca = 'aberta'; if (t > 1.4 && t < 2.2) p.olhos = 'piscada'; }
  } },
  vitoria: { nome: 'Vitória', dura: 3.2, faz(p, t) {
    const k = suave(0.25, 0.55, t) * (1 - suave(2.7, 3.2, t));
    const pulo = Math.max(0, s((t - 0.35) * PI / 0.55)) * (t > 0.35 && t < 0.9 ? 1 : 0);
    const agacha = suave(0, 0.2, t) * (1 - suave(0.28, 0.42, t)) + suave(0.85, 0.95, t) * (1 - suave(0.98, 1.25, t)) * 0.8;
    p.quadril[1] = pulo * 0.34 - agacha * 0.16;
    p.peE[1] = p.peD[1] = pulo * 0.3; p.peE[3] = p.peD[3] = pulo * 0.6;
    const alto = [0.3, 0.9, 0.2, 1, 0, 0.1, 1.25, 0, 0, 0], cintura = [0.5, -0.5, 0.1, 1, 0, -0.4, 0, 0, 0, 0];
    p.maoD = p.maoD.map((x, i) => x + (alto[i] - x) * k);
    p.maoE = p.maoE.map((x, i) => x + (cintura[i] - x) * k);
    p.maoD[1] += s(t * 11) * 0.03 * k;
    p.cabeca[0] = -0.18 * k; p.cabeca[1] = -0.18 * k; p.costas[2] = 0.09 * k; p.costas[0] = -0.08 * k;
    if (k > 0.4) p.boca = 'aberta';
  } },
  danca: { nome: 'Dança', dura: 0, faz(p, t) {
    const b = t * 2 * PI * 0.95, bate = Math.abs(s(b));
    p.quadril[0] = s(b) * 0.1; p.quadril[1] = -0.07 + bate * 0.05; p.quadril[5] = s(b) * 0.1; p.quadril[4] = s(b / 2) * 0.28;
    p.costas[2] = -s(b) * 0.2; p.costas[1] = c(b) * 0.12;
    p.cabeca[2] = s(b) * 0.16; p.cabeca[0] = bate * 0.08; p.cabeca[1] = -s(b / 2) * 0.2;
    p.peE[1] = Math.max(0, s(b)) * 0.09; p.peD[1] = Math.max(0, -s(b)) * 0.09;
    p.peE[0] = p.peD[0] = 0.05;
    p.maoE = [0.35 + c(b) * 0.1, 0.02 + s(b) * 0.4, 0.5, 1, -0.6, -0.1, 0, 0, 0, 0.35];
    p.maoD = [0.35 - c(b) * 0.1, 0.02 - s(b) * 0.4, 0.5, 1, -0.6, -0.1, 0.55, 0, 0, 0];
    p.boca = 'aberta';
  } },
  combate: { nome: 'Combate', dura: 0, faz(p, t) {
    const ar = s(t * 2.6);
    p.quadril = [0, -0.13 + ar * 0.012, 0, 0.05, 0.42, 0];
    p.costas = [0.1 + ar * 0.02, 0.12, 0]; p.cabeca = [-0.02, -0.5, 0];
    p.peE = [0.1, 0, -0.16, 0]; p.peD = [0.1, 0, 0.24, 0];
    const golpe = suave(1.6, 1.78, t % 3.2) * (1 - suave(1.95, 2.5, t % 3.2));
    p.maoD = [0.22 - golpe * 0.5, -0.3 + ar * 0.02 + golpe * 0.12, 0.62 + golpe * 0.28, 1, -0.5, -0.3, golpe * 0.9, 0, 0, 0];
    p.maoE = [0.02, -0.22 + ar * 0.02, 0.6, 1, -0.7, 0, 0, 0, 0, 0];
    p.costas[1] += golpe * 0.5; p.boca = 'seria';
  } },
  apresentacao: { nome: 'Apresentação', dura: 4.2, faz(p, t) {
    respirar(p, t);
    const k = suave(1.1, 1.7, t) * (1 - suave(3.6, 4.2, t));
    p.quadril[4] = -(1 - suave(0, 1.3, t)) * PI * 2;
    p.quadril[1] -= s(Math.min(t / 1.3, 1) * PI) * 0.05;
    const cintura = [0.46, -0.52, 0.12, 1, 0, -0.45, 0, 0, 0, 0], frente = [0.3, -0.16, 0.7, 1, -0.6, 0, 0, 0, 0, 0];
    p.maoE = p.maoE.map((x, i) => x + (cintura[i] - x) * k);
    p.maoD = p.maoD.map((x, i) => x + (frente[i] - x) * k);
    p.costas[1] = 0.16 * k; p.cabeca[0] = -0.08 * k; p.cabeca[1] = 0.1 * k; p.quadril[0] = 0.04 * k;
  } },
};

const mistura = (a, b, k) => {
  const r = { ...b };
  for (const nome of ['quadril', 'costas', 'cabeca', 'maoE', 'maoD', 'peE', 'peD']) r[nome] = a[nome].map((x, i) => x + (b[nome][i] - x) * k);
  return r;
};

/** Toca um movimento e passa de um para outro sem pulo. */
export function criarAtor() {
  let atual = 'parado', desde = 0, anterior = null, troca = -9, ultimo = null;
  return {
    tocar(nome, agora) { anterior = ultimo; atual = nome; desde = troca = agora; },
    atual: () => atual,
    pose(agora, ocupada) {
      const m = MOVIMENTOS[atual];
      if (m.dura && agora - desde > m.dura) this.tocar('parado', agora);
      const p = repouso(ocupada);
      MOVIMENTOS[atual].faz(p, atual === 'parado' ? agora : agora - desde);
      const k = suave(0, 0.35, agora - troca);
      const r = anterior && k < 1 ? mistura(anterior, p, k) : p;
      if (r !== p && atual === 'apresentacao') r.quadril[4] = p.quadril[4];
      const ciclo = agora % 3.9;
      r.pisca = ciclo < 0.13 || (ciclo > 0.3 && ciclo < 0.4 && Math.floor(agora / 3.9) % 3 === 0);
      if (k >= 1 || !anterior) ultimo = r;
      return r;
    },
  };
}
