/** Efeitos de ação: só existem durante um golpe ou um tiro. Parado, ninguém tem brilho nenhum. */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  type Camera,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  Vector3,
} from 'three';

const VIVE = 0.17;
const FATIAS = 60;
const PLACA = new PlaneGeometry(2, 2);
/** Desenhos de um quadrado só: 0 clarão, 1 fumaça, 2 impacto. */
const DESENHO = `
uniform float uTipo, uIdade, uSemente; uniform vec3 uCor; varying vec2 vUv;
float ruido(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x) + uSemente;
  if (uTipo < 0.5) {
    float ponta = 0.34 + 0.62 * pow(abs(cos(a * 2.5)), 7.0) * (0.7 + 0.3 * sin(a * 3.0 + uSemente));
    float miolo = smoothstep(0.36, 0.10, r), f = smoothstep(ponta, ponta * 0.45, r);
    gl_FragColor = vec4(mix(uCor, vec3(1.0, 0.97, 0.88), miolo) * 2.2, f * (1.0 - uIdade * 0.7));
  } else if (uTipo < 1.5) {
    float borda = 0.80 + 0.035 * sin(a * 3.0 + uSemente * 7.0) + 0.02 * sin(a * 5.0 - uSemente * 3.0);
    float f = smoothstep(borda, borda - 0.62, r);
    gl_FragColor = vec4(uCor * (0.72 + 0.35 * smoothstep(-0.4, 0.6, p.y - p.x * 0.4)), f * 0.55 * (1.0 - smoothstep(0.35, 1.0, uIdade)));
  } else {
    float raio = ruido(vec2(floor(a * 5.5), uSemente)), perto = 0.25 + 0.55 * uIdade + raio * 0.12;
    float risco = smoothstep(0.42, 0.10, abs(fract(a * 5.5) - 0.5)) * step(0.35, raio);
    float f = risco * smoothstep(perto, perto + 0.08, r) * smoothstep(perto + 0.42 * raio + 0.06, perto + 0.10, r);
    float anel = smoothstep(0.05, 0.0, abs(r - 0.22 - uIdade * 0.42)) * (1.0 - uIdade);
    gl_FragColor = vec4(uCor * 1.7, clamp(f + anel, 0.0, 1.0) * (1.0 - smoothstep(0.5, 1.0, uIdade)));
  }
  if (gl_FragColor.a < 0.01) discard;
}`;

interface Vivo {
  mesh: Mesh;
  nasce: number;
  vida: number;
  anda: (mesh: Mesh, k: number, t: number) => void;
}

