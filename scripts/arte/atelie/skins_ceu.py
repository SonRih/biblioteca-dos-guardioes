"""python skins_ceu.py [nomes…] — coleções Guerra Estelar e Cyber, Misticismo e Runas e Mitos e Lendas."""

import sys

from roupas_dia import _alca
from skins_aventura import _ceu_capa, _de, _elmo_aberto
from skins_criaturas import _frasco, _no_osso, _peso_tronco, _rachas
from skins_mar import coral
from trajes import *  # noqa: F403

OURO = "#d9a93f"


# ================================================================ GUERRA ESTELAR E CYBER
@peca("roupa-plasma", {"a": ("Poncho", "#9a7550"), "b": ("Listras do poncho", "#3a2f2a"), "p": ("Placas", "#c9c2b4"), "r": ("Marca", "#d2582a"), "e": ("Traje", "#33312f"), "n": ("Plasma", "#5dffb0"), "f": ("Forro", "#5a4634"), "c": ("Calça", "#4a4238"), "d": ("Couro", "#3a2a20"), "s": ("Sola", "#1a1410"), "m": ("Metal", "#8f8a80")}, cano=0.60, **BARRA(1.95), cos=1.885, **SOBRE)
def plasma():
    p = malha_justa("e", "pano", "acolchoado", 0.014, 1.97, False)
    al = Alvo(p[0].obj)
    p += tronco(espelho([(0, 2.42), (0.42, 2.455), (0.82, 2.495), (1.05, 2.42), (1.20, 2.28), (1.30, 2.16), (0.9, 2.08), (0, 2.03)]), "p", "placa", off=0.026, esp=0.018, bojo=0.014, passo=0.017, fio=0.005, fio_zona="m", teto=1400) + tronco(espelho([(0, 2.44), (0.8, 2.46), (1.2, 2.24), (0.8, 2.06), (0, 2.02)]), "p", "placa", True, 0.005, "m", 0.026, esp=0.016, bojo=0.010, passo=0.019, teto=1000)
    p[1].estampa, p[1].zona2 = (lambda q, n, t: passo(0.016, 0.013, np.abs(q[:, 0] - 0.085 + 0.35 * (q[:, 2] - 2.26))) * (q[:, 2] > 2.10)), "r"
    # poncho comprido de um lado só, com a barra em farrapos
    faixa_ = lambda q, n, t: _listras_do_poncho(q)  # noqa: E731
    m = mantelete(0.56, 0.078, "a", trama="trico", forro="f", corte=lambda a: 0.86 + 0.40 * np.clip(np.sin(a), 0, 1) + 0.05 * np.sin(a * 9) + 0.03 * np.sin(a * 23), estampa=faixa_, zona2="b", sobra=0.06, manga=1.45, sobre=p[0].obj, beira=[(0, 0.006, -0.25)], teto=5200, dobra=1.0)
    p = por_baixo(p, m) + m + cachecol(pescoco_livre(0.046), "a", 0.9, -1, grosso=0.036, larg=0.075)
    am = Alvo(m[0].obj, p[0].obj)
    q, n = am.raio(*plano(-0.125, 2.38)(0, 0))
    p += [Peca(torno([(0.034, 0), (0.038, 0.008), (0.026, 0.014)], 6, q, n, True), "m", "metal", plana=True, pesos="spine01", teto=100), Peca(torno([(0.026, 0.008), (0.001, 0.013)], 6, q, n), "n", "luz", plana=True, pesos="spine01", teto=30)]
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.12), (1.2, 0.18), (1.5, 0.36), (1.3, 0.92), (0, 0.98)]), "p", "placa", fio=0.004, fio_zona="m", off=0.024, esp=0.014, bojo=0.012, passo=0.014)
        p += cotoveleira(s, REDONDA, "m", "metal", 0.062, 0)
    p += riscas_no("antebraco", 1, [[(-0.35, 0.30), (0.35, 0.30)], [(-0.35, 0.40), (0.35, 0.40)], [(-0.35, 0.50), (0.35, 0.50)]], "n", None, 0.044, 0.0075)  # medidor de carga
    # cinto de munição, coldre e bolsas
    ac = Alvo(p[0].obj)
    p += cinta(ac, "d", "m", 1.86, 0.070, "cima") + correia(ac, (-1.25, 1.90), (0.95, 1.76), "d", 0.062) + bolsa(ac, 1.35, 1.80, 0.10, 0.12, zona="d", parte="cima")
    for i in range(6):
        u = -0.92 + i * 0.30
        z = 1.90 - 0.14 * (u + 1.25) / 2.20
        w = np.array([math.sin(u), -math.cos(u), 0])
        q, n = ac.raio(w * 1.2 + [0, 0.02, z], -w)
        if q is not None:
            p += [Peca(tubo([q + n * 0.026 - [0, 0, 0.026], q + n * 0.026 + [0, 0, 0.024]], 0.0125, 9), "m", "metal", plana=True, pesos="root", teto=60), Peca(tubo([q + n * 0.026 + [0, 0, 0.022], q + n * 0.026 + [0, 0, 0.036]], 0.0095, 8), "n", "luz", plana=True, pesos="root", teto=40)]
    c, cc = calca("c", (0.012, 0.032, 0.036, 0.018), 1.95, 1.885, 0.09, "sarja")
    at = Alvo(cc)
    for v in (0.30, 0.46):  # coldre na coxa
        a_, b_ = J["upperleg01.R"], J["lowerleg01.R"]
        P_ = [at.perto(a_ + (b_ - a_) * v + w) for w in _roda(b_ - a_, 0.14, 30)]
        c.append(Peca(fita(suaviza(np.array([x + n * 0.006 for x, n in P_]), 4, True), np.array([n for _, n in P_]), 0.030, 0.008, volta=True), "d", "couro", "baixo", "couro", 0, teto=400, quina=False))
    base = volta_de(J["upperleg01.R"], J["lowerleg01.R"], (-1, -0.1, 0), 0.22)
    c += _faz(at, lambda u, v: base(-u, v), [(-0.36, 0.10), (0.36, 0.10), (0.30, 0.42), (0.10, 0.50), (-0.20, 0.46)], (0.13, 1), "d", "couro", "baixo", 0.004, "m", off=0.030, esp=0.034, bojo=0.008, passo=0.014)
    for s in (1, -1):
        c += joelheira(s, BICO, "p", "placa", 0.104, 0.005, "m") + membro("coxa", s, espelho([(0, 0.34), (0.7, 0.38), (0.8, 0.74), (0, 0.82)]), "p", "placa", giro=0.35, off=0.036, esp=0.014, bojo=0.012, passo=0.018, alvo=at)[: 1 if s > 0 else 0]
    return p + c + bota("d", "s", 0.60, fivelas=(0.34, 0.48), vira=(0.05, "a"), biqueira="p", salto=0.022, larga=1.2) + luvas("d", False)


def _listras_do_poncho(q):
    """Listras e losangos tecidos, em voltas a partir do pescoço."""
    d = np.linalg.norm((q - [0, 0.02, 2.50]) * [0.92, 1.05, 1.0], axis=1)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02))
    los = np.abs(((a * 9 / math.pi) % 1) - 0.5) * 0.10
    f = np.maximum(passo(0.012, 0.010, np.abs(d - 0.22)), passo(0.020, 0.018, np.abs(d - 0.36)))
    return np.maximum.reduce([f, passo(0.004, 0.002, np.abs(np.abs(d - 0.29) - los) - 0.004), passo(0.007, 0.005, np.abs(d - 0.415))])


@peca("chapeu-plasma", {"a": ("Casco", "#c9c2b4"), "b": ("Encaixes", "#3a3530"), "n": ("Lente", "#5dffb0"), "r": ("Marca", "#d2582a"), "c": ("Pano", "#9a7550")}, 512, **touca(2.875, (0.180, 0.202, 0.200)))
def chapeu_plasma():
    o = copa(0.194, 0.219, 0.205, 2.862, e=0.90, forma=lambda a, t: np.c_[0 * a, 0 * a, 0.010 * np.exp(-((np.abs(np.sin(a)) - 0.35) / 0.10) ** 2) * math.sin(t * math.pi / 2)])
    al = Alvo(o)
    out = [P(divide(o, 1), "a", "placa", trama="risco", dobra=0.2, estampa=lambda q, n, t: passo(0.020, 0.017, np.abs(q[:, 0] - 0.090)) * (q[:, 2] > 2.88), zona2="r", costuras=[(linha_em_volta(o, lambda q: q[:, 1] - 0.05), 0.0022, -0.4, 0)], teto=1700)]
    out.append(P(volta(0.195, 0.220, 2.868, 0.034, 0.008), "b", "placa", plana=True, teto=800))
    # um visor grande, só no olho esquerdo, com haste que gira
    q = np.array([0.074, -0.232, 2.795])
    n = np.array([0.14, -1.0, 0.0]) / 1.0098
    out += [P(torno([(0.046, -0.030), (0.052, -0.010), (0.052, 0.018), (0.042, 0.028), (0.036, 0.018)], 22, q, n, True), "b", "placa", plana=True, teto=400), P(torno([(0.038, 0.012), (0.024, 0.022), (0.001, 0.025)], 18, q, n), "n", "luz", plana=True, teto=160), P(torno([(0.013, 0.024), (0.013, 0.027), (0.001, 0.028)], 14, q, n), "b", "placa", plana=True, teto=60)]
    braco = curva([q + [0.045, 0.020, 0.010], (0.176, -0.120, 2.825), (0.206, -0.020, 2.850)], 16)
    out += [P(tubo(braco, 0.0105, 8), "b", "placa", plana=True, teto=200), P(torno([(0.030, 0), (0.034, 0.010), (0.022, 0.020), (0.001, 0.024)], 18, (0.196, -0.010, 2.852), (1, 0, 0)), "r", "placa", plana=True, teto=200)]
    for i in range(3):
        out.append(P(torno([(0.0065, 0), (0.0065, 0.030), (0.004, 0.034)], 8, q + n * 0.004 + [0.046 * math.cos(0.7 + i * 0.5), 0, 0.046 * math.sin(0.7 + i * 0.5)], (0.35, -0.2, 0.9)), "b", "placa", plana=True, teto=50))
    out.append(P(tubo([(-0.196, 0.050, 2.88), (-0.206, 0.065, 3.05)], [0.0075, 0.004], 7), "b", "placa", plana=True, teto=60))
    # pano de nuca contra o sol
    a = np.linspace(1.35, 2 * math.pi - 1.35, 40)
    lin = [np.c_[np.sin(a) * (0.196 + 0.030 * t), -0.012 - np.cos(a) * (0.221 + 0.045 * t), 2.860 - 0.235 * t + 0.012 * np.sin(a * 9) * t] for t in np.linspace(0, 1, 9)]
    k = folha_de(lin)
    virada(k, (0, 0, 2.75))
    out.append(P(divide(k, 1), "c", trama="tela", dobra=0.8, beira=[(0, 0.006, -0.2)], teto=900))
    _ = al
    return out


@peca("mao-plasma", {"a": ("Corpo", "#4a4642"), "b": ("Placas", "#c9c2b4"), "n": ("Plasma", "#5dffb0"), "c": ("Punho", "#3a2a20"), "v": ("Câmara", "#b8ffe0")}, 64, **arma("tiro", pontas=[(0, 0.46, 0.09), (0, 0, -0.16)], boca=[0.085, 0.46]))
def mao_plasma():
    z = 0.085
    out = [M(caixa((0, -0.010, -0.052), (0.036, 0.056, 0.150), gira((1, 0, 0), -12), 0.012, 3), "c", "couro", teto=200), M(caixa((0, 0.070, z), (0.052, 0.250, 0.075), None, 0.014, 2), "a", "placa", teto=200)]
    y = lambda perfil, seg=18, **k: torno(perfil, seg, (0, 0, z + 0.004), (0, 1, 0), **k)  # noqa: E731
    out += [M(y([(0.032, 0.18), (0.034, 0.20), (0.030, 0.22), (0.021, 0.24), (0.021, 0.42), (0.030, 0.435), (0.030, 0.465), (0.018, 0.470), (0.016, 0.43)]), "a", "placa", teto=400)]
    out += [M(y([(0.034, h - 0.007), (0.037, h), (0.034, h + 0.007)], abre=True), "b", "placa", teto=120) for h in (0.27, 0.305, 0.34, 0.375)]
    out += [M(y([(0.001, 0.440), (0.015, 0.446), (0.001, 0.452)]), "n", "luz", teto=60)]
    c = (0, 0.085, z + 0.062)  # a câmara de plasma no alto
    out += [M(tubo([(0, 0.020, c[2]), (0, 0.155, c[2])], 0.0245, 14), "v", "vidro", teto=160, tom=lambda co: np.full(len(co), 0.30)), M(tubo([(0, 0.028, c[2]), (0, 0.147, c[2])], 0.0145, 10), "n", "luz", teto=100)] + [M(torno([(0.026, -0.008), (0.030, 0), (0.026, 0.008)], 16, (0, h, c[2]), (0, 1, 0)), "b", "placa", teto=120) for h in (0.016, 0.158)]
    out += [M(caixa((sx * 0.029, 0.080, z - 0.006), (0.006, 0.170, 0.024), None, 0.002), "n" if sx > 0 else "b", "luz" if sx > 0 else "placa", teto=40) for sx in (1, -1)]
    return out + [M(tubo(curva([(0, 0.040, 0.046), (0, 0.072, 0.028), (0, 0.052, -0.006), (0, 0.020, 0.0)], 12), 0.0050, 6), "b", "metal", teto=100), M(caixa((0, -0.070, z + 0.020), (0.030, 0.050, 0.040), None, 0.008), "b", "placa", teto=60)]


@peca("roupa-ronin", {"a": ("Quimono", "#2a2456"), "b": ("Gola", "#15132a"), "n": ("Neon", "#ff4fa8"), "k": ("Neon 2", "#4fe8ff"), "p": ("Placas", "#3a3f5a"), "e": ("Faixa", "#15132a"), "v": ("Cordas", "#ff4fa8"), "f": ("Forro", "#4fe8ff"), "h": ("Malha", "#1b1a30"), "c": ("Calça", "#1b1a30"), "d": ("Bota", "#15132a"), "s": ("Sola", "#0a0914"), "m": ("Metal", "#8f98b8")}, cano=0.50, **BARRA(2.0, True), cos=1.88, **SOBRE)
def ronin():
    circ = lambda q, n, t: _circuito(q)  # noqa: E731
    p, al, o = transpassado("a", "b", 0.026, 1.66, 0.06, sino_=0.18, estampa=circ, zona2="k", forro="f", trama=None)
    p[0].beira = [(0.004, 0.012, 0, 1)]
    m = malha_justa("h", "fibra", "hexa", 0.009, 1.98, False)
    p = por_baixo(m, p) + p
    p += saia(al, 1.86, 1.05, 0.11, 14, 5, 0, 0, vao=0.42, zona="a", estampa=circ, zona2="k", forro="f", beira=[(0.004, 0.012, 0, 1)]) + obi(al, "e", "v", 1.92, 0.14)
    # ombreiras em lâminas, com cordão de neon entre elas
    for s in (1, -1):
        w = peso_ombro(s)
        P_ = [([(-0.90, 0.40 - 0.31 * i - 0.21), (0.90, 0.40 - 0.31 * i - 0.21), (0.88, 0.56 - 0.31 * i), (-0.88, 0.56 - 0.31 * i)], 0.054 - i * 0.002, 0.004) for i in range(4 if s < 0 else 2)]
        p += ombreira(s, P_[::-1], "p", "placa", 0.0035, "k", 0.148, rumo=(0.94, -0.05, 0.16), fio_classe="luz")
        p += membro("antebraco", s, espelho([(0, 0.22), (0.9, 0.28), (1.1, 0.86), (0, 0.96)]), "p", "placa", fio=0.004, fio_zona="n", fio_classe="luz", off=0.024, esp=0.012, bojo=0.008, passo=0.014)
        _ = w
    # gola alta de placa, aberta na frente
    g = gorjal("p", None, "placa", 0.140, 2.50, 0.120, 0)
    recorta(g[0].obj, lambda q: np.where(q[:, 1] < 0, 0.075 - np.abs(q[:, 0]), -1.0))
    p += g
    c = hakama("c", z1=0.42, abre=0.06, nome="hakama", beira=[(0.006, 0.016, 0, 1)], zona2="n") + nos_dois(lambda s: membro("canela", s, espelho([(0, 0.16), (0.9, 0.22), (0.8, 0.72), (0, 0.86)]), "p", "placa", fio=0.004, fio_zona="k", fio_classe="luz", off=0.028, esp=0.012, bojo=0.010, passo=0.016, parte="pes"))
    q = pe(0.012, 0.98, 0, 0)
    recorta(q, lambda x: np.maximum(x[:, 2] - 0.96, 0.44 - x[:, 2]))
    c.append(Peca(q, "h", "fibra", "pes", "hexa", 0.2, teto=1500))
    return p + c + bota("d", "s", 0.50, classe="fibra", trama=None, folga=0.012, salto=0.016, fivelas=(0.36,)) + luvas("d", False, classe="fibra", trama=None)


