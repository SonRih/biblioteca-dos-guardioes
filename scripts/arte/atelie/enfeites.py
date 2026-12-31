"""Óculos, máscaras, brincos, colares, pulsos e o que vai nas costas, no estilo novo (ADR-122)."""

from chapeus import *  # noqa: F403

LENTE, AR = "#23304a", dict(parte="rosto", pesos="head")
OLHO = np.array([0.0775, 0, 2.765])


# ---------------------------------------------------------------- óculos
def curva_do_rosto(x, y0=-0.206, fecha=1.6):
    """Os óculos acompanham o rosto: recuam para os lados."""
    return y0 + fecha * np.asarray(x) ** 2


def aro(contorno_, s, z=OLHO[2], x=OLHO[0], y0=-0.206, fecha=1.6, n=48):
    p = refaz(np.c_[np.asarray(contorno_ + contorno_[:1], float), np.zeros(len(contorno_) + 1)], n + 1)[:-1]
    px = s * (x + p[:, 0])
    return np.c_[px, curva_do_rosto(px, y0, fecha), z + p[:, 1]]


def lente(anel_, vidro, zona="l", abaula=0.008, escuro=None):
    c = anel_.mean(0)
    linhas = [c + (anel_ - c) * k + [0, -abaula * (1 - k * k), 0] for k in (1.0, 0.72, 0.42, 0.14)]
    o = aneis(linhas, True)
    if normais(o)[:, 1].mean() > 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    return P(o, zona, "vidro", plana=True, teto=400, tom=escuro or (lambda co: np.full(len(co), vidro)), **{"parte": "rosto"})


def hastes(zona="a", grossa=0.0055, de=(0.142, -0.172, 2.785), classe="placa", chata=True):
    out = []
    for s in (1, -1):
        c = curva([(s * de[0], de[1], de[2]), (s * 0.166, -0.100, 2.786), (s * 0.172, -0.010, 2.788), (s * 0.166, 0.030, 2.765), (s * 0.160, 0.044, 2.735)], 24)
        out.append(fita(c, np.broadcast_to([s, 0, 0], c.shape), 0.013, 0.006) if chata else tubo(c, grossa * 0.8, 6))
    return Peca(junta(out), zona, classe, **AR, plana=True, teto=300)


def oculos(cont, vidro=0.14, grossa=0.0060, classe="placa", ponte=2.782, zona="a", y0=-0.206, z=OLHO[2], escuro=None, x=OLHO[0], chata=True, alto_=None):
    out = []
    for s in (1, -1):
        a = aro(cont, s, z, x, y0)
        out += [Peca(tubo(a, grossa, 7, volta=True), zona, classe, **AR, plana=True, teto=620), lente(a, vidro, escuro=escuro)]
    dentro = x - max(abs(p[0]) for p in cont)
    t = np.linspace(-1, 1, 9)
    out.append(Peca(tubo(np.c_[t * (dentro + 0.006), y0 - 0.002 + 0 * t, ponte + z - OLHO[2] + 0.006 * (1 - t**2)], grossa * 0.95, 7), zona, classe, **AR, plana=True, teto=120))
    fora = x + max(abs(p[0]) for p in cont)
    out.append(hastes(zona, grossa, (fora - 0.002, float(curva_do_rosto(fora, y0)) + 0.002, z + 0.016), classe, chata))
    return out


