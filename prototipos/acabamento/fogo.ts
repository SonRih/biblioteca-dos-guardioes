/** Fogo e brasas do lendário: a chama nasce na lâmina e nas costas e sobe; nada é imagem pronta. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  DoubleSide,
  type IUniform,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

const RUIDO = `
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ru(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * ru(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;
/** Cor da chama em degraus, como pintura: borda escura, corpo vivo e miolo claro. */
const COR = `
vec4 chama(float f, vec3 cor){
  float fora = smoothstep(0.20, 0.26, f), meio = smoothstep(0.40, 0.46, f), dentro = smoothstep(0.62, 0.70, f);
  vec3 c = mix(cor * vec3(0.55, 0.16, 0.12), cor, meio);
  c = mix(c, vec3(1.25, 0.72, 0.26), dentro);
  return vec4(c, fora);
}`;

const ESPADA = {
  at: new Vector3(-0.46916, 1.7558, 0.60115),
  up: new Vector3(0.23718, 0.76103, 0.60381).normalize(),
};

export function criaFogo(tempo: IUniform<number>, cor: string) {
  const uCor = { value: new Color(cor) };
  const base = { transparent: true, depthWrite: false, side: DoubleSide };
  const costas = new Mesh(
    new PlaneGeometry(3.0, 3.9),
    new ShaderMaterial({
      ...base,
      uniforms: { uTempo: tempo, uCor },
      vertexShader:
        'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTempo; uniform vec3 uCor; varying vec2 vUv; ${RUIDO} ${COR}
        void main(){ vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y); float t = uTempo;
          p.x += (ru(vec2(p.y * 3.0 - t * 1.3, t * 0.4)) - 0.5) * 0.22 * p.y;
          float n = fb(vec2(p.x * 3.4, p.y * 2.3 - t * 1.05) + fb(vec2(p.x * 2.0 + 9.0, p.y * 1.6 - t * 0.7)) * 0.9);
          float corpo = 1.0 - smoothstep(0.20, 0.74, abs(p.x) / (0.95 - p.y * 0.35));
          float alto = smoothstep(0.0, 0.22, p.y) * (1.0 - p.y * 0.86);
          vec4 c = chama((n * 1.15 - 0.22) * corpo * alto * 1.95, uCor);
          gl_FragColor = vec4(c.rgb * 0.62, c.a * 0.50); }`,
    }),
  );
  costas.position.set(0, 1.72, -0.75);
  costas.renderOrder = -5;
  const lamina = new Mesh(
    new PlaneGeometry(0.62, 2.0),
    new ShaderMaterial({
      ...base,
      blending: AdditiveBlending,
      uniforms: { uTempo: tempo, uCor },
      vertexShader:
        'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTempo; uniform vec3 uCor; varying vec2 vUv; ${RUIDO} ${COR}
        void main(){ vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y); float t = uTempo;
          float n = fb(vec2(p.x * 2.6 + (ru(vec2(p.y * 5.0 - t * 2.2, 3.0)) - 0.5) * 1.1, p.y * 5.0 - t * 2.4));
          float corpo = 1.0 - smoothstep(0.16, 0.82, abs(p.x) + p.y * 0.12);
          float f = (n * 1.35 - 0.20) * corpo * smoothstep(0.0, 0.10, p.y) * smoothstep(1.0, 0.72, p.y) * 1.5;
          vec4 c = chama(f, uCor);
          gl_FragColor = vec4(c.rgb * c.a * 0.46, c.a); }`,
    }),
  );
  lamina.matrixAutoUpdate = false;
  lamina.renderOrder = 5;
  const n = 110;
  const semente = new Float32Array(n * 3).map(() => Math.random());
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(semente, 3));
  const brasas = new Points(
    geo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTempo: tempo, uCor, uEscala: { value: 1 } },
      vertexShader: `uniform float uTempo, uEscala; varying float vA; void main(){ vec3 s = position;
        float t = fract(uTempo * (0.10 + s.z * 0.12) + s.x * 7.0 + s.y * 3.0);
        float a = s.x * 6.2832 + sin(uTempo * 0.6 + s.y * 20.0) * 0.4;
        vec3 p = vec3(cos(a) * (0.35 + s.y * 1.0), t * 3.6, sin(a) * (0.35 + s.y * 0.9));
        p.x += sin(t * 9.0 + s.z * 30.0) * 0.08;
        vA = smoothstep(0.0, 0.1, t) * (1.0 - t) * (0.6 + 0.4 * sin(uTempo * 11.0 + s.z * 60.0));
        vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
        gl_PointSize = (0.012 + s.y * 0.020) * uEscala * projectionMatrix[1][1] / gl_Position.w; }`,
      fragmentShader: `uniform vec3 uCor; varying float vA; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = abs(q.x) + abs(q.y); if (d > 1.0) discard;
        gl_FragColor = vec4((uCor * 1.6 + 0.5 * smoothstep(0.6, 0.0, d)) * vA, vA); }`,
    }),
  );
  brasas.frustumCulled = false;
  const [m, x, y, z, o] = [
    new Matrix4(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
  ];
  return {
    itens: [costas, lamina, brasas],
    /** A chama da lâmina segue a mão e olha para a câmera. */
    segue(mao: Matrix4, camera: Camera, alto: number) {
      y.copy(ESPADA.up).transformDirection(mao);
      o.copy(ESPADA.at).addScaledVector(ESPADA.up, 1.08).applyMatrix4(mao);
      z.copy(camera.position).sub(o).normalize();
      x.crossVectors(y, z).normalize();
      z.crossVectors(x, y);
      lamina.matrix.copy(m.makeBasis(x, y, z)).setPosition(o);
      (brasas.material as ShaderMaterial).uniforms.uEscala!.value = alto;
    },
  };
}
