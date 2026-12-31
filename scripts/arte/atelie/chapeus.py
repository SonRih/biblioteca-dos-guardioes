"""Chapéus, elmos, capuzes e enfeites de cabeça, no estilo novo (ADR-122). Tudo anda com o osso da cabeça."""

from fios import *  # noqa: F403
from forja import *  # noqa: F403
from alfaiate import *  # noqa: F403

EIXO = np.array([0, -0.012, 0.0])
Z0 = 2.83  # a altura em que a copa encosta: logo acima da orelha
OURO, PRATA, COURO_, BRANCO_, PRETO = "#d9a93f", "#c9ced8", "#5a3a26", "#eeeae2", "#23232b"
K = dict(parte="cabeca", pesos="head")


def touca(altura=2.86, raios=(0.176, 0.198, 0.205), centro=(0, -0.012, 2.83), tomba=0.0, fecha=None):
    """Até onde o cabelo cabe debaixo da peça, no eixo do app. `tomba`: a linha sobe na frente (positivo)."""
    n = np.array([0, tomba, 1.0])
    n /= np.linalg.norm(n)
    c = np.array(centro, float)
    app = lambda p: [round(float(x), 4) for x in (p[0], p[2], -p[1])]  # noqa: E731
    return {"touca": {"normal": app(n), "altura": round(float(n @ np.array([0, -0.012, altura])), 4), "centro": app(c), "raio": [raios[0], raios[2], raios[1]]} | ({"fecha": fecha} if fecha else {})}


def aperta(altura, raios, cinta=0.02, centro=None, normal=(0, 0, 1), rumo=None):
    """Faixa, tiara e fone: apertam o cabelo só onde passam. `raios` em x, y e z; `rumo`: só deste lado."""
    app = lambda p: [round(float(x), 4) for x in (p[0], p[2], -p[1])]  # noqa: E731
    n = np.array(normal, float) / np.linalg.norm(normal)
    c = np.array(centro if centro is not None else (0, -0.012, altura), float)
    return {"touca": {"normal": app(n), "altura": round(float(altura), 4), "centro": app(c), "raio": [raios[0], raios[2], raios[1]], "cinta": cinta} | ({"rumo": app(rumo)} if rumo else {})}


def copa(rx=0.190, ry=0.213, rz=0.222, z0=Z0, de=0.0, ate=1.0, seg=64, n=16, e=1.0, y0=-0.012, forma=None):
    """Cúpula da testa ao alto. `e` < 1 é mais quadrada; `forma(a, t)` devolve um deslocamento (n, 3)."""
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    out = []
    for t in np.linspace(de, ate, n):
        f = t * math.pi / 2
        r = max(math.cos(f), 1e-3) ** e
        p = np.c_[np.sin(a) * rx * r, y0 - np.cos(a) * ry * r, np.full(seg, z0 + rz * math.sin(f) ** (1 / max(e, 0.35) if e < 1 else 1))]
        out.append(p + (forma(a, t) if forma else 0))
    return virada(aneis(out, True), EIXO + [0, 0, z0])


def contorno(rx=0.190, ry=0.213, z=Z0, y0=-0.012, seg=64):
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    return np.c_[np.sin(a) * rx, y0 - np.cos(a) * ry, np.broadcast_to(z, (seg,))], a


def aba(anel_, a, larg, cai_=lambda a, t: 0 * a, n=7, grossa=0.009):
    """Aba em volta de um anel. `larg(a)` e `cai_(a, t)`: quanto sai e quanto desce."""
    fora = anel_ - EIXO
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    linhas = [anel_ + fora * (np.broadcast_to(larg(a), a.shape) * t)[:, None] - np.c_[0 * a, 0 * a, np.broadcast_to(cai_(a, t), a.shape)] for t in np.linspace(0, 1, n)]
    o = aneis(linhas)
    virada(o)
    if normais(o)[:, 2].mean() < 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(o, grossa, 0)
    return divide(o, 1)


def volta(rx, ry, z, alto, grossa=0.007, y0=-0.012, tomba=0.0, seg=72, n=5, abre=0.0, gordo=0.0):
    """Fita em volta da copa. `tomba`: sobe na frente; `gordo`: barriga no meio."""
    p, a = contorno(rx, ry, z, y0, seg)
    p[:, 2] += np.cos(a) * tomba
    fora = p - EIXO
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    linhas = [p + fora * (grossa + gordo * math.sin(math.pi * t) + abre * t) + [0, 0, alto * (t - 0.5)] for t in np.linspace(0, 1, n)]
    linhas = [p + [0, 0, -alto * 0.5]] + linhas + [p + fora * abre + [0, 0, alto * 0.5]]
    return virada(aneis(linhas), EIXO + [0, 0, z])


def P(obj, zona, classe="pano", **k):
    return Peca(obj, zona, classe, **(K | k))


def costura_de_gomos(rx, ry, rz, gomos=6, fase=0.0, z0=Z0, e=1.0, ate=0.96):
    out = []
    for i in range(gomos):
        a = fase + 2 * math.pi * i / gomos
        t = np.linspace(0.02, ate, 24)
        r = np.cos(t * math.pi / 2) ** e
        out.append(np.c_[math.sin(a) * rx * r, -0.012 - math.cos(a) * ry * r, z0 + rz * np.sin(t * math.pi / 2)])
    return out


def nota_copa(o):
    return Alvo(o)


def corda_de_fita(p, n, larg, nome, zona, pai="head", grossa=0.007, juntas=4, classe="pano", trama=None, bico=True, **k):
    """Ponta de faixa que balança."""
    c = curva(p, 26)
    w = np.full(len(c), larg)
    if bico:
        w[-4:] *= np.linspace(1, 0.55, 4)
    o = fita(c, np.broadcast_to(np.asarray(n, float), c.shape), w, grossa)
    return Peca(o, zona, classe, "cabeca", trama, 0, grade=Corda(c, pai, nome, juntas), teto=260, plana=True, **k)


# ---------------------------------------------------------------- do dia a dia
@peca("chapeu-fone", {"a": ("Casco", "#23272f"), "b": ("Luz", "#f0a63a"), "c": ("Almofada", "#3a3f4a"), "m": ("Metal", PRATA)}, 512, **aperta(-0.010, (0.200, 9.0, 0.238), 0.026, (0, -0.010, 2.80), (0, 1, 0)))
def fone():
    t = np.linspace(-1, 1, 44)
    arco = np.c_[np.sin(t * 1.52) * 0.214, np.full(44, -0.010), 2.80 + np.cos(t * 1.52) * 0.258 - 0.012]
    fora = arco - [0, -0.010, 2.80]
    out = [P(fita(arco, fora, 0.052 - 0.014 * np.abs(t), 0.014), "a", "placa", teto=700)]
    s_ = slice(9, 35)
    out.append(P(fita(arco[s_] - fora[s_] * 0.055, -fora[s_], 0.046, 0.013, 0.2), "c", "couro", trama="couro", teto=500))
    for s in (1, -1):
        c = np.array([s * 0.186, -0.012, 2.775])
        b = para((s, 0.02, 0.02))
        out.append(P(torno([(0.040, 0), (0.066, 0.002), (0.072, 0.012), (0.070, 0.026), (0.052, 0.030)], 26, c, b[:, 2]), "c", "couro", trama="couro", teto=600))
        out.append(P(torno([(0.062, 0.024), (0.068, 0.032), (0.064, 0.050), (0.050, 0.058), (0.030, 0.060)], 28, c, b[:, 2]), "a", "placa", teto=700))
        out.append(P(torno([(0.040, 0.0585), (0.047, 0.0625), (0.040, 0.0645)], 28, c, b[:, 2], True), "b", "luz", plana=True, teto=300))
        out.append(P(tubo(curva([c + [s * 0.040, 0, 0.055], c + [s * 0.040, 0, 0.10], [s * 0.212, -0.010, 2.90]], 10), 0.009, 8), "m", "metal", plana=True, teto=200))
    m = curva([(0.232, -0.030, 2.755), (0.225, -0.110, 2.700), (0.165, -0.190, 2.655), (0.085, -0.222, 2.640)], 26)
    out += [P(tubo(m, 0.0055, 8), "a", "placa", plana=True, teto=300), P(esfera(m[-1], (0.019, 0.013, 0.013), 12, 8), "c", "pano", plana=True, teto=160)]
    return out


