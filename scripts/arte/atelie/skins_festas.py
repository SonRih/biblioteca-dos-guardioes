"""python skins_festas.py [nomes…] — skins de festa. O que paira em volta delas vai na parte `flutua`."""

import sys

from chapeus import flor
from roupas_dia import _alca
from skins_aventura import _de
from trajes import *  # noqa: F403

OURO = "#d9a93f"


def flutua(pecas, nome, at, **ritmo):
    """As peças, desenhadas em volta de `at`, viram uma coisa só que paira."""
    o = Flutua(nome, at, **ritmo)
    for p in pecas:
        p.pesos, p.parte, p.grade, p.cobre = o, "flutua", None, False
    return pecas


def orbita(quantos, faz, raio=0.95, altura=(1.2, 2.3), volta=0.035, semente=1):
    """Várias coisas em volta do corpo, em alturas diferentes. `faz(c, i)`: as peças centradas em `c`."""
    r, out = np.random.default_rng(semente), []
    for i in range(quantos):
        a = 2 * math.pi * i / quantos + r.uniform(-0.2, 0.2)
        k = raio * r.uniform(0.88, 1.12)
        c = np.array([math.sin(a) * k, 0.02 - math.cos(a) * k, r.uniform(*altura)])
        out += flutua(faz(c, i), f"f{i}", c, volta=volta, sobe=r.uniform(0.03, 0.07), gira=r.uniform(-0.10, 0.10), fase=r.uniform(0, 1))
    return out


# ---------------------------------------------------------------- Ano Novo Chinês: o ano da cabra
def _nuvens(q, z0, z1, n=7):
    """Nuvens de caracol espalhadas entre duas alturas."""
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42, q[:, 2]
    out = np.zeros(len(q))
    r = np.random.default_rng(8)
    for i in range(n * 3):
        x0, y0, k = r.uniform(-1.3, 1.3), r.uniform(z0, z1), r.uniform(0.8, 1.35)
        for dx, dy, s in ((0, 0, 1), (0.045 * k, -0.012 * k, -1), (-0.042 * k, -0.014 * k, 1)):
            u, v = (a - x0 - dx) * s, z - y0 - dy
            d, w = np.hypot(u, v), np.arctan2(v, u)
            e = (0.006 + 0.0085 * ((w + math.pi) / (2 * math.pi))) * k
            for g in range(2):
                out = np.maximum(out, passo(0.0034, 0.002, np.abs(d - e - 0.0115 * k * g)) * (d < 0.026 * k))
        out = np.maximum(out, passo(0.0034, 0.002, np.abs(z - y0 + 0.030 * k)) * (np.abs(a - x0) < 0.075 * k))
    return out


def lanterna_de_papel(c, r=0.085, zona="v", aro="b", franja="p"):
    c = np.asarray(c, float)
    k = dict(plana=True)
    perfil = [(0.42, 1.0), (0.70, 0.86), (0.94, 0.50), (1.0, 0.10), (0.96, -0.36), (0.74, -0.78), (0.42, -1.0)]
    out = [Peca(torno([(x * r, z * r * 0.95) for x, z in perfil], 18, c), zona, "luz", **k, tom=lambda co: 0.74 + 0.30 * np.abs(np.cos(np.arctan2(co[:, 0] - c[0], co[:, 1] - c[1]) * 9)), teto=500)]
    out += [Peca(torno([(0.40 * r, h - 0.010), (0.50 * r, h), (0.40 * r, h + 0.010)], 14, c + [0, 0, 0]), aro, "metal", **k, teto=120) for h in (r * 0.95, -r * 0.95)]
    out.append(Peca(junta([tubo([c + [0, 0, r], c + [0, 0, r * 1.75]], 0.0035, 5)]), aro, "metal", **k, teto=30))
    out.append(Peca(junta([fita(np.array([c + [math.sin(a) * 0.016, math.cos(a) * 0.016, -r * (1.05 + 0.32 * t)] for t in range(4)]), np.broadcast_to([math.sin(a), math.cos(a), 0], (4, 3)), 0.011, 0.002) for a in np.linspace(0, 2 * math.pi, 9, endpoint=False)]), franja, "pano", **k, teto=300))
    return out


@peca("roupa-cabra", {"a": ("Seda", "#b5241c"), "b": ("Ouro", "#e8b84a"), "w": ("Lã", "#f6efe2"), "f": ("Forro", "#5a1412"), "h": ("Túnica de baixo", "#f6efe2"), "e": ("Faixa", "#1f6a5a"), "v": ("Lanternas", "#ff6a3a"), "p": ("Franjas", "#e8b84a"), "c": ("Calça", "#5a1412"), "d": ("Bota", "#2a1a16"), "s": ("Sola", "#f6efe2"), "m": ("Guizos", "#e8b84a")}, cano=0.62, **FARDA)
def cabra():
    galao = [(0.006, 0.030, 0, 1), (0.036, 0.040, 0, 1)]
    nuv = lambda q, n, t: _nuvens(q, 0.95, 2.35)  # noqa: E731
    p, al, o = transpassado("a", "b", 0.030, 1.90, 0.07, sino_=0.14, estampa=nuv, zona2="b", forro="f", larg=0.046)
    p += saia(al, 1.86, 0.82, 0.15, 15, 6, 7, 0.022, vao=0.36, zona="a", forro="f", beira=galao, zona2="b", estampa=nuv)
    p += obi(al, "e", "b", 1.915, 0.150, True)
    # gola e barra de lã em cachos
    P_, N, F = nos_ombros(Alvo(o), (0.120, 0.150, 0.182, 0.214), (22, 26, 30, 34))
    r = np.random.default_rng(2)
    p.append(Peca(funde(junta([esfera(q + n * 0.018, r.uniform(0.030, 0.040), 8, 6) for q, n in zip(P_, N)]), 0.012, 2), "w", "pano", trama=None, dobra=0.8, plana=True, tom=lambda co: 0.90 + 0.14 * ruido(co, 30, 2), pesos=lambda co: C.pesos(co, 8, 0.04), teto=3600, sombra=0.5))
    for s in (1, -1):  # punhos de lã
        a, d, _ = eixo_braco("L" if s > 0 else "R")
        ab = Alvo(p[0].obj)
        Q = [ab.perto(a - d * 0.045 + v) for v in _roda(d, 0.12, 16)]
        p.append(Peca(funde(junta([esfera(q + n * 0.004, 0.032, 8, 6) for q, n in Q]), 0.011, 2), "w", "pano", plana=True, tom=lambda co: 0.90 + 0.14 * ruido(co, 30, 2), teto=900, sombra=0.5))
    # medalha com chifres e guizos no cinto
    q, n = no_peito_de(al, 1.915, 0, 0.034)
    p += [Peca(torno([(0.050, 0), (0.058, 0.008), (0.046, 0.016), (0.001, 0.018)], 28, q, n), "b", "metal", plana=True, pesos="root", teto=400)]
    for s in (1, -1):
        t = np.linspace(0, 1, 26)
        g = t * 5.2
        k = para(n)
        c = np.array([q + n * 0.020 + k[:, 0] * s * (0.006 + 0.036 * math.sin(h) * (1 - 0.55 * x)) + k[:, 1] * (0.020 + 0.034 * math.cos(h) * (1 - 0.55 * x) - 0.034) for h, x in zip(g, t)])
        p.append(Peca(tubo(c, 0.0085 * (1 - 0.7 * t) + 0.001, 7), "w", "osso", plana=True, pesos="root", teto=200))
    for i, u in enumerate((-0.85, -0.55, 0.55, 0.85)):
        w = np.array([math.sin(u), -math.cos(u), 0])
        x, m = al.raio(w * 1.2 + [0, 0.02, 1.86], -w)
        c = [x + m * 0.030, x + m * 0.034 - [0, 0, 0.09], x + m * 0.034 - [0, 0, 0.18 + 0.03 * (i % 2)]]
        g = Corda(c, "root", f"guizo{i}", 3)
        p += [Peca(tubo(curva(c, 10), 0.0060, 6), "e", "pano", plana=True, grade=g, teto=100), Peca(esfera(c[-1], 0.026, 14, 10), "m", "metal", plana=True, grade=g, teto=260), Peca(caixa(np.array(c[-1]) - [0, 0.0, 0.012], (0.054, 0.054, 0.006), None, 0.001, 1), "f", "placa", plana=True, grade=g, teto=40)]
    c, _ = calca("c", (0.012, 0.026, 0.030, 0.014), 1.98, 1.88, 0.08, "tela")
    b = bota("d", "s", 0.62, folga=0.014, vira=(0.06, "b"), bico=0.050, trama=None, classe="pano", salto=0.0)
    return p + c + b + orbita(6, lambda c, i: lanterna_de_papel(c, 0.075 if i % 2 else 0.095), 0.95, (1.7, 2.75))


@peca("chapeu-cabra", {"w": ("Lã", "#f6efe2"), "o": ("Chifres", "#c9a878"), "b": ("Ouro", "#e8b84a"), "a": ("Seda", "#b5241c"), "p": ("Orelhas", "#e8c8b0")}, 512, **touca(2.875, (0.176, 0.198, 0.200)))
def chapeu_cabra():
    r = np.random.default_rng(5)
    bolas = [esfera((0, -0.012, 2.900), (0.186, 0.208, 0.170), 24, 16)]
    for i in range(120):
        z = 1 - (i + 0.5) / 120 * 1.02
        f = i * 2.39996
        d = np.array([math.sin(f) * math.sqrt(max(1 - z * z, 0)), -math.cos(f) * math.sqrt(max(1 - z * z, 0)), z])
        bolas.append(esfera(np.array([0, -0.012, 2.880]) + d * [0.192, 0.215, 0.196], r.uniform(0.032, 0.044), 8, 6))
    o = junta(bolas)
    recorta(o, lambda q: 2.862 - q[:, 2])
    o = funde(o, 0.012, 2)
    out = [P(o, "w", "pano", plana=True, tom=lambda co: 0.88 + 0.16 * ruido(co, 26, 2), teto=5200, sombra=0.5)]
    for s in (1, -1):  # chifres em espiral
        t = np.linspace(0, 1, 60)
        g = 0.6 + t * 5.4
        raio = 0.150 * (1 - 0.42 * t)
        c = np.c_[s * (0.115 + 0.190 * t), 0.030 + np.sin(g) * raio * -1.0 + 0.06, 2.965 + np.cos(g) * raio - 0.035]
        c = c - c[0] + np.array([s * 0.130, -0.080, 3.010])
        k = 0.050 * (1 - t) ** 0.7 + 0.004
        k = k * (1 + 0.10 * np.maximum(np.sin(t * 46), 0) * (1 - t))
        out.append(P(tubo(c, k, 12), "o", "osso", trama="osso", dobra=0.4, teto=1600))
        out.append(P(tubo(np.array([c[2] + (para(c[3] - c[1])[:, 0] * math.cos(x) + para(c[3] - c[1])[:, 1] * math.sin(x)) * 0.043 for x in np.linspace(0, 2 * math.pi, 22, endpoint=False)]), 0.0075, 7, volta=True), "b", "metal", plana=True, teto=300))
        # orelhas caídas
        lin = []
        for x in np.linspace(0, 1, 9):
            w = 0.042 * math.sin(math.pi * (0.16 + 0.80 * x)) ** 0.8
            u = np.linspace(-1, 1, 7)
            lin.append(np.array([s * 0.185, 0.0, 2.895]) + np.c_[np.full(7, s * 0.120 * x), u * w, -0.030 * x - 0.080 * x**2 + 0.016 * (u**2 - 1)])
        e = folha_de(lin)
        espessa(e, 0.010, 0)
        out.append(P(divide(e, 1), "p", "pano", trama="pelo", dobra=0.1, teto=400))
    q = np.array([0, -0.232, 2.915])
    out += [P(torno([(0.036, 0), (0.042, 0.008), (0.030, 0.016), (0.001, 0.018)], 24, q, (0, -1, 0.15)), "b", "metal", plana=True, teto=300)]
    out += [corda_de_fita([q + [s * 0.03, 0, -0.02], q + [s * 0.045, -0.010, -0.06], q + [s * 0.05, -0.006, -0.12]], (0, -1, 0), 0.022, f"fita{s}", "a", juntas=2) for s in (1, -1)]
    return out


