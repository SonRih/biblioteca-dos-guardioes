"""O que vai nas mãos (ADR-122): cada peça anda com um osso próprio, para poder apontar sem quebrar o punho.

Modela-se deitado no desenho: `z` sobe pelo polegar (a lâmina), `y` sai pelos nós dos dedos (o fio, o cano), e a origem é o
meio do punho fechado.
"""

from enfeites import *  # noqa: F403

LAMINA, MADEIRA = "#c9d2de", "#6b4426"
LADO = {}


def _mao(s):
    w, f2, f3, f4, f5 = J[f"wrist.{s}"], *(J[f"finger{i}-1.{s}"] for i in (2, 3, 4, 5))
    cima = f2 - f5
    cima /= np.linalg.norm(cima)
    frente = (f3 + f4) / 2 - w
    frente -= cima * (frente @ cima)
    frente /= np.linalg.norm(frente)
    palma = np.cross(frente, cima)
    dobra = J[f"finger3-3.{s}"] - J[f"finger3-1.{s}"]
    palma *= np.sign((dobra / np.linalg.norm(dobra) - (J[f"finger3-1.{s}"] - w) / np.linalg.norm(J[f"finger3-1.{s}"] - w)) @ palma)
    meio = (f3 + f4) / 2 - frente * 0.020 + palma * 0.044
    x = np.cross(frente, cima)
    return meio, np.stack([x, frente, cima], 1), palma


MAO = {s: _mao(s) for s in "RL"}


def na_mao(o, s="R"):
    c, b, _ = MAO[s]
    return move(o, pontos(o) @ b.T + c) if not isinstance(o, np.ndarray) else o @ b.T + c


def M(o, zona, classe="metal", s="R", mole=None, **k):
    """Uma peça na mão `s`. `mole`: pontos (no desenho) de uma corda, para o que pende e balança."""
    na_mao(o, s)
    if mole is not None:
        nome, pts, juntas = mole
        return Peca(o, zona, classe, "mao", grade=Corda(na_mao(np.asarray(pts, float), s), f"arma.{s}", nome, juntas), **({"plana": True} | k))
    return Peca(o, zona, classe, "mao", pesos=OSSO_DA_ARMA(s), **({"plana": True} | k))


class OSSO_DA_ARMA(str):
    """O osso da arma não é do corpo: nasce com a peça."""

    def __new__(cls, s):
        return str.__new__(cls, f"arma.{s}")


def arma(tipo, s="R", pontas=(), fio=None, boca=None, aperto=1.0, face=False, **mais):
    """A ficha da arma. `fio`: [(ao longo, para o lado)] das pontas da lâmina; `boca`: onde o tiro sai; `face`: escudo."""
    c, b, palma = MAO[s]
    app = lambda p: [round(float(x), 4) for x in (p[0], p[2], -p[1])]  # noqa: E731
    em = lambda z, y: app(c + b @ np.array([0, y, z], float))  # noqa: E731
    return {
        "armas": {f"arma.{s}": {"frente": app(-palma if face else b[:, 1]), "cima": app(b[:, 2]), "pontas": [app(c + b @ np.array(p, float)) for p in pontas]}},
        "ossoArma": {"n": f"arma.{s}", "p": f"wrist.{s}", "at": app(c)},
        "mao": {"tipo": tipo, "lado": s, "aperto": aperto} | ({"fio": [em(*q) for q in fio]} if fio else {}) | ({"boca": {"de": em(*boca), "ate": em(boca[0], boca[1] + 1)}} if boca else {}) | mais,
    }


# ---------------------------------------------------------------- partes que se repetem
def lamina_de(perfil, grossa=0.020, seg=None, fio_=0.0):
    """Lâmina facetada: `perfil` = [(z, meio, metade da largura na frente, atrás)], com a quina no meio."""
    linhas = []
    for z, y, a, b in perfil:
        g = grossa * min(1.0, (a + b) / 0.05 + 0.12)
        linhas.append(np.array([(0, y + a, z), (g * 0.42, y + a * 0.42, z), (g * 0.5, y, z), (g * 0.42, y - b * 0.42, z), (0, y - b, z), (-g * 0.42, y - b * 0.42, z), (-g * 0.5, y, z), (-g * 0.42, y + a * 0.42, z)]))
    o = aneis(linhas, True)
    para_fora(o)
    for f in o.data.polygons:
        f.use_smooth = False
    return o


def cabo(z0, z1, raio=0.021, zona="c", trama_="tiras", s="R", oval=1.25, classe="couro", n=14, voltas=0):
    t = np.linspace(z0, z1, n)
    r = raio * (1 + 0.05 * np.sin(np.linspace(0, math.pi, n)))
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    o = tubo(np.c_[0 * t, 0 * t, t], r, perfil=np.c_[np.cos(a), np.sin(a) * oval])
    return M(o, zona, classe, s, plana=False, trama=None, dobra=0, pinta=lambda q, no, tt: (0.98 + 0.16 * np.sign(np.sin(q @ MAO[s][1][:, 2] * 150 + np.arctan2((q - MAO[s][0]) @ MAO[s][1][:, 0], (q - MAO[s][0]) @ MAO[s][1][:, 1]))))[:, None] * np.ones(3), teto=420, nitidez=0.7, quina=False)


def vara(z0, z1, raio=0.018, zona="c", s="R", classe="couro", trama_="madeira", n=30, curva_=None, afina=1.0):
    t = np.linspace(z0, z1, n)
    k = (t - z0) / (z1 - z0)
    p = np.c_[0 * t, 0 * t, t] + (np.array([curva_(x) for x in k]) if curva_ else 0)
    return M(tubo(p, raio * (1 + (afina - 1) * k), 10), zona, classe, s, plana=False, trama=trama_, dobra=0, teto=700, nitidez=0.6, quina=False)


def anel_na_vara(z, raio=0.024, alto=0.020, zona="b", s="R", classe="metal"):
    return M(torno([(raio * 0.92, -alto / 2), (raio * 1.06, -alto * 0.3), (raio * 1.06, alto * 0.3), (raio * 0.92, alto / 2)], 16, (0, 0, z), None, True), zona, classe, s, teto=200)


def pomo(z, raio=0.032, zona="b", s="R", gema_=None):
    out = [M(torno([(0.004, -raio * 1.5), (raio * 0.8, -raio * 1.2), (raio, -raio * 0.5), (raio * 0.72, 0), (raio * 0.55, raio * 0.2)], 18, (0, 0, z)), zona, "metal", s, teto=300)]
    if gema_:
        out.append(M(esfera((0, 0, z - raio * 0.7), (raio * 1.08, raio * 0.55, raio * 0.55), 12, 8), gema_, "luz", s, teto=160))
    return out


def fio_reto(z0, z1, a, b=None):
    return [[round(z0, 3), round(a, 3)], [round(z1, 3), round(b if b is not None else a, 3)]]


# ---------------------------------------------------------------- lâminas
@peca("mao-espada", {"a": ("Lâmina", LAMINA), "b": ("Guarda", OURO), "c": ("Punho", COURO_), "g": ("Pedra", "#58c8ea")}, 256, **arma("lamina", pontas=[(0, 0, 1.36), (0, 0, -0.19)], fio=[[0.35, 0.03], [1.34, 0.0]]))
def espada():
    perfil = [(0.075, 0, 0.050, 0.050), (0.14, 0, 0.046, 0.046), (1.10, 0, 0.038, 0.038), (1.24, 0, 0.030, 0.030), (1.36, 0, 0.001, 0.001)]
    out = [M(lamina_de(perfil, 0.026), "a", teto=400)]
    out += [M(caixa((sx * 0.0125, 0, 0.55), (0.003, 0.016, 0.86), None, 0), "a", tom=lambda co: np.full(len(co), 0.55), teto=20) for sx in (1, -1)]
    g = curva([(0, -0.150, 0.092), (0, -0.090, 0.062), (0, 0, 0.056), (0, 0.090, 0.062), (0, 0.150, 0.092)], 24)
    out.append(M(tubo(g, 0.017 + 0.006 * np.abs(np.linspace(-1, 1, 24)) ** 3, 10), "b", teto=500))
    out.append(M(torno([(0.030, 0.030), (0.038, 0.050), (0.030, 0.076)], 16), "b", teto=200))
    for sx in (1, -1):
        out.append(M(torno([(0.017, 0), (0.013, 0.010), (0.004, 0.014)], 8, (sx * 0.024, 0, 0.058), (sx, 0, 0)), "g", "luz", teto=80))
    for s in (1, -1):
        out.append(M(esfera((0, s * 0.154, 0.096), 0.020, 10, 8), "b", teto=110))
    return out + [cabo(-0.125, 0.040)] + pomo(-0.125, 0.032, "b", "R", "g")


