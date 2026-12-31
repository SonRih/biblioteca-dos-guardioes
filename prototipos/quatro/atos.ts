/** O que cada um faz. Todo movimento vem de clipe gravado; aqui ficam a escolha, a ordem, a mira e o rosto. */
import { Quaternion, Vector3 } from 'three';

import type { Quadro } from '../../src/features/characters/motor/corpo';
import { type Clipes, type Mira, misturaQuadro } from './clipes';

/** `base-m` e `base-f` são os dois corpos da skin base. */
export type Quem = 'heroi' | 'vilao' | 'lutador' | 'agente' | 'base-m' | 'base-f';
export type Ato = 'parado' | 'golpe' | 'segundo' | 'terceiro';
export type Rosto = Partial<Record<'piscar' | 'raiva' | 'sorriso' | 'grito' | 'desdem', number>>;
export type Efeito = 'tiro' | 'impactoD' | 'impactoE' | 'poeira';
export interface Cena {
  rosto: Rosto;
  quadro: Quadro;
  /** Lados cujos dedos ficam fechados na arma. */
  garra: string;
  rastro: boolean;
  arranha: boolean;
  efeitos: Efeito[];
  /** Quanto o corpo vira para a câmera pegar o melhor ângulo do gesto. */
  vira: number;
  /** Vento que bate de frente no cabelo e na capa. */
  vento: number;
  agindo: boolean;
}

interface Passo {
  clipe: string;
  de?: number;
  ate?: number;
  vel?: number;
  /** Segundos para vir do movimento anterior. */
  entra?: number;
  espelho?: boolean;
  mira?: Partial<Record<'arma.R' | 'arma.L', Mira>>;
}
/** Quanto cada dedo da garra se fecha: 0 é escancarada, 1 é em punho. */
type Aperto = (dedo: number, t: number) => number;
interface Gesto {
  passos: Passo[];
  aperto?: Aperto;
  efeitos?: readonly (readonly [number, Efeito])[];
  rastro?: readonly (readonly [number, number])[];
  /** Quando as unhas deixam risco no ar. */
  arranha?: readonly (readonly [number, number])[];
  /** Quanto o tronco se ergue em relação ao clipe, em radianos, para o rosto não sumir. */
  ergue?: number;
  /** Quanto a cabeça insiste em encarar o adversário, de 0 a 1. */
  encara?: number;
  rosto?: (t: number) => Rosto;
  vira?: number;
  vento?: number;
}
interface Papel {
  garra: string;
  parado: Passo;
  vida: (q: Quadro, t: number) => void;
  rosto: (t: number) => Rosto;
  pisca: number;
  /** Vento de sempre, mesmo parado. */
  brisa?: number;
  /** Mãos soltas em repouso: quanto do fechar do clipe vale. */
  maos?: number;
  /** Só para quem tem garra na mão esquerda. */
  aperto?: Aperto;
  gestos: Record<Exclude<Ato, 'parado'>, Gesto>;
}

