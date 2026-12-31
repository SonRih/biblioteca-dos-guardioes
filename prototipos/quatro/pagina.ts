import type { Ato, Quem } from './atos';
import type { Biblioteca } from './clipes';
import { criaPalco, type Ficha, type Vista } from './motor';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
type Gestos = Record<Exclude<Ato, 'parado'>, string>;
interface Papel {
  papel: string;
  nome: string;
  conceito: string;
  atos: Gestos;
}
const BASE: Papel = {
  papel: 'Skin base',
  nome: 'Guardião iniciante',
  conceito:
    'O ponto de partida: dois corpos, e a cor de cada peça muda na hora. As outras skins vêm por cima, como raras, épicas e lendárias.',
  atos: { golpe: 'Correr', segundo: 'Pular', terceiro: 'Dançar' },
};
const FICHAS: Record<Quem, Papel> = {
  'base-m': BASE,
  'base-f': BASE,
  lutador: {
    papel: 'Guerreiro',
    nome: 'Raiden Kuro, o Punho do Temporal',
    conceito:
      'Aprendeu a bater olhando a tempestade. Juba nova, em mechas com brilho de fio, e a faixa do pescoço no lugar.',
    atos: { golpe: 'Sequência de socos', segundo: 'Salto', terceiro: 'Cruzar os braços' },
  },
  agente: {
    papel: 'Futurista',
    nome: 'Íris Vektor, a Rastreadora',
    conceito:
      'Mapeia zonas onde ninguém volta. O cabelo agora é uma cortina que acompanha a cabeça e abre quando ela rola.',
    atos: { golpe: 'Atirar', segundo: 'Recarregar', terceiro: 'Rolar e atirar' },
  },
  heroi: {
    papel: 'Herói lendário',
    nome: 'Aurel, o Bastião da Alvorada',
    conceito:
      'O último guardião de um portão, que virou ele próprio a muralha. Cabelo refeito, e a capa virou pano de verdade: cai, dobra e não entra mais no corpo.',
    atos: { golpe: 'Combo de espada', segundo: 'Empurrar com o escudo', terceiro: 'Combo pesado' },
  },
  vilao: {
    papel: 'Vilão lendário',
    nome: 'Morghul, o Rei Faminto',
    conceito:
      'Devorou o próprio reino e nunca se saciou. Cabelo com volume e uma garra nova: dedos de osso, unhas em gancho e quatro riscos no ar quando ataca.',
    atos: { golpe: 'Ceifar', segundo: 'Atacar com a garra', terceiro: 'Invocar' },
  },
};
const ORDEM: readonly Quem[] = ['base-m', 'lutador', 'agente', 'heroi', 'vilao'];
const espera = $('espera');
const leve = Math.min(screen.width, screen.height) < 700;
const pega = async (nome: string) => {
  const r = await fetch(nome);
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  return r;
};
const pesos: Partial<Record<Quem, number>> = {};
const dados = {
  ficha: async (q: Quem) => (await pega(`modelos/${q}.json`)).json() as Promise<Ficha>,
  movimentos: async () => (await pega('modelos/movimentos.json')).json() as Promise<Biblioteca>,
  glb: async (q: Quem) => {
    const b = await (await pega(`modelos/${q}${leve ? '-leve' : ''}.glb`)).arrayBuffer();
    pesos[q] = b.byteLength / 1e6;
    return b;
  },
};
const tela = $('tela');
const canvas = document.createElement('canvas');
tela.prepend(canvas);
const palco = criaPalco(canvas, dados);
let quem: Quem = 'base-m';
let giro = 0.28;
let alvo: number | null = null;
let pausa = false;
let rodando = false;
const agora = () => performance.now() / 1000;

function botoes<T extends string>(
  onde: string,
  itens: readonly (readonly [T, string])[],
  inicial: T | null,
  faz: (v: T) => void,
) {
  const todos = itens.map(([valor, nome]) => {
    const b = document.createElement('button');
    b.textContent = nome;
    b.setAttribute('aria-pressed', String(valor === inicial));
    b.onclick = () => {
      for (const x of todos) x.setAttribute('aria-pressed', String(x === b));
      faz(valor);
    };
    return b;
  });
  $(onde).replaceChildren(...todos);
  return todos;
}

