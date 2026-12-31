"""O que vai nas costas (ADR-122): capa, mochilas, instrumentos, lâminas e asas que batem."""

from maos import *  # noqa: F403

CO = dict(parte="costas", pesos="spine01")


def nas_costas(z, folga=0.052, x=0.0):
    """Um ponto das costas por cima da roupa, e a direção para fora."""
    q = C.miolo.ray_cast(Vector((x, 1.2, z)), Vector((0, -1, 0)))[0]
    return np.array([x, q[1] + folga, z])


def alca(s, zona="c", x=0.125, larg=0.050, baixo=2.02, classe="couro", trama_="couro", metal=None):
    """Alça que sai do alto das costas, passa pelo ombro e volta por baixo do braço."""
    topo = [(s * x * 0.80, 2.42, -1), (s * x * 0.92, 2.49, -1), (s * x, 2.535, -1)]
    frente = [(s * x * 1.04, 2.50, 1), (s * x * 1.06, 2.40, 1), (s * x * 1.10, 2.26, 1), (s * x * 1.22, 2.12, 1)]
    a, b = no_peito(topo, 0.050, 0.050), no_peito(frente, 0.054, 0.050)
    a[-1, 2] += 0.012
    lado = np.array([[s * 0.232, -0.040, 2.050], [s * 0.225, 0.050, 2.020]])
    volta_ = no_peito([(s * 0.150, baixo, -1)], 0.058)
    p = curva(np.r_[a, b, lado, volta_], 60)
    n = p - np.c_[p[:, 0] * 0.15, np.full(60, 0.015), p[:, 2]]
    n[:22] += [0, 0, 0.6]
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    peso = lambda co: C.pesos(co, 8, 0.03)  # noqa: E731
    out = [Peca(fita(p, n, larg, 0.012), zona, classe, "costas", trama_, 0, pesponto=[(0.006, 0.010)], pesos=peso, teto=500, quina=False)]
    if metal:
        q = p[27]
        out.append(Peca(fivela(q + n[27] * 0.012, n[27], larg * 1.15, larg * 1.05, 0.006), metal, "metal", "costas", plana=True, pesos=peso, teto=300))
    return out


@peca("costas-capa", {"a": ("Capa", "#a3202c"), "f": ("Forro", "#3a0f16"), "b": ("Barra", OURO), "m": ("Fecho", OURO)}, 1024)
def capa_():
    out = capa(2.52, 0.50, 0.215, 0.50, "a", "f", beira=[(0.012, 0.026, 0, 1)], zona2="b", K=7, L=9)
    t = np.linspace(0, 1, 26)
    for s in (1, -1):
        p, n = Alvo().perto((s * 0.165, -0.10, 2.50))
        out.append(Peca(torno([(0.040, -0.004), (0.042, 0.004), (0.034, 0.012), (0.014, 0.017), (0.001, 0.018)], 24, p + n * 0.050, n), "m", "metal", "costas", plana=True, pesos=_peso_do_peito, teto=300))
        q = curva([p + n * 0.046, (s * 0.200, -0.020, 2.555), (s * 0.190, 0.075, 2.555), (s * 0.175, 0.150, 2.520)], 20)
        out.append(Peca(fita(q, np.c_[q[:, 0] * 0.6, q[:, 1] * 0 + np.linspace(-0.4, 0.7, 20), np.ones(20) * 0.7], 0.090, 0.010), "a", "pano", "costas", "tela", 0.3, zona2=None, pesos=lambda co: C.pesos(co, 8, 0.03), teto=300))
    c = no_peito([(x, 2.47 - 0.055 * (1 - (x / 0.16) ** 2), 1) for x in np.linspace(-0.155, 0.155, 26)], 0.056)
    out += [Peca(q.obj, "m", "metal", "costas", plana=True, pesos=_peso_do_peito, teto=1400) for q in corrente(c, "m", 0.020, 0.0042, "costas", "spine01")]
    _ = t
    return out