const { sin, abs, min, max, PI } = Math;
const sobe = (a: number, b: number, t: number) => {
  const k = min(max((t - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
};
const janela = (a: number, b: number, c: number, d: number, t: number) =>
  sobe(a, b, t) * (1 - sobe(c, d, t));

const giro = new Quaternion();
const EIXO = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const PERNAS = /^(root|hips|pelvis|foot)|leg/i;
/** Inclina do quadril para cima (ou só a cabeça), somando ao movimento gravado. */
function inclina(q: Quadro, parte: 'tronco' | 'cabeca', x: number, y = 0, z = 0) {
  for (const [nome, turn] of q.turns) {
    if (PERNAS.test(nome) || nome.startsWith('clavicle')) continue;
    const cabeca = /^(head|neck)/.test(nome);
    if (parte === 'cabeca' && !cabeca) continue;
    const quanto =
      parte === 'cabeca'
        ? nome === 'head'
          ? 1
          : 0.5
        : /^(spine0[54]|spine)$/.test(nome)
          ? 0.35
          : /^(spine0[32]|chest)$/.test(nome)
            ? 0.7
            : 1;
    for (const [e, a] of [
      ['z', z],
      ['x', x],
      ['y', y],
    ] as const)
      if (a) turn.premultiply(giro.setFromAxisAngle(EIXO[e], a * quanto));
  }
}
const PESCOCO = 1.05;
/** A cabeça volta para quem está à frente, até onde o pescoço deixa. */
function encara(q: Quadro, k: number) {
  const peito = q.turns.get('spine01');
  if (!peito || k <= 0) return;
  for (const nome of ['neck01', 'neck02', 'neck03', 'head']) {
    const turn = q.turns.get(nome);
    if (!turn) continue;
    turn.slerp(giro.identity(), nome === 'head' ? k : k * 0.55);
    const dobra = peito.clone().invert().multiply(turn);
    const quanto = 2 * Math.acos(min(abs(dobra.w), 1));
    if (quanto > PESCOCO)
      turn.copy(peito).multiply(new Quaternion().slerp(dobra, PESCOCO / quanto));
  }
}
const desloca = (q: Quadro, y: number, x = 0) => {
  q.hip = [q.hip[0] + x, q.hip[1] + y, q.hip[2]];
};

const FRENTE: Mira = { frente: [0, 0, 1], cima: [0, 1, 0], forca: 0.96 };
const BAIXA: Mira = { frente: [0.3, -0.62, 0.72], cima: [0, 0.76, 0.65], forca: 0.9 };
const ALTA: Mira = { frente: [-0.15, 0.82, 0.55], cima: [0.1, -0.55, 0.83], forca: 0.35 };
/** Em descanso, o escudo guarda o flanco e deixa o rosto e o peito à vista. */
const FLANCO: Mira = { frente: [0.8, 0.05, 0.75], cima: [0.05, 1, -0.05], forca: 0.94 };
const ESCUDO: Mira = { frente: [0.42, 0.02, 1], cima: [-0.1, 1, 0], forca: 0.72 };
const ESCUDO_LEVE: Mira = { ...ESCUDO, forca: 0.35 };
/** A foice de pé, com a ponta no chão. */
const FINCADA: Mira = { frente: [0, 0, 1], cima: [-0.24, 1, 0.12], forca: 0.95 };
/** E recolhida atrás do ombro, enquanto a garra ataca. */
const RECOLHIDA: Mira = { frente: [-0.5, 0.3, 0.8], cima: [-0.75, 0.75, -0.35], forca: 0.93 };
const tiro = (entra = 0.03): Passo => ({
  clipe: 'Pistol_Shoot',
  ate: 0.42,
  vel: 1.25,
  entra,
  mira: { 'arma.R': FRENTE },
});

/** Repete um clipe que fecha em si mesmo. */
const roda = (clipe: string, vezes: number, vel = 1): Passo[] =>
  Array.from({ length: vezes }, (_, i) => ({ clipe, vel, entra: i ? 0.03 : 0.25 }));
const BASE: Papel = {
  garra: '',
  parado: { clipe: 'Idle_Loop' },
  maos: 0.3,
  vida(q, t) {
    const c = t % 9;
    const olha = sobe(3.0, 3.5, c) - sobe(5.6, 6.2, c);
    inclina(q, 'tronco', 0.01 * sin(t * 1.4), 0.03 * sin(t * 0.5));
    inclina(q, 'cabeca', -0.02, 0.1 - olha * 0.42, 0.03 * sin(t * 0.7));
  },
  rosto: (t) => ({ sorriso: 0.45 + 0.25 * sin(t * 0.5) }),
  pisca: 3.6,
  gestos: {
    golpe: {
      passos: roda('Jog_Fwd_Loop', 4),
      vento: 0.75,
      encara: 0.5,
      rosto: () => ({ sorriso: 0.6 }),
      vira: -0.7,
    },
    segundo: {
      passos: [
        { clipe: 'Jump_Start', vel: 1.15, entra: 0.15 },
        { clipe: 'Jump_Loop', ate: 0.12, entra: 0.08 },
        { clipe: 'Jump_Land', vel: 1.05, entra: 0.06 },
      ],
      efeitos: [[1.32, 'poeira']],
      rosto: (t) => ({ grito: janela(0.4, 0.55, 1.1, 1.3, t), sorriso: 0.6 }),
    },
    terceiro: {
      passos: roda('Dance_Loop', 5),
      encara: 0.4,
      rosto: () => ({ sorriso: 1 }),
    },
  },
};
const LUTADOR: Papel = {
  garra: '',
  parado: { clipe: 'Punch_Jab', ate: 0, vel: 0 },
  vida(q, t) {
    // Dança na ponta dos pés, sem parar quieto.
    const b = abs(sin(t * 3.1));
    desloca(q, b * 0.045 - 0.05, sin(t * 1.55) * 0.03);
    inclina(q, 'tronco', 0.03 * b, sin(t * 1.55) * 0.07, 0);
    inclina(q, 'cabeca', -0.1, 0.06 - sin(t * 1.55) * 0.05, 0);
  },
  rosto: (t) => ({ sorriso: 0.25 + 0.2 * sin(t * 0.6), raiva: 0.25 }),
  pisca: 4.1,
  gestos: {
    golpe: {
      // jab, jab, direto, gancho baixo e volta à guarda
      passos: [
        { clipe: 'Punch_Jab', ate: 0.42, vel: 1.35, entra: 0.06 },
        { clipe: 'Punch_Jab', de: 0.05, ate: 0.42, vel: 1.45, entra: 0.08 },
        { clipe: 'Punch_Cross', de: 0.08, ate: 0.72, vel: 1.2, entra: 0.1 },
        { clipe: 'Melee_Hook', vel: 0.95, entra: 0.12 },
        { clipe: 'Melee_Hook_Rec', vel: 0.8, entra: 0.04 },
      ],
      efeitos: [
        [0.15, 'impactoE'],
        [0.43, 'impactoE'],
        [0.86, 'impactoD'],
        [1.42, 'impactoD'],
        [1.42, 'poeira'],
      ],
      rastro: [
        [0.05, 0.3],
        [0.34, 0.55],
        [0.62, 1.0],
        [1.14, 1.55],
      ],
      rosto: (t) => ({ raiva: 0.9, grito: janela(1.1, 1.25, 1.7, 2.1, t) }),
      vira: -0.35,
    },
    segundo: {
      passos: [
        { clipe: 'NinjaJump_Start', vel: 1.25, entra: 0.12 },
        { clipe: 'NinjaJump_Idle_Loop', ate: 0.12, entra: 0.08 },
        { clipe: 'NinjaJump_Land', vel: 1.0, entra: 0.06 },
      ],
      efeitos: [
        [0.12, 'poeira'],
        [0.94, 'poeira'],
      ],
      rosto: (t) => ({ grito: janela(0.1, 0.2, 0.8, 1.0, t), sorriso: sobe(1.2, 1.5, t) }),
    },
    terceiro: {
      passos: [{ clipe: 'Idle_FoldArms_Loop', ate: 2.45, entra: 0.4 }],
      rosto: (t) => ({ sorriso: 0.8 * sobe(0.2, 0.6, t), desdem: 0.5 }),
    },
  },
};

const PAPEIS: Record<Quem, Papel> = {
  'base-m': BASE,
  'base-f': BASE,
  lutador: LUTADOR,
  heroi: {
    garra: 'RL',
    brisa: 0.16,
    parado: { clipe: 'Idle_Loop', mira: { 'arma.L': FLANCO } },
    vida(q, t) {
      inclina(q, 'cabeca', 0, sin(t * 0.37) * 0.12);
    },
    rosto: () => ({ raiva: 0.15 }),
    pisca: 4.7,
    gestos: {
      golpe: {
        passos: [
          { clipe: 'Sword_Regular_Combo', vel: 1.08, entra: 0.18, mira: { 'arma.L': ESCUDO_LEVE } },
        ],
        rastro: [[0.1, 2.0]],
        efeitos: [[1.55, 'poeira']],
        rosto: (t) => ({ raiva: 0.8, grito: janela(1.2, 1.35, 1.8, 2.1, t) }),
        vira: -0.5,
      },
      segundo: {
        passos: [
          { clipe: 'Idle_Shield_Loop', ate: 0.7, entra: 0.2, mira: { 'arma.L': ESCUDO } },
          { clipe: 'Shield_OneShot', vel: 1.0, entra: 0.12, mira: { 'arma.L': ESCUDO } },
        ],
        efeitos: [[1.0, 'poeira']],
        rosto: (t) => ({ raiva: 0.9, grito: janela(0.8, 0.9, 1.2, 1.4, t) }),
        vira: -0.25,
      },
      terceiro: {
        passos: [
          { clipe: 'Sword_Heavy_Combo', vel: 1.05, entra: 0.2, mira: { 'arma.L': ESCUDO_LEVE } },
        ],
        rastro: [[0.2, 3.2]],
        efeitos: [[2.65, 'poeira']],
        rosto: (t) => ({ raiva: 0.9, grito: janela(2.1, 2.3, 2.8, 3.2, t) }),
        vira: -0.5,
      },
    },
  },
  vilao: {
    garra: 'R',
    brisa: 0.1,
    parado: { clipe: 'Idle_Torch_Loop', vel: 0.45, mira: { 'arma.R': FINCADA } },
    vida(q, t) {
      // Curvado, mas de olho em quem olha; de tempos em tempos a cabeça estala para o lado.
      const c = t % 7;
      const estala = sobe(4.2, 4.32, c) * (1 - sobe(6.0, 6.8, c));
      inclina(q, 'tronco', 0.2 + sin(t * 0.85) * 0.03, sin(t * 0.4) * 0.05);
      inclina(q, 'cabeca', -0.2, 0.05, 0.1 - estala * 0.45);
    },
    rosto: (t) => ({ desdem: 0.45 + 0.3 * sin(t * 0.7), raiva: 0.35 }),
    pisca: 9.5,
    // Os dedos dedilham o ar, um depois do outro.
    aperto: (d, t) => 0.24 + 0.16 * sin(t * 1.6 - d * 0.8),
    gestos: {
      golpe: {
        passos: [{ clipe: 'Sword_Heavy_Combo', vel: 0.92, entra: 0.35 }],
        aperto: () => 0.62,
        encara: 0.45,
        rastro: [[0.2, 3.6]],
        efeitos: [[3.0, 'poeira']],
        rosto: (t) => ({ raiva: 1, grito: janela(2.3, 2.6, 3.4, 3.9, t) }),
        vira: -0.5,
      },
      segundo: {
        passos: [
          {
            clipe: 'Zombie_Scratch',
            vel: 0.95,
            entra: 0.25,
            espelho: true,
            mira: { 'arma.R': RECOLHIDA },
          },
        ],
        aperto: (d, t) => 0.05 + 0.6 * janela(0.9, 1.15, 1.6, 2.0, t - d * 0.03),
        arranha: [[0.5, 1.2]],
        ergue: 0.5,
        encara: 0.75,
        rosto: (t) => ({ raiva: 1, grito: janela(0.3, 0.5, 1.2, 1.6, t) }),
        vira: -0.3,
      },
      terceiro: {
        passos: [
          { clipe: 'Spell_Simple_Enter', vel: 0.8, entra: 0.3, mira: { 'arma.R': FINCADA } },
          {
            clipe: 'Spell_Simple_Idle_Loop',
            ate: 1.6,
            entra: 0.1,
            mira: { 'arma.R': FINCADA },
          },
          { clipe: 'Spell_Simple_Exit', vel: 0.7, entra: 0.1, mira: { 'arma.R': FINCADA } },
        ],
        aperto: (d, t) => 0.12 + 0.07 * sin(t * 11 + d * 2.1),
        rosto: (t) => ({ sorriso: janela(0.2, 0.6, 1.8, 2.4, t), raiva: 0.6 }),
      },
    },
  },
  agente: {
    garra: 'R',
    parado: { clipe: 'Idle_Loop', mira: { 'arma.R': BAIXA } },
    vida(q, t) {
      // Varre o lugar com os olhos: vira rápido e para.
      const c = t % 6;
      const olha = sobe(2.2, 2.5, c) - sobe(4.6, 4.95, c);
      inclina(q, 'cabeca', 0, 0.12 - olha * 0.5, -olha * 0.06);
    },
    rosto: () => ({ desdem: 0.2 }),
    pisca: 3.8,
    gestos: {
      golpe: {
        passos: [
          { clipe: 'Pistol_Idle_Loop', ate: 0.45, entra: 0.28, mira: { 'arma.R': FRENTE } },
          tiro(0.05),
          tiro(),
          tiro(),
          { clipe: 'Pistol_Idle_Loop', ate: 0.5, entra: 0.12, mira: { 'arma.R': FRENTE } },
        ],
        efeitos: [
          [0.47, 'tiro'],
          [0.81, 'tiro'],
          [1.14, 'tiro'],
        ],
        rosto: () => ({ raiva: 0.6 }),
      },
      segundo: {
        passos: [{ clipe: 'Pistol_Reload', vel: 1, entra: 0.25, mira: { 'arma.R': ALTA } }],
        rosto: () => ({ desdem: 0.5 }),
      },
      terceiro: {
        passos: [
          { clipe: 'Roll', vel: 1.15, entra: 0.12 },
          { clipe: 'Pistol_Idle_Loop', ate: 0.2, entra: 0.2, mira: { 'arma.R': FRENTE } },
          tiro(0.05),
          tiro(),
          { clipe: 'Pistol_Idle_Loop', ate: 0.4, entra: 0.12, mira: { 'arma.R': FRENTE } },
        ],
        efeitos: [
          [0.55, 'poeira'],
          [1.5, 'tiro'],
          [1.84, 'tiro'],
        ],
        rosto: () => ({ raiva: 0.6 }),
      },
    },
  },
};

const duracao = ({ de = 0, ate, vel = 1, clipe }: Passo, clipes: Clipes) =>
  ((ate ?? clipes.dura(clipe)) - de) / vel;

export function criaAtor(quem: Quem, clipes: Clipes) {
  const papel = PAPEIS[quem];
  let ato: Ato = 'parado';
  let desde = 0;
  let visto = 0;
  let chave = '';
  let trocou = 0;
  let saida: Quadro | null = null;
  let ultimo: Quadro | null = null;
  let vira = 0;
  let encarando = 0;
  let vento = 0;
  let erguido = 0;
  let antes = 0;
  const dedos = [0, 0, 0, 0, 0, 0];

  const le = ({ clipe, de = 0, vel = 1, mira, espelho }: Passo, t: number) => {
    const q = clipes.le(clipe, de + t * vel, espelho);
    for (const [arma, m] of Object.entries(mira ?? {})) clipes.aponta(q, arma, m);
    return q;
  };
  return {
    toca(novo: Ato, agora: number) {
      ato = novo;
      desde = agora;
      visto = -1;
      chave = '';
    },
    cena(agora: number): Cena {
      let gesto = ato === 'parado' ? null : papel.gestos[ato];
      let t = agora - desde;
      let i = 0;
      let inicio = 0;
      if (gesto) {
        while (i < gesto.passos.length) {
          const d = duracao(gesto.passos[i]!, clipes);
          if (t < inicio + d) break;
          inicio += d;
          i += 1;
        }
        if (i === gesto.passos.length) {
          ato = 'parado';
          desde = agora;
          t = 0;
          gesto = null;
        }
      }
      const passo = gesto ? gesto.passos[i]! : papel.parado;
      const nova = gesto ? `${ato}${i}` : 'parado';
      if (nova !== chave) {
        saida = ultimo;
        trocou = agora;
        chave = nova;
      }
      const volta = clipes.dura(passo.clipe) / (passo.vel || 1);
      const alvo = gesto ? le(passo, t - inicio) : le(passo, passo.vel === 0 ? 0 : agora % volta);
      const k = saida ? sobe(0, passo.entra ?? 0.4, agora - trocou) : 1;
      const quadro = saida ? misturaQuadro(saida, alvo, k) : alvo;
      ultimo = quadro;

      // O respiro entra por cima, e some enquanto o corpo age.
      const solto: Quadro = {
        turns: new Map([...quadro.turns].map(([n, q]) => [n, q.clone()])),
        hip: quadro.hip,
      };
      const calmo = gesto ? 1 - sobe(0, 0.15, t) : sobe(0, 0.5, agora - trocou);
      const vivo: Quadro = {
        turns: new Map([...quadro.turns].map(([n, q]) => [n, q.clone()])),
        hip: quadro.hip,
      };
      papel.vida(vivo, agora);
      const final = misturaQuadro(solto, vivo, saida ? calmo : 1);

      const rosto: Rosto = { ...papel.rosto(agora), ...gesto?.rosto?.(t) };
      const c = agora % papel.pisca;
      if (c < 0.16) rosto.piscar = 1 - abs((c / 0.16) * 2 - 1);
      const passou = min(max(agora - antes, 0), 0.05);
      antes = agora;
      vira += ((gesto?.vira ?? 0) - vira) * (1 - Math.exp(-passou * 5));
      vento += ((gesto?.vento ?? papel.brisa ?? 0) - vento) * (1 - Math.exp(-passou * 4));
      erguido += ((gesto?.ergue ?? 0) - erguido) * (1 - Math.exp(-passou * 7));
      if (erguido > 0.002) inclina(final, 'tronco', -erguido);
      encarando += ((gesto?.encara ?? 0) - encarando) * (1 - Math.exp(-passou * 7));
      encara(final, encarando);
      if (papel.maos)
        for (const lado of ['L', 'R'] as const) clipes.relaxa(final, lado, papel.maos);
      const aperto = papel.aperto;
      if (aperto) {
        const quer = (d: number) => gesto?.aperto?.(d, t) ?? aperto(d, agora);
        const chega = passou ? 1 - Math.exp(-passou * 14) : 1;
        dedos.forEach((k, d) => (dedos[d] = k + (quer(d) - k) * chega));
        clipes.garra(final, 'L', (d) => dedos[d]!);
      }
      const efeitos = (gesto?.efeitos ?? [])
        .filter(([quando]) => quando > visto && quando <= t)
        .map(([, e]) => e);
      visto = gesto ? t : -1;
      return {
        rosto,
        quadro: final,
        garra: papel.garra,
        rastro: !!gesto?.rastro?.some(([a, b]) => t >= a && t <= b),
        arranha: !!gesto?.arranha?.some(([a, b]) => t >= a && t <= b),
        efeitos,
        vira: vira % (2 * PI),
        vento,
        agindo: !!gesto,
      };
    },
  };
}
export type Ator = ReturnType<typeof criaAtor>;
