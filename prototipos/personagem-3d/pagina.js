// Liga os botões aos dois bonecos e mede os dois do mesmo jeito.
const $ = (id) => document.getElementById(id);
const conta = new WeakMap();
for (const nome of ['drawElements', 'drawArrays']) { // conta o que cada tela manda desenhar, igual para os dois
  const de = WebGL2RenderingContext.prototype[nome];
  WebGL2RenderingContext.prototype[nome] = function (...a) {
    const c = conta.get(this.canvas) ?? { n: 0, tri: 0 };
    c.n += 1; if (a[0] === 4) c.tri += (nome === 'drawElements' ? a[1] : a[2]) / 3;
    conta.set(this.canvas, c);
    return de.apply(this, a);
  };
}
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;

const PECAS = { moletom: 'Moletom', jaqueta: 'Jaqueta', cavaleiro: 'Cavaleiro', paladino: 'Paladino', samurai: 'Samurai', guardiao: 'Armadura nova' };
const visual = { tronco: 'moletom', pernas: 'moletom', pes: 'moletom', cabelo: 'franja', extra: new Set(['fone']) };
const CORES = { moletom: '#f0932b', jaqueta: '#c0392b', cavaleiro: '#d23b2c', paladino: '#3f7fd0', samurai: '#c22f26', guardiao: '#2f5fc4' };
const PELE = '#e8b48f', CABELO = '#5a3322', OLHOS = '#2c8a9a';

function lista() {
  const t = visual.tronco, com = (x) => visual.extra.has(x);
  const l = [['pescoco', PELE], ['pele', PELE], [`roupa-${t}.tronco`, CORES[t]], [`roupa-${visual.pernas}.pernas`, CORES[visual.pernas]], [`roupa-${visual.pes}.pes`, CORES[visual.pes]],
    ['olhos-anime', OLHOS], ['olhos-piscada', OLHOS], ['olhos-fechados', null], ['sobrancelha-arco', CABELO], ['boca-sorriso', null], ['boca-aberta', null], ['boca-seria', null]];
  const c = visual.cabelo;
  for (const parte of { franja: ['base', 'volume', 'mechas'], longo: ['base', 'volume', 'mechas', 'tras'], rabo: ['base', 'volume', 'mechas', 'tras'] }[c]) l.push([`cabelo-${c}-${parte}`, CABELO]);
  if (t === 'paladino' || t === 'guardiao') l.push([`luva-${t}`, CORES[t]]);
  if (com('fone')) l.push(['chapeu-fone', CORES[t]]);
  if (com('coroa')) l.push(['chapeu-coroa', '#d23b2c']);
  if (com('oculos')) l.push(['oculos-redondo', '#1d1d24']);
  if (com('capa')) l.push(['capa', '#8e2f3c']);
  if (com('espada')) l.push(['esquerda-espada', '#d23b2c']);
  return l;
}
const visualHoje = (base) => ({
  ...base, skin: PELE, eyes: 'anime', eyeColor: OLHOS, brows: 'arco', mouth: 'sorriso', mark: 'limpo', hair: visual.cabelo, hairColor: CABELO,
  outfit: visual.tronco === 'guardiao' ? 'paladino' : visual.tronco, outfitColor: CORES[visual.tronco], hat: visual.extra.has('fone') ? 'fone' : visual.extra.has('coroa') ? 'coroa' : null, hatColor: null,
  glasses: visual.extra.has('oculos') ? 'redondo' : null, back: visual.extra.has('capa') ? 'capa' : null, backColor: '#8e2f3c',
  left: visual.extra.has('espada') ? 'espada' : null, right: null,
});

const grupos = [];
function botoes(id, itens, ativo, acao) {
  for (const [chave, nome] of itens) {
    const b = document.createElement('button');
    b.textContent = nome; b.id = `${id}-${chave}`;
    b.onclick = () => { acao(chave); for (const f of grupos) f(); };
    $(id).append(b);
    const pinta = () => b.setAttribute('aria-pressed', String(ativo(chave)));
    grupos.push(pinta); pinta();
  }
}