/* --- cores da skin base --- */
type Cor = readonly [nome: string, cor: string];
const TECIDO: readonly Cor[] = [
  ['Ardósia', '#4a5468'],
  ['Preto', '#1d1f26'],
  ['Branco', '#e6e6ea'],
  ['Vinho', '#7a2638'],
  ['Laranja', '#d9772b'],
  ['Verde', '#3d6b52'],
  ['Azul', '#2f5fa8'],
  ['Roxo', '#5e4694'],
  ['Rosa', '#d98aa8'],
];
const PECAS: Record<string, { nome: string; cores: readonly Cor[] }> = {
  cabelo: {
    nome: 'Cabelo',
    cores: [
      ['Castanho', '#5a4034'],
      ['Preto', '#23212b'],
      ['Loiro', '#d9b26a'],
      ['Ruivo', '#8a4636'],
      ['Prata', '#c9ccd6'],
      ['Vermelho', '#b3303a'],
      ['Azul', '#3a62b8'],
      ['Verde', '#3f8f74'],
      ['Rosa', '#d77ba4'],
    ],
  },
  olhos: {
    nome: 'Olhos',
    cores: [
      ['Azul', '#3fa9d6'],
      ['Castanho', '#8a5a34'],
      ['Verde', '#4fae6a'],
      ['Âmbar', '#e2a02e'],
      ['Vermelho', '#c93a3a'],
      ['Violeta', '#8a63d2'],
      ['Cinza', '#8d97a6'],
    ],
  },
  pele: {
    nome: 'Pele',
    cores: [
      ['Muito clara', '#f7dccb'],
      ['Clara', '#f3cfb4'],
      ['Morena clara', '#dfae88'],
      ['Morena', '#bf8659'],
      ['Marrom', '#92603e'],
      ['Marrom escura', '#6b432d'],
      ['Retinta', '#4a2e22'],
    ],
  },
  blusa: { nome: 'Moletom', cores: TECIDO },
  detalhe: { nome: 'Mangas', cores: TECIDO },
  cordao: {
    nome: 'Cordão',
    cores: [
      ['Dourado', '#f0a63a'],
      ['Branco', '#e6e6ea'],
      ['Preto', '#1d1f26'],
      ['Vermelho', '#c0392f'],
      ['Azul', '#3a7bd0'],
    ],
  },
  calca: {
    nome: 'Calça',
    cores: [
      ['Azul-escuro', '#3a4358'],
      ['Preto', '#24252c'],
      ['Jeans', '#5d7698'],
      ['Cáqui', '#9a8460'],
      ['Cinza', '#8b8f99'],
      ['Verde', '#4d5b45'],
    ],
  },
  sapato: {
    nome: 'Sapato',
    cores: [
      ['Branco', '#e9e6e0'],
      ['Preto', '#26252a'],
      ['Marrom', '#6d4a33'],
      ['Vermelho', '#b23a3a'],
    ],
  },
};
const escolha: Record<string, string> = {};
let peca = 'cabelo';
const eBase = (q: Quem) => q.startsWith('base');
/** A sobrancelha acompanha o cabelo, um pouco mais escura. */
const escura = (cor: string) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(cor.slice(i, i + 2), 16) * 0.5 + 12)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
function pinta(canal: string, cor: string) {
  palco.tinge(canal, cor);
  if (canal === 'cabelo') palco.tinge('sobrancelha', escura(cor));
}
function paleta() {
  $('cores').replaceChildren(
    ...PECAS[peca]!.cores.map(([nome, cor]) => {
      const b = document.createElement('button');
      b.style.setProperty('--cor', cor);
      b.setAttribute('aria-label', nome);
      b.title = nome;
      b.setAttribute('aria-pressed', String((escolha[peca] ?? palco.partida(peca)) === cor));
      b.onclick = () => {
        escolha[peca] = cor;
        for (const x of $('cores').children) x.setAttribute('aria-pressed', String(x === b));
        pinta(peca, cor);
      };
      return b;
    }),
  );
}
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
async function mostra(q: Quem) {
  quem = q;
  const f = FICHAS[q];
  $('nome').textContent = f.nome;
  $('conceito').textContent = f.conceito;
  $('base').hidden = !eBase(q);
  const atos = Object.entries(f.atos).map(([a, nome]) => {
    const b = document.createElement('button');
    b.textContent = nome;
    b.onclick = () => palco.toca(a as Ato, agora());
    return b;
  });
  $('atos').replaceChildren(...atos);
  espera.textContent = 'Carregando o personagem…';
  espera.hidden = false;
  try {
    await palco.veste(q);
    if (quem !== q) await palco.veste(quem);
    if (eBase(quem)) {
      for (const [canal, cor] of Object.entries(escolha)) pinta(canal, cor);
      paleta();
    }
    espera.hidden = true;
    // Chega em movimento: o golpe principal toca uma vez.
    if (quem === q && !calmo) setTimeout(() => quem === q && palco.toca('golpe', agora()), 700);
  } catch {
    espera.textContent =
      'Não consegui carregar este personagem. Recarregue a página para tentar de novo.';
  }
}
botoes(
  'quem',
  ORDEM.map((q) => [q, FICHAS[q].papel] as const),
  quem,
  (q) => void mostra(eBase(q) ? corpo : q),
);
let corpo: Quem = 'base-m';
botoes(
  'corpos',
  [
    ['base-m', 'Masculino'],
    ['base-f', 'Feminino'],
  ] as const,
  'base-m',
  (q) => void mostra((corpo = q)),
);
botoes(
  'pecas',
  Object.entries(PECAS).map(([k, { nome }]) => [k, nome] as const),
  peca,
  (k) => {
    peca = k;
    paleta();
  },
);
const LADOS = { frente: 0.12, lado: Math.PI / 2, costas: Math.PI, girar: null } as const;
const lados = botoes(
  'lados',
  [
    ['frente', 'Frente'],
    ['lado', 'Lado'],
    ['costas', 'Costas'],
    ['girar', 'Girar sozinho'],
  ] as const,
  'frente',
  (l) => {
    rodando = l === 'girar';
    alvo = LADOS[l];
  },
);
botoes(
  'cameras',
  [
    ['corpo', 'Corpo'],
    ['busto', 'Busto'],
    ['rosto', 'Rosto'],
  ] as const,
  'corpo',
  (v) => palco.ve(v as Vista),
);