def _bone(vira=1, zonas_=("a", "b"), selo=True):
    rx, ry, rz = 0.190, 0.214, 0.212
    o = copa(rx, ry, rz, 2.835, e=0.90)
    al = Alvo(o)
    gomos = costura_de_gomos(rx * 1.001, ry * 1.001, rz, 6, math.pi / 6, 2.835, 0.90)
    out = [P(o, zonas_[0], trama="sarja", dobra=0.5, costuras=[(gomos, 0.0018, -0.30, 0), ([g + [0.007, 0, 0] for g in gomos], 0.0010, -0.16, 0.012)], beira=[(0, 0.022, -0.10)], pesponto=[(0.022, 0.012)], teto=2600)]
    p, a = contorno(rx, ry, 2.842, seg=72)
    if vira < 0:
        p[:, 1] = -0.024 - p[:, 1]
        a = a + math.pi
    q = np.cos(a)
    larg = lambda _: 0.145 * np.clip(q - 0.12, 0, 1) ** 0.42 * (q > 0.12)  # noqa: E731
    k = q > 0.10
    # só o pedaço da frente tem aba
    aa, pp = a[k], p[k]
    ordem = np.argsort(np.arctan2(np.sin(aa), np.cos(aa)))
    aa, pp = aa[ordem], pp[ordem]
    fora = np.array([0, -1.0 * vira, 0])
    s = np.arctan2(np.sin(aa), np.cos(aa))
    linhas = []
    for t in np.linspace(0, 1, 8):
        w = 0.135 * np.clip(1 - (s / 1.46) ** 2, 0, 1) ** 0.55 * t
        linhas.append(pp + fora * w[:, None] - np.c_[0 * s, 0 * s, 0.030 * t * t + 0.040 * (np.sin(s) ** 2) * t])
    b = folha_de(linhas)
    if normais(b)[:, 2].mean() < 0:
        edita(b, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(b, 0.008, 0)
    out.append(P(b, zonas_[1], trama="sarja", dobra=0.2, pesponto=[(0.010, 0.010), (0.022, 0.010), (0.034, 0.010)], beira=[(0, 0.004, -0.2)], teto=900))
    out.append(P(esfera((0, -0.012, 2.835 + rz + 0.002), (0.013, 0.013, 0.007), 12, 6), zonas_[1], plana=True, teto=120))
    if selo:
        d = placa(al, plano(0, 2.930, vira > 0), [(-0.040, 0.030), (0.040, 0.030), (0.040, -0.006), (0, -0.036), (-0.040, -0.006)], 0.009, 0.010, 0.002, passo=0.008, alisa_=2)
        out.append(P(d[0], "g", trama="tela", dobra=0, pesponto=[(0.005, 0.008)], teto=200))
    return out


@peca("chapeu-bone", {"a": ("Copa", "#2b3350"), "b": ("Aba", "#f0932b"), "g": ("Emblema", "#f0932b")}, 512, **touca(2.875))
def bone():
    return _bone()


@peca("chapeu-viradinho", {"a": ("Copa", "#b5302a"), "b": ("Aba", "#23232b"), "m": ("Fecho", PRATA)}, 512, **touca(2.875))
def viradinho():
    out = _bone(-1, selo=False)
    # a meia-lua do fecho, na testa
    a = np.linspace(-0.62, 0.62, 30)
    p = np.c_[np.sin(a) * 0.196, -0.012 - np.cos(a) * 0.220, 2.853 + 0.0 * a]
    out.append(P(fita(p, p - EIXO - [0, 0, 2.853], 0.024, 0.006), "b", "couro", teto=240, plana=True))
    for i in range(5):
        x = (i - 2) * 0.17
        q = np.array([math.sin(x) * 0.202, -0.012 - math.cos(x) * 0.226, 2.853])
        out.append(P(esfera(q, 0.0042, 8, 6), "m", "metal", plana=True, teto=60))
    return out


@peca("chapeu-gorro", {"a": ("Gorro", "#3f6fa8"), "b": ("Dobra", "#e9e6df"), "p": ("Pompom", "#f2efe8")}, 512, **touca(2.87, (0.180, 0.202, 0.215)))
def gorro():
    o = copa(0.196, 0.220, 0.235, 2.86, e=0.86, forma=lambda a, t: np.c_[0 * a, 0.030 * np.full(len(a), t**2), 0 * a])
    out = [P(o, "a", trama="malha", dobra=0.5, degrade=(2.88, 3.05, 0.08), teto=2200)]
    out.append(P(volta(0.194, 0.218, 2.872, 0.092, 0.012, tomba=0.010, gordo=0.010), "b", trama="malha", dobra=0.2, teto=1500))
    r = np.random.default_rng(2)
    n = r.normal(0, 1, (90, 3))
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    c = np.array([0, 0.018, 3.128])
    out.append(P(esfera(c, 0.044, 14, 10), "p", "pano", trama="pelo", teto=260))
    out.append(pelagem(c + n * 0.036, n, n + r.normal(0, 0.3, n.shape), 0.040, 0.016, 2, "p", "cabeca", "head", cai=0.1, solta=0.9))
    return out


def _no(c, zona, tam=0.026, trama=None):
    return P(esfera(c, (tam, tam * 0.8, tam), 14, 10), zona, trama=trama, teto=200, plana=True)


@peca("chapeu-bandana", {"a": ("Bandana", "#a3202c"), "b": ("Estampa", "#f2e6d8")}, 512, **aperta(2.895, (0.184, 0.208, 9.0), 0.040))
def bandana():
    pinta_ = lambda q, n, t: np.maximum(passo(0.012, 0.009, np.hypot((q[:, 0] * 22 + 0.5) % 1 - 0.5, (q[:, 2] * 22) % 1 - 0.5) / 22), 0)  # noqa: E731
    o = volta(0.187, 0.211, 2.895, 0.078, 0.008, tomba=0.018, gordo=0.007, n=7)
    c = np.array([0, 0.205, 2.875])
    out = [P(o, "a", trama="tela", estampa=pinta_, zona2="b", beira=[(0, 0.004, -0.25)], teto=1600), _no(c + [0, 0.018, 0], "a")]
    for s, comp in ((1, 0.20), (-1, 0.26)):
        out.append(corda_de_fita([c + [s * 0.008, 0.020, 0], c + [s * 0.035, 0.050, -0.05], c + [s * 0.055, 0.060, -comp * 0.6], c + [s * 0.050, 0.058, -comp]], (0, 1, 0.1), 0.044, f"ponta{s}", "a"))
    return out


@peca("chapeu-palha", {"a": ("Palha", "#e0b866"), "b": ("Fita", "#a3202c")}, 768, **touca(2.875, (0.180, 0.202, 0.170)))
def palha():
    tranca = lambda q, no, t: (0.90 + 0.16 * np.sign(np.sin(np.arctan2(q[:, 0], -(q[:, 1] + 0.012)) * 90) * np.sin(np.hypot(np.hypot(q[:, 0], q[:, 1] + 0.012), (q[:, 2] - 2.85) * 1.2) * 420)))[:, None] * np.ones(3)  # noqa: E731
    o = copa(0.192, 0.215, 0.165, 2.872, e=0.50)
    p, a = contorno(0.192, 0.215, 2.872, seg=72)
    b = aba(p, a, lambda a: 0.165 + 0.012 * np.sin(3 * a + 1), lambda a, t: 0.022 * t - 0.018 * np.cos(2 * a) * t**2, 8, 0.010)
    return [P(o, "a", "fibra", pinta=tranca, dobra=0, teto=1500), P(b, "a", "fibra", pinta=tranca, dobra=0, beira=[(0, 0.006, -0.2)], teto=2600), P(volta(0.192, 0.215, 2.902, 0.050, 0.006), "b", trama="tela", dobra=0.2, teto=900)]


@peca("chapeu-cowboy", {"a": ("Feltro", "#6b4426"), "b": ("Fita", "#3a2417"), "m": ("Fivela", OURO)}, 768, **touca(2.875, (0.180, 0.202, 0.175)))
def cowboy():
    funda = lambda a, t: np.c_[-np.sin(a) * 0.055 * np.exp(-((np.abs(np.sin(a)) - 0.8) / 0.35) ** 2) * passo(0.35, 0.95, np.full(len(a), t)) * (np.cos(a) > -0.2), 0 * a, -0.052 * np.exp(-((np.sin(a) * math.cos(t * math.pi / 2) ** 0.5) / 0.35) ** 2) * float(passo(0.72, 1.0, t)) + 0.010 * np.cos(a) * t]  # noqa: E731
    o = copa(0.192, 0.217, 0.215, 2.872, e=0.45, n=20, forma=funda)
    p, a = contorno(0.192, 0.217, 2.872, seg=80)
    b = aba(p, a, lambda a: 0.150 + 0.030 * np.cos(a) ** 2, lambda a, t: 0.030 * np.cos(a) ** 2 * t - 0.105 * np.sin(a) ** 4 * t**1.8, 9, 0.010)
    f = volta(0.193, 0.218, 2.898, 0.036, 0.006)
    q = np.array([0.195, -0.030, 2.898])
    return [P(o, "a", "pano", trama=None, dobra=0.6, teto=2600), P(b, "a", "pano", dobra=0.2, beira=[(0, 0.006, -0.25)], pesponto=[(0.010, 0.012)], teto=2800), P(f, "b", "couro", trama="couro", dobra=0, teto=700), P(fivela(q + [0.008, 0, 0], np.array([1.0, -0.1, 0]) / 1.005, 0.040, 0.046, 0.006), "m", "metal", plana=True, teto=400)]


@peca("chapeu-cartola", {"a": ("Cartola", "#1d1b22"), "b": ("Fita", "#8c1f28")}, 768, **touca(2.88, (0.176, 0.198, 0.20)))
def cartola():
    a_ = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    perfil = [(0.0, 1.0), (0.10, 0.975), (0.5, 0.955), (0.85, 0.985), (0.96, 1.0), (1.0, 0.985), (1.004, 0.90), (1.0, 0.0)]
    linhas = [np.c_[np.sin(a_) * 0.190 * r, -0.012 - np.cos(a_) * 0.212 * r, np.full(64, 2.875 + 0.300 * h)] for h, r in perfil]
    o = virada(aneis(linhas, True), EIXO + [0, 0, 3.0])
    p, a = contorno(0.190, 0.212, 2.876, seg=72)
    b = aba(p, a, lambda a: 0.088, lambda a, t: 0.012 * np.cos(a) ** 2 * t - 0.040 * np.sin(a) ** 2 * t**2, 6, 0.010)
    return [P(o, "a", "fibra", dobra=0.4, teto=1500), P(b, "a", "fibra", dobra=0.2, beira=[(0, 0.007, 0.12)], teto=1800), P(volta(0.189, 0.211, 2.915, 0.062, 0.006), "b", "fibra", dobra=0.2, teto=800)]


# ---------------------------------------------------------------- orelhas, tiaras e coroas
def arquinho(zona="c", larg=0.020, grossa=0.008, y=0.012, classe="placa", r=0.186, alto=0.232):
    t = np.linspace(-1, 1, 40)
    p = np.c_[np.sin(t * 1.50) * r, np.full(40, y), 2.80 + np.cos(t * 1.50) * alto]
    return P(fita(p, p - [0, y, 2.80], larg, grossa), zona, classe, plana=True, teto=420)


def orelha_de_bicho(s, zona="a", dentro="b", x=0.115, z=2.985, alto=0.135, larg=0.105, abre=0.30, y=0.0, pelo=True, curva_=0.25):
    """Orelha pontuda em concha, com o lado de dentro de outra cor."""
    linhas = []
    for t in np.linspace(0, 1, 10):
        w = larg * 0.5 * (1 - t**1.6) ** 0.85
        u = np.linspace(-1, 1, 11)
        linhas.append(np.c_[u * w, 0.034 * (1 - u**2) * (1 - t) - curva_ * 0.10 * t**2, np.full(11, alto * t)])
    o = folha_de(linhas)
    d = copia(o)
    espessa(o, 0.012, -1)
    b = gira((0, 1, 0), s * math.degrees(abre)) @ gira((0, 0, 1), -s * 14)
    lugar = lambda q: q @ b.T + [s * x, y, z]  # noqa: E731
    co = pontos(d)
    co[:, 0] *= 0.74
    co[:, 2] = co[:, 2] * 0.80 + alto * 0.03
    co[:, 1] -= 0.006
    move(d, lugar(co))
    move(o, lugar(pontos(o)))
    para_fora(o)
    out = [P(divide(o, 1), zona, trama="pelo", dobra=0.2, teto=520), P(d, dentro, trama="pelo", dobra=0, teto=200)]
    if pelo:
        r = np.random.default_rng(4)
        u = r.uniform(-0.7, 0.7, 16)
        pts = lugar(np.c_[u * larg * 0.36, np.full(16, -0.004), r.uniform(0.004, 0.035, 16)])
        out.append(pelagem(pts, np.broadcast_to([0, -1.0, 0.1], pts.shape), np.c_[u * 0.3, np.full(16, -0.25), np.ones(16)], 0.055, 0.013, 1, dentro, "cabeca", "head", cai=0.0, solta=0.2))
    return out


@peca("chapeu-gato", {"a": ("Orelhas", "#2a2430"), "b": ("Dentro", "#e79aa8"), "c": ("Arco", "#23232b")}, 384)
def gato():
    return [arquinho("c", 0.016, 0.007, 0.0)] + sum((orelha_de_bicho(s) for s in (1, -1)), [])


def tiara_de(alto, zona="m", y=-0.030, base=2.945, larg=2.0, n=60, grossa=0.007, frente=0.020, r=(0.176, 0.196)):
    """Faixa de metal na testa com o contorno de cima dado por `alto(u)`, u de -1 a 1."""
    u = np.linspace(-1, 1, n)
    a = u * larg * 0.80
    p = np.c_[np.sin(a) * r[0], -0.012 - np.cos(a) * r[1], base - 0.045 * np.abs(u) ** 1.5 + 0 * u]
    fora = p - EIXO - [0, 0, base]
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    h = np.array([alto(x) for x in u])
    linhas = [p + fora * frente * 0.2 + np.c_[0 * u, 0 * u, h * t] - fora * (0.028 * t * (h / max(h.max(), 1e-6)))[:, None] * 0.6 for t in np.linspace(0, 1, 6)]
    o = folha_de(linhas)
    if (normais(o) * fora[np.tile(np.arange(n), 6)]).sum() < 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(o, grossa, 0)
    beira_ = tubo(linhas[0] - [0, 0, 0.002], 0.0052, 6)
    return [P(o, zona, "metal", trama="escova", teto=1500, nitidez=0.7), P(beira_, zona, "metal", plana=True, teto=500)]


def _joia(p, n, raio, zona="g", engaste="m", **k):
    return gema(np.asarray(p, float), np.asarray(n, float) / np.linalg.norm(n), raio, zona, engaste, "cabeca", pesos="head", **k)


TIARA = aperta(2.945, (0.170, 0.192, 9.0), 0.030, rumo=(0, -1, 0))


@peca("chapeu-tiara", {"m": ("Metal", OURO), "g": ("Pedras", "#58c8ea")}, 384, **TIARA)
def tiara():
    pico = lambda u: 0.022 + 0.075 * max(1 - abs(u) / 0.16, 0) ** 1.2 + 0.034 * max(1 - abs(abs(u) - 0.36) / 0.13, 0) + 0.018 * max(1 - abs(abs(u) - 0.66) / 0.12, 0)  # noqa: E731
    out = tiara_de(pico)
    out += _joia((0, -0.211, 2.985), (0, -1, 0.12), 0.017)
    for s in (1, -1):
        out += _joia((s * 0.050, -0.206, 2.966), (s * 0.25, -1, 0.1), 0.009)
    return out


@peca("chapeu-coroa", {"m": ("Ouro", OURO), "v": ("Veludo", "#8c1f28"), "g": ("Pedras", "#58c8ea"), "p": ("Arminho", "#f2efe8")}, 512, **touca(2.918, (0.164, 0.182, 0.150), (0, -0.012, 2.90)))
def coroa():
    rx, ry, z = 0.172, 0.190, 2.925
    n = 80
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    dente = np.abs((a * 8 / (2 * math.pi)) % 1 - 0.5) * 2  # 1 na ponta
    h = 0.055 + 0.085 * dente**1.5
    p = np.c_[np.sin(a) * rx, -0.012 - np.cos(a) * ry, np.full(n, z)]
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    linhas = [p + fora * 0.030 * t * (h / 0.14)[:, None] + np.c_[0 * a, 0 * a, h * t] for t in np.linspace(0, 1, 7)]
    o = virada(aneis(linhas), EIXO + [0, 0, z])
    espessa(o, 0.009, 0)
    out = [P(o, "m", "metal", trama="escova", quina=True, teto=2600)]
    for zz, r in ((z + 0.002, 0.008), (z + 0.044, 0.005)):
        q, _ = contorno(rx + 0.004, ry + 0.004, zz, seg=64)
        out.append(P(tubo(q, r, 8, volta=True), "m", "metal", plana=True, teto=900))
    for i in range(8):
        x = 2 * math.pi * i / 8
        w = np.array([math.sin(x), -math.cos(x), 0])
        topo = np.array([math.sin(x) * (rx + 0.030), -0.012 - math.cos(x) * (ry + 0.030), z + 0.146])
        out.append(P(esfera(topo, 0.011, 10, 8), "m", "metal", plana=True, teto=110))
        out += _joia([math.sin(x) * (rx + 0.016), -0.012 - math.cos(x) * (ry + 0.016), z + 0.072], w + [0, 0, 0.1], 0.010 if i % 2 else 0.014)
    out.append(P(copa(rx - 0.006, ry - 0.006, 0.105, z + 0.02, e=0.8), "v", "fibra", trama=None, dobra=1.0, teto=900))
    q, _ = contorno(rx + 0.006, ry + 0.006, z - 0.012, seg=40)
    out.append(pelagem(np.repeat(q, 2, 0) + np.tile([[0, 0, 0.006], [0, 0, -0.008]], (40, 1)), np.repeat(fora[::2], 2, 0), np.repeat(np.c_[-np.cos(a), -np.sin(a), 0 * a][::2], 2, 0) * [-1, 1, 1] + [0, 0, -0.3], 0.030, 0.018, 1, "p", "cabeca", "head", cai=0.1, solta=0.7))
    return out


@peca("chapeu-aureola", {"g": ("Luz", "#ffd76a")}, 64)
def aureola():
    q, _ = contorno(0.150, 0.150, 3.185, 0.02, 56)
    fino, _ = contorno(0.178, 0.178, 3.180, 0.02, 56)
    return [P(tubo(q, 0.0105, 10, volta=True), "g", "luz", plana=True), P(tubo(fino, 0.0026, 6, volta=True), "g", "luz", plana=True)]


def chifre(p0, caminho, r0, zona="o", aneis_=9, classe="osso", ponta=0.004, sulco=0.10, n=34, achata=1.0):
    """Chifre com anéis de crescimento: do pé grosso à ponta."""
    c = curva([np.asarray(p0) + q for q in caminho], n)
    t = np.linspace(0, 1, n)
    r = r0 * (1 - t) ** 0.8 + ponta
    r = r * (1 + sulco * np.maximum(np.sin(t * aneis_ * 2 * math.pi), 0) * (1 - t))
    a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    o = tubo(c, r, perfil=np.c_[np.cos(a), np.sin(a) * achata])
    return P(o, zona, classe, trama="osso", dobra=0.5, tom=None, degrade=None, pinta=lambda q, no, tt: (1.10 - 0.55 * passo(0.0, 0.9, np.clip(cKDTree(c).query(q)[1] / n, 0, 1)))[:, None] * np.ones(3), teto=900, nitidez=0.8)


@peca("chapeu-chifres", {"o": ("Chifres", "#d8c8a8"), "m": ("Aros", OURO)}, 512)
def chifres():
    out = []
    for s in (1, -1):
        b = np.array([s * 0.095, -0.105, 2.955])
        out.append(chifre(b, [(0, 0, 0), (s * 0.055, -0.020, 0.055), (s * 0.105, 0.010, 0.130), (s * 0.085, 0.030, 0.215), (s * 0.030, 0.015, 0.265)], 0.031))
        out.append(P(torno([(0.036, 0), (0.040, 0.008), (0.036, 0.016)], 16, b + [s * 0.012, -0.004, 0.004], (s * 0.6, -0.2, 0.7), True), "m", "metal", plana=True, teto=200))
    return out


# ---------------------------------------------------------------- fantasia
@peca("chapeu-mago", {"a": ("Chapéu", "#4a2f8c"), "b": ("Estrelas", OURO), "d": ("Faixa", COURO_), "m": ("Fivela", OURO), "f": ("Forro", "#2a1a5a")}, 1024, **touca(2.88, (0.176, 0.198, 0.21)))
def mago():
    a_ = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    t = np.linspace(0, 1, 26)
    eixo = curva([(0, -0.012, 2.872), (0, 0.000, 3.02), (0.010, 0.045, 3.20), (0.045, 0.135, 3.32), (0.110, 0.225, 3.34)], 26)
    r = np.interp(t, (0, 0.12, 0.45, 0.8, 1), (1, 0.86, 0.50, 0.20, 0.03)) * (1 + 0.05 * np.sin(t * 26) * passo(0.15, 0.5, t))
    tang = np.gradient(eixo, axis=0)
    linhas = []
    for c, k, d in zip(eixo, r, tang):
        b = para(d, (0, 1, 0))
        linhas.append(c + np.outer(np.sin(a_) * 0.193 * k, b[:, 0] * np.sign(b[0, 0] or 1)) - np.outer(np.cos(a_) * 0.216 * k, np.cross(d / np.linalg.norm(d), b[:, 0] * np.sign(b[0, 0] or 1)) * -1))
    o = virada(aneis(linhas, True))
    para_fora(o)
    p, a = contorno(0.193, 0.216, 2.873, seg=80)
    b = aba(p, a, lambda a: 0.205 + 0.016 * np.sin(2 * a + 0.6), lambda a, t: 0.050 * t**1.4 + 0.026 * np.sin(3 * a + 0.5) * t**1.5, 9, 0.010)
    estrelas = lambda q, n_, tt: _estrelinhas(q)  # noqa: E731
    return [P(o, "a", trama="tela", dobra=1.2, estampa=estrelas, zona2="b", forro="f", teto=3000), P(b, "a", trama="tela", dobra=0.5, beira=[(0.006, 0.016, 0, 1)], zona2="b", forro="f", teto=3000), P(volta(0.192, 0.215, 2.902, 0.056, 0.008, y0=-0.010), "d", "couro", trama="couro", dobra=0, teto=800), P(fivela(np.array([0, -0.236, 2.902]), np.array([0, -1, 0.05]), 0.066, 0.074, 0.009), "m", "metal", plana=True, teto=600)]


def _estrelinhas(q, n=34, semente=8, tam=0.017):
    """Estrelas de quatro pontas espalhadas numa superfície: 0 a 1."""
    r = np.random.default_rng(semente)
    k = r.choice(len(q), min(n, len(q)), replace=False)
    c = q[np.sort(k)]
    out = np.zeros(len(q))
    s = r.uniform(0.6, 1.3, len(c)) * tam
    for p, w in zip(c, s):
        d = q - p
        m = np.abs(d).max(1) < w * 1.2
        x, z = np.abs(d[m, 2]), np.hypot(d[m, 0], d[m, 1])
        out[m] = np.maximum(out[m], passo(1.05, 0.85, (np.sqrt(x / w) + np.sqrt(z / w))))
    return out


def capuz_vestido(zona="a", forro="f", folga=0.040, comp=0.0, bico=0.0, trama="tela", beira=None, zona2=None, pelo=None, corte=None, dobra=1.0, classe="pano", rosto_=(0.150, 0.205), teto=4600, manto=True, abre=0.0):
    """Capuz na cabeça, com a capinha que cai nos ombros."""
    seg, n = 72, 22
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    c = np.array([0, -0.005, 2.80])
    rx, ry, rz = 0.206 + folga * 0.6, 0.234 + folga * 0.6, 0.258 + folga * 0.5
    linhas = []
    for t in np.linspace(0, 1, n):  # da nuca (atrás) para a boca (frente), em anéis verticais
        y = math.cos(t * math.pi * 0.80)  # 1 atrás, -0.8 na frente
        r = math.sqrt(max(1 - y * y, 0.0)) if t < 0.5 else 1.0 - 0.03 * (t - 0.5)
        x = np.sin(a) * rx * r
        z = np.cos(a) * np.where(np.cos(a) > 0, rz, 0.27) * r
        p = np.c_[x, np.full(seg, c[1] + ry * y * 1.02), c[2] + z]
        # o bico do capuz cai para trás
        p[:, 1] += bico * np.exp(-((a - 0) ** 2) / 0.4) * passo(0.6, 0.0, np.full(seg, t)) + bico * np.exp(-((a - 2 * math.pi) ** 2) / 0.4) * float(passo(0.6, 0.0, t))
        p[:, 2] -= bico * 0.6 * (np.exp(-(a**2) / 0.4) + np.exp(-((a - 2 * math.pi) ** 2) / 0.4)) * float(passo(0.5, 0.0, t))
        linhas.append(p)
    o = virada(aneis(linhas), c)
    edita(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4))
    recorta(o, lambda q: 2.545 - q[:, 2])
    # boca: abre o rosto numa curva
    recorta(o, lambda q: np.where(q[:, 1] < -0.02, 1 - (np.abs(q[:, 0]) / rosto_[0]) ** 2.4 - (np.abs(q[:, 2] - 2.775) / rosto_[1]) ** 2.4, -1.0) - 0.0)
    o = divide(o, 1)
    co = pontos(o)
    co += normais(o) * (0.007 * ruido(co, 9, 2) + 0.004 * ruido(co, 21, 1))[:, None]
    move(o, co)
    out = [P(o, zona, classe, trama=trama, dobra=dobra, beira=beira or [(0, 0.016, -0.12)], zona2=zona2, forro=forro, pesponto=[] if beira else [(0.016, 0.013)], teto=teto)]
    if pelo:
        boca = [q for q in beiras(o) if q[:, 1].mean() < -0.02]
        for q in boca[:1]:
            q = refaz(np.r_[q, q[:1]], 60)[:-1]
            fora = q - [0, -0.10, 2.775]
            fora[:, 1] = -0.02
            fora /= np.linalg.norm(fora, axis=1, keepdims=True)
            out.append(pelagem(np.repeat(q, 3, 0), np.repeat(np.c_[fora[:, 0] * 0.4, -np.ones(len(q)), fora[:, 2] * 0.4], 3, 0), np.repeat(fora, 3, 0) + np.tile([[0, 0.5, 0], [0, -0.3, 0], [0, 0.1, 0]], (len(q), 1)), 0.070, 0.022, 1, pelo, "cabeca", "head", cai=0.1, solta=0.6))
    if manto:
        m = corpo_pano(lambda p: 0.052 + 0.02 * min(np.linalg.norm(p - [0, 0.02, 2.50]) / 0.4, 1), 2.05, 0.55, 1, 8)
        longe = lambda p: np.linalg.norm((p - [0, 0.02, 2.50]) * [0.90, 1.05, 1.0], axis=1)  # noqa: E731
        recorta(m, lambda p: longe(p) - (0.27 + comp) * (corte(np.arctan2(p[:, 0], -(p[:, 1] - 0.02))) if corte else 1))
        recorta(m, lambda p: 0.120 - np.hypot(p[:, 0], p[:, 1] - 0.01) - 1.0 * (p[:, 2] < 2.42))
        divide(m, 1)
        out.append(Peca(m, zona, classe, "cabeca", trama, dobra, beira=beira or [(0, 0.016, -0.12)], zona2=zona2, forro=forro, pesponto=[] if beira else [(0.016, 0.013)], teto=2600))
        t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        g = np.c_[np.sin(t) * 0.150, -0.002 - np.cos(t) * 0.150, 2.565 + 0.022 * np.cos(t + math.pi)]
        out.append(Peca(tubo(g, 0.030 + 0.006 * np.sin(5 * t), 10, volta=True), zona, classe, "cabeca", trama, dobra, teto=900, pesos=lambda co: _meio_a_meio(co)))
    return out


