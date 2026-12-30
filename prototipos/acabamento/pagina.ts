import type { MoveName } from '../../src/features/characters/motor/movimentos';
import { ENQUADRES, type Visual } from './palco';
import { criaWebGL } from './webgl';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const espera = $('espera');
const pega = async (nome: string) => {
  const r = await fetch(nome);
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  return r;
};
const arquivos = new Map<Visual, Promise<ArrayBuffer>>();
const glb = async (v: Visual) => {
  let f = arquivos.get(v);
  if (!f) {
    f = pega(`modelos/${v}.glb`).then((r) => r.arrayBuffer());
    arquivos.set(v, f);
  }
  return (await f).slice(0);
};
const ossos = await (await pega('modelos/ossos.json')).json();
const dados = { ossos, glb };

const tela = $('tela');
const canvas = document.createElement('canvas');
tela.prepend(canvas);
const motor = await criaWebGL(canvas, dados);
let visual: Visual = 'eclipse';
let giro = 0.3;
let livre = 0;
let pausa = false;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const agora = () => performance.now() / 1000;

const VELHOS: Record<Visual, string> = {
  rua: 'antes/casual.webp',
  guerra: 'antes/guerreiro.webp',
  eclipse: 'antes/lendario.webp',
};
const velho = $('velho') as HTMLImageElement;

function botoes<T extends string>(
  onde: string,
  itens: [T, string][],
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
  $(onde).append(...todos);
}
async function veste(v: Visual) {
  visual = v;
  velho.src = VELHOS[v];
  espera.textContent = 'Carregando o personagem…';
  espera.hidden = false;
  try {
    await motor.veste(v);
    if (visual === v) espera.hidden = true;
    else await motor.veste(visual);
  } catch {
    espera.textContent =
      'Não consegui carregar este visual. Recarregue a página para tentar de novo.';
  }
}
botoes<Visual>(
  'visuais',
  [
    ['rua', 'Casual'],
    ['guerra', 'Guerreiro'],
    ['eclipse', 'Lendário'],
  ],
  visual,
  (v) => void veste(v),
);
botoes(
  'versoes',
  [
    ['novo', 'Piloto'],
    ['velho', 'Como está no site'],
  ],
  'novo',
  (v) => {
    velho.style.display = v === 'velho' ? 'block' : 'none';
  },
);
botoes<MoveName>(
  'moves',
  [
    ['parado', 'Parado'],
    ['combate', 'Combate'],
    ['vitoria', 'Vitória'],
    ['apresentacao', 'Apresentação'],
    ['saudacao', 'Saudação'],
    ['danca', 'Dança'],
  ],
  'parado',
  (m) => motor.toca(m, agora()),
);
botoes(
  'cameras',
  [
    ['corpo', 'Corpo'],
    ['busto', 'Busto'],
    ['rosto', 'Rosto'],
  ],
  'corpo',
  (c) => motor.enquadra(ENQUADRES[c as 'corpo']),
);

let de: number | null = null;
tela.addEventListener('pointerdown', (e) => {
  de = e.clientX;
  tela.setPointerCapture(e.pointerId);
});
tela.addEventListener('pointermove', (e) => {
  if (de === null) return;
  giro += (e.clientX - de) * 0.009;
  de = e.clientX;
  livre = agora() + 4;
});
for (const nome of ['pointerup', 'pointercancel'] as const)
  tela.addEventListener(nome, () => (de = null));
const medida = new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = tela;
  if (w && h) motor.tamanho(w, h, Math.min(devicePixelRatio, 2));
});
medida.observe(tela);
let visivel = true;
new IntersectionObserver(([e]) => (visivel = e?.isIntersecting ?? true)).observe(tela);
let antes = agora();
function anda() {
  const t = agora();
  if (!pausa && visivel && velho.style.display !== 'block') {
    if (!calmo && de === null && t > livre) giro += Math.min(t - antes, 0.05) * 0.16;
    motor.quadro(t, giro);
  }
  antes = t;
  requestAnimationFrame(anda);
}
await veste(visual);
requestAnimationFrame(anda);

