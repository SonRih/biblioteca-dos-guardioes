/** A conta de luz. CLASSE: 0 pano, 1 couro, 2 metal, 3 esmalte, 4 osso, 5 pele, 6 cabelo, 7 malha técnica, 8 traço, 9 olho, 10 luz, 11 mecha. */
/**
 * A fita de cabelo lê a pintura de fio (tom, brilho, onde o fio acaba) e a cor do ponto.
 * A cor vem em raiz quadrada, para não perder degrau nos tons escuros.
 */
export const FIO = `
vec4 fio = texture2D(map, vMapUv);
{
  float falta = uRasgo + (1.0 - uRasgo) * fio.b - vMapUv.y;
  float borda = clamp(falta / max(fwidth(falta), 1e-5) + 0.5, 0.0, 1.0);
  if (borda <= 0.0) discard;
  diffuseColor = vec4(vColor.rgb * vColor.rgb, borda);
}`;

export const PINTURA = `
vec3 estudio(vec3 r, float rough) {
  float k = mix(0.04, 0.50, rough);
  vec3 c = mix(vec3(0.035, 0.035, 0.05), vec3(0.42, 0.47, 0.60), smoothstep(-k * 0.6, k + 0.20, r.y));
  c = mix(c, vec3(0.10, 0.09, 0.09), smoothstep(-0.05, -0.55, r.y));
  c += vec3(2.3, 2.15, 1.9) * smoothstep(0.86 - k * 0.55, 0.93 + k * 0.22, dot(r, normalize(vec3(-0.62, 0.50, 0.60))));
  c += uFrio * 0.9 * smoothstep(0.84 - k * 0.5, 0.96 + k * 0.15, dot(r, normalize(vec3(0.92, 0.22, 0.10))));
  return c;
}
float brilho(vec3 n, vec3 h, float p, float a, float b) { return smoothstep(a, b, pow(max(dot(n, h), 0.0), p)); }

vec3 pinta(vec3 tinta, vec3 n, vec3 liso, vec3 v, vec3 l, float sombra, vec3 orm) {
#if CLASSE == 10
  return tinta;
#elif CLASSE == 9
  return tinta * mix(vec3(0.66, 0.62, 0.74), vec3(1.05), 0.35 + 0.65 * sombra);
#elif CLASSE == 8
  return tinta * mix(vec3(0.60, 0.55, 0.65), vec3(1.0), sombra) + 0.10 * brilho(n, normalize(l + v), 40.0, 0.3, 0.9) * tinta;
#else
  float ao = orm.r, rough = orm.g;
  #if CLASSE == 5
    n = normalize(mix(n, liso, 0.22));
  #elif CLASSE == 6 || CLASSE == 11
    vec3 fino = n;
    n = normalize(mix(n, liso, 0.62));   // o cabelo pega luz como uma massa só, não fio a fio
  #endif
  #if CLASSE == 11
    float tom = orm.b;
    rough = 0.5;
    tinta *= mix(0.62, 1.16, tom);
  #endif
  float ndl = dot(n, l);
  vec3 h = normalize(l + v);
  float f = 1.0 - max(dot(n, v), 0.0);
  float ocl = (ao - 0.85) * 0.45;
  #if CLASSE == 0 || CLASSE == 7
    float claro = smoothstep(0.02, 0.24, ndl + ocl) * sombra;   // pano: passagem macia
  #elif CLASSE == 5
    float claro = smoothstep(0.02, 0.16, ndl + ocl) * mix(sombra, 1.0, 0.06);
  #elif CLASSE == 11
    // a passagem para a sombra é recortada pelos fios, como num desenho
    float claro = smoothstep(0.06, 0.20, ndl + ocl * 0.8 + (tom - 0.5) * 0.34) * mix(sombra, 1.0, 0.22);
  #elif CLASSE == 6
    float claro = smoothstep(0.10, 0.16, ndl + ocl * 0.6) * mix(sombra, 1.0, 0.25);
  #else
    float claro = smoothstep(0.08, 0.18, ndl + ocl) * sombra;
  #endif
  float cheio = smoothstep(0.52, 0.74, ndl) * sombra;
  vec3 frio = vec3(0.36, 0.36, 0.52);
  #if CLASSE == 5
    frio = vec3(0.66, 0.42, 0.44);
  #elif CLASSE == 4
    frio = vec3(0.50, 0.41, 0.42);
  #elif CLASSE == 6 || CLASSE == 11
    frio = vec3(0.46, 0.40, 0.52);
  #endif
  vec3 cor = tinta * mix(frio, vec3(0.94, 0.91, 0.87), claro) + tinta * cheio * 0.30;
  // luz de céu: o que olha para cima não fica morto na sombra
  cor += tinta * vec3(0.10, 0.12, 0.17) * (0.5 + 0.5 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * n.y) * (1.0 - claro);
  float beira = claro * (1.0 - smoothstep(0.16, 0.40, ndl)) * sombra;
  #if CLASSE == 5
    cor += tinta * vec3(0.34, 0.03, -0.02) * beira;            // sangue na passagem para a sombra
    cor += vec3(0.16, 0.12, 0.10) * brilho(n, h, 26.0, 0.45, 0.95) * claro;
  #elif CLASSE == 4
    cor += tinta * vec3(0.16, 0.08, 0.0) * beira;
  #endif
  #if CLASSE == 6 || CLASSE == 11
  cor *= mix(vec3(0.60, 0.52, 0.66), vec3(1.0), smoothstep(0.10, 0.60, ao));
  #else
  cor *= mix(vec3(0.52, 0.47, 0.58), vec3(1.0), smoothstep(0.12, 0.85, ao));
  #endif

  #if CLASSE == 2
    vec3 r = reflect(-v, n);
    vec3 esp = estudio(r, rough);
    cor = tinta * (0.07 + esp * mix(0.50, 1.0, claro) * 1.45) * mix(0.35, 1.0, ao);
    cor += (tinta * 0.7 + 0.3) * brilho(n, h, mix(160.0, 20.0, rough), 0.35, 0.65) * claro * ao * 0.9;
  #elif CLASSE == 3
    float fr = 0.05 + 0.55 * pow(f, 4.0);
    cor += estudio(reflect(-v, n), rough * 0.8) * fr * ao;
    cor += vec3(0.55, 0.53, 0.50) * brilho(n, h, 90.0, 0.40, 0.62) * claro * ao;
  #elif CLASSE == 1
    cor += (tinta * 1.3 + 0.03) * brilho(n, h, 14.0, 0.45, 1.0) * claro * ao * 0.75;
  #elif CLASSE == 7
    cor += vec3(0.10, 0.11, 0.13) * brilho(n, h, 22.0, 0.35, 0.95) * claro * ao;
  #elif CLASSE == 0
    cor += tinta * pow(f, 3.0) * 0.55 * (0.4 + 0.6 * claro);    // felpa na borda
  #elif CLASSE == 11
    // o brilho corre ao longo do fio e anda com a luz e com quem olha; os riscos pintados o recortam
    vec3 dir = normalize(vFio + fino * (tom - 0.5) * 0.30);
    float th = dot(dir, h);
    float seda = pow(max(1.0 - th * th, 0.0), 24.0) * smoothstep(-0.25, 0.35, ndl);
    float risco = orm.g;
    cor += (tinta * 1.5 + vec3(0.09, 0.085, 0.085)) * risco * smoothstep(0.10, 0.62, seda) * ao * mix(0.25, 1.0, claro);
    cor += tinta * 0.55 * smoothstep(0.45, 0.95, seda) * smoothstep(0.45, 0.8, tom) * ao * claro;
  #elif CLASSE == 6
    // anel de brilho em volta da cabeça, na altura da testa, com a borda recortada pelas mechas
    float grau = normalize(vRepouso * vec3(1.0, 0.92, 1.0)).y + (rough - 0.5) * 0.55 + (dot(fino, liso) - 0.8) * 0.10;
    float faixa = smoothstep(0.66, 0.675, grau) * (1.0 - smoothstep(0.755, 0.77, grau)) * smoothstep(0.35, 0.75, dot(liso, v));
    cor += (tinta * 0.85 + vec3(0.05, 0.045, 0.045)) * faixa * ao * mix(0.15, 0.75, claro);
  #endif

  // recorte: fio frio de um lado, quente do outro; metal e esmalte pegam mais
  float fio = smoothstep(0.62, 0.90, f) * smoothstep(0.25, 0.85, ao);
  #if CLASSE == 5
    fio *= 0.45;
  #elif CLASSE == 0 || CLASSE == 7
    fio *= 0.65;
  #endif
  cor += fio * (uFrio * smoothstep(0.10, 0.65, n.x) * 0.70 + uQuente * smoothstep(0.10, 0.65, -n.x) * 0.35) * (0.22 + tinta * 0.9);
  return cor;
#endif
}`;