def _meio_a_meio(co):
    W = C.pesos(co, 8, 0.03)
    W[:, C.i["neck02"]] += 1.0
    return W / W.sum(1, keepdims=True)


CAPUZ = touca(2.60, (0.196, 0.222, 0.240), (0, -0.002, 2.80), fecha="costas")


@peca("chapeu-capuz", {"a": ("Capuz", "#3f5a46"), "b": ("Barra", "#c9b070"), "f": ("Forro", "#23322a")}, 1024, **CAPUZ)
def capuz_():
    return capuz_vestido(beira=[(0.008, 0.020, 0, 1)], zona2="b", bico=0.06)


@peca("chapeu-elmo", {"a": ("Aço", "#9aa3b3"), "b": ("Filetes", OURO), "p": ("Pluma", "#a3202c"), "d": ("Forro", "#3a2417")}, 768, **touca(2.62, (0.182, 0.206, 0.212), (0, -0.012, 2.80), fecha="tudo"))
def elmo():
    o = copa(0.196, 0.222, 0.232, 2.80, n=18, forma=lambda a, t: np.c_[0 * a, 0 * a, 0.018 * np.exp(-(np.sin(a) / 0.16) ** 2) * math.sin(t * math.pi / 2)])
    # as laterais descem até o queixo, com a abertura em T do rosto
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    s = [np.c_[np.sin(a) * 0.196 * k, -0.012 - np.cos(a) * 0.222 * k2, np.full(72, z)] for z, k, k2 in ((2.80, 1, 1), (2.74, 0.995, 0.99), (2.68, 0.96, 0.95), (2.62, 0.90, 0.90), (2.57, 0.90, 0.88), (2.535, 0.97, 0.92))]
    s = virada(aneis(s), EIXO + [0, 0, 2.7])
    abre_ = lambda q: np.where((q[:, 1] < 0) & (q[:, 2] < 2.822), 0.116 + 0.016 * np.clip((2.70 - q[:, 2]) / 0.15, -1, 1) - np.abs(q[:, 0]), -1.0)  # noqa: E731
    recorta(s, abre_)
    out = [P(divide(o, 1), "a", "metal", trama="escova", teto=2600), P(divide(s, 1), "a", "metal", trama="escova", forro="d", teto=2200)]
    out.append(P(volta(0.197, 0.223, 2.812, 0.030, 0.007), "b", "metal", trama="escova", teto=900))
    for q in beiras(s):
        if len(q) > 20:
            out.append(P(tubo(np.r_[q, q[:1]] if np.linalg.norm(q[0] - q[-1]) < 0.05 else q, 0.0055, 6), "b", "metal", plana=True, teto=900))
    # viseira erguida
    al = Alvo(o)
    v = placa(al, lambda u, w: (np.array([math.sin(u) * 0.9, -0.012 - math.cos(u) * 0.9, 2.79 + w]), np.array([-math.sin(u), math.cos(u), -0.10]) / 1.005), espelho([(0, 0.185), (0.55, 0.165), (0.98, 0.100), (0.92, 0.046), (0.45, 0.038), (0, 0.026)]), 0.024, 0.012, 0.010, lambda u, w: 0.016 * math.exp(-((u / 0.10) ** 2)), 0.0055, 0.014, (0.21, 1), 4)
    out.append(P(v[0], "a", "metal", trama="escova", teto=900, costuras=[([np.c_[np.sin(x) * 0.25, -0.012 - np.cos(x) * 0.275, np.full(20, z)] for z in (2.875, 2.905, 2.935) for x in (np.linspace(0.16, 0.62, 20), np.linspace(-0.62, -0.16, 20))], 0.0045, -0.75, 0)]))
    out.append(P(v[1], "b", "metal", plana=True, teto=500))
    for s_ in (1, -1):
        out.append(P(torno([(0.022, 0), (0.024, 0.006), (0.014, 0.014)], 16, (s_ * 0.196, -0.020, 2.815), (s_, 0, 0)), "b", "metal", plana=True, teto=160))
    # pluma
    t = np.linspace(0, 1, 26)
    c = np.c_[0 * t, 0.02 + 0.34 * t, 3.055 + 0.105 * np.sin(t * 2.3) - 0.20 * t**2]
    out.append(P(torno([(0.012, 0), (0.016, 0.03), (0.010, 0.045)], 12, (0, 0.012, 3.030)), "b", "metal", plana=True, teto=160))
    pts = np.repeat(c, 6, 0)
    r = np.random.default_rng(5)
    lado = np.tile([-1, -0.6, -0.2, 0.2, 0.6, 1], 26)
    out.append(pelagem(pts, np.c_[lado * 0.8, 0 * lado, np.ones(len(lado))], np.c_[lado * 0.55 + r.normal(0, 0.1, len(lado)), np.full(len(lado), 0.8), np.full(len(lado), 0.25)], 0.100, 0.020, 1, "p", "cabeca", "head", cai=0.45, solta=0.35))
    return out