@peca("mao-montante", {"a": ("Lâmina", "#9aa6b8"), "b": ("Guarda", "#3a3f4a"), "c": ("Punho", COURO_), "g": ("Runas", "#ff7a3a")}, 256, **arma("pesada", pontas=[(0, 0, 1.92), (0, 0, -0.34)], fio=[[0.5, 0.07], [1.90, 0.02]]))
def montante():
    perfil = [(0.11, 0, 0.060, 0.060), (0.20, 0, 0.062, 0.062), (0.24, 0, 0.100, 0.100), (0.34, 0, 0.078, 0.078), (1.62, 0, 0.088, 0.088), (1.78, 0, 0.060, 0.060), (1.92, 0, 0.001, 0.001)]
    out = [M(lamina_de(perfil, 0.040), "a", teto=600)]
    for sx in (1, -1):
        for k, z in enumerate(np.linspace(0.46, 1.42, 7)):
            forma_ = [((0.0, 0.0), (0.0, 0.07)), ((0.0, 0.035), (0.022, 0.06)), ((0.0, 0.035), (-0.022 if k % 2 else 0.022, 0.010))]
            for (y0, a), (y1, b) in forma_:
                out.append(M(tubo([(sx * 0.0205, y0, z + a), (sx * 0.0205, y1, z + b)], 0.0045, 4), "g", "luz", teto=16))
    g = curva([(0, -0.215, 0.060), (0, -0.170, 0.110), (0, -0.060, 0.086), (0, 0.060, 0.086), (0, 0.170, 0.110), (0, 0.215, 0.060)], 30)
    out.append(M(tubo(g, 0.025, 8), "b", teto=600))
    out.append(M(caixa((0, 0, 0.092), (0.075, 0.110, 0.060), None, 0.012, 2), "b", teto=200))
    return out + [cabo(-0.270, 0.065, 0.024)] + pomo(-0.27, 0.042, "b")


@peca("mao-katana", {"a": ("Lâmina", LAMINA), "b": ("Guarda", "#3a3338"), "c": ("Cordão", "#23304a"), "d": ("Couro de raia", "#e9e2d2")}, 256, **arma("lamina", pontas=[(0, -0.10, 1.40), (0, 0, -0.22)], fio=[[0.35, 0.02], [1.38, -0.09]]))
def katana():
    t = np.linspace(0, 1, 16)
    curva_ = lambda k: -0.105 * k**1.7  # noqa: E731
    perfil = [(0.075 + 1.30 * k, curva_(k), 0.026 * (1 - 0.35 * k) * (1 if k < 0.95 else 0.55), 0.020 * (1 - 0.25 * k) * (1 if k < 0.95 else 0.9)) for k in t]
    perfil[-1] = (1.40, curva_(1.0) - 0.022, 0.001, 0.001)
    lam = lamina_de(perfil, 0.020)
    hamon = lambda co: np.where((co - na_mao(np.zeros((1, 3)))[0]) @ MAO["R"][1][:, 1] - np.interp((co - na_mao(np.zeros((1, 3)))[0]) @ MAO["R"][1][:, 2], [p[0] for p in perfil], [p[1] for p in perfil]) > 0.008, 1.20, 0.80)  # noqa: E731
    out = [M(lam, "a", teto=600, tom=hamon)]
    out.append(M(torno([(0.054, 0.052), (0.058, 0.058), (0.058, 0.066), (0.054, 0.072)], 24), "b", teto=300))
    out.append(M(torno([(0.024, 0.070), (0.026, 0.090), (0.020, 0.094)], 14), "b", teto=120))
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    out.append(M(tubo([(0, 0, -0.205), (0, 0, 0.052)], 0.0205, perfil=np.c_[np.cos(a) * 0.86, np.sin(a) * 1.22]), "d", "couro", teto=120))
    for k in range(9):  # o cordão cruzado, com os losangos à mostra
        z = -0.190 + k * 0.0275
        for s in (1, -1):
            u = np.linspace(-1.75, 1.75, 9)
            p = np.c_[np.sin(u) * 0.0195 * s * 1.0, np.cos(u) * 0.0265 * (1 if k % 2 else -1), z + u / 1.75 * 0.0135 * s]
            out.append(M(tubo(p, 0.0052, 5), "c", "pano", teto=70))
    out.append(M(torno([(0.021, -0.222), (0.027, -0.216), (0.027, -0.198), (0.022, -0.192)], 16), "b", teto=120))
    return out


@peca("mao-sabre", {"a": ("Lâmina", LAMINA), "b": ("Guarda", OURO), "c": ("Punho", "#23232b"), "p": ("Franja", "#a3202c")}, 256, **arma("lamina", pontas=[(0, -0.22, 1.26), (0, 0, -0.16)], fio=[[0.3, 0.02], [1.24, -0.2]]))
def sabre():
    t = np.linspace(0, 1, 16)
    perfil = [(0.07 + 1.16 * k, -0.225 * k**2.0, 0.034 * (1 - 0.45 * k) + 0.012 * math.sin(math.pi * min(k * 1.25, 1)), 0.026 * (1 - 0.35 * k)) for k in t]
    perfil[-1] = (1.265, -0.262, 0.001, 0.001)
    out = [M(lamina_de(perfil, 0.022), "a", teto=600)]
    arco = curva([(0, 0.030, 0.062), (0, 0.090, 0.052), (0, 0.105, -0.02), (0, 0.080, -0.10), (0, 0.010, -0.135)], 22)
    out += [M(fita(arco, np.c_[0 * arco[:, 0], np.ones(22), 0 * arco[:, 0]] * [1, 1, 1], 0.026, 0.007), "b", teto=260), M(tubo(curva([(0, 0.05, 0.062), (0, -0.03, 0.062), (0, -0.075, 0.086)], 12), 0.011, 8), "b", teto=200)]
    out.append(M(torno([(0.052, 0.050), (0.056, 0.057), (0.050, 0.064)], 20), "b", teto=200))
    c = [(0, 0.0, -0.150), (0, 0.030, -0.20), (0, 0.040, -0.28)]
    out += [M(tubo(curva(c, 10), 0.0055, 6), "p", "pano", mole=("borla", c, 3), teto=80), M(torno([(0.004, -0.275), (0.016, -0.285), (0.022, -0.36), (0.004, -0.362)], 10, (0, 0.040, 0)), "p", "pano", mole=("borla", c + [(0, 0.045, -0.37)], 3), teto=120)]
    return out + [cabo(-0.115, 0.048)] + pomo(-0.115, 0.026)


def _caco(p, rumo, comp, larg, zona="g", s="R", grossa=0.35):
    """Lasca de cristal: losango comprido e facetado."""
    d = np.asarray(rumo, float) / np.linalg.norm(rumo)
    b = para(d, (1, 0, 0))
    lin = [(0.0, 0.35), (0.22, 1.0), (0.62, 0.72), (1.0, 0.01)]
    a = np.linspace(0, 2 * math.pi, 6, endpoint=False)
    o = aneis([np.asarray(p, float) + d * comp * t + (np.cos(a)[:, None] * b[:, 1] + np.sin(a)[:, None] * b[:, 0] * grossa) * larg * k for t, k in lin], True)
    para_fora(o)
    for f in o.data.polygons:
        f.use_smooth = False
    return M(o, zona, "luz", s, teto=9999, tom=lambda co, r=np.random.default_rng(int(comp * 1e4)): 0.70 + 0.40 * np.clip((co - na_mao(np.asarray(p, float)[None], s)[0]) @ (MAO[s][1] @ d) / comp, 0, 1) + r.uniform(-0.06, 0.06, len(co)))


@peca("mao-cristal", {"g": ("Cristal", "#5fd4ff"), "b": ("Guarda", "#3a3f5a"), "c": ("Punho", "#23232b")}, 128, **arma("lamina", pontas=[(0, 0, 1.32), (0, 0, -0.17)], fio=[[0.3, 0.03], [1.30, 0.0]]))
def cristal_():
    out = [_caco((0, 0, 0.06), (0, 0.02, 1), 1.26, 0.075), _caco((0, 0.030, 0.08), (0, 0.30, 1), 0.42, 0.042), _caco((0, -0.030, 0.08), (0, -0.34, 1), 0.36, 0.040), _caco((0.012, 0.0, 0.10), (0.06, 0.10, 1), 0.60, 0.040), _caco((-0.012, 0.0, 0.10), (-0.06, -0.10, 1), 0.52, 0.036)]
    g = curva([(0, -0.130, 0.030), (0, -0.070, 0.066), (0, 0, 0.050), (0, 0.070, 0.066), (0, 0.130, 0.030)], 20)
    return out + [M(tubo(g, 0.018, 6), "b", teto=300), cabo(-0.120, 0.040)] + pomo(-0.12, 0.028, "b") + [_caco((0, 0, -0.150), (0, 0, -1), 0.075, 0.020)]


