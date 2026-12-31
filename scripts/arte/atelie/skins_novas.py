"""python skins_novas.py [nomes…] — heróis e vilões que se vestem por partes, e a coleção Era Perdida."""

import sys

from skins_aventura import _de
from skins_criaturas import _pelo_no_membro, _rachas, _unhas
from skins_mar import _cranio, _ondas_na_barra
from trajes import *  # noqa: F403


# ================================================================ HERÓIS E VILÕES
def _onda_solta(pts, larg, nome, pai="spine01", parte="costas", juntas=6, semente=1):
    """Uma onda que se ergue atrás dele: lâmina de água com a crista de espuma e fios claros por dentro."""
    c = curva(pts, 46)
    t = np.linspace(0, 1, 46)
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    lado = np.cross(d, [0, 1.0, 0.15])
    lado /= np.linalg.norm(lado, axis=1, keepdims=True)
    w = larg * np.sin(np.minimum(t * 1.5 + 0.10, 1) * math.pi / 2) * (1 - t**3) ** 0.8 + 0.002
    g = Corda(pts, pai, nome, juntas)
    ond = 0.020 * np.sin(t * 13 + semente)[:, None] * np.array([0, 1.0, 0])
    lin = [c + lado * (w * k)[:, None] + ond * (1 - abs(k)) + np.array([0, 0.030, 0]) * (1 - k * k) for k in np.linspace(-0.5, 0.5, 9)]
    o = divide(folha_de(lin), 1)
    claro = cKDTree(c)
    out = [Peca(o, "n", "vidro", parte, plana=True, grade=g, tom=lambda co: 0.20 + 0.42 * np.clip(claro.query(co)[0] / (larg * 0.5), 0, 1) ** 1.5, teto=900, cobre=False)]
    # a crista: espuma em bolinhas fundidas de um lado, fio aceso do outro
    crista = lin[-1]
    r = np.random.default_rng(semente)
    out.append(Peca(funde(junta([esfera(crista[i] + r.normal(0, 0.006, 3), max(0.021 * (1 - t[i]) ** 0.6 * r.uniform(0.75, 1.25), 0.006), 8, 6) for i in range(2, 43)]), 0.008, 2), "b", "pano", parte, plana=True, grade=g, teto=1100, cobre=False))
    out.append(Peca(tubo(lin[0], 0.0052 * (1 - t) ** 0.5 + 0.0006, 6), "n", "luz", parte, plana=True, grade=g, teto=360, cobre=False))
    for k in (3, 5):
        out.append(Peca(tubo(lin[k][4:-3] + [0, 0.004, 0], 0.0030 * np.sin(np.linspace(0.2, math.pi - 0.05, 39)) + 0.0004, 5), "b", "luz", parte, plana=True, grade=g, teto=260, cobre=False))
    return out


@peca("roupa-mareante", {"a": ("Casaco", "#1b3f8c"), "b": ("Espuma", "#f2f7ff"), "p": ("Placas", "#dfe8f4"), "n": ("Água", "#4fc3ff"), "h": ("Malha", "#16203f"), "f": ("Forro", "#4fc3ff"), "e": ("Faixa", "#f2f7ff"), "v": ("Cordão", "#4fc3ff"), "c": ("Calça", "#16203f"), "d": ("Bota", "#1b2a55"), "s": ("Sola", "#0c1226"), "m": ("Metal", "#c9d6e8")}, cano=0.74, **FARDA)
def mareante():
    galao = [(0.004, 0.014, 0, 1)]
    m = malha_justa("h", "fibra", "hexa", 0.010, 1.98, False)
    # casaco sem a manga direita, com a barra de ondas
    o = corpo_pano(0.036, 1.80, 1.80, 1, 3)
    recorta(o, decote(2.44, 2.555, 0.155))
    recorta(o, aberta(lambda z: 0.030 + 0.32 * np.clip(z - 2.16, 0, 0.35)))
    recorta(o, lambda q: np.where(q[:, 0] < 0, longe_no_braco(q) - 0.12, -1.0))
    cai(o, 0.08, 22, 0.022)
    sino(o, 0.14, 1.0, 0.14)
    divide(o, 1)
    al, oo = Alvo(so_tronco(o)), copia(o)
    mar_ = lambda q, n, t: np.where(q[:, 0] > 0.34, _ondas_no_braco(q), 0)  # noqa: E731
    p = por_baixo(m, [Peca(o, "a")]) + [Peca(o, "a", trama="tela", beira=galao, zona2="b", forro="f", estampa=mar_, teto=7000)]
    p += saia(al, 1.86, 0.52, 0.19, 15, 7, 6, 0.024, vao=0.42, zona="a", forro="f", beira=galao, zona2="b", estampa=lambda q, n, t: _ondas_na_barra(q, 0.55, 0.55, 8, 8), corte=lambda a, t: 0.90 + 0.10 * np.abs(np.sin(a * 2.5)))
    p += gola_pe(oo, "a", 0.120, 0.075, 0.034, beira=galao)
    p[-1].zona2, p[-1].forro = "b", "f"
    # peito leve e ombreiras em crista de onda
    p += _faz(Alvo(m[0].obj, oo), plano(0, 0), espelho([(0, 2.36), (0.070, 2.40), (0.150, 2.30), (0.165, 2.14), (0.075, 2.05), (0, 2.02)]), (1, 1), "p", "metal", "cima", 0.005, "n", "luz", off=0.026, esp=0.018, bojo=0.014, passo=0.014, alisa_=8)
    for s, n_ in ((-1, 3), (1, 2)):
        e, w = ombro(s, 0.152), peso_ombro(s)
        p += ombreira(s, OMBROS["bico"][:2], "p", "metal", 0.006, "n", 0.152, fio_classe="luz")
        for i in range(n_):
            a, k = e.raio(e.projeta((-0.45 + 0.45 * i) * s, 0.55)[0], 0)
            t = np.linspace(0, 1, 24)
            g = t * 3.6
            r = 0.105 * (1 - 0.66 * t)
            c = a + k * 0.045 + np.outer(np.sin(g) * r + 0.02 * t, [s * 0.9, 0, 0.2]) + np.outer((1 - np.cos(g)) * r * 0.9 + 0.010, [0, 0.0, 1.0]) + np.outer(t * 0.02, [0, 1, 0])
            x = np.gradient(c, axis=0)
            y = np.cross(x, [0, 1.0, 0])
            y /= np.linalg.norm(y, axis=1, keepdims=True)
            h = 0.034 * (1 - t) ** 0.7 + 0.002
            o_ = aneis([np.array([q + v * z, q + np.array([0, 0.012, 0]) * z / 0.034, q - v * z * 0.4, q - np.array([0, 0.012, 0]) * z / 0.034]) for q, v, z in zip(c, y, h)], True)
            p.append(Peca(para_fora(o_), "n" if i == 1 else "p", "luz" if i == 1 else "metal", plana=True, pesos=w, teto=300))
        p += membro("antebraco", s, espelho([(0, 0.14), (1.0, 0.20), (1.3, 0.78), (0, 0.96)]), "p", "metal", fio=0.005, fio_zona="n", fio_classe="luz", off=0.026, esp=0.014, bojo=0.010, passo=0.014)
    p += obi(al, "e", "v", 1.905, 0.120, True)
    # a maré que o segue: duas ondas de água soltas nas costas
    for i, (s, alto, abre_) in enumerate(((1, 1.0, 1.0), (-1, 0.82, 0.86))):
        p += _onda_solta([(s * 0.06, 0.17, 2.24), (s * 0.26 * abre_, 0.30, 2.34), (s * 0.50 * abre_, 0.40, 2.28 + 0.16 * (alto - 0.8)), (s * 0.66 * abre_, 0.44, 2.02), (s * 0.62 * abre_, 0.46, 1.70), (s * 0.80 * abre_, 0.42, 1.36)], 0.20 * alto, f"mare{i}", semente=i + 1)
    c, cc = calca("c", (0.010, 0.022, 0.024, 0.014), 1.98, 1.90, 0.07, "tela")
    c += nos_dois(lambda s: joelheira(s, BICO, "p", "metal", 0.096, 0.005, "n", fio_classe="luz"))
    b = bota("d", "s", 0.74, folga=0.014, costura=False, vira=(0.05, "b"), bico=0.040, salto=0.020) + nos_dois(lambda s: membro("canela", s, espelho([(0, 0.22), (0.7, 0.28), (0.6, 0.76), (0, 0.90)]), "p", "metal", fio=0.005, fio_zona="n", fio_classe="luz", off=0.034, esp=0.012, bojo=0.010, passo=0.016, parte="pes"))
    return p + c + b + luvas("d", False)


def _ondas_no_braco(q):
    t = longe_no_braco(q)
    a = np.arctan2(q[:, 1], q[:, 2] - 2.0) * 6
    out = np.zeros(len(q))
    for i in range(4):
        out = np.maximum(out, passo(0.016, 0.010, np.abs(t - 1.70 + 0.14 * i - 0.030 * np.sin(a + i * 1.4))))
    return out


@peca("chapeu-mareante", {"m": ("Prata", "#c9d6e8"), "n": ("Água", "#4fc3ff"), "g": ("Pérola", "#f6fbff"), "w": ("Concha", "#dfe8f4")}, 64, **aperta(2.965, (0.182, 0.204, 9.0), 0.018, rumo=(-0.8, -0.3, 0)))
def chapeu_mareante():
    """Presilha em forma de onda, com gotas que pendem."""
    out = []
    c0 = np.array([-0.158, -0.105, 2.985])
    n = np.array([-0.80, -0.52, 0.30])
    n /= np.linalg.norm(n)
    b = para(n, (0, 0.3, 1))
    lado = b[:, 0] * (1 if b[1, 0] > 0 else -1)
    em = lambda x, y, z=0.0: c0 + lado * x + b[:, 1] * y + n * z  # noqa: E731
    for i, (esc, z) in enumerate(((1.0, 0.0), (0.72, 0.010), (0.46, 0.018))):
        t = np.linspace(0, 1, 34)
        g = t * 4.4
        r = 0.085 * esc * (1 - 0.70 * t)
        c = np.array([em(-0.060 * esc + math.sin(h) * k + 0.055 * u, -0.030 + (1 - math.cos(h)) * k * 0.95 * 0.9, z) for h, k, u in zip(g, r, t)])
        d = np.gradient(c, axis=0)
        y = np.cross(d, n)
        y /= np.linalg.norm(y, axis=1, keepdims=True)
        h = 0.0165 * esc * (1 - t) ** 0.6 + 0.0012
        o = aneis([np.array([q + v * k, q + n * k * 0.6, q - v * k * 0.5, q - n * k * 0.4]) for q, v, k in zip(c, y, h)], True)
        out.append(P(para_fora(o), ("m", "n", "m")[i], "luz" if i == 1 else "metal", plana=True, teto=500))
    out.append(P(esfera(em(0.012, 0.018, 0.020), 0.0165, 14, 10), "g", "placa", plana=True, teto=240))
    for i, (x, comp) in enumerate(((-0.030, 0.13), (0.0, 0.18), (0.030, 0.12))):
        q = em(x, -0.034, 0.012)
        pts = [q, q - [0, 0, comp * 0.5], q - [0, 0, comp]]
        g = Corda(pts, "head", f"gota{i}", 3)
        out += [Peca(tubo(curva(pts, 8), 0.0022, 5), "m", "metal", "cabeca", plana=True, grade=g, teto=40), Peca(torno([(0.001, 0.030), (0.008, 0.010), (0.010, -0.004), (0.001, -0.014)], 12, pts[-1]), "n", "luz", "cabeca", plana=True, grade=g, teto=100)]
    return out


@peca("mao-mareante", {"a": ("Lâmina", "#e4f2ff"), "n": ("Água", "#4fc3ff"), "v": ("Espuma", "#cfeeff"), "b": ("Guarda", "#c9d6e8"), "c": ("Cordão", "#1b3f8c")}, 64, **arma("lamina", pontas=[(0, -0.10, 1.46), (0, 0, -0.22)], fio=[[0.35, 0.05], [1.44, -0.09]]))
def mao_mareante():
    t = np.linspace(0, 1, 18)
    curva_ = lambda k: -0.115 * k**1.8  # noqa: E731
    perfil = [(0.075 + 1.36 * k, curva_(k), 0.026 * (1 - 0.35 * k), 0.018 * (1 - 0.25 * k)) for k in t]
    perfil[-1] = (1.46, curva_(1.0) - 0.024, 0.001, 0.001)
    out = [M(lamina_de(perfil, 0.018), "a", teto=600)]
    # a água envolve o gume em línguas translúcidas
    agua = [(z, y + 0.012, a * (2.3 + 0.7 * math.sin(i * 1.3)) + 0.006, b * 1.6 + 0.004) for i, (z, y, a, b) in enumerate(perfil[:-1])] + [(1.53, curva_(1.0) - 0.020, 0.001, 0.001)]
    out.append(M(lamina_de(agua, 0.036), "n", "vidro", teto=600, tom=lambda co: np.full(len(co), 0.40)))
    for s in (1, -1):
        q = np.linspace(0, 1, 60)
        c = np.c_[np.sin(q * 15 + s * 1.57) * (0.034 - 0.012 * q), curva_(q * 0.86) + 0.010 + np.cos(q * 15 + s * 1.57) * (0.052 - 0.018 * q), 0.12 + 1.14 * q]
        out.append(M(tubo(c, 0.0052 * np.sin(q * math.pi) ** 0.5 + 0.0008, 6), "v" if s > 0 else "n", "luz", teto=500))
    # guarda em duas ondas
    for s in (1, -1):
        g = np.linspace(0, 4.2, 26)
        r = 0.062 * (1 - 0.70 * g / 4.2)
        c = np.c_[0 * g, s * (0.018 + np.sin(g) * r + 0.030 * g / 4.2), 0.052 + (1 - np.cos(g)) * r * 0.75]
        out.append(M(tubo(c, 0.0125 * (1 - 0.70 * g / 4.2) + 0.001, 8), "b", teto=300))
    out.append(M(torno([(0.026, 0.040), (0.034, 0.052), (0.026, 0.070)], 16), "b", teto=160))
    return out + [cabo(-0.170, 0.040, 0.0195)] + pomo(-0.165, 0.026, "b", "R", "n")