ret = lambda w, h, r=0.012: [tuple(q) for q in np.array(arredonda([(-w, h), (w, h), (w, -h), (-w, -h)], r).exterior.coords)[:-1]]  # noqa: E731
bola_ = lambda w, h=None: [(w * math.cos(a), (h or w) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]  # noqa: E731
liso_c = lambda pts: [tuple(q[:2]) for q in curva([(*p, 0) for p in pts] + [(*pts[0], 0)], 48)[:-1]]  # noqa: E731


@peca("oculos-redondo", {"a": ("Armação", OURO), "l": ("Lentes", "#cfe0ee")}, 64)
def redondo():
    return oculos(bola_(0.050), 0.10, 0.0042, "metal", chata=False)


@peca("oculos-quadrado", {"a": ("Armação", "#23232b"), "l": ("Lentes", "#cfe0ee")}, 64)
def quadrado():
    return oculos(ret(0.056, 0.038, 0.014), 0.10, 0.0068)


@peca("oculos-gatinho", {"a": ("Armação", "#a3202c"), "l": ("Lentes", "#4a3040")}, 64)
def gatinho():
    c = liso_c([(-0.050, 0.020), (-0.010, 0.030), (0.038, 0.040), (0.064, 0.052), (0.056, 0.012), (0.030, -0.030), (-0.010, -0.036), (-0.044, -0.020)])
    return oculos(c, 0.55, 0.0072)


@peca("oculos-escuro", {"a": ("Armação", "#1d1d24"), "l": ("Lentes", "#23232b")}, 64)
def escuro_():
    c = liso_c([(-0.052, 0.028), (0.0, 0.034), (0.056, 0.036), (0.058, 0.010), (0.044, -0.030), (0.0, -0.040), (-0.040, -0.030), (-0.052, 0.004)])
    return oculos(c, 0.90, 0.0080)


@peca("oculos-aviador", {"a": ("Armação", OURO), "l": ("Lentes", "#7a5a34")}, 64)
def aviador():
    c = liso_c([(-0.050, 0.030), (0.010, 0.034), (0.056, 0.026), (0.058, -0.010), (0.034, -0.044), (-0.006, -0.050), (-0.040, -0.024)])
    out = oculos(c, 0.6, 0.0036, "metal", 2.776, chata=False, escuro=lambda co: 0.30 + 0.55 * passo(2.725, 2.80, co[:, 2]))
    t = np.linspace(-1, 1, 12)
    out.append(Peca(tubo(np.c_[t * 0.060, curva_do_rosto(t * 0.060) - 0.002, np.full(12, 2.800)], 0.0034, 6), "a", "metal", **AR, plana=True, teto=120))
    return out


@peca("oculos-pixel", {"a": ("Óculos", "#15151a"), "b": ("Brilho", BRANCO_)}, 64)
def pixel():
    u = 0.0125
    desenho = ["################", "################", ".######..######.", "..####....####.."]
    brilho_ = {(1, 1), (2, 2), (3, 1), (9, 1), (10, 2), (11, 1)}
    pr, br = [], []
    for j, linha in enumerate(desenho):
        for i, ch in enumerate(linha):
            if ch == "#":
                x = (i - 7.5) * u
                p = (x, float(curva_do_rosto(x)) - 0.004, 2.790 - j * u)
                (br if (i, j) in brilho_ else pr).append(caixa(p, (u * 1.002, 0.016, u * 1.002), None, 0))
    return [Peca(junta(pr), "a", "placa", **AR, plana=True, teto=2000), Peca(junta(br), "b", "luz", **AR, plana=True, teto=300), hastes("a", 0.006, (0.100, -0.190, 2.790))]


@peca("oculos-viseira", {"a": ("Armação", "#23232b"), "g": ("Luz", "#36e0d0")}, 64)
def viseira():
    t = np.linspace(-1, 1, 48)
    x = t * 0.150
    linhas = [np.c_[x * k, -0.216 + 1.9 * x**2 + d, np.full(48, 0.0) + z + h * (1 - 0.25 * np.abs(t) ** 3)] for z, h, k, d in ((2.766, 0.030, 1, 0.006), (2.766, 0.026, 1, -0.004), (2.766, -0.020, 1, -0.004), (2.766, -0.026, 1, 0.006))]
    linhas[2][:, 2] += 0.012 * np.exp(-((t / 0.16) ** 2))
    linhas[3][:, 2] += 0.012 * np.exp(-((t / 0.16) ** 2))
    o = folha_de(linhas)
    if normais(o)[:, 1].mean() > 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    out = [Peca(o, "g", "luz", **AR, plana=True, teto=700, tom=lambda co: 0.75 + 0.35 * passo(2.745, 2.79, co[:, 2]))]
    out += [Peca(tubo(linhas[k], 0.0065, 7), "a", "placa", **AR, plana=True, teto=400) for k in (0, 3)]
    out.append(hastes("a", 0.006, (0.150, -0.172, 2.770)))
    for s in (1, -1):
        out.append(Peca(caixa((s * 0.166, -0.120, 2.772), (0.016, 0.075, 0.040), None, 0.005), "a", "placa", **AR, plana=True, teto=200))
    return out


@peca("oculos-monoculo", {"a": ("Aro", OURO), "l": ("Lente", "#cfe0ee")}, 64)
def monoculo():
    a = aro(bola_(0.046), 1)
    c = np.array([0.125, -0.170, 2.750])
    q = curva([c, c + [0.022, 0.010, -0.11], c + [0.030, 0.045, -0.20], c + [0.020, 0.070, -0.27]], 24)
    fio_ = Peca(tubo(q, 0.0026, 6), "a", "metal", "rosto", plana=True, teto=200, grade=Corda(q, "head", "corrente", 4))
    return [Peca(tubo(a, 0.0055, 8, volta=True), "a", "metal", **AR, plana=True, teto=600), lente(a, 0.12), fio_]


@peca("oculos-tapaolho", {"a": ("Tapa-olho", "#1d1b22"), "b": ("Costura", "#5a5058")}, 256)
def tapaolho():
    al = Alvo(C.objeto(), esfera((OLHO[0], -0.075, OLHO[2]), (0.080, 0.092, 0.060), 24, 16))  # o olho tapa o vão da órbita
    c = [tuple(p) for p in liso_c([(-0.052, 0.036), (0.0, 0.046), (0.054, 0.034), (0.050, -0.010), (0.022, -0.046), (-0.014, -0.048), (-0.046, -0.014)])]
    f = placa(al, plano(OLHO[0], OLHO[2]), c, 0.020, 0.010, 0.012, passo=0.010, alisa_=14)
    out = [Peca(f[0], "a", "couro", **AR, trama="couro", dobra=0.2, pesponto=[(0.007, 0.010)], teto=500)]
    for de, ate in (((0.126, 2.800), 1), ((0.032, 2.806), -1)):
        x0, z0 = de
        ang = np.linspace(math.atan2(x0, 0.16) if ate > 0 else math.atan2(x0, 0.16), ate * math.pi * 1.0, 40)
        z = np.linspace(z0, 2.870, 40)
        p = []
        for w, h in zip(ang, z):
            d = np.array([math.sin(w), -math.cos(w), 0])
            q, n = C.raio(np.array([0, -0.012, h]) + d, -d)
            p.append(q + d * 0.016)
        p = suaviza(np.array(p), 4)
        out.append(Peca(fita(p, p - [0, -0.012, 0] - np.c_[0 * p[:, :2], p[:, 2:]], 0.012, 0.004), "a", "couro", **AR, plana=True, teto=300))
    return out


@peca("oculos-aventureiro", {"a": ("Couro", COURO_), "m": ("Metal", "#b98a3f"), "l": ("Lentes", "#e8a23a")}, 256, **aperta(2.905, (0.164, 0.186, 9.0), 0.026))
def aventureiro():
    out = [Peca(volta(0.166, 0.189, 2.910, 0.040, 0.007, tomba=0.012), "a", "couro", **AR, trama="couro", dobra=0, pesponto=[(0.005, 0.010)], teto=900)]
    for s in (1, -1):
        c = np.array([s * 0.064, -0.196, 2.925])
        n = np.array([s * 0.30, -1, 0.16])
        out += [Peca(torno([(0.058, -0.016), (0.062, 0.000), (0.052, 0.012)], 26, c, n, True), "a", "couro", **AR, plana=True, teto=300), Peca(torno([(0.044, 0.006), (0.050, 0.010), (0.049, 0.026), (0.042, 0.028)], 28, c, n, True), "m", "metal", **AR, plana=True, teto=400)]
        o = torno([(0.0435, 0.022), (0.030, 0.028), (0.010, 0.031), (0.001, 0.031)], 24, c, n, True)
        out.append(Peca(o, "l", "vidro", **AR, plana=True, tom=lambda co: np.full(len(co), 0.62), teto=300))
    out.append(Peca(tubo([(-0.018, -0.222, 2.930), (0, -0.226, 2.934), (0.018, -0.222, 2.930)], 0.008, 7), "m", "metal", **AR, plana=True, teto=80))
    return out


@peca("oculos-leitura", {"a": ("Armação", "#7a4a26"), "l": ("Lentes", "#cfe0ee")}, 64)
def leitura():
    c = [(-0.040, 0.012), (0.040, 0.012), (0.036, -0.010), (0.018, -0.024), (-0.018, -0.024), (-0.036, -0.010)]
    return oculos(c, 0.10, 0.0042, "metal", 2.770, y0=-0.222, z=2.735, x=0.062, chata=False)


@peca("oculos-esportivo", {"a": ("Armação", BRANCO_), "l": ("Lente", "#d2467a")}, 64)
def esportivo():
    t = np.linspace(-1, 1, 48)
    x = t * 0.138
    y = -0.214 + 1.9 * x**2
    cima = np.c_[x, y, 2.796 - 0.004 * t**2]
    baixo = np.c_[x, y - 0.002, 2.730 + 0.030 * np.exp(-((t / 0.17) ** 2)) + 0.040 * np.abs(t) ** 4]
    o = folha_de([cima * (1 - k) + baixo * k - np.c_[0 * x, 0.008 * math.sin(k * math.pi) + 0 * x, 0 * x] for k in np.linspace(0, 1, 6)])
    if normais(o)[:, 1].mean() > 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    return [Peca(o, "l", "vidro", **AR, plana=True, teto=600, tom=lambda co: 0.70 + 0.25 * passo(2.74, 2.80, co[:, 2])), Peca(tubo(cima + [0, 0, 0.002], 0.0072, 8), "a", "placa", **AR, plana=True, teto=500), hastes("a", 0.006, (0.138, -0.178, 2.792))]


@peca("oculos-coracao", {"a": ("Armação", "#e0457b"), "l": ("Lentes", "#f07aa0")}, 64)
def coracao():
    t = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    c = list(zip(0.0036 * 16 * np.sin(t) ** 3, 0.0034 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) + 0.002))
    return oculos([(float(a), float(b)) for a, b in c], 0.62, 0.0068)


# ---------------------------------------------------------------- máscaras
def rosto_em_volta(ang, z):
    """Projeta no rosto em volta do eixo da cabeça: `ang` em radianos (0 é a frente), altura em medida."""
    d = np.array([math.sin(ang), -math.cos(ang), 0])
    return np.array([0, -0.012, z]) + d * 0.6, -d


#: o nariz e o queixo pedem espaço: a máscara lisa seria furada por eles
FOLGA_DO_ROSTO = lambda u, v: 0.030 * math.exp(-((u / 0.17) ** 2) - ((v - 2.704) / 0.026) ** 2) + 0.018 * math.exp(-((u / 0.30) ** 2) - ((v - 2.606) / 0.022) ** 2)  # noqa: E731


def mascara(cont, off=0.014, esp=0.010, bojo=0.006, zona="a", classe="pano", passo_=0.013, alisa_=22, **k):
    o = placa(Alvo(C.objeto()), rosto_em_volta, cont, off, esp, bojo, FOLGA_DO_ROSTO, passo=passo_, escala=(0.16, 1), alisa_=alisa_)
    return [Peca(o[0], zona, classe, **AR, **k)], o[0]