@peca("mao-adaga", {"a": ("Lâmina", LAMINA), "b": ("Guarda", OURO), "c": ("Punho", "#5a1f2a"), "g": ("Pedra", "#c8394a")}, 128, **arma("lamina", pontas=[(0, 0, 0.62), (0, 0, -0.17)], fio=[[0.15, 0.02], [0.60, 0.0]]))
def adaga():
    perfil = [(0.055, 0, 0.040, 0.040), (0.11, 0, 0.030, 0.030), (0.24, 0, 0.042, 0.042), (0.46, 0, 0.028, 0.028), (0.62, 0, 0.001, 0.001)]
    g = curva([(0, -0.105, 0.020), (0, -0.060, 0.052), (0, 0, 0.046), (0, 0.060, 0.052), (0, 0.105, 0.020)], 20)
    return [M(lamina_de(perfil, 0.022), "a", teto=300), M(tubo(g, 0.013, 8), "b", teto=300), cabo(-0.110, 0.036, 0.019)] + pomo(-0.11, 0.026, "b", "R", "g")


# ---------------------------------------------------------------- pesadas e de haste
def folha_de_machado(larg=0.26, alto=0.40, sai=0.05, y0=0.022, zc=0.0, grossa=0.034, baixo=1.0):
    """O gume em meia-lua: do encaixe na haste ao fio."""
    linhas = []
    for t in np.linspace(0, 1, 9):
        h = np.interp(t, (0, 0.35, 1), (0.075, 0.085, alto * 0.5)) if t < 1 else alto * 0.5
        h = 0.060 + (alto * 0.5 - 0.060) * t**2.2
        u = np.linspace(-1, 1, 13)
        y = y0 + larg * t - (sai + 0.10 * alto) * np.abs(u) ** 2 * t**2 * 0.9
        g = grossa * 0.5 * (1 - t) ** 0.8 + 0.001
        cima = np.c_[np.full(13, g), y, zc + u * h * np.where(u < 0, baixo, 1.0)]
        linhas.append((cima, cima * [-1, 1, 1]))
    a, b = folha_de([p[0] for p in linhas]), folha_de([p[1] for p in linhas])
    o = junta([a, b])
    edita(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0025))
    return para_fora(o)


gume = lambda y1, z0=0.0: (lambda co, s="R": 0.78 + 0.42 * passo(y1 - 0.050, y1 - 0.030, (co - MAO[s][0]) @ MAO[s][1][:, 1]))  # noqa: E731


@peca("mao-machado", {"a": ("Lâmina", "#aab4c4"), "b": ("Metal", "#5a6070"), "c": ("Cabo", MADEIRA), "d": ("Couro", COURO_)}, 256, **arma("pesada", pontas=[(0, 0.28, 0.98), (0, 0, 1.02), (0, 0, -0.42)], fio=[[0.62, 0.27], [0.98, 0.27]]))
def machado():
    out = [vara(-0.40, 0.98, 0.021), cabo(-0.12, 0.10, 0.0245, "d")]
    out.append(M(folha_de_machado(0.260, 0.44, 0.05, 0.020, 0.80, 0.044, 1.12), "a", teto=700, tom=gume(0.265)))
    out.append(M(torno([(0.030, 0.72), (0.036, 0.74), (0.036, 0.86), (0.030, 0.88)], 16), "b", teto=200))
    out.append(M(torno([(0.026, 0), (0.018, 0.06), (0.001, 0.17)], 6, (0, -0.020, 0.80), (0, -1, 0.12)), "b", teto=80))
    out.append(M(torno([(0.022, 0.96), (0.026, 0.985), (0.001, 1.06)], 10), "b", teto=100))
    out += [anel_na_vara(z, 0.024, 0.022) for z in (0.58, 0.16, -0.18)] + [M(torno([(0.022, -0.40), (0.030, -0.42), (0.026, -0.46), (0.002, -0.47)], 14), "b", teto=160)]
    return out


@peca("mao-martelo", {"a": ("Cabeça", "#8f98a8"), "b": ("Ouro", OURO), "c": ("Cabo", MADEIRA), "d": ("Couro", COURO_), "g": ("Runas", "#58c8ea")}, 256, **arma("pesada", pontas=[(0, 0.24, 1.02), (0, -0.24, 1.02), (0, 0, -0.40)], fio=[[0.86, 0.22], [1.0, 0.22]]))
def martelo():
    out = [vara(-0.38, 0.98, 0.022), cabo(-0.13, 0.11, 0.0255, "d")]
    corpo_ = caixa((0, 0, 0.93), (0.150, 0.300, 0.165), None, 0.020, 2)
    out.append(M(corpo_, "a", plana=False, trama="risco", dobra=0.3, teto=500))
    for s in (1, -1):
        out.append(M(torno([(0.092, 0), (0.108, 0.012), (0.108, 0.050), (0.090, 0.064)], 8, (0, s * 0.145, 0.93), (0, s, 0)), "a", teto=120))
        out.append(M(torno([(0.104, 0), (0.112, 0.006), (0.112, 0.016), (0.104, 0.022)], 8, (0, s * 0.128, 0.93), (0, s, 0), True), "b", teto=120))
    for sx in (1, -1):
        z, x = 0.93, sx * 0.0765
        for a, b in (((-0.045, -0.040), (-0.045, 0.045)), ((-0.045, 0.045), (0.0, 0.0)), ((0.0, 0.0), (0.045, 0.045)), ((0.045, 0.045), (0.045, -0.040))):
            out.append(M(tubo([(x, a[0], z + a[1]), (x, b[0], z + b[1])], 0.0055, 5), "g", "luz", teto=24))
    out.append(M(torno([(0.030, 0.80), (0.040, 0.83), (0.034, 0.86)], 16), "b", teto=160))
    out.append(M(torno([(0.030, 1.01), (0.036, 1.03), (0.018, 1.07), (0.001, 1.09)], 12), "b", teto=140))
    return out + [anel_na_vara(z, 0.026, 0.022) for z in (0.60, 0.16, -0.19)] + pomo(-0.37, 0.034)


def _haste_longa(z0, z1, raio=0.019, metal="b"):
    return [vara(z0, z1, raio), cabo(-0.14, 0.14, raio * 1.18, "d")] + [anel_na_vara(z, raio * 1.25, 0.020, metal) for z in (-0.18, 0.18)] + [M(torno([(raio, z0 + 0.02), (raio * 1.3, z0), (raio * 0.9, z0 - 0.06), (0.001, z0 - 0.09)], 12), metal, teto=140)]


@peca("mao-lanca", {"a": ("Ponta", LAMINA), "b": ("Metal", OURO), "c": ("Haste", MADEIRA), "d": ("Couro", COURO_), "p": ("Fita", "#a3202c")}, 256, **arma("haste", pontas=[(0, 0, 1.62), (0, 0, -1.22)], fio=[[1.2, 0.04], [1.60, 0.0]]))
def lanca():
    perfil = [(1.16, 0, 0.022, 0.022), (1.22, 0, 0.060, 0.060), (1.32, 0, 0.066, 0.066), (1.50, 0, 0.034, 0.034), (1.62, 0, 0.001, 0.001)]
    out = _haste_longa(-1.13, 1.14) + [M(lamina_de(perfil, 0.030), "a", teto=300), M(torno([(0.021, 1.06), (0.030, 1.08), (0.026, 1.15), (0.016, 1.19)], 14), "b", teto=200)]
    for s in (1, -1):
        out.append(M(torno([(0.012, 0), (0.008, 0.05), (0.001, 0.10)], 6, (0, s * 0.020, 1.11), (0, s, 0.45)), "b", teto=60))
    for k, comp in enumerate((0.26, 0.34)):
        c = [(0.012, -0.020, 1.06), (0.018, -0.070 - 0.02 * k, 1.00), (0.018, -0.100 - 0.03 * k, 1.06 - comp)]
        out.append(M(fita(curva(c, 14), np.broadcast_to([1.0, 0, 0], (14, 3)), 0.036, 0.005), "p", "pano", mole=(f"fita{k}", c, 3), teto=160))
    return out