@peca("roupa-carmesim", {"a": ("Casaco", "#1b1518"), "b": ("Vermelho", "#b0121f"), "p": ("Placas", "#2a2226"), "g": ("Brilho", "#ff2a3a"), "h": ("Colete", "#3a1418"), "f": ("Forro", "#8c0f1a"), "e": ("Cachecol", "#b0121f"), "k": ("Malha", "#17131a"), "c": ("Calça", "#17131a"), "d": ("Couro", "#1f1718"), "s": ("Sola", "#0c090a"), "m": ("Metal", "#8f8a94")}, cano=0.84, **FARDA)
def carmesim():
    fio_ = [(0.004, 0.012, 0, 1)]
    j, t, m = casaca("a", "b", "f", 0.105, 0.30, manga=1.93, gola="nada", classe="couro", trama="couro", galao=fio_, vao=0.62, larg_=0.20, pregas=5, corte=rasgado(0.84, 0.16, 5))
    recorta(j[1].obj, lambda q: np.where(q[:, 0] < 0, longe_no_braco(q) - 0.42, -1.0))  # o braço da espada fica livre
    al = Alvo(t)
    v, av = debaixo("h", j, 0.10, "alta", 0.018, 1.76, 0.2, "couro", "couro")
    j += ziper(av, lambda z: -0.004, 1.82, 2.42, "m", lados_=(1,))
    for i, z in enumerate((2.26, 2.14, 2.02, 1.90)):  # correias em X
        s = 1 if i % 2 else -1
        j += correia(av, (-0.60, z - 0.045 * s), (0.60, z + 0.045 * s), "d", 0.034, 0.009) + [Peca(fivela(*no_peito_de(av, z, s * 0.050, 0.014), 0.044, 0.044, 0.0055), "m", "metal", plana=True, pesos="spine02")]
    # ombreira de um lado só: garras que se fecham sobre o braço
    s = 1
    e, w = ombro(s, 0.158), peso_ombro(s)
    j += ombreira(s, OMBROS["grande"], "p", "metal", 0.007, "g", 0.158, fio_classe="luz")
    for i, (u, vv, h) in enumerate(((-0.70, 0.70, 0.16), (-0.25, 0.92, 0.23), (0.25, 0.92, 0.26), (0.72, 0.70, 0.18))):
        a, n = e.raio(e.projeta(u, vv)[0], 0)
        x = np.linspace(0, 1, 10)
        c = a + n * 0.036 + np.outer(x * h, n * 0.45 + np.array([0.45, 0, 0.85])) - np.outer(x**2 * h * 0.55, [0.75, 0, -0.1])
        k = np.gradient(c, axis=0)
        y = np.cross(k, [0, 1.0, 0])
        y /= np.linalg.norm(y, axis=1, keepdims=True)
        z = 0.030 * (1 - x) ** 0.8 + 0.001
        o = aneis([np.array([q + b_ * r, q + np.array([0, 0.010, 0]) * r / 0.03, q - b_ * r * 0.5, q - np.array([0, 0.010, 0]) * r / 0.03]) for q, b_, r in zip(c, y, z)], True)
        j.append(Peca(para_fora(o), "p", "metal", plana=True, pesos=w, teto=200))
        j.append(Peca(tubo(c + y * z[:, None] * 0.9, 0.0036, 4), "g", "luz", plana=True, pesos=w, teto=60))
    # braço direito: malha, placas finas e veias acesas
    mm = corpo_pano(0.012, 1.7, 1.98, 1, 0)
    recorta(mm, lambda q: np.maximum(0.10 - longe_no_braco(q), q[:, 0]))
    j.append(Peca(mm, "k", "fibra", trama="hexa", dobra=0.3, teto=1100))
    j += braco_de_placa(-1, "p", None, "metal", 0, crista=0.016) + riscas_no("antebraco", -1, [[(0.0, 0.18), (0.0, 0.86)], [(0.7, 0.34), (0.7, 0.80)]], "g", None, 0.052) + riscas_no("braco", -1, [[(0.0, 0.50), (0.0, 0.80)]], "g", None, 0.042)
    # cachecol em farrapos que voa
    j += cachecol(pescoco_livre(0.028), "e", 0.5, cauda=False, grosso=0.032)
    for i, (x0, comp, larg) in enumerate(((0.07, 1.15, 0.15), (-0.05, 0.92, 0.12), (0.015, 0.74, 0.09))):
        pts = [(x0, 0.150, 2.51), (x0 * 1.6, 0.34, 2.46), (x0 * 2.6 + 0.02, 0.56, 2.28), (x0 * 3.0, 0.74, 2.40 - comp * 0.62), (x0 * 3.8, 0.84, 2.44 - comp)]
        c = curva(pts, 40)
        u = np.linspace(0, 1, 40)
        dente = 1 - 0.35 * np.abs(np.sin(u * 23 + i)) * (u > 0.45)
        j.append(Peca(fita(c, np.broadcast_to([0.1, 0.65, 0.75], c.shape), larg * np.sin(np.minimum(u * 1.8 + 0.35, 1.0) * math.pi / 2) * (1 - 0.55 * u**2) * dente, 0.006), "e", "pano", "costas", plana=True, grade=Corda(pts, "spine01", f"cachecol{i}", 6), tom=lambda co, c=c: 1.02 - 0.34 * cKDTree(c).query(co)[1] / 40, teto=400, cobre=False))
    ac = Alvo(v[0].obj, t)
    j += cinta(ac, "d", "m", 1.855, 0.070, "cima") + cinta(ac, "d", None, 1.80, 0.040, "cima", 0.16, fivela_=False)
    c, cc = calca("c", (0.010, 0.014, 0.016, 0.014), 1.98, 1.90, 0.05, "couro", "couro")
    c += nos_dois(lambda s: joelheira(s, BICO, "p", "metal", 0.096, 0.005, "g", fio_classe="luz"))
    b = bota("d", "s", 0.84, fivelas=(0.36, 0.52, 0.68), salto=0.030, bico=0.045) + nos_dois(lambda s: membro("canela", s, espelho([(0, 0.18), (0.8, 0.26), (0.7, 0.72), (0, 0.92)]), "p", "metal", fio=0.004, fio_zona="b", off=0.036, esp=0.012, bojo=0.012, passo=0.016, crista=quilha(0.016, 0.16), parte="pes"))
    return j + v + c + b + luvas("d") + nos_dois(lambda s: _unhas(s, "p", 0.034, 0.0095, "metal"))


@peca("chapeu-carmesim", {"p": ("Metal escuro", "#2a2226"), "g": ("Pedra", "#ff2a3a"), "m": ("Prata", "#8f8a94")}, 64, **aperta(2.955, (0.170, 0.192, 9.0), 0.018))
def chapeu_carmesim():
    """Aro escuro com dois chifres rentes à cabeça e um brinco comprido."""
    out = [P(volta(0.171, 0.192, 2.950, 0.018, 0.007, tomba=0.018), "p", "metal", plana=True, teto=700)] + _joia((0, -0.210, 2.970), (0, -1, 0.12), 0.015, "g", "p")
    for s in (1, -1):
        t = np.linspace(0, 1, 22)
        c = curva([(s * 0.125, -0.130, 2.962), (s * 0.185, -0.110, 3.020), (s * 0.215, -0.020, 3.085), (s * 0.195, 0.100, 3.125), (s * 0.140, 0.195, 3.165)], 22)
        out.append(P(tubo(c, 0.0225 * (1 - t) ** 0.75 * (1 + 0.08 * np.maximum(np.sin(t * 44), 0)) + 0.0012, 9), "p", "metal", plana=True, teto=500))
        out.append(P(tubo(c + [s * 0.006, -0.008, 0.012], 0.0032 * (1 - t) + 0.0005, 5), "g", "luz", plana=True, teto=100))
    q = np.array([0.182, -0.008, 2.712])
    pts = [q, q - [0, 0, 0.06], q - [0, 0, 0.13]]
    g = Corda(pts, "head", "brinco", 3)
    out += [Peca(tubo(pts, 0.0028, 5), "m", "metal", "cabeca", plana=True, grade=g, teto=30), Peca(x.obj, "g", "luz", "cabeca", plana=True, grade=g, tom=x.tom, teto=99) if (x := lascas([(q - [0, 0, 0.115], (0, 0, -1), 0.065, 0.011)], "g", parte="cabeca")[0]) else None]
    return [x for x in out if x]


@peca("mao-carmesim", {"a": ("Lâmina", "#2a2226"), "g": ("Sangue aceso", "#ff2a3a"), "b": ("Guarda", "#4a3a40"), "c": ("Punho", "#7a0f18"), "p": ("Fita", "#b0121f")}, 64, **arma("lamina", pontas=[(0, 0.02, 1.52), (0, 0, -0.24)], fio=[[0.30, 0.06], [1.50, 0.02]]))
def mao_carmesim():
    """Espada longa e dentada, com o gume aceso."""
    n = 26
    z = np.linspace(0.08, 1.38, n)
    a = np.array([0.046 - 0.012 * (i / n) + (0.020 if i % 5 == 2 else 0.0) for i in range(n)])
    perfil = [(h, 0.012 * math.sin(h * 2.2), x, 0.030 - 0.008 * (h / 1.4)) for h, x in zip(z, a)] + [(1.52, 0.020, 0.001, 0.001)]
    out = [M(lamina_de(perfil, 0.024), "a", teto=900)]
    gume_ = np.array([(0, y + x * 0.92, h) for h, y, x, _ in perfil[:-1]] + [(0, 0.021, 1.515)])
    out.append(M(tubo(gume_, 0.0058, 5), "g", "luz", teto=400))
    for sx in (1, -1):  # canal aceso no meio, com ramos
        out.append(M(tubo([(sx * 0.0125, 0.0, 0.14), (sx * 0.0125, 0.014, 0.70), (sx * 0.0095, 0.016, 1.26)], [0.0052, 0.0044, 0.0010], 5), "g", "luz", teto=60))
        for i, h in enumerate(np.linspace(0.26, 1.06, 6)):
            y = 0.012 * math.sin(h * 2.2)
            out.append(M(tubo([(sx * 0.0120, y, h), (sx * 0.0085, y + 0.022, h + 0.055)], [0.0036, 0.0008], 4), "g", "luz", teto=16))
    for s in (1, -1):  # guarda em garras
        c = curva([(0, s * 0.012, 0.055), (0, s * 0.090, 0.040), (0, s * 0.155, 0.085), (0, s * 0.170, 0.190)], 18)
        out.append(M(tubo(c, 0.0185 * (1 - np.linspace(0, 1, 18)) ** 0.7 + 0.001, 7), "b", teto=260))
        c = curva([(0, s * 0.070, 0.045), (0, s * 0.105, -0.010), (0, s * 0.100, -0.075)], 12)
        out.append(M(tubo(c, 0.0115 * (1 - np.linspace(0, 1, 12)) ** 0.7 + 0.001, 6), "b", teto=120))
    out += [M(esfera((0, 0, 0.058), (0.028, 0.030, 0.030), 14, 10), "g", "luz", teto=240), cabo(-0.190, 0.034, 0.0205)] + pomo(-0.185, 0.030, "b", "R", "g")
    for k, comp in enumerate((0.34, 0.46)):
        c = [(0, 0.0, -0.225), (0.01, 0.05 + 0.03 * k, -0.30), (0.0, 0.09 + 0.04 * k, -0.225 - comp)]
        out.append(M(fita(curva(c, 16), np.broadcast_to([1.0, 0, 0], (16, 3)), 0.030, 0.004), "p", "pano", mole=(f"fita{k}", c, 4), teto=120))
    return out