@peca("chapeu-viking", {"a": ("Aço", "#8f98a8"), "b": ("Bronze", "#b98a3f"), "o": ("Chifres", "#e0d2b0"), "d": ("Couro", COURO_)}, 768, **touca(2.875))
def viking():
    o = copa(0.192, 0.216, 0.215, 2.862, e=0.95)
    al = Alvo(o)
    out = [P(divide(o, 1), "a", "metal", trama="risco", teto=1800), P(volta(0.193, 0.217, 2.872, 0.048, 0.010), "b", "metal", trama="risco", teto=1000)]
    for g in (0, math.pi / 2):  # as duas tiras em cruz
        t = np.linspace(-0.98, 0.98, 40)
        w = np.array([math.sin(g), -math.cos(g), 0])
        q = np.array([al.perto(EIXO + [0, 0, 2.862] + w * 0.30 * math.sin(x * math.pi / 2) + [0, 0, 0.30 * math.cos(x * math.pi / 2)]) for x in t])
        out.append(P(fita(q[:, 0], q[:, 1], 0.036, 0.009), "b", "metal", trama="risco", teto=500))
    for i in range(14):
        x = 2 * math.pi * i / 14
        out.append(P(esfera((math.sin(x) * 0.204, -0.012 - math.cos(x) * 0.228, 2.872), 0.0075, 8, 6), "a", "metal", plana=True, teto=60))
    n = placa(Alvo(o, volta(0.193, 0.217, 2.79, 0.20, 0.004)), plano(0, 2.80), espelho([(0, 0.075), (0.024, 0.070), (0.020, 0.0), (0.030, -0.050), (0, -0.066)]), 0.016, 0.010, 0.004, borda=0.0035, passo=0.009, alisa_=3)
    out += [P(n[0], "a", "metal", trama="risco", teto=300), P(n[1], "b", "metal", plana=True, teto=260)]
    for s in (1, -1):
        b = np.array([s * 0.176, -0.012, 2.930])
        out.append(chifre(b, [(0, 0, 0), (s * 0.090, -0.010, 0.020), (s * 0.165, -0.020, 0.085), (s * 0.170, -0.030, 0.175), (s * 0.130, -0.045, 0.240)], 0.036, "o"))
        out.append(P(torno([(0.044, 0), (0.049, 0.010), (0.040, 0.026)], 18, b - [s * 0.006, 0, 0.004], (s, 0, 0.35), True), "b", "metal", plana=True, teto=260))
    return out