@peca("mao-foice", {"a": ("Lâmina", "#b9c2d0"), "b": ("Metal", "#3a3f4a"), "c": ("Cabo", "#3a2a24"), "d": ("Couro", COURO_)}, 256, **arma("haste", pontas=[(0, 0.80, 0.80), (0, 0, 1.22), (0, 0, -1.10)], fio=[[1.14, 0.2], [0.82, 0.78]]))
def foice():
    entorta = lambda k: (0, 0.040 * math.sin(k * math.pi * 1.5), 0)  # noqa: E731
    out = [vara(-1.05, 1.16, 0.021, curva_=entorta), cabo(-0.14, 0.14, 0.0245, "d")]
    t = np.linspace(0, 1, 22)
    c = np.c_[0 * t, 0.02 + 0.80 * np.sin(t * 1.45) / math.sin(1.45), 1.13 + 0.07 * np.sin(t * math.pi) - 0.34 * t**2.2]
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    n = np.c_[0 * t, -d[:, 2], d[:, 1]]
    w = 0.090 * (1 - t**2.2) + 0.002
    linhas = [np.array([p + q * a, p + q * a * 0.45 + [0.010, 0, 0], p - q * a * 0.55, p + q * a * 0.45 - [0.010, 0, 0]]) for p, q, a in zip(c, n, w)]
    o = aneis(linhas, True)
    para_fora(o)
    out.append(M(o, "a", teto=500, tom=lambda co: np.full(len(co), 1.0)))
    out += [M(torno([(0.028, 1.06), (0.036, 1.08), (0.036, 1.20), (0.026, 1.22)], 14), "b", teto=200), M(torno([(0.020, 0), (0.001, 0.16)], 6, (0, -0.02, 1.15), (0, -1, 0.25)), "b", teto=60)]
    out.append(M(tubo(curva([(0, 0.0, 0.42), (0, 0.075, 0.44), (0, 0.130, 0.47)], 10), 0.016, 8), "c", "couro", teto=100))
    return out + [anel_na_vara(z, 0.027, 0.022) for z in (0.60, 0.18, -0.18)] + [M(torno([(0.022, -1.03), (0.030, -1.06), (0.001, -1.16)], 10), "b", teto=100)]


@peca("mao-tridente", {"a": ("Pontas", "#9fd8c8"), "b": ("Metal", OURO), "c": ("Haste", "#2f5f6a"), "d": ("Couro", COURO_), "g": ("Pérola", "#dff6ff")}, 256, **arma("haste", pontas=[(0, 0, 1.52), (0, 0.17, 1.44), (0, -0.17, 1.44), (0, 0, -1.20)], fio=[[1.1, 0.16], [1.44, 0.16]]))
def tridente():
    out = _haste_longa(-1.11, 1.06)
    out.append(M(lamina_de([(1.06, 0, 0.018, 0.018), (1.34, 0, 0.016, 0.016), (1.38, 0, 0.038, 0.038), (1.52, 0, 0.001, 0.001)], 0.028), "a", teto=200))
    for s in (1, -1):
        c = curva([(0, 0, 1.06), (0, s * 0.090, 1.075), (0, s * 0.160, 1.14), (0, s * 0.165, 1.30)], 18)
        out.append(M(tubo(c, 0.0165, 8), "a", teto=260))
        out.append(M(lamina_de([(1.29, s * 0.165, 0.014, 0.014), (1.32, s * 0.165, 0.036, 0.036), (1.45, s * 0.165, 0.001, 0.001)], 0.024), "a", teto=120))
    return out + [M(torno([(0.024, 0.98), (0.036, 1.01), (0.030, 1.06)], 16), "b", teto=200), M(esfera((0, 0, 1.075), 0.030, 14, 10), "g", "luz", teto=260)]


@peca("mao-alabarda", {"a": ("Lâminas", "#aab4c4"), "b": ("Metal", OURO), "c": ("Haste", "#5a1f2a"), "d": ("Couro", COURO_)}, 256, **arma("haste", pontas=[(0, 0, 1.70), (0, 0.24, 1.2), (0, 0, -1.22)], fio=[[1.02, 0.23], [1.36, 0.23]]))
def alabarda():
    out = _haste_longa(-1.13, 1.30) + [M(folha_de_machado(0.215, 0.34, 0.045, 0.018, 1.18, 0.034), "a", teto=600, tom=gume(0.222))]
    out.append(M(lamina_de([(1.30, 0, 0.018, 0.018), (1.36, 0, 0.040, 0.040), (1.70, 0, 0.001, 0.001)], 0.028), "a", teto=200))
    t = np.linspace(0, 1, 10)
    c = np.c_[0 * t, -0.018 - 0.150 * t, 1.18 - 0.055 * t**2]
    out.append(M(tubo(c, 0.030 * (1 - t) + 0.001, 6), "a", teto=120))
    return out + [M(torno([(0.026, 1.08), (0.031, 1.10), (0.031, 1.26), (0.026, 1.28)], 14), "b", teto=200)] + [M(torno([(0.007, 0), (0.009, 0.004), (0.004, 0.009)], 8, (sx * 0.030, 0, z), (sx, 0, 0)), "b", teto=50) for sx in (1, -1) for z in (1.12, 1.24)]


@peca("mao-mangual", {"a": ("Bola", "#7a8294"), "b": ("Espinhos", "#c9d2de"), "c": ("Cabo", MADEIRA), "d": ("Couro", COURO_), "m": ("Corrente", "#5a6070")}, 256, **arma("pesada", pontas=[(0, 0, 0.62), (0, 0, -0.32)], fio=[[0.3, 0.0], [0.62, 0.0]]))
def mangual():
    out = [vara(-0.30, 0.56, 0.021), cabo(-0.12, 0.10, 0.0245, "d")] + [anel_na_vara(z, 0.026, 0.022, "m") for z in (0.50, 0.16, -0.18)]
    p0, comp = np.array([0, 0, 0.58]), 0.40
    pts = [p0, p0 + [0, 0.10, 0.02], p0 + [0, 0.22, -0.06], p0 + [0, 0.30, -0.20], p0 + [0, 0.33, -0.33]]
    c = curva(pts, 60)
    out.append(M(torno([(0.022, 0.55), (0.028, 0.57), (0.016, 0.60)], 14), "m", teto=140))
    out += [M(q.obj, "m", "metal", mole=("corrente", c, 5), teto=1500) for q in corrente(c, "m", 0.040, 0.0085, "mao", "wrist.R")]
    b = c[-1] + (c[-1] - c[-3]) / np.linalg.norm(c[-1] - c[-3]) * 0.090
    _ = comp
    out.append(M(esfera(b, 0.092, 20, 14), "a", "metal", mole=("corrente", c, 5), teto=520))
    r = (1 + 5**0.5) / 2
    dirs = np.array([(0, s1, s2 * r) for s1 in (1, -1) for s2 in (1, -1)] + [(s1, s2 * r, 0) for s1 in (1, -1) for s2 in (1, -1)] + [(s1 * r, 0, s2) for s1 in (1, -1) for s2 in (1, -1)])
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    out.append(M(junta([torno([(0.024, 0), (0.001, 0.070)], 6, b + d * 0.082, d) for d in dirs]), "b", "metal", mole=("corrente", c, 5), teto=600))
    return out


# ---------------------------------------------------------------- distância
@peca("mao-arco", {"a": ("Arco", MADEIRA), "b": ("Pontas", OURO), "d": ("Couro", COURO_), "g": ("Corda", "#e9e2d2")}, 256, **arma("arco", pontas=[(0, -0.10, 0.94), (0, -0.10, -0.94)]))
def arco():
    t = np.linspace(-1, 1, 60)
    k = np.abs(t)
    y = 0.02 - 0.30 * k**1.6 + 0.20 * np.maximum(k - 0.74, 0) / 0.26 * np.maximum(k - 0.74, 0) * 4.0
    c = np.c_[0 * t, y, t * 0.95]
    a = np.linspace(0, 2 * math.pi, 8, endpoint=False)
    out = [M(tubo(c, 0.025 * (1 - 0.55 * k**1.5), perfil=np.c_[np.cos(a) * 1.25, np.sin(a) * 0.70]), "a", "couro", plana=False, trama="madeira", dobra=0, teto=900, quina=False), cabo(-0.10, 0.10, 0.026, "d")]
    for s in (1, -1):
        p = c[-1] if s > 0 else c[0]
        out += [M(torno([(0.012, -0.05), (0.016, -0.02), (0.010, 0.02), (0.001, 0.05)], 10, p, (0, 0.5, s)), "b", teto=120)]
        out.append(M(torno([(0.027, -0.010), (0.031, 0), (0.027, 0.010)], 12, c[30 + s * 8], (0, -0.2 * s, 1), True), "b", teto=120))
    out.append(M(tubo([c[2], c[-3]], 0.0032, 5), "g", "pano", teto=20))
    return out