@peca("mascara-ninja", {"a": ("Máscara", "#23304a")}, 512)
def ninja():
    p, o = mascara(espelho([(0, 2.728), (0.40, 2.722), (0.95, 2.735), (1.50, 2.745), (1.62, 2.66), (1.10, 2.600), (0.50, 2.580), (0, 2.576)]), trama="tela", dobra=0.9, beira=[(0, 0.006, -0.25)], pesponto=[(0.010, 0.010)], teto=1500, off=0.013)
    t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    gola_ = [np.c_[np.sin(t) * r, 0.0 - np.cos(t) * r * 1.02, np.full(40, z) - 0.010 * np.cos(t)] for z, r in ((2.625, 0.098), (2.600, 0.106), (2.570, 0.108), (2.540, 0.116), (2.515, 0.130))]
    g = virada(aneis(gola_), (0, 0, 2.57))
    return p + [Peca(divide(g, 1), "a", trama="tela", dobra=0.8, parte="rosto", pesos=_meio_a_meio, teto=900)]


@peca("mascara-bandoleiro", {"a": ("Lenço", "#a3202c"), "b": ("Estampa", BRANCO_)}, 512)
def bandoleiro():
    pois = lambda q, n, t: passo(0.0068, 0.0052, np.hypot((np.arctan2(q[:, 0], -q[:, 1]) * 0.17 / 0.036 + 0.5 * (np.floor(q[:, 2] / 0.018) % 2)) % 1 - 0.5, (q[:, 2] / 0.018) % 1 / 2 - 0.25) * 0.036)  # noqa: E731
    p, _ = mascara([(-1.60, 2.70), (-1.50, 2.748), (-0.95, 2.738), (-0.40, 2.724), (0, 2.732), (0.40, 2.724), (0.95, 2.738), (1.50, 2.748), (1.60, 2.70), (1.0, 2.610), (0.5, 2.585), (-0.5, 2.585), (-1.0, 2.610)], trama="tela", estampa=pois, zona2="b", dobra=1.0, beira=[(0, 0.004, -0.2)], teto=1600, off=0.016)
    # a ponta que cai na frente
    linhas = []
    for t in np.linspace(0, 1, 9):
        w = 0.108 * (1 - t) ** 0.8 + 0.002
        u = np.linspace(-1, 1, 13)
        linhas.append(np.c_[u * w, -0.186 + 0.030 * u**2 * (1 - t) + 0.016 * t - 0.010 * np.sin(u * 5) * (1 - t), 2.602 - 0.135 * t + 0.010 * u**2 * (1 - t)])
    f = folha_de(linhas)
    if normais(f)[:, 1].mean() > 0:
        edita(f, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    p.append(Peca(divide(f, 1), "a", parte="rosto", trama="tela", estampa=pois, zona2="b", dobra=1.0, beira=[(0, 0.004, -0.2)], teto=700, grade=Corda([(0, -0.186, 2.602), (0, -0.172, 2.467)], "head", "bico", 2)))
    c = np.array([0, 0.180, 2.735])
    p.append(_no(c, "a", 0.022))
    for s in (1, -1):
        p.append(corda_de_fita([c, c + [s * 0.03, 0.03, -0.03], c + [s * 0.05, 0.04, -0.10], c + [s * 0.05, 0.03, -0.16]], (0, 1, 0.1), 0.040, f"ponta{s}", "a", juntas=3))
    return p


@peca("mascara-oni", {"a": ("Laca", "#a3202c"), "b": ("Dentes", "#f2e6d0"), "m": ("Metal", OURO), "p": ("Bigode", "#2a2226")}, 512)
def oni():
    bochecha = lambda u, v: 0.016 * math.exp(-(((abs(u) - 0.62) / 0.24) ** 2) - ((v - 2.672) / 0.034) ** 2) + 0.020 * math.exp(-((u / 0.20) ** 2) - ((v - 2.712) / 0.022) ** 2) + 0.014 * math.exp(-((u / 0.34) ** 2) - ((v - 2.598) / 0.022) ** 2)  # noqa: E731
    o = placa(Alvo(C.objeto()), rosto_em_volta, espelho([(0, 2.742), (0.22, 2.728), (0.50, 2.735), (1.00, 2.748), (1.42, 2.738), (1.46, 2.67), (1.05, 2.600), (0.45, 2.572), (0, 2.566)]), 0.018, 0.012, 0.006, bochecha, 0.0035, 0.010, (0.16, 1), 22)
    b = o[0]
    abre_ = lambda q: 1 - (np.abs(q[:, 0]) / 0.066) ** 2.4 - (np.abs(q[:, 2] - 2.642 - 6.0 * q[:, 0] ** 2) / 0.019) ** 2.4  # noqa: E731
    vinco_ = [np.array([[s * x, -0.3, z] for x, z in ((0.030, 2.700), (0.062, 2.690), (0.088, 2.664), (0.094, 2.630))]) for s in (1, -1)]
    al = Alvo(copia(b))
    vinco_ = [np.array([a for a in (al.raio((x, -1.2, z), (0, 1, 0))[0] for x, _, z in curva(v, 20)) if a is not None]) for v in vinco_]
    recorta(b, abre_)
    out = [Peca(b, "a", "placa", **AR, trama="risco", dobra=0.8, costuras=[(vinco_, 0.0022, -0.55, 0)], beira=[(0, 0.004, -0.35)], teto=2400), Peca(o[1], "m", "metal", **AR, plana=True, teto=700)]
    fundo = placa(Alvo(C.objeto()), rosto_em_volta, espelho([(0, 2.675), (0.5, 2.678), (0.5, 2.612), (0, 2.605)]), 0.010, 0.004, passo=0.014, escala=(0.16, 1), alisa_=10)
    out.append(Peca(fundo[0], "p", "pano", **AR, plana=True, teto=200, tom=lambda co: np.full(len(co), 0.5)))
    for s in (1, -1):
        for x, dz, comp, r in ((0.050, -0.012, 0.050, 0.0085), (0.042, 0.016, -0.034, 0.0070)):
            q, n = al.raio((s * x, -1.2, 2.645 + dz), (0, 1, 0))
            c = curva([q, q + n * 0.006 + [s * 0.004, 0, comp * 0.6], q + n * 0.004 + [s * 0.002, 0, comp]], 8)
            out.append(Peca(tubo(c, np.linspace(r, 0.0012, 8), 8), "b", "osso", **AR, plana=True, teto=110))
        for k in range(3):
            for dz, h in ((0.013, -0.014), (-0.012, 0.012)):
                x = 0.007 + k * 0.012
                q, n = al.raio((s * x, -1.2, 2.644 + dz), (0, 1, 0))
                out.append(Peca(caixa(q - n * 0.002, (0.0105, 0.008, abs(h)), None, 0.002, 1), "b", "osso", **AR, plana=True, teto=60))
    pts, nor, rumo = [], [], []
    for s in (1, -1):
        for x in np.linspace(0.012, 0.055, 7):
            q, n = al.raio((s * x, -1.2, 2.688 - 0.25 * (x - 0.012)), (0, 1, 0))
            pts.append(q)
            nor.append(n)
            rumo.append([s * 0.9, -0.3, -0.28])
    out.append(pelagem(pts, nor, np.array(rumo), 0.062, 0.012, 2, "p", "rosto", "head", cai=0.35, solta=0.25))
    return out


@peca("mascara-respirador", {"a": ("Borracha", "#3a3f46"), "b": ("Filtros", "#b9a24a"), "m": ("Metal", PRATA), "g": ("Luz", "#7ff0a0")}, 512)
def respirador():
    p, o = mascara(espelho([(0, 2.735), (0.30, 2.722), (0.62, 2.700), (0.78, 2.650), (0.62, 2.592), (0, 2.572)]), 0.016, 0.014, 0.022, classe="couro", trama=None, dobra=0.3, beira=[(0, 0.010, -0.35)], teto=900)
    al = Alvo(copia(o))
    q, n = al.raio((0, -1.2, 2.640), (0, 1, 0))
    p += [Peca(torno([(0.034, -0.004), (0.036, 0.010), (0.030, 0.022), (0.022, 0.024)], 24, q, n), "m", "metal", **AR, plana=True, teto=360)]
    p += [Peca(caixa(q + n * 0.024 + [0, 0, dz], (0.036, 0.005, 0.0045), None, 0.001, 1), "a", "placa", **AR, plana=True, teto=60) for dz in (-0.012, 0, 0.012)]
    for s in (1, -1):
        d = np.array([s * 0.80, -0.55, -0.26])
        d /= np.linalg.norm(d)
        c = al.perto((s * 0.082, -0.17, 2.632))[0]
        p += [Peca(torno([(0.026, -0.010), (0.028, 0.012), (0.040, 0.016), (0.043, 0.024), (0.043, 0.052), (0.038, 0.058)], 26, c, d), "b", "placa", **AR, plana=True, teto=500), Peca(torno([(0.0435, 0.030), (0.0455, 0.033), (0.0435, 0.036)], 26, c, d, True), "m", "metal", **AR, plana=True, teto=260), Peca(torno([(0.010, 0.0585), (0.012, 0.060), (0.001, 0.0615)], 14, c, d, True), "g", "luz", **AR, plana=True, teto=120)]
        for z0, z1 in ((2.700, 2.800), (2.640, 2.700)):
            ang = np.linspace(0.62, math.pi, 30)
            t = np.linspace(0, 1, 30)
            linha = []
            for w, h in zip(ang, z0 + (z1 - z0) * t):
                e = np.array([s * math.sin(w), -math.cos(w), 0])
                h_, _ = C.raio(np.array([0, -0.012, h]) + e, -e)
                linha.append(h_ + e * 0.016)
            linha = suaviza(np.array(linha), 5)
            p.append(Peca(fita(linha, np.c_[linha[:, 0], linha[:, 1] + 0.012, 0 * linha[:, 0]], 0.018, 0.005), "a", "couro", **AR, plana=True, teto=260))
    return p


@peca("mascara-tecido", {"a": ("Máscara", "#dfe8f0"), "b": ("Elástico", BRANCO_)}, 384)
def tecido_():
    p, o = mascara(espelho([(0, 2.735), (0.35, 2.722), (0.80, 2.705), (0.86, 2.640), (0.50, 2.588), (0, 2.576)]), 0.016, 0.008, 0.012, trama="tela", dobra=0.3, beira=[(0, 0.006, -0.18)], pesponto=[(0.007, 0.008)], teto=900, passo_=0.012)
    al = Alvo(copia(o))
    pregas = [np.array([q for q in (al.raio((x, -1.2, z - 0.4 * x * x), (0, 1, 0))[0] for x in np.linspace(-0.095, 0.095, 30)) if q is not None]) for z in (2.690, 2.665, 2.640)]
    p[0].costuras = [(pregas, 0.0016, -0.30, 0)]
    for s in (1, -1):
        c = curva([(s * 0.112, -0.115, 2.700), (s * 0.160, -0.045, 2.750), (s * 0.176, 0.030, 2.785), (s * 0.168, 0.045, 2.740), (s * 0.150, -0.020, 2.690), (s * 0.110, -0.112, 2.640)], 30)
        p.append(Peca(tubo(c, 0.0028, 6), "b", plana=True, **AR, teto=200))
    return p


# ---------------------------------------------------------------- brincos
LOBO = np.array([0.162, 0.010, 2.726])
BR = dict(parte="orelha", pesos="head")


def nas_orelhas(f):
    return f(1) + f(-1)


def pendente(s, pts, objs, nome):
    """Peça que balança na orelha."""
    return [Peca(o, z, c, "orelha", plana=True, grade=Corda(pts, "head", f"{nome}{s}", 2), teto=t) for o, z, c, t in objs]


@peca("brinco-argola", {"a": ("Argolas", OURO)}, 64)
def argola():
    def f(s):
        c = LOBO * [s, 1, 1] + [s * 0.006, 0, -0.030]
        t = np.linspace(0, 2 * math.pi, 28, endpoint=False)
        return pendente(s, [c + [0, 0, 0.030], c + [0, 0, -0.034]], [(tubo(c + np.c_[0 * t, np.sin(t) * 0.030, np.cos(t) * 0.032], 0.0048, 8, volta=True), "a", "metal", 500)], "argola")

    return nas_orelhas(f)


@peca("brinco-brilhante", {"g": ("Pedra", "#dff0ff"), "a": ("Metal", PRATA)}, 64)
def brilhante():
    return nas_orelhas(lambda s: gema(LOBO * [s, 1, 1] + [s * 0.004, 0, 0], (s, -0.35, 0), 0.0125, "g", "a", "orelha", pesos="head"))


def pena_(p0, rumo, comp, larg, zona, nome, s, normal, dobra=0.02):
    """Uma pena: haste e barbas, com brilho no meio."""
    d = np.asarray(rumo, float) / np.linalg.norm(rumo)
    n = np.asarray(normal, float)
    n = n - d * (n @ d)
    n /= np.linalg.norm(n)
    l_ = np.cross(d, n)
    linhas = []
    for t in np.linspace(0, 1, 11):
        w = larg * 0.5 * math.sin(math.pi * (0.10 + 0.86 * t)) ** 0.75
        u = np.linspace(-1, 1, 5)
        linhas.append(p0 + d * comp * t + np.outer(u * w, l_) + np.outer(-dobra * u**2 * larg, n) + n * 0.10 * comp * t * t * 0.4)
    o = folha_de(linhas)
    tom = lambda co: 0.70 + 0.40 * np.clip(((co - p0) @ d) / comp, 0, 1)  # noqa: E731
    return Peca(o, zona, "pano", "orelha", plana=True, tom=tom, grade=Corda([p0, p0 + d * comp], "head", nome, 2), teto=300)


@peca("brinco-pena", {"a": ("Penas", "#3f8f8a"), "b": ("Contas", OURO)}, 64)
def penas():
    def f(s):
        c = LOBO * [s, 1, 1] + [s * 0.006, 0, -0.012]
        out = [Peca(esfera(c + [0, 0, 0.008], 0.0075, 10, 8), "b", "metal", **BR, plana=True, teto=100)]
        for k, (dy, comp) in enumerate(((0.012, 0.085), (-0.010, 0.105), (0.002, 0.070))):
            out.append(pena_(c, (s * 0.10, dy * 6, -1), comp, 0.026, "a", f"pena{s}{k}", s, (s, 0, 0)))
        return out

    return nas_orelhas(f)


@peca("brinco-piercing", {"a": ("Metal", PRATA)}, 64)
def piercing():
    out = []
    for s in (1, -1):
        for p, r in (((0.166, 0.018, 2.735), 0.011), ((0.180, 0.026, 2.765), 0.0105), ((0.178, 0.022, 2.795), 0.010)):
            c = np.array(p) * [s, 1, 1]
            t = np.linspace(0, 2 * math.pi, 18, endpoint=False)
            out.append(Peca(tubo(c + np.c_[np.sin(t) * r, 0.3 * np.sin(t) * r, np.cos(t) * r], 0.0028, 6, volta=True), "a", "metal", **BR, plana=True, teto=240))
        out.append(Peca(esfera(LOBO * [s, 1, 1] + [s * 0.004, 0, 0], 0.0075, 10, 8), "a", "metal", **BR, plana=True, teto=100))
    # sobrancelha
    for z in (2.822, 2.838):
        q, n = C.raio((0.112, -1.2, z), (0, 1, 0))
        out.append(Peca(esfera(q + n * 0.004, 0.0058, 10, 8), "a", "metal", **BR, plana=True, teto=90))
    return out


@peca("brinco-elfo", {"a": ("Orelhas", "#f3cfb4")}, 256)
def elfo():
    out = []
    for s in (1, -1):
        linhas = []
        for t in np.linspace(0, 1, 14):
            w = 0.060 * (1 - t**1.35) ** 0.9 + 0.001
            u = np.linspace(-1, 1, 11)
            c = np.array([0.187 + 0.055 * t, -0.022 + 0.150 * t, 2.768 + 0.050 * t + 0.050 * t**2])
            linhas.append(np.c_[c[0] + 0.012 * (1 - u**2) * (1 - t) * -1 + 0.004 * u**2, c[1] + 0.010 * u**2 * (1 - t) + 0.0 * u, c[2] + u * w - 0.010 * t] * [s, 1, 1])
        o = folha_de(linhas)
        if (normais(o)[:, 0] * s).mean() < 0:
            edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
        espessa(o, 0.012, -1)
        divide(o, 1)
        out.append(Peca(o, "a", "pele", **BR, dobra=0, teto=600))
    return out


@peca("brinco-perola", {"p": ("Pérolas", "#f4eee4"), "a": ("Metal", OURO)}, 64)
def perola():
    return nas_orelhas(lambda s: [Peca(esfera(LOBO * [s, 1, 1] + [s * 0.008, -0.002, -0.006], 0.0145, 18, 14), "p", "placa", **BR, plana=True, teto=400), Peca(esfera(LOBO * [s, 1, 1] + [s * 0.006, -0.002, 0.010], 0.0055, 8, 6), "a", "metal", **BR, plana=True, teto=80)])


@peca("brinco-gota", {"g": ("Gotas", "#6f5af0"), "a": ("Metal", OURO)}, 64)
def gota():
    def f(s):
        c = LOBO * [s, 1, 1] + [s * 0.006, 0, 0]
        pts = [c, c - [0, 0, 0.080]]
        return [Peca(esfera(c, 0.006, 10, 8), "a", "metal", **BR, plana=True, teto=90)] + pendente(s, pts, [(tubo([c, c - [0, 0, 0.030]], 0.0022, 6), "a", "metal", 60), (torno([(0.0008, 0), (0.005, -0.014), (0.0135, -0.036), (0.0125, -0.048), (0.0008, -0.056)], 14, c - [0, 0, 0.028]), "g", "luz", 300)], "gota")

    return nas_orelhas(f)


@peca("brinco-alargador", {"a": ("Alargadores", "#23232b"), "g": ("Meio", "#36e0d0")}, 64)
def alargador():
    def f(s):
        c = LOBO * [s, 1, 1]
        return [Peca(torno([(0.017, -0.008), (0.020, -0.004), (0.020, 0.006), (0.015, 0.010), (0.013, 0.006)], 24, c, (s, -0.1, 0), True), "a", "placa", **BR, plana=True, teto=400), Peca(torno([(0.0135, 0.002), (0.001, 0.002)], 20, c, (s, -0.1, 0), True), "g", "luz", **BR, plana=True, teto=100)]

    return nas_orelhas(f)


@peca("brinco-correntinha", {"a": ("Metal", OURO), "g": ("Pedra", "#c8394a")}, 64)
def correntinha():
    s = 1
    alto, c = np.array([0.182, 0.020, 2.800]), LOBO * [s, 1, 1] + [0.006, 0, 0]
    t = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    out = [Peca(tubo(alto + np.c_[np.sin(t) * 0.010, 0 * t, np.cos(t) * 0.010], 0.0032, 6, volta=True), "a", "metal", **BR, plana=True, teto=200)]
    arco = curva([alto + [0.008, 0, -0.008], alto + [0.022, -0.012, -0.05], c + [0.014, -0.006, 0.010], c], 16)
    out += corrente(arco, "a", 0.009, 0.0020, "orelha", "head")
    p = [c, c - [0, 0, 0.085]]
    out += pendente(1, p, [(junta([tubo([c - [0, 0, 0.010 * k], c - [0, 0, 0.010 * k + 0.007]], 0.0028, 6) for k in range(6)]), "a", "metal", 260), (esfera(c - [0, 0, 0.070], (0.008, 0.008, 0.012), 10, 8), "g", "luz", 120)], "fio")
    out += gema(LOBO * [-1, 1, 1] + [-0.004, 0, 0], (-1, -0.3, 0), 0.010, "g", "a", "orelha", pesos="head")
    return out


# ---------------------------------------------------------------- colares: por cima de qualquer roupa
PEITO = 0.046  # quanto a roupa afasta o colar da pele


def no_peito(pts, folga=PEITO, pescoco=0.030):
    """Leva um caminho visto de frente para cima da roupa. `pts`: (x, altura, frente ou costas)."""
    out = []
    for x, z, f in pts:
        q = C.miolo.ray_cast(Vector((x, -1.2 * f, z)), Vector((0, f, 0)))[0]
        k = float(passo(2.40, 2.54, z))
        y = (q[1] if q else 0.02 - 0.08 * f) - f * (folga * (1 - k) + pescoco * k)
        out.append((x, y, z))
    return np.array(out)


def volta_no_pescoco(baixo=2.30, larg=0.088, alto=2.560, n=70, bico=1.0, folga=PEITO):
    """O colar inteiro: da nuca ao ponto mais baixo do peito, e de volta."""
    t = np.linspace(-1, 1, n)
    x = np.sin(t * math.pi * 0.5 * 1.0) * 0
    a = t * math.pi  # -pi..pi: 0 é o ponto de baixo, na frente
    x = np.sin(a) * larg * (1 - 0.12 * np.cos(a))
    k = (1 + np.cos(a)) / 2  # 1 na frente
    z = alto + (baixo - alto) * k ** (1.35 * bico)
    y0, y1 = no_peito([(xx, max(zz, 2.0), 1) for xx, zz in zip(x, z)], folga)[:, 1], np.array([0.105] * n)
    m = passo(0.18, 0.55, k)
    y = y1 * (1 - m) + y0 * m
    # sobre os ombros passa rente ao pescoço
    return suaviza(np.c_[x, y, z + 0.022 * np.sin(np.pi * np.clip(1 - k, 0, 1)) ** 2], 6)


def meio_do_peito(z, folga=PEITO):
    p = no_peito([(0, z, 1), (0, z + 0.02, 1), (0.02, z, 1)], folga)
    n = np.cross(p[2] - p[0], p[1] - p[0])
    n /= np.linalg.norm(n)
    return p[0], n if n[1] < 0 else -n


NO_PEITO = dict(parte="pescoco")
PESO_PEITO = lambda co: _peso_do_peito(co)  # noqa: E731


def _peso_do_peito(co):
    W = np.zeros((len(co), len(C.ossos)))
    k = passo(2.44, 2.60, co[:, 2])
    W[:, C.i["spine01"]] = 1 - 0.6 * k
    W[:, C.i["neck01"]] = 0.6 * k
    return W


def pende_do_peito(z, comp, nome="pingente"):
    c, n = meio_do_peito(z)
    return c, n, Corda([c, c - [0, 0, comp]], "spine01", nome, 2)


def elos(p, zona="a", elo=0.014, fio=0.0030):
    return [Peca(q.obj, q.zona, q.classe, "pescoco", plana=True, pesos=_peso_do_peito, teto=q.teto) for q in corrente(p, zona, elo, fio, "pescoco", "spine01")]


@peca("colar-corrente", {"a": ("Corrente", OURO)}, 64)
def corrente_():
    return elos(volta_no_pescoco(2.36, 0.086), "a", 0.0145, 0.0032)


@peca("colar-pingente", {"a": ("Corrente", PRATA), "g": ("Pedra", "#58c8ea")}, 64)
def pingente():
    p = volta_no_pescoco(2.28, 0.082)
    c, n, g = pende_do_peito(2.28, 0.07)
    out = [Peca(tubo(p, 0.0030, 6, volta=True), "a", "metal", "pescoco", plana=True, pesos=_peso_do_peito, teto=700)]
    k = c - [0, 0, 0.034] + n * 0.006
    out += [Peca(q.obj, q.zona, q.classe, "pescoco", plana=True, grade=g, teto=400) for q in gema(k, n, 0.021, "g", "a", "pescoco", 8)]
    out.append(Peca(tubo([c, c - [0, 0, 0.014]], 0.0045, 6), "a", "metal", "pescoco", plana=True, grade=g, teto=60))
    return out


@peca("colar-plaquetas", {"a": ("Metal", PRATA)}, 64)
def plaquetas():
    p = volta_no_pescoco(2.26, 0.080)
    c, n, g = pende_do_peito(2.26, 0.09)
    out = [Peca(junta([esfera(q, 0.0042, 6, 4) for q in refaz(p, 120)]), "a", "metal", "pescoco", plana=True, pesos=_peso_do_peito, teto=3000)]
    for k, dx in enumerate((-0.010, 0.012)):
        d = placa(Alvo(caixa(c + n * (0.004 + 0.006 * k) + [dx, 0, -0.045], (0.3, 0.002, 0.3), para(n)[:, [0, 2, 1]], 0)), lambda u, v, dx=dx: (c + n * 0.5 + np.array([dx + u, 0, -0.045 + v]), -n), ret(0.018, 0.031, 0.010), 0.004, 0.004, 0, None, 0.002, 0.008, alisa_=0)  # noqa: B023
        out += [Peca(q, "a", "metal", "pescoco", plana=True, grade=g, teto=260) for q in d]
    return out


@peca("colar-medalha", {"a": ("Fita", "#2f5fd0"), "b": ("Listra", BRANCO_), "m": ("Medalha", OURO)}, 384)
def medalha():
    p = volta_no_pescoco(2.16, 0.088, bico=1.15)
    c, n, g = pende_do_peito(2.16, 0.10)
    k = len(p) // 2
    fora = np.array([q - [0, 0.0, q[2]] for q in p])
    fora[:, 1] -= 0.01
    risca = lambda q, no, t: np.zeros(len(q))  # noqa: E731
    f1 = fita(p[: k + 1], fora[: k + 1], 0.032, 0.004)
    f2 = fita(p[k:], fora[k:], 0.032, 0.004)
    linhas = junta([fita(q, f, 0.010, 0.0052) for q, f in ((p[: k + 1], fora[: k + 1]), (p[k:], fora[k:]))])
    _ = risca
    out = [Peca(junta([f1, f2]), "a", "fibra", "pescoco", plana=True, pesos=_peso_do_peito, teto=900), Peca(linhas, "b", "fibra", "pescoco", plana=True, pesos=_peso_do_peito, teto=700)]
    m = c - [0, 0, 0.052] + n * 0.008
    out.append(Peca(torno([(0.046, -0.004), (0.048, 0.0), (0.046, 0.005), (0.040, 0.004), (0.038, 0.002), (0.001, 0.003)], 32, m, n), "m", "metal", "pescoco", plana=True, grade=g, teto=800))
    b = para(n)
    est = []
    for i in range(5):
        a = i * 2 * math.pi / 5
        d = b @ np.array([math.sin(a), math.cos(a), 0])
        est.append(torno([(0.008, 0), (0.0005, 0.028)], 4, m + n * 0.003, d))
    out.append(Peca(junta(est), "m", "metal", "pescoco", plana=True, grade=g, teto=200))
    return out


@peca("colar-gravata", {"a": ("Gravata", "#a3202c"), "b": ("Listras", "#e9e6df")}, 512)
def gravata_():
    listra = lambda q, n, t: passo(0.2, 0.4, np.sin((q[:, 0] * 1.0 + q[:, 2] * 1.0) * 130)) * (q[:, 2] < 2.44)  # noqa: E731
    z = np.linspace(2.455, 1.90, 30)
    larg = np.interp(z, (1.90, 1.945, 2.20, 2.42, 2.455), (0.004, 0.094, 0.074, 0.042, 0.050))
    p = no_peito([(0, q, 1) for q in z], 0.044)
    linhas = []
    for q, w in zip(p, larg):
        u = np.linspace(-1, 1, 9)
        linhas.append(q + np.c_[u * w / 2, 0.006 * u**2, 0 * u])
    o = folha_de(linhas)
    if normais(o)[:, 1].mean() > 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(o, 0.006, 0)
    c = p[1]
    no_ = torno([(0.026, 0.020), (0.030, 0.006), (0.019, -0.026)], 14, c + [0, -0.006, 0.004])
    move(no_, (pontos(no_) - c) * [1, 0.62, 1] + c)
    t = np.linspace(-math.pi * 0.93, math.pi * 0.93, 40)
    g = np.c_[np.sin(t) * 0.098, 0.012 - np.cos(t) * 0.112, 2.500 + 0.055 * (1 - np.cos(t)) / 2 * 1.2]
    return [Peca(divide(o, 1), "a", "fibra", "pescoco", trama="sarja", estampa=listra, zona2="b", dobra=0.3, pesos=_peso_do_peito, teto=700), Peca(divide(no_, 1), "a", "fibra", "pescoco", dobra=0.4, pesos="spine01", teto=300), Peca(fita(g, g - [0, 0.012, 0] - np.c_[0 * t, 0 * t, g[:, 2]], 0.026, 0.004), "a", "fibra", "pescoco", plana=True, pesos=_peso_do_peito, teto=300)]


@peca("colar-borboleta", {"a": ("Gravata", "#23232b"), "b": ("Nó", "#23232b")}, 256)
def borboleta():
    c, n = meio_do_peito(2.445, 0.040)
    b = para(n)
    out = []
    for s in (1, -1):
        linhas = []
        for t in np.linspace(0, 1, 9):
            w = 0.013 + 0.036 * passo(0, 0.75, t) - 0.006 * passo(0.85, 1, t)
            u = np.linspace(-1, 1, 9)
            linhas.append((np.c_[np.full(9, s * (0.006 + 0.076 * t)), u * w, 0.018 * math.sin(math.pi * (0.15 + 0.7 * t)) * (1 - 0.35 * u**2) + 0.006 * np.cos(u * 6) * (1 - t)]) @ b.T + c)
        o = folha_de(linhas)
        espessa(o, 0.010, 0)
        out.append(Peca(divide(o, 1), "a", "fibra", "pescoco", dobra=0.8, pesos="spine01", teto=500))
    return out + [Peca(esfera(c + n * 0.014, (0.015, 0.018, 0.012), 12, 10, b), "b", "fibra", "pescoco", plana=True, pesos="spine01", teto=200)]


@peca("colar-cachecol", {"a": ("Cachecol", "#c9583f"), "b": ("Listras", "#efe6d6")}, 768)
def cachecol_():
    listra = lambda q, n, t: passo(0.45, 0.6, np.sin(q[:, 2] * 95)) * (q[:, 2] < 2.42)  # noqa: E731
    t = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    out = []
    for k, (r, z, g) in enumerate(((0.140, 2.560, 0.034), (0.158, 2.512, 0.038))):
        p = np.c_[np.sin(t) * r, 0.0 - np.cos(t) * (r + 0.012), z + 0.018 * -np.cos(t) + 0.008 * np.sin(3 * t + k)]
        out.append(Peca(divide(tubo(p, g + 0.005 * np.sin(5 * t + k), 10, volta=True), 1), "a", "pano", "pescoco", "trico", 1.0, pesos=_meio_a_meio, teto=1500))
    for k, (x, comp, off) in enumerate(((0.070, 0.50, 0.070), (0.020, 0.40, 0.092))):
        z = np.linspace(2.50, 2.50 - comp, 14)
        p = no_peito([(x + 0.02 * k, q, 1) for q in z], off)
        p[0] += [0, 0.02, 0.01]
        o = fita(p, np.broadcast_to([0, -1.0, 0], p.shape), 0.105, 0.020)
        out.append(Peca(divide(o, 1), "a", "pano", "pescoco", "trico", 0.6, estampa=listra, zona2="b", grade=Corda(p, "spine01", f"ponta{k}", 5), teto=700))
        franja = [tubo([p[-1] + [u, 0, 0.004], p[-1] + [u * 1.08, -0.002, -0.050]], 0.0050, 5) for u in np.linspace(-0.046, 0.046, 9)]
        out.append(Peca(junta(franja), "a", "pano", "pescoco", plana=True, grade=Corda(p, "spine01", f"ponta{k}", 5), teto=400))
    return out


@peca("colar-elos", {"a": ("Corrente", OURO)}, 64)
def elos_():
    return elos(volta_no_pescoco(2.30, 0.092), "a", 0.036, 0.0080)


@peca("colar-dupla", {"a": ("Correntes", PRATA), "g": ("Pingente", "#c8394a")}, 64)
def dupla():
    c, n, g = pende_do_peito(2.22, 0.06)
    out = elos(volta_no_pescoco(2.36, 0.084), "a", 0.012, 0.0026) + elos(volta_no_pescoco(2.22, 0.092), "a", 0.015, 0.0032)
    k = c - [0, 0, 0.020] + n * 0.006
    return out + [Peca(q.obj, q.zona, q.classe, "pescoco", plana=True, grade=g, teto=300) for q in gema(k, n, 0.016, "g", "a", "pescoco", 6)]


@peca("colar-perolas", {"a": ("Pérolas", "#f4eee4")}, 64)
def perolas():
    p = refaz(volta_no_pescoco(2.40, 0.088), 47)[:-1]
    return [Peca(junta([esfera(q, 0.0125, 10, 8) for q in p]), "a", "placa", "pescoco", plana=True, pesos=_peso_do_peito, teto=6000)]


@peca("colar-gargantilha", {"a": ("Fita", "#23232b"), "g": ("Pedra", "#58c8ea"), "m": ("Metal", PRATA)}, 64)
def gargantilha():
    t = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    linhas = []
    for h in (-0.012, -0.010, 0.010, 0.012):
        r = []
        for a in t:
            d = np.array([math.sin(a), -math.cos(a), 0])
            z = 2.585 + h + 0.012 * -math.cos(a)
            q, _ = C.raio(np.array([0, 0.004, z]) + d * 0.02, d, 0.2)
            r.append((q if q is not None else np.array([0, 0.004, z]) + d * 0.065) + d * (0.004 if abs(h) > 0.011 else 0.007))
        linhas.append(suaviza(np.array(r), 3, True))
    o = virada(aneis(linhas), (0, 0.004, 2.585))
    peso = lambda co: np.eye(len(C.ossos))[np.full(len(co), C.i["neck02"])]  # noqa: E731
    q = linhas[1][0] * 0.5 + linhas[2][0] * 0.5
    return [Peca(o, "a", "fibra", "pescoco", plana=True, pesos=peso, teto=500)] + gema(q, (0, -1, 0.1), 0.011, "g", "m", "pescoco", pesos="neck02")


@peca("colar-lenco", {"a": ("Lenço", "#d23b2c"), "b": ("Estampa", BRANCO_)}, 512)
def lenco_():
    pois = lambda q, n, t: passo(0.0070, 0.0055, np.hypot((q[:, 0] / 0.036 + 0.5 * (np.floor(q[:, 2] / 0.018) % 2)) % 1 - 0.5, (q[:, 2] / 0.018) % 1 / 2 - 0.25) * 0.036)  # noqa: E731
    t = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    p = np.c_[np.sin(t) * 0.118, 0.006 - np.cos(t) * 0.128, 2.535 - 0.030 * np.cos(t)]
    out = [Peca(divide(tubo(p, 0.022 + 0.004 * np.sin(4 * t), 9, volta=True), 1), "a", "pano", "pescoco", "tela", 1.0, estampa=pois, zona2="b", pesos=_meio_a_meio, teto=900)]
    linhas = []
    for s_ in np.linspace(0, 1, 9):
        w = 0.112 * (1 - s_) ** 0.85 + 0.002
        u = np.linspace(-1, 1, 13)
        z = 2.500 - 0.150 * s_ + 0.020 * u**2 * (1 - s_)
        linhas.append(no_peito([(a * w, b, 1) for a, b in zip(u, z)], 0.052) + np.c_[0 * u, 0.008 * np.sin(u * 6) * (1 - s_), 0 * u])
    f = folha_de(linhas)
    if normais(f)[:, 1].mean() > 0:
        edita(f, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(f, 0.006, 0)
    out.append(Peca(divide(f, 1), "a", "pano", "pescoco", "tela", 0.8, estampa=pois, zona2="b", beira=[(0, 0.004, -0.2)], pesos=_peso_do_peito, teto=700))
    return out


@peca("colar-cracha", {"a": ("Cordão", "#2f7fb0"), "b": ("Cartão", BRANCO_), "c": ("Foto e linhas", "#2f7fb0"), "m": ("Metal", PRATA)}, 256)
def cracha():
    p = volta_no_pescoco(2.10, 0.086, bico=1.2)
    c, n, g = pende_do_peito(2.10, 0.14)
    fora = p - [0, 0.01, 0]
    fora[:, 2] = 0
    out = [Peca(fita(p, fora, 0.015, 0.004), "a", "pano", "pescoco", plana=True, pesos=_peso_do_peito, teto=700)]
    m = c - [0, 0, 0.085] + n * 0.008
    b = para(n)[:, [0, 2, 1]]
    des = lambda q, no, t: np.maximum.reduce([passo(-0.001, 0.001, np.minimum(0.022 - np.abs(q[:, 0] - m[0]), 0.018 - np.abs(q[:, 2] - m[2] - 0.018))), passo(-0.0006, 0.0006, np.minimum(0.026 - np.abs(q[:, 0] - m[0]), 0.0022 - np.abs((q[:, 2] - m[2] + 0.024) % 0.011 - 0.0055))) * (q[:, 2] < m[2] - 0.010) * (q[:, 2] > m[2] - 0.044)])  # noqa: E731
    out.append(Peca(caixa(m, (0.076, 0.005, 0.104), b, 0.003), "b", "placa", "pescoco", None, 0, estampa=des, zona2="c", quina=False, grade=g, teto=260, nitidez=2.0))
    out.append(Peca(caixa(c - [0, 0, 0.022] + n * 0.007, (0.014, 0.008, 0.026), b, 0.002), "m", "metal", "pescoco", plana=True, grade=g, teto=60))
    return out


# ---------------------------------------------------------------- pulsos
PU = dict(parte="pulso", pesos="lowerarm01.L")


def pulseira(em=0.955, larg=0.030, folga=0.010, grossa=0.006, zona="a", classe="couro", seg=40, gordo=0.0, **k):
    """Volta no pulso esquerdo. `em`: posição no antebraço (1 é o pulso). Devolve peça, centro, eixo e o rumo do dorso."""
    a, b = J["lowerarm01.L"], J["wrist.L"]
    d = (b - a) / np.linalg.norm(b - a)
    c = a + (b - a) * em
    dorso = np.cross(J["finger3-1.L"] - b, J["finger2-1.L"] - J["finger5-1.L"])
    dorso = dorso - d * (dorso @ d)
    dorso /= np.linalg.norm(dorso)
    if dorso[0] < 0:
        dorso = -dorso
    lado = np.cross(d, dorso)
    linhas = []
    t = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    raio = []
    for x in t:
        w = dorso * math.cos(x) + lado * math.sin(x)
        q, _ = C.raio(c + w * 0.3, -w, 0.3)
        raio.append(np.linalg.norm(q - c) if q is not None else 0.045)
    raio = np.array(raio)
    for _ in range(3):
        raio = (np.roll(raio, 1) + 2 * raio + np.roll(raio, -1)) / 4
    for h, f in ((-0.5, -0.004), (-0.5, 0.6), (-0.42, 1.0), (0, 1.0 + gordo), (0.42, 1.0), (0.5, 0.6), (0.5, -0.004)):
        r = raio + folga + (grossa * f if f > 0 else -0.004)
        linhas.append(c + d * h * larg + np.outer(np.cos(t) * r, dorso) + np.outer(np.sin(t) * r, lado))
    o = virada(aneis(linhas), c)
    p = Peca(o, zona, classe, **(PU | {"plana": True, "teto": 700} | k))
    return p, c, d, dorso, lado, float(raio[0]) + folga + grossa


def mostrador(c, d, dorso, r, raio, desenho, caixa_="b", fundo="c", quadrado=False, alto=0.010):
    b = np.stack([np.cross(d, dorso), d, dorso], 1)
    p = c + dorso * (r - 0.004)
    out = []
    if quadrado:
        o = caixa(p + dorso * alto * 0.5, (raio * 1.72, raio * 2.0, alto), b, 0.004, 2)
        tela_ = caixa(p + dorso * (alto + 0.0005), (raio * 1.42, raio * 1.70, 0.0015), b, 0.001, 1)
        out += [Peca(o, caixa_, "placa", **PU, plana=True, teto=200), Peca(tela_, fundo, "luz", **PU, plana=True, teto=80)]
    else:
        out += [Peca(torno([(raio * 0.92, 0), (raio, alto * 0.3), (raio, alto * 0.8), (raio * 0.86, alto), (raio * 0.84, alto * 0.8)], 30, p, dorso, True), caixa_, "metal", **PU, plana=True, teto=500), Peca(torno([(raio * 0.86, alto * 0.78), (0.0005, alto * 0.80)], 30, p, dorso, True), fundo, "placa", **PU, plana=True, teto=100)]
        q = p + dorso * alto * 0.84
        for ang, comp, w in desenho:
            v = b @ np.array([math.sin(ang), math.cos(ang), 0])
            out.append(Peca(caixa(q + v * comp * raio * 0.42, (w, comp * raio * 0.84, 0.0014), np.stack([np.cross(v, dorso), v, dorso], 1), 0), caixa_, "metal", **PU, plana=True, teto=20))
        out.append(Peca(junta([caixa(q + b @ np.array([math.sin(k * math.pi / 6), math.cos(k * math.pi / 6), 0]) * raio * 0.72, (0.0018, 0.0050, 0.0010), np.stack([b @ np.array([math.cos(k * math.pi / 6), -math.sin(k * math.pi / 6), 0]), b @ np.array([math.sin(k * math.pi / 6), math.cos(k * math.pi / 6), 0]), dorso], 1), 0) for k in range(12)]), caixa_, "metal", **PU, plana=True, teto=200))
    return out


@peca("pulso-relogio", {"a": ("Pulseira", "#3a2417"), "b": ("Caixa e ponteiros", OURO), "c": ("Mostrador", "#f2ede2")}, 64)
def relogio():
    p, c, d, n, l_, r = pulseira(larg=0.024)
    return [p] + mostrador(c, d, n, r, 0.026, [(0.9, 0.55, 0.0030), (-0.6, 0.85, 0.0022)])


@peca("pulso-inteligente", {"a": ("Pulseira", "#23232b"), "b": ("Caixa", "#3a3f4a"), "c": ("Tela", "#36e0d0")}, 64)
def inteligente():
    p, c, d, n, l_, r = pulseira(larg=0.030, classe="placa")
    return [p] + mostrador(c, d, n, r, 0.024, [], quadrado=True)


@peca("pulso-pulseiras", {"a": ("Primeira", "#d23b2c"), "b": ("Segunda", OURO), "c": ("Terceira", "#1fa39a")}, 64)
def pulseiras():
    out = []
    for z, em in (("a", 0.955), ("b", 0.910), ("c", 0.865)):
        p, c, d, n, l_, r = pulseira(em, 0.012, 0.010, 0.005, z, "metal" if z == "b" else "pano", gordo=0.6)
        out.append(p)
        t = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        if z != "b":
            out.append(Peca(junta([esfera(c + (n * math.cos(x) + l_ * math.sin(x)) * (r + 0.001), 0.0065, 8, 6) for x in t]), z, "placa", **PU, plana=True, teto=1200))
    return out


@peca("pulso-munhequeira", {"a": ("Munhequeira", BRANCO_), "b": ("Listra", "#d23b2c")}, 256)
def munhequeira():
    p, c, d, *_r = pulseira(0.90, 0.075, 0.008, 0.012, "a", "pano", plana=False, trama="malha", gordo=0.3, dobra=0.1, estampa=lambda q, n, t: passo(0.010, 0.008, np.abs((q - c) @ d)), zona2="b", teto=700)  # noqa: F821
    return [p]


@peca("pulso-bracelete", {"a": ("Metal", OURO), "g": ("Pedra", "#58c8ea")}, 256)
def bracelete():
    p, c, d, n, l_, r = pulseira(0.86, 0.085, 0.012, 0.007, "a", "metal", plana=False, trama="escova", dobra=0, teto=900)
    out = [p] + gema(c + n * (r + 0.001), n, 0.016, "g", "a", "pulso", pesos="lowerarm01.L")
    for h in (-0.040, 0.040):
        q, *_ = pulseira(0.86 + h / 0.437, 0.010, 0.014, 0.008, "a", "metal", gordo=0.5)
        out.append(q)
    return out


@peca("pulso-cronografo", {"a": ("Pulseira", PRATA), "b": ("Caixa e ponteiros", PRATA), "c": ("Mostrador", "#23304a")}, 64)
def cronografo():
    out, base = [], None
    for k in range(-1, 2):
        p, c, d, n, l_, r = pulseira(0.955 + k * 0.0, 0.026, 0.010, 0.006, "a", "metal")
        base = (c, d, n, r)
    out.append(p)
    c, d, n, r = base
    out += mostrador(c, d, n, r, 0.030, [(1.9, 0.5, 0.0030), (-0.3, 0.85, 0.0020), (3.6, 0.7, 0.0010)], alto=0.013)
    b = np.cross(d, n)
    for ang in (0.0, 0.5, -0.5):
        w = b * math.cos(ang) + d * math.sin(ang)
        out.append(Peca(torno([(0.0045, 0), (0.0050, 0.004), (0.003, 0.007)], 10, c + n * (r + 0.002) + w * 0.030, w), "b", "metal", **PU, plana=True, teto=60))
    return out


@peca("pulso-couro", {"a": ("Couro", COURO_), "m": ("Metal", OURO)}, 256)
def couro_():
    p, c, d, n, l_, r = pulseira(0.90, 0.055, 0.010, 0.007, "a", "couro", plana=False, trama="couro", dobra=0.2, pesponto=[(0.006, 0.008)], teto=700)
    out = [p, Peca(fivela(c + n * (r + 0.001), n, 0.034, 0.040, 0.005), "m", "metal", **PU, plana=True, teto=400)]
    for x in (1.2, 2.0, 2.8, -1.2, -2.0):
        w = n * math.cos(x) + l_ * math.sin(x)
        out.append(Peca(esfera(c + w * r, 0.0065, 8, 6), "m", "metal", **PU, plana=True, teto=60))
    return out


@peca("pulso-elos", {"a": ("Corrente", OURO)}, 64)
def pulso_elos():
    p, c, d, n, l_, r = pulseira(0.955, 0.020)
    t = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    q = c + np.outer(np.cos(t), n) * r + np.outer(np.sin(t), l_) * r * 0.92
    return [Peca(x.obj, "a", "metal", **PU, plana=True, teto=3000) for x in corrente(np.r_[q, q[:1]], "a", 0.022, 0.0055, "pulso", "lowerarm01.L")]


__all__ = [n for n in dir() if not n.startswith("__")]

if __name__ == "__main__":
    import sys

    roda(sys.argv[1:])
