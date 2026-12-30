import type { Ato, Quem } from './atos';
import { criaPalco, type Ficha, type Vista } from './motor';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const FICHAS: Record<
  Quem,
  { papel: string; nome: string; conceito: string; atos: Record<Exclude<Ato, 'parado'>, string> }
> = {
  heroi: {
    papel: 'Herói lendário',
    nome: 'Aurel, o Bastião da Alvorada',
    conceito:
      'O último guardião de um portão, que virou ele próprio a muralha. A asa de aço e o escudo com o sol nascente são só dele.',
    atos: { golpe: 'Golpe', provoca: 'Bater no escudo', vitoria: 'Erguer a espada' },
  },
  vilao: {
    papel: 'Vilão lendário',
    nome: 'Morghul, o Rei Faminto',
    conceito:
      'Devorou o próprio reino e nunca se saciou. O corpo secou, a coroa cresceu como galhada e um dos braços virou osso.',
    atos: { golpe: 'Ceifar', provoca: 'Fechar a garra', vitoria: 'Rugir' },
  },
  lutador: {
    papel: 'Guerreiro de anime',
    nome: 'Raiden Kuro, o Punho do Temporal',
    conceito:
      'Aprendeu a bater olhando a tempestade. Cada raio que o acertou virou desenho na pele.',
    atos: { golpe: 'Sequência de socos', provoca: 'Chamar para a luta', vitoria: 'Saltar' },
  },
  agente: {
    papel: 'Futurista',
    nome: 'Íris Vektor, a Rastreadora',
    conceito: 'Mapeia zonas onde ninguém volta. Perdeu o braço numa delas e construiu outro.',
    atos: { golpe: 'Atirar', provoca: 'Arma no ombro', vitoria: 'Girar' },
  },
};
const ORDEM = Object.keys(FICHAS) as Quem[];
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
let quem: Quem = 'heroi';
let giro = 0.28;
let alvo: number | null = null;
let solto = 0;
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
async function mostra(q: Quem) {
  quem = q;
  const f = FICHAS[q];
  $('nome').textContent = f.nome;
  $('conceito').textContent = f.conceito;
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
    espera.hidden = true;
  } catch {
    espera.textContent =
      'Não consegui carregar este personagem. Recarregue a página para tentar de novo.';
  }
}
botoes(
  'quem',
  ORDEM.map((q) => [q, FICHAS[q].papel] as const),
  quem,
  (q) => void mostra(q),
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
  solto = agora();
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
void solto;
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
      palco.toca('golpe', 0);
      const roda = (n: number, t0: number) => {
        const a = performance.now();
        for (let i = 0; i < n; i += 1) {
          palco.quadro(t0 + i / 60, i * 0.05);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // espera a placa terminar
        }
        return (performance.now() - a) / n;
      };
      roda(6, 0);
      await new Promise((r) => setTimeout(r, 120));
      const tempos: number[] = [];
      for (let i = 0; i < 7; i += 1) {
        tempos.push(roda(10, 0.2 + i / 6));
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