@peca("mao-besta", {"a": ("Coronha", MADEIRA), "b": ("Metal", "#8f98a8"), "g": ("Corda", "#e9e2d2"), "p": ("Virote", "#a3202c")}, 256, **arma("tiro", pontas=[(0, 0.75, 0.16), (0, -0.40, 0.05), (0, 0, -0.14)], boca=[0.135, 0.72]))
def besta():
    z = 0.115
    out = [cabo(-0.13, 0.05, 0.021, "a", classe="couro")]
    out.append(M(caixa((0, 0.12, z), (0.052, 1.02, 0.060), None, 0.010, 2), "a", "couro", plana=False, trama="madeira", dobra=0, teto=300, quina=False))
    out.append(M(caixa((0, -0.34, z - 0.035), (0.044, 0.150, 0.130), gira((1, 0, 0), -12), 0.012, 2), "a", "couro", teto=140))
    t = np.linspace(-1, 1, 30)
    arco_ = np.c_[t * 0.42, 0.60 - 0.16 * np.abs(t) ** 1.7, np.full(30, z + 0.012)]
    out.append(M(tubo(arco_, 0.022 * (1 - 0.5 * np.abs(t)), perfil=np.array([(-0.55, -1), (0.55, -1), (0.55, 1), (-0.55, 1)])), "b", teto=400))
    out += [M(tubo([arco_[0], (0, 0.16, z + 0.036), arco_[-1]], 0.0035, 5), "g", "pano", teto=40), M(tubo([(0, 0.16, z + 0.040), (0, 0.66, z + 0.040)], 0.0070, 6), "a", "couro", teto=40), M(torno([(0.014, 0), (0.001, 0.07)], 4, (0, 0.66, z + 0.040), (0, 1, 0)), "b", teto=20)]
    out += [M(caixa((sx * 0.012, 0.20, z + 0.046), (0.020, 0.070, 0.002), gira((0, 1, 0), sx * -35), 0), "p", "pano", teto=12) for sx in (1, -1)]
    out.append(M(tubo(curva([(0, 0.045, 0.080), (0, 0.075, 0.045), (0, 0.045, 0.012), (0, 0.010, 0.020)], 14), 0.0055, 6), "b", teto=120))
    out.append(M(tubo(curva([(-0.030, 0.63, z - 0.02), (-0.035, 0.74, z - 0.02), (0.035, 0.74, z - 0.02), (0.030, 0.63, z - 0.02)], 16), 0.008, 6), "b", teto=140))
    return out


@peca("mao-canhao", {"a": ("Casco", "#e9e6e0"), "b": ("Encaixes", "#3a3f4a"), "c": ("Faixa", "#2f7fd0"), "g": ("Energia", "#58e0ff")}, 256, cobre_mao="R", **arma("tiro", pontas=[(0, 0.42, 0)], boca=[0.0, 0.40], aperto=0.0, reto=True))
def canhao():
    """Engole a mão e o antebraço: aponta pelo rumo do braço."""
    w, cot = J["wrist.R"], J["lowerarm01.R"]
    c, b, _ = MAO["R"]
    d = (w - cot) / np.linalg.norm(w - cot)
    k = w - d * 0.235
    perfil = [(0.060, 0.0), (0.094, 0.020), (0.112, 0.090), (0.112, 0.245), (0.124, 0.265), (0.124, 0.360), (0.112, 0.385), (0.104, 0.520), (0.112, 0.545), (0.112, 0.600), (0.088, 0.620), (0.074, 0.600), (0.070, 0.500)]
    pe = OSSO_DA_ARMA("R")
    kk = dict(parte="mao", pesos=pe, plana=True)
    out = [Peca(torno(perfil, 28, k, d, True), "a", "placa", **(kk | {"plana": False}), dobra=0, trama=None, teto=1200, quina=False)]
    for h, r, z in ((0.255, 0.127, "c"), (0.372, 0.121, "b"), (0.532, 0.114, "b")):
        out.append(Peca(torno([(r - 0.006, -0.012), (r + 0.002, -0.006), (r + 0.002, 0.006), (r - 0.006, 0.012)], 28, k + d * h, d, True), z, "placa", **kk, teto=300))
    x, y = para(d)[:, 0], para(d)[:, 1]
    for i in range(6):
        a = i * math.pi / 3
        v = x * math.cos(a) + y * math.sin(a)
        out.append(Peca(caixa(k + d * 0.165 + v * 0.110, (0.026, 0.012, 0.115), np.stack([np.cross(v, d), v, d], 1), 0.004), "g" if i % 2 else "b", "luz" if i % 2 else "placa", **kk, teto=100))
        out.append(Peca(caixa(k + d * 0.455 + v * 0.105, (0.018, 0.014, 0.090), np.stack([np.cross(v, d), v, d], 1), 0.004), "b", "placa", **kk, teto=100))
    out.append(Peca(esfera(k + d * 0.545, 0.050, 16, 12), "g", "luz", **kk, teto=360))
    _ = (c, b)
    return out


# ---------------------------------------------------------------- magia
@peca("mao-cajado", {"a": ("Madeira", "#6b4a2e"), "b": ("Aros", OURO), "g": ("Cristal", "#5fd4ff"), "d": ("Couro", COURO_)}, 256, **arma("magia", pontas=[(0, 0, 1.36), (0, 0, -1.20)], boca=[1.18, 0.0], chao=True))
def cajado():
    out = [vara(-1.16, 1.00, 0.021, "a", curva_=lambda k: (0.006 * math.sin(k * 9), 0.010 * math.sin(k * 7 + 1), 0)), cabo(-0.14, 0.14, 0.0265, "d")]
    c = curva([(0, 0.0, 0.98), (0, -0.090, 1.06), (0, -0.120, 1.18), (0, -0.040, 1.32), (0, 0.090, 1.33), (0, 0.140, 1.22), (0, 0.095, 1.13)], 44)
    out.append(M(tubo(c, 0.024 * (1 - 0.65 * np.linspace(0, 1, 44))), "a", "couro", plana=False, trama="madeira", dobra=0, teto=700, quina=False))
    out.append(M(tubo(curva([(0, 0.0, 0.94), (0.0, 0.060, 1.00), (0, 0.075, 1.07)], 12), 0.014 * np.linspace(1, 0.3, 12)), "a", "couro", teto=140))
    out += [_caco((0, 0.005, 1.115), (0, 0, 1), 0.155, 0.046, grossa=0.9), _caco((0, 0.005, 1.130), (0, 0, -1), 0.060, 0.036, grossa=0.9)]
    return out + [anel_na_vara(z, 0.029, 0.026) for z in (0.93, 0.18, -0.18)] + [M(torno([(0.022, -1.12), (0.030, -1.15), (0.020, -1.20), (0.002, -1.21)], 12), "b", teto=120)]


@peca("mao-cetro", {"a": ("Haste", OURO), "g": ("Pedra", "#c8394a"), "d": ("Punho", "#4a1420")}, 128, **arma("magia", pontas=[(0, 0, 0.78), (0, 0, -0.30)], boca=[0.66, 0.0]))
def cetro():
    out = [M(torno([(0.014, -0.26), (0.018, -0.24), (0.016, 0.10), (0.022, 0.13), (0.015, 0.17), (0.013, 0.44), (0.024, 0.47), (0.018, 0.50), (0.030, 0.545)], 16), "a", teto=600), cabo(-0.12, 0.09, 0.0215, "d")]
    for i in range(6):
        a = i * math.pi / 3
        d = np.array([math.cos(a), math.sin(a), 0])
        c = curva([d * 0.020 + [0, 0, 0.53], d * 0.066 + [0, 0, 0.585], d * 0.070 + [0, 0, 0.655], d * 0.030 + [0, 0, 0.735], [0, 0, 0.755]], 16)
        out.append(M(tubo(c, 0.0065, 6), "a", teto=160))
    out += [M(esfera((0, 0, 0.640), (0.044, 0.044, 0.052), 8, 6), "g", "luz", teto=120), M(torno([(0.012, 0.745), (0.018, 0.760), (0.006, 0.785), (0.001, 0.810)], 10), "a", teto=120)]
    return out + pomo(-0.255, 0.026, "a", "R", "g")


