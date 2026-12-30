/** A pintura: a mesma conta nos três motores. */
export const ANIME = `
vec3 ceu(vec3 r, float rough) {
  // Um estúdio desenhado: teto claro, faixa de horizonte escura, chão morno e duas janelas.
  float k = mix(0.05, 0.45, rough);
  vec3 c = mix(vec3(0.05, 0.05, 0.09), vec3(0.50, 0.58, 0.80), smoothstep(-k, k + 0.25, r.y));
  c += vec3(1.9, 1.75, 1.5) * smoothstep(0.80 - k * 0.4, 0.90 + k * 0.3, dot(r, normalize(vec3(-0.55, 0.55, 0.62))));
  c += uFrio * 1.1 * smoothstep(0.78 - k * 0.4, 0.95 + k * 0.2, dot(r, normalize(vec3(0.9, 0.15, 0.25))));
  c += uQuente * 0.10 * smoothstep(0.1, -0.7, r.y);
  return c;
}
vec3 anime(vec3 tinta, vec3 n, vec3 liso, vec3 v, vec3 l, float sombra, vec3 orm, float pele) {
  float ao = orm.r, rough = orm.g, metal = orm.b;
  float ndl = dot(mix(n, liso, pele * 0.75), l);
  // Duas faixas: a borda da sombra é marcada, e a luz cheia vem em um degrau suave.
  float claro = smoothstep(0.10, 0.22, ndl + (ao - 0.85) * 0.45) * sombra;
  float cheio = smoothstep(0.55, 0.70, ndl) * sombra;
  vec3 frio = mix(vec3(0.40, 0.38, 0.62), vec3(0.74, 0.46, 0.50), pele);
  vec3 cor = tinta * mix(frio, vec3(0.96, 0.92, 0.90), claro) + tinta * cheio * 0.34;
  // Beira da sombra mais viva, como tinta.
  float beira = claro * (1.0 - smoothstep(0.22, 0.36, ndl)) * sombra;
  cor += tinta * mix(vec3(0.05, 0.0, 0.04), vec3(0.30, 0.05, 0.02), pele) * beira;
  cor *= mix(vec3(0.62, 0.56, 0.70), vec3(1.0), smoothstep(0.15, 0.85, ao));
  // Metal: reflete o estúdio em degraus.
  vec3 r = reflect(-v, n);
  vec3 esp = ceu(r, rough);
  vec3 ferro = tinta * (0.16 + esp * mix(0.55, 1.0, claro) * 1.25) * mix(0.45, 1.0, ao);
  cor = mix(cor, ferro, metal);
  // Brilho recortado.
  vec3 h = normalize(l + v);
  float s = pow(max(dot(n, h), 0.0), mix(220.0, 12.0, rough));
  cor += (tinta * 0.8 + 0.25) * smoothstep(0.35, 0.65, s) * (1.0 - rough) * claro * ao * (1.0 - pele) * mix(0.55, 1.5, metal);
  // Cabelo: faixa de brilho em volta da cabeça.
  if (vRepouso.y > 2.86 && metal < 0.1 && pele < 0.5) {
    vec3 cima = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float t = dot(n, normalize(v + cima * 0.95)) + (orm.g - 0.5) * 0.5;
    cor += (tinta * 2.6 + vec3(0.03, 0.03, 0.05)) * smoothstep(0.955, 0.985, t) * ao * mix(0.4, 1.0, claro);
  }
  // Luz de recorte: quente de um lado, fria do outro.
  float f = 1.0 - max(dot(n, v), 0.0);
  float fio = smoothstep(0.55, 0.86, f) * smoothstep(0.2, 0.8, ao);
  cor += fio * (uFrio * smoothstep(0.05, 0.6, n.x) * 0.85 + uQuente * smoothstep(0.05, 0.6, -n.x) * 0.50 * (1.0 - claro * 0.6)) * (0.30 + tinta * 0.9) * mix(1.0, 0.5, pele);
  return cor;
}`;