@peca("roupa-veu", {"a": ("Vestes", "#2a1a4a"), "b": ("Prata", "#c9bfe0"), "v": ("Véu", "#8a6fd8"), "p": ("Placas", "#3a2f5a"), "g": ("Ametistas", "#c08aff"), "f": ("Forro", "#5a2f8c"), "h": ("Corpete", "#1b1430"), "k": ("Renda", "#c9bfe0"), "c": ("Meia", "#1b1430"), "d": ("Sapato", "#1b1430"), "s": ("Sola", "#0d0a18")}, cano=0.60, **BARRA(1.98), cos=1.84, **SOBRE)
def veu():
    galao = [(0.004, 0.012, 0, 1), (0.018, 0.022, 0, 1)]
    renda = lambda q, n, t: _renda(q)  # noqa: E731
    o = corpo_pano(0.022, 1.78, 1.98, 1, 2)
    recorta(o, decote(2.40, 2.555, 0.165, 0.08))
    cai(o, 0.05, 18, 0.022)
    divide(o, 1)
    al, oo = Alvo(so_tronco(o)), copia(o)
    p = [Peca(o, "a", trama="tela", beira=galao, zona2="b", forro="f", estampa=renda, teto=7000)]
    # corpete de placas e pedras
    q = peitoral("p", "b", "placa", 0.006, "bico", 0.030, abdome=2)
    p += q
    ap = Alvo(q[0].obj, o)
    x, n = no_peito_de(ap, 2.24, 0, 0.008)
    p += lascas([(x, (math.sin(k), -0.35, math.cos(k)), h, 0.018) for k, h in ((0, 0.120), (0.75, 0.085), (-0.75, 0.085), (1.7, 0.060), (-1.7, 0.060), (math.pi, 0.105))], "g", pesos="spine01")
    # gola altíssima em pétalas
    a = np.linspace(0.70, 2 * math.pi - 0.70, 85)
    pet = np.abs(np.cos((a - math.pi) * 3.1)) ** 0.7
    alto = (0.130 + 0.150 * pet) * (0.75 + 0.25 * -np.cos(a))
    base = np.c_[np.sin(a) * 0.150, 0.022 - np.cos(a) * 0.150, 2.485 + 0.045 * -np.cos(a)]
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    g = folha_de([base + fora * (0.040 * y + 0.150 * y**2) + np.c_[0 * a, 0 * a, alto * y] for y in np.linspace(0, 1, 10)])
    virada(g, (0, 0.02, 2.6))
    espessa(g, 0.008, -1)
    p.append(Peca(divide(g, 1), "a", "pano", "cima", None, 0.2, beira=galao, zona2="b", forro="f", estampa=lambda q, n, t: _renda(q, 16), pesos="spine01", teto=2200))
    # saia de baixo e três véus translúcidos por cima, abertos na frente
    baixo = saia(al, 1.84, 0.10, 0.26, 12, 5, 9, 0.026, zona="a", forro="f", beira=galao, zona2="b", estampa=lambda q, n, t: _renda_da_barra(q, 0.12), nome="saia")
    p += baixo
    ab = Alvo(baixo[0].obj)
    for i, (z1, vao_) in enumerate(((0.34, 0.42), (0.74, 0.74))):
        w = saia(ab, 1.85, z1, 0.33 + 0.05 * i, 10, 4, 7 + 2 * i, 0.030, vao=vao_, zona="v", classe="vidro", trama=None, nome=f"veu{i}", corte=lambda a, t, i=i: 0.90 + 0.10 * np.abs(np.sin(a * (3 + i))), topo=0.018 + 0.012 * i)
        cobre_(w[0].obj, baixo[0].obj, 0.026 + 0.018 * i, 3)
        w[0].plana, w[0].cobre, w[0].tom = True, False, (lambda co, z1=z1: 0.16 + 0.24 * np.clip((co[:, 2] - z1) / (1.85 - z1), 0, 1))
        p += w
    for s in (1, -1):
        e, w = ombro(s, 0.146), peso_ombro(s)
        p += ombreira(s, OMBROS["asa"], "p", "placa", 0.006, "b", 0.146)
        Q = [e.raio(e.projeta(u * s, 0.62)[0], 0) for u in (-0.62, -0.20, 0.22, 0.62)]
        p += espinhos([y + m * 0.040 for y, m in Q], [m + [s * 0.35, 0, 0.75] for _, m in Q], (0.11, 0.18, 0.20, 0.13), 0.013, "b", "metal", pesos=w, torce=0.1)
        y, m = e.raio(e.projeta(0, 0.18)[0], 0)
        p += gema(y + m * 0.044, m, 0.019, "g", "b", pesos=w)
        # mangas de véu, compridas
        a_, d, _ = eixo_braco("L" if s > 0 else "R")
        b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"]
        pts = [(b_ + a_) / 2 + [0, 0.02, -0.03], a_ + [s * 0.02, 0.06, -0.24], a_ + [s * 0.08, 0.10, -0.60], a_ + [s * 0.14, 0.14, -0.96]]
        c = curva(pts, 34)
        t = np.linspace(0, 1, 34)
        p.append(Peca(fita(c, np.broadcast_to([s * 0.85, 0.45, 0.1], c.shape), 0.26 * np.sin(np.minimum(t * 1.2 + 0.25, 1) * math.pi / 2) * (1 - 0.35 * t**2), 0.004), "v", "vidro", plana=True, tom=lambda co, c=c: 0.38 - 0.26 * cKDTree(c).query(co)[1] / 34, grade=Corda(pts, "lowerarm01.L" if s > 0 else "lowerarm01.R", f"manga{s}", 5), teto=260, cobre=False))
        p += membro("antebraco", s, espelho([(0, 0.40), (0.7, 0.46), (0.6, 0.86), (0, 1.06)]), "p", "placa", fio=0.005, fio_zona="b", off=0.018, esp=0.010, bojo=0.006, passo=0.012)
    p += cinta(al, "b", None, 1.850, 0.042, "cima", fivela_=False, classe="metal") + medalhao(al, 0, 1.850, 0.042, "b", "g")
    x = np.linspace(-1.1, 1.1, 30)
    for d, z in ((0.10, 1.83), (0.19, 1.83)):
        p += corrente(np.array([al.raio(np.array([math.sin(k) * 1.0, -1.0, 0]) * [1, 1, 1] + [0, 0, 1.845], np.array([-math.sin(k), 1.0, 0]) / math.hypot(math.sin(k), 1))[0] + [0, -0.030 - 0.05 * math.cos(k * 1.4), -d * math.cos(k * 1.42)] for k in x]), "b", 0.013, 0.0032, pesos="root")
    p += capa(2.50, 0.06, 0.150, 0.70, "v", None, K=5, L=7, atras=0.20, classe="vidro", trama=None, topo=ap, nome="cauda", pregas=5, funda=0.034)
    p[-1].plana, p[-1].tom = True, (lambda co: 0.12 + 0.26 * np.clip(co[:, 2] / 2.5, 0, 1))
    q_ = pernas_pano(0.007, 1.86, 1.98)
    divide(q_, 1)
    return p + [Peca(q_, "c", "fibra", "baixo", None, 0.3, teto=2600)] + bota("d", "s", 0.60, bico=0.052, salto=0.050, costura=False, cadarco="b", folga=0.010) + luvas("h", trama=None, classe="fibra", cano=0.3) + nos_dois(lambda s: _unhas(s, "b", 0.036, 0.0080, "metal"))


def _renda(q, n=11):
    """Arabescos de renda: arcos e pontas repetidos em volta, mais ralos longe da barra e do punho."""
    braco = np.abs(q[:, 0]) > 0.32
    a = np.where(braco, np.arctan2(q[:, 1], q[:, 2] - 2.0), np.arctan2(q[:, 0], -(q[:, 1] - 0.02)))
    v = np.where(braco, longe_no_braco(q) * 6.0, q[:, 2] * 15)
    u = (a * n / (2 * math.pi)) % 1 - 0.5
    w = v % 1 - 0.5
    arco = np.abs(np.hypot(u * 1.5, w + 0.5) - 0.62)
    petala = np.abs(np.hypot(np.abs(u) - 0.22, w - 0.05) - 0.17)
    f = np.maximum(passo(0.055, 0.030, arco), passo(0.050, 0.028, petala))
    f = np.maximum(f, passo(0.075, 0.050, np.hypot(u, w - 0.18)))
    return f * np.where(braco, passo(1.35, 1.75, longe_no_braco(q)), passo(2.10, 2.30, q[:, 2])) * 0.75


def _renda_da_barra(q, z0, alto=0.55):
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 17
    z = (q[:, 2] - z0) / alto
    f = np.zeros(len(q))
    for i in range(5):
        h = 0.10 + 0.20 * i
        u = (a / math.pi + 0.5 * (i % 2)) % 1 - 0.5
        f = np.maximum(f, passo(0.050, 0.028, np.abs(np.hypot(u * 1.2, (z - h) * 3.6) - 0.42)) * (1 - 0.13 * i))
        f = np.maximum(f, passo(0.085, 0.055, np.hypot(u, (z - h) * 3.2)) * (1 - 0.13 * i))
    return f * (z < 1.05)


@peca("chapeu-veu", {"m": ("Prata", "#c9bfe0"), "g": ("Ametistas", "#c08aff"), "v": ("Véu", "#8a6fd8")}, 64, **aperta(2.945, (0.170, 0.192, 9.0), 0.026))
def chapeu_veu():
    out = [P(volta(0.172, 0.193, 2.945, 0.022, 0.007, tomba=0.014), "m", "metal", plana=True, teto=900)]
    for i in range(13):  # pontas finas, a do meio altíssima
        a = -1.62 + 3.24 * i / 12
        h = 0.10 + 0.24 * math.exp(-((a / 0.62) ** 2)) + (0.05 if i % 2 == 0 else 0)
        w = np.array([math.sin(a), -math.cos(a), 0])
        q = np.array([math.sin(a) * 0.186, -0.012 - math.cos(a) * 0.206, 2.955 + 0.014 * math.cos(a)])
        out += [_de(x, "cabeca", "head") for x in espinhos([q], [w * 0.20 + [0, 0, 1.0]], h, 0.0105, "m", "metal", torce=0)]
        if i % 2 == 0:
            out += [_de(x, "cabeca", "head") for x in lascas([(q + w * 0.006 + [0, 0, 0.010], w * 0.3 + [0, 0, 1.0], 0.045 + 0.03 * math.exp(-((a / 0.6) ** 2)), 0.0105)], "g", semente=i)]
    for x in np.linspace(-1, 1, 9):  # correntinhas de pedra na testa
        q = np.array([x * 0.100, -0.205 + 0.03 * x * x, 2.925 - 0.030 * math.cos(x * 1.5)])
        out.append(P(esfera(q, 0.0062, 8, 6), "g" if abs(x) < 0.1 else "m", "luz" if abs(x) < 0.1 else "metal", plana=True, teto=60))
    # véu que cai atrás
    a = np.linspace(1.25, 2 * math.pi - 1.25, 45)
    pts = [(0, 0.205, 2.95), (0, 0.330, 2.86), (0, 0.390, 2.50), (0, 0.440, 2.05), (0, 0.480, 1.62)]
    c = curva(pts, 26)
    lin = []
    for i, q in enumerate(c):
        k = i / 25
        r = 0.186 + 0.150 * k
        lin.append(np.c_[np.sin(a) * r * (1 + 0.25 * k), q[1] - 0.205 * (1 + 0.6 * k) - np.cos(a) * r - 0.0 + 0.016 * np.cos(a * 11) * k, np.full(45, q[2]) - 0.02 * np.cos(a * 11) * k])
    o = folha_de(lin)
    out.append(Peca(o, "v", "vidro", "cabeca", plana=True, tom=lambda co: 0.10 + 0.24 * np.clip((co[:, 2] - 1.6) / 1.3, 0, 1), grade=Corda(pts, "head", "veu", 5), teto=900))
    return out


@peca("mao-veu", {"a": ("Haste", "#3a2f5a"), "m": ("Prata", "#c9bfe0"), "g": ("Ametista", "#c08aff"), "v": ("Véu", "#8a6fd8")}, 64, **arma("magia", pontas=[(0, 0, 1.66), (0, 0, -1.20)], boca=[1.36, 0.0], chao=True))
def mao_veu():
    out = [M(tubo([(0, 0, -1.16), (0, 0, 1.12)], 0.0175, 10), "a", "placa", teto=160)] + [anel_na_vara(z, 0.022, 0.018, "m") for z in (-0.9, -0.17, 0.17, 0.55, 1.05)]
    for s in (1, -1):  # duas luas finas que se cruzam em volta da pedra
        t = np.linspace(-2.35, 2.35, 44)
        c = np.c_[np.sin(t) * 0.0, s * np.sin(t) * 0.175, 1.36 - np.cos(t) * 0.205] if s > 0 else np.c_[np.sin(t) * 0.150, 0 * t, 1.36 - np.cos(t) * 0.180]
        w = 0.030 * np.cos(t / 2.35 * math.pi / 2) ** 0.7 + 0.001
        out.append(M(tubo(c, w * 0.42 + 0.001, 8), "m", teto=500))
    out += [_caco((0, 0, 1.30), (0, 0, 1), 0.21, 0.036, "g", grossa=0.9), _caco((0, 0, 1.34), (0, 0, -1), 0.12, 0.034, "g", grossa=0.9)]
    out += [_caco((math.sin(k) * 0.070, math.cos(k) * 0.070, 1.10), (math.sin(k) * 0.5, math.cos(k) * 0.5, 1), 0.10, 0.013, "g") for k in np.arange(4) * math.pi / 2 + 0.6]
    c = [(0, 0.02, 1.08), (0, 0.10, 1.00), (0, 0.16, 0.78), (0, 0.13, 0.50)]
    x = curva(c, 22)
    out.append(M(fita(x, np.broadcast_to([1.0, 0, 0], x.shape), 0.10 * np.sin(np.linspace(0.5, math.pi, 22)) + 0.002, 0.003), "v", "vidro", mole=("veu", c, 4), teto=200, tom=lambda co: np.full(len(co), 0.36)))
    return out + [M(torno([(0.018, -1.13), (0.026, -1.16), (0.001, -1.26)], 6), "m", teto=60)]


# ================================================================ ERA PERDIDA
def dente(p, rumo, comp, raio, zona="o", curva_=0.30, lado=(0, 0, 1), n=9, faces=8):
    """Presa curva e grossa, de tubarão a mamute."""
    d = np.asarray(rumo, float) / np.linalg.norm(rumo)
    t = np.linspace(0, 1, n)
    c = np.asarray(p, float) + np.outer(t * comp, d) + np.outer(t**2 * comp * curva_, lado)
    return tubo(c, raio * (1 - t) ** 0.72 + 0.0008, faces)