// As peças vêm em dois pacotes; no app, cada uma desceria sozinha.
const pacote = new Map();
async function desempacotar() {
  let chegou = 0;
  await Promise.all(['pecas', 'hoje'].map(async (nome) => {
    const r = await buscar(`./${nome}.json`);
    if (!r.ok) throw new Error(nome);
    const leitor = r.body.getReader(), partes = [];
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      partes.push(value); chegou += value.length;
      $('aviso').textContent = `Carregando o boneco… ${(chegou / 1048576).toFixed(1).replace('.', ',')} MB`;
    }
    for (const [arquivo, dados] of JSON.parse(await new Blob(partes).text())) pacote.set(`./${nome}/${arquivo}`, Uint8Array.from(atob(dados), (c) => c.charCodeAt(0)));
  }));
}
const buscar = window.fetch.bind(window);
window.fetch = (url, ...mais) => (pacote.has(url) ? Promise.resolve(new Response(pacote.get(url))) : buscar(url, ...mais));

async function iniciar() {
  await desempacotar();
  const [{ criarPalco, baixado }, { MOVIMENTOS }, hoje] = await Promise.all([import('./palco.js'), import('./movimentos.js'), import('./hoje.js')]);
  const estado = { ver: innerWidth < 700 ? 'novo' : 'ambos', prop: 'anime', anime: true, rosto: false };
  $('vistas').dataset.ver = estado.ver;
  const telas = {};
  for (const lado of ['hoje', 'novo']) { telas[lado] = document.createElement('canvas'); $(`v-${lado}`).append(telas[lado]); }
  const novo = await criarPalco(telas.novo);
  const velho = hoje.createStage(telas.hoje);
  globalThis.demo = { novo, velho, visual }; // para as fotos de conferência

  let bytesHoje = 0;
  const contadas = new Set();
  const pesoHoje = (look) => {
    for (const { name } of hoje.characterLayers(look, false)) {
      const peso = pacote.get(`./hoje/${name}.bin`)?.length;
      if (peso && !contadas.has(name)) { contadas.add(name); bytesHoje += peso; }
    }
  };
  async function vestir() {
    const r = await novo.vestir(lista());
    if (r) $('troca').textContent = r.ficaram === 0 ? '' : `Troca: ${r.entraram} peças entraram, ${r.sairam} saíram e ${r.ficaram} nem foram tocadas (${Math.round(r.ms)} ms).`;
    const look = visualHoje(hoje.DEFAULT_LOOK);
    await velho.wear(look).catch(() => {});
    pesoHoje(look);
  }
  await vestir();
  $('aviso').textContent = '';

  const roupas = Object.entries(PECAS);
  botoes('g-ver', [['ambos', 'Lado a lado'], ['novo', 'Só o protótipo'], ['hoje', 'Só o de hoje']], (k) => estado.ver === k, (k) => { estado.ver = k; $('vistas').dataset.ver = k; medir(); });
  botoes('g-ver', [['rosto', 'De perto'], ['anime', 'Luz nova']], (k) => estado[k], (k) => { estado[k] = !estado[k]; if (k === 'rosto') novo.rosto(estado.rosto); else novo.anime(estado.anime); });
  botoes('g-mov', Object.entries(MOVIMENTOS).map(([k, m]) => [k, m.nome]), (k) => novo.ator.atual() === k, (k) => novo.ator.tocar(k, performance.now() / 1000));
  botoes('g-prop', [['atual', 'A de hoje'], ['anime', 'Anime, cabeça maior'], ['chibi', 'Chibi']], (k) => estado.prop === k, (k) => { estado.prop = k; novo.corpo.proporcao(k); });
  for (const slot of ['tronco', 'pernas', 'pes']) botoes(`g-${slot}`, slot === 'tronco' ? roupas : roupas.filter(([k]) => k !== 'jaqueta'), (k) => visual[slot] === k, (k) => { visual[slot] = k; vestir(); });
  botoes('g-cabelo', [['franja', 'Franja'], ['longo', 'Longo'], ['rabo', 'Rabo de cavalo']], (k) => visual.cabelo === k, (k) => { visual.cabelo = k; vestir(); });
  botoes('g-extra', [['fone', 'Headset'], ['coroa', 'Coroa'], ['oculos', 'Óculos'], ['capa', 'Capa'], ['espada', 'Espada']], (k) => visual.extra.has(k), (k) => {
    const x = visual.extra; if (x.has(k)) x.delete(k); else { x.add(k); if (k === 'fone') x.delete('coroa'); if (k === 'coroa') x.delete('fone'); }
    vestir();
  });

  let giro = 0.3, vel = 0, pega = null;
  const vistas = $('vistas');
  vistas.onpointerdown = (e) => { pega = { x: e.clientX, t: performance.now() }; vel = 0; vistas.setPointerCapture(e.pointerId); };
  vistas.onpointermove = (e) => { if (!pega) return; const d = (e.clientX - pega.x) * 0.011, t = performance.now(); giro += d; vel = vel * 0.4 + (d / Math.max((t - pega.t) / 1000, 0.004)) * 0.6; pega = { x: e.clientX, t }; };
  vistas.onpointerup = vistas.onpointercancel = () => { pega = null; if (calmo) vel = 0; };

  const medir = () => { for (const [lado, palco] of [['hoje', velho], ['novo', novo]]) { const el = $(`v-${lado}`); const w = el.clientWidth, h = el.clientHeight; if (!w) continue; if (lado === 'hoje') palco.resize(w, h); else palco.tamanho(w, h); } };
  new ResizeObserver(medir).observe(vistas); medir();

  const soma = { hoje: 0, novo: 0, n: 0, quadros: 0, desde: performance.now() };
  let antes = performance.now(), visivel = true;
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(vistas);
  const ultimo = {};
  function passo(agora) {
    requestAnimationFrame(passo);
    const dt = Math.min((agora - antes) / 1000, 0.1); antes = agora;
    if (!visivel) { soma.quadros = 0; soma.n = 0; soma.desde = agora; return; } // fora da tela não desenha
    if (!pega) { giro += vel * dt; vel *= Math.exp(-dt * 3); }
    const t = agora / 1000;
    for (const [lado, faz] of [['hoje', () => { velho.turn(giro); velho.live(t); }], ['novo', () => { novo.girar(giro); novo.quadro(calmo ? 1 : t); }]]) {
      if (estado.ver !== 'ambos' && estado.ver !== lado) continue;
      conta.set(telas[lado], { n: 0, tri: 0 });
      const i = performance.now(); faz(); soma[lado] += performance.now() - i;
      ultimo[lado] = conta.get(telas[lado]);
    }
    soma.n += 1; soma.quadros += 1;
    if (agora - soma.desde > 1000) { mostrar(agora); for (const f of grupos) f(); }
  }
  let texto = '';
  function mostrar(agora) {
    const fps = Math.round(soma.quadros * 1000 / (agora - soma.desde));
    const n = (x) => (x === undefined ? '–' : Math.round(x).toLocaleString('pt-BR'));
    const ms = (x) => (soma[x] ? `${(soma[x] / soma.n).toFixed(1).replace('.', ',')} ms` : '–');
    const linhas = [
      ['Quadros por segundo', estado.ver === 'ambos' ? 'os dois juntos' : estado.ver === 'hoje' ? n(fps) : '–', estado.ver === 'hoje' ? '–' : n(fps)],
      ['Preparo de cada quadro', ms('hoje'), ms('novo')],
      // O de hoje desenha duas vezes por quadro quando gira e respira; aqui vale um desenho.
      ['Ordens de desenho', n(ultimo.hoje && ultimo.hoje.n / 2), n(ultimo.novo?.n)],
      ['Triângulos', n(ultimo.hoje && ultimo.hoje.tri / 2), n(ultimo.novo?.tri)],
      ['Peso das peças usadas', `${n(bytesHoje / 1024)} KB`, `${n(baixado.bytes / 1024)} KB`],
    ];
    $('medidas').replaceChildren(...linhas.map((l) => { const tr = document.createElement('tr'); for (const x of l) { const td = document.createElement('td'); td.textContent = x; tr.append(td); } return tr; }));
    texto = `${linhas.map((l) => l.join(' | ')).join('\n')}\n${navigator.userAgent}\n${innerWidth}x${innerHeight} @${devicePixelRatio}`;
    Object.assign(soma, { hoje: 0, novo: 0, n: 0, quadros: 0, desde: agora });
  }
  $('copiar').onclick = async () => { try { await navigator.clipboard.writeText(texto); $('copiar').textContent = 'Copiado'; } catch { $('copiar').textContent = 'Não deu para copiar'; } setTimeout(() => { $('copiar').textContent = 'Copiar medidas'; }, 1800); };
  requestAnimationFrame(passo);
}
iniciar().catch((e) => { $('aviso').textContent = 'Não deu para abrir o 3D neste aparelho.'; console.error(e); });