def _circuito(q):
    """Trilhas em ângulo reto com ilhas, como numa placa, mais cheias perto da barra e do punho."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42
    b = q[:, 2]
    braco = np.abs(q[:, 0]) > 0.34
    a = np.where(braco, longe_no_braco(q) * 0.33, a)
    b = np.where(braco, q[:, 2] * 0.8 + q[:, 1] * 0.6, b)
    out = np.zeros(len(q))
    r = np.random.default_rng(14)
    for _ in range(46):
        x, z = r.uniform(-1.3, 1.3), r.uniform(1.05, 2.30)
        d1, d2 = r.uniform(0.04, 0.14) * r.choice([1, -1]), r.uniform(0.03, 0.12) * r.choice([1, -1])
        for (x0, z0), (x1, z1) in (((x, z), (x + d1, z)), ((x + d1, z), (x + d1, z + d2))):
            dx = np.maximum(np.maximum(min(x0, x1) - a, a - max(x0, x1)), 0)
            dz = np.maximum(np.maximum(min(z0, z1) - b, b - max(z0, z1)), 0)
            out = np.maximum(out, passo(0.0038, 0.0022, np.hypot(dx, dz)))
        out = np.maximum(out, passo(0.0085, 0.0065, np.hypot(a - x, b - z)))
    return out * np.where(braco, passo(0.40, 0.55, a), passo(2.28, 1.95, q[:, 2]))


@peca("chapeu-ronin", {"v": ("Vidro", "#6a5ae0"), "n": ("Neon", "#ff4fa8"), "k": ("Neon 2", "#4fe8ff"), "a": ("Armação", "#15132a")}, 64, **touca(2.90, (0.176, 0.198, 0.150)))
def chapeu_ronin():
    """Chapéu cônico de vidro, com um letreiro de luz que corre a aba."""
    a = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    em = lambda r, z: np.c_[np.sin(a) * r, -0.012 - np.cos(a) * r * 1.02, np.full(64, z)]  # noqa: E731
    lin = [em(r, z) for r, z in ((0.390, 2.868), (0.330, 2.905), (0.230, 2.968), (0.130, 3.036), (0.050, 3.090), (0.012, 3.104))]
    o = para_fora(aneis(lin, True))
    out = [P(divide(o, 1), "v", "vidro", tom=lambda co: 0.42 + 0.22 * np.clip((np.hypot(co[:, 0], co[:, 1]) - 0.15) / 0.24, 0, 1), plana=True, teto=1300)]
    out += [P(tubo(em(r, z), w, 7, volta=True), c, "luz" if c != "a" else "placa", plana=True, teto=900) for r, z, w, c in ((0.392, 2.866, 0.0075, "n"), (0.300, 2.924, 0.0035, "k"), (0.178, 3.004, 0.0035, "k"))]
    for i in range(8):
        x = 2 * math.pi * i / 8
        d = np.array([math.sin(x), -math.cos(x) * 1.02, 0])
        out.append(P(tubo([d * 0.388 + [0, -0.012, 2.872], d * 0.230 + [0, -0.012, 2.972], d * 0.014 + [0, -0.012, 3.104]], 0.0048, 6), "a", "placa", plana=True, teto=80))
    out += [P(volta(0.184, 0.206, 2.885, 0.036, 0.006), "a", "placa", plana=True, teto=600), P(torno([(0.022, 0), (0.026, 0.010), (0.001, 0.030)], 12, (0, -0.012, 3.100)), "n", "luz", plana=True, teto=80)]
    r = np.random.default_rng(3)
    marcas = []
    for i in range(26):  # traços soltos, como letras que passam
        x = 2 * math.pi * i / 26
        if r.uniform() < 0.25:
            continue
        d, t = np.array([math.sin(x), -math.cos(x), 0]), np.array([math.cos(x), math.sin(x), 0])
        c = d * 0.345 + [0, -0.012, 2.902]
        for _ in range(2):
            u, v = r.uniform(-0.018, 0.018, 2), r.uniform(-0.016, 0.016, 2)
            sobe = -d * 0.86 + np.array([0, 0, 0.52])
            marcas.append(tubo([c + t * u[0] + sobe * v[0], c + t * u[1] + sobe * v[1] + [0, 0, 0.0005]], 0.0030, 4))
    out.append(P(junta(marcas), "n", "luz", plana=True, teto=900))
    for s in (1, -1):
        out.append(P(tubo(curva([(s * 0.180, -0.040, 2.875), (s * 0.150, -0.110, 2.72), (s * 0.060, -0.165, 2.610), (0, -0.172, 2.600)], 18), 0.0052, 7), "k", "luz", plana=True, teto=200))
    return out


@peca("mao-ronin", {"n": ("Lâmina de cima", "#ff4fa8"), "k": ("Lâmina de baixo", "#4fe8ff"), "a": ("Cabo", "#2a2f45"), "b": ("Metal", "#8f98b8"), "v": ("Halo", "#c9b4ff")}, 64, **arma("haste", pontas=[(0, -0.05, 1.12), (0, 0.05, -1.12)], fio=[[0.3, 0.03], [1.10, 0.0]]))
def mao_ronin():
    out = []
    for s, z in ((1, "n"), (-1, "k")):
        t = np.linspace(0, 1, 12)
        perfil = [(0.27 + 0.84 * k, -0.055 * k**1.8, 0.022 * (1 - 0.35 * k), 0.016 * (1 - 0.3 * k)) for k in t]
        perfil[-1] = (1.13, -0.066, 0.001, 0.001)
        halo_ = [(a, b, c * 1.9 + 0.004, d * 1.9 + 0.004) for a, b, c, d in perfil[:-1]] + [(1.16, -0.068, 0.001, 0.001)]
        vira = lambda o, s=s: move(o, pontos(o) * [1, s, s]) if s > 0 else para_fora(move(o, pontos(o) * [1, -1, -1]))  # noqa: E731
        out += [M(vira(lamina_de(perfil, 0.013)), z, "luz", teto=400), M(vira(lamina_de(halo_, 0.026)), "v", "vidro", teto=400, tom=lambda co: np.full(len(co), 0.22))]
        out += [M(torno([(0.024, 0), (0.034, 0.012), (0.034, 0.044), (0.026, 0.060)], 8, (0, 0, s * 0.215), (0, 0, s)), "b", teto=120), M(torno([(0.029, 0), (0.029, 0.010)], 12, (0, 0, s * 0.190), (0, 0, s), True), z, "luz", teto=60)]
    return out + [M(tubo([(0, 0, -0.225), (0, 0, 0.225)], 0.0205, 12), "a", "placa", teto=160)] + [anel_na_vara(z, 0.0215, 0.012, "b") for z in (-0.13, -0.095, 0.095, 0.13)]


@peca("roupa-estelar", {"a": ("Traje", "#e9edf6"), "b": ("Recortes", "#2a4a9a"), "o": ("Emendas de ouro", "#ffc85a"), "n": ("Luz da estrela", "#6fd8ff"), "e": ("Juntas", "#2b3048"), "p": ("Placas do casco", "#8f9ab4"), "m": ("Metal", "#c9ced8"), "f": ("Avesso da capa", "#ffc85a"), "c": ("Capa", "#1b2a5a"), "s": ("Sola", "#1b2036")}, cano=0.60, **BARRA(1.95), cos=1.86, **SOBRE)
def estelar():
    emenda = lambda q, n, t: _kintsugi(q)  # noqa: E731
    p, tr = camisa("a", manga=1.94, barra_=1.76, folga=0.034, sobra=0.05, gola=(2.46, 2.555), trama=None, estampa=emenda, zona2="o", dobra=0.6, costura=False)
    al = Alvo(tr)
    p += gorjal("p", "o", "placa", 0.138, 2.50, 0.075, 0.006)
    # o peito traz um pedaço do casco da nave, cravado, com a estrela dentro
    casco = _faz(al, plano(0, 0), [(-0.200, 2.330), (-0.090, 2.180), (0.020, 2.215), (0.150, 2.150), (0.225, 2.300), (0.190, 2.440), (0.060, 2.455), (-0.070, 2.440), (-0.185, 2.450)], (1, 1), "p", "metal", "cima", 0.006, "o", off=0.014, esp=0.022, bojo=0.016, passo=0.014, alisa_=1, trama="risco")
    casco[0].estampa, casco[0].zona2 = (lambda q, n, t: _kintsugi(q, 7.0, 0.030)), "o"
    p += casco
    q, n = no_peito_de(Alvo(casco[0].obj, tr), 2.315, 0.010, 0.0)
    p += lascas([(q - n * 0.010, n + [math.sin(a) * 1.3, 0, math.cos(a) * 1.3], h, 0.017) for a, h in ((0.3, 0.105), (1.5, 0.070), (2.6, 0.085), (3.9, 0.075), (5.1, 0.090))], "n", pesos="spine01") + lascas([(q - n * 0.012, n, 0.060, 0.030)], "n", pesos="spine01", grossa=1.0)
    for s in (1, -1):
        quebrada = [([(-0.80, -0.92), (0.80, -0.92), (0.98, -0.20), (-0.98, -0.20)], 0.024, 0.010), ([(-1.05, -0.30), (0.25, -0.42), (0.40, -0.12), (1.12, -0.05), (1.20, 0.45), (0.55, 1.05), (0.10, 0.80), (-0.60, 1.00), (-1.15, 0.40)], 0.046, 0.026)]
        q_ = ombreira(s, quebrada, "p", "metal", 0.006, "o", 0.152, zonas={0: "b"}, trama="risco")
        for x in q_[::2]:
            x.estampa, x.zona2 = (lambda q, n, t: _kintsugi(q, 9.0, 0.035)), "o"
        p += q_
        for t in (0.98, 1.86):
            a, d, _ = eixo_braco("L" if s > 0 else "R")
            base = J["lowerarm01.L" if s > 0 else "lowerarm01.R"] if t < 1.5 else a - d * 0.03
            P_ = [Alvo(p[0].obj).perto(base + v) for v in _roda(d, 0.12, 26)]
            p.append(Peca(tubo([x + w * 0.004 for x, w in P_], 0.014, 8, volta=True), "e", "fibra", plana=True, teto=400))
        p += membro("antebraco", s, espelho([(0, 0.16), (1.1, 0.22), (1.3, 0.80), (0, 0.90)]), "b", "placa", fio=0.004, fio_zona="o", off=0.044, esp=0.014, bojo=0.010, passo=0.014)
    p += cinta(al, "e", None, 1.85, 0.075, "cima", fivela_=False, classe="fibra") + emblema(al, 0, 1.85, estrela_de(5, 0.45), "o", "metal", 0.046, off=0.020)
    # capa curta, rasgada na queda, com o avesso dourado
    p += capa(2.50, 0.72, 0.200, 0.48, "c", "f", beira=[(0.006, 0.016, 0, 1)], zona2="o", topo=al, corte=rasgado(0.86, 0.15, 5), estampa=lambda q, n, t: _ceu_capa(q, 60, 6, 0.74, 2.0))
    c, cc = calca("a", (0.022, 0.034, 0.038, 0.030), 1.95, 1.86, 0.07, None, estampa=emenda, zona2="o", costura=False, dobra=0.7)
    for s in (1, -1):
        c += joelheira(s, REDONDA, "p", "metal", 0.116, 0.006, "o") + membro("coxa", s, [(0.35, 0.16), (1.35, 0.20), (1.25, 0.62), (0.45, 0.70)], "b", "placa", off=0.050, esp=0.014, bojo=0.010, passo=0.017, fio=0.004, fio_zona="o")
    b = bota("a", "s", 0.60, folga=0.026, classe="placa", trama=None, costura=False, sobra=0.02, dobra=0.3, vira=(0.05, "e"), biqueira="p", salto=0.014, larga=1.3)
    # estágio 2: cristais e linhas acesas; estágio 3: asas de estilhaços que orbitam
    dois = []
    for s in (1, -1):
        e, w = ombro(s, 0.152), peso_ombro(s)
        for i, (u, v, h) in enumerate(((0.35, 0.85, 0.20), (-0.30, 0.92, 0.24), (0.0, 0.62, 0.14))):
            x, k = e.raio(e.projeta(u * s, v)[0], 0)
            dois += lascas([(x + k * 0.040, k + [s * 0.3, 0.15, 0.8], h, 0.024)], "n", parte="dois", pesos=w, semente=i)
        dois += [Peca(x.obj, "n", "luz", "dois", plana=True, teto=400) for x in riscas_no("antebraco", s, [[(0.0, 0.24), (0.0, 0.84)]], "n", None, 0.074)] + [Peca(x.obj, "n", "luz", "dois", plana=True, teto=400) for x in riscas_no("canela", s, [[(0.0, 0.10), (0.0, 0.55)]], "n", Alvo(cc), 0.008)]
    tres = []
    r = np.random.default_rng(7)
    for s in (1, -1):
        for i in range(7):
            a = 0.35 + i * 0.27
            c0 = np.array([s * (0.20 + 0.52 * math.sin(a)), 0.34 + 0.03 * i, 2.20 + 0.62 * math.cos(a)])
            d = np.array([s * math.sin(a), 0.10, math.cos(a)])
            h = 0.30 - 0.022 * i
            tres += lascas([(c0, d + r.normal(0, 0.06, 3), h, 0.052 - 0.003 * i)], "n" if i % 2 == 0 else "o", "luz" if i % 2 == 0 else "metal", "tres", "spine01", semente=i)
    return p + c + dois + tres + b + luvas("a", cano=0.12, folga=0.014, classe="placa", trama=None) + nos_dois(lambda s: manopla(s, "b", "o", "placa", 0.003))


def _kintsugi(q, escala=4.2, larg=0.022):
    """Rachaduras emendadas com ouro: poucas, compridas e com ramos."""
    a = ruido(q * [1, 1, 0.8] + 1.3, escala, 2)
    b = ruido(q * [1, 1, 0.8] + 7.9, escala * 2.1, 2)
    longe = passo(0.10, 0.30, ruido(q + 4.1, 2.2, 1) + 0.42)
    return np.maximum(passo(larg, larg * 0.35, np.abs(a)), passo(larg * 0.8, larg * 0.3, np.abs(b)) * passo(0.16, 0.08, np.abs(a))) * longe


@peca("chapeu-estelar", {"a": ("Capacete", "#e9edf6"), "b": ("Aro", "#8f9ab4"), "o": ("Emendas de ouro", "#ffc85a"), "v": ("Visor", "#8fd0ff"), "n": ("Luz da estrela", "#6fd8ff")}, 768, **touca(2.56, (0.196, 0.220, 0.225), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_estelar():
    c, r = np.array([0, -0.020, 2.800]), np.array([0.258, 0.281, 0.270])
    o = esfera(c, r, 56, 36)
    recorta(o, lambda q: 2.565 - q[:, 2])
    boca = lambda q: np.where(q[:, 1] < -0.05, 1 - (np.abs(q[:, 0]) / 0.212) ** 2.6 - (np.abs(q[:, 2] - 2.805) / 0.168) ** 2.6, -1.0)  # noqa: E731
    v = copia(o)
    recorta(o, boca)
    recorta(v, lambda q: -boca(q) - 0.02)
    # o visor quebrou: falta um pedaço, em V, do lado esquerdo do rosto
    falta = lambda q: np.where(q[:, 0] > 0.0, (q[:, 0] - 0.050) + 0.9 * (q[:, 2] - 2.840) + 0.018 * np.sign(np.sin(q[:, 2] * 95)) * np.abs(np.sin(q[:, 2] * 95)), -1.0)  # noqa: E731
    recorta(v, falta)
    # e a casca abriu no alto, de onde nascem cristais
    fura = lambda q: 1 - ((q[:, 0] - 0.120) / 0.062) ** 2 - ((q[:, 1] - 0.030) / 0.080) ** 2 - 1.2 * (q[:, 2] < 2.9) + 0.35 * np.sin(np.arctan2(q[:, 1] - 0.03, q[:, 0] - 0.12) * 7)  # noqa: E731
    recorta(o, fura)
    out = [P(divide(o, 1), "a", "placa", forro="b", estampa=lambda q, n, t: _kintsugi(q, 6.5, 0.030), zona2="o", teto=3400)]
    out.append(P(divide(v, 1), "v", "vidro", tom=lambda co: 0.12 + 0.20 * passo(2.86, 3.00, co[:, 2]), plana=True, teto=1200))
    for q in beiras(v):
        if len(q) > 20:
            out.append(P(tubo(np.r_[q, q[:1]], 0.0038, 5), "o", "metal", plana=True, teto=600))
    a = np.linspace(0, 2 * math.pi, 44, endpoint=False)
    aro = np.array([Alvo(esfera(c, r, 56, 36)).raio((math.copysign(abs(math.sin(x)) ** (2 / 2.6), math.sin(x)) * 0.212, -1.5, 2.805 + math.copysign(abs(math.cos(x)) ** (2 / 2.6), math.cos(x)) * 0.168), (0, 1, 0))[0] for x in a])
    out.append(P(tubo(aro, 0.0115, 9, volta=True), "b", "metal", plana=True, teto=1100))
    out += [P(tubo(np.c_[np.sin(a) * 0.150, -0.020 - np.cos(a) * 0.160, np.full(44, 2.572)], 0.020, 10, volta=True), "b", "metal", plana=True, teto=900)]
    b0 = np.array([0.118, 0.028, 2.985])
    out += [_de(x, "cabeca", "head") for x in lascas([(b0 + [dx, dy, 0], (0.45 + dx * 6, 0.15 + dy * 5, 1.0), h, 0.024) for dx, dy, h in ((0, 0, 0.23), (0.030, 0.030, 0.16), (-0.030, 0.020, 0.17), (0.020, -0.036, 0.14), (-0.022, -0.030, 0.12))], "n")]
    out.append(P(torno([(0.046, 0), (0.050, 0.014), (0.040, 0.028), (0.018, 0.032)], 22, c + [-0.246, 0.020, 0.0], (-1, 0, 0)), "b", "placa", plana=True, teto=300))
    return out


@peca("mao-estelar", {"a": ("Casco da nave", "#8f9ab4"), "o": ("Emendas de ouro", "#ffc85a"), "n": ("Luz da estrela", "#6fd8ff"), "c": ("Haste", "#2b3048"), "d": ("Punho", "#1b2a5a")}, 128, **arma("haste", pontas=[(0, 0.02, 1.70), (0, 0, -1.16)], fio=[[1.05, 0.10], [1.68, 0.02]]))
def mao_estelar():
    """Uma chapa arrancada do casco, amarrada a uma viga: vira lança."""
    out = [M(tubo([(0, 0, -1.10), (0, 0, 1.10)], 0.0195, 6), "c", "placa", teto=100), cabo(-0.15, 0.15, 0.0235, "d")]
    perfil = [(0.92, 0.0, 0.028, 0.030), (0.98, 0.010, 0.080, 0.046), (1.08, 0.004, 0.105, 0.060), (1.22, -0.004, 0.082, 0.072), (1.34, 0.006, 0.074, 0.046), (1.52, 0.004, 0.042, 0.032), (1.70, 0.012, 0.001, 0.001)]
    out.append(M(lamina_de(perfil, 0.034), "a", teto=300))
    for sx in (1, -1):
        for a, b, c in (((0.05, 1.02), (-0.01, 1.14), (0.03, 1.28)), ((-0.01, 1.14), (-0.045, 1.22), (-0.03, 1.33)), ((0.03, 1.28), (0.0, 1.42), (0.015, 1.58))):
            out.append(M(tubo([(sx * 0.0165, a[0], a[1]), (sx * 0.0175, b[0], b[1]), (sx * 0.0150, c[0], c[1])], 0.0042, 5), "o", teto=40))
    out += [_caco((0, 0.0, 0.90), d, h, 0.026, "n") for d, h in (((0, 0.7, 0.8), 0.17), ((0, -0.8, 0.7), 0.15), ((0.4, 0.1, 1.0), 0.13), ((-0.4, -0.1, 1.0), 0.12))]
    return out + [anel_na_vara(z, 0.027, 0.030, "o") for z in (0.84, 0.74)] + [anel_na_vara(z, 0.024, 0.018, "o") for z in (0.19, -0.19)] + [M(torno([(0.020, -1.08), (0.028, -1.11), (0.001, -1.20)], 6), "a", teto=60), _caco((0, 0, -1.02), (0, 0.5, -1), 0.09, 0.016, "n")]


@peca("mao-estelar-esq", {"n": ("Estrela", "#6fd8ff"), "o": ("Casca", "#ffc85a"), "v": ("Brilho", "#cfeeff")}, 64, **arma("magia", "L", boca=[0, 0.2], aperto=0.10))
def mao_estelar_esq():
    c, b, palma = MAO["L"]
    o = c + palma * 0.160
    k = dict(parte="mao", pesos=OSSO_DA_ARMA("L"))
    r = np.random.default_rng(11)
    d = r.normal(0, 1, (11, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    out = lascas([(o, x, h, 0.030) for x, h in zip(d, r.uniform(0.070, 0.125, 11))], "n", **k, grossa=0.9) + [Peca(esfera(o, 0.115, 20, 14), "v", "vidro", plana=True, tom=lambda co: np.full(len(co), 0.13), teto=500, **k)]
    for i in range(5):  # pedaços da casca que giram em volta
        a = 2 * math.pi * i / 5
        q = o + (b[:, 0] * math.cos(a) + b[:, 1] * math.sin(a) + b[:, 2] * 0.35 * math.sin(a * 2)) * 0.150
        out += lascas([(q, r.normal(0, 1, 3), 0.045, 0.016)], "o", "metal", **k, semente=i)
    return out


# ================================================================ MISTICISMO E RUNAS
RUNA = [((0, -1), (0, 1)), ((0, 0.2), (0.6, 0.8)), ((0, -0.3), (0.6, 0.3)), ((0, 1), (0.55, 0.45)), ((0.55, 0.45), (0, -0.05)), ((-0.5, -0.6), (0.5, 0.6)), ((-0.5, 0.6), (0.5, -0.6)), ((-0.45, 1), (0, 0.4)), ((0.45, 1), (0, 0.4))]


def runa(p, n, tam, semente=1, zona="n", parte="cima", pesos=None, cima=(0, 0, 1), off=0.004, grosso=0.0042, grade=None):
    """Um sinal inventado, aceso, assentado em `p`."""
    r = np.random.default_rng(semente)
    b = para(np.asarray(n, float) / np.linalg.norm(n), cima)
    tr = [RUNA[0]] + [RUNA[i] for i in r.choice(np.arange(1, len(RUNA)), 2, replace=False)]
    em = lambda u: np.asarray(p, float) + b[:, 0] * u[0] * tam * 0.5 + b[:, 1] * u[1] * tam * 0.5 + b[:, 2] * off  # noqa: E731
    return Peca(junta([tubo([em(a), em(c)], grosso, 5) for a, c in tr]), zona, "luz", parte, plana=True, pesos=pesos, grade=grade, teto=9999)


def pedra(p, n, w, h, zona="p", parte="cima", pesos=None, semente=1, grade=None, esp=0.022, classe="osso", cima=(0, 0, 1)):
    """Laje de contorno irregular."""
    r = np.random.default_rng(semente)
    b = para(np.asarray(n, float) / np.linalg.norm(n), cima)
    a = np.linspace(0, 2 * math.pi, 11, endpoint=False)
    k = r.uniform(0.86, 1.08, 11)
    c = np.c_[np.cos(a) * w * 0.5 * k, np.sin(a) * h * 0.5 * k]
    c = np.sign(c) * np.abs(c / [w * 0.5, h * 0.5]) ** 0.75 * [w * 0.5, h * 0.5]
    em = lambda q, z: np.asarray(p, float) + q[:, :1] * b[:, 0] + q[:, 1:] * b[:, 1] + b[:, 2] * z  # noqa: E731
    o = para_fora(aneis([em(c * 0.94, 0), em(c, esp * 0.35), em(c * 0.97, esp * 0.8), em(c * 0.86, esp)], True))
    return Peca(divide(o, 1, True), zona, classe, parte, "osso", 0.3, pesos=pesos, grade=grade, teto=260, quina=True)


@peca("roupa-runas", {"a": ("Manto", "#4f6b38"), "b": ("Bordado", "#c9b070"), "p": ("Pedras", "#7a7f78"), "n": ("Runas", "#6fffc8"), "h": ("Túnica", "#d9cfae"), "f": ("Forro", "#2f3f28"), "l": ("Musgo", "#6f8f3f"), "d": ("Couro", "#5a3f28"), "c": ("Calça", "#4a4232"), "s": ("Sola", SOLA_), "m": ("Metal", "#b98a3f")}, cano=0.50, **BARRA(1.96), cos=1.86, **SOBRE)
def runas():
    galao = [(0.008, 0.020, 0, 1)]
    o = corpo_pano(0.030, 1.78, 1.96, 1, 3)
    recorta(o, decote(2.42, 2.55, 0.165, 0.10))
    cai(o, 0.09, 22, 0.022)
    sino(o, 0.15, 1.05, 0.15)
    divide(o, 1)
    al = Alvo(so_tronco(o))
    p = [Peca(o, "h", trama="tela", beira=galao, zona2="b", forro="f", teto=8000)]
    over = saia(al, 1.84, 0.30, 0.20, 16, 7, 7, 0.024, vao=0.42, zona="a", forro="f", beira=galao, zona2="b", corte=rasgado(0.92, 0.08, 6), estampa=lambda q, n, t: _folhagem(q), nome="saia", topo=0.016)
    q = saia(al, 1.83, 0.42, 0.10, 14, 6, 6, 0.018, zona="h", beira=galao, zona2="b", nome="tunica")
    q[0].grade, q[0].fundo = over[0].grade, 0.15
    p += q + over
    # lajes penduradas em correntes de couro, na frente e nos lados do manto
    ao = Alvo(over[0].obj)
    for i, u in enumerate((-0.62, 0.62, -1.20, 1.20, -1.95, 1.95)):
        w = np.array([math.sin(u), -math.cos(u), 0])
        for j, z in enumerate((1.56, 1.26, 0.96)):
            x, n = ao.raio(w * 1.2 + [0, 0.02, z - 0.03 * (i % 3)], -w)
            if x is None:
                continue
            g = over[0].grade
            tam = 0.115 - 0.010 * j
            p += [pedra(x + n * 0.010, n, tam, tam * 1.25, semente=i * 3 + j, grade=g, esp=0.020), runa(x + n * 0.031, n, tam * 0.78, i * 3 + j + 1, grade=g)]
    # ombros de pedra com musgo
    m = mantelete(0.39, 0.055, "a", beira=galao, zona2="b", forro="f", corte=lambda a: 1 + 0.06 * np.cos(a * 6), sobre=p[0].obj)
    p += m
    r = np.random.default_rng(5)
    for s in (1, -1):
        e, w = ombro(s, 0.152), peso_ombro(s)
        for i, (u, v, t) in enumerate(((0.05, 0.62, 0.150), (-0.62, 0.35, 0.115), (0.68, 0.32, 0.115), (0.0, -0.05, 0.120))):
            x, n = e.raio(e.projeta(u * s, v)[0], 0)
            p.append(pedra(x + n * 0.050, n, t, t * 0.95, pesos=w, semente=20 + i + s, esp=0.034, cima=(0, 0.3, 1)))
            if i in (0, 3):
                p.append(runa(x + n * 0.086, n, t * 0.62, 30 + i, pesos=w, cima=(0, 0.3, 1), grosso=0.0055))
            k = x + n * 0.066 + r.normal(0, 0.035, (9, 3)) * [1, 1, 0.3]
            p.append(pelagem(k, np.broadcast_to(n, k.shape), r.normal(0, 1, k.shape) + n * 0.8, 0.030, 0.013, 2, "l", pesos=w, cai=0.1, solta=0.6))
    # peitoral: uma laje grande, com a runa maior
    q, n = no_peito_de(Alvo(m[0].obj, o), 2.20, 0, 0.012)
    p += [pedra(q, n, 0.150, 0.180, pesos="spine01", semente=44, esp=0.026), runa(q + n * 0.030, n, 0.120, 45, pesos="spine01", grosso=0.0065)]
    for s in (1, -1):
        p.append(Peca(tubo(curva([q + [s * 0.055, 0, 0.075], no_peito_de(Alvo(m[0].obj), 2.36, s * 0.110, 0.012)[0], [s * 0.130, -0.02, 2.545]], 16), 0.0095, 7), "d", "couro", plana=True, pesos="spine01", teto=160))
    p += cinta(al, "d", "m", 1.845, 0.085, "cima") + bolsa(al, 1.10, 1.80, 0.10, 0.115, zona="d", parte="cima") + bolsa(al, -1.25, 1.80, 0.085, 0.10, zona="d", parte="cima")
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.28), (1.4, 0.32), (1.5, 0.90), (0, 0.98)]), "d", "couro", off=0.016, esp=0.014, passo=0.014)
    c, _ = calca("c", (0.012, 0.022, 0.024, 0.018), 1.96, 1.86, 0.07, "tela")
    return p + c + bota("d", "s", 0.50, vira=(0.06, "d"), fivelas=(0.36,)) + luvas("d", False)


@peca("chapeu-runas", {"m": ("Aro", "#b98a3f"), "p": ("Pedras", "#7a7f78"), "n": ("Runas", "#6fffc8"), "l": ("Folhas", "#6f8f3f")}, 256, **aperta(2.945, (0.170, 0.192, 9.0), 0.028))
def chapeu_runas():
    out = [P(volta(0.172, 0.193, 2.942, 0.018, 0.007, tomba=0.012), "m", "metal", plana=True, teto=800)]
    for i, a in enumerate(np.linspace(-1.5, 1.5, 7)):
        w = np.array([math.sin(a), -math.cos(a), 0])
        q = np.array([math.sin(a) * 0.190, -0.012 - math.cos(a) * 0.211, 2.956 + 0.012 * math.cos(a)])
        h = 0.085 * (1.25 if i == 3 else 1.0 if i % 2 else 0.80)
        out += [_de(pedra(q + [0, 0, h * 0.35], w + [0, 0, 0.12], h * 0.78, h * 1.15, "p", semente=i, esp=0.018), "cabeca", "head"), _de(runa(q + [0, 0, h * 0.35] + w * 0.020, w + [0, 0, 0.12], h * 0.72, i + 3), "cabeca", "head")]
    P_, N, F = [], [], []
    for a in np.linspace(1.75, 2 * math.pi - 1.75, 12):
        w = np.array([math.sin(a), -math.cos(a), 0])
        P_.append(np.array([math.sin(a) * 0.180, -0.012 - math.cos(a) * 0.201, 2.946]) + w * 0.006), N.append(w), F.append((math.cos(a) * 0.7, math.sin(a) * 0.7, 0.8))
    out.append(P(serie(P_, N, F, 0.060, 0.030, "l", levanta=0.40, forma={"curva_": -0.2, "cava": 0.35}).obj, "l", plana=True, teto=600))
    return out


@peca("mao-runas", {"g": ("Cristal", "#6fffc8"), "b": ("Encaixe", "#b98a3f"), "c": ("Cabo", "#5a3f28")}, 64, **arma("magia", pontas=[(0, 0, 0.42), (0, 0, -0.16)], boca=[0.42, 0.0]))
def mao_runas():
    return [cabo(-0.120, 0.060, 0.0195), _caco((0, 0, 0.115), (0, 0, 1), 0.300, 0.030, grossa=0.9), _caco((0, 0.010, 0.110), (0, 0.35, 1), 0.120, 0.017), _caco((0, -0.010, 0.110), (0, -0.40, 1), 0.105, 0.016), M(torno([(0.021, 0.050), (0.031, 0.075), (0.029, 0.120), (0.036, 0.132)], 8), "b", teto=160)] + pomo(-0.115, 0.027, "b", "R", "g")


@peca("mao-runas-esq", {"p": ("Pedra", "#7a7f78"), "n": ("Runas", "#6fffc8"), "m": ("Moldura", "#b98a3f")}, 256, **arma("escudo", "L", pontas=[(0, 0, 0.24), (0, 0, -0.24)], aperto=0.75))
def mao_runas_esq():
    c, b, palma = MAO["L"]
    fora, cima = -palma, b[:, 2]
    k = dict(parte="mao", pesos=OSSO_DA_ARMA("L"))
    p = c + b[:, 1] * 0.110 + fora * 0.010
    out = [_de(pedra(p, fora, 0.270, 0.360, "p", semente=9, esp=0.040, cima=cima), "mao", OSSO_DA_ARMA("L"))]
    m = para(fora, cima)
    for i in range(3):
        for j in range(2):
            q = p + m[:, 1] * (0.100 - 0.100 * i) + m[:, 0] * (0.055 - 0.110 * j) + fora * 0.042
            out.append(_de(runa(q, fora, 0.080, 50 + i * 2 + j, cima=cima, grosso=0.0048), "mao", OSSO_DA_ARMA("L")))
    for s in (1, -1):
        q = p + m[:, 1] * s * 0.170
        out.append(Peca(caixa(q + fora * 0.020, (0.250, 0.026, 0.050), np.stack([m[:, 0], cima, fora], 1), 0.006), "m", "metal", plana=True, teto=100, **k))
    return out


@peca("roupa-cartografo", {"a": ("Túnica", "#1f2c66"), "b": ("Ouro", "#e8c060"), "n": ("Estrelas", "#cfe4ff"), "f": ("Forro", "#5a3a9a"), "h": ("Gola", "#f2ecd8"), "e": ("Faixa", "#5a3a9a"), "c": ("Calça", "#1b1f3a"), "d": ("Sapato", "#4a2f20"), "s": ("Sola", SOLA_), "m": ("Metal", "#e8c060")}, cano=0.42, **BARRA(1.97), cos=1.80, **SOBRE)
def cartografo():
    galao = [(0.010, 0.026, 0, 1), (0.034, 0.038, 0, 1)]
    o = corpo_pano(0.034, 1.78, 1.99, 1, 3)
    recorta(o, decote(2.45, 2.555, 0.165))
    cai(o, 0.09, 22, 0.022)
    sino(o, 0.16, 1.05, 0.16)
    divide(o, 1)
    al, oo = Alvo(so_tronco(o)), copia(o)
    p = [Peca(o, "a", trama="tela", beira=galao, zona2="b", forro="f", estampa=lambda q, n, t: _estrelas_do_braco(q), teto=9000)]
    p += saia(al, 1.83, 0.24, 0.17, 18, 7, 8, 0.022, vao=0.12, zona="a", forro="f", beira=galao, zona2="b", estampa=lambda q, n, t: _constelacoes(q))
    # gola de céu: disco com a roda dos signos gravada
    m = mantelete(0.36, 0.056, "f", beira=galao, zona2="b", forro="a", estampa=lambda q, n, t: _roda_do_ceu(q), sobre=p[0].obj)
    p += m + gola_pe(oo, "h", 0.095, 0.050, 0.030, beira=[(0, 0.008, 0, 1)])
    p[-1].zona2 = "b"
    am = Alvo(m[0].obj, o)
    # astrolábio no peito e meridianos de metal nos ombros
    q, n = no_peito_de(am, 2.235, 0, 0.016)
    b = para(n)
    t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    for r, e, w in ((0.066, 0.0, 0.0065), (0.050, 0.55, 0.0045), (0.050, -0.55, 0.0045)):
        x = (np.cos(t)[:, None] * b[:, 0] + np.sin(t)[:, None] * (b[:, 1] * math.cos(e) + b[:, 2] * math.sin(e))) * r
        p.append(Peca(tubo(q + n * 0.020 + x, w, 7, volta=True), "m", "metal", plana=True, pesos="spine01", teto=500))
    p += lascas([(q + n * 0.018, (math.sin(a), -0.15, math.cos(a)), h, 0.011) for a, h in ((0, 0.052), (math.pi, 0.040), (math.pi / 2, 0.036), (-math.pi / 2, 0.036))], "n", pesos="spine01")
    p += corrente(curva([q + [0.060, 0, 0.030], no_peito_de(am, 2.40, 0.140, 0.014)[0], (0.150, -0.02, 2.53)], 20), "m", 0.014, 0.0035, pesos="spine01") + corrente(curva([q + [-0.060, 0, 0.030], no_peito_de(am, 2.40, -0.140, 0.014)[0], (-0.150, -0.02, 2.53)], 20), "m", 0.014, 0.0035, pesos="spine01")
    for s in (1, -1):
        e, w = ombro(s, 0.150), peso_ombro(s)
        c = e.c + np.array([s * 0.055, 0, 0.060])
        for g in (0.0, 0.9, -0.9):
            d = np.array([s * math.cos(g), math.sin(g), 0])
            x = np.linspace(0.05, math.pi - 0.05, 24)
            p.append(Peca(tubo(c + np.outer(np.sin(x) * 0.125, d) + np.outer(np.cos(x) * 0.125, [0, 0, 1.0]), 0.0050, 6), "m", "metal", plana=True, pesos=w, teto=260))
        p += [Peca(esfera(c, 0.048, 18, 12), "n", "luz", plana=True, pesos=w, teto=300)]
    p += obi(al, "e", "b", 1.865, 0.110, False) + bolsa(al, 1.15, 1.80, zona="d", parte="cima")
    # rolos de mapa no cinto
    for i, u in enumerate((-0.85, -1.08)):
        w = np.array([math.sin(u), -math.cos(u), 0])
        x, _ = al.raio(w * 1.2 + [0, 0.02, 1.84], -w)
        c = x + w * 0.050 - [0, 0, 0.030 + 0.03 * i]
        p += [Peca(tubo([c - [0.02 * i, 0, 0.115], c + [0.02 * i, 0, 0.105]], 0.0225, 12), "h", "pano", plana=True, pesos="root", teto=120), Peca(torno([(0.0245, -0.010), (0.0265, 0), (0.0245, 0.010)], 14, c, None, True), "e", "pano", plana=True, pesos="root", teto=80)]
    c, _ = calca("c", (0.010, 0.016, 0.018, 0.016), 1.97, 1.84, 0.05, "tela")
    return p + c + bota("d", "s", 0.42, vira=(0.05, "e"), bico=0.055)


def _constelacoes(q, semente=17):
    """Estrelas ligadas por linhas finas, em grupos."""
    r = np.random.default_rng(semente)
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.40, q[:, 2]
    out = _ceu(q, 0.7, 6)
    for _ in range(11):
        c = np.array([r.uniform(-1.1, 1.1), r.uniform(0.55, 1.55)])
        n = r.integers(4, 7)
        pts = c + np.cumsum(r.normal(0, 0.055, (n, 2)), 0)
        for i in range(n):
            d = np.hypot(a - pts[i, 0], z - pts[i, 1])
            out = np.maximum(out, passo(0.0095, 0.0070, d))
            if i:
                v = pts[i] - pts[i - 1]
                k = np.clip(((a - pts[i - 1, 0]) * v[0] + (z - pts[i - 1, 1]) * v[1]) / (v @ v + 1e-9), 0, 1)
                d = np.hypot(a - pts[i - 1, 0] - k * v[0], z - pts[i - 1, 1] - k * v[1])
                out = np.maximum(out, 0.85 * passo(0.0028, 0.0016, d))
    return out


def _estrelas_do_braco(q, n=46, semente=3):
    r = np.random.default_rng(semente)
    c = q[r.choice(len(q), n, replace=False)]
    out = np.zeros(len(q))
    for p, k in zip(c, r.uniform(0.012, 0.026, n)):
        d = q - p
        m = np.abs(d).max(1) < k * 1.1
        out[m] = np.maximum(out[m], passo(1.04, 0.86, np.sqrt(np.abs(d[m, 2]) / k) + np.sqrt(np.hypot(d[m, 0], d[m, 1]) / k)))
    return out


def _roda_do_ceu(q):
    d = np.linalg.norm((q - [0, 0.02, 2.50]) * [0.92, 1.05, 1.0], axis=1)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02))
    f = np.maximum(passo(0.0032, 0.0018, np.abs(d - 0.235)), passo(0.0032, 0.0018, np.abs(d - 0.315)))
    raio = np.abs(((a * 12 / (2 * math.pi)) % 1) - 0.5) * 2 * math.pi / 12 * d
    f = np.maximum(f, passo(0.0035, 0.002, raio) * (d > 0.235) * (d < 0.315))
    k = ((a * 12 / (2 * math.pi)) + 0.5) % 1 - 0.5
    return np.maximum(f, passo(0.013, 0.010, np.hypot(k * 2 * math.pi / 12 * d, d - 0.275)))


@peca("chapeu-cartografo", {"a": ("Barrete", "#1f2c66"), "b": ("Ouro", "#e8c060"), "n": ("Estrela", "#cfe4ff"), "f": ("Forro", "#5a3a9a")}, 768, **touca(2.88, (0.176, 0.198, 0.21)))
def chapeu_cartografo():
    a_ = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    t = np.linspace(0, 1, 28)
    eixo = curva([(0, -0.012, 2.872), (0.005, 0.000, 3.00), (0.035, 0.050, 3.10), (0.120, 0.130, 3.10), (0.215, 0.165, 2.98), (0.255, 0.150, 2.82)], 28)
    r = np.interp(t, (0, 0.15, 0.45, 0.8, 1), (1, 0.93, 0.62, 0.28, 0.07))
    lin = []
    for c, k, d in zip(eixo, r, np.gradient(eixo, axis=0)):
        d = d / np.linalg.norm(d)
        x = np.array([0, -1.0, 0]) - d * (-d[1])
        x /= np.linalg.norm(x)
        lin.append(c + np.outer(np.cos(a_) * 0.216 * k, x) + np.outer(np.sin(a_) * 0.193 * k, np.cross(d, x)))
    o = para_fora(aneis(lin, True))
    des = lambda q, n, tt: _estrelas_do_braco(q, 26, 5)  # noqa: E731
    out = [P(divide(o, 1), "a", trama="tela", dobra=1.0, estampa=des, zona2="b", teto=2600), P(volta(0.193, 0.216, 2.880, 0.062, 0.012, tomba=0.008, gordo=0.006), "f", trama="tela", dobra=0.2, beira=[(0, 0.006, 0, 1)], zona2="b", teto=1100)]
    p = eixo[-1]
    g = Corda([p, p - [0, 0, 0.06], p - [0, 0, 0.13]], "head", "estrela", 2)
    out += [Peca(tubo([p, p - [0, 0, 0.085]], 0.0035, 5), "b", "metal", "cabeca", plana=True, grade=g, teto=40)]
    out += [Peca(x.obj, "n", "luz", "cabeca", plana=True, tom=x.tom, grade=g, teto=9999) for x in lascas([(p - [0, 0, 0.130], (math.sin(k), 0.0, math.cos(k)), h, 0.013) for k, h in zip(np.arange(8) * math.pi / 4, (0.062, 0.030) * 4)], "n", parte="cabeca")]
    m = np.array([0, -0.233, 2.900])
    return out + _joia(m, (0, -1, 0.05), 0.020, "n", "b")


@peca("mao-cartografo", {"a": ("Latão", "#e8c060"), "n": ("Estrela", "#cfe4ff"), "c": ("Cabo", "#4a2f20"), "b": ("Azul", "#1f2c66")}, 128, **arma("magia", pontas=[(0, 0, 0.62), (0, 0, -0.17)], boca=[0.40, 0.0]))
def mao_cartografo():
    out = [cabo(-0.125, 0.060, 0.0195)] + pomo(-0.120, 0.027, "a", "R", "n") + [M(torno([(0.019, 0.050), (0.030, 0.070), (0.020, 0.100), (0.012, 0.170)], 14), "a", teto=200)]
    c = np.array([0, 0, 0.40])
    t = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    for r, e, g, w in ((0.215, 0.0, 0.0, 0.0085), (0.185, 1.15, 0.3, 0.0060), (0.185, -0.75, 1.2, 0.0060), (0.150, 0.5, 2.2, 0.0050)):
        b = gira((0, 0, 1), math.degrees(g)) @ gira((0, 1, 0), math.degrees(e))
        out.append(M(tubo(c + np.c_[0 * t, np.cos(t) * r, np.sin(t) * r] @ b.T, w, 7, volta=True), "a", teto=700))
    for i in range(12):
        x = 2 * math.pi * i / 12
        out.append(M(esfera(c + [0, math.cos(x) * 0.215, math.sin(x) * 0.215], 0.0125 if i % 3 == 0 else 0.008, 8, 6), "b" if i % 3 == 0 else "a", "placa" if i % 3 == 0 else "metal", teto=70))
    out += [_caco(c, (0, math.sin(a), math.cos(a)), h, 0.018, "n", grossa=0.6) for a, h in zip(np.arange(8) * math.pi / 4, (0.100, 0.055) * 4)]
    return out


@peca("mao-cartografo-esq", {"p": ("Pena", "#cfe4ff"), "n": ("Tinta de luz", "#7fb4ff"), "b": ("Bico", "#e8c060")}, 64, **arma("magia", "L", pontas=[(0, 0, 0.42), (0, 0.05, -0.17)], boca=[-0.14, 0.04], aperto=0.85))
def mao_cartografo_esq():
    t = np.linspace(0, 1, 26)
    haste = np.c_[0 * t, 0.045 - 0.075 * t + 0.10 * t**2.4, -0.150 + 0.58 * t]
    out = [L(tubo(haste, 0.0062 * (1 - 0.7 * t), 7), "p", "placa", teto=200), L(torno([(0.0072, 0), (0.0060, -0.024), (0.001, -0.050)], 6, haste[0], haste[1] - haste[0]), "b", teto=50)]
    for s in (1, -1):
        lin = []
        for k in range(8, 26):
            x = (k - 8) / 17
            w = 0.052 * math.sin(math.pi * (0.10 + 0.86 * x)) ** 0.6 * (1 - 0.16 * (k % 5 == 0))
            lin.append(np.array([haste[k], haste[k] + [s * 0.006, s * w * 0.55, 0.016], haste[k] + [s * 0.004, s * w, 0.040]]))
        out.append(L(folha_de(lin), "p", "luz", teto=300, tom=lambda co: np.full(len(co), 0.92)))
    x = curva([haste[0] + [0, 0.004, -0.050], (0, 0.10, -0.30), (0, 0.02, -0.40), (0, 0.13, -0.50)], 24)
    out.append(L(tubo(x, np.linspace(0.0052, 0.0008, 24), 6), "n", "luz", mole=("tinta", x, 4), teto=200))
    return out


def nuvem(centros, zona="w", parte="cima", pesos=None, semente=2, classe="pano", grade=None, sopro=0.10):
    """Bolas que se juntam num volume só, macio: `centros` = [(ponto, raio)]."""
    r = np.random.default_rng(semente)
    out = []
    for c, k in centros:
        o = esfera(c, (k, k, k * 0.86), 16, 11)
        co = pontos(o)
        move(o, co + normais(o) * (sopro * k * ruido(co + r.uniform(0, 9), 1.6 / k, 1))[:, None])
        out.append(o)
    z = np.array([c[2] for c, _ in centros])
    o = funde(junta(out), min(k for _, k in centros) * 0.22, 3)
    return Peca(o, zona, classe, parte, plana=True, pesos=pesos, grade=grade, sombra=0.55, tom=lambda co: 0.80 + 0.30 * np.clip((co[:, 2] - z.min()) / max(np.ptp(z) + 0.12, 0.05), 0, 1), teto=4200)


def raio_(pts, zona="n", grosso=0.010, parte="cima", pesos=None, ramos=3, semente=1, grade=None):
    """Raio em zigue-zague que afina, com galhos."""
    r = np.random.default_rng(semente)
    p = refaz(np.asarray(pts, float), 11)
    comp = np.linalg.norm(p[-1] - p[0])
    p[1:-1] += r.normal(0, comp * 0.055, (9, 3))
    out = [tubo(p, np.linspace(grosso, grosso * 0.18, 11), 5)]
    for i in r.choice(np.arange(2, 8), ramos, replace=False):
        d = (p[i + 1] - p[i - 1]) + r.normal(0, comp * 0.12, 3)
        q = np.array([p[i], p[i] + d * 0.5 + r.normal(0, comp * 0.03, 3), p[i] + d * 0.95])
        out.append(tubo(q, np.linspace(grosso * 0.55, grosso * 0.10, 3), 4))
    return Peca(junta(out), zona, "luz", parte, plana=True, pesos=pesos, grade=grade, teto=9999)


@peca("roupa-tempestade", {"a": ("Manto", "#3f5f9a"), "b": ("Cobre", "#c9824a"), "n": ("Raio", "#8fe8ff"), "w": ("Nuvens", "#dfe6f4"), "f": ("Forro", "#1f2a4a"), "h": ("Túnica", "#1f2a4a"), "e": ("Faixa", "#c9824a"), "c": ("Calça", "#1b2036"), "d": ("Couro", "#3a2a2a"), "s": ("Sola", "#17121a"), "m": ("Metal", "#c9824a")}, cano=0.55, **BARRA(1.98), cos=1.80, **SOBRE)
def tempestade():
    galao = [(0.008, 0.024, 0, 1), (0.030, 0.034, 0, 1)]
    o = corpo_pano(0.032, 1.78, 1.99, 1, 3)
    recorta(o, decote(2.42, 2.55, 0.165, 0.06))
    cai(o, 0.09, 22, 0.022)
    sino(o, 0.17, 1.05, 0.17)
    divide(o, 1)
    al = Alvo(so_tronco(o))
    veias = lambda q, n, t: _relampagos(q)  # noqa: E731
    p = [Peca(o, "h", trama="tela", beira=galao, zona2="b", forro="f", teto=8000)]
    p += saia(al, 1.83, 0.24, 0.20, 18, 7, 8, 0.024, vao=0.34, zona="a", forro="f", beira=galao, zona2="n", estampa=veias, corte=rasgado(0.93, 0.07, 6))
    p[-1].beira = [(0.004, 0.010, 0, 1)]
    m = mantelete(0.45, 0.062, "a", beira=[(0.004, 0.010, 0, 1)], zona2="n", forro="f", abre=0.085, corte=lambda a: 1 + 0.10 * np.sin(a * 5) * 0.6, estampa=lambda q, n, t: _relampagos(q, 2.0, 2.6), sobre=o)
    p += m
    # gola de nuvem em volta do pescoço, com raios que escapam
    am = Alvo(m[0].obj, o)
    r = np.random.default_rng(6)
    cs = []
    for k, (rr, n, z) in enumerate(((0.165, 15, 2.515), (0.215, 18, 2.470), (0.190, 15, 2.555))):
        for a in np.linspace(0.42, 2 * math.pi - 0.42, n):
            q = np.array([math.sin(a) * rr * 1.25, 0.030 - math.cos(a) * rr * 0.95, z - 0.050 * math.cos(a) * (1 if math.cos(a) > 0 else 0.0) - 0.055 * abs(math.sin(a)) * (rr > 0.2)])
            cs.append((q + r.normal(0, 0.008, 3), r.uniform(0.048, 0.072)))
    p.append(nuvem(cs, pesos=lambda co: _peso_da_gola(co)))
    for i, (a, b) in enumerate((((0.24, -0.09, 2.50), (0.30, -0.16, 2.24)), ((-0.25, -0.07, 2.50), (-0.24, -0.18, 2.20)), ((0.16, 0.24, 2.48), (0.22, 0.27, 2.14)), ((-0.14, 0.25, 2.48), (-0.20, 0.28, 2.10)))):
        p.append(raio_([a, b], "n", 0.0095, pesos="spine01", semente=i + 2))
    # aros de cobre nos braços e na cintura, como bobinas
    for s in (1, -1):
        a_, b_ = J["upperarm01.L" if s > 0 else "upperarm01.R"], J["lowerarm01.L" if s > 0 else "lowerarm01.R"]
        for v in (0.62, 0.72, 0.82):
            q = [Alvo(o).perto(a_ + (b_ - a_) * v + w) for w in _roda(b_ - a_, 0.12, 28)]
            p.append(Peca(tubo([x + n * 0.010 for x, n in q], 0.0105, 8, volta=True), "b", "metal", plana=True, pesos="upperarm01.L" if s > 0 else "upperarm01.R", teto=400))
        p += membro("antebraco", s, espelho([(0, 0.40), (1.3, 0.44), (1.4, 0.96), (0, 1.0)]), "d", "couro", fio=0.006, fio_zona="b", off=0.014, esp=0.012, passo=0.014)
    q, n = no_peito_de(Alvo(o), 2.16, 0, 0.012)
    p += [Peca(torno([(0.052, 0), (0.060, 0.010), (0.050, 0.020)], 24, q, n, True), "b", "metal", plana=True, pesos="spine02", teto=300), Peca(esfera(q + n * 0.004, (0.048, 0.048, 0.020), 18, 10, para(n)), "f", "placa", plana=True, pesos="spine02", teto=260)]
    b = para(n)
    z_ = [q + n * 0.026 + b[:, 0] * x * 0.034 + b[:, 1] * y * 0.034 for x, y in ((0.35, 1.0), (-0.45, 0.05), (0.15, 0.10), (-0.30, -1.0))]
    p.append(Peca(tubo(z_, [0.0075, 0.0070, 0.0060, 0.0015], 5), "n", "luz", plana=True, pesos="spine02", teto=60))
    p += obi(al, "f", "b", 1.865, 0.125, False) + cinta(al, "b", None, 1.865, 0.030, "cima", fivela_=False, classe="metal", folga=0.020)
    c, _ = calca("c", (0.010, 0.016, 0.018, 0.016), 1.98, 1.84, 0.05, "tela")
    # estágio 2: raios que correm pelos aros; estágio 3: anel de nuvem carregada às costas
    dois = []
    for s in (1, -1):
        w, cot = J["wrist.L" if s > 0 else "wrist.R"], J["lowerarm01.L" if s > 0 else "lowerarm01.R"]
        for i in range(3):
            f = np.array([s * 0.3, -0.5 + 0.5 * i, 0.8 - 0.4 * i])
            dois.append(_de(raio_([cot + f * 0.090, (cot + w) / 2 + f * 0.105, w + f * 0.085], "n", 0.0070, semente=10 + i + s), "dois", "lowerarm01.L" if s > 0 else "lowerarm01.R"))
        e = ombro(s, 0.150)
        a, n = e.raio(e.projeta(0.1 * s, 0.75)[0], 0)
        dois += [_de(raio_([a + n * 0.05, a + n * 0.05 + np.array([s * 0.10, 0.02, 0.28])], "n", 0.0105, semente=20 + s), "dois", peso_ombro(s))]
    tres = []
    c0 = nas_costas_de(al, 2.36, 0, 0.260)[0] + [0, 0, 0.18]
    cs = []
    for a in np.linspace(0, 2 * math.pi, 26, endpoint=False):
        cs.append((c0 + np.array([math.sin(a) * 0.50, r.normal(0, 0.02), math.cos(a) * 0.46]) + r.normal(0, 0.012, 3), r.uniform(0.070, 0.105)))
    tres.append(nuvem(cs, parte="tres", pesos="spine01", semente=5))
    for i, a in enumerate(np.linspace(0.3, 2 * math.pi + 0.3, 7, endpoint=False)):
        u = np.array([math.sin(a), 0, math.cos(a)])
        tres.append(_de(raio_([c0 + u * 0.40, c0 + u * 0.12 + [0, 0.02, 0]], "n", 0.0105, semente=30 + i), "tres", "spine01"))
    return p + c + dois + tres + bota("d", "s", 0.55, vira=(0.06, "a"), bico=0.050, fivelas=(0.36,)) + luvas("d", False)


def _peso_da_gola(co):
    W = np.zeros((len(co), len(C.ossos)))
    k = np.clip((np.abs(co[:, 0]) - 0.17) / 0.12, 0, 1) * 0.55
    W[:, C.i["spine01"]] = 1 - k
    W[co[:, 0] > 0, C.i["shoulder01.L"]] = k[co[:, 0] > 0]
    W[co[:, 0] <= 0, C.i["shoulder01.R"]] = k[co[:, 0] <= 0]
    return W


def _relampagos(q, z0=0.30, z1=1.75, n=9, semente=4):
    """Raios bordados que descem do cinto até a barra, abrindo em galhos."""
    r = np.random.default_rng(semente)
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.40, q[:, 2]
    out = np.zeros(len(q))

    def traco(p0, p1, w):
        nonlocal out
        m = 7
        pts = np.array(p0) + (np.array(p1) - p0) * np.linspace(0, 1, m)[:, None]
        pts[1:-1, 0] += r.normal(0, 0.030, m - 2)
        for i in range(1, m):
            v = pts[i] - pts[i - 1]
            k = np.clip(((a - pts[i - 1, 0]) * v[0] + (z - pts[i - 1, 1]) * v[1]) / (v @ v + 1e-9), 0, 1)
            d = np.hypot(a - pts[i - 1, 0] - k * v[0], z - pts[i - 1, 1] - k * v[1])
            g = w * (1 - 0.55 * (i / m))
            out = np.maximum(out, passo(g, g * 0.6, d))
        return pts

    for x in np.linspace(-1.12, 1.12, n):
        x = x + r.normal(0, 0.03)
        pts = traco((x, z1 - r.uniform(0, 0.25)), (x + r.normal(0, 0.07), z0 + r.uniform(0.0, 0.25) * (z1 - z0)), 0.0085)
        for i in (2, 4):
            traco(pts[i], pts[i] + [r.choice([1, -1]) * r.uniform(0.05, 0.10), -r.uniform(0.10, 0.22) * (z1 - z0)], 0.0050)
    return out


@peca("chapeu-tempestade", {"a": ("Capuz", "#3f5f9a"), "b": ("Aro de cobre", "#c9824a"), "n": ("Raio", "#8fe8ff"), "f": ("Forro", "#1f2a4a")}, 1024, **CAPUZ)
def chapeu_tempestade():
    out = capuz_vestido("a", "f", 0.044, 0.0, 0.05, beira=[(0.004, 0.012, 0, 1)], zona2="n", manto=False)
    a = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    c = np.array([0, 0.040, 3.030])
    b = para((0, -0.32, 0.95))
    aro = lambda r: c + (np.cos(a)[:, None] * b[:, 0] + np.sin(a)[:, None] * b[:, 1]) * r  # noqa: E731
    out += [P(tubo(aro(0.330), 0.0105, 8, volta=True), "b", "metal", plana=True, teto=900), P(tubo(aro(0.300), 0.0048, 6, volta=True), "b", "metal", plana=True, teto=600)]
    for i in range(6):
        x = 2 * math.pi * i / 6 + 0.3
        q = c + (b[:, 0] * math.cos(x) + b[:, 1] * math.sin(x)) * 0.330
        out.append(P(esfera(q, 0.021, 12, 8), "b", "metal", plana=True, teto=160))
        q2 = c + (b[:, 0] * math.cos(x + 0.9) + b[:, 1] * math.sin(x + 0.9)) * 0.318
        if i % 2 == 0:
            out.append(_de(raio_([q, (q + q2) / 2 + b[:, 2] * 0.05, q2], "n", 0.0068, semente=i + 1, ramos=2), "cabeca", "head"))
    return out


@peca("mao-tempestade", {"a": ("Haste", "#3a2a2a"), "b": ("Cobre", "#c9824a"), "n": ("Raio", "#8fe8ff"), "w": ("Nuvem", "#dfe6f4"), "d": ("Punho", "#3f5f9a")}, 128, **arma("magia", pontas=[(0, 0, 1.52), (0, 0, -1.20)], boca=[1.26, 0.0], chao=True))
def mao_tempestade():
    out = [vara(-1.14, 1.00, 0.020, "a"), cabo(-0.14, 0.14, 0.0245, "d")]
    t = np.linspace(0, 1, 160)
    out.append(M(tubo(np.c_[np.cos(t * 62) * 0.029, np.sin(t * 62) * 0.029, 0.46 + 0.46 * t], 0.0058, 6), "b", teto=1500))  # bobina
    for s in (1, -1):  # duas hastes que abraçam o raio
        c = curva([(0, s * 0.012, 0.96), (0, s * 0.120, 1.08), (0, s * 0.145, 1.26), (0, s * 0.070, 1.42)], 22)
        out += [M(tubo(c, np.linspace(0.0165, 0.007, 22), 8), "b", teto=260), M(esfera(c[-1], 0.020, 12, 8), "b", teto=160)]
    for i, (p0, p1) in enumerate((((0, 0.070, 1.42), (0, -0.070, 1.42)), ((0, 0.0, 1.00), (0, 0.01, 1.50)), ((0, 0.13, 1.18), (0, -0.13, 1.22)))):
        q = raio_([p0, ((p0[0] + p1[0]) / 2 + 0.01, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2 + (0.05 if i != 1 else 0)), p1], "n", 0.0095, semente=i + 3, ramos=2)
        out.append(M(q.obj, "n", "luz", teto=9999))
    q = nuvem([((x, y, 1.01 + z), k) for x, y, z, k in ((0, 0, 0, 0.060), (0.035, 0.050, -0.006, 0.048), (-0.035, 0.045, 0.0, 0.046), (0.030, -0.050, -0.004, 0.047), (-0.032, -0.048, -0.008, 0.048), (0, 0.085, -0.02, 0.036), (0, -0.085, -0.02, 0.036))])
    out.append(M(q.obj, "w", "pano", tom=lambda co: np.full(len(co), 1.0), teto=1500))
    return out + [anel_na_vara(z, 0.026, 0.024) for z in (0.95, 0.43, 0.18, -0.18)] + [M(torno([(0.021, -1.10), (0.029, -1.13), (0.019, -1.18), (0.002, -1.20)], 12), "b", teto=120)]


@peca("mao-tempestade-esq", {"w": ("Nuvem", "#dfe6f4"), "n": ("Raio", "#8fe8ff")}, 64, **arma("magia", "L", boca=[0, 0.2], aperto=0.10))
def mao_tempestade_esq():
    c, b, palma = MAO["L"]
    o = c + palma * 0.170
    k = dict(parte="mao", pesos=OSSO_DA_ARMA("L"))
    R = b
    pos = ((0, 0, 0, 0.066), (0.070, 0.01, -0.008, 0.052), (-0.072, 0.0, -0.006, 0.054), (0.030, 0.045, 0.012, 0.048), (-0.030, 0.042, 0.016, 0.050), (0.030, -0.046, 0.004, 0.046), (-0.034, -0.044, 0.006, 0.047), (0.112, 0.0, -0.022, 0.034), (-0.114, 0.0, -0.020, 0.036))
    out = [nuvem([(o + R[:, 0] * x + R[:, 1] * y - palma * -z, r) for x, y, z, r in pos], **k)]
    for i, x in enumerate((-0.05, 0.03)):
        p0 = o + R[:, 0] * x - palma * 0.030
        out.append(_de(raio_([p0, p0 - palma * 0.10 + R[:, 0] * 0.02], "n", 0.0075, semente=i + 4, ramos=2), "mao", OSSO_DA_ARMA("L")))
    return out


# ================================================================ MITOS E LENDAS
@peca("roupa-jade", {"a": ("Jade", "#3f9f78"), "b": ("Ouro", "#e0b45a"), "k": ("Jade claro", "#a8e6c4"), "c": ("Seda", "#e08a3a"), "f": ("Forro", "#7a3a1a"), "e": ("Túnica", "#1f3f38"), "g": ("Olhos do leão", "#ffd76a"), "d": ("Couro", "#3a2a1c"), "s": ("Sola", "#1a120c")}, cano=0.80, **FARDA)
def jade():
    p = malha_justa("e", "pano", "tela", 0.014, 1.95)
    q = peitoral("a", "b", "placa", 0.009, "redondo", 0.036, abdome=0)
    al = Alvo(p[0].obj, q[0].obj)
    p += q + gorjal("a", "b", "placa", 0.132, alto=0.095, fio=0.007)
    # disco de jade com nuvens no peito
    x, n = no_peito_de(al, 2.23, 0, 0.012)
    p += [Peca(torno([(0.034, 0.006), (0.040, 0.016), (0.074, 0.016), (0.080, 0.006), (0.080, 0)], 34, x, n, True), "k", "placa", plana=True, pesos="spine01", teto=700), Peca(torno([(0.080, 0), (0.088, 0.008), (0.080, 0.016)], 34, x, n, True), "b", "metal", plana=True, pesos="spine01", teto=500), Peca(esfera(x + n * 0.004, (0.034, 0.034, 0.020), 18, 10, para(n)), "g", "luz", plana=True, pesos="spine01", teto=260)]
    for i in range(4):  # lâminas do abdome, amarradas com seda
        z = 1.955 - i * 0.050
        p += tronco(espelho([(0, z + 0.020), (0.72, z + 0.034), (1.42, z + 0.040), (1.44, z - 0.012), (0.72, z - 0.022), (0, z - 0.032)]), "k" if i % 2 else "a", "placa", fio=0.003, fio_zona="b", off=0.024 - i * 0.002, bojo=0.006, esp=0.012, passo=0.018, teto=500)
    for s in (1, -1):
        p += _leao_no_ombro(s) + braco_de_placa(s, "a", "b", "placa") + perna_de_placa(s, "a", "b", "placa", joelho=REDONDA)
    voltas = lambda q, n, t: _nuvens_bordadas(q, 0.80, 0.30)  # noqa: E731
    p += saiote(al, "a", "b", "placa", 9, 1.86, 0.30, 0.38, camadas=1) + tabardo(al, 1.85, 0.62, 0.50, "c", zona2="b", estampa=voltas, forro="f", beira=[(0.010, 0.026, 0, 1), (0.033, 0.037, 0, 1)])
    p += obi(al, "c", "b", 1.90, 0.090, False) + medalhao(al, 0, 1.90, 0.044, "b", "g")
    # faixas de seda que flutuam dos ombros
    for s in (1, -1):
        c = [(s * 0.20, 0.13, 2.46), (s * 0.34, 0.26, 2.40), (s * 0.46, 0.34, 2.10), (s * 0.42, 0.42, 1.70), (s * 0.54, 0.46, 1.30), (s * 0.50, 0.50, 0.96)]
        y = curva(c, 44)
        p.append(Peca(fita(y, np.broadcast_to([s * 0.35, 0.9, 0.2], y.shape), 0.100 + 0.012 * np.sin(np.linspace(0, 9, 44)), 0.006), "c", "pano", "costas", "tela", 0.4, forro="f", grade=Corda(c, "spine01", f"seda{s}", 7), beira=[(0.004, 0.010, 0, 1)], zona2="b", teto=500, cobre=False))
    return p + bota_de_placa("a", "b", classe="placa") + luvas("d", cano=0.25) + nos_dois(lambda s: manopla(s, "a", "b", "placa"))


def _leao_no_ombro(s):
    """Ombreira em cabeça de leão-guardião: testa, focinho, presas e juba em volutas."""
    e, w = ombro(s, 0.152), peso_ombro(s)
    out = ombreira(s, OMBROS["lisa"][:2], "a", "placa", 0.007, "b", 0.152)
    f = np.array([s * 0.55, -0.62, 0.56])
    f /= np.linalg.norm(f)
    c = e.c + np.array([s * 0.035, -0.020, 0.080])
    b = para(f, (0, 0, 1))
    em = lambda x, y, z: c + b[:, 0] * x + b[:, 1] * y + b[:, 2] * z  # noqa: E731
    k = dict(plana=True, pesos=w)
    cab = esfera((0, 0, 0), (0.098, 0.086, 0.100), 28, 18)
    co = pontos(cab)
    co[:, 2] += 0.022 * np.exp(-((co[:, 0] / 0.05) ** 2) - ((co[:, 1] + 0.028) / 0.034) ** 2) * (co[:, 2] > 0)
    co[:, 2] += 0.016 * np.exp(-(((np.abs(co[:, 0]) - 0.040) / 0.026) ** 2) - ((co[:, 1] - 0.032) / 0.018) ** 2) * (co[:, 2] > 0)
    move(cab, c + co @ b.T)
    out.append(Peca(para_fora(cab), "a", "placa", **k, tom=0.88 + 0.22 * np.clip(co[:, 1] / 0.086, -1, 1), teto=900))
    out += [Peca(esfera(em(0, -0.012, 0.118), (0.024, 0.016, 0.014), 12, 8, b), "b", "metal", **k, teto=160), Peca(junta([esfera(em(x, 0.014, 0.098), (0.0155, 0.0135, 0.010), 12, 8, b) for x in (-0.040, 0.040)]), "g", "luz", **k, teto=300)]
    boca = curva([em(-0.062, -0.030, 0.072), em(-0.035, -0.050, 0.100), em(0, -0.052, 0.112), em(0.035, -0.050, 0.100), em(0.062, -0.030, 0.072)], 20)
    out.append(Peca(tubo(boca, 0.0065, 7), "b", "metal", **k, teto=200))
    for x in espinhos([em(q, -0.050, 0.100) for q in (-0.036, 0.036)], [b @ np.array([0, -1, 0.15])] * 2, 0.036, 0.0085, "k", "placa", torce=0):
        x.pesos = w
        out.append(x)
    for i, a in enumerate(np.linspace(-2.2, 2.2, 9)):  # juba: caracóis
        q = em(math.sin(a) * 0.104, math.cos(a) * 0.092 + 0.004, -0.004)
        t = np.linspace(0, 1, 26)
        r = 0.034 * (1 - 0.82 * t)
        g = t * 7.5 + a
        esp = np.array([q + b[:, 0] * math.sin(h) * k_ + b[:, 1] * math.cos(h) * k_ + b[:, 2] * (0.018 * u) for h, k_, u in zip(g, r, t)])
        out.append(Peca(tubo(esp, 0.0105 * (1 - 0.45 * t), 7), "b" if i % 2 else "k", "metal" if i % 2 else "placa", **k, teto=200))
    return out


def _nuvens_bordadas(q, z0, alto, n=5):
    """Nuvens de caracol, em fileiras."""
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42, q[:, 2]
    out = np.zeros(len(q))
    for i in range(3):
        for k in range(-n, n + 1):
            x0, y0 = (k + 0.5 * (i % 2)) * 0.13, z0 + alto * i / 2.6
            u, v = a - x0, z - y0
            d, w = np.hypot(u, v), np.arctan2(v, u)
            esp = 0.008 + 0.0052 * ((w + math.pi) / (2 * math.pi))
            for g in range(3):
                out = np.maximum(out, passo(0.0030, 0.0018, np.abs(d - esp - 0.0125 * g)) * (d < 0.040))
            out = np.maximum(out, passo(0.0030, 0.0018, np.abs(v + 0.020 + 0.006 * np.sin(u * 60))) * (u > 0.02) * (u < 0.095))
    return out


@peca("chapeu-jade", {"a": ("Jade", "#3f9f78"), "b": ("Ouro", "#e0b45a"), "k": ("Jade claro", "#a8e6c4"), "g": ("Olhos", "#ffd76a"), "c": ("Seda", "#e08a3a")}, 256, **aperta(2.905, (0.178, 0.202, 9.0), 0.030))
def chapeu_jade():
    """Máscara de leão erguida na testa, presa com fita de seda."""
    out = [P(volta(0.180, 0.204, 2.905, 0.034, 0.008), "c", trama="tela", dobra=0.2, teto=800)]
    f = np.array([0, -0.72, 0.69])
    f /= np.linalg.norm(f)
    c = np.array([0, -0.150, 2.985])
    b = para(f, (0, 0.4, 1))
    b[:, 0] *= 1 if b[0, 0] > 0 else -1
    em = lambda x, y, z: c + b[:, 0] * x + b[:, 1] * y + b[:, 2] * z  # noqa: E731
    u, v = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(-1, 1, 27))
    x, y = u * 0.150 * np.sqrt(1 - 0.30 * v**2 * np.where(v < 0, 1.6, 0.8)), v * 0.110
    h = 0.100 - 2.6 * x**2 - 2.2 * y**2
    h += 0.044 * np.exp(-((x / 0.050) ** 2) - ((y + 0.030) / 0.040) ** 2) + 0.022 * np.exp(-(((np.abs(x) - 0.058) / 0.034) ** 2) - ((y - 0.044) / 0.018) ** 2) - 0.020 * np.exp(-(((np.abs(x) - 0.056) / 0.024) ** 2) - ((y - 0.012) / 0.016) ** 2)
    lin = [np.array([em(*q) for q in zip(x[i], y[i], h[i])]) for i in range(27)]
    o = folha_de(lin)
    if (normais(o) @ f).mean() < 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(o, 0.010, -1)
    out.append(P(o, "a", "placa", plana=True, tom=lambda co: 0.86 + 0.22 * np.clip((co - c) @ b[:, 1] / 0.11, -1, 1), teto=2600))
    z = lambda a, y_: 0.100 - 2.6 * a**2 - 2.2 * y_**2  # noqa: E731
    out += [P(esfera(em(0, -0.012, 0.150), (0.034, 0.022, 0.018), 14, 10, b), "b", "metal", plana=True, teto=220), P(junta([esfera(em(s * 0.056, 0.012, z(0.056, 0.012) - 0.008), (0.0215, 0.0165, 0.012), 14, 10, b) for s in (1, -1)]), "g", "luz", plana=True, teto=400)]
    boca = curva([em(-0.098, -0.050, z(0.098, -0.05) + 0.010), em(-0.050, -0.074, 0.112), em(0, -0.070, 0.130), em(0.050, -0.074, 0.112), em(0.098, -0.050, z(0.098, -0.05) + 0.010)], 24)
    out.append(P(tubo(boca, 0.0085, 8), "b", "metal", plana=True, teto=260))
    out += [_de(q, "cabeca", "head") for q in espinhos([em(a, -0.072, 0.112) for a in (-0.054, 0.054, -0.026, 0.026)], [b @ np.array([0, -1, 0.1])] * 4, (0.050, 0.050, 0.028, 0.028), 0.0105, "k", "placa", torce=0)]
    for i, a in enumerate(np.linspace(-1.9, 1.9, 9)):
        q = em(math.sin(a) * 0.156, math.cos(a) * 0.116 + 0.006, 0.020)
        t = np.linspace(0, 1, 28)
        r = 0.046 * (1 - 0.84 * t)
        g = t * 7.8 + a
        esp = np.array([q + b[:, 0] * math.sin(m) * k + b[:, 1] * math.cos(m) * k + b[:, 2] * (0.026 * w) for m, k, w in zip(g, r, t)])
        out.append(P(tubo(esp, 0.0135 * (1 - 0.45 * t), 7), "b" if i % 2 else "k", "metal" if i % 2 else "placa", plana=True, teto=240))
    for s, comp in ((1, 0.30), (-1, 0.38)):
        out.append(corda_de_fita([(0, 0.196, 2.90), (s * 0.03, 0.235, 2.89), (s * 0.07, 0.265, 2.90 - comp * 0.5), (s * 0.06, 0.270, 2.90 - comp)], (0, 1, 0.1), 0.040, f"ponta{s}", "c"))
    return out


@peca("mao-jade-esq", {"a": ("Jade", "#3f9f78"), "b": ("Ouro", "#e0b45a"), "k": ("Jade claro", "#a8e6c4"), "g": ("Olhos", "#ffd76a"), "c": ("Avesso", "#3a2a1c")}, 512, **arma("escudo", "L", pontas=[(0, 0, 0.40), (0, 0, -0.40)], face=True))
def mao_jade_esq():
    r = 0.36
    cont = [(r * math.cos(x) * (1 + 0.05 * math.cos(8 * x)), r * math.sin(x) * (1 + 0.05 * math.cos(8 * x))) for x in np.linspace(0, 2 * math.pi, 64, endpoint=False)]
    c, b, palma = MAO["L"]
    lado = np.cross(b[:, 2], -palma)

    def des(q, no, t):
        x, z = (q - c) @ lado, (q - c) @ b[:, 2]
        d, a = np.hypot(x, z), np.arctan2(z, x)
        f = np.maximum(passo(0.006, 0.004, np.abs(d - 0.275)), passo(0.005, 0.003, np.abs(d - 0.150)))
        onda = passo(0.0055, 0.0035, np.abs(d - 0.212 - 0.026 * np.sin(a * 8))) + passo(0.0045, 0.003, np.abs(d - 0.212 + 0.026 * np.sin(a * 8)))
        return np.maximum(f, onda * (d > 0.16) * (d < 0.27))

    out, base, up, l_, fora, al, cast, pe = _escudo(cont, estampa=des, zona2="b", bojo=0.070)
    q, n = al.raio(*cast(0, 0))
    m = para(n, up)
    k = dict(parte="mao", plana=True, pesos=pe)
    em = lambda x, y, z: q + m[:, 0] * x + m[:, 1] * y + m[:, 2] * z  # noqa: E731
    cab = esfera((0, 0, 0), (0.105, 0.098, 0.062), 26, 16)
    co = pontos(cab)
    co[:, 2] += 0.030 * np.exp(-((co[:, 0] / 0.045) ** 2) - ((co[:, 1] + 0.022) / 0.034) ** 2) * (co[:, 2] > 0) + 0.018 * np.exp(-(((np.abs(co[:, 0]) - 0.045) / 0.026) ** 2) - ((co[:, 1] - 0.040) / 0.018) ** 2) * (co[:, 2] > 0)
    move(cab, q + co @ m.T)
    out.append(Peca(para_fora(cab), "k", "placa", **k, tom=0.88 + 0.22 * np.clip(co[:, 1] / 0.098, -1, 1), teto=800))
    out += [Peca(junta([esfera(em(s * 0.042, 0.018, 0.058), (0.017, 0.014, 0.010), 12, 8, m) for s in (1, -1)]), "g", "luz", **k, teto=300), Peca(esfera(em(0, -0.012, 0.092), (0.024, 0.016, 0.013), 12, 8, m), "b", "metal", **k, teto=160)]
    a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
    out.append(Peca(tubo(np.array([em(math.cos(x) * 0.070, -0.112 + math.sin(x) * 0.070, 0.074 - 0.018 * math.sin(x)) for x in a]), 0.0125, 8, volta=True), "b", "metal", **k, teto=500))  # a argola na boca
    for i, x in enumerate(np.linspace(0, 2 * math.pi, 12, endpoint=False)):
        p0 = em(math.sin(x) * 0.118, math.cos(x) * 0.110, 0.010)
        t = np.linspace(0, 1, 22)
        g, h = t * 7.4 + x, 0.034 * (1 - 0.82 * t)
        out.append(Peca(tubo(np.array([p0 + m[:, 0] * math.sin(w) * e + m[:, 1] * math.cos(w) * e + m[:, 2] * 0.016 * u for w, e, u in zip(g, h, t)]), 0.0100 * (1 - 0.45 * t), 6), "b" if i % 2 else "a", "metal" if i % 2 else "placa", **k, teto=160))
    return out


def _vitral(q, escala=8.5, larg=0.006, n=110, semente=2, de=None):
    """Mosaico de vidro: devolve o chumbo entre os cacos (0 a 1) e um número por caco."""
    r = np.random.default_rng(semente)
    c = q[r.choice(len(q), min(n, len(q)), replace=False)] if de is None else de
    d, i = cKDTree(c).query(q, 2)
    return passo(larg, larg * 0.5, (d[:, 1] - d[:, 0]) / 2), i[:, 0], c


def _cores_de_vitral(semente=2, n=70, larg=0.005):
    """Tom por caco: uns mais claros, outros mais fundos, com um leve desvio de cor."""
    guarda = {}

    def f(q, no, t):
        _, i, c = _vitral(q, n=n, larg=larg, semente=semente, de=guarda.get("c"))
        guarda["c"] = c
        r = np.random.default_rng(semente + 1)
        base = r.uniform(0.70, 1.18, (len(c), 1)) * np.clip(1 + r.normal(0, 0.16, (len(c), 3)), 0.6, 1.3)
        return base[i]

    def chumbo(q, no, t):
        k, _, c = _vitral(q, n=n, larg=larg, semente=semente, de=guarda.get("c"))
        guarda["c"] = c
        return k

    return f, chumbo


@peca("roupa-aurora", {"a": ("Vidro rosado", "#ff9a7a"), "k": ("Vidro dourado", "#ffd27a"), "q": ("Vidro lilás", "#c9a4ff"), "b": ("Chumbo e ouro", "#c9963a"), "n": ("Luz do dia", "#fff0b8"), "e": ("Túnica", "#3a2f5a"), "c": ("Pano", "#f7ead8"), "f": ("Forro", "#ff9a7a"), "d": ("Couro", "#3a2a2a"), "s": ("Sola", "#1b1418")}, cano=0.80, **FARDA)
def aurora():
    p, al = armadura("placa", "a", "b", "e", forma="nobre", ombros_=None, justa=("pano", "tela"), fio=1.1, abdome=3, zona_ab="k", raio=0.156)
    for i, x in enumerate(p):  # cada placa vira um painel de vitral
        if x.classe == "placa" and not x.plana and x.zona in "ak":
            x.pinta, x.estampa = _cores_de_vitral(3 + i % 5, 46 if len(x.obj.data.polygons) > 700 else 16)
            x.zona2, x.trama = "b", None
    q, n = no_peito_de(al, 2.23, 0, 0.010)
    p += [Peca(x.obj, x.zona, x.classe, "cima", plana=True, pesos="spine01", teto=9999) for x in halo(q + n * 0.006, 0.048, "b", 16, 0.060, 0.012, rumo=n, fio=0.0065, alterna=0.55, grosso=0.005)] + [Peca(esfera(q, (0.044, 0.044, 0.024), 18, 10, para(n)), "n", "luz", plana=True, pesos="spine01", teto=300)]
    for s in (1, -1):
        e, w = ombro(s, 0.156), peso_ombro(s)
        k = ombreira(s, OMBROS["grande"], "a", "placa", 0.008, "b", 0.156, zonas={0: "q", 1: "k", 2: "a"}, trama=None)
        for i, x in enumerate(k):
            if not x.plana:
                x.pinta, x.estampa = _cores_de_vitral(20 + i + s, 22)
                x.zona2 = "b"
        p += k
        # raios de vidro que sobem do ombro, como um nascer do sol
        for i, a in enumerate(np.linspace(-0.85, 0.85, 7)):
            x, m = e.raio(e.projeta(a * 0.62 * s, 0.86)[0], 0)
            h = 0.10 + 0.13 * math.cos(a * 1.3)
            p += lascas([(x + m * 0.045, np.array([s * (0.35 + 0.25 * abs(a)), a * 0.55, 1.0]), h, 0.021)], ("k", "a", "q")[i % 3], "luz", pesos=w, semente=i, grossa=0.32)
    sol = lambda q, n, t: _sol_nascente(q, 0.0, 1.02, 0.17)  # noqa: E731
    p += tabardo(al, 1.85, 0.62, 0.52, "c", zona2="a", estampa=sol, forro="f", beira=[(0.010, 0.028, 0, 1)]) + saiote(al, "k", "b", "placa", 8, 1.86, 0.20, 0.58, trama=None) + cinta(al, "b", None, 1.865, 0.058, "cima", fivela_=False, classe="metal") + medalhao(al, 0, 1.865, 0.044, "b", "n")
    p += capa(2.50, 0.32, 0.200, 0.56, "c", "f", beira=[(0.010, 0.030, 0, 1)], zona2="a", topo=al, estampa=lambda q, n, t: _sol_nascente(q, 0.0, 0.62, 0.30, 18))
    return p


def _sol_nascente(q, cx, cz, r, n=13):
    """Meio sol na barra, com raios em leque que sobem."""
    x, z = q[:, 0] - cx, q[:, 2] - cz
    d, a = np.hypot(x, z), np.arctan2(x, z)
    leque = passo(-0.05, 0.05, np.cos(a * n) - 0.05) * (d > r * 1.20) * (d < r * 3.6) * (np.abs(a) < 1.5) * (0.35 + 0.65 * passo(r * 3.6, r * 1.6, d))
    aro = passo(0.007, 0.004, np.abs(d - r * 1.10))
    return np.where(z > -0.30, np.maximum.reduce([passo(-0.003, 0.003, r - d), leque, aro]), 0)


@peca("chapeu-aurora", {"a": ("Vidro rosado", "#ff9a7a"), "k": ("Vidro dourado", "#ffd27a"), "q": ("Vidro lilás", "#c9a4ff"), "b": ("Ouro", "#c9963a"), "n": ("Luz do dia", "#fff0b8"), "d": ("Forro", "#3a2f5a")}, 768, **touca(2.62, (0.182, 0.206, 0.212), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_aurora():
    out, o = _elmo_aberto("a", "b", "d", "placa", 0.012, None)
    for i, x in enumerate(out[:2]):
        x.pinta, x.estampa = _cores_de_vitral(40 + i, 44)
        x.zona2 = "b"
    c = np.array([0, -0.170, 2.935])
    for i, a in enumerate(np.linspace(-1.32, 1.32, 13)):  # o leque do sol nascente
        h = 0.155 + 0.085 * math.cos(a * 1.1)
        d = np.array([math.sin(a), 0.16, math.cos(a)])
        l_ = np.array([math.cos(a), 0, -math.sin(a)])
        w0, w1 = 0.0125, 0.0330
        lin = [np.array([c + d * r_ - l_ * w + [0, y, 0], c + d * r_ + l_ * w + [0, y, 0]]) for y in (-0.006, 0.006) for r_, w in ((0.085, w0), (0.085 + h, w1))]
        o_ = para_fora(aneis([np.r_[lin[0], lin[1][::-1]], np.r_[lin[2], lin[3][::-1]]], True))
        out.append(P(o_, ("k", "a", "q")[i % 3], "luz", plana=True, tom=lambda co, c=c: 0.72 + 0.36 * np.clip(np.linalg.norm(co - c, axis=1) / 0.32, 0, 1), teto=60))
        out.append(P(tubo([c + d * 0.080 - l_ * w0, c + d * (0.088 + h) - l_ * w1], 0.0038, 5), "b", "metal", plana=True, teto=30))
    t = np.linspace(-1.42, 1.42, 40)
    for r_, w in ((0.082, 0.0075), (0.0, 0)):
        if w:
            out.append(P(tubo(np.array([c + np.array([math.sin(a), 0.16, math.cos(a)]) * r_ for a in t]), w, 7), "b", "metal", plana=True, teto=400))
    q = c + np.array([0, -0.052, 0.008])
    out.append(P(esfera(q, (0.052, 0.040, 0.052), 20, 14), "n", "luz", plana=True, teto=400))
    return out


@peca("mao-aurora", {"a": ("Vidro rosado", "#ff9a7a"), "k": ("Vidro dourado", "#ffd27a"), "q": ("Vidro lilás", "#c9a4ff"), "b": ("Ouro", "#c9963a"), "c": ("Punho", "#3a2f5a"), "n": ("Luz do dia", "#fff0b8")}, 64, **arma("lamina", pontas=[(0, 0, 1.40), (0, 0, -0.19)], fio=[[0.35, 0.04], [1.38, 0.0]]))
def mao_aurora():
    """Lâmina de vitral: painéis de vidro presos numa armação de ouro."""
    larg = lambda z: float(np.interp(z, (0.08, 0.16, 0.30, 1.15, 1.40), (0.045, 0.062, 0.054, 0.046, 0.001)))  # noqa: E731
    cortes = np.array([0.08, 0.27, 0.44, 0.63, 0.80, 0.98, 1.16, 1.40])
    out = []
    for i in range(7):
        z0, z1 = cortes[i], cortes[i + 1]
        for s in (1, -1):
            inc = 0.035 * (1 if i % 2 else -1)
            quad = np.array([(0, 0.0, z0 + (inc if i else 0)), (0, s * larg(z0), z0), (0, s * larg((z0 + z1) / 2), (z0 + z1) / 2), (0, s * larg(z1), z1), (0, 0.0, z1 - (inc if i < 6 else 0))])
            o = para_fora(aneis([quad * [1, 1, 1] + [-0.0055, 0, 0], quad + [0.0055, 0, 0]], True))
            edita(o, lambda bm: bmesh.ops.holes_fill(bm, edges=bm.edges))
            out.append(M(o, ("a", "k", "q")[(i * 2 + (s > 0)) % 3], "luz", teto=60, tom=lambda co, i=i, s=s: np.full(len(co), 0.82 + 0.05 * ((i * 3 + (s > 0)) % 5))))
        if i:
            out.append(M(tubo([(0, -larg(z0), z0), (0, 0, z0 + (0.035 if i % 2 else -0.035)), (0, larg(z0), z0)], 0.0055, 5), "b", teto=40))
    z = np.linspace(0.08, 1.40, 26)
    out += [M(tubo(np.array([(0, s * larg(h), h) for h in z]), 0.0068, 6), "b", teto=300) for s in (1, -1)] + [M(tubo([(0, 0, 0.08), (0, 0, 1.40)], 0.0062, 6), "b", teto=60)]
    g = curva([(0, -0.165, 0.110), (0, -0.095, 0.060), (0, 0, 0.052), (0, 0.095, 0.060), (0, 0.165, 0.110)], 24)
    out.append(M(tubo(g, 0.0165, 9), "b", teto=400))
    return out + [M(esfera((0, 0, 0.064), (0.030, 0.034, 0.034), 14, 10), "n", "luz", teto=260), cabo(-0.125, 0.036)] + pomo(-0.125, 0.032, "b", "R", "n")


@peca("roupa-trovao", {"a": ("Couro", "#4a3428"), "b": ("Bronze", "#c98a4a"), "e": ("Malha", "#2f3a4a"), "n": ("Trovão", "#8fe0ff"), "c": ("Pano", "#2a4f86"), "f": ("Forro", "#1b2a45"), "p": ("Pele", "#b8a890"), "o": ("Chifre", "#e6d8b8"), "h": ("Calça", "#33302f"), "d": ("Couro escuro", "#2a1d16"), "s": ("Sola", "#17100c")}, cano=0.62, **FARDA)
def trovao():
    tranca = lambda q, n, t: _no_celta(q)  # noqa: E731
    p = malha_justa("e", "metal", "cota", 0.014, 1.30, False)
    q = peitoral("b", "a", "metal", 0.007, "curto", 0.034, abdome=0, trama="risco")
    q[0].estampa, q[0].zona2 = (lambda x, n, t: _espirais(x)), "n"
    al = Alvo(p[0].obj, q[0].obj)
    v = corpo_pano(0.026, 1.80, 0, 1, 3)
    recorta(v, lambda x: x[:, 2] - 2.14)
    divide(v, 1)
    p += q + [Peca(v, "a", "couro", trama="couro", dobra=0.6, beira=[(0, 0.006, -0.3)], teto=1800)]
    p += manto_de_pele("p", al, comp=0.150, raios=(0.12, 0.16, 0.20, 0.24))
    for s in (1, -1):
        e, w = ombro(s, 0.152), peso_ombro(s)
        k = ombreira(s, OMBROS["lisa"], "b", "metal", 0.007, "a", 0.152, trama="risco", fio_classe="couro")
        for x in k[::2]:
            x.estampa, x.zona2 = (lambda y, n, t: _espirais(y, 0.055)), "n"
        p += k
        p += membro("antebraco", s, espelho([(0, 0.08), (1.5, 0.12), (1.65, 0.92), (0, 0.98)]), "a", "couro", fio=0.006, fio_zona="b", off=0.018, esp=0.016, passo=0.014) + membro("antebraco", s, espelho([(0, 0.20), (0.62, 0.30), (0.62, 0.72), (0, 0.84)]), "b", "metal", off=0.034, esp=0.010, bojo=0.006, passo=0.013)
    p += _braceletes(1, "b", (0.60, 0.70)) + _braceletes(-1, "b", (0.60, 0.70))
    # disco de bronze no cinto, com a tríplice espiral
    ac = Alvo(v)
    p += cinta(ac, "d", None, 1.865, 0.110, "cima", fivela_=False) + [Peca(torno([(0.066, 0), (0.074, 0.010), (0.062, 0.018), (0.001, 0.022)], 30, *no_peito_de(ac, 1.865, 0, 0.014)), "b", "metal", plana=False, trama="risco", dobra=0, estampa=lambda x, n, t: _triskele(x, no_peito_de(ac, 1.865)[0], 0.056), zona2="n", pesos="root", teto=400, quina=False)]
    over = saia(al, 1.86, 0.98, 0.10, 13, 5, 6, 0.018, vao=0.55, zona="c", forro="f", beira=[(0.006, 0.050, 0, 0)], corte=rasgado(0.93, 0.07, 5), estampa=tranca, zona2="b")
    p += over + saiote(al, "a", "b", "couro", 7, 1.86, 0.30, 0.0, trama="couro")
    p += capa(2.49, 0.34, 0.200, 0.54, "c", "f", beira=[(0, 0.006, -0.3)], topo=al, corte=rasgado(0.90, 0.10, 6), estampa=lambda x, n, t: np.maximum(_relampagos(x, 0.40, 2.2, 7, 9), 0), zona2="n")
    c, cc = calca("h", (0.012, 0.026, 0.030, 0.014), 1.98, 1.90, 0.08, "sarja")
    # estágio 2: runas de raio nos braços e galhos nos ombros; estágio 3: pássaro do trovão às costas
    dois = []
    for s in (1, -1):
        e, w = ombro(s, 0.152), peso_ombro(s)
        for i, (u, k) in enumerate(((-0.35, 0.24), (0.25, 0.30))):
            x, n = e.raio(e.projeta(u * s, 0.80)[0], 0)
            dois += _galhada(x + n * 0.030, (s * 0.65, 0.10 + 0.2 * i, 1.0), k, "o", 7 + i, "dois", w, ponta="n")
        w0, cot = J["wrist.L" if s > 0 else "wrist.R"], J["lowerarm01.L" if s > 0 else "lowerarm01.R"]
        f = np.array([s * 0.35, -0.45, 0.75])
        dois.append(_de(raio_([cot + f * 0.085, w0 + f * 0.080], "n", 0.0080, semente=40 + s), "dois", "lowerarm01.L" if s > 0 else "lowerarm01.R"))
    tres = []
    c0 = nas_costas_de(al, 2.34, 0, 0.16)[0]
    for s in (1, -1):  # asas abertas feitas de raios
        base = c0 + [s * 0.05, 0, 0.02]
        for i in range(6):
            a = 0.25 + i * 0.30
            fim = base + np.array([s * math.sin(a) * (0.98 - 0.05 * i), 0.14, math.cos(a) * (0.86 - 0.04 * i)])
            meio = base + (fim - base) * 0.45 + [0, 0.06, 0.07]
            tres.append(_de(raio_([base, meio, fim], "n", 0.0165 - 0.0012 * i, semente=50 + i * 2 + (s > 0), ramos=4), "tres", "spine01"))
    return p + c + nos_dois(lambda s: joelheira(s, REDONDA, "b", "metal", 0.100, 0.006, "a")) + dois + tres + bota_de_pele("d", "p", "s", 0.62, amarra="a") + luvas("d", False)


def _galhada(p, rumo, alto, zona="o", semente=1, parte="cabeca", pesos="head", ponta=None, grosso=0.017):
    """Um galho de cervo: haste curva com pontas para cima."""
    d = np.asarray(rumo, float) / np.linalg.norm(rumo)
    p = np.asarray(p, float)
    s = np.sign(d[0]) or 1
    fora = np.array([s, 0.10, 0.0])
    c = curva([p, p + d * alto * 0.30 + fora * alto * 0.12, p + d * alto * 0.62 + fora * alto * 0.26, p + d * alto + fora * alto * 0.10], 22)
    t = np.linspace(0, 1, 22)
    out = [tubo(c, grosso * (1 - 0.80 * t) + 0.002, 8)]
    pontas = [c[-1]]
    r = np.random.default_rng(semente)
    for i, (k, h) in enumerate(((4, 0.34), (9, 0.42), (14, 0.32))):
        e = np.array([-s * 0.10 + s * 0.35 * (i % 2), -0.75 + 0.35 * i, 0.85]) + r.normal(0, 0.06, 3)
        e /= np.linalg.norm(e)
        q = curva([c[k], c[k] + e * alto * h * 0.5 + fora * alto * 0.05, c[k] + (e + [0, 0, 0.35]) * alto * h], 10)
        out.append(tubo(q, np.linspace(grosso * 0.62, 0.002, 10), 7))
        pontas.append(q[-1])
    o = junta(out)
    res = [Peca(o, zona, "osso", parte, plana=True, pesos=pesos, tom=lambda co: 0.70 + 0.42 * np.clip((co - p) @ d / alto, 0, 1), teto=900)]
    if ponta:
        res.append(Peca(junta([esfera(q, 0.0085, 8, 6) for q in pontas]), ponta, "luz", parte, plana=True, pesos=pesos, teto=400))
    return res


def _espirais(q, passo_=0.075):
    """Voltas gravadas no bronze."""
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.24, q[:, 2]
    u, v = (a / passo_) % 1 - 0.5, (z / passo_) % 1 - 0.5
    d, w = np.hypot(u, v), np.arctan2(v, u)
    f = np.abs(((d * 5.2 - (w + math.pi) / (2 * math.pi)) % 1) - 0.5)
    return passo(0.16, 0.08, f) * (d < 0.44) * 0.85


def _triskele(q, c, r):
    x, y = (q[:, 0] - c[0]) / r, (q[:, 2] - c[2]) / r
    f = np.zeros(len(q))
    for i in range(3):
        a = 2 * math.pi * i / 3 + math.pi / 2
        u, v = x - 0.46 * math.cos(a), y - 0.46 * math.sin(a)
        d, w = np.hypot(u, v), np.arctan2(v, u) - a
        esp = np.abs(((d * 4.6 - (w % (2 * math.pi)) / (2 * math.pi)) % 1) - 0.5)
        f = np.maximum(f, passo(0.17, 0.09, esp) * (d < 0.46))
    return f


def _no_celta(q, z0=1.06, alto=0.052):
    """Trança de duas fitas que corre na barra."""
    a, z = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 7, (q[:, 2] - z0) / alto
    k = np.floor(a / math.pi)
    u, v = 0.55 * np.sin(a), -0.55 * np.sin(a)
    cima = np.where(k % 2 == 0, 1, 0)
    f1, f2 = 0.24 - np.abs(z - u), 0.24 - np.abs(z - v)
    b1, b2 = passo(0.0, 0.05, f1) * passo(0.17, 0.12, f1), passo(0.0, 0.05, f2) * passo(0.17, 0.12, f2)
    some1, some2 = (f2 > -0.03) & (cima == 0), (f1 > -0.03) & (cima == 1)
    return np.maximum.reduce([np.where(some1, 0, b1), np.where(some2, 0, b2), passo(0.10, 0.05, np.abs(np.abs(z) - 0.98))])


@peca("chapeu-trovao", {"b": ("Aro de bronze", "#c98a4a"), "o": ("Galhada", "#e6d8b8"), "n": ("Trovão", "#8fe0ff"), "p": ("Pele", "#b8a890")}, 128, **aperta(2.930, (0.170, 0.192, 9.0), 0.030))
def chapeu_trovao():
    out = [P(volta(0.172, 0.193, 2.930, 0.036, 0.009, tomba=0.012), "b", "metal", plana=True, teto=900)]
    q = np.array([0, -0.210, 2.948])
    out += _joia(q, (0, -1, 0.1), 0.022, "n", "b")
    for s in (1, -1):
        out += _galhada((s * 0.110, -0.085, 2.955), (s * 0.55, 0.12, 1.0), 0.44, semente=3 + s, ponta="n")
        out.append(P(torno([(0.026, 0), (0.029, 0.012), (0.022, 0.026)], 14, (s * 0.108, -0.086, 2.945), (s * 0.45, 0.05, 1.0), True), "b", "metal", plana=True, teto=160))
        out += _joia((s * 0.075, -0.197, 2.944), (s * 0.4, -1, 0.1), 0.011, "n", "b")
    P_ = [np.array([math.sin(a) * 0.178, -0.012 - math.cos(a) * 0.199, 2.918]) for a in np.linspace(1.2, 2 * math.pi - 1.2, 22)]
    N = [np.array([p[0], p[1] + 0.012, 0]) / np.hypot(p[0], p[1] + 0.012) for p in P_]
    out.append(pelagem(P_, N, [n * 0.3 + [0, 0, -1.0] for n in N], 0.075, 0.024, 2, "p", "cabeca", "head", cai=0.1, solta=0.35))
    return out


@peca("mao-trovao", {"a": ("Lâmina", "#aab4c4"), "b": ("Bronze", "#c98a4a"), "n": ("Trovão", "#8fe0ff"), "c": ("Cabo", "#4a3428"), "d": ("Punho", "#2a1d16"), "p": ("Pele", "#b8a890")}, 256, **arma("pesada", pontas=[(0, 0.34, 1.02), (0, -0.34, 1.02), (0, 0, -0.44)], fio=[[0.62, 0.32], [1.06, 0.32]]))
def mao_trovao():
    out = [vara(-0.42, 1.02, 0.022), cabo(-0.13, 0.11, 0.0255, "d")]
    for s in (1, -1):  # dois gumes em meia-lua, vazados
        o = folha_de_machado(0.300, 0.50, 0.05, 0.022, 0.84, 0.040, 1.05)
        recorta(o, lambda q: 1 - ((q[:, 1] - 0.125) / 0.034) ** 2 - ((q[:, 2] - 0.84) / 0.040) ** 2)
        if s < 0:
            move(o, pontos(o) * [1, -1, 1])
            para_fora(o)
        out.append(M(o, "a", teto=800, tom=lambda co, s=s: 0.74 + 0.42 * passo(0.235, 0.262, s * (co - MAO["R"][0]) @ MAO["R"][1][:, 1])))
        for sx in (1, -1):
            r = raio_([(sx * 0.013, s * 0.045, 0.84), (sx * 0.010, s * 0.16, 0.92), (sx * 0.006, s * 0.27, 0.99)], "n", 0.0060, semente=5 + s, ramos=2)
            out.append(M(r.obj, "n", "luz", teto=400))
            r = raio_([(sx * 0.013, s * 0.045, 0.84), (sx * 0.010, s * 0.16, 0.76), (sx * 0.006, s * 0.27, 0.68)], "n", 0.0050, semente=8 + s, ramos=2)
            out.append(M(r.obj, "n", "luz", teto=400))
    out += [M(torno([(0.032, 0.72), (0.042, 0.75), (0.042, 0.93), (0.032, 0.96)], 14), "b", teto=200), M(esfera((0, 0, 0.84), (0.052, 0.034, 0.034), 14, 10), "n", "luz", teto=260), M(lamina_de([(1.00, 0, 0.020, 0.020), (1.05, 0, 0.034, 0.034), (1.24, 0, 0.001, 0.001)], 0.030), "b", teto=120)]
    r = np.random.default_rng(3)
    q = na_mao(np.array([[math.sin(a) * 0.024, -math.cos(a) * 0.024, 0.68 - 0.03 * (i % 2)] for i, a in enumerate(np.linspace(0, 2 * math.pi, 16, endpoint=False))]))
    n = na_mao(np.array([[math.sin(a), -math.cos(a), 0.0] for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)])) - na_mao(np.zeros((1, 3)))
    baixo = (na_mao(np.array([[0, 0, -1.0]])) - na_mao(np.zeros((1, 3))))[0]
    k = pelagem(q, n, n * 0.35 + baixo + r.normal(0, 0.05, n.shape), 0.115, 0.022, 2, "p", "mao", OSSO_DA_ARMA("R"), cai=0.0, solta=0.25)
    return out + [k] + [anel_na_vara(z, 0.027, 0.024) for z in (0.62, 0.17, -0.19)] + pomo(-0.41, 0.034, "b", "R", "n")


@peca("mao-trovao-esq", {"o": ("Chifre", "#e6d8b8"), "b": ("Bronze", "#c98a4a"), "n": ("Trovão", "#8fe0ff"), "c": ("Correia", "#4a3428")}, 256, **arma("objeto", "L", pontas=[(0, 0.2, -0.24)], jeito="beber", aperto=0.85))
def mao_trovao_esq():
    c = curva([(0, 0.020, 0.200), (0, 0.045, 0.090), (0, 0.020, -0.060), (0, 0.080, -0.200), (0, 0.230, -0.260), (0, 0.360, -0.200)], 40)
    t = np.linspace(0, 1, 40)
    r = 0.016 + 0.060 * t**1.5
    out = [L(tubo(c, r, 18, fecha=False), "o", "osso", plana=False, trama="osso", dobra=0.3, teto=900, quina=False)]
    for i, h in enumerate((2, 12, 24, 38)):
        d = c[min(h + 1, 39)] - c[max(h - 1, 0)]
        out.append(L(torno([(r[h] * 1.0, -0.012), (r[h] * 1.12 + 0.002, 0), (r[h] * 1.0, 0.012)], 20, c[h], d, True), "b", teto=200))
    out += [L(esfera(c[39] - (c[39] - c[37]) * 0.4, (0.052, 0.052, 0.052), 14, 10), "n", "luz", teto=260), L(torno([(0.012, 0), (0.017, 0.010), (0.010, 0.022)], 12, c[0], c[0] - c[2]), "b", teto=80)]
    k = curva([c[4], (0, -0.09, 0.02), (0, -0.12, -0.22), (0, 0.05, -0.36), c[30]], 30)
    out.append(L(tubo(k, 0.0062, 6), "c", "couro", mole=("correia", k[:22], 4), teto=200))
    return out


if __name__ == "__main__":
    roda(sys.argv[1:])