@peca("mao-varinha", {"a": ("Madeira", "#4a2f20"), "b": ("Aro", OURO), "g": ("Ponta", "#ffe27a")}, 128, **arma("magia", pontas=[(0, 0, 0.62), (0, 0, -0.14)], boca=[0.62, 0.0]))
def varinha():
    t = np.linspace(0, 1, 40)
    p = np.c_[0.004 * np.sin(t * 9), 0.005 * np.sin(t * 7 + 1), -0.12 + 0.70 * t]
    r = 0.019 * (1 - 0.62 * t) * (1 + 0.10 * np.maximum(np.sin(t * 30), 0) * (t < 0.35))
    return [M(tubo(p, r, 10), "a", "couro", plana=False, trama="madeira", dobra=0, teto=600, quina=False), anel_na_vara(0.075, 0.022, 0.016), anel_na_vara(-0.105, 0.021, 0.014), M(esfera((0, 0, 0.590), 0.014, 12, 8), "g", "luz", teto=160)]


@peca("mao-leque", {"a": ("Tecido", "#a3202c"), "b": ("Varetas", "#2a1d16"), "g": ("Ouro", OURO)}, 512, **arma("leve", pontas=[(0, 0, 0.42)], fio=[[0.34, 0.2], [0.42, 0.0]]))
def leque():
    n = 23
    ang = np.linspace(-1.15, 1.15, n)
    r = lambda a, h: np.array([0.010 * (1 if int(round((a + 1.15) / 2.30 * (n - 1))) % 2 else -1), math.sin(a) * h, -0.045 + math.cos(a) * h])  # noqa: E731
    o = folha_de([np.array([r(a, h) for a in ang]) for h in (0.20, 0.30, 0.38, 0.47)])
    c = na_mao(np.array([[0, 0, -0.045]]))[0]
    b = MAO["R"][1]
    des = lambda q, no, t: np.maximum(passo(0.012, 0.009, np.abs(np.linalg.norm(q - c, axis=1) - 0.445)), passo(0.072, 0.068, np.linalg.norm((q - c) @ b[:, 1:] - [0.10, 0.30], axis=1)))  # noqa: E731
    out = [M(o, "a", "pano", plana=False, trama="tela", dobra=0, estampa=des, zona2="g", teto=400, quina=False, forro="a")]
    for a in ang[::2]:
        out.append(M(caixa((0, math.sin(a) * 0.105, -0.045 + math.cos(a) * 0.105), (0.006, 0.012, 0.230), gira((1, 0, 0), -math.degrees(a)), 0.002, 1), "b", "couro", teto=60))
    return out + [M(torno([(0.012, -0.010), (0.013, 0), (0.012, 0.010)], 12, (0, 0, -0.045), (1, 0, 0)), "g", teto=80)]