@peca("costas-mochila", {"a": ("Mochila", "#3f6fa8"), "b": ("Bolso", "#2f4f7a"), "c": ("Alças", "#3a2417"), "m": ("Metal", OURO)}, 512)
def mochila():
    c = nas_costas(2.16, 0.150)
    corpo_ = caixa(c, (0.360, 0.190, 0.500), None, 0.060, 4)
    divide(corpo_, 1)
    co = pontos(corpo_)
    move(corpo_, co + normais(corpo_) * (0.010 * ruido(co, 7, 2))[:, None])
    out = [Peca(corpo_, "a", "pano", trama="sarja", dobra=0.9, quina=False, **CO, teto=1500)]
    tampa = caixa(c + [0, 0.012, 0.185], (0.378, 0.215, 0.170), None, 0.055, 3)
    out.append(Peca(divide(tampa, 1), "b", "pano", trama="sarja", dobra=0.5, quina=False, **CO, teto=700))
    bol = caixa(c + [0, 0.120, -0.105], (0.250, 0.080, 0.210), None, 0.032, 3)
    out.append(Peca(divide(bol, 1), "b", "pano", trama="sarja", dobra=0.5, quina=False, **CO, teto=600))
    for s in (1, -1):
        out.append(Peca(caixa(c + [s * 0.090, 0.118, 0.075], (0.032, 0.012, 0.190), None, 0.004), "c", "couro", **CO, plana=True, teto=120))
        out.append(Peca(fivela(c + [s * 0.090, 0.128, 0.040], np.array([0, 1.0, 0]), 0.044, 0.046, 0.005), "m", "metal", **CO, plana=True, teto=300))
        out += alca(s, "c", metal="m")
    rolo = tubo([c + [-0.215, 0.010, 0.300], c + [0.215, 0.010, 0.300]], 0.066, 18)
    out.append(Peca(rolo, "a", "pano", trama="trico", dobra=0.2, **CO, teto=300))
    out += [Peca(tubo(np.array([c + [x, 0.010 + 0.070 * math.sin(a), 0.300 + 0.070 * math.cos(a)] for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)]), 0.009, 6, volta=True), "c", "couro", **CO, plana=True, teto=260) for x in (-0.12, 0.12)]
    return out


def _corpo_de_violao(cont, fundo, zona, b, c, classe="placa", escala=1.0):
    p = np.array(cont) * escala
    linhas = [np.c_[p * k, np.full(len(p), h)] @ b.T + c for h, k in ((-fundo / 2, 0.95), (-fundo / 2 + 0.008, 1.0), (fundo / 2 - 0.008, 1.0), (fundo / 2, 0.95))]
    o = aneis(linhas, True)
    edita(o, lambda bm: bmesh.ops.holes_fill(bm, edges=bm.edges))
    return para_fora(o)


