/** Postura e gestos de cada um. A postura parada já conta quem é; nada aqui é compartilhado. */
import type { Limb, Pose } from '../../src/features/characters/motor/movimentos';

type T3 = readonly [number, number, number];
export type Quem = 'heroi' | 'vilao' | 'lutador' | 'agente';
export type Ato = 'parado' | 'golpe' | 'provoca' | 'vitoria';
export type Rosto = Partial<Record<'piscar' | 'raiva' | 'sorriso' | 'grito' | 'desdem', number>>;
export interface Cena {
  pose: Pose;
  rosto: Rosto;
}

const { sin, cos, PI, max, min, floor, abs } = Math;
const sobe = (a: number, b: number, t: number) => {
  const k = min(max((t - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: T3, b: T3, k: number): T3 => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
];
const braco = (to: T3, elbow: T3, wrist: T3 = [0, 0, 0], open = 0): Limb => ({
  to,
  elbow,
  wrist,
  open,
});
const pe = (x: number, z: number, yaw: number, pitch = 0, y = 0) => ({ x, y, z, pitch, yaw });
const misturaBraco = (a: Limb, b: Limb, k: number): Limb => ({
  to: mix3(a.to, b.to, k),
  elbow: mix3(a.elbow, b.elbow, k),
  wrist: mix3(a.wrist, b.wrist, k),
  open: mix(a.open, b.open, k),
});
const misturaPe = (a: Pose['leftFoot'], b: Pose['leftFoot'], k: number) =>
  pe(
    mix(a.x, b.x, k),
    mix(a.z, b.z, k),
    mix(a.yaw, b.yaw, k),
    mix(a.pitch, b.pitch, k),
    mix(a.y, b.y, k),
  );
export const mistura = (a: Pose, b: Pose, k: number): Pose => ({
  seated: false,
  hips: {
    x: mix(a.hips.x, b.hips.x, k),
    y: mix(a.hips.y, b.hips.y, k),
    z: mix(a.hips.z, b.hips.z, k),
    pitch: mix(a.hips.pitch, b.hips.pitch, k),
    yaw: mix(a.hips.yaw, b.hips.yaw, k),
    roll: mix(a.hips.roll, b.hips.roll, k),
  },
  spine: mix3(a.spine, b.spine, k),
  head: mix3(a.head, b.head, k),
  left: misturaBraco(a.left, b.left, k),
  right: misturaBraco(a.right, b.right, k),
  leftFoot: misturaPe(a.leftFoot, b.leftFoot, k),
  rightFoot: misturaPe(a.rightFoot, b.rightFoot, k),
  eyes: null,
  mouth: null,
});

const nova = (p: Omit<Pose, 'seated' | 'eyes' | 'mouth'>): Pose => ({
  seated: false,
  eyes: null,
  mouth: null,
  ...p,
});
const quadril = (x = 0, y = 0, z = 0, pitch = 0, yaw = 0, roll = 0) => ({
  x,
  y,
  z,
  pitch,
  yaw,
  roll,
});

/** Muralha: pés plantados, peito aberto, escudo à frente do flanco, lâmina baixa. */
const HEROI = nova({
  hips: quadril(0, -0.03, 0, 0, 0.1, 0),
  spine: [-0.05, 0.06, 0],
  head: [0.04, -0.18, 0],
  left: braco([0.26, -0.62, 0.52], [1, 0.1, -0.5]),
  right: braco([0.42, -0.86, 0.1], [1, 0, -0.6], [0.55, 0, -0.1]),
  leftFoot: pe(0.1, 0.1, 0.35),
  rightFoot: pe(0.1, -0.1, 0.55),
});
/** Curvado, cabeça pendida para o lado, a garra aberta à frente, a foice fincada. */
const VILAO = nova({
  hips: quadril(0.02, -0.16, -0.04, 0.1, 0.2, 0.05),
  spine: [0.46, -0.1, -0.08],
  head: [-0.36, -0.12, 0.2],
  left: braco([0.52, -0.62, 0.52], [1, 0.25, -0.6], [-0.15, 0.1, 0.1], 0.72),
  right: braco([0.7, -0.26, 0.48], [0.9, -0.6, -0.4], [0.05, 0, -0.42]),
  leftFoot: pe(0.12, 0.26, 0.3),
  rightFoot: pe(0.14, -0.22, 0.6),
});
/** Base larga de luta, punho da frente erguido, o outro na cintura; queixo desafiador. */
const LUTADOR = nova({
  hips: quadril(0, -0.24, 0, 0.04, 0.55, 0),
  spine: [0.1, -0.22, 0.03],
  head: [-0.06, -0.3, -0.1],
  left: braco([0.12, -0.12, 0.78], [1, -0.7, 0], [0, 0, 0], 0),
  right: braco([0.4, -0.44, 0.02], [0.5, 0, -1], [0, 0, 0], 0),
  leftFoot: pe(0.2, 0.34, 0.1),
  rightFoot: pe(0.2, -0.32, 0.95),
});
/** Peso numa perna só, arma apoiada no quadril, mão livre na cintura. */
const AGENTE = nova({
  hips: quadril(0.075, -0.018, 0, 0, -0.22, 0.1),
  spine: [-0.03, 0.12, -0.14],
  head: [0.03, 0.22, 0.1],
  left: braco([0.46, -0.5, -0.02], [1, 0, -0.35], [0.2, 0, -0.5], 0.25),
  right: braco([0.36, -0.52, 0.34], [1, -0.1, -0.7], [-0.45, 0, -0.15]),
  leftFoot: pe(0.015, -0.03, 0.12),
  rightFoot: pe(0.1, 0.14, 0.45),
});
const BASE: Record<Quem, Pose> = { heroi: HEROI, vilao: VILAO, lutador: LUTADOR, agente: AGENTE };
const somaCabeca = (p: Pose, x: number, y: number, z: number) =>
  (p.head = [p.head[0] + x, p.head[1] + y, p.head[2] + z]);
const somaTronco = (p: Pose, x: number, y: number, z: number) =>
  (p.spine = [p.spine[0] + x, p.spine[1] + y, p.spine[2] + z]);
const vai = (p: Pose, lado: 'left' | 'right', b: Limb, k: number) =>
  (p[lado] = misturaBraco(p[lado], b, k));

const RESPIRA: Record<Quem, (p: Pose, t: number, r: Rosto) => void> = {
  heroi(p, t) {
    somaTronco(p, sin(t * 1.3) * 0.02, 0, 0);
    p.hips.y += sin(t * 1.3) * 0.005;
    somaCabeca(p, sin(t * 0.5) * 0.02, sin(t * 0.32) * 0.2, 0);
  },
  vilao(p, t, r) {
    // Lento e pesado; de tempos em tempos a cabeça estala para o outro lado.
    const a = sin(t * 0.85);
    somaTronco(p, a * 0.045, sin(t * 0.4) * 0.04, sin(t * 0.43) * 0.03);
    p.hips.y += a * 0.012;
    const c = t % 7;
    const estala = sobe(4.2, 4.32, c) * (1 - sobe(6.0, 6.8, c));
    somaCabeca(p, 0, estala * 0.18, -estala * 0.52);
    r.desdem = 0.3 + estala * 0.5;
    p.left.open = 0.62 + 0.3 * sin(t * 1.1);
    p.left = braco(
      [p.left.to[0], p.left.to[1] + sin(t * 0.85 + 0.6) * 0.03, p.left.to[2]],
      p.left.elbow,
      [p.left.wrist[0] + sin(t * 1.1) * 0.12, p.left.wrist[1], p.left.wrist[2]],
      p.left.open,
    );
  },
  lutador(p, t, r) {
    const b = abs(sin(t * 2.6));
    p.hips.y += b * 0.03;
    p.hips.x += sin(t * 1.3) * 0.03;
    somaTronco(p, b * 0.02, sin(t * 1.3) * 0.05, 0);
    p.left = braco(
      [p.left.to[0], p.left.to[1] + b * 0.035, p.left.to[2]],
      p.left.elbow,
      p.left.wrist,
      0,
    );
    r.sorriso = 0.25 + 0.2 * sin(t * 0.6);
  },
  agente(p, t, r) {
    const w = sin(t * 0.55);
    p.hips.x += w * 0.018;
    p.hips.roll += w * 0.018;
    somaTronco(p, sin(t * 1.6) * 0.014, 0, -w * 0.02);
    // Varre o lugar com os olhos: vira rápido e para.
    const c = t % 6;
    somaCabeca(
      p,
      0,
      -(sobe(2.2, 2.5, c) - sobe(4.6, 4.95, c)) * 0.62,
      -(sobe(2.2, 2.5, c) - sobe(4.6, 4.95, c)) * 0.1,
    );
    r.desdem = 0.2;
  },
};

interface Gesto {
  dura: number;
  faz: (p: Pose, t: number, r: Rosto) => void;
}
const janela = (a: number, b: number, c: number, d: number, t: number) =>
  sobe(a, b, t) * (1 - sobe(c, d, t));

const GESTOS: Record<Quem, Record<Exclude<Ato, 'parado'>, Gesto>> = {
  heroi: {
    golpe: {
      dura: 2.6,
      faz(p, t, r) {
        const arma = janela(0, 0.45, 0.62, 0.8, t);
        const corta = janela(0.62, 0.84, 1.7, 2.5, t);
        const k = max(arma, corta);
        p.hips.y -= 0.08 * k;
        p.hips.yaw += -0.4 * arma + 0.12 * corta;
        somaTronco(p, 0.06 * k, -0.4 * arma + 0.3 * corta, 0);
        somaCabeca(p, 0, 0.45 * arma - 0.15 * corta, 0);
        p.leftFoot.z += 0.26 * k;
        vai(p, 'right', braco([0.55, 0.72, -0.1], [1, 0.2, 0], [-0.7, 0, 0]), arma);
        vai(p, 'right', braco([-0.18, -0.52, 0.74], [1, -0.2, 0], [0.95, 0, 0.2]), corta);
        vai(p, 'left', braco([0.62, -0.48, 0.22], [1, 0, -0.6]), k);
        r.grito = corta * 0.75 * (1 - sobe(1.2, 1.6, t));
        r.raiva = k * 0.6;
      },
    },
    provoca: {
      dura: 3.4,
      faz(p, t, r) {
        // Bate a espada no escudo duas vezes.
        const k = janela(0, 0.5, 2.8, 3.4, t);
        const bate = max(0, sin((t - 0.6) * 5.2)) * janela(0.6, 0.7, 2.3, 2.5, t);
        vai(p, 'left', braco([0.1, -0.25, 0.7], [1, -0.4, 0]), k);
        vai(
          p,
          'right',
          braco([0.55 - bate * 0.42, -0.1, 0.62], [1, -0.4, 0], [0.1, 0, 0.35 + bate * 0.35]),
          k,
        );
        somaTronco(p, 0.04 * k + bate * 0.05, 0, 0);
        r.raiva = k * 0.5;
      },
    },
    vitoria: {
      dura: 3.6,
      faz(p, t, r) {
        const k = janela(0.1, 0.7, 3.0, 3.6, t);
        vai(p, 'right', braco([0.26, 0.93, 0.18], [1, 0, 0.1], [0.95, 0, 0]), k);
        vai(p, 'left', braco([0.55, -0.55, 0.28], [1, 0.1, -0.6]), k);
        p.head = mix3(p.head, [-0.24, -0.1, 0], k);
        somaTronco(p, -0.1 * k, 0, 0.05 * k);
        r.sorriso = k * 0.6;
      },
    },
  },
  vilao: {
    golpe: {
      dura: 3.0,
      faz(p, t, r) {
        const arma = janela(0, 0.75, 0.95, 1.15, t);
        const ceifa = janela(0.95, 1.25, 2.0, 2.9, t);
        p.hips.yaw += -0.6 * arma + 0.1 * ceifa;
        p.hips.y -= 0.12 * ceifa;
        somaTronco(p, -0.2 * arma + 0.1 * ceifa, -0.45 * arma + 0.3 * ceifa, 0);
        somaCabeca(p, 0, 0.6 * arma - 0.15 * ceifa, 0);
        vai(p, 'right', braco([0.8, 0.38, 0.05], [1, 0.3, -0.2], [-0.5, 0, 0.5]), arma);
        vai(p, 'right', braco([0.1, -0.3, 0.86], [1, 0, 0], [0.55, 0, 0.75]), ceifa);
        vai(p, 'left', braco([0.72, 0.25, 0.35], [1, 0.2, -0.3], [0, 0, 0], 1), max(arma, ceifa));
        r.grito = max(arma * 0.4, ceifa) * (1 - sobe(1.7, 2.1, t));
        r.raiva = max(arma, ceifa);
      },
    },
    provoca: {
      dura: 4.2,
      faz(p, t, r) {
        // Estende a garra devagar e fecha o punho, dedo a dedo.
        const k = janela(0, 1.1, 3.4, 4.2, t);
        const fecha = sobe(1.8, 2.5, t) * (1 - sobe(3.3, 3.8, t));
        vai(
          p,
          'left',
          braco([0.1, -0.02, 0.96], [1, -0.5, 0], [-0.9 + fecha * 0.3, 0, 0], 1 - fecha),
          k,
        );
        somaTronco(p, 0.1 * k, 0.25 * k, 0);
        somaCabeca(p, -0.1 * k, -0.18 * k, -0.35 * k);
        r.sorriso = k * 0.9;
        r.raiva = fecha * 0.6;
      },
    },
    vitoria: {
      dura: 4.0,
      faz(p, t, r) {
        const k = janela(0.1, 1.0, 3.2, 4.0, t);
        p.spine = mix3(p.spine, [-0.34, 0, 0], k);
        p.head = mix3(p.head, [-0.42, 0, 0.1], k);
        p.hips.y += 0.12 * k;
        vai(p, 'left', braco([0.86, 0.1, 0.3], [1, -0.3, -0.4], [-0.6, 0, 0], 1), k);
        vai(p, 'right', braco([0.86, 0.1, 0.3], [1, -0.3, -0.4], [0, 0, 0.2]), k);
        r.grito = janela(1.0, 1.3, 2.8, 3.2, t);
        r.raiva = k * 0.5;
      },
    },
  },
  lutador: {
    golpe: {
      dura: 2.4,
      faz(p, t, r) {
        const j1 = janela(0.05, 0.16, 0.2, 0.36, t);
        const j2 = janela(0.3, 0.42, 0.46, 0.64, t);
        const arma = janela(0.55, 0.85, 0.98, 1.06, t);
        const alto = janela(0.98, 1.1, 1.6, 2.3, t);
        vai(p, 'left', braco([-0.05, 0.02, 0.98], [1, -0.3, 0], [0, 0, 1.2]), max(j1, 0));
        vai(p, 'right', braco([-0.12, 0.02, 0.98], [1, -0.3, 0], [0, 0, 1.2]), j2);
        vai(p, 'right', braco([0.45, -0.7, -0.1], [0.4, 0, -1]), arma);
        vai(p, 'right', braco([0.02, 0.86, 0.46], [0.6, -0.8, 0.3]), alto);
        p.hips.y += -0.14 * arma + 0.26 * alto * (1 - sobe(1.25, 1.6, t));
        p.hips.yaw += -0.3 * j1 - 0.85 * j2 * 0.6 - 0.8 * alto + 0.2 * arma;
        somaTronco(p, 0.1 * arma - 0.16 * alto, -0.25 * j1 + 0.55 * j2 + 0.45 * alto, 0);
        somaCabeca(p, 0, 0.3 * j2, 0);
        r.grito = max(j2 * 0.5, alto * (1 - sobe(1.5, 1.9, t)));
        r.raiva = max(j1, j2, arma, alto);
      },
    },
    provoca: {
      dura: 3.0,
      faz(p, t, r) {
        // "Vem": a mão da frente chama duas vezes.
        const k = janela(0, 0.4, 2.4, 3.0, t);
        const chama = (0.5 - 0.5 * cos((t - 0.5) * 2 * PI * 1.25)) * janela(0.5, 0.6, 2.1, 2.2, t);
        vai(
          p,
          'left',
          braco([0.16, -0.12, 0.88], [1, -0.7, 0], [-0.1, 0, -1.3], 1 - chama * 0.85),
          k,
        );
        somaCabeca(p, -0.1 * k, 0, -0.18 * k);
        r.sorriso = k;
        r.desdem = k * 0.6;
      },
    },
    vitoria: {
      dura: 3.4,
      faz(p, t, r) {
        const k = janela(0.3, 0.6, 2.8, 3.4, t);
        const pulo = t > 0.35 && t < 0.95 ? sin(((t - 0.35) * PI) / 0.6) : 0;
        p.hips.y += pulo * 0.42 + 0.2 * k;
        p.leftFoot.y = pulo * 0.4;
        p.rightFoot.y = pulo * 0.34;
        p.leftFoot.pitch = pulo * 0.6;
        p.rightFoot.pitch = pulo * 0.8;
        p.leftFoot.z -= 0.24 * k;
        p.rightFoot.z += 0.22 * k;
        p.hips.yaw -= 0.4 * k;
        vai(p, 'right', braco([0.2, 0.95, 0.1], [1, 0, 0]), k);
        vai(p, 'left', braco([0.42, -0.42, 0.02], [0.8, 0, -0.8]), k);
        p.head = mix3(p.head, [-0.28, -0.05, 0], k);
        r.grito = k * 0.8 * (1 - sobe(2.0, 2.5, t));
        r.sorriso = k;
      },
    },
  },
  agente: {
    golpe: {
      dura: 3.0,
      faz(p, t, r) {
        const mira = janela(0, 0.35, 2.3, 2.9, t);
        const coice = [0.7, 0.95, 1.2, 1.75].reduce(
          (s, a) => s + janela(a, a + 0.03, a + 0.05, a + 0.2, t),
          0,
        );
        p.hips = {
          ...p.hips,
          x: mix(p.hips.x, 0, mira),
          y: p.hips.y - 0.12 * mira,
          yaw: mix(p.hips.yaw, 0.55, mira),
          roll: mix(p.hips.roll, 0, mira),
        };
        p.leftFoot = misturaPe(p.leftFoot, pe(0.08, 0.26, 0), mira);
        p.rightFoot = misturaPe(p.rightFoot, pe(0.12, -0.26, 0.8), mira);
        p.spine = mix3(p.spine, [0.1 - coice * 0.05, -0.3, 0], mira);
        p.head = mix3(p.head, [0.04, -0.26, 0.1], mira);
        vai(
          p,
          'right',
          braco([-0.02, -0.05, 0.62 - coice * 0.07], [1, -0.6, -0.1], [0.05 + coice * 0.06, 0, 0]),
          mira,
        );
        vai(
          p,
          'left',
          braco([-0.24, -0.08, 0.84 - coice * 0.07], [0.7, -1, 0], [0, 0, -0.9], 0.2),
          mira,
        );
        r.raiva = mira * 0.4;
      },
    },
    provoca: {
      dura: 3.2,
      faz(p, t, r) {
        // Gira a arma para o ombro e chama com dois dedos.
        const k = janela(0, 0.5, 2.6, 3.2, t);
        vai(p, 'right', braco([0.42, -0.1, 0.36], [0.8, -0.8, -0.3], [-0.9, 0, 0]), k);
        vai(
          p,
          'left',
          braco(
            [0.32, 0.3, 0.55],
            [1, -0.7, 0],
            [0, 0.3, sin(t * 7) * 0.25 * janela(0.6, 0.8, 2.2, 2.4, t)],
            0.8,
          ),
          k,
        );
        somaCabeca(p, 0, -0.1 * k, 0.12 * k);
        r.sorriso = k * 0.7;
        r.desdem = 0.4 * k;
      },
    },
    vitoria: {
      dura: 3.4,
      faz(p, t, r) {
        const k = janela(0.1, 0.6, 2.8, 3.4, t);
        const gira = sobe(0.2, 1.0, t);
        p.hips.yaw += gira < 1 ? (gira - 1) * PI * 2 * (t > 0.2 ? 1 : 0) : 0;
        vai(p, 'right', braco([0.3, 0.55, 0.3], [1, -0.5, 0], [0.1, 0, 0]), k);
        vai(p, 'left', braco([0.5, -0.44, 0.0], [1, 0, -0.4], [0.2, 0, -0.5], 0.2), k);
        somaCabeca(p, -0.1 * k, -0.2 * k, 0);
        r.sorriso = k * 0.8;
      },
    },
  },
};

export function criaAtor(quem: Quem) {
  let ato: Ato = 'parado';
  let desde = 0;
  let de: Pose | null = null;
  let ultima: Pose | null = null;
  return {
    toca(novo: Ato, agora: number) {
      de = ultima;
      ato = novo;
      desde = agora;
    },
    cena(agora: number): Cena {
      const pose: Pose = structuredClone(BASE[quem]) as Pose;
      const rosto: Rosto = {};
      if (ato !== 'parado' && agora - desde > GESTOS[quem][ato].dura) this.toca('parado', agora);
      RESPIRA[quem](pose, agora, rosto);
      if (ato !== 'parado') GESTOS[quem][ato].faz(pose, agora - desde, rosto);
      const ciclo = quem === 'vilao' ? 9.5 : 4.1; // o vilão quase não pisca
      const c = agora % ciclo;
      if (c < 0.16 || (quem !== 'vilao' && c > 0.32 && c < 0.45 && floor(agora / ciclo) % 3 === 0))
        rosto.piscar = 1 - abs(((c % 0.32) / 0.16) * 2 - 1);
      const k = sobe(0, 0.35, agora - desde);
      const vista = de && k < 1 ? mistura(de, pose, k) : pose;
      ultima = vista;
      return { pose: vista, rosto };
    },
  };
}
