import { Vector3 } from 'three';

type Three = [number, number, number];

/** Como um chapéu, uma faixa ou um fone acomoda o cabelo (ADR-122), no corpo de origem. */
export interface Cap {
  /** O plano da beira: `normal · p = altura`. Num chapéu, o cabelo acima dele cabe dentro do elipsoide. */
  normal: Three;
  altura: number;
  centro: Three;
  raio: Three;
  /** Faixa, tiara e fone: só apertam o que fica a esta distância do plano; o resto continua solto. */
  cinta?: number;
  /** Só deste lado da cabeça: a tiara não aperta a nuca. */
  rumo?: Three;
  /** Capuz e capacete: o cabelo que sairia por baixo não aparece (no capuz, só o da frente). */
  fecha?: 'tudo' | 'costas';
}

/** Quanto o cabelo que sai de baixo do chapéu pode abrir, por medida que desce. */
const FLARE = 1.2;
const [BELOW, FREE] = [0.2, 0.46];
/** No capuz, as mechas à frente disto passam pela abertura do rosto. */
const OPENING = 0.1;
/** A faixa aperta por inteiro até a beira dela, e solta o cabelo aos poucos. */
const LOOSEN = 0.075;

const fade = (from: number, to: number, x: number) => {
  const k = Math.min(Math.max((x - from) / (to - from), 0), 1);
  return 1 - k * k * (3 - 2 * k);
};

/** Leva um ponto do cabelo para onde ele cabe. */
export function press({ normal, altura, centro, raio, cinta, rumo }: Cap, at: Three): Three {
  const p = new Vector3(...at);
  const n = new Vector3(...normal);
  const middle = new Vector3(...centro);
  const over = p.dot(n) - altura;
  const size = (d: Vector3) => new Vector3(d.x / raio[0], d.y / raio[1], d.z / raio[2]).length();
  if (cinta !== undefined || over > 0) {
    const d = p.clone().sub(middle);
    const far = size(d);
    if (far <= 1) return at;
    const near = rumo ? 1 - fade(-0.03, 0.07, d.dot(new Vector3(...rumo))) : 1;
    const k = cinta === undefined ? 1 : near * fade(cinta, cinta + LOOSEN, Math.abs(over));
    return p.lerp(d.multiplyScalar(0.98 / far).add(middle), k).toArray() as Three;
  }
  // Abaixo da beira, a mecha sai rente à cabeça e abre devagar: sem isto a franja atravessa a aba.
  const k = fade(BELOW, FREE, -over);
  if (k === 0) return at;
  const onPlane = p.clone().addScaledVector(n, -over).sub(middle);
  const axis = n.clone().multiplyScalar(onPlane.dot(n));
  const side = onPlane.sub(axis);
  const far = size(side) / Math.sqrt(Math.max(1 - size(axis) ** 2, 0.05));
  const most = 1 + FLARE * -over;
  if (far <= most) return at;
  return p.addScaledVector(side, (most / far - 1) * k).toArray() as Three;
}

/** Se este ponto do cabelo (no lugar de origem) fica escondido por um capuz ou capacete. */
export function tucksAway({ normal, altura, fecha }: Cap, at: Three): boolean {
  if (!fecha || new Vector3(...at).dot(new Vector3(...normal)) > altura) return false;
  return fecha === 'tudo' || at[2] < OPENING;
}