# ---------------------------------------------------------------- Natal
def _presente(c, k, zona, fita_, giro=0.0):
    b = gira((0, 0, 1), giro)
    c = np.asarray(c, float)
    em = lambda q: c + np.asarray(q, float) @ b.T  # noqa: E731
    out = [Peca(caixa(c, (k, k, k * 0.86), b, k * 0.05, 2), zona, "placa", plana=True, teto=200), Peca(caixa(c + [0, 0, k * 0.44], (k * 1.08, k * 1.08, k * 0.16), b, k * 0.03, 2), zona, "placa", plana=True, teto=160)]
    out.append(Peca(junta([caixa(c + [0, 0, k * 0.05], (k * 0.20, k * 1.10, k * 0.98), b, 0.001, 1), caixa(c + [0, 0, k * 0.05], (k * 1.10, k * 0.20, k * 0.98), b, 0.001, 1)]), fita_, "pano", plana=True, teto=80))
    for s in (1, -1):
        a = np.linspace(0, 2 * math.pi, 16, endpoint=False)
        out.append(Peca(tubo(np.array([em([s * (k * 0.20 + k * 0.17 * math.cos(x)), 0, k * 0.62 + k * 0.13 * math.sin(x) + k * 0.05]) for x in a]), k * 0.055, 6, volta=True), fita_, "pano", plana=True, teto=200))
    return out


@peca("roupa-natal", {"a": ("Casaco", "#1f6f4a"), "b": ("Bordado", "#f2dca0"), "w": ("Pelo branco", "#fbfaf6"), "r": ("Vermelho", "#c8282c"), "f": ("Forro", "#8c1c22"), "k": ("Blusa", "#fbfaf6"), "c": ("Calça", "#3a2a2a"), "d": ("Couro", "#5a3420"), "s": ("Sola", "#1b1310"), "m": ("Metal", "#e8b84a"), "g": ("Luzinhas", "#ffd76a")}, cano=0.58, **FARDA)
def natal():
    neve = lambda q, n, t: _flocos(q, 0.72, 1.55)  # noqa: E731
    j, t, m = casaca("a", "b", "f", 0.070, 0.70, gola="nada", galao=[(0, 0.004, -0.2)], vao=0.34, larg_=0.20, pregas=6, manga=1.90)
    sai = next(q for q in j if q.grade is not None)
    sai.estampa, sai.beira = neve, [(0, 0.004, -0.2)]
    al = Alvo(t)
    # listras e pinheirinhos no peito, como um suéter
    j[0].estampa = lambda q, n, t: _sueter(q)
    g = sai.grade
    ao = Alvo(sai.obj)

    # barra do casaco: rolo de pelo na borda da aba
    low = []
    for a in np.linspace(0.38, 2 * math.pi - 0.38, 60):
        w = np.array([math.sin(a), -math.cos(a), 0])
        x, _ = ao.raio(w * 1.4 + [0, 0.02, 0.735], -w)
        low.append(x if x is not None else low[-1])
    low = suaviza(np.array(low), 3)
    j.append(fofo(low, 0.040, grade=g, teto=3000))
    for s in (1, -1):
        k = [ao.raio((s * (0.120 + 0.070 * (1.82 - z)), -1.4, z), (0, 1, 0))[0] for z in np.linspace(1.80, 0.76, 26)]
        j.append(fofo([x for x in k if x is not None and x[1] < 0.02], 0.031, grade=g, semente=2, teto=1800))
        k = [al.raio((s * (0.090 + 0.05 * min((2.45 - z) / 0.7, 1)), -1.4, z), (0, 1, 0))[0] for z in np.linspace(1.84, 2.40, 16)]
        j.append(fofo([x for x in k if x is not None and x[1] < 0.02], 0.028, semente=3))
    # gola redonda de pelo e capinha curta
    j += mantelete(0.33, 0.062, "r", beira=[(0.008, 0.018, 0, 1)], zona2="b", forro="f", sobre=j[0].obj)
    barra_ = max(beiras(j[-1].obj), key=len)
    j.append(fofo(suaviza(refaz(np.r_[barra_, barra_[:1]], 91)[:-1], 3, True) + [0, 0, 0.004], 0.034, volta=True, teto=2600, semente=5))
    x = np.linspace(0, 2 * math.pi, 34, endpoint=False)
    j.append(fofo(np.c_[np.sin(x) * 0.148, 0.010 - np.cos(x) * 0.148, 2.520 + 0.020 * -np.cos(x)], 0.044, volta=True, pesos="spine01", semente=6))
    for q in beiras(m):
        if abs(q[:, 0].mean()) > 0.5:
            s = 1 if q[:, 0].mean() > 0 else -1
            c = suaviza(refaz(np.r_[q, q[:1]], 25)[:-1], 2, True)
            n = c - c.mean(0)
            j.append(fofo(c + n / np.linalg.norm(n, axis=1, keepdims=True) * 0.010, 0.036, volta=True, semente=7 + s))
    # guizo e laço no pescoço, cinto largo
    am = Alvo(next(q for q in j if q.zona == "r" and q.classe == "pano").obj)
    q, n = no_peito_de(am, 2.36, 0, 0.040)
    j += laco(am, 0.0, 2.370, "r", 0.085, "cima", "spine01", 0.14) + [Peca(esfera(q, 0.040, 18, 14), "m", "metal", plana=True, pesos="spine01", teto=500), Peca(caixa(q - [0, 0.002, 0.016], (0.083, 0.083, 0.008), None, 0.001, 1), "d", "placa", plana=True, pesos="spine01", teto=40)]
    b, ab = debaixo("k", j, 0.0, "alta", 0.018, 1.78, 0.3, "malha")
    ac = Alvo(t, b[0].obj)
    j += cinta(ac, "d", "m", 1.850, 0.095, "cima") + bolsa(ac, 1.20, 1.80, 0.105, 0.120, zona="d", parte="cima")
    c, _ = calca("c", (0.012, 0.024, 0.028, 0.014), 1.98, 1.88, 0.07, "sarja")
    bo = bota("d", "s", 0.58, fivelas=(0.34,), salto=0.022, larga=1.3)
    al2 = Alvo(bo[0].obj)
    for s in (1, -1):
        jt = J["foot.L" if s > 0 else "foot.R"]
        k = np.array([al2.perto(np.array([jt[0], jt[1] - 0.01, 0.575]) + v)[0] for v in _roda((0, 0, 1), 0.12, 24)])
        n = k - k.mean(0)
        n[:, 2] = 0
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        w = "lowerleg02.L" if s > 0 else "lowerleg02.R"
        bo.append(fofo(k + n * 0.010, 0.036, volta=True, pesos=w, parte="pes", semente=9 + s))
    zs = ("r", "a", "m")
    return j + b + c + bo + luvas("r", trama="tela", classe="pano") + orbita(6, lambda c, i: _presente(c, 0.105 if i % 2 else 0.130, zs[i % 3], "w" if i % 3 != 2 else "r", 20 * i), 0.98, (1.5, 2.5), semente=4)


def _flocos(q, z0, z1, n=24, semente=9):
    r = np.random.default_rng(semente)
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42, q[:, 2]
    out = np.zeros(len(q))
    for _ in range(n):
        x, y, k = r.uniform(-1.3, 1.3), z0 + (z1 - z0) * r.uniform() ** 1.3, r.uniform(0.024, 0.048)
        u, v = (a - x) / k, (z - y) / k
        d, w = np.hypot(u, v), np.arctan2(v, u)
        w = np.abs((w * 3 / math.pi) % 2 - 1) * math.pi / 6  # dobra em doze
        px, py = d * np.cos(w), d * np.sin(w)
        haste = passo(0.075, 0.045, py) * (px < 1.0)
        galho = np.maximum(passo(0.070, 0.040, np.abs(py - (px - 0.45) * 1.1)) * (px > 0.45) * (px < 0.72), passo(0.070, 0.040, np.abs(py - (px - 0.18) * 1.1)) * (px > 0.18) * (px < 0.38))
        out = np.maximum(out, np.maximum(haste, galho) * (d < 1.02))
    return out