def couro_cru(alvo, zona="d", pele_="p", z0=1.87, z1=1.20, giro=0.0, comp=0.12):
    """Pele amarrada na cintura, com o pelo para fora em cima e a barra rasgada."""
    return tanga(alvo, zona, pele_, z0, z1, comp=comp)


@peca("roupa-neandertal", {"p": ("Pele", "#7a5a3c"), "q": ("Pele clara", "#b8946a"), "d": ("Couro cru", "#8a5f3a"), "o": ("Ossos e dentes", "#efe2c4"), "v": ("Tendões", "#5a3a24"), "k": ("Pedra", "#6f6a66"), "g": ("Brasa", "#ff8a2a"), "r": ("Pintura", "#a3402a"), "s": ("Sola", "#3a281c")}, cano=0.46, **BARRA(1.0, True), cos=1.86, **SOBRE)
def neandertal():
    corpo_ = Alvo(C.objeto())
    al = Alvo()
    # uma pele inteira sobre um ombro só, presa com um osso
    o = corpo_pano(0.030, 1.74, 0.34, 1, 3)
    recorta(o, decote(2.44, 2.56, 0.160))
    recorta(o, lambda q: np.where(q[:, 2] > 1.92, (q[:, 2] - 2.16) - (q[:, 0] + 0.02) * 1.30 + 0.020 * np.sin(q[:, 0] * 60), -1.0))
    cai(o, 0.05, 14, 0.02)
    divide(o, 1)
    p = [Peca(o, "p", "couro", trama="pelo", dobra=0.6, beira=[(0, 0.010, -0.3)], teto=2600)]
    ao = Alvo(so_tronco(o), C.objeto())
    r = np.random.default_rng(4)
    P_, N = [], []
    co, no = pontos(o), normais(o)
    for i in r.choice(len(co), 760, replace=False):
        P_.append(co[i]), N.append(no[i])
    p.append(pelagem(np.array(P_), np.array(N), np.c_[r.normal(0, 0.22, 760), r.normal(0, 0.1, 760), -np.ones(760)], 0.105, 0.0135, 2, "p", solta=0.12, cai=0.10, tons=("#a2a2a2", "#dcdcdc", "#ffffff")))
    e, w = ombro(1, 0.140), peso_ombro(1)
    P_, N, F = nos_ombros(Alvo(o), (0.125, 0.150, 0.175, 0.200, 0.225), (18, 20, 22, 24, 26), 0.4, 2.7)
    p.append(pelagem(P_ + N * 0.010, N, F, 0.150, 0.0160, 3, "q", solta=0.30, tons=("#a2a2a2", "#dcdcdc", "#ffffff")))
    a, n = no_peito_de(ao, 2.40, 0.120, 0.020)
    p += [Peca(x, "o", "osso", plana=True, pesos="spine01", teto=300) for x in (tubo(curva([a + [-0.075, -0.006, 0.030], a, a + [0.075, 0.004, 0.012]], 12), 0.0125 * (1 + 0.35 * np.abs(np.linspace(-1, 1, 12)) ** 4), 8), esfera(a + [-0.080, -0.006, 0.036], 0.019, 10, 8), esfera(a + [0.080, 0.004, 0.010], 0.018, 10, 8))]
    # colar de dentes grandes, com uma pedra no meio
    x = np.linspace(-1.30, 1.30, 13)
    Q = [no_peito_de(ao, 2.42 - 0.145 * math.cos(k * 0.92), 0.160 * math.sin(k), 0.018) for k in x]
    p.append(Peca(tubo(np.array([q for q, _ in Q]), 0.0062, 6), "v", "couro", plana=True, teto=260))
    p.append(Peca(junta([dente(q + m * 0.006, (k * 0.10, -0.12, -1), 0.050 + 0.045 * math.cos(k), 0.0145, curva_=0.12, lado=(np.sign(k) * 0.5, -0.4, 0)) for (q, m), k in zip(Q, x) if abs(k) > 0.05]), "o", "osso", plana=True, pesos="spine01", teto=1400))
    q, n = Q[6]
    p += [_de(y, "cima", "spine01") for y in lascas([(q + n * 0.012, (0, -0.10, -1), 0.090, 0.030)], "k", "osso", grossa=0.5)]
    p += _faixa_no_peito("d", trama="couro")
    # pintura no braço direito: três voltas; munhequeiras de tendão
    for v in (0.42, 0.52, 0.62):
        a_, b_ = J["upperarm01.R"], J["lowerarm01.R"]
        k = [corpo_.perto(a_ + (b_ - a_) * v + z) for z in _roda(b_ - a_, 0.085, 28)]
        p.append(Peca(fita(np.array([y + m * 0.0015 for y, m in k]), np.array([m for _, m in k]), 0.030, 0.0012, volta=True), "r", "pano", plana=True, pesos="upperarm01.R", teto=200))
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.30), (1.6, 0.34), (1.7, 0.94), (0, 0.98)]), "d", "couro", off=0.010, esp=0.012, passo=0.014)
        a_, b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
        for v in (0.40, 0.56, 0.72, 0.88):
            k = [Alvo(p[-1].obj if v == 0.40 else p[-2].obj).perto(a_ + (b_ - a_) * v + z) for z in _roda(b_ - a_, 0.09, 24)]
            break
        k = [Alvo(p[-1].obj).perto(a_ + (b_ - a_) * 0.62 + z) for z in _roda(b_ - a_, 0.09, 40)]
        t = np.linspace(0, 3 * 2 * math.pi, 90)
        idx = (t / (2 * math.pi) * 40).astype(int) % 40
        d = (b_ - a_) / np.linalg.norm(b_ - a_)
        p.append(Peca(tubo(np.array([k[i][0] + k[i][1] * 0.004 for i in idx]) + np.outer(np.linspace(-0.055, 0.055, 90), d), 0.0062, 6), "v", "couro", plana=True, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", teto=700))
    c = tanga(al, "d", "q", 1.87, 1.24, comp=0.11)
    ac = Alvo(c[0].obj)
    c += cinta(ac, "v", None, 1.845, 0.050, fivela_=False)
    for i, u in enumerate((-0.75, -0.55, 0.60, 0.85)):  # presas e lascas penduradas
        w_ = np.array([math.sin(u), -math.cos(u), 0])
        y, m = ac.raio(w_ * 1.2 + [0, 0.02, 1.83], -w_)
        pts = [y + m * 0.026, y + m * 0.034 - [0, 0, 0.07], y + m * 0.034 - [0, 0, 0.15]]
        g = Corda(pts, "root", f"presa{i}", 3)
        c.append(Peca(tubo(pts, 0.0048, 5), "v", "couro", "baixo", plana=True, grade=g, teto=40))
        c.append(Peca(dente(pts[1], (0, -0.1, -1), 0.13, 0.020, curva_=0.2, lado=(np.sign(u), 0, 0)), "o", "osso", "baixo", plana=True, grade=g, teto=120))
    b = bota_de_pele("d", "q", "s", 0.46, comp=0.115, amarra="v")
    return p + c + b


@peca("chapeu-neandertal", {"o": ("Ossos", "#efe2c4"), "v": ("Tira de couro", "#5a3a24"), "p": ("Penas", "#a3402a"), "k": ("Penas escuras", "#3a2c24")}, 128, **aperta(2.930, (0.170, 0.192, 9.0), 0.022))
def chapeu_neandertal():
    out = [P(volta(0.171, 0.193, 2.930, 0.032, 0.007, tomba=0.008), "v", "couro", plana=True, teto=800)]
    a = np.linspace(-1.35, 1.35, 11)
    out.append(P(junta([dente(np.array([math.sin(x) * 0.182, -0.012 - math.cos(x) * 0.204, 2.936]), (math.sin(x) * 0.5, -math.cos(x) * 0.5, 1.0), 0.055 + 0.045 * math.cos(x * 1.1), 0.0125, curva_=0.25, lado=(math.sin(x), -math.cos(x), 0)) for x in a]), "o", "osso", plana=True, teto=1200))
    # osso atravessado atrás, com penas
    b = curva([(-0.215, 0.120, 2.985), (0.0, 0.215, 3.010), (0.215, 0.120, 2.985)], 14)
    out += [P(tubo(b, 0.0145 * (1 + 0.30 * np.abs(np.linspace(-1, 1, 14)) ** 5), 8), "o", "osso", plana=True, teto=260)] + [P(junta([esfera(b[k] + d, 0.0215, 10, 8) for d in ([0, 0, 0.013], [0, 0, -0.013])]), "o", "osso", plana=True, teto=260) for k in (0, -1)]
    q = np.array([0.150, 0.130, 2.960])
    for z, d, h in (("p", (0.5, 0.35, 1.0), 0.26), ("k", (0.8, 0.45, 0.75), 0.23), ("p", (0.95, 0.5, 0.35), 0.20)):
        out.append(P(serie([q], [(0.7, 0.7, 0.1)], [d], h, 0.044, z, levanta=0.10, treme=0, varia=0, forma={"curva_": 0.08, "cava": 0.35}).obj, z, plana=True, teto=100))
    return out


@peca("mao-neandertal", {"a": ("Madeira", "#6b4a2c"), "k": ("Pedra", "#6f6a66"), "v": ("Tendões", "#5a3a24"), "o": ("Dentes", "#efe2c4")}, 256, **arma("pesada", pontas=[(0, 0.16, 0.92), (0, -0.16, 0.92), (0, 0, -0.34)], fio=[[0.62, 0.14], [0.92, 0.10]]))
def mao_neandertal():
    """Clava de raiz com lascas de pedra e dentes amarrados."""
    t = np.linspace(0, 1, 30)
    c = np.c_[0.010 * np.sin(t * 7), 0.014 * np.sin(t * 5 + 1), -0.32 + 1.24 * t]
    r = np.interp(t, (0, 0.08, 0.35, 0.62, 0.85, 1), (0.030, 0.023, 0.024, 0.052, 0.082, 0.050)) * (1 + 0.07 * np.sin(t * 38))
    o = divide(tubo(c, r, 12), 1)
    co = pontos(o)
    move(o, co + normais(o) * (0.008 * ruido(co, 18, 2))[:, None])
    out = [M(o, "a", "couro", plana=False, trama="madeira", dobra=0.5, teto=1100, quina=False)]
    al = Alvo(o)
    # `al` já está na mão: volta-se ao desenho para achar onde cravar
    c0, b, _ = MAO["R"]
    pedras, dentes = [], []
    rnd = np.random.default_rng(3)
    for i in range(12):
        a, z = i * 2.4, 0.50 + 0.36 * ((i * 0.618) % 1)
        d = np.array([math.sin(a), math.cos(a), 0.0])
        q, n = al.raio(c0 + b @ np.array([0, 0, z]) + b @ d * 0.4, -(b @ d))
        if q is None:
            continue
        q = b.T @ (q - c0)
        if i % 3:
            pedras.append((q - d * 0.012, d + [0, 0, 0.15], rnd.uniform(0.075, 0.115), 0.026))
        else:
            dentes.append(dente(q - d * 0.008, d + np.array([0, 0, 0.2]), 0.075, 0.0165))
    for x in pedras:
        out.append(_caco(*x, "k", grossa=0.55))
        out[-1].classe = "osso"
    out.append(M(junta(dentes), "o", "osso", teto=700))
    for z0, z1, n in ((0.44, 0.50, 3), (0.66, 0.70, 2)):
        x = np.linspace(0, n * 2 * math.pi, 24 * n)
        rr = np.interp((z0 + 0.32) / 1.24, t, r) + 0.004
        out.append(M(tubo(np.c_[np.sin(x) * rr, np.cos(x) * rr, np.linspace(z0, z1, 24 * n)], 0.0062, 5), "v", "couro", teto=400))
    return out + [cabo(-0.17, 0.09, 0.0265, "v")]


@peca("mao-neandertal-esq", {"a": ("Galho", "#5a3a24"), "v": ("Pano queimado", "#2a201c"), "g": ("Fogo", "#ff8a2a"), "k": ("Miolo do fogo", "#ffe07a")}, 128, **arma("objeto", "L", pontas=[(0, 0, 0.66), (0, 0, -0.30)], jeito="erguer"))
def mao_neandertal_esq():
    t = np.linspace(0, 1, 18)
    out = [L(tubo(np.c_[0.006 * np.sin(t * 6), 0.006 * np.sin(t * 5), -0.28 + 0.66 * t], 0.0185 * (1 + 0.08 * np.sin(t * 30)), 9), "a", "couro", plana=False, trama="madeira", dobra=0.2, teto=400, quina=False)]
    o = divide(torno([(0.020, 0.30), (0.044, 0.34), (0.052, 0.41), (0.040, 0.47), (0.001, 0.49)], 14), 1)
    co = pontos(o)
    out.append(L(move(o, co + normais(o) * (0.010 * ruido(co, 30, 2))[:, None]), "v", "pano", teto=400))
    r = np.random.default_rng(5)
    for i in range(9):
        a = i * 2.4
        k = 0.030 if i else 0.0
        h = 0.26 if i == 0 else r.uniform(0.13, 0.21)
        p0 = np.array([math.sin(a) * k, math.cos(a) * k, 0.39])
        pts = [p0, p0 + [math.sin(a) * 0.026, math.cos(a) * 0.026, h * 0.45], p0 + [math.sin(a + 0.9) * 0.012, math.cos(a + 0.9) * 0.012, h]]
        c = curva(pts, 12)
        u = np.linspace(0, 1, 12)
        for z, e in (("g", 1.0), ("k", 0.55)):
            out.append(L(tubo(p0 + (c - p0) * (1 if z == "g" else 0.70) + [0, 0, 0.0 if z == "g" else 0.004], (0.034 * np.sin(np.minimum(u * 1.25 + 0.22, 1) * math.pi) ** 0.8 + 0.001) * e * (1.15 if i == 0 else 0.8), 8), z, "luz", teto=100))
    return out


@peca("roupa-selvagem", {"d": ("Couro", "#6a4426"), "l": ("Folhas", "#4f8a3a"), "k": ("Folhas claras", "#a8c850"), "p": ("Onça", "#d9983f"), "n": ("Pintas", "#3a2216"), "o": ("Ossos", "#efe4c8"), "f": ("Penas", "#d2412a"), "b": ("Penas azuis", "#1f8fb0"), "r": ("Pintura", "#f2ead8"), "v": ("Cipó", "#4a3a22"), "g": ("Âmbar", "#ffb43a"), "s": ("Sola", "#3a281c")}, cano=0.52, **BARRA(1.0, True), cos=1.95, aba={"altura": 2.4, "dentro": False})
def selvagem():
    corpo_, al = Alvo(C.objeto()), Alvo()
    onca = lambda q, n, t: _pintas(q)  # noqa: E731
    p = _faixa_no_peito("d", trama="couro")
    # colete curto de couro trançado, aberto, com barra de folhas
    j, t, m = jaqueta("d", None, 0.095, 1.98, 0, 0.026, 0.03, "couro", "couro", abre=lambda z: 0.080 + 0.08 * np.clip((2.45 - z) / 0.5, 0, 1))
    p += j[:1]
    aj = Alvo(t, C.objeto())
    for z in np.linspace(2.06, 2.30, 5):
        for s in (1, -1):
            x = np.linspace(-0.075, 0.075, 9)
            p.append(Peca(tubo(np.array([no_peito_de(aj, z + s * 0.026 * (u / 0.075), u, 0.010)[0] for u in x]), 0.0052, 5), "v", "couro", plana=True, teto=80))
    # pele de onça no ombro esquerdo, com a cabeça como ombreira
    q = mantelete(0.42, 0.050, "p", "pano", "pelo", forro="d", corte=lambda a: 0.30 + 0.70 * passo(-0.15, 0.45, np.sin(a - 0.1)) * (1 + 0.10 * np.sin(a * 11)), estampa=onca, zona2="n", manga=0.9)
    p += q
    p += _onca_no_ombro(1)
    # ombro direito: folhas e penas
    e, w = ombro(-1, 0.142), peso_ombro(-1)
    for fila, (v, comp, zs) in enumerate(((0.80, 0.13, "lk"), (0.40, 0.15, "kl"), (0.02, 0.17, "ll"))):
        Q = [e.raio(e.projeta(-u, v)[0], 0) for u in np.linspace(-0.95, 0.95, 8)]
        for k, z in enumerate(zs):
            sel = range(k, 8, 2)
            p.append(serie([Q[i][0] + Q[i][1] * (0.030 - 0.007 * fila) for i in sel], [Q[i][1] for i in sel], [(-0.75, (i - 3.5) * 0.14, -0.75) for i in sel], comp, 0.062, z, levanta=0.28, pesos=w, treme=0.10, forma={"curva_": -0.18, "cava": 0.35}, semente=fila * 2 + k))
    # pintura no peito e nos braços
    risco_ = lambda pts, larg: Peca(fita(np.array([a + n * 0.0016 for a, n in pts]), np.array([n for _, n in pts]), larg, 0.0012), "r", "pano", plana=True, teto=80)  # noqa: E731
    for v in (0.46, 0.58):
        a_, b_ = J["upperarm01.R"], J["lowerarm01.R"]
        k = [corpo_.perto(a_ + (b_ - a_) * v + z) for z in _roda(b_ - a_, 0.085, 28)]
        p.append(_de(risco_(k + k[:1], 0.022), "cima", "upperarm01.R"))
    for s in (1, -1):
        for h in (1.98, 1.93):
            p.append(risco_([no_peito_de(corpo_, h + 0.02 * math.cos(u * 3), s * (0.030 + 0.075 * u), 0) for u in np.linspace(0, 1, 9)], 0.014))
    # colar de garras e âmbar
    x = np.linspace(-1.25, 1.25, 11)
    Q = [no_peito_de(Alvo(t, q[0].obj, C.objeto()), 2.41 - 0.150 * math.cos(k * 0.92), 0.155 * math.sin(k), 0.016) for k in x]
    p += [Peca(tubo(np.array([a for a, _ in Q]), 0.0055, 6), "v", "couro", plana=True, teto=220), Peca(junta([dente(a + n * 0.006, (k * 0.15, -0.15, -1), 0.060 + 0.030 * math.cos(k), 0.0125, curva_=-0.25, lado=(np.sign(k + 0.01), 0, 0)) for i, ((a, n), k) in enumerate(zip(Q, x)) if i != 5]), "o", "osso", plana=True, pesos="spine01", teto=1100)]
    p += gema(Q[5][0] - [0, 0, 0.022], Q[5][1], 0.026, "g", "v", pesos="spine01")
    p += _cipo(Alvo(t, C.objeto()), "v")[:1]
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.24), (1.5, 0.28), (1.6, 0.90), (0, 0.98)]), "d", "couro", off=0.012, esp=0.012, passo=0.014)
        a_, b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
        k = [Alvo(p[-1].obj).perto(a_ + (b_ - a_) * 0.28 + z) for z in _roda(b_ - a_, 0.10, 10)]
        p.append(serie([a for a, _ in k], [n for _, n in k], a_ - b_, 0.11, 0.034, "f" if s > 0 else "b", levanta=0.40, treme=0.15, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", forma={"curva_": -0.15, "cava": 0.35}))
    # saia de couro com camadas de folhas e penas nas laterais
    c = saia(al, 1.945, 1.32, 0.09, 13, 4, 5, 0.014, zona="d", classe="couro", trama="couro", corte=rasgado(0.86, 0.13, 6), nome="tanga", parte="baixo", pesponto=False, beira=[(0, 0.006, -0.3)], topo=0.022)
    ac = Alvo(c[0].obj)
    for i, (z, comp, zona, n) in enumerate(((1.64, 0.25, "l", 26), (1.71, 0.24, "k", 25), (1.78, 0.23, "l", 24), (1.85, 0.21, "k", 23), (1.905, 0.19, "l", 22))):
        P_, N = pontos_em_volta(ac, z, n)
        x = serie(P_ + N * (0.010 + 0.007 * i), N, (0, 0, -1), comp, 0.092, zona, parte="baixo", levanta=0.16, treme=0.16, grade=c[0].grade, forma={"curva_": -0.14, "cava": 0.35}, semente=12 + i)
        c.append(x)
    c += cinta(ac, "v", None, 1.935, 0.056, fivela_=False)
    f = tabardo(ac, 1.92, 0.92, 0.26, "p", False, beira=[(0, 0.008, -0.2)], estampa=onca, zona2="n", nome="tanga-frente", bico=0.35, parte="baixo", trama="pelo")
    b = bota_de_pele("d", "p", "s", 0.52, comp=0.085, amarra="v")
    for s in (1, -1):
        j_, k_ = J["foot.L" if s > 0 else "foot.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
        meio = j_ + (k_ - j_) * 0.50
        w = "lowerleg01.L" if s > 0 else "lowerleg01.R"
        k = [corpo_.perto(meio + v) for v in _roda((0, 0, 1), 0.13, 24)]
        b.append(Peca(fita(np.array([a + n * 0.006 for a, n in k]), np.array([n for _, n in k]), 0.030, 0.008, volta=True), "v", "couro", "pes", "corda", 0, pesos=w, teto=260))
        k = [corpo_.perto(meio + v) for v in _roda((0, 0, 1), 0.13, 9)]
        b.append(serie([a + n * 0.010 for a, n in k], [n for _, n in k], (0, 0, -1), 0.13, 0.036, "f" if s > 0 else "b", parte="pes", levanta=0.16, treme=0.1, pesos=w, forma={"curva_": -0.12, "cava": 0.35}))
    return p + c + f + b


def _pintas(q, escala=0.052):
    """Rosetas de onça: manchas em anel aberto, com um miolo."""
    r = np.random.default_rng(6)
    g = np.floor(q / escala)
    out = np.zeros(len(q))
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                k = g + [dx, dy, dz]
                h = np.sin(k @ np.array([[127.1, 311.7, 74.7], [269.5, 183.3, 246.1], [113.5, 271.9, 124.6]]).T) * 43758.5453
                c = (k + 0.5 + 0.42 * (h - np.floor(h) - 0.5) * 2) * escala
                d = np.linalg.norm(q - c, axis=1) / escala
                a = np.arctan2(q[:, 2] - c[:, 2], q[:, 0] - c[:, 0] + 0.6 * (q[:, 1] - c[:, 1]))
                anel_ = passo(0.105, 0.070, np.abs(d - 0.40)) * (np.sin(a * 2 + h[:, 0] % 6.28) > -0.72)
                out = np.maximum(out, np.maximum(anel_, 0.0))
    _ = r
    return out


def _onca_no_ombro(s):
    """Cabeça de felino deitada no ombro: orelhas, focinho e presas de sabre."""
    e, w = ombro(s, 0.150), peso_ombro(s)
    f = np.array([s * 0.62, -0.66, 0.42])
    f /= np.linalg.norm(f)
    b = para(f, (0, 0, 1))
    b[:, 0] *= 1
    c = e.c + np.array([s * 0.020, -0.010, 0.095])
    em = lambda x, y, z: c + b[:, 0] * x + b[:, 1] * y + b[:, 2] * z  # noqa: E731
    k = dict(pesos=w)
    vol = [esfera(em(0, 0, 0), (0.108, 0.086, 0.110), 22, 14, b), esfera(em(0, -0.022, 0.092), (0.060, 0.044, 0.058), 16, 12, b), esfera(em(0.034, -0.030, 0.118), (0.034, 0.030, 0.034), 12, 9, b), esfera(em(-0.034, -0.030, 0.118), (0.034, 0.030, 0.034), 12, 9, b)]
    o = funde(junta(vol), 0.009, 3)
    out = [Peca(o, "p", "pano", trama="pelo", dobra=0.1, estampa=lambda q, n, t: _pintas(q, 0.040) * (((q - c) @ b[:, 2]) < 0.085), zona2="n", teto=1300, **k)]
    pl = dict(plana=True, **k)
    out += [Peca(esfera(em(0, -0.006, 0.150), (0.020, 0.013, 0.012), 12, 8, b), "n", "placa", teto=140, **pl), Peca(junta([esfera(em(x, 0.026, 0.092), (0.0155, 0.0115, 0.010), 12, 8, b) for x in (-0.046, 0.046)]), "g", "luz", teto=260, **pl)]
    for x in (-1, 1):
        lin = [np.array([em(x * 0.066 + u * 0.034 * (1 - t**1.6), 0.062 + 0.052 * t, -0.010 + 0.014 * (1 - u * u)) for u in np.linspace(-1, 1, 7)]) for t in np.linspace(0, 1, 6)]
        q = folha_de(lin)
        espessa(q, 0.008, 0)
        out.append(Peca(q, "p", "pano", trama="pelo", dobra=0, teto=200, **k))
    out.append(Peca(junta([dente(em(x, -0.044, 0.126), b @ np.array([0, -1, 0.05]), 0.105, 0.0125, curva_=0.16, lado=-b[:, 2]) for x in (-0.030, 0.030)]), "o", "osso", teto=260, **pl))
    return out


@peca("chapeu-selvagem", {"o": ("Crânio", "#efe4c8"), "f": ("Penas", "#d2412a"), "b": ("Penas azuis", "#1f8fb0"), "k": ("Penas claras", "#ffc93a"), "v": ("Tira", "#4a3a22"), "n": ("Fundo dos olhos", "#2a1a12")}, 256, **touca(2.905, (0.176, 0.198, 0.150)))
def chapeu_selvagem():
    """Crânio de dentes-de-sabre erguido na testa, com um cocar de penas atrás."""
    f = np.array([0, -0.92, 0.36])
    f /= np.linalg.norm(f)
    c = np.array([0, -0.120, 2.975])
    b = para(f, (0, 0.3, 1))
    b[:, 0] *= 1 if b[0, 0] > 0 else -1
    em = lambda x, y, z: c + b[:, 0] * x + b[:, 1] * y + b[:, 2] * z  # noqa: E731
    vol = [esfera(em(0, 0.020, 0), (0.150, 0.098, 0.150), 26, 18, b), esfera(em(0, -0.004, 0.130), (0.078, 0.054, 0.110), 18, 12, b)] + [esfera(em(s * 0.105, -0.024, 0.060), (0.036, 0.030, 0.080), 14, 10, b) for s in (1, -1)] + [esfera(em(s * 0.034, -0.026, 0.205), (0.036, 0.034, 0.042), 12, 9, b) for s in (1, -1)]
    o = funde(junta(vol), 0.012, 3)
    co, loc = pontos(o), None
    loc = (co - c) @ b
    cava = np.exp(-(((np.abs(loc[:, 0]) - 0.066) / 0.030) ** 2) - ((loc[:, 1] - 0.024) / 0.026) ** 2) * (loc[:, 2] > 0.02)
    nariz = np.exp(-((loc[:, 0] / 0.020) ** 2) - ((loc[:, 1] + 0.004) / 0.020) ** 2) * (loc[:, 2] > 0.19)
    move(o, co - b[:, 2] * (0.052 * cava + 0.034 * nariz)[:, None])
    recorta(o, lambda q: 2.885 - q[:, 2] - 0.4 * np.clip(-(q[:, 1] + 0.24), 0, 1))
    out = [P(o, "o", "osso", trama="osso", dobra=0.5, pinta=lambda q, n, t: (1.02 - 0.55 * np.exp(-(((np.abs((q - c) @ b[:, 0]) - 0.066) / 0.030) ** 2) - (((q - c) @ b[:, 1] - 0.024) / 0.026) ** 2) * (((q - c) @ b[:, 2]) > 0.0))[:, None] * np.ones(3), teto=1900)]
    out.append(P(junta([dente(em(s * 0.040, -0.044, 0.205), b @ np.array([0, -1, 0.10]), 0.190, 0.0205, curva_=0.24, lado=-b[:, 2]) for s in (1, -1)]), "o", "osso", plana=True, teto=400))
    out.append(P(junta([dente(em(x, -0.046, 0.232 - abs(x) * 1.2), b @ np.array([0, -1, 0.05]), 0.030, 0.0065, curva_=0.1) for x in (-0.018, -0.006, 0.006, 0.018)]), "o", "osso", plana=True, teto=300))
    out.append(P(volta(0.178, 0.200, 2.900, 0.036, 0.008), "v", "couro", plana=True, teto=700))
    for fila, (n, h0, z, y) in enumerate(((13, 0.40, "f", 0.060), (12, 0.29, "b", 0.040), (11, 0.19, "k", 0.020))):
        a = np.linspace(-1.45, 1.45, n)
        P_ = [np.array([math.sin(x) * 0.130, y + 0.015, 2.990 + math.cos(x) * 0.055]) for x in a]
        d = [(math.sin(x), 0.35, math.cos(x) + 0.05) for x in a]
        out.append(P(serie(P_, [(0, -1, 0.25)] * n, d, [h0 * (0.80 + 0.20 * math.cos(x)) for x in a], 0.066 - 0.008 * fila, z, levanta=-0.05, treme=0.02, varia=0.04, forma={"curva_": 0.06, "cava": 0.30}).obj, z, plana=True, teto=1200))
    return out


@peca("mao-selvagem", {"a": ("Haste", "#6b4a2c"), "o": ("Ponta de osso", "#efe4c8"), "v": ("Cipó", "#4a3a22"), "f": ("Penas", "#d2412a"), "b": ("Penas azuis", "#1f8fb0"), "g": ("Âmbar", "#ffb43a")}, 256, **arma("haste", pontas=[(0, 0, 1.66), (0, 0, -1.16)], fio=[[1.20, 0.06], [1.64, 0.0]]))
def mao_selvagem():
    torto = lambda k: (0.008 * math.sin(k * 11), 0.012 * math.sin(k * 7), 0)  # noqa: E731
    out = [vara(-1.14, 1.14, 0.0195, "a", curva_=torto), cabo(-0.15, 0.15, 0.0245, "v")]
    perfil = [(1.06, 0, 0.024, 0.024), (1.16, 0, 0.056, 0.056), (1.28, 0, 0.064, 0.064), (1.46, 0, 0.042, 0.042), (1.66, 0, 0.001, 0.001)]
    dentado = []
    for i, z in enumerate(np.linspace(1.06, 1.66, 19)):
        a = float(np.interp(z, [p[0] for p in perfil], [p[2] for p in perfil]))
        dentado.append((z, 0, a * (1.12 if i % 2 else 0.92) + 0.0005, a * (0.92 if i % 2 else 1.12) + 0.0005))
    out.append(M(lamina_de(dentado, 0.030), "o", "osso", teto=500))
    x = np.linspace(0, 5 * 2 * math.pi, 110)
    out.append(M(tubo(np.c_[np.sin(x) * 0.0275, np.cos(x) * 0.0275, np.linspace(1.00, 1.14, 110)], 0.0068, 6), "v", "couro", teto=700))
    out.append(M(esfera((0.030, 0, 1.07), (0.016, 0.022, 0.022), 12, 9), "g", "luz", teto=180))
    for i, (z, y, comp) in enumerate((("f", 0.024, 0.24), ("b", -0.022, 0.27), ("f", 0.004, 0.20))):
        pts = [(0.014, y, 1.00), (0.022, y * 2.4, 0.92), (0.022, y * 3.2, 1.0 - comp)]
        c = curva(pts, 12)
        u = np.linspace(0, 1, 12)
        out.append(M(fita(c, np.broadcast_to([1.0, 0, 0], c.shape), 0.046 * np.sin(np.minimum(u * 0.9 + 0.16, 1) * math.pi) ** 0.7 + 0.002, 0.003), z, "pano", mole=(f"pena{i}", pts, 3), teto=100))
    return out + [anel_na_vara(z, 0.024, 0.030, "v", "R", "couro") for z in (0.62, 0.30, -0.30)]


@peca("roupa-presas", {"o": ("Ossos", "#efe2c4"), "q": ("Ossos velhos", "#b89f78"), "d": ("Couro", "#4a3020"), "e": ("Escamas", "#4a5a3a"), "p": ("Pele de mamute", "#7a5236"), "g": ("Âmbar", "#ffa62e"), "v": ("Tendões", "#8c2f1f"), "c": ("Couro escuro", "#2f2018"), "s": ("Sola", "#1f150f")}, cano=0.66, **FARDA)
def presas():
    """Armadura feita do esqueleto de um tiranossauro."""
    p = malha_justa("e", "couro", "escama", 0.014, 1.95)
    bt = bota("c", "s", 0.66, folga=0.018, larga=1.2, salto=0.018, costura=False)
    al, ab_ = Alvo(p[0].obj), Alvo(bt[0].obj)
    # costelas de verdade em volta do tronco, presas a uma espinha
    osso_ = dict(classe="osso", trama="osso", dobra=0.4)
    esp = [nas_costas_de(al, z, 0, 0.030)[0] for z in np.linspace(2.48, 1.92, 9)]
    for i, q in enumerate(esp):
        p.append(Peca(esfera(q, (0.036, 0.030, 0.030), 12, 9), "o", plana=True, classe="osso", pesos=None, teto=160))
        p.append(Peca(dente(q + [0, 0.018, 0], (0, 1, 0.30), 0.100 - 0.006 * i, 0.020, curva_=-0.2), "q", "osso", plana=True, teto=100))
    for i in range(6):
        z = 2.39 - i * 0.076
        for s in (1, -1):
            u = np.linspace(math.pi - 0.12, 0.17 + 0.045 * i, 28)
            c = []
            for k in u:
                w = np.array([math.sin(k) * s, -math.cos(k), 0])
                h = z - 0.120 * (1 - (k / math.pi)) ** 1.1 + 0.030 * math.sin(k)
                x, n = al.raio(w * 0.60 + [0, 0.02, h], -w)
                if x is not None:
                    c.append(x + w * (0.028 + 0.010 * math.sin(k)))
            if len(c) > 6:
                t = np.linspace(0, 1, len(c))
                p.append(Peca(tubo(suaviza(np.array(c), 5), 0.0205 * (1 - 0.62 * t**2.2), 9), "o", teto=460, **osso_))
    k = np.array([no_peito_de(al, z, 0, 0.030)[0] for z in np.linspace(2.36, 2.05, 9)])  # esterno
    p.append(Peca(tubo(k, 0.0225 * (1 + 0.25 * np.abs(np.linspace(-1, 1, 9)) ** 3), 9), "q", teto=300, **osso_))
    for z in (2.30, 2.14, 2.00):  # tendões que amarram as pontas
        a, b = no_peito_de(al, z, -0.045, 0.034)[0], no_peito_de(al, z - 0.03, 0.045, 0.034)[0]
        p.append(Peca(tubo([a, (a + b) / 2 + [0, -0.006, 0.006], b], 0.0065, 6), "v", "couro", plana=True, teto=60))
    q, n = no_peito_de(al, 2.36, 0, 0.034)
    p += gema(q, n, 0.036, "g", "o", pesos="spine01", lados_=7) + [Peca(junta([dente(q + [s * 0.030, -0.004, 0.010], (s * 1.0, -0.10, 0.35), 0.120, 0.020, curva_=-0.35) for s in (1, -1)]), "q", "osso", plana=True, pesos="spine01", teto=260)]
    # manto de mamute e ombreiras em crânio com chifres (triceratops)
    P_, N, F = nos_ombros(al, (0.120, 0.145, 0.170, 0.195, 0.220, 0.245), (30, 34, 38, 42, 46, 48))
    k = P_[:, 1] > -0.075  # na frente fica aberto: as costelas aparecem
    p.append(pelagem(P_[k] + N[k] * 0.014, N[k], F[k], 0.165, 0.0170, 3, "p", solta=0.26, tons=("#a2a2a2", "#dcdcdc", "#ffffff")))
    for s in (1, -1):
        e, w = ombro(s, 0.156), peso_ombro(s)
        f = np.array([s * 0.78, -0.40, 0.48])
        f /= np.linalg.norm(f)
        b = para(f, (0, 0, 1))
        c = e.c + np.array([s * 0.015, 0, 0.085])
        em = lambda x, y, z, c=c, b=b: c + b[:, 0] * x + b[:, 1] * y + b[:, 2] * z  # noqa: E731
        vol = [esfera(em(0, 0, 0), (0.118, 0.090, 0.110), 20, 14, b), esfera(em(0, -0.030, 0.105), (0.056, 0.050, 0.070), 14, 10, b)]
        o = funde(junta(vol), 0.010, 3)
        co = pontos(o)
        loc = (co - c) @ b
        cava = np.exp(-(((np.abs(loc[:, 0]) - 0.052) / 0.022) ** 2) - ((loc[:, 1] - 0.012) / 0.020) ** 2) * (loc[:, 2] > 0.02)
        move(o, co - b[:, 2] * (0.036 * cava)[:, None])
        p.append(Peca(o, "o", pesos=w, teto=1000, pinta=lambda q, n, t, c=c, b=b: (1.02 - 0.55 * np.exp(-(((np.abs((q - c) @ b[:, 0]) - 0.052) / 0.024) ** 2) - (((q - c) @ b[:, 1] - 0.012) / 0.022) ** 2) * (((q - c) @ b[:, 2]) > 0))[:, None] * np.ones(3), **osso_))
        p.append(Peca(junta([dente(em(x, 0.052, 0.066), b @ np.array([x * 2.2, 0.85, 0.75]), 0.230, 0.026, curva_=-0.18, lado=b[:, 1]) for x in (-0.052, 0.052)] + [dente(em(0, 0.004, 0.165), b @ np.array([0, 0.8, 0.8]), 0.085, 0.017)]), "q", "osso", plana=True, pesos=w, teto=500))
        # leque ósseo atrás da cabeça
        u = np.linspace(-1.35, 1.35, 21)
        lin = [np.array([em(math.sin(k) * (0.060 + 0.150 * t), math.cos(k) * (0.050 + 0.140 * t) + 0.010, -0.030 - 0.080 * t + 0.030 * t * t) * 1.0 for k in u]) for t in np.linspace(0, 1, 6)]
        lin[-1] = np.array([em(math.sin(k) * 0.218 * (1 + 0.05 * abs(math.sin(k * 6))), math.cos(k) * 0.198 * (1 + 0.05 * abs(math.sin(k * 6))) + 0.010, -0.084) for k in u])
        g = folha_de(lin)
        espessa(g, 0.014, 0)
        p.append(Peca(divide(g, 1), "q", pesos=w, teto=700, **osso_))
        # braços: rádio e ulna por fora, com garras
        a_, b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
        d = (b_ - a_) / np.linalg.norm(b_ - a_)
        for v in (np.array([s * 0.35, -0.55, 0.75]), np.array([s * 0.35, 0.55, 0.75])):
            v = v - d * (v @ d)
            v /= np.linalg.norm(v)
            c = np.array([a_ + (b_ - a_) * t + v * (0.082 - 0.012 * math.sin(t * math.pi)) for t in np.linspace(0.04, 0.98, 14)])
            p.append(Peca(tubo(c, 0.0175 * (1 + 0.45 * np.abs(np.linspace(-1, 1, 14)) ** 4), 8), "o", pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", teto=360, **osso_))
        for t in (0.30, 0.70):
            k = _roda(d, 0.098, 26)
            p.append(Peca(tubo(a_ + (b_ - a_) * t + k, 0.0072, 6, volta=True), "v", "couro", plana=True, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", teto=260))
        # pernas: joelheira de vértebra e caneleira de fêmur
        kn, ft = J["lowerleg01.L" if s > 0 else "lowerleg01.R"], J["foot.L" if s > 0 else "foot.R"]
        p.append(Peca(esfera(kn + [0, -0.075, 0.010], (0.062, 0.036, 0.056), 16, 12), "o", parte="baixo", pesos="lowerleg01.L" if s > 0 else "lowerleg01.R", teto=300, **osso_))
        p.append(Peca(dente(kn + [0, -0.105, 0.016], (0, -0.75, 0.75), 0.090, 0.020, curva_=0.1), "q", "osso", "baixo", plana=True, pesos="lowerleg01.L" if s > 0 else "lowerleg01.R", teto=100))
        c = np.array([ab_.raio(kn + (ft - kn) * t + [0, -0.6, 0], (0, 1, 0))[0] + [0, -0.006, 0] for t in np.linspace(0.42, 0.84, 16)])
        p.append(Peca(tubo(c, 0.0260 * (1 + 0.40 * np.abs(np.linspace(-1, 1, 16)) ** 4), 9), "o", parte="pes", pesos="lowerleg02.L" if s > 0 else "lowerleg02.R", teto=400, **osso_))
        # garras do bicho por cima da bota
        for i in range(3):
            q = np.array([ft[0] + s * 0.012 + (i - 1) * 0.040, -0.205, 0.105])
            p.append(Peca(dente(q, (0.12 * (i - 1), -0.80, 0.18), 0.105, 0.020, curva_=-0.75), "q", "osso", "pes", plana=True, pesos="foot.L" if s > 0 else "foot.R", teto=110))
    # saia: couro, e a mandíbula aberta como cinto
    k = tanga(al, "c", "p", 1.88, 1.20, comp=0.13)
    for x in k:
        x.parte = "cima"
    p += k
    ac = Alvo(k[0].obj)
    a = np.linspace(-1.15, 1.15, 26)
    c = np.array([ac.raio(np.array([math.sin(u), -math.cos(u), 0]) * 1.2 + [0, 0.02, 1.85 - 0.035 * math.cos(u)], -np.array([math.sin(u), -math.cos(u), 0]))[0] + np.array([math.sin(u), -math.cos(u), 0]) * 0.034 for u in a])
    p.append(Peca(tubo(c, 0.0265 * (1 - 0.25 * np.abs(np.linspace(-1, 1, 26))), 9), "o", pesos="root", teto=600, **osso_))
    p.append(Peca(junta([dente(c[i] - [0, 0, 0.018], (math.sin(a[i]) * 0.25, -math.cos(a[i]) * 0.25, -1), 0.062 + 0.030 * (i % 2), 0.0135, curva_=0.1, lado=(0, 0, 1)) for i in range(2, 24, 2)]), "o", "osso", plana=True, pesos="root", teto=1000))
    p += tabardo(al, 1.84, 0.86, 0.34, "e", zona2="v", beira=[(0, 0.008, -0.3)], trama="escama", bico=0.25, nome="couro")
    for x in p[-2:]:
        x.classe = "couro"
    # a cauda: vértebras que balançam
    pts = [(0, 0.17, 1.80), (0, 0.32, 1.62), (0.02, 0.48, 1.34), (0.05, 0.64, 1.04), (0.10, 0.82, 0.80), (0.16, 1.04, 0.70)]
    c = curva(pts, 60)
    g = Corda(pts, "root", "cauda", 7)
    out = []
    for i, x in enumerate(np.linspace(0, 0.97, 15)):
        k = int(x * 59)
        r = 0.082 * (1 - 0.74 * x)
        d = c[min(k + 1, 59)] - c[max(k - 1, 0)]
        out += [torno([(r * 0.62, -r * 0.85), (r, -r * 0.55), (r * 0.72, 0), (r, r * 0.55), (r * 0.62, r * 0.85)], 10, c[k], d)]
        out.append(dente(c[k] + [0, r * 0.3, r * 0.6], (0, 0.45, 1.0), 0.130 * (1 - 0.55 * x), 0.024 * (1 - 0.5 * x), curva_=0.1))
        out += [dente(c[k] + [s * r * 0.7, 0, 0], (s, 0.15, -0.15), 0.075 * (1 - 0.8 * x), 0.017 * (1 - 0.5 * x), curva_=-0.1) for s in (1, -1) if x < 0.7]
    p.append(Peca(junta(out), "o", "osso", plana=True, grade=g, teto=5200))
    return p + bt + luvas("d", False, 0.1) + nos_dois(lambda s: _unhas(s, "q", 0.045, 0.0110))


@peca("chapeu-presas", {"o": ("Crânio", "#efe2c4"), "q": ("Dentes", "#fbf3dc"), "g": ("Âmbar", "#ffa62e"), "p": ("Pele de mamute", "#7a5236"), "d": ("Forro", "#2f2018")}, 512, **touca(2.64, (0.186, 0.210, 0.215), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_presas():
    """O crânio do tiranossauro como elmo: o rosto aparece dentro da boca aberta."""
    cima, frente = np.array([0, -0.10, 0.99]), np.array([0, -0.99, -0.10])
    cima, frente = cima / np.linalg.norm(cima), frente / np.linalg.norm(frente)
    c = np.array([0, -0.030, 3.040])
    b = np.stack([np.array([1.0, 0, 0]), cima, frente], 1)
    em = lambda x, y, z: c + b @ np.array([x, y, z])  # noqa: E731
    vol = [esfera(em(0, 0.0, -0.030), (0.216, 0.130, 0.215), 28, 20, b), esfera(em(0, -0.010, 0.170), (0.135, 0.090, 0.190), 24, 16, b), esfera(em(0, -0.022, 0.330), (0.098, 0.066, 0.100), 18, 14, b)] + [esfera(em(s * 0.135, 0.028, 0.080), (0.048, 0.052, 0.110), 14, 10, b) for s in (1, -1)] + [esfera(em(s * 0.180, -0.040, -0.060), (0.045, 0.100, 0.110), 14, 10, b) for s in (1, -1)]
    o = funde(junta(vol), 0.013, 3)
    co = pontos(o)
    loc = (co - c) @ b
    olho = np.exp(-(((loc[:, 2] - 0.075) / 0.040) ** 2) - ((loc[:, 1] - 0.028) / 0.036) ** 2) * (np.abs(loc[:, 0]) > 0.08)
    fen = np.exp(-(((loc[:, 2] - 0.205) / 0.045) ** 2) - ((loc[:, 1] + 0.004) / 0.028) ** 2) * (np.abs(loc[:, 0]) > 0.05)
    nar = np.exp(-(((loc[:, 2] - 0.375) / 0.024) ** 2) - ((loc[:, 1] - 0.012) / 0.020) ** 2) * (np.abs(loc[:, 0]) > 0.02)
    move(o, co - np.c_[np.sign(loc[:, 0]) * (0.050 * olho + 0.030 * fen + 0.020 * nar), 0 * loc[:, 0], 0 * loc[:, 0]])
    # por baixo a cabeça de quem veste entra: corta o palato e abre o casco
    recorta(o, lambda q: -((q - c) @ cima) - 0.058 - 0.05 * passo(0.10, -0.05, (q - c) @ frente))
    casco = esfera((0, -0.012, 2.80), (0.180, 0.203, 0.235), 30, 22)
    _ = casco
    sombra_ = lambda q, n, t: (1.02 - 0.62 * np.clip(np.exp(-((((q - c) @ frente - 0.075) / 0.040) ** 2) - (((q - c) @ cima - 0.028) / 0.036) ** 2) * (np.abs(q[:, 0]) > 0.08) + 0.8 * np.exp(-((((q - c) @ frente - 0.205) / 0.045) ** 2) - (((q - c) @ cima + 0.004) / 0.028) ** 2) * (np.abs(q[:, 0]) > 0.05), 0, 1))[:, None] * np.ones(3)  # noqa: E731
    out = [P(o, "o", "osso", trama="osso", dobra=0.5, pinta=sombra_, forro="d", teto=3200)]
    out += [P(junta([esfera(em(s * 0.112, 0.026, 0.078), (0.020, 0.024, 0.026), 14, 10, b) for s in (1, -1)]), "g", "luz", plana=True, teto=400)]
    # dentes de cima, em toda a volta da boca
    al = Alvo(o)
    dentes = []
    for i, z in enumerate(np.linspace(0.080, 0.400, 9)):
        for s in (1, -1):
            w = float(np.interp(z, (0.08, 0.20, 0.33, 0.42), (0.150, 0.118, 0.088, 0.040)))
            h = (0.066, 0.092, 0.074, 0.100)[i % 4] * (0.75 if z > 0.34 else 1)
            dentes.append(dente(em(s * w, -0.060, z), -cima + frente * 0.12, h, 0.0150, curva_=0.12, lado=-frente))
    out.append(P(junta(dentes), "q", "osso", plana=True, teto=2200))
    # mandíbula de baixo, em volta do queixo
    u = np.linspace(-1, 1, 30)
    m = np.c_[np.sin(u * 1.45) * 0.205, -0.020 - np.cos(u * 1.45) * 0.275, 2.545 + 0.215 * np.abs(u) ** 2.2]
    out.append(P(tubo(m, 0.0275 * (1 + 0.45 * np.abs(u) ** 3), 9), "o", "osso", trama="osso", dobra=0.4, teto=700))
    out.append(P(junta([dente(m[i] + [0, 0, 0.018], (m[i][0] * 0.4, -0.15, 1), 0.050 + 0.024 * (i % 2), 0.0125, curva_=0.1, lado=(0, 1, 0)) for i in range(5, 26, 2)]), "q", "osso", plana=True, teto=1000))
    # crista e juba de mamute atrás
    r = np.random.default_rng(4)
    pts, nor, rumo = [], [], []
    for z in np.linspace(2.99, 2.62, 8):
        for x in np.linspace(-0.165, 0.165, 9):
            k = np.array([x, 0.0, z])
            q = np.array([x, math.sqrt(max(0.215**2 - x * x, 0.0025)) + 0.012 - 0.25 * max(z - 2.86, 0), z])
            pts.append(q), nor.append((x * 3, 1.0, 0.2)), rumo.append((x * 1.5, 0.35, -1.0))
            _ = k
    nor = np.array(nor) / np.linalg.norm(nor, axis=1, keepdims=True)
    out.append(pelagem(np.array(pts), nor, np.array(rumo) + r.normal(0, 0.1, (len(pts), 3)), 0.170, 0.028, 2, "p", "cabeca", "head", cai=0.2, solta=0.25))
    _ = al
    return out


@peca("mao-presas", {"o": ("Fêmur", "#efe2c4"), "q": ("Dentes", "#fbf3dc"), "v": ("Tendões", "#8c2f1f"), "g": ("Âmbar", "#ffa62e"), "d": ("Couro", "#4a3020")}, 256, **arma("pesada", pontas=[(0, 0.32, 1.16), (0, 0, 1.32), (0, 0, -0.44)], fio=[[0.56, 0.24], [1.22, 0.26]]))
def mao_presas():
    """Um fêmur com meia mandíbula amarrada: os dentes são o fio."""
    t = np.linspace(0, 1, 34)
    c = np.c_[0 * t, 0.012 * np.sin(t * 3.0), -0.42 + 1.62 * t]
    r = 0.0235 * (1 + 0.85 * np.abs(2 * t - 1) ** 7)
    osso_ = dict(classe="osso", plana=False, trama="osso", dobra=0.3, quina=False)
    out = [M(tubo(c, r, 11), "o", teto=700, **osso_)] + [M(esfera((0, y, z), 0.036, 12, 9), "o", "osso", teto=220) for y, z in ((0.028, 1.215), (-0.028, 1.215), (0.026, -0.435), (-0.026, -0.435))]
    m = curva([(0, 0.020, 0.44), (0, 0.100, 0.52), (0, 0.150, 0.74), (0, 0.160, 0.98), (0, 0.100, 1.20), (0, 0.010, 1.30)], 34)
    k = np.linspace(-1, 1, 34)
    a = np.linspace(0, 2 * math.pi, 10, endpoint=False)
    out.append(M(tubo(m, 0.040 * (1 - 0.35 * np.abs(k) ** 2), perfil=np.c_[np.cos(a) * 0.55, np.sin(a)]), "o", teto=700, **osso_))
    d = np.gradient(m, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    fora = np.c_[0 * k, d[:, 2], -d[:, 1]]
    out.append(M(junta([dente(m[i] + fora[i] * 0.020, fora[i] + d[i] * 0.25, 0.120 * (0.75 + 0.35 * (i % 4 == 0)) * (1 - 0.35 * abs(k[i])), 0.0210, curva_=-0.12, lado=d[i]) for i in range(3, 32, 3)]), "q", "osso", teto=1300))
    for z in (0.50, 1.10):
        x = np.linspace(0, 4 * 2 * math.pi, 90)
        y = float(np.interp(z, m[:, 2], m[:, 1]))
        out.append(M(tubo(np.c_[np.sin(x) * 0.040, y / 2 + np.cos(x) * (y / 2 + 0.050), z + np.linspace(-0.030, 0.030, 90)], 0.0068, 5), "v", "couro", teto=700))
    out.append(M(esfera((0.034, 0.060, 0.80), (0.020, 0.030, 0.040), 14, 10), "g", "luz", teto=240))
    return out + [cabo(-0.17, 0.13, 0.0275, "d")]


# ---------------------------------------------------------------- Jarl da Nevasca
@peca("roupa-jarl", {"e": ("Cota de malha", "#8fa3b8"), "a": ("Couro", "#33485f"), "b": ("Prata", "#dbe6f2"), "p": ("Pele de urso", "#f2f4f6"), "g": ("Gelo", "#8fe4ff"), "k": ("Gelo claro", "#dff8ff"), "c": ("Capa", "#23405f"), "f": ("Forro", "#16283f"), "h": ("Calça", "#2a3644"), "d": ("Couro escuro", "#1f2a38"), "s": ("Sola", "#0f161f"), "m": ("Fivelas", "#b9c4d0")}, cano=0.66, **FARDA)
def jarl():
    no_ = lambda q, n, t: _entrelaco(q, 1.02)  # noqa: E731
    p = malha_justa("e", "metal", "cota", 0.016, 1.95)
    q = peitoral("a", "b", "couro", 0.008, "nobre", 0.036, abdome=0, trama="couro")
    al = Alvo(p[0].obj, q[0].obj)
    p += q
    # fivelas e placas de prata sobre o couro
    for z in (2.30, 2.17, 2.04):
        for s in (1, -1):
            x, n = no_peito_de(al, z, s * 0.105, 0.010)
            p.append(Peca(torno([(0.026, 0), (0.030, 0.007), (0.018, 0.012), (0.001, 0.014)], 8, x, n), "b", "metal", plana=True, pesos="spine02", teto=100))
        c = np.array([no_peito_de(al, z, u, 0.012)[0] for u in np.linspace(-0.100, 0.100, 11)])
        p.append(Peca(fita(c, np.broadcast_to([0, -1.0, 0], c.shape), 0.022, 0.007), "d", "couro", plana=True, pesos="spine02", teto=80))
    # manto de urso branco: pelúcia por baixo e tufos por cima, com cristais de gelo
    P_, N, F = nos_ombros(al, (0.120, 0.158, 0.196, 0.234, 0.268), (22, 26, 30, 34, 36))
    r = np.random.default_rng(3)
    p.append(Peca(funde(junta([esfera(x + n * 0.016, r.uniform(0.034, 0.046), 8, 6) for x, n in zip(P_, N)]), 0.013, 2), "p", "pano", plana=True, tom=lambda co: 0.92 + 0.14 * ruido(co, 26, 2), pesos=lambda co: C.pesos(co, 8, 0.04), teto=4200, sombra=0.5))
    k = np.arange(len(P_)) >= 48 + 30  # só as fileiras de baixo soltam tufos: em cima o manto é fofo e limpo
    p.append(pelagem(P_[k] + N[k] * 0.030 + r.normal(0, 0.010, P_[k].shape), N[k], F[k], 0.100, 0.0130, 3, "p", solta=0.30, tons=("#ececec", "#f8f8f8", "#ffffff")))
    for s in (1, -1):
        e, w = ombro(s, 0.152), peso_ombro(s)
        L_ = []
        for u, v, h in ((-0.50, 0.55, 0.15), (-0.10, 0.80, 0.25), (0.30, 0.72, 0.20), (0.62, 0.42, 0.13), (0.05, 0.40, 0.14)):
            a, n = e.raio(e.projeta(u * s, v)[0], 0)
            L_.append((a + n * 0.045, n * 0.6 + [s * 0.45, r.uniform(-0.1, 0.2), 0.8], h, 0.030))
        p += lascas(L_, "g", pesos=w, semente=3 + s) + lascas([(a + np.array([0.012 * s, -0.02, 0.0]), d, h * 0.62, 0.018) for a, d, h, _ in L_[:3]], "k", pesos=w, semente=6 + s)
        p += membro("antebraco", s, espelho([(0, 0.10), (1.5, 0.14), (1.6, 0.92), (0, 0.98)]), "d", "couro", fio=0.006, fio_zona="b", off=0.020, esp=0.016, passo=0.014) + membro("antebraco", s, espelho([(0, 0.24), (0.55, 0.32), (0.55, 0.70), (0, 0.82)]), "b", "metal", off=0.036, esp=0.010, bojo=0.006, passo=0.012)
        a_, d, _ = eixo_braco("L" if s > 0 else "R")
        p.append(fofo(np.array([Alvo(p[0].obj).perto(a_ - d * 0.235 + v)[0] for v in _roda(d, 0.095, 22)]), 0.034, "p", True, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", semente=4))
    p += cinta(al, "d", None, 1.865, 0.105, "cima", fivela_=False) + medalhao(al, 0, 1.865, 0.066, "b", "g") + bolsa(al, 1.15, 1.80, zona="d", parte="cima")
    p += saia(al, 1.85, 1.10, 0.12, 14, 5, 6, 0.018, vao=0.42, zona="c", forro="f", estampa=no_, zona2="b", beira=[(0.006, 0.014, 0, 1)]) + saiote(al, "a", "b", "couro", 9, 1.86, 0.26, 0.30, trama="couro")
    p += capa(2.48, 0.26, 0.210, 0.60, "c", "f", beira=[(0.006, 0.016, 0, 1)], zona2="b", topo=al, estampa=lambda q, n, t: _entrelaco(q, 0.60, True))
    k = next(x for x in p[::-1] if x.parte == "costas")
    ak = Alvo(k.obj)
    low = [ak.raio((x, 1.6, 0.30), (0, -1, 0))[0] for x in np.linspace(-0.55, 0.55, 60)]
    p.append(fofo([x for x in low if x is not None], 0.042, "p", grade=k.grade, parte="costas", teto=2000, semente=8))
    c, _ = calca("h", (0.012, 0.028, 0.032, 0.014), 1.98, 1.90, 0.08, "sarja")
    b = bota("d", "s", 0.66, larga=1.3, fivelas=(0.32,), salto=0.020)
    ab = Alvo(b[0].obj)
    for s in (1, -1):
        jt = J["foot.L" if s > 0 else "foot.R"]
        for h in (0.655, 0.605):
            b.append(fofo(np.array([ab.perto(np.array([jt[0], jt[1] - 0.01, h]) + v)[0] for v in _roda((0, 0, 1), 0.13, 24)]), 0.040, "p", True, pesos="lowerleg02.L" if s > 0 else "lowerleg02.R", parte="pes", semente=int(h * 100)))
    return p + c + b + luvas("d", cano=0.15) + nos_dois(lambda s: joelheira(s, BICO, "b", "metal", 0.100, 0.006, "d"))


def _entrelaco(q, z0, capa_=False):
    """Trança nórdica em faixa, e um lobo de nós no meio da capa."""
    a = (q[:, 0] * 2.4 if capa_ else np.arctan2(q[:, 0], -(q[:, 1] - 0.02))) * 9
    z = (q[:, 2] - z0) / 0.060
    out = np.zeros(len(q))
    for i in range(3):
        v = 0.62 * np.sin(a + i * 2 * math.pi / 3)
        cima = np.sin(a * 1.0 + i * 2 * math.pi / 3 + 1.2) > -0.2
        d = np.abs(z - v)
        out = np.maximum(out, passo(0.24, 0.20, d) * passo(0.10, 0.14, d) * np.where(cima, 1, 0.55))
    out = np.maximum(out, passo(0.09, 0.05, np.abs(np.abs(z) - 1.10)))
    if capa_:
        x, y = q[:, 0] / 0.20, (q[:, 2] - 1.42) / 0.20
        d, w = np.hypot(x, y), np.arctan2(y, x)
        for k in range(8):
            u = np.abs(((w - k * math.pi / 4 + math.pi) % (2 * math.pi)) - math.pi)
            raio = np.minimum(0.065 - d * u, 0.96 - d)
            garfo = np.minimum(0.050 - np.abs(d - 0.70), 0.20 - u * d)
            ponta = np.minimum(0.050 - np.abs(d - 0.88), 0.14 - u * d)
            out = np.maximum(out, passo(-0.01, 0.01, np.maximum.reduce([raio, garfo, ponta])))
        out = np.maximum(out, passo(0.045, 0.030, np.abs(d - 0.34)))
    return out


@peca("chapeu-jarl", {"a": ("Aço frio", "#8fa3b8"), "b": ("Prata", "#dbe6f2"), "g": ("Gelo", "#8fe4ff"), "k": ("Gelo claro", "#dff8ff"), "p": ("Pele de urso", "#f2f4f6")}, 512, **touca(2.875))
def chapeu_jarl():
    o = copa(0.193, 0.217, 0.215, 2.862, e=0.95)
    al = Alvo(o)
    out = [P(divide(o, 1), "a", "metal", trama="risco", teto=1700), P(volta(0.194, 0.218, 2.872, 0.050, 0.010, tomba=0.006), "b", "metal", trama="risco", estampa=lambda q, n, t: passo(0.0042, 0.0026, np.abs(q[:, 2] - 2.872 - 0.013 * np.sin(np.arctan2(q[:, 0], -(q[:, 1] + 0.012)) * 14))), zona2="g", teto=1000)]
    for g in (0, math.pi / 2):
        w = np.array([math.sin(g), -math.cos(g), 0])
        q = np.array([al.perto(EIXO + [0, 0, 2.862] + w * 0.30 * math.sin(x * math.pi / 2) + [0, 0, 0.30 * math.cos(x * math.pi / 2)]) for x in np.linspace(-0.98, 0.98, 36)])
        out.append(P(fita(q[:, 0], q[:, 1], 0.032, 0.009), "b", "metal", trama="risco", teto=400))
    # óculos de viking: a guarda dos olhos
    for s in (1, -1):
        a = np.linspace(0, 2 * math.pi, 30, endpoint=False)
        c = np.array([al.raio((s * 0.072 + math.cos(x) * 0.054, -1.2, 2.862), (0, 1, 0))[0] * [1, 1, 0] + [0, -0.020, 2.800 + math.sin(x) * 0.044] for x in a])
        out.append(P(tubo(c, 0.0088, 7, volta=True), "b", "metal", plana=True, teto=500))
    n = placa(Alvo(o, volta(0.194, 0.218, 2.79, 0.20, 0.004)), plano(0, 2.80), espelho([(0, 0.075), (0.020, 0.070), (0.016, 0.0), (0.024, -0.050), (0, -0.066)]), 0.020, 0.010, 0.004, passo=0.009, alisa_=3)
    out.append(P(n[0], "b", "metal", plana=True, teto=300))
    # chifres de gelo
    for s in (1, -1):
        q = np.array([s * 0.180, -0.012, 2.925])
        t = np.linspace(0, 1, 9)
        c = curva([q, q + [s * 0.100, -0.010, 0.030], q + [s * 0.170, -0.020, 0.130], q + [s * 0.160, -0.030, 0.270]], 9)
        k = aneis([c[i] + (np.cos(x := np.linspace(0, 2 * math.pi, 6, endpoint=False) + i * 0.12)[:, None] * para(c[min(i + 1, 8)] - c[max(i - 1, 0)])[:, 0] + np.sin(x)[:, None] * para(c[min(i + 1, 8)] - c[max(i - 1, 0)])[:, 1]) * (0.042 * (1 - t[i]) ** 0.75 + 0.001) for i in range(9)], True)
        para_fora(k)
        for f in k.data.polygons:
            f.use_smooth = False
        out.append(P(k, "g", "luz", plana=True, tom=lambda co, q=q: 0.78 + 0.34 * np.clip((co[:, 2] - q[2]) / 0.27, 0, 1), teto=400))
        out += [_de(x, "cabeca", "head") for x in lascas([(q + [s * 0.03, -0.02, 0.01], (s * 0.6, -0.5, 0.8), 0.085, 0.015), (q + [s * 0.03, 0.025, 0.01], (s * 0.6, 0.6, 0.8), 0.075, 0.014)], "k")]
        out.append(P(torno([(0.046, 0), (0.052, 0.012), (0.042, 0.028)], 16, q - [s * 0.006, 0, 0.004], (s, 0, 0.3), True), "b", "metal", plana=True, teto=240))
    a = np.linspace(1.25, 2 * math.pi - 1.25, 22)
    out.append(fofo(np.c_[np.sin(a) * 0.196, -0.012 - np.cos(a) * 0.220, 2.842 + 0 * a], 0.036, "p", pesos="head", parte="cabeca"))
    return out


@peca("mao-jarl", {"a": ("Aço frio", "#c4d2e0"), "b": ("Prata", "#dbe6f2"), "g": ("Gelo", "#8fe4ff"), "k": ("Gelo claro", "#dff8ff"), "c": ("Cabo", "#33485f"), "d": ("Couro", "#1f2a38")}, 256, **arma("pesada", pontas=[(0, 0.36, 1.10), (0, 0, 1.24), (0, 0, -0.56)], fio=[[0.62, 0.34], [1.18, 0.34]]))
def mao_jarl():
    """Machado longo com gelo crescido no gume."""
    out = [vara(-0.54, 1.12, 0.0225), cabo(-0.16, 0.14, 0.0265, "d")]
    o = folha_de_machado(0.300, 0.56, 0.05, 0.022, 0.90, 0.044, 1.25)
    out.append(M(o, "a", teto=800, tom=gume(0.302)))
    r = np.random.default_rng(5)
    for i, z in enumerate(np.linspace(0.62, 1.16, 11)):
        y = 0.022 + 0.300 - 0.105 * ((z - 0.90) / 0.30) ** 2 * (1 if z > 0.9 else 0.72)
        h = r.uniform(0.075, 0.135)
        out.append(_caco((0, y - 0.030, z), (0, 1.0, (z - 0.90) * 1.6), h, r.uniform(0.014, 0.024), "g" if i % 3 else "k", grossa=0.7))
    for sx in (1, -1):  # entrelaço de prata na lâmina
        t = np.linspace(0, 1, 40)
        for f in (0, math.pi):
            out.append(M(tubo(np.c_[sx * (0.0205 - 0.0125 * t), 0.050 + 0.170 * t, 0.90 + 0.045 * np.sin(t * 9 + f) * (0.4 + t)], 0.0040, 5), "b", teto=200))
    out += [M(torno([(0.031, 0.78), (0.040, 0.80), (0.040, 1.00), (0.031, 1.02)], 14), "b", teto=200), _caco((0, 0, 1.06), (0, 0, 1), 0.21, 0.030, "g", grossa=0.9), _caco((0, -0.015, 0.90), (0, -1, 0.15), 0.19, 0.032, "g", grossa=0.8), _caco((0, -0.015, 0.94), (0, -0.8, 0.8), 0.11, 0.020, "k")]
    return out + [anel_na_vara(z, 0.028, 0.026) for z in (0.62, 0.20, -0.22)] + [M(torno([(0.023, -0.52), (0.034, -0.55), (0.026, -0.62), (0.001, -0.66)], 8), "b", teto=100)]


if __name__ == "__main__":
    roda(sys.argv[1:])