@peca("chapeu-kabuto", {"a": ("Casco", "#23242c"), "b": ("Ouro", OURO), "c": ("Cordões", "#a3202c"), "l": ("Lâminas", "#23242c")}, 1024, **touca(2.875))
def kabuto():
    n = 16
    gomo = lambda a, t: np.c_[np.sin(a), -np.cos(a), 0 * a] * (0.006 * np.abs(np.sin(a * n / 2)) * math.cos(t * math.pi / 2))[:, None]  # noqa: E731
    o = copa(0.194, 0.220, 0.205, 2.865, e=0.92, seg=96, forma=gomo)
    out = [P(o, "a", "placa", trama=None, costuras=[(costura_de_gomos(0.200, 0.226, 0.206, n, math.pi / n, 2.865, 0.92), 0.0022, 0.35, 0)], teto=2600)]
    out += [P(torno([(0.030, 0), (0.034, 0.010), (0.022, 0.018), (0.012, 0.026)], 18, (0, -0.010, 3.066)), "b", "metal", plana=True, teto=300), P(volta(0.197, 0.223, 2.873, 0.026, 0.007), "b", "metal", trama="escova", teto=800)]
    # aba da frente
    a = np.linspace(-1.05, 1.05, 32)
    p = np.c_[np.sin(a) * 0.200, -0.012 - np.cos(a) * 0.226, np.full(32, 2.868)]
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    v = folha_de([p + fora * (0.075 * t * np.cos(a * 1.1).clip(0.1))[:, None] - [0, 0, 0.034 * t] for t in np.linspace(0, 1, 6)])
    if normais(v)[:, 2].mean() < 0:
        edita(v, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(v, 0.009, 0)
    out.append(P(v, "a", "placa", beira=[(0, 0.007, 0, 1)], zona2="b", teto=700))
    # guarda-nuca em lâminas, com cordões
    for i in range(4):
        z, r = 2.835 - i * 0.052, 1 + i * 0.13
        aa = np.linspace(1.15, 2 * math.pi - 1.15, 64)
        q0 = np.c_[np.sin(aa) * 0.200 * r, -0.012 - np.cos(aa) * 0.226 * r, np.full(64, z + 0.028)]
        f = np.c_[np.sin(aa), -np.cos(aa), 0 * aa]
        lam = folha_de([q0 + f * 0.040 * t - [0, 0, 0.062 * t] for t in np.linspace(0, 1, 5)])
        if (normais(lam)[:, :2] * f[np.tile(np.arange(64), 5), :2]).sum() < 0:
            edita(lam, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
        espessa(lam, 0.009, 0)
        lacos = lambda q, no, t: passo(0.2, 0.5, np.sin(np.arctan2(q[:, 0], q[:, 1]) * 46)) * passo(0.012, 0.010, np.abs((q[:, 2] - z + 0.004)))  # noqa: E731, B023
        out.append(P(lam, "l", "placa", estampa=lacos, zona2="c", teto=1100))
    for s in (1, -1):  # abas que viram para trás, junto ao rosto
        o_ = placa(Alvo(esfera((s * 0.235, -0.105, 2.830), 0.075, 20, 14)), lambda u, w, s=s: (np.array([s * 0.235 + s * 0.4, -0.45 + 0.0, 2.835 + w]) + np.array([0, 0, 0]) + np.array([s * -u * 0.7, 0, 0]), np.array([-s * 0.75, 0.66, 0])), [(-0.035, 0.045), (0.030, 0.050), (0.042, -0.040), (-0.030, -0.055)], 0.006, 0.010, 0.006, borda=0.004, passo=0.012, alisa_=2)
        if len(o_) > 1:
            out += [P(o_[0], "l", "placa", teto=260), P(o_[1], "b", "metal", plana=True, teto=260)]
    # a lua na testa
    t = np.linspace(-1, 1, 30)
    lua = curva([(-0.150, 0, 0.215), (-0.120, 0, 0.095), (-0.050, 0, 0.022), (0, 0, 0.004), (0.050, 0, 0.022), (0.120, 0, 0.095), (0.150, 0, 0.215)], 30) + [0, -0.248, 2.900]
    out.append(P(fita(lua, np.broadcast_to([0, -1.0, 0.2], lua.shape), 0.046 * (1 - np.abs(t) ** 2.2) + 0.004, 0.010), "b", "metal", trama="escova", teto=700))
    out.append(P(torno([(0.026, 0), (0.028, 0.006), (0.018, 0.014), (0, 0.017)], 20, (0, -0.250, 2.912), (0, -1, 0.1)), "b", "metal", plana=True, teto=300))
    for s in (1, -1):
        c = curva([(s * 0.170, -0.090, 2.78), (s * 0.120, -0.150, 2.66), (s * 0.040, -0.185, 2.585), (0, -0.190, 2.575)], 22)
        out.append(P(tubo(c, 0.0065, 8), "c", plana=True, teto=260))
    return out


@peca("chapeu-faixa", {"a": ("Faixa", "#23366e"), "m": ("Placa", "#9aa3b3"), "g": ("Símbolo", "#23232b")}, 512, **aperta(2.905, (0.168, 0.194, 9.0), 0.028))
def faixa():
    o = volta(0.170, 0.196, 2.905, 0.056, 0.006, tomba=0.006, gordo=0.004)
    al = Alvo(o)
    p = placa(al, plano(0, 2.912), arredonda([(-0.074, 0.028), (0.074, 0.028), (0.074, -0.026), (-0.074, -0.026)], 0.010), 0.008, 0.007, 0.002, borda=0.0025, passo=0.010, alisa_=2)
    marca_ = lambda q, n, t: np.maximum(passo(0.0045, 0.0025, np.abs(np.hypot(q[:, 0], q[:, 2] - 2.912) - 0.014)), passo(0.0040, 0.0022, np.abs(q[:, 0] - 0.0) + 10 * (np.abs(q[:, 2] - 2.912) > 0.019)))  # noqa: E731
    out = [P(o, "a", trama="tela", dobra=0.4, beira=[(0, 0.004, -0.2)], teto=1200), P(p[0], "m", "metal", trama="risco", estampa=marca_, zona2="g", teto=500), P(p[1], "m", "metal", plana=True, teto=300)]
    for s in (1, -1):
        for z in (1, -1):
            q, n = al.raio((s * 0.063, -1.5, 2.912 + z * 0.018), (0, 1, 0))
            out.append(P(esfera(q + n * 0.012, 0.0042, 8, 6), "m", "metal", plana=True, teto=50))
    c = np.array([0, 0.190, 2.900])
    out.append(_no(c, "a", 0.020))
    for s, comp in ((1, 0.30), (-1, 0.36)):
        out.append(corda_de_fita([c, c + [s * 0.030, 0.035, -0.02], c + [s * 0.060, 0.060, -comp * 0.5], c + [s * 0.055, 0.062, -comp]], (0, 1, 0.1), 0.040, f"ponta{s}", "a", juntas=5))
    return out


@peca("chapeu-pirata", {"a": ("Feltro", "#1d1b22"), "b": ("Galão", OURO), "w": ("Caveira", BRANCO_), "p": ("Pluma", "#a3202c")}, 1024, **touca(2.875))
def pirata():
    o = copa(0.192, 0.216, 0.175, 2.868, e=0.75)
    p, a = contorno(0.193, 0.217, 2.870, seg=96)
    # três abas viradas para cima
    alto = 0.150 * np.clip(np.abs(np.cos(1.5 * a)), 0.0, 1) ** 0.6
    ponta = 1 - np.clip(np.abs(np.cos(1.5 * a)), 0, 1)
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    linhas = [p + fora * ((0.055 + 0.120 * ponta**2) * math.sin(t * math.pi * 0.55) + 0.020)[:, None] + np.c_[0 * a, 0 * a, alto * t**1.5 + 0.004 - 0.020 * ponta * t] for t in np.linspace(0, 1, 9)]
    linhas = [p] + linhas
    b = virada(aneis(linhas))
    espessa(b, 0.010, 0)
    divide(b, 1)
    al = Alvo(b)
    out = [P(o, "a", "pano", dobra=0.5, teto=1200), P(b, "a", "pano", dobra=0.4, beira=[(0.0, 0.014, 0, 1)], zona2="b", teto=4200)]
    f = placa(al, plano(0, 2.950), arredonda([(-0.062, 0.056), (0.062, 0.056), (0.062, -0.056), (-0.062, -0.056)], 0.02), 0.004, 0.003, passo=0.011, alisa_=2)
    out.append(P(f[0], "a", "pano", dobra=0, estampa=lambda q, n, t: _caveira(q[:, 0], q[:, 2] - 2.952), zona2="w", quina=False, teto=260, nitidez=1.6))
    t = np.linspace(0, 1, 24)
    c = np.c_[0.165 + 0.10 * t, -0.060 + 0.28 * t, 2.965 + 0.20 * np.sin(t * 2.2) - 0.06 * t**2]
    lado = np.tile([-1, -0.5, 0.5, 1], 24)
    out.append(pelagem(np.repeat(c, 4, 0), np.c_[np.full(96, 0.6), lado * 0.2, np.full(96, 0.7)], np.c_[np.full(96, 0.35) + lado * 0.35, np.full(96, 0.9), lado * 0.35 + 0.1], 0.085, 0.020, 1, "p", "cabeca", "head", cai=0.4, solta=0.3))
    return out


def _caveira(x, z, k=0.052):
    """Crânio de frente com dois ossos cruzados atrás. 1 onde é osso."""
    x, z = x / k, z / k
    ax = np.abs(x)
    cr = 1 - np.hypot(ax / 0.60, (z - 0.30) / 0.56)
    mand = np.minimum(0.34 - ax, np.minimum(z + 0.52, 0.05 - z))
    cabeca = np.maximum(cr * 0.56, mand)
    olho = 0.175 - np.hypot(ax - 0.25, (z - 0.24) * 0.92)
    nariz = np.minimum(0.085 - ax - np.abs(z + 0.02) * 0.6, 0.10 - np.abs(z + 0.02))
    dentes = np.where((z < -0.22) & (z > -0.60), 0.024 - np.abs((ax + 0.085) % 0.17 - 0.085), -1)
    dentro = np.maximum(np.maximum(olho, nariz), dentes)
    f = np.minimum(cabeca, -dentro)
    ossos = -np.ones_like(x)
    for s in (1, -1):
        c, d = math.cos(0.52), math.sin(0.52) * s
        u, v = x * c + (z + 0.42) * d, -x * d + (z + 0.42) * c
        haste = np.minimum(0.095 - np.abs(v), 0.98 - np.abs(u))
        bola = 0.13 - np.hypot(np.abs(u) - 0.98, np.abs(v) - 0.09)
        ossos = np.maximum(ossos, np.maximum(haste, bola))
    ossos = np.where(cabeca > -0.09, -1, ossos)
    return passo(-0.02, 0.02, np.maximum(f, ossos))


# ---------------------------------------------------------------- esporte, passeio e festa
@peca("chapeu-capacete", {"a": ("Capacete", "#d23b2c"), "b": ("Faixas", BRANCO_), "v": ("Viseira", "#23304a"), "d": ("Forro", "#23232b")}, 768, **touca(2.62, (0.186, 0.210, 0.215), (0, -0.012, 2.80), fecha="tudo"))
def capacete():
    a = np.linspace(0, 2 * math.pi, 80, endpoint=False)
    perfil = [(2.56, 0.90, 0.86), (2.60, 1.00, 0.95), (2.68, 1.06, 1.00), (2.78, 1.08, 1.03), (2.88, 1.03, 1.01), (2.97, 0.88, 0.88), (3.04, 0.62, 0.64), (3.075, 0.30, 0.32), (3.084, 0.02, 0.02)]
    linhas = [np.c_[np.sin(a) * 0.204 * x, -0.010 - np.cos(a) * 0.238 * y, np.full(80, z)] for z, x, y in np.array([[np.interp(t, np.linspace(0, 1, 9), [p[k] for p in perfil]) for k in range(3)] for t in np.linspace(0, 1, 22)])]
    o = virada(aneis([suaviza(q, 1, True) for q in linhas], True), EIXO + [0, 0, 2.8])
    boca = lambda q: np.where(q[:, 1] < -0.02, 1 - (np.abs(q[:, 0]) / 0.172) ** 3 - (np.abs(q[:, 2] - 2.785) / 0.092) ** 3, -1.0)  # noqa: E731
    recorta(o, boca)
    divide(o, 1)
    faixa_ = lambda q, n, t: np.maximum(passo(0.030, 0.027, np.abs(q[:, 0])), passo(0.012, 0.009, np.abs(np.abs(q[:, 0]) - 0.050))) * (q[:, 2] > 2.80)  # noqa: E731
    out = [P(o, "a", "placa", estampa=faixa_, zona2="b", forro="d", beira=[(0, 0.010, -0.55)], teto=3600)]
    for q in beiras(o):
        if len(q) > 20 and q[:, 1].mean() < -0.05:
            out.append(P(tubo(np.r_[q, q[:1]], 0.0075, 8), "d", "couro", plana=True, teto=900))
    al = Alvo(o)
    # viseira erguida, translúcida
    u = np.linspace(-1.18, 1.18, 40)
    v = [np.c_[np.sin(u) * r * 0.232, -0.010 - np.cos(u) * r * 0.262, np.full(40, z)] for z, r in ((2.905, 1.0), (2.94, 1.02), (2.975, 1.0), (3.005, 0.955))]
    vis = folha_de(v)
    if (normais(vis)[:, 1]).mean() > 0:
        edita(vis, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    out.append(P(vis, "v", "vidro", tom=0.72 * np.ones(len(pontos(vis))), plana=True, teto=600))
    out += [P(tubo(v[k], 0.005, 6), "d", "placa", plana=True, teto=400) for k in (0, 3)]
    for s in (1, -1):
        q, n = al.perto((s * 0.3, -0.040, 2.91))
        out.append(P(torno([(0.026, 0), (0.028, 0.010), (0.016, 0.018)], 18, q, n), "b", "placa", plana=True, teto=200))
    return out


@peca("chapeu-astronauta", {"a": ("Capacete", BRANCO_), "b": ("Aro", "#8f98a8"), "v": ("Visor", "#ffd9a0"), "g": ("Luz", "#6fe0ff")}, 768, **touca(2.56, (0.196, 0.220, 0.225), (0, -0.012, 2.80), fecha="tudo"))
def astronauta():
    c, r = np.array([0, -0.020, 2.800]), np.array([0.262, 0.285, 0.275])
    o = esfera(c, r, 56, 36)
    recorta(o, lambda q: 2.560 - q[:, 2])
    corte_ = lambda q: np.where(q[:, 1] < -0.05, 1 - (np.abs(q[:, 0]) / 0.212) ** 2.6 - (np.abs(q[:, 2] - 2.805) / 0.168) ** 2.6, -1.0)  # noqa: E731
    v = copia(o)
    recorta(o, corte_)
    recorta(v, lambda q: -corte_(q) - 0.02)
    divide(o, 1)
    out = [P(o, "a", "placa", forro="b", costuras=[(linha_em_volta(o, lambda q: q[:, 1] - 0.060), 0.0022, -0.3, 0)], teto=3000)]
    out.append(P(divide(v, 1), "v", "vidro", tom=lambda co: 0.08 + 0.16 * passo(2.86, 3.00, co[:, 2]), plana=True, teto=1400))
    for q in beiras(o):
        if len(q) > 20:
            frente = q[:, 1].mean() < -0.10
            out.append(P(tubo(np.r_[q, q[:1]], 0.012 if frente else 0.020, 10), "b", "metal", plana=True, teto=1200))
    for s in (1, -1):
        out.append(P(torno([(0.050, 0), (0.054, 0.014), (0.044, 0.030), (0.020, 0.034)], 24, c + [s * 0.248, 0.020, 0.0], (s, 0, 0)), "b", "placa", plana=True, teto=400))
        out.append(P(torno([(0.024, 0.034), (0.026, 0.040), (0.018, 0.043)], 20, c + [s * 0.248, 0.020, 0.0], (s, 0, 0)), "g", "luz", plana=True, teto=200))
    out.append(P(tubo([c + [0.225, 0.080, 0.120], c + [0.250, 0.095, 0.26], c + [0.252, 0.096, 0.33]], [0.008, 0.006, 0.005], 8), "b", "metal", plana=True, teto=100))
    out.append(P(esfera(c + [0.252, 0.096, 0.335], 0.014, 10, 8), "g", "luz", plana=True, teto=110))
    return out


@peca("chapeu-boina", {"a": ("Boina", "#5a4a3c")}, 512, **touca(2.88, (0.172, 0.194, 0.15)))
def boina():
    tomba = lambda a, t: np.c_[0.030 * t * np.ones(len(a)), -0.012 * t * np.cos(a), -0.030 * t * np.sin(a)]  # noqa: E731
    a = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    perfil = [(0.182, 2.868), (0.196, 2.885), (0.236, 2.915), (0.250, 2.945), (0.235, 2.975), (0.180, 3.005), (0.100, 3.028), (0.03, 3.036), (0.004, 3.037)]
    pp = np.array(perfil)
    pp = np.stack([np.interp(np.linspace(0, 1, 22), np.linspace(0, 1, 9), pp[:, k]) for k in (0, 1)], 1)
    linhas = [np.c_[np.sin(a) * r, -0.012 - np.cos(a) * r * 1.10, np.full(64, z)] + tomba(a, (z - 2.868) / 0.17) for r, z in pp]
    o = divide(virada(aneis(linhas, True), EIXO + [0, 0, 2.92]), 1)
    co = pontos(o)
    move(o, co + normais(o) * (0.008 * ruido(co, 12, 2))[:, None] * passo(2.88, 2.92, co[:, 2])[:, None])
    return [P(o, "a", trama="tela", dobra=1.0, beira=[(0, 0.016, -0.15)], teto=2400), P(tubo([(0.030, -0.012, 3.030), (0.032, -0.008, 3.060)], 0.006, 6), "a", plana=True, teto=60)]


@peca("chapeu-pescador", {"a": ("Chapéu", "#6b7a4a"), "b": ("Pesponto", "#c9b070")}, 512, **touca(2.88, (0.176, 0.198, 0.165)))
def pescador():
    o = copa(0.188, 0.211, 0.158, 2.880, e=0.55)
    p, a = contorno(0.188, 0.211, 2.881, seg=72)
    b = aba(p, a, lambda a: 0.080, lambda a, t: 0.072 * t + 0 * a, 7, 0.008)
    aneis_ = [(0.010 + 0.011 * k, 0.0125 + 0.011 * k, -0.12) for k in range(5)]
    return [P(o, "a", trama="sarja", costuras=[(costura_de_gomos(0.188, 0.211, 0.158, 4, math.pi / 4, 2.88, 0.55), 0.0018, -0.3, 0)], dobra=0.6, teto=1500), P(b, "a", trama="sarja", dobra=0.2, beira=aneis_, teto=2000)]


@peca("chapeu-panama", {"a": ("Palha", "#eee2c4"), "b": ("Fita", "#23232b")}, 768, **touca(2.875, (0.180, 0.202, 0.18)))
def panama():
    belisco = lambda a, t: np.c_[-np.sin(a) * 0.050 * np.exp(-((a - 0.75) ** 2) / 0.10) * passo(0.35, 0.9, np.full(len(a), t)) - np.sin(a) * 0.050 * np.exp(-((a - 2 * math.pi + 0.75) ** 2) / 0.10) * passo(0.35, 0.9, np.full(len(a), t)), 0 * a, -0.045 * np.exp(-((np.sin(a) * math.cos(t * math.pi / 2) ** 0.45) / 0.28) ** 2) * float(passo(0.75, 1.0, t))]  # noqa: E731
    tranca = lambda q, no, t: (0.93 + 0.10 * np.sign(np.sin(q[:, 0] * 520) * np.sin(q[:, 2] * 520 + q[:, 1] * 260)))[:, None] * np.ones(3)  # noqa: E731
    o = copa(0.190, 0.214, 0.190, 2.872, e=0.45, n=20, forma=belisco)
    p, a = contorno(0.190, 0.214, 2.872, seg=80)
    b = aba(p, a, lambda a: 0.092, lambda a, t: 0.022 * np.cos(a) * t - 0.030 * np.sin(a) ** 2 * t**2 - 0.020 * (np.cos(a) < 0) * np.abs(np.cos(a)) * t**2, 7, 0.008)
    return [P(o, "a", "fibra", pinta=tranca, dobra=0.4, teto=2000), P(b, "a", "fibra", pinta=tranca, dobra=0, beira=[(0, 0.005, -0.2)], teto=2000), P(volta(0.190, 0.214, 2.905, 0.056, 0.006), "b", "fibra", dobra=0.2, teto=800)]


@peca("chapeu-testeira", {"a": ("Testeira", BRANCO_), "b": ("Listra", "#d23b2c")}, 384, **aperta(2.905, (0.168, 0.193, 9.0), 0.030))
def testeira():
    o = volta(0.170, 0.195, 2.905, 0.062, 0.008, tomba=0.006, gordo=0.009, n=7)
    risca = lambda q, n, t: passo(0.011, 0.009, np.abs(q[:, 2] - 2.905 + (q[:, 1] + 0.012) / 0.195 * 0.006))  # noqa: E731
    return [P(o, "a", trama="malha", dobra=0.2, estampa=risca, zona2="b", teto=1400)]


@peca("chapeu-laco", {"a": ("Laço", "#e0457b"), "b": ("Nó", "#e0457b")}, 512)
def laco_():
    out = [arquinho("a", 0.018, 0.006, 0.0, "fibra")]
    c = np.array([0.085, -0.060, 3.085])
    b = para((0.30, -0.75, 0.55))
    for s in (1, -1):
        linhas = []
        for t in np.linspace(0, 1, 12):
            w = 0.022 + 0.062 * math.sin(t * math.pi * 0.62)
            u = np.linspace(-1, 1, 11)
            linhas.append(np.c_[np.full(11, s * (0.012 + 0.135 * t)), u * w * (1 - 0.10 * np.cos(u * 6) * t), 0.042 * math.sin(t * math.pi) ** 0.8 * (1 - 0.5 * u**2) + 0.010 * np.cos(u * 7) * math.sin(t * math.pi)])
        for k in (1, -1):
            q = [x * [1, 1, k] for x in linhas]
            o = folha_de([x @ b.T + c for x in q])
            espessa(o, 0.006, 0)
            out.append(P(divide(o, 1), "a", "fibra", dobra=1.0, beira=[(0, 0.004, -0.2)], teto=700))
        cam = [c, c + b @ np.array([s * 0.030, -0.040, 0.012]), c + b @ np.array([s * 0.062, -0.110, 0.0]), c + b @ np.array([s * 0.070, -0.160, -0.020])]
        out.append(corda_de_fita(cam, b[:, 2], 0.040, f"ponta{s}", "a", classe="fibra", juntas=3))
    out.append(P(esfera(c, (0.026, 0.030, 0.024), 16, 12, b), "b", "fibra", plana=True, teto=240))
    return out


def flor(p, n, raio, zona, miolo, petalas=5, gira_=0.0, abre=0.35):
    b = para(n, (0, 1, 0))
    out = []
    for i in range(petalas):
        a = gira_ + 2 * math.pi * i / petalas
        d, l_ = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        linhas = []
        for t in np.linspace(0, 1, 6):
            w = raio * 0.52 * math.sin(math.pi * (0.10 + 0.80 * t)) ** 0.7
            u = np.linspace(-1, 1, 5)
            xy = d * raio * (0.12 + 0.88 * t) + l_ * (u * w)[:, None]
            linhas.append(np.c_[xy, raio * (abre * t**1.5 + 0.12 * u**2)] @ b.T + p)
        out.append(folha_de(linhas))
    o = junta(out)
    return [P(o, zona, "pano", plana=True, tom=lambda co: np.clip(0.70 + 0.42 * np.linalg.norm(co - p, axis=1) / raio, 0, 1.12), teto=9999), P(esfera(p + np.asarray(n) * raio * 0.10, raio * 0.24, 8, 6), miolo, "pano", plana=True, teto=60)]


@peca("chapeu-flores", {"a": ("Rosas", "#e0708f"), "b": ("Margaridas", "#f7f1e4"), "c": ("Violetas", "#9a7fe0"), "m": ("Miolo", "#f0b040"), "l": ("Folhas", "#5f9a4a")}, 128, **aperta(2.940, (0.170, 0.192, 9.0), 0.020))
def flores():
    r = np.random.default_rng(3)
    out = []
    q, a = contorno(0.182, 0.204, 2.945, seg=60)
    q[:, 2] += np.cos(a) * 0.010
    out.append(P(tubo(q, 0.007, 7, volta=True), "l", "couro", plana=True, teto=700))
    fs, ns = [], []
    for i in range(18):
        x = 2 * math.pi * i / 18
        w = np.array([math.sin(x), -math.cos(x), 0.35 + r.uniform(-0.2, 0.3)])
        w /= np.linalg.norm(w)
        p = np.array([math.sin(x) * 0.186, -0.012 - math.cos(x) * 0.208, 2.945 + math.cos(x) * 0.010 + r.uniform(-0.008, 0.010)]) + w * 0.010
        z = "abcab"[i % 5]
        out += flor(p, w, {"a": 0.040, "b": 0.034, "c": 0.028}[z] * r.uniform(0.9, 1.1), z, "m", {"a": 6, "b": 9, "c": 5}[z], r.uniform(0, 6), {"a": 0.55, "b": 0.12, "c": 0.35}[z])
        for _ in range(2):
            fs.append(p - w * 0.008)
            ns.append(w)
    fs, ns = np.array(fs), np.array(ns)
    rumo = np.c_[-ns[:, 1], ns[:, 0], r.uniform(-0.6, 0.9, len(ns))] * np.where(np.arange(len(ns)) % 2, 1, -1)[:, None]
    f = serie(fs, ns, rumo, 0.050, 0.022, "l", parte="cabeca", levanta=0.25, treme=0.2, pesos="head")
    return out + [f]


@peca("chapeu-antenas", {"a": ("Arco", "#23232b"), "g": ("Pontas", "#f0e050"), "m": ("Hastes", PRATA)}, 64)
def antenas():
    out = [arquinho("a", 0.020, 0.008, -0.010)]
    for s in (1, -1):
        c = curva([(s * 0.062, -0.012, 3.025), (s * 0.080, -0.022, 3.10), (s * 0.118, -0.050, 3.18), (s * 0.130, -0.080, 3.215)], 20)
        mola = c + np.c_[np.cos(np.arange(20) * 1.6), np.sin(np.arange(20) * 1.6), 0 * c[:, 0]] * 0.004
        out += [P(tubo(mola, 0.0045, 6), "m", "metal", plana=True, teto=220), P(esfera(c[-1], 0.026, 16, 12), "g", "luz", plana=True, teto=300)]
    return out


@peca("chapeu-amarrada", {"a": ("Bandana", "#d23b2c"), "b": ("Bolinhas", BRANCO_)}, 512, **aperta(2.915, (0.172, 0.194, 9.0), 0.045))
def amarrada():
    pois = lambda q, n, t: passo(0.0085, 0.0065, np.hypot((np.arctan2(q[:, 0], q[:, 1]) * 0.19 / 0.042 + 0.5 * (np.floor(q[:, 2] / 0.021) % 2)) % 1 - 0.5, (q[:, 2] / 0.021) % 1 / 2 - 0.25) * 0.042)  # noqa: E731
    o = volta(0.176, 0.199, 2.925, 0.085, 0.007, tomba=0.030, gordo=0.012, n=8)
    out = [P(o, "a", trama="tela", estampa=pois, zona2="b", dobra=1.0, teto=1700)]
    c = np.array([0.020, -0.224, 2.985])
    out.append(_no(c, "a", 0.026))
    for s in (1, -1):  # as duas pontas em orelha de coelho
        linhas = []
        for t in np.linspace(0, 1, 9):
            w = 0.012 + 0.026 * math.sin(math.pi * min(t * 1.1, 1)) ** 0.8
            u = np.linspace(-1, 1, 7)
            linhas.append(c + np.c_[s * (0.010 + 0.075 * t) + u * w * 0.35, -0.004 - 0.018 * (1 - u**2) + 0 * u, 0.012 + 0.090 * t**0.9 + u * w * 0.75 * -s])
        f = folha_de(linhas)
        espessa(f, 0.006, 0)
        out.append(P(divide(f, 1), "a", trama="tela", estampa=pois, zona2="b", dobra=0.5, teto=420))
    return out


@peca("chapeu-pirataria", {"a": ("Lenço", "#23366e"), "b": ("Bolinhas", BRANCO_)}, 768, **touca(2.875, (0.170, 0.192, 0.196)))
def pirataria():
    pois = lambda q, n, t: passo(0.0085, 0.0065, np.hypot((np.arctan2(q[:, 0], q[:, 1]) * 0.19 / 0.050 + 0.5 * (np.floor(q[:, 2] / 0.025) % 2)) % 1 - 0.5, (q[:, 2] / 0.025) % 1 / 2 - 0.25) * 0.050) * (q[:, 2] < 3.0)  # noqa: E731
    o = copa(0.180, 0.203, 0.200, 2.872, e=0.95, forma=lambda a, t: np.c_[0 * a, 0 * a, 0.018 * np.cos(a) * (1 - t)])
    out = [P(divide(o, 1), "a", trama="tela", estampa=pois, zona2="b", dobra=0.8, beira=[(0, 0.012, -0.15)], teto=2000), P(volta(0.181, 0.204, 2.880, 0.040, 0.007, tomba=0.018, gordo=0.005), "a", trama="tela", dobra=0.6, teto=900)]
    c = np.array([0.150, 0.130, 2.855])
    out.append(_no(c + [0.010, 0.014, 0], "a", 0.024))
    for k, comp in enumerate((0.20, 0.28)):
        out.append(corda_de_fita([c, c + [0.030, 0.030 + 0.02 * k, -0.03], c + [0.045 + 0.03 * k, 0.045, -comp * 0.6], c + [0.040 + 0.03 * k, 0.050, -comp]], (0.7, 0.7, 0), 0.050, f"ponta{k}", "a"))
    return out


@peca("chapeu-lenco", {"a": ("Lenço", "#c9583f"), "b": ("Flores", "#f7dc8a")}, 1024, **touca(2.62, (0.194, 0.221, 0.240), (0, -0.002, 2.80), fecha="tudo"))
def lenco():
    flor_ = lambda q, n, t: _estrelinhas(q, 60, 5, 0.016)  # noqa: E731
    out = []
    seg = 72
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    c, linhas = np.array([0, -0.005, 2.80]), []
    for t in np.linspace(0, 1, 20):
        y = math.cos(t * math.pi * 0.74)
        r = math.sqrt(max(1 - y * y, 0)) if t < 0.5 else 1.0
        linhas.append(np.c_[np.sin(a) * 0.206 * r, np.full(seg, c[1] + 0.236 * y), c[2] + np.cos(a) * np.where(np.cos(a) > 0, 0.254, 0.24) * r])
    o = virada(aneis(linhas), c)
    edita(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4))
    recorta(o, lambda q: 2.572 + 0.05 * passo(0.05, 0.2, q[:, 1]) - q[:, 2])
    recorta(o, lambda q: np.where(q[:, 1] < -0.02, 1 - (np.abs(q[:, 0]) / 0.158) ** 2.6 - (np.abs(q[:, 2] - 2.765) / 0.205) ** 2.6, -1.0))
    divide(o, 1)
    co = pontos(o)
    move(o, co + normais(o) * (0.006 * ruido(co, 11, 2))[:, None])
    out.append(P(o, "a", trama="tela", dobra=0.9, estampa=flor_, zona2="b", beira=[(0, 0.012, -0.12)], teto=3200))
    c = np.array([0, -0.170, 2.568])
    out.append(_no(c, "a", 0.022))
    for s in (1, -1):
        out.append(P(tubo(curva([c, c + [s * 0.055, 0.045, 0.004], c + [s * 0.120, 0.105, 0.030]], 12), [0.018] * 6 + [0.024] * 6, 8), "a", trama="tela", teto=260))
        out.append(corda_de_fita([c, c + [s * 0.020, -0.020, -0.03], c + [s * 0.045, -0.018, -0.10], c + [s * 0.050, 0.0, -0.16]], (0, -1, 0.1), 0.046, f"ponta{s}", "a", juntas=3))
    return out


@peca("chapeu-raposa", {"a": ("Pelagem", "#d9743a"), "b": ("Claro", "#f2e6d8"), "e": ("Pontas", "#3a2420"), "f": ("Forro", "#7a3a20"), "g": ("Olhos", "#23180f")}, 1024, **CAPUZ)
def raposa():
    out = capuz_vestido("a", "f", 0.030, trama="pelo", dobra=0.3, beira=[(0, 0.026, 0, 1)], zona2="b", bico=0.03, comp=-0.02)
    al = Alvo(out[0].obj)
    for s in (1, -1):
        out += orelha_de_bicho(s, "a", "b", 0.125, 3.030, 0.175, 0.125, 0.32, 0.0)
        q, n = al.perto((s * 0.082, -0.160, 3.060))
        # olhos fechados: dois arcos
        t = np.linspace(-1, 1, 12)
        arco = np.array([al.perto(q + [x * 0.032, -0.02, -0.014 * (1 - x * x)])[0] for x in t])
        out.append(P(tubo(arco + n * 0.004, 0.0045, 6), "g", plana=True, teto=120))
    q, n = al.raio((0, -0.150, 3.6), (0, 0, -1))
    f = esfera(q + [0, -0.050, -0.004], (0.056, 0.066, 0.034), 20, 14)
    out += [P(f, "b", trama="pelo", dobra=0.2, teto=420), P(esfera(q + [0, -0.114, 0.012], (0.017, 0.013, 0.012), 12, 10), "g", "placa", plana=True, teto=160)]
    return out


@peca("chapeu-farrapo", {"a": ("Capuz", "#5a5348"), "b": ("Cachecol", "#7a3a2a"), "f": ("Forro", "#2f2a26")}, 1024, **CAPUZ)
def farrapo():
    out = capuz_vestido("a", "f", 0.050, 0.06, 0.14, trama="tela", dobra=1.3, corte=lambda a: 1 - 0.16 * np.abs(np.sin(a * 4.5 + 0.6)) - 0.10 * np.abs(np.sin(a * 11)))
    t = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    for k in range(3):
        g = np.c_[np.sin(t) * (0.152 + 0.010 * k), -0.006 - np.cos(t) * (0.160 + 0.008 * k), 2.600 - 0.038 * k + 0.014 * np.sin(2 * t + k)]
        out.append(Peca(divide(tubo(g, 0.030 + 0.005 * np.sin(4 * t + k), 9, volta=True), 1), "b", "pano", "cabeca", "trico", 0.8, teto=1100, pesos=_meio_a_meio))
    c = np.array([0.110, -0.150, 2.545])
    out.append(corda_de_fita([c, c + [0.012, -0.030, -0.08], c + [0.020, -0.030, -0.22], c + [0.024, -0.010, -0.36]], (0, -1, 0), 0.085, "ponta", "b", pai="spine01", grossa=0.012, juntas=4, trama="trico"))
    return out


@peca("chapeu-felpudo", {"a": ("Casaco", "#3f5a7a"), "p": ("Pelo", "#e6dccb"), "f": ("Forro", "#23304a")}, 1024, **CAPUZ)
def felpudo():
    return capuz_vestido("a", "f", 0.048, 0.02, 0.03, trama="sarja", dobra=0.8, pelo="p")


@peca("chapeu-lua", {"m": ("Prata", PRATA), "g": ("Lua e pedras", "#b9d8ff")}, 256, **TIARA)
def lua():
    out = tiara_de(lambda u: 0.012 + 0.018 * (1 - abs(u)) ** 2, grossa=0.006)
    t = np.linspace(-1, 1, 30)
    c = np.array([0, -0.222, 3.010])
    arco = np.c_[np.sin(t * 2.2) * 0.056, 0 * t, 0.010 - np.cos(t * 2.2) * 0.056] + c
    out.append(P(tubo(arco, 0.014 * (1 - np.abs(t) ** 1.8) + 0.0015, 10), "g", "luz", plana=True, teto=600))
    out += _joia(c + [0, 0.004, 0.020], (0, -1, 0.1), 0.010)
    for s in (1, -1):
        for k, (x, z) in enumerate(((0.075, 2.985), (0.112, 2.975), (0.142, 2.955))):
            y = -0.012 - math.sqrt(max(1 - (x / 0.182) ** 2, 0)) * 0.202
            out += _joia((s * x, y, z), (s * x * 4, y * 3.4, 0.05), 0.008 - 0.001 * k)
    return out


@peca("chapeu-louros", {"a": ("Folhas", OURO), "b": ("Frutos", "#c9583f")}, 128, **aperta(2.940, (0.168, 0.190, 9.0), 0.026))
def louros():
    out = []
    for s in (1, -1):
        x = np.linspace(0.16, 2.75, 15)
        p = np.c_[s * np.sin(x) * 0.182, -0.012 - np.cos(x) * 0.205, 2.945 + 0.024 * np.cos(x)]
        w = np.c_[s * np.sin(x), -np.cos(x), 0 * x]
        d = np.c_[-s * np.cos(x), -np.sin(x), 0.25 + 0 * x]
        out.append(P(tubo(curva(p, 40), 0.0055, 6), "a", "metal", plana=True, teto=260))
        for k, z in ((1, 0.9), (-1, -0.5)):
            out.append(serie(p + w * 0.006, w, d + np.c_[0 * x, 0 * x, np.full(15, z)], 0.066, 0.026, "a", "metal", "cabeca", 0.22, "head", 3 + k, 0.10, {"curva_": 0.15, "cava": 0.2}, treme=0.08))
        out.append(P(junta([esfera(q + n * 0.014 + [0, 0, 0.004], 0.0075, 8, 6) for q, n in zip(p[::3], w[::3])]), "b", "placa", plana=True, teto=260))
    return out


def cristal(p, rumo, comp, raio, zona="g", lados_=6, ponta=0.35, classe="luz"):
    """Prisma de seis lados com ponta."""
    o = torno([(raio * 0.55, 0), (raio, comp * 0.18), (raio * 0.92, comp * (1 - ponta)), (0.0008, comp)], lados_, p, rumo)
    for f in o.data.polygons:
        f.use_smooth = False
    return P(o, zona, classe, plana=True, teto=9999, tom=lambda co: 0.62 + 0.50 * np.clip(((co - np.asarray(p)) @ (np.asarray(rumo, float) / np.linalg.norm(rumo))) / comp, 0, 1))


@peca("chapeu-gemas", {"m": ("Metal", PRATA), "g": ("Cristais", "#8a5af0")}, 256, **TIARA)
def gemas():
    out = tiara_de(lambda u: 0.014 + 0.010 * (1 - abs(u)), grossa=0.006)
    for x, comp in ((0, 0.120), (0.042, 0.088), (-0.042, 0.088), (0.082, 0.064), (-0.082, 0.064), (0.118, 0.044), (-0.118, 0.044)):
        y = -0.014 - math.sqrt(max(1 - (x / 0.180) ** 2, 0)) * 0.200
        out.append(cristal((x, y, 2.955 - 0.6 * abs(x) ** 1.3), (x * 1.6, -0.12, 1.0), comp, 0.012 - 0.03 * abs(x)))
    return out


__all__ = [n for n in dir() if not n.startswith("__")]

if __name__ == "__main__":
    import sys

    roda(sys.argv[1:])