def _sueter(q):
    """Faixas de tricô: losangos, pinheiros e pontinhos."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.24
    z = q[:, 2]
    f = np.maximum(passo(0.0065, 0.0045, np.abs(z - 2.02)), passo(0.0065, 0.0045, np.abs(z - 2.21)))
    u, v = (a / 0.060) % 1 - 0.5, (z - 2.115) / 0.075
    pinho = np.where((v > -0.85) & (v < 0.95), 0.40 * (1 - ((v + 0.85) * 1.7) % 1 * 0.55) * (1 - (v + 0.85) / 1.8) + 0.02 - np.abs(u), -1)
    tronco_ = np.where((v <= -0.85) & (v > -1.05), 0.07 - np.abs(u), -1)
    p = (np.hypot((a / 0.030) % 1 - 0.5, ((z - 1.97) / 0.030)) < 0.22).astype(float)
    return np.maximum.reduce([f, passo(-0.02, 0.02, np.maximum(pinho, tronco_)), p, passo(-0.02, 0.02, 0.30 - np.abs((a / 0.045) % 1 - 0.5) - np.abs(z - 2.255) / 0.045 * 0.9)])


@peca("chapeu-natal", {"a": ("Gorro", "#c8282c"), "w": ("Pelo branco", "#fbfaf6"), "o": ("Galhada", "#a87a4a"), "g": ("Luzinhas", "#ffd76a"), "l": ("Azevinho", "#1f6f4a"), "r": ("Frutinhas", "#ff5a4a")}, 512, **touca(2.875, (0.178, 0.200, 0.205)))
def chapeu_natal():
    a_ = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    t = np.linspace(0, 1, 26)
    eixo = curva([(0, -0.012, 2.868), (0.0, 0.010, 3.02), (0.020, 0.080, 3.11), (0.060, 0.190, 3.06), (0.090, 0.270, 2.92)], 26)
    r = np.interp(t, (0, 0.18, 0.5, 0.85, 1), (1, 0.94, 0.60, 0.26, 0.10)) * (1 + 0.03 * np.sin(t * 26))
    lin = []
    for c, k, d in zip(eixo, r, np.gradient(eixo, axis=0)):
        d = d / np.linalg.norm(d)
        x = np.array([1.0, 0, 0]) - d * d[0]
        x /= np.linalg.norm(x)
        lin.append(c + np.outer(np.sin(a_) * 0.194 * k, x) - np.outer(np.cos(a_) * 0.217 * k, np.cross(d, x)))
    o = para_fora(aneis(lin, True))
    out = [P(divide(o, 1), "a", trama="malha", dobra=0.8, teto=2000)]
    x = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    b = np.c_[np.sin(x) * 0.196, -0.012 - np.cos(x) * 0.219, 2.876 + 0.008 * np.cos(x)]
    out += [fofo(b, 0.044, volta=True, pesos="head", parte="cabeca", teto=2200), pompom(eixo[-1], 0.062, parte="cabeca", pesos="head")]
    from skins_ceu import _galhada

    luz = []
    for s in (1, -1):
        k = _galhada((s * 0.105, -0.050, 2.985), (s * 0.60, 0.10, 1.0), 0.34, "o", 3 + s, grosso=0.018)
        out += k
        al = Alvo(k[0].obj)
        for i in range(6):  # fio de luzinhas enrolado
            q, m = al.perto((s * (0.13 + 0.045 * i), -0.08 + 0.03 * (i % 2), 3.03 + 0.05 * i))
            luz.append(esfera(q + m * 0.010, (0.0105, 0.0105, 0.014), 10, 8))
    out.append(P(junta(luz), "g", "luz", plana=True, teto=900))
    q = np.array([0.095, -0.225, 2.905])
    out.append(P(serie([q, q, q], [(0.35, -0.9, 0.1)] * 3, [(1, 0.2, 0.5), (-0.9, -0.2, 0.6), (0.1, 0, -1)], 0.062, 0.036, "l", levanta=0.25, treme=0, forma={"cava": 0.4}).obj, "l", plana=True, teto=300))
    out.append(P(junta([esfera(q + [0.35 * 0.02 + dx, -0.022, dz], 0.0125, 10, 8) for dx, dz in ((0, 0.010), (0.014, -0.008), (-0.014, -0.008))]), "r", "placa", plana=True, teto=300))
    return out


# ---------------------------------------------------------------- Carnaval: o frevo
CORES_DO_FREVO = ("r", "y", "g", "u")


def _sombrinha(c, b, raio, partes, cabo_=0.42, aberta=0.42):
    """Sombrinha de frevo: oito gomos de quatro cores, ponta e cabo. `partes(obj, zona, classe, **k)` cria cada peça."""
    c = np.asarray(c, float)
    em = lambda q: c + np.asarray(q, float) @ b.T  # noqa: E731
    out = []
    n = 8
    for i in range(n):
        a = np.linspace(2 * math.pi * i / n, 2 * math.pi * (i + 1) / n, 7)
        lin = []
        for t in np.linspace(0.02, 1, 8):
            u = (a - a[0]) / (a[-1] - a[0])
            r = raio * t * (1 - 0.10 * np.sin(u * math.pi) * t**2)
            h = raio * aberta * (1 - t**1.9) + 0.030 * raio * np.sin(u * math.pi) * t
            lin.append(em(np.c_[np.sin(a) * r, np.cos(a) * r, h]))
        o = folha_de(lin)
        if ((normais(o) @ b[:, 2]) < 0).mean() > 0.5:
            edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
        out.append(partes(o, CORES_DO_FREVO[i % 4], "pano", teto=200, tom=None))
    out.append(partes(tubo([em((0, 0, -cabo_)), em((0, 0, raio * aberta + 0.02))], 0.0085, 8), "m", "metal", teto=80))
    out.append(partes(torno([(0.012, 0), (0.016, 0.010), (0.001, 0.045)], 10, em((0, 0, raio * aberta)), b[:, 2]), "m", "metal", teto=80))
    out.append(partes(junta([tubo([em((math.sin(x) * raio * 0.98, math.cos(x) * raio * 0.98, 0.004)), em((0, 0, raio * aberta * 0.55))], 0.0032, 4) for x in np.arange(n) * 2 * math.pi / n]), "m", "metal", teto=300))
    return out


@peca("roupa-frevo", {"r": ("Vermelho", "#e2322a"), "y": ("Amarelo", "#ffc92e"), "g": ("Verde", "#2f9e4a"), "u": ("Azul", "#2f6fe0"), "k": ("Blusa", "#fbf7ee"), "c": ("Calça", "#2f6fe0"), "m": ("Metal", "#e8c060"), "d": ("Tênis", "#fbf7ee"), "l": ("Cadarço", "#e2322a"), "s": ("Sola", "#ffc92e"), "t": ("Entressola", "#fbf7ee")}, cano=0.29, **BARRA(1.40, True), cos=1.90, **SOBRE)
def frevo():
    p, tr = camisa("k", manga=0.40, barra_=2.06, folga=0.022, sobra=0.05, gola=(2.42, 2.54), v=0.10)
    al = Alvo(tr)
    nome = lambda i: CORES_DO_FREVO[i % 4]  # noqa: E731
    # babados em arco-íris nas mangas: cada volta de uma cor
    for s in (1, -1):
        tag = "L" if s > 0 else "R"
        a_, b_ = J[f"upperarm01.{tag}"], J[f"lowerarm01.{tag}"]
        d = (b_ - a_) / np.linalg.norm(b_ - a_)
        k = para(d)
        for i in range(5):
            c = a_ + d * (0.055 + 0.052 * i)
            x = np.linspace(0, 2 * math.pi, 65)
            lin = []
            for t in np.linspace(0, 1, 5):
                r = 0.092 + 0.085 * t + 0.016 * np.cos(x * 9 + i) * t
                lin.append(c + (np.cos(x)[:, None] * k[:, 0] + np.sin(x)[:, None] * k[:, 1]) * r[:, None] + d * (0.060 * t))
            o = virada(aneis([q[:-1] for q in lin]), c)
            espessa(o, 0.005, 0)
            p.append(Peca(divide(o, 1), nome(i + (s > 0)), "pano", trama="tela", dobra=0.4, beira=[(0, 0.005, 0.18)], teto=900, sombra=0.6))
    # babado do decote
    x = np.linspace(0, 2 * math.pi, 97)
    for i, (h, r0, r1) in enumerate(((2.475, 0.165, 0.265), (2.500, 0.150, 0.225))):
        lin = []
        for t in np.linspace(0, 1, 5):
            r = r0 + (r1 - r0) * t + 0.014 * np.cos(x * 14 + i * 2) * t
            z = h - 0.085 * t - 0.050 * np.cos(x) * (np.cos(x) > 0) - 0.030 * np.abs(np.sin(x)) * t
            lin.append(np.c_[np.sin(x) * r * 1.10, 0.020 - np.cos(x) * r * 0.92, z])
        o = virada(aneis([q[:-1] for q in lin]), (0, 0.02, 2.40))
        cobre_(o, p[0].obj, 0.012)
        espessa(o, 0.005, 0)
        p.append(Peca(divide(o, 1), nome(i), "pano", trama="tela", dobra=0.4, beira=[(0, 0.005, 0.18)], teto=1800, sombra=0.6))
    # cintura à mostra no frevo da rua: faixa larga com fitas que voam
    f = corpo_pano(0.026, 1.84, 0, 1, 3)
    recorta(f, lambda q: q[:, 2] - 2.10)
    lista = lambda q, n, t: passo(-0.05, 0.05, np.sin(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 12))  # noqa: E731
    p.append(Peca(f, "y", trama="tela", dobra=0.6, estampa=lista, zona2="r", teto=1800))
    af = Alvo(f)
    p += obi(af, "r", "y", 1.88, 0.085, False)
    r = np.random.default_rng(3)
    for i in range(14):
        a = 2 * math.pi * i / 14 + 0.12
        w = np.array([math.sin(a), -math.cos(a), 0])
        q, _ = af.raio(w * 1.2 + [0, 0.02, 1.86], -w)
        h = r.uniform(0.42, 0.66)
        c = [q + w * 0.018, q + w * 0.10 - [0, 0, 0.14], q + w * 0.15 - [0, 0, h * 0.6], q + w * 0.16 - [0, 0, h]]
        y = curva(c, 22)
        p.append(Peca(fita(y, np.broadcast_to(w, y.shape), 0.044 - 0.010 * np.linspace(0, 1, 22), 0.004), nome(i), "pano", plana=True, grade=Corda(c, "root", f"fita{i}", 4), teto=120, cobre=False))
    # calça curta em gomos de duas cores, com franja
    gomo = lambda q, n, t: passo(-0.05, 0.05, np.sin(np.arctan2(np.abs(q[:, 0]) - 0.150, -(q[:, 1])) * 5))  # noqa: E731
    c, cc = calca("c", (0.012, 0.040, 0.050, 0.040), 1.42, 1.90, 0.10, "tela", estampa=gomo, zona2="y", costura=False)
    ac = Alvo(cc)
    for s in (1, -1):
        k0, k1 = J["lowerleg01.L" if s > 0 else "lowerleg01.R"], J["foot.L" if s > 0 else "foot.R"]
        q0 = k0 + (k1 - k0) * 0.30
        x = np.linspace(0, 2 * math.pi, 49)
        lin = []
        for t in np.linspace(0, 1, 5):
            rr = 0.105 + 0.060 * t + 0.012 * np.cos(x * 9) * t
            lin.append(q0 + np.c_[np.sin(x) * rr, -np.cos(x) * rr, np.full(49, 0.02 - 0.070 * t)])
        o = virada(aneis([q[:-1] for q in lin]), q0)
        espessa(o, 0.005, 0)
        c.append(Peca(divide(o, 1), "r", "pano", "baixo", "tela", 0.4, beira=[(0, 0.005, 0.18)], pesos="lowerleg01.L" if s > 0 else "lowerleg01.R", teto=800, sombra=0.6))
    _ = ac
    m = meias("k", 0.42)
    m[0].estampa, m[0].zona2 = (lambda q, n, t: passo(-0.05, 0.05, np.sin(q[:, 2] * 150)) * (q[:, 2] > 0.28)), "r"

    def mini(c, i):
        b = gira((0.4, 1, 0.2), 24 * (i % 3 - 1)) @ gira((0, 0, 1), 40 * i)
        return _sombrinha(c, b, 0.115 if i % 2 else 0.140, lambda o, z, k, **q: Peca(o, z, k, plana=True, **q), 0.13)

    return p + c + m + tenis("d", "u", "s", "r", alto=False) + orbita(6, mini, 1.0, (1.3, 2.6), semente=6)


@peca("chapeu-frevo", {"r": ("Vermelho", "#e2322a"), "y": ("Amarelo", "#ffc92e"), "g": ("Verde", "#2f9e4a"), "u": ("Azul", "#2f6fe0"), "m": ("Metal", "#e8c060")}, 128, **aperta(2.930, (0.168, 0.190, 9.0), 0.030))
def chapeu_frevo():
    out = [P(volta(0.171, 0.193, 2.928, 0.046, 0.007, tomba=0.010, gordo=0.004), "y", plana=True, teto=900)]
    a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
    out.append(P(junta([torno([(0.015, 0), (0.001, 0.010)], 4, (math.sin(x) * 0.181, -0.012 - math.cos(x) * 0.203, 2.928 + 0.010 * math.cos(x)), (math.sin(x), -math.cos(x), 0)) for x in a]), "r", "placa", plana=True, teto=300))
    c = np.array([0.120, -0.140, 2.965])
    out += [_de(x, "cabeca", "head") for x in flor(c + [0.012, -0.018, 0.010], np.array([0.55, -0.75, 0.45]), 0.062, "r", "y", 6)]
    for i, (dx, comp) in enumerate(((0.0, 0.46), (0.018, 0.56), (-0.014, 0.40), (0.034, 0.50))):
        q = c + [dx, 0.030, 0.0]
        out.append(corda_de_fita([q, q + [0.055 + dx, 0.030, 0.010], q + [0.105 + dx, 0.060, -comp * 0.5], q + [0.110 + dx, 0.075, -comp]], (0.7, -0.5, 0.2), 0.034, f"fita{i}", CORES_DO_FREVO[i], juntas=5))
    return out


@peca("mao-frevo", {"r": ("Vermelho", "#e2322a"), "y": ("Amarelo", "#ffc92e"), "g": ("Verde", "#2f9e4a"), "u": ("Azul", "#2f6fe0"), "m": ("Metal", "#e8c060")}, 64, **arma("objeto", pontas=[(0, 0, 0.62), (0, 0, -0.16)], jeito="erguer"))
def mao_frevo():
    out = _sombrinha((0, 0, 0.42), np.eye(3), 0.330, lambda o, z, k, **q: M(o, z, k, **q), 0.56)
    return out + [M(torno([(0.012, -0.150), (0.018, -0.140), (0.018, 0.045), (0.011, 0.055)], 12), "r", "placa", teto=160)]


# ---------------------------------------------------------------- Páscoa
def _ovo(c, r, zona, risco_, semente=1, classe="placa"):
    c = np.asarray(c, float)
    o = torno([(0.001, -1.0), (0.42, -0.90), (0.78, -0.52), (0.92, -0.05), (0.82, 0.45), (0.52, 0.90), (0.20, 1.16), (0.001, 1.22)], 26, (0, 0, 0))
    divide(o, 1)
    move(o, pontos(o) * r + c)
    k = semente % 3

    def des(q, n, t):
        a, z = np.arctan2(q[:, 0] - c[0], q[:, 1] - c[1]), (q[:, 2] - c[2]) / r
        zig = passo(0.075, 0.050, np.abs(z - 0.05 - 0.10 * (2 / math.pi) * np.arcsin(np.sin(a * 6))))
        if k == 0:
            return np.maximum.reduce([zig, passo(0.040, 0.025, np.abs(z - 0.42)), passo(0.040, 0.025, np.abs(z + 0.36))])
        if k == 1:
            return np.maximum((np.hypot(((a * 8 / (2 * math.pi)) % 1 - 0.5) * 1.1, ((z * 2.6) % 1 - 0.5) * 0.8) < 0.24).astype(float), 0)
        return passo(-0.05, 0.05, np.sin(z * 11 + 0.0 * a))

    return [Peca(o, zona, classe, trama=None, dobra=0, estampa=des, zona2=risco_, quina=False, teto=420)]


@peca("roupa-toca", {"a": ("Macacão", "#b79ae8"), "w": ("Barriga e mangas", "#fdf6f0"), "p": ("Bolinhas", "#f7c8dc"), "e": ("Laço", "#ff8ab0"), "o": ("Ovo dourado", "#ffd05a"), "y": ("Ovo amarelo", "#ffe08a"), "g": ("Ovo verde", "#9ddc9a"), "u": ("Ovo azul", "#9ac8f0"), "c": ("Cesta", "#c98f50"), "d": ("Patas", "#fdf6f0"), "s": ("Almofada da pata", "#ff9ab8"), "k": ("Pompom", "#fdf6f0")}, cano=0.40, **BARRA(1.85), cos=1.86, **{"aba": {"altura": 1.80, "dentro": False}})
def toca():
    barriga = lambda q, n, t: passo(0.02, -0.02, np.hypot(q[:, 0] / 0.165, (q[:, 2] - 2.03) / 0.300) - 1) * (q[:, 1] < 0.0)  # noqa: E731
    p, tr = camisa("a", manga=1.94, barra_=1.76, folga=0.056, sobra=0.10, gola=(2.46, 2.555), trama="pelo", estampa=barriga, zona2="w", dobra=0.7, costura=False)
    al, o = Alvo(tr), copia(p[0].obj)
    p += [Peca(canelado(_volta_do_punho(o, s), J["wrist.L" if s > 0 else "wrist.R"] - J["lowerarm01.L" if s > 0 else "lowerarm01.R"], 0.045, 1.10, 0.020, 48, 5), "w", trama="pelo", dobra=0.2, teto=600) for s in (1, -1)]
    q, n = no_peito_de(al, 2.405, 0, 0.020)
    p += laco(al, 0, 2.405, "e", 0.110, "cima", "spine01", 0.17)
    for s in (1, -1):  # as alças do laço
        t = np.linspace(0, 1, 9)
        k = para(n)
        c = np.array([q + k[:, 0] * (1 if k[0, 0] > 0 else -1) * s * 0.105 * math.sin(x * math.pi) ** 0.8 + k[:, 1] * 0.040 * math.sin(x * 2 * math.pi) + n * 0.020 for x in t])
        p.append(Peca(fita(c, np.broadcast_to(n, c.shape), 0.045, 0.010), "e", "pano", plana=True, pesos="spine01", teto=160))
    c, cc = calca("a", (0.030, 0.060, 0.066, 0.050), 1.86, 1.86, 0.10, "pelo", costura=False, dobra=0.7)
    # rabinho e cesta de ovos na cintura
    c.append(pompom(nas_costas_de(Alvo(cc), 1.72, 0, 0.055)[0], 0.092, "k", "baixo", "root"))
    b0 = np.array([-0.330, -0.030, 1.640])
    trama_ = lambda q, n, t: (0.86 + 0.20 * np.sign(np.sin(np.arctan2(q[:, 0] - b0[0], q[:, 1] - b0[1]) * 14) * np.sin((q[:, 2] - b0[2]) * 190)))[:, None] * np.ones(3)  # noqa: E731
    k = dict(pesos="root")
    p += [Peca(torno([(0.060, -0.060), (0.082, -0.050), (0.098, 0.030), (0.104, 0.050), (0.096, 0.052), (0.086, 0.030), (0.001, 0.024)], 26, b0), "c", "fibra", trama=None, dobra=0, pinta=trama_, teto=700, quina=False, **k), Peca(tubo(curva([b0 + [0, -0.098, 0.045], b0 + [0, -0.075, 0.170], b0 + [0.010, 0, 0.215], b0 + [0, 0.075, 0.170], b0 + [0, 0.098, 0.045]], 22), 0.0095, 7), "c", "fibra", plana=True, teto=300, **k)]
    for i, (dx, dy, z) in enumerate(((0.0, -0.045, "o"), (0.040, 0.020, "g"), (-0.042, 0.015, "u"), (0.0, 0.055, "y"))):
        for e in _ovo(b0 + [dx, dy, 0.056], 0.036, z, "w", i):
            e.pesos = "root"
            p.append(e)
    p += correia(al, (-1.15, 1.80), (0.75, 2.46), "c", 0.030, classe="couro")
    # patas grandes e macias
    b = pe(0.050, 0.40, 0.050, 0.20)
    recorta(b, lambda v: v[:, 2] - 0.40)
    c.append(Peca(divide(b, 1), "d", "pano", "pes", "pelo", 0.3, teto=2000))
    ab = Alvo(b)
    for s in (1, -1):
        jt, tag = J["foot.L" if s > 0 else "foot.R"], "foot.L" if s > 0 else "foot.R"
        c.append(Peca(sola(contorno_do_pe(b, s, 0.004), -0.002, 0.030, 0.004), "s", "pano", "pes", plana=True, pesos=tag, teto=400))
        for i in range(3):
            y, n = ab.raio((jt[0] + s * 0.012 + (i - 1) * 0.044, -1.0, 0.115), (0, 1, 0))
            if y is not None:
                c.append(Peca(esfera(y, (0.0175, 0.010, 0.0175), 12, 8), "s", "pano", "pes", plana=True, pesos=tag, teto=140))
        c.append(Peca(canelado(suaviza(refaz(np.r_[[q for q in beiras(b) if q[:, 0].mean() * s > 0][0], [q for q in beiras(b) if q[:, 0].mean() * s > 0][0][:1]], 41)[:-1], 2, True), (0, 0, 1), 0.040, 1.04, 0.018, 40, 5), "w", "pano", "pes", "pelo", 0.2, pesos="lowerleg02.L" if s > 0 else "lowerleg02.R", teto=500))
    zs = "ygueo"
    return p + c + luvas("w", folga=0.014, classe="pano", trama="pelo") + orbita(6, lambda c, i: _ovo(c, 0.062 if i % 2 else 0.078, zs[i % 5], "w", i), 0.95, (1.2, 2.5), semente=2)


def _volta_do_punho(o, s):
    return max([q for q in beiras(o) if q[:, 0].mean() * s > 0.4], key=len)


@peca("chapeu-toca", {"a": ("Capuz", "#b79ae8"), "w": ("Dentro da orelha", "#ffc0d4"), "e": ("Laço", "#ff8ab0"), "f": ("Forro", "#fdf6f0")}, 768, **CAPUZ)
def chapeu_toca():
    out = capuz_vestido("a", "f", 0.052, 0.0, 0.0, "pelo", manto=False, beira=[(0, 0.022, 0.10)], rosto_=(0.155, 0.200), dobra=0.5)
    for s in (1, -1):
        dobrada = s < 0
        lin, den = [], []
        for t in np.linspace(0, 1, 16):
            w = 0.062 * math.sin(math.pi * (0.14 + 0.80 * t)) ** 0.75
            u = np.linspace(-1, 1, 11)
            y = 0.026 * (1 - u**2) * (1 - 0.3 * t)
            z, sai = 0.400 * t, 0.0
            if dobrada and t > 0.50:  # a ponta cai para a frente
                k = (t - 0.50) / 0.50
                z, sai = 0.200 + 0.085 * math.sin(k * 2.6), -0.150 * k
            q = np.c_[u * w, y + sai - 0.02 * t, np.full(11, z)]
            b = gira((0, 1, 0), s * 13)
            lin.append(q @ b.T + [s * 0.088, 0.020, 3.055])
            den.append((q * [0.62, 1, 1] - [0, 0.006 if not (dobrada and t > 0.5) else -0.004, 0]) @ b.T + [s * 0.088, 0.020, 3.055])
        o, d = folha_de(lin), folha_de(den[1:-1])
        espessa(o, 0.018, -1)
        out += [P(divide(para_fora(o), 1), "a", trama="pelo", dobra=0.2, teto=900), P(d, "w", trama="pelo", dobra=0, teto=300)]
    c = np.array([0.140, -0.080, 3.030])
    out += [P(esfera(c, 0.020, 12, 8), "e", plana=True, teto=140)]
    for s in (1, -1):
        t = np.linspace(0, 1, 10)
        q = np.array([c + np.array([0.75, 0.0, 0.66]) * s * 0.085 * math.sin(x * math.pi) ** 0.8 + np.array([-0.5, -0.4, 0.75]) * 0.034 * math.sin(x * 2 * math.pi) for x in t])
        out.append(P(fita(q, np.broadcast_to([0.3, -0.9, 0.3], q.shape), 0.042, 0.008), "e", plana=True, teto=160))
    return out


# ---------------------------------------------------------------- Festa junina
def _bandeirinha(p, d, fora, k, zona, grade=None, pesos=None, parte="cima"):
    """Uma bandeirinha com o rabo em V."""
    baixo = np.cross(d, fora)
    baixo *= 1 if baixo[2] < 0 else -1
    c = [(-0.5, 0), (0.5, 0), (0.5, 1.15), (0, 0.80), (-0.5, 1.15)]
    o = folha_de([np.array([p + d * k * x + baixo * k * y * t for x, y in c]) for t in (0.0, 1.0)])
    q = objeto([p + d * k * x + baixo * k * y + fora * 0.002 for x, y in c], [(0, 1, 2, 3), (0, 3, 4)], "b")
    bpy.data.objects.remove(o)
    return q


def _varal(pts, k, zonas, fio, parte="cima", grade=None, pesos=None, passo_=1.25):
    """Fio com bandeirinhas de várias cores."""
    c = curva(pts, 80)
    comp = np.linalg.norm(np.diff(c, axis=0), axis=1).sum()
    n = max(int(comp / (k * passo_)), 3)
    q = refaz(c, n + 1)
    d = np.gradient(q, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    por = {}
    m = q.mean(0)
    for i in range(n):
        x = (q[i] + q[i + 1]) / 2
        fora = x - m
        fora -= d[i] * (fora @ d[i])
        fora[2] = 0
        fora = fora / (np.linalg.norm(fora) + 1e-9) if np.linalg.norm(fora) > 0.01 else np.array([0, -1.0, 0])
        por.setdefault(zonas[i % len(zonas)], []).append(_bandeirinha(x, d[i], fora, k, None))
    ex = dict(parte=parte, plana=True, pesos=pesos, grade=grade, cobre=False)
    return [Peca(tubo(c, 0.0035, 5), fio, "pano", **ex, teto=400)] + [Peca(junta(v), z, "pano", **ex, teto=9999) for z, v in por.items()]


@peca("roupa-arraial", {"a": ("Xadrez", "#d8372f"), "b": ("Listras", "#23304a"), "r": ("Remendo", "#ffc92e"), "h": ("Camiseta", "#fbf3e2"), "e": ("Lenço", "#ffc92e"), "p": ("Pintinhas", "#d8372f"), "c": ("Calça", "#3f5f94"), "y": ("Bandeirinha amarela", "#ffc92e"), "u": ("Bandeirinha azul", "#3f8fe0"), "g": ("Bandeirinha verde", "#3faa5a"), "d": ("Couro", "#6b3f22"), "s": ("Sola", SOLA_), "l": ("Barbante", "#e8d8b0"), "m": ("Metal", "#e8b84a"), "v": ("Fogueira", "#ff8a2a")}, cano=0.46, **BARRA(1.80), cos=1.885, **{"aba": {"altura": 1.62, "dentro": False}})
def arraial():
    xad = lambda q, n, t: np.maximum.reduce([passo(0.16, 0.14, np.abs((t[:, 1] * 8) % 1 - 0.5)) * 0.55, passo(0.16, 0.14, np.abs((t[:, 0] * 8) % 1 - 0.5)) * 0.55, passo(0.030, 0.018, np.abs((t[:, 1] * 8 + 0.35) % 1 - 0.5)), passo(0.030, 0.018, np.abs((t[:, 0] * 8 + 0.35) % 1 - 0.5))])  # noqa: E731
    p, tr = camisa("a", manga=1.20, barra_=1.66, folga=0.036, sobra=0.10, gola=(2.45, 2.55), v=0.0, estampa=xad, zona2="b")
    o = copia(p[0].obj)
    al = Alvo(tr)
    for q in beiras(o):
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            k = Peca(canelado(q, J[f"upperarm01.{s}"] - J[f"lowerarm01.{s}"], 0.060, 1.10, 0.014, 48, 5), "a", trama="tela", dobra=0.5, estampa=xad, zona2="b", teto=600)
            p.append(k)
    p += colarinho(o, "a", 0.018) + carcela(al, 1.70, 2.44, "a", 0.042) + fecha_com(al, np.linspace(1.80, 2.38, 6), "m", 0, 0.0105)
    p[-1].classe = "metal"
    for x, z, g, w in ((0.150, 2.22, 0.12, 0.110), (-0.140, 1.93, -0.15, 0.095)):  # remendos costurados
        q = bolso(al, x, z, w, w, "r", gira_=g, bico=0.0)
        q[0].pesponto = [(0.010, 0.022)]
        q[0].estampa, q[0].zona2 = (lambda v, n, t: (np.hypot((v[:, 0] * 34) % 1 - 0.5, (v[:, 2] * 34) % 1 - 0.5) < 0.22).astype(float)), "p"
        p += q
    # lenço no pescoço
    p += cachecol(pescoco_livre(0.032), "e", 0.5, cauda=False, grosso=0.027) + laco(al, 0.0, 2.41, "e", 0.070, "cima", "spine01", 0.15)
    pinta_ = lambda q, n, t: (np.hypot((np.arctan2(q[:, 0], q[:, 1]) * 9) % 1 - 0.5, (q[:, 2] * 36) % 1 - 0.5) < 0.24).astype(float)  # noqa: E731
    p[-2].estampa, p[-2].zona2 = pinta_, "p"
    # varal de bandeirinhas de um ombro ao quadril
    Q = []
    for t in np.linspace(0, 1, 14):
        u = 0.95 - 1.75 * t
        z = 2.44 - 0.56 * t - 0.05 * math.sin(t * math.pi)
        w = np.array([math.sin(u), -math.cos(u), 0])
        x, n = al.raio(w * 1.2 + [0, 0.02, z], -w)
        if x is not None:
            Q.append(x + n * 0.022)
    p += _varal(Q, 0.062, ("y", "u", "g", "a"), "l", pesos=lambda co: C.pesos(co, 8, 0.03))
    c, cc = calca("c", (0.012, 0.030, 0.036, 0.040), 1.80, 1.885, 0.09)
    ac = Alvo(cc)
    c += cinta(ac, "d", "m", 1.85, 0.055)
    for x, z, w in ((0.150, 1.10, 0.115), (-0.165, 1.42, 0.100)):
        q = bolso(ac, x, z, w, w * 1.05, "r" if x > 0 else "a", bico=0.0, parte="baixo", gira_=0.1 * np.sign(x))
        if q:
            q[0].pesponto = [(0.010, 0.022)]
            if x < 0:
                q[0].estampa, q[0].zona2 = xad, "b"
            c += q
    for q in beiras(cc):  # barra dobrada
        if q[:, 2].mean() < 0.8:
            c.append(Peca(canelado(q, (0, 0, 1), 0.070, 1.06, 0.012, 48, 5), "c", trama="jeans", dobra=0.3, parte="baixo", teto=600))
    b = bota("d", "s", 0.46, cadarco="l", biqueira="d", salto=0.026)

    def balao(c, i):  # balõezinhos de papel, só de enfeite
        z1, z2 = (("y", "a"), ("u", "y"), ("g", "a"), ("a", "u"))[i % 4]
        k = 0.080 if i % 2 else 0.100
        a = np.arange(6) * math.pi / 3
        em = lambda r, h: np.asarray(c) + np.c_[np.sin(a) * r * k, np.cos(a) * r * k, np.full(6, h * k)]  # noqa: E731
        out = []
        for (r0, h0), (r1, h1), z in (((0.01, 1.35), (0.95, 0.35), z1), ((0.95, 0.35), (0.95, -0.25), z2), ((0.95, -0.25), (0.34, -1.10), z1)):
            q = aneis([em(r0, h0), em(r1, h1)])
            para_fora(q)
            for f in q.data.polygons:
                f.use_smooth = False
            out.append(Peca(q, z, "luz", plana=True, tom=np.full(len(q.data.vertices), 0.92), teto=60))
        return out + [Peca(torno([(0.010, 0), (0.016, 0.012), (0.001, 0.045)], 7, np.asarray(c) - [0, 0, k * 1.12]), "v", "luz", plana=True, teto=40)]

    return p + c + b + luvas("d", False) + orbita(6, balao, 0.98, (1.8, 2.8), semente=5)


@peca("chapeu-arraial", {"a": ("Palha", "#e6bd6a"), "b": ("Fita", "#d8372f"), "y": ("Bandeirinha amarela", "#ffc92e"), "u": ("Bandeirinha azul", "#3f8fe0"), "g": ("Bandeirinha verde", "#3faa5a"), "l": ("Barbante", "#e8d8b0"), "f": ("Flor", "#fbf3e2"), "m": ("Miolo", "#f0a63a")}, 768, **touca(2.875, (0.180, 0.202, 0.170)))
def chapeu_arraial():
    tranca = lambda q, no, t: (0.90 + 0.16 * np.sign(np.sin(np.arctan2(q[:, 0], -(q[:, 1] + 0.012)) * 90) * np.sin(np.hypot(np.hypot(q[:, 0], q[:, 1] + 0.012), (q[:, 2] - 2.85) * 1.2) * 420)))[:, None] * np.ones(3)  # noqa: E731
    o = copa(0.192, 0.215, 0.175, 2.872, e=0.52)
    p, a = contorno(0.192, 0.215, 2.872, seg=88)
    r = np.random.default_rng(7)
    fiapo = r.uniform(-0.012, 0.016, 88)
    b = aba(p, a, lambda a: 0.158 + fiapo, lambda a, t: 0.030 * t - 0.045 * np.sin(a) ** 2 * t**2 + 0.018 * np.sin(3 * a) * t, 8, 0.009)
    out = [P(o, "a", "fibra", pinta=tranca, dobra=0, teto=1500), P(b, "a", "fibra", pinta=tranca, dobra=0, beira=[(0, 0.006, -0.2)], teto=2600), P(volta(0.192, 0.215, 2.900, 0.048, 0.006), "b", trama="tela", dobra=0.2, teto=800)]
    ab = Alvo(b)
    # bandeirinhas penduradas na beira da aba
    Q = []
    for x in np.linspace(0, 2 * math.pi, 44):
        d = np.array([math.sin(x), -math.cos(x) * 1.06, 0])
        q, _ = ab.raio(np.array([0, -0.012, 3.4]) + d * 0.335, (0, 0, -1))
        Q.append((q if q is not None else np.array([0, -0.012, 2.84]) + d * 0.335) + [0, 0, 0.004])
    out += [_de(x, "cabeca", "head") for x in _varal(Q, 0.040, ("y", "u", "g", "b"), "l", "cabeca", passo_=1.35)]
    c = np.array([0.140, -0.170, 2.915])
    for dx, dy, dz, k in ((0, 0, 0, 0.046), (0.036, 0.040, 0.012, 0.036), (-0.048, -0.022, 0.006, 0.034)):
        out += [_de(x, "cabeca", "head") for x in flor(c + [dx, dy, dz], np.array([0.6, -0.72, 0.35]), k, "f", "m", 7)]
    return out


# ---------------------------------------------------------------- Folclore: quem doma os ventos
def _redemoinho(q, z0, z1):
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02))
    f = np.sin(a * 2 - 14 * (q[:, 2] - z0) + 0.8 * np.sin(q[:, 2] * 9))
    return passo(0.16, 0.05, np.abs(f)) * passo(z1, z0 + 0.4 * (z1 - z0), q[:, 2])


def fita_de_vento(c, r, h, voltas, zona="n", semente=0, larg=0.030):
    """Uma espiral de vento, translúcida."""
    t = np.linspace(0, 1, 70)
    g = t * voltas * 2 * math.pi + semente
    k = r * (0.35 + 0.65 * t)
    q = np.asarray(c, float) + np.c_[np.sin(g) * k, np.cos(g) * k, h * (t - 0.5)]
    n = np.c_[np.sin(g), np.cos(g), 0.3 * np.ones(70)]
    return Peca(fita(q, n, larg * np.sin(t * math.pi) ** 0.7 + 0.001, 0.003), zona, "vidro", plana=True, tom=lambda co: np.full(len(co), 0.55), teto=400)


@peca("roupa-ventos", {"a": ("Manto", "#a3301f"), "l": ("Folhas", "#5f8a35"), "k": ("Folhas claras", "#a8c04a"), "o": ("Folhas de outono", "#d9822a"), "n": ("Vento", "#d8f4ea"), "h": ("Túnica", "#e8d8b0"), "b": ("Trançado", "#8a5a2a"), "f": ("Forro", "#5a1f16"), "c": ("Calça", "#5a4a32"), "d": ("Cipó e couro", "#4a3220"), "g": ("Garrafa", "#9ff0dc"), "v": ("Vidro", "#e0f4f0"), "s": ("Sola", SOLA_), "m": ("Metal", "#c98a4a")}, cano=0.44, **BARRA(1.80), cos=1.88, **SOBRE)
def ventos():
    p, tr = camisa("h", manga=0.90, barra_=1.76, folga=0.024, sobra=0.08, gola=(2.42, 2.54), v=0.10, estampa=lambda q, n, t: _marajoara(q, 1.90), zona2="b")
    al = Alvo(tr)
    # manto que gira: um pano só, preso num ombro, com o redemoinho bordado
    m = mantelete(0.50, 0.058, "a", beira=[(0.006, 0.018, 0, 1)], zona2="k", forro="f", corte=lambda a: 0.82 + 0.30 * np.clip(np.sin(a + 0.4), 0, 1), sobre=p[0].obj, manga=1.1, estampa=lambda q, n, t: _redemoinho(q, 1.9, 2.6))
    p += m
    am = Alvo(m[0].obj, tr)
    P_, N, F = nos_ombros(am, (0.13, 0.17, 0.215, 0.26, 0.305), (20, 24, 28, 32, 36))
    r = np.random.default_rng(4)
    qual = r.integers(0, 5, len(P_))
    for i, z in ((0, "l"), (1, "k"), (2, "o")):
        s = (qual == i) | ((qual == i + 3) & (i < 2))
        p.append(serie(P_[s] + N[s] * 0.014, N[s], F[s], 0.120, 0.058, z, levanta=0.40, forma={"curva_": -0.25, "cava": 0.35}, treme=0.25, semente=3 + i))
    # saia de folhas em camadas, com o pano por baixo
    base = saia(al, 1.86, 1.12, 0.16, 14, 5, 6, 0.020, vao=0.40, zona="a", forro="f", beira=[(0.006, 0.018, 0, 1)], zona2="k", corte=rasgado(0.90, 0.10, 6), estampa=lambda q, n, t: _redemoinho(q, 1.12, 1.80))
    p += base
    ab = Alvo(base[0].obj)
    for i, (z, comp, zona) in enumerate(((1.62, 0.22, "o"), (1.72, 0.22, "l"), (1.82, 0.20, "k"))):
        P_, N = pontos_em_volta(ab, z, 19, 0.45, 2 * math.pi - 0.45)
        p.append(serie(P_ + N * (0.010 + 0.010 * i), N, (0.25, 0, -1), comp, 0.085, zona, levanta=0.22, treme=0.14, grade=base[0].grade, forma={"curva_": -0.12, "cava": 0.35}, semente=8 + i))
    p += _cipo(al, "d") + cinta(al, "d", None, 1.865, 0.060, "cima", fivela_=False)
    # a garrafa com o vento preso
    c = no_peito_de(al, 1.80, -0.215, 0.055)[0]
    k = dict(plana=True, pesos="root")
    p += [Peca(torno([(0.001, -0.075), (0.036, -0.072), (0.042, -0.040), (0.040, 0.015), (0.016, 0.045), (0.015, 0.075), (0.019, 0.080)], 18, c, None, False), "v", "vidro", **k, tom=lambda co: np.full(len(co), 0.26), teto=400), Peca(torno([(0.014, 0.070), (0.017, 0.100), (0.001, 0.104)], 10, c), "d", "couro", **k, teto=80)]
    t = np.linspace(0, 1, 44)
    p.append(Peca(tubo(c + np.c_[np.sin(t * 19) * 0.028 * (0.35 + 0.65 * t), np.cos(t * 19) * 0.028 * (0.35 + 0.65 * t), -0.060 + 0.090 * t], 0.0055, 6), "g", "luz", **k, teto=500))
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.20), (1.5, 0.24), (1.6, 0.90), (0, 0.98)]), "d", "couro", off=0.012, esp=0.012, passo=0.014, trama="madeira")
        a_, b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
        Q = [Alvo(p[-1].obj).perto(a_ + (b_ - a_) * 0.24 + v) for v in _roda(b_ - a_, 0.10, 12)]
        p.append(serie([q for q, _ in Q], [n for _, n in Q], a_ - b_, 0.085, 0.040, "l" if s > 0 else "o", levanta=0.45, treme=0.2, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", forma={"curva_": -0.2, "cava": 0.35}))
    q_, _ = calca("c", (0.012, 0.032, 0.036, 0.034), 1.80, 1.88, 0.09, "sarja")
    recorta(q_[0].obj, lambda q: 0.50 + 0.03 * np.sin(np.arctan2(np.abs(q[:, 0]) - 0.155, q[:, 1]) * 7) - q[:, 2])
    b = bota("d", "s", 0.44, trama="madeira", fivelas=(0.33,))

    def sopro(c, i):
        x = [fita_de_vento(c, 0.075, 0.20, 2.2, "n", i)]
        n = np.random.default_rng(i).normal(0, 1, (3, 3))
        x.append(serie(np.asarray(c) + n * 0.045, [(0, -1, 0.2)] * 3, n + [0, 0, 1], 0.070, 0.036, "lko"[i % 3], levanta=0.4, forma={"curva_": -0.25, "cava": 0.35}))
        return x

    return p + q_ + b + luvas("d", False) + orbita(7, sopro, 0.92, (1.0, 2.6), 0.10, semente=9)


def _marajoara(q, z0):
    """Faixa geométrica de cerâmica: degraus e espirais quadradas."""
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.24, (q[:, 2] - z0) / 0.050
    u = (a / 0.075) % 1
    esp = np.zeros(len(q))
    for k, (x0, x1, y0, y1) in enumerate(((0.08, 0.92, 0.82, 0.98), (0.76, 0.92, -0.70, 0.98), (0.24, 0.92, -0.86, -0.70), (0.24, 0.40, -0.86, 0.50), (0.24, 0.62, 0.34, 0.50))):
        esp = np.maximum(esp, ((u > x0) & (u < x1) & (z > y0) & (z < y1)).astype(float))
    return np.maximum(esp, passo(0.10, 0.06, np.abs(np.abs(z) - 1.28)))


@peca("chapeu-ventos", {"a": ("Gorro", "#c8281f"), "n": ("Vento", "#d8f4ea"), "l": ("Folhas", "#5f8a35"), "o": ("Folhas de outono", "#d9822a"), "b": ("Barra", "#8a5a2a")}, 512, **touca(2.875, (0.178, 0.200, 0.205)))
def chapeu_ventos():
    """Gorro vermelho que a ventania estica e enrola."""
    a_ = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    t = np.linspace(0, 1, 34)
    g = np.linspace(0, 6.2, 12)
    ponta = [np.array([0.0, 0.140, 3.200]) + np.array([math.sin(x) * 0.060 * (1 - 0.6 * i / 11), 0.030 * i / 11 * 2.4 - math.cos(x) * 0.055 * (1 - 0.6 * i / 11) + 0.055, 0.022 * i]) for i, x in enumerate(g)]
    eixo = curva([(0, -0.012, 2.868), (0, 0.000, 3.00), (0.0, 0.060, 3.12), *ponta], 34)
    r = np.interp(t, (0, 0.16, 0.36, 0.70, 1), (1, 0.93, 0.52, 0.20, 0.03))
    lin = []
    x = np.array([1.0, 0, 0])
    for c, k, d in zip(eixo, r, np.gradient(eixo, axis=0)):
        d = d / np.linalg.norm(d)
        x = x - d * (x @ d)
        x /= np.linalg.norm(x)
        lin.append(c + np.outer(np.sin(a_) * 0.194 * k, x) - np.outer(np.cos(a_) * 0.217 * k, np.cross(d, x)))
    o = para_fora(aneis(lin, True))
    out = [P(divide(o, 1), "a", trama="tela", dobra=0.9, teto=2800), P(volta(0.194, 0.217, 2.882, 0.054, 0.010, tomba=0.006, gordo=0.006), "b", "couro", trama="couro", dobra=0.2, pesponto=[(0.008, 0.012)], teto=900)]
    for i in range(3):
        k = fita_de_vento((0, 0.035, 3.05 + 0.05 * i), 0.250 + 0.04 * i, 0.20, 1.15, "n", i * 2.1, 0.034)
        out.append(_de(k, "cabeca", "head"))
    q = np.array([0.150, -0.150, 2.900])
    for z, d in (("l", [(0.6, 0.1, 1.0), (1.0, 0.4, 0.2)]), ("o", [(0.1, -0.2, 1.0)])):
        out.append(P(serie([q] * len(d), [(0.65, -0.7, 0.2)] * len(d), d, 0.115, 0.052, z, levanta=0.25, treme=0, forma={"curva_": -0.2, "cava": 0.35}).obj, z, plana=True, teto=200))
    return out


# ---------------------------------------------------------------- Dia das Crianças: herói de papelão
CX = dict(trama=None, dobra=0.0)


def _onda_do_papelao(q, n, t):
    """Papelão: fibra, manchas e o canelado que aparece de leve."""
    v = 0.96 + 0.05 * ruido(q, 34, 3) + 0.05 * ruido(q, 6, 2) + 0.018 * np.sin(q[:, 2] * 620)
    return v[:, None] * np.ones(3)


def _giz(desenho):
    """Desenho torto, de linha, como feito à mão. `desenho`: traços em (x, z); `f`: de frente ou de trás."""

    def f(q, n, t, larg=0.0062):
        x, z = q[:, 0] + 0.004 * ruido(q, 26, 2), q[:, 2] + 0.004 * ruido(q + 5, 26, 2)
        out = np.zeros(len(q))
        for a, b in ((p, r) for tr in desenho for p, r in zip(tr, tr[1:])):
            v = np.array(b, float) - a
            k = np.clip(((x - a[0]) * v[0] + (z - a[1]) * v[1]) / (v @ v + 1e-9), 0, 1)
            out = np.maximum(out, passo(larg, larg * 0.55, np.hypot(x - a[0] - k * v[0], z - a[1] - k * v[1])))
        return out * (0.75 + 0.25 * (ruido(q, 60, 2) > -0.25))

    return f


def _circulo(cx, cz, r, n=18, a0=0.0):
    return [(cx + math.sin(a) * r, cz + math.cos(a) * r) for a in np.linspace(a0, a0 + 2 * math.pi, n)]


@peca("roupa-papelao", {"p": ("Papelão", "#c9985a"), "k": ("Papelão claro", "#e0b67a"), "g": ("Canetinha", "#2f5fd8"), "r": ("Giz de cera", "#e2443a"), "w": ("Fita", "#efe8d8"), "a": ("Blusa", "#4a9ae0"), "h": ("Listras", "#fbf7ee"), "e": ("Capa de toalha", "#e2443a"), "c": ("Calça", "#3a4a6a"), "d": ("Tênis", "#fbf7ee"), "l": ("Cadarço", "#ffc92e"), "s": ("Sola", "#e2443a"), "t": ("Entressola", "#fbf7ee"), "y": ("Estrela", "#ffc92e")}, 1024, cano=0.29, **BARRA(1.93), cos=1.885, **SOBRE)
def papelao():
    lis = lambda q, n, t: passo(-0.05, 0.05, np.sin(np.where(np.abs(q[:, 0]) > 0.30, longe_no_braco(q) * 26, q[:, 2] * 88)))  # noqa: E731
    p, tr = camisa("a", manga=1.94, barra_=1.76, folga=0.024, sobra=0.07, gola=(2.47, 2.555), estampa=lis, zona2="h", costura=False)
    p += gola_careca(copia(p[0].obj), "h")
    al = Alvo(tr)
    # o peitoral é uma caixa aberta em cima e embaixo, com cantos amassados
    a = np.linspace(0, 2 * math.pi, 80, endpoint=False)
    q4 = lambda x, e=0.34: np.sign(x) * np.abs(x) ** e  # noqa: E731
    lin = [np.c_[q4(np.sin(a)) * w, 0.000 - q4(np.cos(a)) * d, np.full(80, z)] for z, w, d in ((1.905, 0.262, 0.262), (2.00, 0.264, 0.266), (2.20, 0.266, 0.268), (2.40, 0.262, 0.262), (2.43, 0.258, 0.256))]
    o = virada(aneis(lin), (0, 0.02, 2.2))
    estrela = [(math.sin(x) * k * 0.095 + 0.0, 2.245 + math.cos(x) * k * 0.095) for x, k in zip(np.linspace(0, 2 * math.pi, 11), [1, 0.45] * 6)]
    des = _giz([estrela, [(-0.19, 2.06), (-0.13, 2.09), (-0.07, 2.06), (-0.01, 2.09), (0.05, 2.06), (0.11, 2.09), (0.18, 2.06)], [(0.17, 2.36), (0.21, 2.32), (0.17, 2.28)], [(-0.21, 2.36), (-0.17, 2.32), (-0.21, 2.28)], [(-0.16, 1.97), (0.16, 1.97)]])
    espessa(o, 0.014, -1)
    co = pontos(o)
    move(o, co + np.c_[0.006 * ruido(co, 7, 1), 0.006 * ruido(co + 3, 7, 1), 0 * co[:, 0]])
    from skins_criaturas import _peso_tronco

    caixa_ = Peca(o, "p", "fibra", pinta=_onda_do_papelao, estampa=lambda q, n, t: des(q, n, t) * (q[:, 1] < 0), zona2="g", beira=[(0, 0.006, 0.12)], pesos=_peso_tronco, teto=1500, **CX)
    p = por_baixo(p[:1], [caixa_], 0.3) + p[1:] + [caixa_]
    ac = Alvo(o)
    q, n = no_peito_de(ac, 2.245, 0, 0.004)
    # fita adesiva segurando a caixa, alças e um "botão" de tampinha
    for x, z, g, w, h in ((0.215, 2.19, 78, 0.150, 0.042), (-0.215, 1.99, 95, 0.130, 0.040), (0.10, 1.945, 6, 0.160, 0.040)):
        v, m = no_peito_de(ac, z, x, 0.003)
        p.append(Peca(caixa(v, (w, h, 0.003), para(m) @ gira((0, 0, 1), g), 0.001, 1), "w", "fibra", plana=True, pesos=_peso_tronco, teto=40))
    for s in (1, -1):
        c = curva([no_peito_de(ac, 2.40, s * 0.135, 0.010)[0], (s * 0.140, -0.130, 2.505), (s * 0.145, 0.0, 2.560), (s * 0.140, 0.130, 2.520), nas_costas_de(ac, 2.40, s * 0.135, 0.010)[0]], 22)
        n_ = c - [0, 0.0, 2.40]
        p.append(Peca(fita(c, n_ / np.linalg.norm(n_, axis=1, keepdims=True), 0.056, 0.004), "w", "fibra", plana=True, pesos="spine01", teto=160))
        # ombreiras, braços e joelhos: rolos e meias caixas
        t = "L" if s > 0 else "R"
        e = ombro(s, 0.150)
        for i, (v, off) in enumerate(((0.55, 0.050), (0.05, 0.036))):
            k = _faz(e, e.projeta, [(u * s, w) for u, w in ((-0.75, v - 0.42), (0.75, v - 0.42), (0.80, v + 0.30), (-0.80, v + 0.30))][:: s], (0.150, 0.150), "p" if i else "k", "fibra", "cima", 0, None, pesos=peso_ombro(s), off=off, esp=0.012, passo=0.018, alisa_=0, trama=None)
            for x in k:
                x.pinta, x.dobra = _onda_do_papelao, 0.0
                x.beira = [(0, 0.006, 0.12)]
                if i == 0:
                    x.estampa, x.zona2 = (lambda q, n, tt: passo(0.10, 0.06, np.abs(np.sin(q[:, 1] * 34 + q[:, 2] * 20)))), "r"
            p += k
        for A, B, r0, r1, f0, f1, par, nome in ((f"lowerarm01.{t}", f"wrist.{t}", 0.088, 0.078, 0.16, 0.88, "cima", f"lowerarm01.{t}"), (f"lowerleg01.{t}", f"foot.{t}", 0.118, 0.098, 0.18, 0.66, "baixo", f"lowerleg01.{t}")):
            a_, b_ = J[A], J[B]
            L_ = np.linalg.norm(b_ - a_)
            o = torno([(r0, f0 * L_), ((r0 + r1) / 2, (f0 + f1) / 2 * L_), (r1, f1 * L_)], 26, a_ + ([0, 0.010, 0] if par == "baixo" else [0, 0, 0]), b_ - a_, True)
            divide(o, 1)
            espessa(o, 0.012, -1)
            eixo = (b_ - a_) / L_
            anel_ = lambda q, n, tt, a_=a_, eixo=eixo, L_=L_: np.maximum(passo(0.05, 0.03, np.abs(((q - a_) @ eixo) / L_ - 0.30)), passo(0.05, 0.03, np.abs(((q - a_) @ eixo) / L_ - (0.76 if L_ < 0.5 else 0.56)))) * (0.7 + 0.3 * (ruido(q, 60, 2) > -0.2))  # noqa: E731
            p.append(Peca(o, "k", "fibra", par, None, 0.0, pinta=_onda_do_papelao, estampa=anel_, zona2="r" if par == "cima" else "g", beira=[(0, 0.006, 0.12)], pesos=nome, teto=900))
    p.append(Peca(torno([(0.034, 0), (0.036, 0.008), (0.030, 0.014), (0.001, 0.015)], 22, *no_peito_de(ac, 2.00, 0.150, 0.0)), "y", "placa", plana=True, pesos=_peso_tronco, teto=200))
    # capa de toalha, presa com prendedor
    p += capa(2.50, 0.86, 0.190, 0.42, "e", "e", K=7, topo=ac, trama="trico", estampa=lambda q, n, t: passo(0.012, 0.009, np.abs(q[:, 2] - 1.02)) + passo(0.012, 0.009, np.abs(q[:, 2] - 0.97)), zona2="w", beira=[(0, 0.006, -0.2)])
    c, cc = calca("c", (0.012, 0.028, 0.032, 0.026), 1.93, 1.885, 0.08)
    ap = Alvo(cc)
    for s in (1, -1):
        c.append(Peca(torno([(0.060, 0), (0.066, 0.008), (0.056, 0.016), (0.001, 0.018)], 8, *ap.raio((s * 0.150, -1.0, J["lowerleg01.L"][2] + 0.02), (0, 1, 0))), "p", "fibra", "baixo", plana=True, pesos="lowerleg01.L" if s > 0 else "lowerleg01.R", teto=120))

    def aviao(c, i):
        k, b = 0.105 if i % 2 else 0.130, gira((0, 0, 1), 50 * i) @ gira((1, 0, 0), 12)
        em = lambda *q: np.asarray(c) + np.array(q) * k @ b.T  # noqa: E731
        v = [em(0, -1.1, 0), em(-0.62, 0.72, 0.10), em(-0.06, 0.72, 0.02), em(0, 0.72, -0.28), em(0.06, 0.72, 0.02), em(0.62, 0.72, 0.10)]
        o = objeto(v, [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4)], "aviao")
        for f in o.data.polygons:
            f.use_smooth = False
        espessa(o, 0.003, 0)
        return [Peca(o, "wky"[i % 3], "fibra", plana=True, teto=60)]

    return p + c + tenis("d", "r", "s", "a") + orbita(6, aviao, 1.0, (1.5, 2.7), 0.09, semente=3)


@peca("chapeu-papelao", {"p": ("Papelão", "#c9985a"), "k": ("Papelão claro", "#e0b67a"), "g": ("Canetinha", "#2f5fd8"), "r": ("Giz de cera", "#e2443a"), "w": ("Fita", "#efe8d8"), "y": ("Pluma de papel", "#ffc92e")}, 1024, **touca(2.62, (0.186, 0.210, 0.205), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_papelao():
    """Elmo de caixa: janela recortada, abas em cima e pluma de papel crepom."""
    a = np.linspace(0, 2 * math.pi, 96, endpoint=False)
    q4 = lambda x: np.sign(x) * np.abs(x) ** 0.30  # noqa: E731
    lin = [np.c_[q4(np.sin(a)) * w, -0.012 - q4(np.cos(a)) * d, np.full(96, z)] for z, w, d in ((2.575, 0.218, 0.232), (2.70, 0.220, 0.234), (2.85, 0.221, 0.235), (3.010, 0.220, 0.234))]
    o = virada(aneis(lin), (0, 0, 2.8))
    divide(o, 1, True)
    recorta(o, lambda q: np.where(q[:, 1] < -0.1, np.minimum(0.142 - np.abs(q[:, 0]) - 0.02 * np.clip(2.74 - q[:, 2], 0, 1), np.minimum(q[:, 2] - 2.655, 2.875 - q[:, 2])), -1.0))
    des = _giz([[(-0.17, 2.915), (-0.10, 2.955), (-0.03, 2.915), (0.03, 2.955), (0.10, 2.915), (0.17, 2.955)], [(-0.19, 2.62), (0.19, 2.62)]])
    lado_ = _giz([_circulo(-0.012, 2.83, 0.070), [(-0.07, 2.70), (0.05, 2.70)], [(-0.012, 2.90), (-0.012, 2.76)], [(-0.082, 2.83), (0.058, 2.83)]])
    est = lambda q, n, t: np.maximum(des(q, n, t) * (q[:, 1] < -0.1), lado_(np.c_[q[:, 1], q[:, 0], q[:, 2]], n, t) * (np.abs(q[:, 0]) > 0.16) * (np.abs(q[:, 1]) < 0.18))  # noqa: E731
    espessa(o, 0.014, -1)
    out = [P(o, "p", "fibra", pinta=_onda_do_papelao, estampa=est, zona2="g", beira=[(0, 0.006, 0.12)], forro="k", teto=2200, **CX)]
    # as quatro abas da caixa, abertas em cima
    for i, (c, d, u, w) in enumerate((((0, -0.246, 3.010), (0, -0.30, 1.0), (1, 0, 0), 0.40), ((0, 0.222, 3.010), (0, 0.55, 0.9), (-1, 0, 0), 0.40), ((0.220, -0.012, 3.010), (0.75, 0, 0.75), (0, 1, 0), 0.42), ((-0.220, -0.012, 3.010), (-0.55, 0, 0.9), (0, -1, 0), 0.42))):
        d, u, c = np.array(d, float) / np.linalg.norm(d), np.array(u, float), np.array(c, float)
        h = 0.150
        q = folha_de([np.array([c + d * h * t + u * w * x * (1 - 0.05 * t) for x in np.linspace(-0.5, 0.5, 7)]) for t in np.linspace(0, 1, 4)])
        espessa(q, 0.012, 0)
        out.append(P(q, "k", "fibra", pinta=_onda_do_papelao, beira=[(0, 0.006, 0.12)], teto=200, **CX))
    tampo = folha_de([np.array([(x, y, 3.004) for x in np.linspace(-0.215, 0.215, 5)]) for y in np.linspace(-0.240, 0.216, 5)])
    out.append(P(tampo, "p", "fibra", plana=True, teto=60))
    for c, g, w, n in (((0.150, -0.252, 2.905), 25, 0.110, (0, -1, 0)), ((-0.237, -0.060, 2.66), 80, 0.120, (-1, 0, 0)), ((0.0, -0.252, 2.605), 0, 0.140, (0, -1, 0))):
        out.append(P(caixa(c, (w, 0.040, 0.003), para(n) @ gira((0, 0, 1), g), 0.001, 1), "w", "fibra", plana=True, teto=40))
    # pluma: tiras de papel crepom
    r = np.random.default_rng(2)
    for i in range(13):
        s = r.uniform(-1, 1)
        pts = [(s * 0.020, 0.0, 3.005), (s * 0.05, 0.05, 3.20), (s * 0.10, 0.17, 3.27 - 0.02 * abs(s)), (s * 0.16, 0.31, 3.14 - 0.10 * r.uniform())]
        c = curva(pts, 18)
        out.append(Peca(fita(c, np.broadcast_to([s * 0.3, -0.5, 1.0], c.shape), 0.030 * np.linspace(0.7, 1, 18), 0.003), "y" if i % 3 else "r", "pano", "cabeca", plana=True, grade=Corda(pts, "head", f"tira{i % 4}", 3) if i < 4 else None, pesos=None if i < 4 else "head", teto=80))
    return out


@peca("mao-papelao", {"p": ("Papelão", "#c9985a"), "k": ("Papelão claro", "#e0b67a"), "g": ("Canetinha", "#2f5fd8"), "w": ("Fita", "#efe8d8"), "r": ("Giz de cera", "#e2443a")}, 256, **arma("lamina", pontas=[(0, 0, 1.12), (0, 0, -0.16)], fio=[[0.3, 0.05], [1.10, 0.0]]))
def mao_papelao():
    def chapa(c, x, zona, **k):
        q = np.array(c, float)
        o = para_fora(aneis([np.c_[np.full(len(q), h), q] for h in (x - 0.007, x + 0.007)], True))
        edita(o, lambda bm: bmesh.ops.holes_fill(bm, edges=bm.edges))
        return M(o, zona, "fibra", teto=200, **k)

    lam = [(0.055, 0.06), (0.058, 0.92), (0.045, 0.99), (0.0, 1.12), (-0.045, 0.99), (-0.058, 0.92), (-0.055, 0.06)]
    out = [chapa(lam, 0.0, "p"), chapa([(0.150, 0.045), (0.155, 0.095), (0.0, 0.110), (-0.155, 0.095), (-0.150, 0.045)], 0.012, "k"), chapa([(0.150, 0.045), (0.155, 0.095), (0.0, 0.110), (-0.155, 0.095), (-0.150, 0.045)], -0.012, "k"), M(tubo([(0, 0, -0.150), (0, 0, 0.070)], 0.0200, 14), "p", "fibra", teto=160)]
    out += [M(torno([(0.0215, h - 0.018), (0.0225, h), (0.0215, h + 0.018)], 16, abre=True), "w", "fibra", teto=100) for h in (-0.110, -0.040, 0.030)] + [M(caixa((sx * 0.0085, 0, 0.56), (0.002, 0.120, 0.045), gira((1, 0, 0), 14), 0), "w", "fibra", teto=20) for sx in (1, -1)]
    r = np.random.default_rng(3)
    for sx in (1, -1):  # riscos de canetinha
        z = np.linspace(0.16, 1.00, 15)
        out.append(M(tubo(np.c_[np.full(15, sx * 0.0078), 0.016 * np.sign(np.sin(np.arange(15) * math.pi / 1.0 + 0.5)) * (np.arange(15) % 2) + r.normal(0, 0.003, 15), z], 0.0032, 4), "g", "placa", teto=200))
        out.append(M(tubo([(sx * 0.0195, -0.10, 0.070), (sx * 0.0195, 0.10, 0.074)], 0.0036, 4), "r", "placa", teto=20))
    return out


# ---------------------------------------------------------------- Halloween
def abobora(c, r, zona="o", cabo_="t", luz_="g", rosto_=True, gomos=9, semente=1, giro=0.0, **k):
    """Abóbora com cara recortada e luz por dentro. `c`: o centro."""
    c = np.asarray(c, float)
    b = gira((0, 0, 1), giro)
    o = esfera((0, 0, 0), 1.0, 54, 26)
    co = pontos(o)
    a = np.arctan2(co[:, 0], -co[:, 1])
    rr = np.hypot(co[:, 0], co[:, 1])
    f = 1 - 0.13 * np.abs(np.cos(a * gomos / 2)) ** 6 * rr
    co = co * np.c_[f, f, 0.80 * np.ones(len(co))]
    co[:, 2] -= 0.17 * np.exp(-((rr / 0.24) ** 2)) * np.sign(co[:, 2])
    move(o, co * r @ b.T + c)
    ex = dict(plana=True) | k
    out = []
    if rosto_:
        em = lambda q: ((q - c) @ b) / r  # noqa: E731

        def cara(q):
            p = em(q)
            x, z = np.abs(p[:, 0]), p[:, 2]
            olho = np.minimum(np.minimum(z - 0.08, 0.40 - z + 0.0) - 0.0, 0.19 - np.abs(x - 0.34) - 0.45 * np.clip(z - 0.08, 0, 1))
            boca = np.minimum(0.62 - x, np.minimum(z + 0.40 - 0.42 * x**2 - 0.0, -0.10 + 0.22 * x**2 - z + 0.0))
            dente = np.where((np.abs(x - 0.20) < 0.075) & (z > -0.24), -1, 1) * np.where((np.abs(p[:, 0] - 0.02) < 0.085) & (z < -0.28), -1, 1)
            return np.where(p[:, 1] < 0, np.maximum(olho, np.where(dente > 0, boca, -1)), -1.0)

        recorta(o, cara)
        out.append(Peca(esfera(c, (r * 0.80, r * 0.80, r * 0.62), 18, 12), luz_, "luz", **ex, teto=400))
    out.append(Peca(o, zona, "placa", **ex, tom=lambda co: 0.80 + 0.26 * np.clip(((co - c) @ [0, 0, 1.0]) / r, -0.6, 1), teto=2200, forro=luz_ if rosto_ else None))
    t = np.linspace(0, 1, 9)
    out.append(Peca(tubo(c + np.c_[r * 0.16 * t**2, 0.05 * r * t, r * (0.58 + 0.42 * t)], r * (0.115 - 0.045 * t), 7), cabo_, "couro", **ex, teto=120))
    return out


def _fantasminha(c, r, zona="w", olho="e"):
    c = np.asarray(c, float)
    a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
    lin = []
    for t in np.linspace(0, 1, 12):
        k = r * (math.sin(min(t * 2.2, 1) * math.pi / 2) * (1 + 0.16 * max(t - 0.5, 0)))
        lin.append(c + np.c_[np.sin(a) * k, np.cos(a) * k * 0.86, np.full(28, r * (1.05 - 2.1 * t)) - r * 0.20 * np.sin(a * 4) * (t > 0.9)])
    o = para_fora(aneis(lin, True))
    f = lambda x, z: Alvo(o).raio(c + [x * r, -r * 3, z * r], (0, 1, 0))  # noqa: E731
    out = [Peca(o, zona, "luz", plana=True, tom=lambda co: 0.80 + 0.22 * np.clip((co[:, 2] - c[2]) / r, -1, 1), teto=500)]
    for x, z, w, h in ((-0.34, 0.36, 0.13, 0.19), (0.34, 0.36, 0.13, 0.19), (0.0, 0.0, 0.11, 0.15)):
        q, n = f(x, z)
        out.append(Peca(esfera(q, (r * w, r * 0.05, r * h), 12, 8), olho, "placa", plana=True, teto=100))
    return out


@peca("roupa-lanterna", {"a": ("Casaca", "#3a1f5a"), "b": ("Filetes", "#ff8a2a"), "f": ("Forro", "#ff8a2a"), "h": ("Colete", "#1f1a2a"), "k": ("Camisa", "#efe6d8"), "o": ("Abóbora", "#ff7f1f"), "g": ("Luz", "#ffd23a"), "t": ("Cabinho", "#4f7a2a"), "w": ("Fantasminhas", "#e6f0ff"), "e": ("Olhos", "#1a1424"), "c": ("Calça", "#1f1a2a"), "d": ("Couro", "#2a1a24"), "s": ("Sola", "#0f0a12"), "m": ("Metal", "#c9a24a")}, cano=0.68, **FARDA)
def lanterna_():
    fio_ = [(0.005, 0.014, 0, 1)]
    morc = lambda q, n, t: _morcegos(q)  # noqa: E731
    j, t, m = casaca("a", "b", "f", 0.095, 0.40, gola="pe", alto=0.145, galao=fio_, vao=0.55, larg_=0.19, pregas=6, corte=rasgado(0.88, 0.12, 5), canhao="f")
    next(q for q in j if q.grade is not None).estampa = morc
    al = Alvo(t)
    lis = lambda q, n, t: passo(0.0065, 0.005, np.abs((q[:, 0] + 0.5) % 0.030 - 0.015))  # noqa: E731
    v, av = debaixo("h", j, 0.20, None, 0.024, 1.78, 0.2, "tela", estampa=lis, zona2="b")
    b, ab = debaixo("k", j + v, 0.02, "alta", 0.012, 1.82, 0.3)
    j += fecha_com(av, np.linspace(1.89, 2.19, 5), "o", 0, 0.0125)
    q, n = no_peito_de(ab, 2.40, 0, 0.044)
    j += laco(ab, 0, 2.415, "b", 0.095, "cima", "spine01", 0.13)
    for x in abobora(q, 0.040, giro=0, rosto_=False):
        x.pesos = "spine01"
        j.append(x)
    for s in (1, -1):  # uma abóbora acesa em cada ombro
        e, w = ombro(s, 0.146), peso_ombro(s)
        a, k = e.raio(e.projeta(0.05 * s, 0.50)[0], 0)
        for x in abobora(a + k * 0.052 + [0, 0, 0.012], 0.088 if s > 0 else 0.074, giro=s * -38):
            x.pesos = w
            j.append(x)
        P_ = [e.raio(e.projeta(math.sin(u) * 0.75 * s, 0.50 + math.cos(u) * 0.62)[0], 0) for u in np.linspace(0, 2 * math.pi, 11, endpoint=False)]
        j.append(serie([p for p, _ in P_], [m_ for _, m_ in P_], [p - a for p, _ in P_], 0.082, 0.050, "t", levanta=0.18, treme=0.12, pesos=w, forma={"curva_": -0.2, "cava": 0.3}))
    ac = Alvo(v[0].obj, t)
    j += cinta(ac, "d", "m", 1.855, 0.075, "cima") + bolsa(ac, 1.10, 1.82, 0.095, 0.110, zona="d", parte="cima")
    c, _ = calca("c", (0.010, 0.016, 0.018, 0.014), 1.98, 1.90, 0.06, "tela")

    def ronda(c, i):
        return _fantasminha(c, 0.085) if i % 3 == 0 else abobora(c, 0.070 if i % 2 else 0.085, giro=30 * i)

    return j + v + b + c + bota("d", "s", 0.68, vira=(0.08, "b"), fivelas=(0.32, 0.46), bico=0.052, salto=0.030) + luvas("d", False) + orbita(6, ronda, 0.98, (1.5, 2.7), semente=8)


def _morcegos(q, n=22, semente=5):
    r = np.random.default_rng(semente)
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42, q[:, 2]
    out = np.zeros(len(q))
    for _ in range(n):
        x0, y0, k, g = r.uniform(-1.3, 1.3), 0.50 + 1.1 * r.uniform() ** 1.4, r.uniform(0.030, 0.062), r.uniform(-0.4, 0.4)
        u, v = a - x0, z - y0
        u, v = (u * math.cos(g) + v * math.sin(g)) / k, (-u * math.sin(g) + v * math.cos(g)) / k
        x = np.abs(u)
        cima = 0.34 * np.sin(np.clip(x, 0, 1) * math.pi * 0.92) + 0.06
        baixo = -0.10 - 0.16 * np.abs(np.sin(x * math.pi * 2.0)) * (x > 0.10) + 0.36 * x**2 * 0.9
        asa_ = np.minimum(np.minimum(cima - v, v - baixo), 1 - x)
        corpo_ = 0.17 - np.hypot(u, v * 0.72 - 0.02)
        orelha = np.where((v > 0.10) & (v < 0.36), 0.050 - np.abs(x - 0.075) - 0.16 * (v - 0.10), -1)
        out = np.maximum(out, passo(-0.02, 0.02, np.maximum.reduce([asa_, corpo_, orelha])))
    return out


@peca("chapeu-lanterna", {"a": ("Capuz", "#3a1f5a"), "b": ("Filetes", "#ff8a2a"), "o": ("Abóbora", "#ff7f1f"), "g": ("Luz", "#ffd23a"), "t": ("Cabinho e folhas", "#4f7a2a"), "f": ("Forro", "#1a1424")}, 1024, **CAPUZ)
def chapeu_lanterna():
    out = capuz_vestido("a", "f", 0.046, 0.02, 0.05, beira=[(0.005, 0.015, 0, 1)], zona2="b", corte=lambda a: 1 + 0.12 * np.sin(a * 5) + 0.06 * np.sin(a * 11))
    # uma abóbora de lado, no alto, com um cipó que desce
    c = np.array([0.105, -0.080, 3.100])
    out += [_de(x, "cabeca", "head") for x in abobora(c, 0.125, giro=-14)]
    p = [c + [math.sin(a) * 0.105, math.cos(a) * 0.105, -0.070] for a in np.linspace(0, 2 * math.pi, 9, endpoint=False)]
    out.append(P(serie(p, [(q - c) / np.linalg.norm(q - c) for q in p], [(q - c) * [1, 1, -0.2] for q in p], 0.095, 0.062, "t", levanta=0.15, treme=0.15, forma={"curva_": -0.2, "cava": 0.3}).obj, "t", plana=True, teto=700))
    t = np.linspace(0, 1, 60)
    al = Alvo(out[0].obj)
    q = [al.perto((0.16 + 0.075 * math.sin(x * 3.0), -0.04 + 0.22 * x + 0.018 * math.sin(x * 30), 3.04 - 0.36 * x)) for x in t]
    out.append(P(tubo(np.array([a + n * 0.010 for a, n in q]), 0.0062 * (1 - 0.6 * t), 6), "t", "couro", plana=True, teto=500))
    return out


@peca("mao-abobora", {"o": ("Abóbora", "#ff7f1f"), "g": ("Luz", "#ffd23a"), "t": ("Cabinho", "#4f7a2a"), "a": ("Ferro", "#2a2230")}, 64, **arma("objeto", pontas=[(0, 0, -0.42)], jeito="lampiao"))
def mao_abobora():
    k = [(0, 0, -0.020), (0, 0, -0.10), (0, 0, -0.40)]
    t = np.linspace(-1, 1, 24)
    out = [M(tubo([(0, -0.055, 0), (0, 0.055, 0)], 0.010, 8), "a", teto=60), M(tubo(np.c_[0 * t, np.sin(t * 1.5) * 0.095, -0.130 + np.cos(t * 1.5) * 0.130], 0.0055, 6), "a", "metal", mole=("lanterna", k, 2), teto=200)]
    for x in abobora((0, 0, -0.235), 0.125, giro=90):
        out.append(M(x.obj, x.zona, x.classe, mole=("lanterna", k, 2), teto=2200, tom=(lambda co: np.full(len(co), 0.98)) if x.classe != "luz" else None, forro=x.forro))
    return out


if __name__ == "__main__":
    roda(sys.argv[1:])
