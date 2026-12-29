// O palco do protótipo: carrega peças, veste no esqueleto e desenha com luz de anime.
import {
  BackSide, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, PCFShadowMap, Scene, ShaderChunk, ShadowMaterial, SkinnedMesh,
  TorusGeometry, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { criarCorpo } from './corpo.js';
import { criarAtor } from './movimentos.js';

const loader = new GLTFLoader();
const guardadas = new Map();
export const baixado = { bytes: 0, arquivos: 0 };

/** Cada peça desce uma vez e fica guardada; a mesma malha serve a qualquer cor. */
function peca(nome) {
  if (!guardadas.has(nome)) {
    guardadas.set(nome, (async () => {
      const r = await fetch(`./pecas/${nome}.bin`);
      if (!r.ok) throw new Error(nome);
      const zip = await r.arrayBuffer(); // comprimido, como as peças do app
      baixado.bytes += zip.byteLength; baixado.arquivos += 1;
      const dados = await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const { scene } = await loader.parseAsync(dados, '');
      const partes = [];
      scene.updateMatrixWorld(true);
      scene.traverse((m) => {
        if (!m.isMesh) return;
        const g = m.geometry;
        for (const [de, para] of [['color', 'aCor'], ['_acabamento', 'aFim']]) { g.setAttribute(para, g.getAttribute(de)); g.deleteAttribute(de); }
        partes.push({ geometria: g, lugar: m.matrixWorld.clone(), vidro: m.material.name === 'vidro' });
      });
      return partes;
    })());
    guardadas.get(nome).catch(() => guardadas.delete(nome));
  }
  return guardadas.get(nome);
}

const VERTICE = `
attribute vec4 aCor; attribute vec4 aFim;
varying vec4 vCor; varying vec4 vFim; varying vec3 vRepouso;`;
// A rampa: luz e sombra com borda marcada, no lugar do degradê contínuo que dá cara de massinha.
const LUZ = ShaderChunk.lights_physical_pars_fragment.replace(
  'vec3 irradiance = dotNL * directLight.color;',
  `float rampa = mix(smoothstep(0.02, 0.30, dotNL) * 0.80 + dotNL * 0.24, dotNL, max(uMetal, 1.0 - uAnime));
   vec3 irradiance = rampa * directLight.color;`,
);
const TRAMA = `
float fio(vec2 p) { vec2 q = p * 420.0; float a = sin(q.x) * 0.5 + 0.5, b = sin(q.y) * 0.5 + 0.5; float x = step(0.5, fract((floor(q.x / 6.2832) + floor(q.y / 6.2832)) * 0.5)); return mix(a, b, x); }
float grao(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;

const ligado = { value: 1 };

function material(opcoes) {
  const m = new MeshStandardMaterial({ side: DoubleSide, transparent: opcoes.vidro, opacity: opcoes.vidro ? 0.28 : 1, depthWrite: !opcoes.vidro });
  m.userData.tinta = { value: new Color(opcoes.cor ?? '#ffffff') };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTinta: m.userData.tinta, uAnime: ligado, uPele: { value: opcoes.pele ? 1 : 0 }, uCabelo: { value: opcoes.cabelo ? 1 : 0 }, uChapado: { value: opcoes.chapado ? 1 : 0 } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uPele, uAnime;${VERTICE}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        // Rosto: a luz lê uma forma lisa, e não cada relevo. É o truque dos jogos de anime para a sombra não sujar a face.
        vec3 lugar = (bindMatrix * vec4(position, 1.0)).xyz;
        if (uPele > 0.5 && lugar.y > 2.40) objectNormal = normalize(mix(objectNormal, normalize((lugar - vec3(0.0, 2.72, -0.10)) * vec3(1.0, 0.55, 1.0)), uAnime * 0.86));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCor = aCor; vFim = aFim; vRepouso = (bindMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uTinta; uniform float uAnime, uPele, uCabelo, uChapado; varying vec4 vCor; varying vec4 vFim; varying vec3 vRepouso; float uMetal = 0.0;${TRAMA}`)
      .replace('#include <lights_physical_pars_fragment>', LUZ)
      .replace('#include <color_fragment>', `
        vec3 cor = vCor.rgb * vCor.rgb * 1.6;
        cor = mix(cor, cor / 0.8469 * uTinta, vCor.a);
        uMetal = vFim.y;
        // Tecido: a trama aparece de perto e some de longe, sem textura para baixar.
        float pano = uAnime * smoothstep(0.55, 0.7, vFim.x) * (1.0 - vFim.y) * (1.0 - uPele) * (1.0 - uCabelo) * (1.0 - uChapado);
        vec3 longe = fwidth(vRepouso) * 420.0;
        float some = 1.0 - smoothstep(0.8, 2.6, max(longe.x, longe.y));
        vec2 onde = vRepouso.xy + vRepouso.z * vec2(1.0, 0.0);
        float manchas = sin(onde.x * 9.0 + sin(onde.y * 13.0)) * sin(onde.y * 11.0 + sin(onde.x * 7.0));
        cor *= 1.0 + pano * (manchas * 0.035 - (1.0 - fio(onde)) * 0.11 * some);
        diffuseColor.rgb = cor;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFim.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFim.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cor * vFim.z * 8.0 + cor * uChapado * 0.35;')
      .replace('#include <aomap_fragment>', `
        float canto = mix(1.0, vFim.w, uAnime);
        reflectedLight.indirectDiffuse *= canto * mix(vec3(1.0), vec3(1.16, 0.94, 0.90), uPele * uAnime);
        reflectedLight.indirectSpecular *= canto;
        reflectedLight.directDiffuse *= mix(vec3(1.0), mix(vec3(0.62, 0.52, 0.62), vec3(1.0), smoothstep(0.30, 0.86, canto)), uAnime);
        {
          vec3 olho = normalize(vViewPosition);
          float beira = pow(1.0 - saturate(dot(normal, olho)), 3.2);
          vec3 cima = normalize((viewMatrix * vec4(0.45, 0.8, -0.5, 0.0)).xyz);
          totalEmissiveRadiance += uAnime * beira * smoothstep(-0.1, 0.7, dot(normal, cima)) * (cor * 0.9 + 0.06) * vec3(1.0, 0.84, 0.62) * (1.0 - uChapado);
          // Cabelo: a faixa de brilho em volta da cabeça, quebrada em fios.
          vec3 baixo = normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz);
          vec3 fio_ = normalize(baixo - normal * dot(baixo, normal));
          float risco = grao(vec3(atan(vRepouso.x, vRepouso.z) * 46.0, 0.0, 0.0));
          vec3 meio_ = normalize(olho + normalize((viewMatrix * vec4(-0.3, 0.9, 0.5, 0.0)).xyz));
          float t = dot(fio_, meio_) + (risco - 0.5) * 0.10;
          float faixa = smoothstep(0.955, 0.995, sqrt(max(1.0 - t * t, 0.0)));
          totalEmissiveRadiance += uAnime * uCabelo * faixa * canto * (cor * 1.5 + 0.035);
        }`);
  };
  m.customProgramCacheKey = () => 'peca-v1';
  return m;
}

/** O contorno: a mesma malha, um pouco maior e do avesso, na cor da peça bem escura. */
function contorno(tinta) {
  const m = new MeshBasicMaterial({ side: BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTinta = tinta;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCor; varying vec4 vCor;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vCor = aCor;
        vec3 fora = normalize(transformedNormal);
        mvPosition.xyz += fora * 0.0011 * -mvPosition.z * 0.62;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTinta; varying vec4 vCor;')
      .replace('#include <color_fragment>', 'vec3 cor = vCor.rgb * vCor.rgb * 1.6; cor = mix(cor, cor / 0.8469 * uTinta, vCor.a); diffuseColor.rgb = cor * vec3(0.20, 0.13, 0.15);');
  };
  m.customProgramCacheKey = () => 'contorno-v1';
  return m;
}

const CHAPADO = /^(olhos|sobrancelha|boca)/;

export async function criarPalco(tela, { sombras = true } = {}) {
  const renderer = new WebGLRenderer({ canvas: tela, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = sombras;
  renderer.shadowMap.type = PCFShadowMap;
  const cena = new Scene();
  const sala = new PMREMGenerator(renderer);
  cena.environment = sala.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.32;
  sala.dispose();
  cena.add(new HemisphereLight('#cfd6ff', '#6a4a52', 0.75));
  const sol = new DirectionalLight('#fff0da', 2.5);
  sol.position.set(-2.6, 5.4, 5.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1536, 1536);
  Object.assign(sol.shadow.camera, { left: -1.7, right: 1.7, top: 2.1, bottom: -2.1, near: 2, far: 13 });
  sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.018; sol.shadow.radius = 2.5;
  sol.target.position.set(0, 1.5, 0);
  const frio = new DirectionalLight('#9fb8ff', 0.5); frio.position.set(4.2, 2.4, 1.5);
  const tras = new DirectionalLight('#ffb765', 1.5); tras.position.set(2.4, 4, -4);
  cena.add(sol, sol.target, frio, tras);

  const disco = new Mesh(new CylinderGeometry(0.86, 0.94, 0.12, 72), new MeshStandardMaterial({ color: '#1b1b20', roughness: 0.4, metalness: 0.4 }));
  disco.position.y = -0.045;
  const aro = new Mesh(new TorusGeometry(0.88, 0.014, 10, 90), new MeshBasicMaterial({ color: '#ffc061' }));
  aro.rotation.x = Math.PI / 2; aro.position.y = 0.012;
  const chao = new Mesh(new CircleGeometry(0.86, 48), new ShadowMaterial({ opacity: 0.55 }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = 0.0165; chao.receiveShadow = true;
  cena.add(disco, aro, chao);

  const camera = new PerspectiveCamera(17.4, 0.8, 1, 40);
  const corpo = criarCorpo(await (await fetch('./pecas/esqueleto.json')).json());
  const ator = criarAtor();
  const vestidas = new Map(); // peça → malhas na cena
  let pedido = 0, giro = 0.16, perto = 0, pertoAlvo = 0, altura = 3.1, ocupada = false, antes = 0;
  let traço = true;

  function por(nome, partes, cor) {
    const malhas = [];
    for (const { geometria, lugar, vidro } of partes) {
      const slot = nome.split('-')[0];
      const m = material({ cor, vidro, pele: slot === 'pele' || slot === 'pescoco' || nome === 'corpo', cabelo: slot === 'cabelo' || slot === 'sobrancelha', chapado: CHAPADO.test(nome) });
      const malha = new SkinnedMesh(geometria, m);
      malha.bind(corpo.skeleton, lugar);
      malha.frustumCulled = false;
      malha.castShadow = !vidro && !malha.material.userData.chapado && !CHAPADO.test(nome);
      malha.receiveShadow = !vidro;
      malha.renderOrder = vidro ? 2 : 0;
      cena.add(malha); malhas.push(malha);
      if (!vidro && !CHAPADO.test(nome)) {
        const linha = new SkinnedMesh(geometria, contorno(m.userData.tinta));
        linha.bind(corpo.skeleton, lugar);
        linha.frustumCulled = false; linha.userData.linha = true; linha.visible = traço;
        cena.add(linha); malhas.push(linha);
      }
    }
    return malhas;
  }
  const tirar = (nome) => { for (const m of vestidas.get(nome) ?? []) { cena.remove(m); m.material.dispose(); } vestidas.delete(nome); };

  return {
    renderer, corpo, ator,
    /** `lista`: pares [peça, cor]. Só entra e sai o que mudou; o resto do boneco nem percebe. */
    async vestir(lista) {
      const meu = ++pedido, inicio = performance.now();
      const novas = lista.filter(([nome]) => !vestidas.has(nome));
      const prontas = await Promise.all(novas.map(async ([nome]) => peca(nome)));
      if (meu !== pedido) return null;
      const quer = new Set(lista.map(([nome]) => nome));
      let sairam = 0;
      for (const nome of [...vestidas.keys()]) if (!quer.has(nome)) { tirar(nome); sairam += 1; }
      novas.forEach(([nome, cor], i) => vestidas.set(nome, por(nome, prontas[i], cor)));
      for (const [nome, cor] of lista) for (const m of vestidas.get(nome)) if (m.material.userData.tinta) m.material.userData.tinta.value.set(cor ?? '#ffffff');
      ocupada = lista.some(([nome]) => nome.startsWith('esquerda'));
      return { entraram: novas.length, sairam, ficaram: lista.length - novas.length, ms: performance.now() - inicio };
    },
    girar(angulo) { giro = angulo; },
    rosto(sim) { pertoAlvo = sim ? 1 : 0; },
    anime(sim) { ligado.value = sim ? 1 : 0; traço = sim; for (const ms of vestidas.values()) for (const m of ms) if (m.userData.linha) m.visible = sim; },
    tamanho(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    quadro(agora) {
      const dt = Math.min(Math.max(agora - antes, 0.001), 0.1); antes = agora;
      const p = ator.pose(agora, ocupada);
      corpo.posar(p, giro, dt, [Math.sin(agora * 1.3) * 0.02, -0.03 - Math.sin(agora * 0.9) * 0.025]);
      const mostra = (nome, sim) => { for (const m of vestidas.get(nome) ?? []) m.visible = sim; };
      const olhos = p.pisca ? 'fechados' : p.olhos ?? 'anime';
      for (const o of ['anime', 'piscada', 'fechados']) mostra(`olhos-${o}`, o === olhos);
      for (const b of ['sorriso', 'aberta', 'seria']) mostra(`boca-${b}`, p.boca === b);
      altura += (corpo.topo() - altura) * (1 - Math.exp(-dt * 6));
      perto += (pertoAlvo - perto) * (1 - Math.exp(-dt * 7));
      const meio = altura * 0.5 + 0.02, longe = (altura + 0.62) / (2 * Math.tan((17.4 * Math.PI) / 360)) / Math.min(1, camera.aspect / 0.72);
      const alvoY = meio + (altura - 0.42 - meio) * perto;
      camera.position.set(0, alvoY + 0.7 * (1 - perto) + 0.1, longe * (1 - 0.66 * perto));
      camera.lookAt(0, alvoY, 0);
      renderer.render(cena, camera);
    },
  };
}