export function criaEfeitos(cena: Scene) {
  let vivos: Vivo[] = [];
  let clarao = -9;
  const onde = new Vector3();

  const cor = { value: new Color('#ffffff') };
  const risco = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uCor: cor },
    vertexShader:
      'attribute vec2 aVida; varying vec2 vVida; void main(){ vVida = aVida; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uCor; varying vec2 vVida; void main(){
        float cauda = vVida.x, fio = vVida.y;                       // 1 = agora; 1 = ponta da lâmina
        float corpo = smoothstep(1.0 - cauda, 1.0, fio + 0.02) * smoothstep(0.0, 0.35, cauda);
        float gume = smoothstep(0.90, 0.985, fio) * cauda;
        gl_FragColor = vec4(mix(uCor, vec3(1.0), gume * 0.8) * (corpo * 0.75 + gume * 0.9), 1.0); }`,
  });
  /** Um risco no ar: a lâmina usa um, a garra usa um por unha. */
  const criaRisco = () => {
    const fita = new BufferGeometry();
    fita.setAttribute('position', new BufferAttribute(new Float32Array(FATIAS * 6), 3));
    fita.setAttribute('aVida', new BufferAttribute(new Float32Array(FATIAS * 4), 2));
    fita.setIndex(
      Array.from({ length: FATIAS - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => k + i * 2)).flat(),
    );
    const mesh = new Mesh(fita, risco);
    mesh.frustumCulled = false;
    mesh.visible = false;
    cena.add(mesh);
    return { fita, mesh, pontos: [] as { a: Vector3; b: Vector3; t: number }[] };
  };
  const riscos = Array.from({ length: 5 }, criaRisco);

  const solta = (x: Vivo) => {
    x.mesh.removeFromParent();
    (x.mesh.material as ShaderMaterial).dispose();
    if (x.mesh.geometry !== PLACA) x.mesh.geometry.dispose();
  };
  const nasce = (mesh: Mesh, t: number, vida: number, anda: Vivo['anda']) => {
    mesh.frustumCulled = false;
    cena.add(mesh);
    vivos.push({ mesh, nasce: t, vida, anda });
  };
  const desenho = (tipo: number, tom: string, soma: boolean) => {
    const m = new Mesh(
      PLACA,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: soma ? AdditiveBlending : NormalBlending,
        uniforms: {
          uTipo: { value: tipo },
          uIdade: { value: 0 },
          uSemente: { value: Math.random() * 6 },
          uCor: { value: new Color(tom) },
        },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * c; }',
        fragmentShader: DESENHO,
      }),
    );
    m.renderOrder = 5;
    return m;
  };
  const idade = (m: Mesh, k: number) => {
    (m.material as ShaderMaterial).uniforms.uIdade!.value = k;
  };

  return {
    cor: (tom: string) => cor.value.set(tom),
    limpa() {
      vivos.forEach(solta);
      vivos = [];
      for (const r of riscos) {
        r.pontos = [];
        r.mesh.visible = false;
      }
      clarao = -9;
    },
    tiro(boca: Vector3, rumo: Vector3, t: number) {
      clarao = t;
      onde.copy(boca);
      const fogo = desenho(0, '#ffb14a', true);
      fogo.position.copy(boca).addScaledVector(rumo, 0.1);
      nasce(fogo, t, 0.075, (m, k) => {
        m.scale.setScalar(0.4 + 0.12 * k);
        idade(m, k);
      });
      const bala = new Mesh(
        new CylinderGeometry(0.004, 0.016, 1, 6).translate(0, 0.5, 0),
        new MeshBasicMaterial({
          color: new Color('#ffe2a0').multiplyScalar(2),
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      bala.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), rumo);
      nasce(bala, t, 0.13, (m, k) => {
        m.position.copy(boca).addScaledVector(rumo, 0.15 + k * 5.5);
        m.scale.set(1, 1.7, 1);
        (m.material as MeshBasicMaterial).opacity = 1 - k * 0.5;
      });
      const lado = new Vector3().crossVectors(rumo, new Vector3(0, 1, 0)).normalize();
      const solo = boca.clone().addScaledVector(rumo, -0.62);
      const capsula = new Mesh(
        new BoxGeometry(0.02, 0.055, 0.02),
        new MeshBasicMaterial({ color: '#c98f3a' }),
      );
      const [vx, vy, gira] = [0.9 + Math.random() * 0.5, 1.5 + Math.random() * 0.5, 9];
      nasce(capsula, t, 0.75, (m, k) => {
        const s = k * 0.75;
        m.position.copy(solo).addScaledVector(lado, vx * s);
        m.position.y = Math.max(solo.y + vy * s - 5.2 * s * s, 0.03);
        m.rotation.set(s * gira, s * gira * 0.7, 0);
      });
      for (let i = 0; i < 3; i += 1) {
        const fumo = desenho(1, '#c9ccd4', false);
        const [dx, dy] = [Math.random() - 0.5, Math.random() * 0.5];
        nasce(fumo, t + 0.03, 0.55, (m, k) => {
          m.position.copy(boca).addScaledVector(rumo, 0.08 + k * (0.18 + i * 0.12));
          m.position.x += dx * 0.12 * k;
          m.position.y += (0.12 + dy * 0.3) * k;
          m.scale.setScalar(0.05 + 0.13 * Math.sqrt(k));
          idade(m, k);
        });
      }
    },
    impacto(p: Vector3, t: number, tom: string, forte = 1) {
      const m = desenho(2, tom, true);
      m.position.copy(p);
      nasce(m, t, 0.2, (x, k) => {
        x.scale.setScalar((0.42 + 0.25 * k) * forte);
        idade(x, k);
      });
    },
    poeira(p: Vector3, t: number) {
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
        const m = desenho(1, '#a89c90', false);
        const forca = 0.55 + Math.random() * 0.4;
        nasce(m, t, 0.55, (x, k) => {
          const longe = 0.22 + forca * (1 - (1 - k) ** 2);
          x.position.set(p.x + Math.cos(a) * longe, 0.07 + k * 0.14, p.z + Math.sin(a) * longe);
          x.scale.setScalar(0.07 + 0.15 * Math.sqrt(k));
          idade(x, k);
        });
      }
    },
    /** A lâmina (0) ou a unha (1 a 4) deste instante, do meio à ponta. */
    lamina(qual: number, a: Vector3, b: Vector3, t: number) {
      riscos[qual]!.pontos.push({ a: a.clone(), b: b.clone(), t });
    },
    /** Quanto o último tiro ainda ilumina, e de onde. */
    luz: (t: number, alvo: Vector3, camera: Camera) => {
      alvo.copy(onde).applyMatrix4(camera.matrixWorldInverse);
      const s = t - clarao;
      return s >= 0 && s < 0.09 ? 1 - s / 0.09 : 0;
    },
    quadro(t: number) {
      vivos = vivos.filter((x) => {
        const k = (t - x.nasce) / x.vida;
        x.mesh.visible = k >= 0;
        if (k >= 1 || t < x.nasce - 1) {
          solta(x);
          return false;
        }
        x.anda(x.mesh, Math.max(k, 0), t);
        return true;
      });
      for (const r of riscos) {
        r.pontos = r.pontos.filter((p) => t - p.t < VIVE && t >= p.t);
        const { fita, pontos } = r;
        r.mesh.visible = pontos.length > 2;
        if (!r.mesh.visible) continue;
        const curvas = (['a', 'b'] as const).map(
          (l) =>
            new CatmullRomCurve3(
              pontos.map((p) => p[l]),
              false,
              'centripetal',
            ),
        );
        const pos = fita.getAttribute('position') as BufferAttribute;
        const vida = fita.getAttribute('aVida') as BufferAttribute;
        const n = pontos.length - 1;
        const p = new Vector3();
        for (let i = 0; i < FATIAS; i += 1) {
          const u = i / (FATIAS - 1);
          const q = Math.min(Math.floor(u * n), n - 1);
          const quando = pontos[q]!.t + (pontos[q + 1]!.t - pontos[q]!.t) * (u * n - q);
          const novo = 1 - (t - quando) / VIVE;
          curvas.forEach((c, j) => {
            c.getPoint(u, p);
            pos.setXYZ(i * 2 + j, p.x, p.y, p.z);
            vida.setXY(i * 2 + j, novo, j);
          });
        }
        pos.needsUpdate = true;
        vida.needsUpdate = true;
      }
    },
  };
}