/* --- a medição: a mesma cena, o mesmo tamanho, sem o limite da tela --- */
interface Linha {
  nome: string;
  nota: string;
  ms?: number;
  falha?: string;
}
const linhas: Linha[] = [
  { nome: 'Three.js com WebGL', nota: 'O motor do site hoje. 170 KB para baixar.' },
  { nome: 'Three.js com WebGPU', nota: 'A geração nova do mesmo motor. 287 KB.' },
  { nome: 'Babylon.js', nota: 'Outro motor. 1.104 KB.' },
];
function mostra() {
  const pior = Math.max(...linhas.map((l) => l.ms ?? 0), 1);
  $('lista').replaceChildren(
    ...linhas.map((l) => {
      const d = document.createElement('div');
      d.className = 'motor';
      const [b, s, i, barra, dentro] = ['b', 'strong', 'i', 'div', 'span'].map((x) =>
        document.createElement(x),
      ) as HTMLElement[];
      b!.textContent = l.nome;
      s!.textContent =
        l.falha ??
        (l.ms
          ? `${l.ms.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ms por quadro`
          : 'Ainda não medido');
      i!.textContent = l.nota;
      barra!.className = 'barra';
      dentro!.style.width = `${((l.ms ?? 0) / pior) * 100}%`;
      barra!.append(dentro!);
      d.append(b!, s!, i!, barra!);
      return d;
    }),
  );
}
mostra();
const LADO = 900;
async function mede(
  cria: (c: HTMLCanvasElement) => Promise<any>,
  fim: (m: any, c: HTMLCanvasElement) => Promise<void> | void,
) {
  const c = document.createElement('canvas');
  c.style.cssText =
    'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';
  document.body.append(c);
  const m = await cria(c);
  try {
    m.semFogo?.();
    m.tamanho(LADO, LADO, 1);
    m.enquadra(ENQUADRES.corpo);
    await m.veste('eclipse');
    m.toca('combate', 0);
    const roda = async (n: number, de0: number) => {
      const t0 = performance.now();
      for (let i = 0; i < n; i += 1) {
        m.quadro(de0 + i / 60, i * 0.03);
        await fim(m, c);
      }
      return (performance.now() - t0) / n;
    };
    for (let i = 0; i < 12; i += 1) {
      await roda(2, i / 30);
      await new Promise((r) => setTimeout(r, 60)); // deixa os materiais compilarem
    }
    const tempos: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      tempos.push(await roda(12, 1 + i / 5));
      await new Promise((r) => setTimeout(r, 20));
    }
    return tempos.sort((a, b) => a - b)[3] as number;
  } finally {
    m.solta();
    c.remove();
  }
}
/** Espera a placa terminar: sem isso o relógio só mede o envio. */
const pixel = new Uint8Array(4);
const acaba = (_: unknown, c: HTMLCanvasElement) => {
  const gl = c.getContext('webgl2');
  gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
};
function placa() {
  const gl = document.createElement('canvas').getContext('webgl2');
  const x = gl?.getExtension('WEBGL_debug_renderer_info');
  return String((x && gl?.getParameter(x.UNMASKED_RENDERER_WEBGL)) || 'placa não informada');
}
$('mede').onclick = async () => {
  const b = $('mede') as HTMLButtonElement;
  b.disabled = true;
  pausa = true;
  const testes: [
    (c: HTMLCanvasElement) => Promise<any>,
    (m: any, c: HTMLCanvasElement) => Promise<void> | void,
  ][] = [
    [(c) => criaWebGL(c, dados), acaba],
    [
      async (c) => {
        const gpu = (navigator as any).gpu;
        if (!gpu || !(await gpu.requestAdapter())) throw new Error('sem WebGPU');
        return (await import('./webgpu')).criaWebGPU(c, dados);
      },
      async (m) => {
        await m.renderer.backend.device.queue.onSubmittedWorkDone();
      },
    ],
    [async (c) => (await import('./babylon')).criaBabylon(c, dados), acaba],
  ];
  for (const [i, [cria, fim]] of testes.entries()) {
    const l = linhas[i] as Linha;
    $('aparelho').textContent = `Medindo ${l.nome} (${i + 1} de 3)…`;
    await new Promise((r) => setTimeout(r, 80));
    try {
      l.ms = await mede(cria, fim);
      delete l.falha;
    } catch (e) {
      delete l.ms;
      l.falha = String(e).includes('sem WebGPU') ? 'Este navegador não tem' : 'Não rodou aqui';
    }
    mostra();
  }
  $('aparelho').textContent =
    `Medido em ${placa()}, ${LADO} × ${LADO} pontos. Até 16 ms por quadro o movimento fica liso.`;
  pausa = false;
  b.disabled = false;
};