# ---------------------------------------------------------------- objetos na mão direita
@peca("mao-guitarra", {"a": ("Corpo", "#c8322c"), "b": ("Escudo", BRANCO_), "c": ("Braço", "#5a3a22"), "m": ("Metal", PRATA), "k": ("Captadores", "#23232b")}, 256, **arma("objeto", pontas=[(0, 0.1, -1.02), (0, -0.2, -0.9), (0, 0, 0.40)], jeito="tocar"))
def guitarra():
    cont = liso_c([(0.0, -0.52), (0.125, -0.47), (0.185, -0.55), (0.165, -0.70), (0.200, -0.86), (0.120, -1.00), (-0.040, -1.015), (-0.175, -0.93), (-0.205, -0.79), (-0.150, -0.66), (-0.180, -0.50), (-0.130, -0.43), (-0.060, -0.52)])
    tampo = lambda x, c, k=1.0: [np.array([(x, a * k, z * k - 0.76 * (1 - k)) for a, z in c])]  # noqa: E731
    corpo_ = aneis([*tampo(-0.034, cont, 0.94), *tampo(-0.030, cont, 0.99), *tampo(-0.020, cont), *tampo(0.020, cont), *tampo(0.030, cont, 0.99), *tampo(0.034, cont, 0.94)], True)
    edita(corpo_, lambda bm: bmesh.ops.holes_fill(bm, edges=bm.edges))
    out = [M(para_fora(corpo_), "a", "placa", teto=900)]
    esc = liso_c([(0.030, -0.55), (0.110, -0.56), (0.120, -0.70), (0.130, -0.86), (0.060, -0.90), (0.020, -0.78), (-0.050, -0.66), (-0.040, -0.55)])
    out.append(M(para_fora(aneis([*tampo(0.034, esc), *tampo(0.040, esc), *tampo(0.0405, esc, 0.98)], True)), "b", "placa", teto=300))
    out += [M(caixa((0.030, 0, -0.18), (0.034, 0.056, 0.80), None, 0.010, 2), "c", "couro", plana=False, trama="madeira", dobra=0, teto=300, quina=False), M(caixa((0.030, 0.012, 0.285), (0.028, 0.095, 0.170), gira((1, 0, 0), 6), 0.010, 2), "a", "placa", teto=160)]
    out.append(M(junta([caixa((0.0485, 0, z), (0.003, 0.054, 0.004), None, 0) for z in 0.20 - 0.72 * (1 - 2 ** (-np.arange(1, 16) / 9))]), "m", teto=200))
    out += [M(caixa((0.042, 0, z), (0.016, 0.084, 0.034), None, 0.004), "k", "placa", teto=80) for z in (-0.62, -0.75)] + [M(caixa((0.042, 0, -0.86), (0.020, 0.090, 0.036), None, 0.003), "m", teto=80)]
    out.append(M(junta([tubo([(0.054, y, -0.86), (0.050, y * 0.72, 0.21)], 0.0014, 4) for y in np.linspace(-0.026, 0.026, 6)]), "m", teto=100))
    out.append(M(junta([torno([(0.008, 0), (0.010, 0.018), (0.003, 0.022)], 8, (0.030, (0.060 if k % 2 else -0.040), 0.235 + 0.035 * (k // 2)), (0, 1 if k % 2 else -1, 0)) for k in range(6)]), "m", teto=200))
    out.append(M(junta([torno([(0.014, 0), (0.013, 0.012), (0.004, 0.014)], 12, (0.036, 0.110 + 0.02 * k, -0.80 - 0.06 * k), (1, 0, 0)) for k in range(2)]), "k", "placa", teto=120))
    return out


@peca("mao-microfone", {"a": ("Cabo", "#23232b"), "b": ("Globo", PRATA), "c": ("Anel", OURO)}, 64, **arma("objeto", pontas=[(0, 0, 0.26), (0, 0, -0.18)], jeito="falar"))
def microfone():
    return [M(torno([(0.012, -0.17), (0.017, -0.16), (0.020, 0.02), (0.028, 0.13), (0.030, 0.145)], 18), "a", "placa", teto=300), M(torno([(0.030, 0.140), (0.040, 0.148), (0.040, 0.166), (0.034, 0.172)], 20), "c", teto=200), M(esfera((0, 0, 0.215), (0.050, 0.050, 0.056), 18, 14), "b", plana=False, trama="cota", dobra=0, teto=400, quina=False)]


@peca("mao-lanterna", {"a": ("Ferro", "#3a3338"), "g": ("Luz", "#ffc45a"), "v": ("Vidro", "#ffe2a8")}, 64, **arma("objeto", pontas=[(0, 0, -0.42)], jeito="lampiao"))
def lanterna():
    k = [(0, 0, -0.020), (0, 0, -0.10), (0, 0, -0.40)]
    m = lambda o, z, c, **q: M(o, z, c, mole=("lanterna", k, 2), **q)  # noqa: E731
    t = np.linspace(-1, 1, 24)
    out = [M(tubo([(0, -0.055, 0), (0, 0.055, 0)], 0.010, 8), "a", teto=60), m(tubo(np.c_[0 * t, np.sin(t * 1.5) * 0.070, -0.105 + np.cos(t * 1.5) * 0.105], 0.0055, 6), "a", "metal", teto=200)]
    out += [m(torno([(0.010, -0.080), (0.022, -0.095), (0.062, -0.135), (0.072, -0.150), (0.062, -0.158)], 6), "a", "metal", teto=80), m(torno([(0.062, -0.345), (0.074, -0.352), (0.074, -0.378), (0.050, -0.392)], 6), "a", "metal", teto=80)]
    a = np.arange(6) * math.pi / 3
    out.append(m(junta([tubo([(math.sin(x) * 0.062, -math.cos(x) * 0.062, -0.150), (math.sin(x) * 0.062, -math.cos(x) * 0.062, -0.350)], 0.0055, 5) for x in a]), "a", "metal", teto=200))
    out.append(m(torno([(0.055, -0.155), (0.055, -0.348)], 6, abre=True), "v", "vidro", teto=60, tom=lambda co: np.full(len(co), 0.22)))
    return out + [m(torno([(0.020, -0.345), (0.022, -0.29), (0.018, -0.27)], 10), "v", "osso", teto=80), m(torno([(0.004, -0.272), (0.020, -0.245), (0.014, -0.215), (0.001, -0.175)], 10), "g", "luz", teto=120)]


# ---------------------------------------------------------------- na outra mão
L = lambda o, z, c="metal", **k: M(o, z, c, "L", **k)  # noqa: E731


def _escudo(cont, zona="a", bojo=0.060, passo_=0.030, x=0.055, borda_="b", estampa=None, zona2=None, trama_="risco", classe="placa", esp=0.022):
    """Placa abaulada virada para fora (−x no desenho da mão esquerda), presa ao punho."""
    c, b, palma = MAO["L"]
    fora = -palma
    base = c + fora * x
    up, lado = b[:, 2], np.cross(b[:, 2], fora)
    al = Alvo(caixa(base, (3, 3, 0.002), np.stack([lado, up, fora], 1), 0))
    cast = lambda u, v: (base + lado * u + up * v + fora * 0.8, -fora)  # noqa: E731
    p = placa(al, cast, cont, 0.012, esp, bojo, None, 0.011, passo_, alisa_=0)
    pe = OSSO_DA_ARMA("L")
    out = [Peca(p[0], zona, classe, "mao", trama_, 0.2, pesos=pe, estampa=estampa, zona2=zona2, forro="c", teto=1500), Peca(p[1], borda_, "metal", "mao", plana=True, pesos=pe, teto=900)]
    out.append(Peca(tubo([c - up * 0.10, c + up * 0.10], 0.018, 8), "c", "couro", "mao", plana=True, pesos=pe, teto=100))
    for s in (1, -1):
        out.append(Peca(tubo(curva([c + up * s * 0.10, c + up * s * 0.115 + fora * 0.03, c + up * s * 0.115 + fora * x], 8), 0.014, 6), "c", "couro", "mao", plana=True, pesos=pe, teto=90))
    return out, base, up, lado, fora, Alvo(p[0]), cast, pe


@peca("mao-escudo", {"a": ("Campo", "#2f5fd0"), "b": ("Metal", PRATA), "e": ("Emblema", OURO), "c": ("Avesso", COURO_)}, 768, **arma("escudo", "L", pontas=[(0, 0, 0.42), (0, 0, -0.60)], face=True))
def escudo():
    cont = [(-0.30, 0.36), (-0.15, 0.385), (0, 0.42), (0.15, 0.385), (0.30, 0.36), (0.315, 0.10), (0.270, -0.16), (0.160, -0.40), (0, -0.56), (-0.160, -0.40), (-0.270, -0.16), (-0.315, 0.10)]
    c, b, palma = MAO["L"]
    lado = np.cross(b[:, 2], -palma)
    em = lambda q: np.stack([(q - c) @ lado, (q - c) @ b[:, 2]], 1)  # noqa: E731

    def des(q, no, t):
        x, z = em(q).T
        cruz = np.maximum(0.036 - np.abs(x), 0.036 - np.abs(z - 0.08))
        beira_ = np.abs(np.abs(x) - 0.262 + 0.10 * np.clip(-z - 0.05, 0, 1) ** 1.3 * 4) - 0.012
        est = 0.085 - np.hypot(x, z - 0.08)
        return np.maximum.reduce([passo(-0.004, 0.004, cruz) * (est < -0.012), passo(-0.004, 0.004, est), passo(0.004, -0.004, beira_) * (z < 0.30)])

    out, *_r = _escudo(cont, estampa=des, zona2="e")
    base, up, l_, fora, al, cast, pe = _r
    q, n = al.raio(*cast(0, 0.08))
    out += [Peca(torno([(0.055, 0), (0.058, 0.010), (0.040, 0.030), (0.001, 0.040)], 24, q, n), "b", "metal", "mao", plana=True, pesos=pe, teto=400)]
    for u, v in ((-0.25, 0.31), (0.25, 0.31), (0, -0.48), (-0.27, -0.02), (0.27, -0.02)):
        q, n = al.raio(*cast(u, v))
        out.append(Peca(torno([(0.014, 0), (0.012, 0.008), (0.001, 0.012)], 10, q, n), "b", "metal", "mao", plana=True, pesos=pe, teto=70))
    return out


@peca("mao-broquel", {"a": ("Madeira", "#7a4a26"), "b": ("Ferro", "#8f98a8"), "c": ("Avesso", COURO_), "e": ("Pintura", "#a3202c")}, 768, **arma("escudo", "L", pontas=[(0, 0, 0.34), (0, 0, -0.34)], face=True))
def broquel():
    r = 0.33
    c, b, palma = MAO["L"]
    lado = np.cross(b[:, 2], -palma)

    def des(q, no, t):
        x, z = (q - c) @ lado, (q - c) @ b[:, 2]
        a = np.arctan2(z, x)
        return passo(-0.05, 0.05, np.sin(a * 2 + 2.2 * np.hypot(x, z) / r)) * (np.hypot(x, z) > 0.10)

    tabuas = lambda q, no, t: (0.92 + 0.14 * ruido(np.c_[(q - c) @ lado * 9, (q - c) @ b[:, 2] * 1.2, 0 * q[:, 0]], 3.0, 3) - 0.38 * passo(0.0035, 0.0012, np.abs(((q - c) @ lado + 0.5) % 0.092 - 0.046)))[:, None] * np.ones(3)  # noqa: E731
    out, base, up, l_, fora, al, cast, pe = _escudo([(r * math.cos(x), r * math.sin(x)) for x in np.linspace(0, 2 * math.pi, 40, endpoint=False)], estampa=des, zona2="e", trama_=None, classe="couro", bojo=0.045)
    out[0].pinta = tabuas
    q, n = al.raio(*cast(0, 0))
    out.append(Peca(torno([(0.100, -0.006), (0.104, 0.006), (0.082, 0.016), (0.074, 0.050), (0.040, 0.078), (0.001, 0.086)], 28, q, n), "b", "metal", "mao", plana=True, pesos=pe, teto=600))
    for i in range(12):
        x = i * math.pi / 6
        q, n = al.raio(*cast(r * 0.90 * math.cos(x), r * 0.90 * math.sin(x)))
        out.append(Peca(torno([(0.013, 0), (0.011, 0.008), (0.001, 0.012)], 8, q, n), "b", "metal", "mao", plana=True, pesos=pe, teto=50))
    return out


@peca("mao-controle", {"a": ("Casco", "#2b2e3a"), "b": ("Botões", "#e9e6df"), "g": ("Luzes", "#f0a63a")}, 64, **arma("objeto", "L", pontas=[], aperto=0.55, jeito="telefone"))
def controle():
    """Controle próprio, segurado por uma das alças."""
    out, y0 = [], 0.115
    c = lambda x, y, z: (x, y0 + y, z)  # noqa: E731
    corpo_ = esfera(c(0, 0.0, 0), (0.030, 0.070, 0.120), 24, 16)
    out.append(L(corpo_, "a", "placa", teto=500))
    for s in (1, -1):
        out.append(L(tubo(curva([c(0, -0.010, s * 0.085), c(0.004, -0.050, s * 0.125), c(0.004, -0.120, s * 0.138)], 14), np.linspace(0.040, 0.026, 14), 12), "a", "placa", teto=400))
        out += [L(torno([(0.024, 0), (0.022, 0.014), (0.012, 0.016)], 16, c(-0.026, -0.012, s * 0.045), (-1, 0, 0)), "b", "placa", teto=160), L(torno([(0.0135, 0.012), (0.018, 0.022), (0.014, 0.026)], 14, c(-0.026, -0.012, s * 0.045), (-1, 0, 0)), "a", "placa", teto=140)]
    out.append(L(junta([caixa(c(-0.030, 0.026, 0.080), (0.010, w, h), None, 0.001, 1) for w, h in ((0.012, 0.040), (0.040, 0.012))]), "b", "placa", teto=80))
    out.append(L(junta([esfera(c(-0.030, 0.026 + dy, -0.080 + dz), (0.006, 0.0085, 0.0085), 10, 8) for dy, dz in ((0.016, 0), (-0.016, 0), (0, 0.016), (0, -0.016))]), "g", "luz", teto=300))
    return out + [L(caixa(c(-0.028, 0.042, 0), (0.006, 0.010, 0.040), None, 0.002), "g", "luz", teto=60)]


@peca("mao-portatil", {"a": ("Casco", "#1fa39a"), "b": ("Botões", "#e9e6df"), "g": ("Tela", "#a8e06a"), "k": ("Moldura", "#23232b")}, 64, **arma("objeto", "L", aperto=0.55, jeito="telefone"))
def portatil():
    y0 = 0.125
    out = [L(caixa((0, y0, 0), (0.036, 0.185, 0.330), None, 0.014, 3), "a", "placa", teto=300), L(caixa((-0.0175, y0, 0), (0.004, 0.140, 0.190), None, 0.004, 2), "k", "placa", teto=120), L(caixa((-0.0195, y0, 0), (0.003, 0.118, 0.166), None, 0.002, 1), "g", "luz", teto=60)]
    # na tela, uma torre no alto do campo e o sol
    blocos = [(k, 4) for k in range(-6, 7)] + [(k, 3) for k in range(1, 6)] + [(k, j) for k in (2, 3, 4) for j in (2, 1, 0)] + [(2, -1), (4, -1), (-4, -2), (-3, -2), (-4, -3), (-3, -3)]
    out.append(L(junta([caixa((-0.0205, y0 + 0.0118 * j, 0.0118 * k), (0.002, 0.0112, 0.0112), None, 0) for k, j in blocos]), "k", "placa", teto=700))
    out.append(L(junta([caixa((-0.019, y0 - 0.010, 0.130), (0.010, w, h), None, 0.001, 1) for w, h in ((0.012, 0.040), (0.040, 0.012))]), "b", "placa", teto=80))
    return out + [L(junta([esfera((-0.019, y0 + 0.012 * k, -0.130 + 0.016 * k), (0.007, 0.0115, 0.0115), 10, 8) for k in (1, -1)]), "b", "placa", teto=200)]


@peca("mao-orbe", {"g": ("Orbe", "#8a5af0"), "b": ("Aros", OURO), "v": ("Vidro", "#c9b4ff")}, 64, **arma("magia", "L", boca=[0, 0.2], aperto=0.12))
def orbe():
    c, b, palma = MAO["L"]
    o = c + palma * 0.150
    pe = OSSO_DA_ARMA("L")
    k = dict(parte="mao", plana=True, pesos=pe)
    out = [Peca(esfera(o, 0.062, 20, 14), "g", "luz", **k, teto=560), Peca(esfera(o, 0.094, 24, 16), "v", "vidro", **k, teto=760, tom=lambda co: np.full(len(co), 0.16))]
    for i, e in enumerate(((1, 0.3, 0.2), (0.1, 1, 0.5))):
        m = para(e)
        t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        out.append(Peca(tubo(o + (np.cos(t)[:, None] * m[:, 0] + np.sin(t)[:, None] * m[:, 1]) * (0.112 + 0.012 * i), 0.0048, 6, volta=True), "b", "metal", **k, teto=500))
    return out


@peca("mao-pocao", {"g": ("Líquido", "#5fd07a"), "v": ("Vidro", "#dff0f4"), "c": ("Rolha", "#a8764a"), "b": ("Cordão", OURO)}, 64, **arma("objeto", "L", pontas=[(0, 0, -0.12)], jeito="beber"))
def pocao():
    p = [(0.020, -0.125), (0.062, -0.115), (0.080, -0.075), (0.076, -0.035), (0.046, 0.005), (0.026, 0.025), (0.024, 0.090), (0.034, 0.100), (0.032, 0.108)]
    gl = [(r * 0.90, z + 0.004) for r, z in p[:4]] + [(0.066, -0.026), (0.001, -0.026)]
    return [L(torno(p, 24, (0, 0.012, 0), None, True), "v", "vidro", teto=700, tom=lambda co: np.full(len(co), 0.20)), L(torno(gl, 22, (0, 0.012, 0)), "g", "luz", teto=400), L(torno([(0.021, 0.085), (0.024, 0.112), (0.028, 0.140), (0.020, 0.146)], 14, (0, 0.012, 0)), "c", "couro", teto=160), L(torno([(0.027, 0.022), (0.031, 0.028), (0.027, 0.036)], 16, (0, 0.012, 0), None, True), "b", teto=140)]


@peca("mao-estrela", {"a": ("Aço", "#9aa3b3"), "b": ("Aro", "#23232b")}, 64, **arma("leve", "L", aperto=0.75))
def estrela():
    pts = []
    for i in range(8):
        a = i * math.pi / 4
        r = 0.145 if i % 2 == 0 else 0.042
        pts.append((math.cos(a + (0.16 if i % 2 == 0 else 0)) * r, math.sin(a + (0.16 if i % 2 == 0 else 0)) * r))
    c = np.array([0, 0.115, 0.02])
    f = lambda x, k: np.array([c + [x, p[0] * k, p[1] * k] for p in pts])  # noqa: E731
    o = aneis([f(-0.0012, 1.0), f(0.012, 0.50), f(0.012, 0.30)], True)
    o2 = aneis([f(0.0012, 1.0), f(-0.012, 0.50), f(-0.012, 0.30)], True)
    e = junta([para_fora(o), para_fora(o2)])
    for q in e.data.polygons:
        q.use_smooth = False
    return [L(e, "a", teto=9999), L(torno([(0.026, -0.015), (0.030, -0.010), (0.030, 0.010), (0.026, 0.015)], 18, c, (1, 0, 0), True), "b", "placa", teto=200)]


@peca("mao-trofeu", {"a": ("Taça", OURO), "b": ("Base", "#3a2417"), "g": ("Placa", BRANCO_)}, 64, **arma("objeto", "L", pontas=[(0, 0, -0.16)], jeito="erguer"))
def trofeu():
    out = [L(torno([(0.018, -0.06), (0.020, 0.06), (0.036, 0.085), (0.088, 0.135), (0.112, 0.205), (0.118, 0.290), (0.124, 0.300), (0.116, 0.302), (0.104, 0.215), (0.070, 0.150), (0.001, 0.120)], 28), "a", teto=1000), L(torno([(0.070, -0.150), (0.072, -0.095), (0.050, -0.080), (0.028, -0.055)], 24), "b", "couro", teto=300), L(torno([(0.078, -0.162), (0.078, -0.150), (0.070, -0.146)], 24), "a", teto=200)]
    for s in (1, -1):
        out.append(L(tubo(curva([(0, s * 0.112, 0.270), (0, s * 0.175, 0.285), (0, s * 0.190, 0.215), (0, s * 0.140, 0.155), (0, s * 0.085, 0.150)], 22), 0.0105, 8), "a", teto=300))
    e = [torno([(0.012, 0), (0.0005, 0.044)], 4, (-0.113, 0, 0.225), (-0.25, math.sin(k * 2 * math.pi / 5), math.cos(k * 2 * math.pi / 5))) for k in range(5)]
    return out + [L(junta(e), "g", teto=200)]


@peca("mao-caneca", {"a": ("Caneca", "#e9e6df"), "b": ("Faixa", "#f0932b"), "c": ("Café", "#3a2417")}, 256, **arma("objeto", "L", pontas=[(0, 0, -0.10)], jeito="beber"))
def caneca():
    c = (0, 0.085, 0)
    base = na_mao(np.array([[0, 0.085, 0.0]]), "L")[0]
    up = MAO["L"][1][:, 2]
    faixa_ = lambda q, no, t: passo(0.020, 0.017, np.abs((q - base) @ up + 0.005)) * (np.linalg.norm((q - base) - np.outer((q - base) @ up, up), axis=1) > 0.055)  # noqa: E731
    out = [L(torno([(0.054, -0.095), (0.062, -0.090), (0.066, 0.085), (0.063, 0.092), (0.058, 0.085), (0.055, -0.070), (0.001, -0.075)], 28, c), "a", "placa", plana=False, trama=None, dobra=0, estampa=faixa_, zona2="b", teto=700, quina=False)]
    return out + [L(torno([(0.057, 0.066), (0.001, 0.066)], 24, c, None, True), "c", "placa", teto=80), L(tubo(curva([(0, 0.026, 0.062), (0, -0.014, 0.050), (0, -0.020, -0.030), (0, 0.022, -0.058)], 18), 0.0125, 8), "a", "placa", teto=300)]


@peca("mao-celular", {"a": ("Aparelho", "#23232b"), "g": ("Tela", "#5fc4ff"), "k": ("Câmeras", "#3a3f4a")}, 64, **arma("objeto", "L", aperto=0.7, jeito="telefone"))
def celular():
    y0 = 0.060
    out = [L(caixa((0.006, y0, 0.02), (0.016, 0.125, 0.255), None, 0.007, 3), "a", "placa", teto=260), L(caixa((-0.0025, y0, 0.02), (0.002, 0.112, 0.238), None, 0.001, 1), "g", "luz", teto=60)]
    out.append(L(junta([torno([(0.012, 0), (0.012, 0.005), (0.007, 0.006)], 14, (0.014, y0 + 0.030, 0.118 - 0.030 * k), (1, 0, 0)) for k in range(2)]), "k", "placa", teto=160))
    return out


__all__ = [n for n in dir() if not n.startswith("__")]

if __name__ == "__main__":
    import sys

    roda(sys.argv[1:])
