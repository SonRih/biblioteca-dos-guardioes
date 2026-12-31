import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  CatmullRomCurve3,
  Color,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  type Material,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  OneFactor,
  type Object3D,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';

/** Efeitos de ação: só existem durante um golpe ou um tiro. Parado, ninguém tem brilho nenhum (ADR-121). */

const TRAIL_SECONDS = 0.17;
const SLICES = 60;
const QUAD = new PlaneGeometry(2, 2);
/** Soma luz ao que está atrás, e vale também sobre a página, onde a tela do 3D é transparente. */
const GLOW = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
} as const;
const KINDS = { flare: 0, smoke: 1, hit: 2 } as const;
/** Os desenhos de um quadrado só. */
const SPRITE = `
uniform float uTipo, uIdade, uSemente, uLuz; uniform vec3 uCor; varying vec2 vUv;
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
  #include <colorspace_fragment>
  if (uLuz > 0.5) gl_FragColor.rgb *= gl_FragColor.a;
}`;

interface Live {
  mesh: Mesh;
  born: number;
  life: number;
  move: (age: number) => void;
}

/** `stage` é o que guarda a figura: os efeitos andam na mesma medida que ela. */
export function createBursts(stage: Object3D) {
  let living: Live[] = [];
  let flash = -9;
  const muzzle = new Vector3();
  const tone = { value: new Color('#ffffff') };
  const streakPaint = new ShaderMaterial({
    ...GLOW,
    side: DoubleSide,
    uniforms: { uCor: tone },
    vertexShader:
      'attribute vec2 aVida; varying vec2 vVida; void main(){ vVida = aVida; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uCor; varying vec2 vVida; void main(){
      float cauda = vVida.x, fio = vVida.y;                       // 1 = agora; 1 = ponta da lâmina
      float corpo = smoothstep(1.0 - cauda, 1.0, fio + 0.02) * smoothstep(0.0, 0.35, cauda);
      float gume = smoothstep(0.90, 0.985, fio) * cauda;
      vec3 c = mix(uCor, vec3(1.0), gume * 0.8) * (corpo * 0.75 + gume * 0.9);
      gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
      #include <colorspace_fragment>
    }`,
  });
  /** Um risco no ar: a lâmina usa um, a garra usa um por unha. */
  const streaks = Array.from({ length: 5 }, () => {
    const ribbon = new BufferGeometry();
    const spots = new BufferAttribute(new Float32Array(SLICES * 6), 3);
    const ages = new BufferAttribute(new Float32Array(SLICES * 4), 2);
    ribbon.setAttribute('position', spots);
    ribbon.setAttribute('aVida', ages);
    ribbon.setIndex(
      Array.from({ length: SLICES - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => k + i * 2)).flat(),
    );
    const mesh = new Mesh(ribbon, streakPaint);
    mesh.frustumCulled = false;
    mesh.visible = false;
    stage.add(mesh);
    return { mesh, spots, ages, points: [] as { near: Vector3; far: Vector3; at: number }[] };
  });

  const drop = ({ mesh }: Live) => {
    mesh.removeFromParent();
    (mesh.material as Material).dispose();
    if (mesh.geometry !== QUAD) mesh.geometry.dispose();
  };
  const spawn = (mesh: Mesh, born: number, life: number, move: Live['move']) => {
    mesh.frustumCulled = false;
    stage.add(mesh);
    living.push({ mesh, born, life, move });
  };
  const sprite = (kind: keyof typeof KINDS, color: string) => {
    const glows = kind !== 'smoke';
    const age = { value: 0 };
    const mesh = new Mesh(
      QUAD,
      new ShaderMaterial({
        ...(glows ? GLOW : { transparent: true, depthWrite: false, blending: NormalBlending }),
        uniforms: {
          uTipo: { value: KINDS[kind] },
          uIdade: age,
          uSemente: { value: Math.random() * 6 },
          uLuz: { value: glows ? 1 : 0 },
          uCor: { value: new Color(color) },
        },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * c; }',
        fragmentShader: SPRITE,
      }),
    );
    mesh.renderOrder = 5;
    return { mesh, age };
  };

  return {
    /** A cor do corte e do impacto de quem está em cena. */
    dye(color: string) {
      tone.value.set(color);
    },
    clear() {
      living.forEach(drop);
      living = [];
      for (const streak of streaks) {
        streak.points = [];
        streak.mesh.visible = false;
      }
      flash = -9;
    },
    shot(from: Vector3, way: Vector3, now: number) {
      flash = now;
      muzzle.copy(from);
      const start = from.clone();
      const course = way.clone();
      const along = (mesh: Mesh, far: number) =>
        mesh.position.copy(start).addScaledVector(course, far);
      const fire = sprite('flare', '#ffb14a');
      along(fire.mesh, 0.1);
      spawn(fire.mesh, now, 0.075, (age) => {
        fire.mesh.scale.setScalar(0.4 + 0.12 * age);
        fire.age.value = age;
      });
      const tracer = new MeshBasicMaterial({
        color: new Color('#ffe2a0').multiplyScalar(2),
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const bullet = new Mesh(
        new CylinderGeometry(0.004, 0.016, 1, 6).translate(0, 0.5, 0),
        tracer,
      );
      bullet.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), course);
      spawn(bullet, now, 0.13, (age) => {
        along(bullet, 0.15 + age * 5.5);
        bullet.scale.set(1, 1.7, 1);
        tracer.opacity = 1 - age * 0.5;
      });
      const side = new Vector3().crossVectors(course, new Vector3(0, 1, 0)).normalize();
      const breech = start.clone().addScaledVector(course, -0.62);
      const shell = new Mesh(
        new BoxGeometry(0.02, 0.055, 0.02),
        new MeshBasicMaterial({ color: '#c98f3a' }),
      );
      const [out, up] = [0.9 + Math.random() * 0.5, 1.5 + Math.random() * 0.5];
      spawn(shell, now, 0.75, (age) => {
        const time = age * 0.75;
        shell.position.copy(breech).addScaledVector(side, out * time);
        shell.position.y = Math.max(breech.y + up * time - 5.2 * time * time, 0.03);
        shell.rotation.set(time * 9, time * 6.3, 0);
      });
      for (let i = 0; i < 3; i += 1) {
        const { mesh, age: uniform } = sprite('smoke', '#c9ccd4');
        const [dx, dy] = [Math.random() - 0.5, Math.random() * 0.5];
        spawn(mesh, now + 0.03, 0.55, (age) => {
          along(mesh, 0.08 + age * (0.18 + i * 0.12));
          mesh.position.x += dx * 0.12 * age;
          mesh.position.y += (0.12 + dy * 0.3) * age;
          mesh.scale.setScalar(0.05 + 0.13 * Math.sqrt(age));
          uniform.value = age;
        });
      }
    },
    hit(spot: Vector3, now: number, strength = 1) {
      const { mesh, age: uniform } = sprite('hit', `#${tone.value.getHexString()}`);
      mesh.position.copy(spot);
      spawn(mesh, now, 0.2, (age) => {
        mesh.scale.setScalar((0.42 + 0.25 * age) * strength);
        uniform.value = age;
      });
    },
    /** A poeira que sai dos pés. */
    dust(now: number) {
      for (let i = 0; i < 9; i += 1) {
        const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
        const force = 0.55 + Math.random() * 0.4;
        const { mesh, age: uniform } = sprite('smoke', '#a89c90');
        spawn(mesh, now, 0.55, (age) => {
          const far = 0.22 + force * (1 - (1 - age) ** 2);
          mesh.position.set(Math.cos(angle) * far, 0.07 + age * 0.14, Math.sin(angle) * far);
          mesh.scale.setScalar(0.07 + 0.15 * Math.sqrt(age));
          uniform.value = age;
        });
      }
    },
    /** Onde está a lâmina (0) ou a unha (1 a 4) neste instante, do meio à ponta. */
    trail(which: number, near: Vector3, far: Vector3, now: number) {
      streaks[which]?.points.push({ near: near.clone(), far: far.clone(), at: now });
    },
    /** Quanto o último tiro ainda ilumina, de 0 a 1, e de onde (`out`, visto da câmera). */
    flash(now: number, out: Vector3, camera: Camera) {
      out.copy(muzzle).applyMatrix4(camera.matrixWorldInverse);
      const since = now - flash;
      return since >= 0 && since < 0.09 ? 1 - since / 0.09 : 0;
    },
    at(now: number) {
      living = living.filter((item) => {
        const age = (now - item.born) / item.life;
        item.mesh.visible = age >= 0;
        if (age >= 1 || now < item.born - 1) {
          drop(item);
          return false;
        }
        item.move(Math.max(age, 0));
        return true;
      });
      for (const streak of streaks) {
        streak.points = streak.points.filter(({ at }) => now - at < TRAIL_SECONDS && now >= at);
        const { mesh, points, spots, ages } = streak;
        mesh.visible = points.length > 2;
        if (!mesh.visible) continue;
        const curves = [points.map(({ near }) => near), points.map(({ far }) => far)].map(
          (line) => new CatmullRomCurve3(line, false, 'centripetal'),
        );
        const last = points.length - 1;
        const spot = new Vector3();
        for (let i = 0; i < SLICES; i += 1) {
          const u = i / (SLICES - 1);
          const index = Math.min(Math.floor(u * last), last - 1);
          const from = points[index]?.at ?? now;
          const to = points[index + 1]?.at ?? now;
          const fresh = 1 - (now - from - (to - from) * (u * last - index)) / TRAIL_SECONDS;
          curves.forEach((curve, edge) => {
            curve.getPoint(u, spot);
            spots.setXYZ(i * 2 + edge, spot.x, spot.y, spot.z);
            ages.setXY(i * 2 + edge, fresh, edge);
          });
        }
        spots.needsUpdate = true;
        ages.needsUpdate = true;
      }
    },
    dispose() {
      this.clear();
      streakPaint.dispose();
      for (const { mesh } of streaks) mesh.geometry.dispose();
    },
  };
}
export type Bursts = ReturnType<typeof createBursts>;