let de: number | null = null;
tela.addEventListener('pointerdown', (e) => {
  de = e.clientX;
  alvo = null;
  rodando = false;
  for (const b of lados) b.setAttribute('aria-pressed', 'false');
  tela.setPointerCapture(e.pointerId);
});
tela.addEventListener('pointermove', (e) => {
  if (de === null) return;
  giro += (e.clientX - de) * 0.009;
  de = e.clientX;
});
for (const n of ['pointerup', 'pointercancel'] as const)
  tela.addEventListener(n, () => (de = null));
const medida = new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = tela;
  if (w && h) palco.tamanho(w, h, Math.min(devicePixelRatio, leve ? 1.5 : 2));
});
medida.observe(tela);
let visivel = true;
const olha = new IntersectionObserver(([e]) => (visivel = e?.isIntersecting ?? true));
olha.observe(tela);
let antes = agora();
function anda() {
  const t = agora();
  const dt = Math.min(t - antes, 0.05);
  if (!pausa && visivel) {
    if (rodando) giro += dt * 0.6;
    else if (alvo !== null) {
      const falta = Math.atan2(Math.sin(alvo - giro), Math.cos(alvo - giro));
      giro += falta * Math.min(dt * 6, 1);
    }
    palco.quadro(t, giro);
  }
  antes = t;
  requestAnimationFrame(anda);
}
await mostra(quem);
requestAnimationFrame(anda);

/* --- velocidade --- */
const ms: Partial<Record<Quem, number>> = {};
function lista() {
  $('lista').replaceChildren(
    ...ORDEM.map((q) => {
      const d = document.createElement('div');
      d.className = 'linha';
      const [a, b] = [document.createElement('span'), document.createElement('strong')];
      a.textContent = FICHAS[q].papel;
      const n = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      b.textContent = ms[q]
        ? `${n(ms[q] as number)} ms por quadro, ${n(pesos[q] ?? 0)} MB`
        : 'Ainda não medido';
      d.append(a, b);
      return d;
    }),
  );
}
lista();
const LADO = 900;
$('mede').onclick = async () => {
  const b = $('mede') as HTMLButtonElement;
  b.disabled = true;
  pausa = true;
  const era = quem;
  const gl = palco.renderer.getContext();
  const px = new Uint8Array(4);
  palco.tamanho(LADO, LADO, 1);
  for (const q of ORDEM) {
    $('aparelho').textContent = `Medindo ${FICHAS[q].papel.toLowerCase()}…`;
    try {
      await palco.veste(q);
      let t = agora();
      palco.toca('golpe', t);
      const roda = (n: number) => {
        const a = performance.now();
        for (let i = 0; i < n; i += 1) {
          palco.quadro((t += 1 / 60), i * 0.05);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // espera a placa terminar
        }
        return (performance.now() - a) / n;
      };
      roda(6);
      await new Promise((r) => setTimeout(r, 120));
      const tempos: number[] = [];
      for (let i = 0; i < 7; i += 1) {
        tempos.push(roda(10));
        await new Promise((r) => setTimeout(r, 16));
      }
      ms[q] = tempos.sort((x, y) => x - y)[3] as number;
    } catch {
      delete ms[q];
    }
    lista();
  }
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  $('aparelho').textContent =
    `Medido em ${String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || 'placa não informada')}, ${LADO} × ${LADO} pontos, versão ${leve ? 'leve' : 'completa'}. Até 16 ms o movimento fica liso.`;
  await palco.veste(era);
  const { clientWidth: w, clientHeight: h } = tela;
  palco.tamanho(w, h, Math.min(devicePixelRatio, leve ? 1.5 : 2));
  pausa = false;
  b.disabled = false;
};