@peca("costas-violao", {"a": ("Tampo", "#d9a05a"), "b": ("Lateral e braço", "#6b3f22"), "k": ("Boca e escala", "#23180f"), "c": ("Correia", "#a3202c"), "m": ("Metal", OURO)}, 512)
def violao():
    c = nas_costas(2.02, 0.115)
    g = math.radians(28)
    eixo = np.array([math.sin(g), 0, math.cos(g)])
    fora = np.array([0, 1.0, 0])
    b = np.stack([np.cross(eixo, fora), eixo, fora], 1)
    cont = liso_c([(0, -0.300), (0.150, -0.265), (0.205, -0.140), (0.165, -0.010), (0.115, 0.055), (0.140, 0.140), (0.110, 0.225), (0, 0.250), (-0.110, 0.225), (-0.140, 0.140), (-0.115, 0.055), (-0.165, -0.010), (-0.205, -0.140), (-0.150, -0.265)])
    at_ = lambda u, v, w: b @ np.array([u, v, w]) + c  # noqa: E731
    out = [Peca(_corpo_de_violao(cont, 0.100, "b", b, c), "b", "placa", trama="madeira", dobra=0, quina=False, **CO, teto=700)]
    tampo = _corpo_de_violao(cont, 0.006, "a", b, at_(0, 0, 0.050), escala=0.965)
    out.append(Peca(tampo, "a", "placa", trama="madeira", dobra=0, quina=False, **CO, teto=400))
    pla = dict(**CO, plana=True)
    out += [Peca(torno([(0.056, 0), (0.001, 0.0005)], 28, at_(0, 0.070, 0.0545), fora), "k", "couro", **pla, teto=80), Peca(tubo(np.array([at_(0.062 * math.cos(x), 0.070 + 0.062 * math.sin(x), 0.054) for x in np.linspace(0, 2 * math.pi, 30, endpoint=False)]), 0.0045, 6, volta=True), "m", "metal", **pla, teto=300)]
    out += [Peca(caixa(at_(0, 0.42, 0.045), (0.052, 0.560, 0.030), b, 0.008), "b", "placa", trama="madeira", dobra=0, **CO, teto=160), Peca(caixa(at_(0, 0.355, 0.062), (0.050, 0.610, 0.006), b, 0.001), "k", "couro", **pla, teto=60), Peca(caixa(at_(0, 0.770, 0.040), (0.080, 0.160, 0.026), b, 0.008), "b", "placa", **pla, teto=100), Peca(caixa(at_(0, -0.155, 0.058), (0.110, 0.026, 0.012), b, 0.003), "k", "couro", **pla, teto=60)]
    out.append(Peca(junta([tubo([at_(u, -0.155, 0.066), at_(u * 0.8, 0.70, 0.068)], 0.0014, 4) for u in np.linspace(-0.022, 0.022, 6)]), "m", "metal", **pla, teto=100))
    out.append(Peca(junta([torno([(0.007, 0), (0.009, 0.016), (0.003, 0.020)], 8, at_((0.040 if k % 2 else -0.040), 0.72 + 0.045 * (k // 2), 0.040), b[:, 0] * (1 if k % 2 else -1)) for k in range(6)]), "m", "metal", **pla, teto=200))
    # correia atravessada no peito
    out += correia(Alvo(), (-0.95, 1.96), (0.80, 2.50), "c", 0.052, 0.010, "costas", off=0.052)
    return out


@peca("costas-aljava", {"a": ("Aljava", COURO_), "b": ("Metal", OURO), "p": ("Penas", "#c9583f"), "h": ("Hastes", "#d8b98a")}, 512)
def aljava():
    c = nas_costas(2.22, 0.115, 0.03)
    eixo = np.array([-0.42, 0.02, 1.0])
    eixo /= np.linalg.norm(eixo)
    out = [Peca(torno([(0.050, -0.360), (0.064, -0.350), (0.072, 0.0), (0.088, 0.250), (0.082, 0.250), (0.070, 0.10)], 24, c, eixo, True), "a", "couro", trama="couro", dobra=0.3, pesponto=[(0.012, 0.012)], forro="a", **CO, teto=700)]
    for h, r in ((0.235, 0.090), (0.02, 0.0745), (-0.330, 0.066)):
        out.append(Peca(torno([(r - 0.004, -0.014), (r + 0.004, -0.008), (r + 0.004, 0.008), (r - 0.004, 0.014)], 24, c + eixo * h, eixo, True), "b", "metal", **CO, plana=True, teto=300))
    b = para(eixo)
    r = np.random.default_rng(4)
    for i in range(7):
        a, d = i * 2.4, 0.020 + 0.034 * (i / 6) ** 0.5
        v = b[:, 0] * math.cos(a) * d + b[:, 1] * math.sin(a) * d
        rumo = eixo + v * 0.9
        rumo /= np.linalg.norm(rumo)
        p0 = c + eixo * 0.10 + v
        comp = r.uniform(0.32, 0.40)
        out.append(Peca(tubo([p0, p0 + rumo * comp], 0.0062, 6), "h", "couro", **CO, plana=True, teto=30))
        bb = para(rumo)
        for k in range(3):
            w = bb[:, 0] * math.cos(k * 2.094 + a) + bb[:, 1] * math.sin(k * 2.094 + a)
            q = p0 + rumo * (comp - 0.010)
            f = objeto(np.array([q, q - rumo * 0.105, q - rumo * 0.090 + w * 0.030, q - rumo * 0.012 + w * 0.034]), [(0, 1, 2, 3)], "pena")
            out.append(Peca(f, "p", "pano", **CO, plana=True, teto=4))
    return out + correia(Alvo(), (0.95, 1.96), (-0.80, 2.50), "a", 0.046, 0.010, "costas", off=0.052)


@peca("costas-laminas", {"a": ("Bainhas", "#2a2430"), "b": ("Metal", PRATA), "c": ("Punhos", "#8c1f28"), "d": ("Correias", COURO_)}, 256)
def laminas_():
    out = []
    for k, s in enumerate((1, -1)):
        c = nas_costas(2.18, 0.085 + 0.045 * k)
        e = np.array([s * 0.78, 0, 1.0])
        e /= np.linalg.norm(e)
        b = np.stack([np.cross(e, [0, 1.0, 0]), np.array([0, 1.0, 0]), e], 1)
        col = lambda o, b=b, c=c: move(o, pontos(o) @ b.T + c)  # noqa: E731
        pla = dict(**CO, plana=True)
        a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
        out.append(Peca(col(tubo([(0, 0, -0.62), (0, 0, 0.36)], [0.036, 0.042], perfil=np.c_[np.sin(a), np.cos(a) * 0.45])), "a", "placa", **pla, teto=200))
        out += [Peca(col(tubo([(0, 0, z), (0, 0, z + h)], r, perfil=np.c_[np.sin(a), np.cos(a) * 0.5])), "b", "metal", **pla, teto=120) for z, h, r in ((-0.66, 0.07, 0.038), (0.30, 0.065, 0.047), (-0.10, 0.03, 0.044))]
        out.append(Peca(col(caixa((0, 0, 0.385), (0.170, 0.034, 0.030), None, 0.008)), "b", "metal", **pla, teto=120))
        out.append(Peca(col(tubo([(0, 0, 0.40), (0, 0, 0.62)], 0.021, 10)), "c", "couro", trama="tiras", dobra=0, **CO, teto=140))
        out.append(Peca(col(esfera((0, 0, 0.635), 0.030, 12, 8)), "b", "metal", **pla, teto=160))
    return out + correia(Alvo(), (-0.95, 1.96), (0.80, 2.50), "d", 0.046, 0.010, "costas", off=0.050) + correia(Alvo(), (0.95, 1.96), (-0.80, 2.50), "d", 0.046, 0.010, "costas", off=0.054)


# ---------------------------------------------------------------- asas, com dois ossos cada
RAIZ = np.array([0.085, 0.150, 2.36])


class Asa:
    """Ossos da asa: raiz e meio. Quem monta diz, por ponto, quanto já é da metade de fora."""

    def __init__(self, s, meio):
        self.s, self.raiz, self.meio = s, RAIZ * [s, 1, 1], np.asarray(meio, float) * [s, 1, 1]
        self.nomes = [f"asa1.{'L' if s > 0 else 'R'}", f"asa2.{'L' if s > 0 else 'R'}"]

    def peca(self, o, zona, classe="pano", **k):
        d = (self.meio - self.raiz)[[0, 2]]
        p = Peca(o, zona, classe, "costas", **k)
        p.asa = (self.nomes, lambda co: passo(0.72, 1.18, ((co - self.raiz)[:, [0, 2]] @ d) / (d @ d)), [self.raiz, self.meio])
        return p


def asas_da(*asas):
    return {"asas": [{"ossos": a.nomes, "lado": a.s} for a in asas]}


MEIO_PENA = (0.52, 0.30, 2.72)


def asa_de_pena(s, z_="a", ponta="b", escala=1.0, brilho=None):
    """Braço da asa e três fileiras de penas que se cobrem como telhas."""
    A = Asa(s, MEIO_PENA)
    braco = curva([RAIZ, (0.22, 0.24, 2.56), (0.52, 0.30, 2.76), (0.82, 0.30, 2.70), (1.02, 0.27, 2.52)], 60) * [s, 1, 1]
    out = [A.peca(tubo(braco, np.interp(np.linspace(0, 1, 60), (0, 0.5, 1), (0.036, 0.034, 0.012)), 10), z_, trama="pelo", dobra=0, teto=500)]
    r = np.random.default_rng(6)
    n_ = np.array([s * 0.10, 1.0, 0.05])
    for fila, (n, comp, larg, y, z0, tom_) in enumerate(((17, (0.52, 1.02), 0.105, 0.000, ponta, 0.94), (15, (0.30, 0.56), 0.090, 0.016, z_, 1.0), (15, (0.17, 0.30), 0.078, 0.030, z_, 1.08))):
        for i in range(n):
            t = (i + 0.4) / n
            k = min(int(t * 59), 59)
            p = braco[k] + [0, y - 0.012, 0]
            ang = np.interp(t, (0, 0.35, 0.75, 1), (-0.18, 0.05, 0.62, 1.10)) + r.normal(0, 0.03)
            d = np.array([s * math.sin(ang), -0.10, -math.cos(ang)])
            c = np.interp(t, (0, 0.5, 0.86, 1), (comp[0] * 0.75, comp[0] * 1.25, comp[1], comp[1] * 0.82)) * escala * r.uniform(0.95, 1.05)
            b = para(n_, d)
            lado = np.cross(d / np.linalg.norm(d), n_)
            lado /= np.linalg.norm(lado)
            linhas = []
            for q in np.linspace(0, 1, 9):
                w = larg * 0.5 * (0.35 + 0.65 * passo(0, 0.25, q)) * (1 - passo(0.70, 1.02, q) * 0.94)
                u = np.linspace(-1, 1, 5)
                linhas.append(p + d * c * q + np.outer(u * w, lado) + np.outer(0.10 * w * (1 - u**2) - 0.055 * c * q**2 * 0.6, n_))
            o = folha_de(linhas)
            if (normais(o) @ n_).mean() < 0:
                edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
            base = p.copy()
            claro = lambda co, base=base, d=d, c=c, tom_=tom_, lado=lado: tom_ * (0.74 + 0.34 * np.clip((co - base) @ d / c, 0, 1)) - 0.10 * (np.abs((co - base) @ lado) < 0.002)  # noqa: E731
            out.append(A.peca(o, z0, plana=True, tom=claro, teto=9999))
            _ = b
    return out, A


@peca("costas-asas", {"a": ("Penas", "#f2efe8"), "b": ("Penas longas", "#dfe6f2")}, 256, **asas_da(Asa(1, MEIO_PENA), Asa(-1, MEIO_PENA)))
def asas():
    return asa_de_pena(1)[0] + asa_de_pena(-1)[0]


MEIO_MORCEGO = (0.46, 0.30, 2.92)


def asa_de_couro(s, pele_="a", osso_="b", garra="o", rasgos=()):
    """Asa de dragão: quatro dedos compridos e a membrana entre eles, com a barra em arcos."""
    A = Asa(s, MEIO_MORCEGO)
    S = np.array([s, 1, 1.0])
    raiz, cot = RAIZ, np.array(MEIO_MORCEGO)
    pontas = [np.array(q) for q in ((1.34, 0.22, 2.94), (1.30, 0.26, 2.32), (0.98, 0.30, 1.78), (0.56, 0.28, 1.62))]
    dedos = [curva([cot, cot + (p - cot) * 0.5 + [0, 0.05, 0.10 * (1.2 - 0.3 * k)], p], 30) for k, p in enumerate(pontas)]
    braco = curva([raiz, raiz + (cot - raiz) * 0.45 + [0.02, 0.02, -0.02], cot], 24)
    lado_ = curva([raiz, (0.13, 0.20, 2.05), (0.16, 0.20, 1.78)], 30)
    out = [A.peca(tubo(braco * S, np.linspace(0.044, 0.034, 24), 10), osso_, "couro", trama="couro", dobra=0.2, teto=360)]
    for k, d in enumerate(dedos):
        out.append(A.peca(tubo(d * S, np.linspace(0.026, 0.006, 30), 8), osso_, "couro", trama="couro", dobra=0, teto=300))
    out.append(A.peca(tubo(curva([cot, cot + [0.02, -0.03, 0.09], cot + [0.055, -0.06, 0.150]], 12) * S, np.linspace(0.026, 0.001, 12), 8), garra, "osso", plana=True, teto=140))
    arestas = dedos + [lado_]
    for k in range(4):
        a, b = arestas[k], arestas[k + 1]
        linhas = []
        for v in np.linspace(0, 1, 15):
            i = v * 29
            p, q = (d[int(i)] * (1 - i % 1) + d[min(int(i) + 1, 29)] * (i % 1) for d in (a, b))
            u = np.linspace(0, 1, 13)[:, None]
            m = p * (1 - u) + q * u
            fundo = np.sin(u[:, 0] * math.pi)
            m[:, 1] += 0.045 * fundo * v  # barriga
            meio = (a[0] + b[0]) / 2
            m += (meio - m) * (0.22 * fundo * v**3)[:, None]  # a barra recolhe em arco
            linhas.append(m * S)
        o = folha_de(linhas)
        if normais(o)[:, 1].mean() < 0:
            edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
        for r_ in rasgos:
            if r_[0] == k:
                recorta(o, r_[1])
        divide(o, 1)
        veias = [np.array([linhas[j][int(x)] * (1 - x % 1) + linhas[j][min(int(x) + 1, 12)] * (x % 1) for j, x in enumerate(np.linspace(6, w, 15))]) for w in (3.0, 6.0, 9.0)]
        out.append(A.peca(o, pele_, "couro", trama="couro", dobra=0.4, costuras=[(veias, 0.0032, -0.24, 0)], beira=[(0, 0.012, -0.18)], teto=700, quina=False))
    return out, A


@peca("costas-morcego", {"a": ("Membrana", "#7a2a34"), "b": ("Braço e dedos", "#3a1a24"), "o": ("Garras", "#e0d2b0")}, 1024, **asas_da(Asa(1, MEIO_MORCEGO), Asa(-1, MEIO_MORCEGO)))
def morcego():
    return asa_de_couro(1)[0] + asa_de_couro(-1)[0]


@peca("costas-jato", {"a": ("Tanques", "#e9e6e0"), "b": ("Encaixes", "#3a3f4a"), "c": ("Faixas", "#d23b2c"), "g": ("Fogo", "#6fe0ff"), "d": ("Alças", "#23232b")}, 256)
def jato():
    c = nas_costas(2.16, 0.105)
    out = [Peca(caixa(c, (0.150, 0.110, 0.380), None, 0.026, 3), "b", "placa", trama=None, dobra=0.2, **CO, teto=260)]
    pla = dict(**CO, plana=True)
    for s in (1, -1):
        k = c + [s * 0.135, 0.030, 0.0]
        faixa_ = lambda q, n, t, k=k: passo(0.026, 0.023, np.abs(q[:, 2] - k[2] - 0.115))  # noqa: E731
        out.append(Peca(torno([(0.001, 0.300), (0.040, 0.292), (0.072, 0.262), (0.086, 0.205), (0.088, -0.150), (0.074, -0.205), (0.058, -0.220)], 28, k), "a", "placa", trama=None, dobra=0, estampa=faixa_, zona2="c", quina=False, **CO, teto=900))
        out += [Peca(torno([(0.052, -0.215), (0.060, -0.235), (0.082, -0.300), (0.076, -0.302), (0.050, -0.235)], 26, k, None, True), "b", "metal", **pla, teto=360), Peca(torno([(0.091, -0.010), (0.094, 0), (0.091, 0.010)], 28, k + [0, 0, -0.10], None, True), "b", "metal", **pla, teto=260), Peca(esfera(k + [0, 0, 0.305], 0.016, 12, 8), "c", "luz", **pla, teto=120)]
        p = k - [0, 0, 0.285]
        out.append(Peca(torno([(0.054, 0.02), (0.060, -0.040), (0.044, -0.130), (0.016, -0.235), (0.001, -0.290)], 16, p), "g", "luz", plana=True, parte="costas", grade=Corda([p + [0, 0, 0.02], p - [0, 0, 0.290]], "spine01", f"fogo{s}", 3), tom=lambda co, p=p: 1.05 - 0.45 * np.clip((p[2] - co[:, 2]) / 0.29, 0, 1), teto=300))
        out += alca(s, "d", metal="b")
    return out


__all__ = [n for n in dir() if not n.startswith("__")]

if __name__ == "__main__":
    import sys

    roda(sys.argv[1:])
