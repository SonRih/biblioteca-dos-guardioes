"""python skins_criaturas.py [nomes…] — criaturas, máquinas e ofícios: vampiro, lobisomem, robô, ciborgue, ferreiro…"""

import sys

from skins_aventura import _de, _elmo_aberto, pixels
from roupas_dia import _alca
from trajes import *  # noqa: F403

OURO = "#d9a93f"


# ---------------------------------------------------------------- Conde da Meia-Noite
def _barra_de_morcego(n=5, fundo=0.86, alto=0.13):
    """Barra em arcos, como a asa de um morcego: pontas entre curvas."""
    return lambda u, t: fundo + alto * (1 - np.abs(np.sin((u + 1) * n * math.pi / 2)) ** 0.75)


@peca("roupa-vampiro", {"a": ("Casaca", "#1d1822"), "b": ("Filetes", "#c9a24a"), "f": ("Forro e capa por dentro", "#a3121f"), "h": ("Colete", "#7a1220"), "k": ("Camisa", "#f0ece6"), "g": ("Rubi", "#ff3040"), "w": ("Capa", "#17131c"), "c": ("Calça", "#1b1720"), "d": ("Sapato", "#120f15"), "s": ("Sola", "#0b090d"), "m": ("Metal", "#c9a24a")}, cano=0.25, **BARRA(1.98), cos=1.885, **SOBRE)
def vampiro():
    galao = [(0.004, 0.012, 0, 1)]
    damasco = lambda q, n, t: passo(0.10, 0.28, np.cos(t[:, 1] * 70) * np.cos(t[:, 0] * 50) - 0.45 + 0.35 * np.cos(t[:, 1] * 140) * np.cos(t[:, 0] * 100)) * 0.55  # noqa: E731
    j, t, m = casaca("a", "b", "f", 0.10, 0.62, gola="nada", canhao="f", galao=galao, vao=1.25, larg_=0.10, pregas=4, corte=lambda a, t: 1 - 0.10 * np.abs(np.sin(a * 2.0)))
    al = Alvo(t)
    v, av = debaixo("h", j, 0.22, None, 0.022, 1.78, 0.2, "tela", estampa=damasco, zona2="b")
    b, ab = debaixo("k", j + v, 0.02, "alta", 0.012, 1.82, 0.3)
    j += lapela(al, "f", 0.130, 2.04, 0.092, pico=0.030)
    j += fecha_com(av, np.linspace(1.89, 2.20, 5), "m", 0, 0.011, classe="metal")
    for i in range(4):  # babado de renda
        z = 2.440 - i * 0.045
        u = np.linspace(-1, 1, 25)
        lin = []
        for k in (0, 0.5, 1):
            x, h = u * (0.036 + 0.008 * i + 0.012 * k), z - 0.056 * k
            lin.append(np.array([no_peito_de(ab, h, xx)[0] + [0, -0.016 - 0.006 * i - 0.014 * math.cos(uu * 13) * k, 0] for xx, uu in zip(x, u)]))
        o = folha_de(lin)
        espessa(o, 0.004, 0)
        j.append(Peca(divide(o, 1), "k", "pano", dobra=0.2, teto=300, pesos="spine01", sombra=0.5))
    q, n = no_peito_de(ab, 2.445, 0, 0.034)
    j += gema(q, n, 0.026, "g", "b", pesos="spine01") + corrente(curva([no_peito_de(av, 2.06, 0.10, 0.012)[0], no_peito_de(av, 1.99, 0.05, 0.020)[0], no_peito_de(av, 2.06, 0.005, 0.012)[0]], 16), "m", 0.010, 0.0026, pesos="spine03")
    # a gola: duas asas de morcego em volta do rosto
    a = np.linspace(0.62, 2 * math.pi - 0.62, 73)
    alto = 0.150 + 0.120 * np.abs(np.sin((a - math.pi) * 1.9)) ** 0.8 * (np.abs(a - math.pi) > 0.25)
    base = np.c_[np.sin(a) * 0.150, 0.022 - np.cos(a) * 0.150, 2.485 + 0.045 * -np.cos(a)]
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    g = folha_de([base + fora * (0.030 * x + 0.120 * x**2) + np.c_[0 * a, 0 * a, alto * x] for x in np.linspace(0, 1, 9)])
    virada(g, (0, 0.02, 2.6))
    espessa(g, 0.010, -1)
    q = Peca(divide(g, 1), "w", "pano", "cima", None, 0.3, beira=galao, zona2="b", forro="f", pesos="spine01", teto=1800)
    j.append(q)
    k = capa(2.51, 0.16, 0.225, 0.72, "w", "f", K=8, pregas=5, funda=0.034, corte=_barra_de_morcego(5, 0.88, 0.12), beira=galao, zona2="b", topo=al)
    c, cc = calca("c", (0.008, 0.012, 0.014, 0.014), 1.98, 1.885, 0.05, "tela", costura=False)
    return j + v + b + k + c + sapato("d", "s", 0.062, 0.032) + luvas("k", trama="tela", classe="pano") + nos_dois(lambda s: _unhas(s, "d", 0.030))


def _unhas(s, zona="o", comp=0.035, raio=0.0085, classe="osso", dedos=(1, 2, 3, 4, 5)):
    """Garras na ponta dos dedos."""
    t, out = "L" if s > 0 else "R", []
    for i in dedos:
        a, b = J[f"finger{i}-2.{t}"], J[f"finger{i}-3.{t}"]
        d = (b - a) / np.linalg.norm(b - a)
        dorso = np.cross(J[f"finger3-1.{t}"] - J[f"wrist.{t}"], J[f"finger2-1.{t}"] - J[f"finger5-1.{t}"]) * s
        dorso = dorso / np.linalg.norm(dorso) * (1 if dorso[0] * s >= 0 else -1)
        p = b + d * (0.024 if i > 1 else 0.026) + dorso * 0.002
        x = np.linspace(0, 1, 6)
        c = p + np.outer(x * comp, d) - np.outer(x**2 * comp * 0.35, dorso)
        out.append(Peca(tubo(c, raio * (1 - x) ** 0.8 + 0.0006, 7), zona, classe, "maos", plana=True, pesos=f"finger{i}-3.{t}", teto=90))
    return out


@peca("chapeu-vampiro", {"a": ("Asas", "#1d1822"), "b": ("Armação", "#c9a24a"), "g": ("Rubi", "#ff3040")}, 256, **aperta(2.945, (0.170, 0.192, 9.0), 0.026, rumo=(0, -1, 0)))
def chapeu_vampiro():
    out = tiara_de(lambda u: 0.014 + 0.030 * max(1 - abs(u) / 0.18, 0), "b")
    out += _joia((0, -0.212, 2.972), (0, -1, 0.1), 0.019, "g", "b")
    for s in (1, -1):
        p0 = np.array([s * 0.120, -0.110, 2.955])
        X, Y = np.array([s * 0.82, 0.45, 0.10]), np.array([s * 0.10, 0.10, 1.0])
        cot = p0 + X * 0.060 + Y * 0.150
        pontas = [p0 + X * u + Y * v for u, v in ((0.275, 0.165), (0.235, 0.050), (0.140, 0.000))]
        dedos = [curva([cot, cot + (p - cot) * 0.5 + Y * 0.018, p], 12) for p in pontas]
        out.append(P(tubo(curva([p0, p0 + (cot - p0) * 0.5 - X * 0.012, cot, cot + Y * 0.030 - X * 0.010], 14), np.linspace(0.010, 0.002, 14), 6), "b", "metal", plana=True, teto=120))
        out += [P(tubo(d, np.linspace(0.0065, 0.0015, 12), 5), "b", "metal", plana=True, teto=100) for d in dedos]
        lados_ = [*dedos, curva([cot, p0 + X * 0.015 + Y * 0.07, p0], 12)]
        for a, b in zip(lados_, lados_[1:]):
            lin = []
            for i in range(12):
                x = np.linspace(0, 1, 7)[:, None]
                m = a[i] * (1 - x) + b[i] * x
                lin.append(m + (cot - m) * (0.24 * np.sin(x * math.pi) * (i / 11) ** 3))
            out.append(P(folha_de(lin), "a", "couro", plana=True, tom=None, teto=300))
    return out


# ---------------------------------------------------------------- Lobisomem da Alcateia
def _pelo_no_membro(qual, s, zona, ts, n=16, comp=0.085, larg=0.024, alvo=None, fitas=2, raio=0.09, sai=0.0, parte=None, semente=5):
    """Pelo em volta de um membro, deitado para a ponta."""
    a, b, m, _, _ = MEMBROS[qual]
    t = "L" if s > 0 else "R"
    a, b = J[f"{a}.{t}"], J[f"{b}.{t}"]
    al = alvo or Alvo(C.objeto())
    P_, N = [], []
    r = np.random.default_rng(semente)
    ts = np.linspace(ts[0], ts[-1], max(int((ts[-1] - ts[0]) / 0.075), 2))
    for v in ts:  # posições soltas: em fileira certa, o pelo vira anel
        for w in _roda(b - a, raio, n) @ gira((b - a) / np.linalg.norm(b - a), r.uniform(0, 40)).T:
            q, k = al.perto(a + (b - a) * (v + r.uniform(-0.045, 0.045)) + w)
            P_.append(q + k * sai)
            N.append(k)
    _ = m
    return pelagem(np.array(P_), np.array(N), (b - a) / np.linalg.norm(b - a), comp, larg, fitas, zona, parte or ("cima" if "braco" in qual else "baixo"), cai=0.05, solta=0.13, varia=0.35, semente=semente)


@peca("roupa-lobisomem", {"a": ("Camisa", "#a3302a"), "b": ("Xadrez", "#1d1a1c"), "p": ("Pelo", "#6a5a4c"), "q": ("Pelo claro", "#b8a68e"), "c": ("Calça", "#34465f"), "d": ("Couro", "#3a2417"), "o": ("Garras", "#2a2320"), "m": ("Metal", "#a89a78")}, cano=0.50, **BARRA(1.40, True), cos=1.885, **SOBRE)
def lobisomem():
    xad = lambda q, n, t: np.maximum(passo(0.13, 0.11, np.abs((t[:, 1] * 9) % 1 - 0.5)) * 0.6, passo(0.13, 0.11, np.abs((t[:, 0] * 9) % 1 - 0.5)) * 0.6)  # noqa: E731
    # corpo peludo por baixo
    o = corpo_pano(0.010, 1.55, 1.98, 1, 2)
    recorta(o, decote(2.45, 2.54, 0.165))
    peito = lambda q, n, t: passo(0.02, -0.02, np.hypot(q[:, 0] / 0.13, (q[:, 2] - 2.16) / 0.30) - 1 + 0.12 * ruido(q, 20, 2)) * (q[:, 1] < 0.02)  # noqa: E731
    p = [Peca(o, "p", "pano", trama="pelo", dobra=0.3, estampa=peito, zona2="q", teto=4200)]
    corpo_ = Alvo(p[0].obj)
    # a camisa aberta, rasgada nas mangas e na barra
    j, t, m = jaqueta("a", None, 0.075, 1.62, 0.80, 0.036, 0.10, "pano", "tela", abre=lambda z: 0.075 + 0.05 * np.clip((2.45 - z) / 0.7, 0, 1) + 0.006 * np.sin(z * 60))
    for q in j:
        q.estampa, q.zona2, q.pesponto = xad, "b", []
    recorta(j[0].obj, lambda q: 1.66 + 0.045 * np.sin(np.arctan2(q[:, 0], q[:, 1]) * 9) + 0.030 * np.abs(np.sin(np.arctan2(q[:, 0], q[:, 1]) * 17)) - q[:, 2])
    for s in (1, -1):
        recorta(j[1].obj, lambda q, s=s: np.where(q[:, 0] * s > 0.2, longe_no_braco(q) - 0.60 - 0.09 * np.abs(np.sin(np.arctan2(q[:, 1], q[:, 2] - 2.2) * 5)), -1.0))
    j += colarinho(t, "a", 0.08, 0.026, 0.070, 0.055)
    al = Alvo(t)
    p = por_baixo(p, j)
    j += bolso(al, 0.150, 2.22, 0.095, 0.100, "a", tampa=True, botao_="m")
    # pelo do peito, dos braços e da nuca
    r = np.random.default_rng(6)
    P_, N, F = [], [], []
    for z in np.linspace(2.42, 1.86, 12):
        for x in np.linspace(-0.085, 0.085, 6):
            q, n = no_peito_de(corpo_, z, x + r.normal(0, 0.006))
            P_.append(q), N.append(n), F.append((x * 2.5, 0, -1.0))
    p.append(pelagem(np.array(P_), np.array(N), np.array(F), 0.070, 0.024, 2, "q", solta=0.30))
    P_, N, F = nos_ombros(al, (0.125, 0.160), (24, 28))
    p.append(pelagem(P_ + N * 0.010, N, F, 0.105, 0.026, 2, "p", solta=0.35))
    for s in (1, -1):
        p.append(_pelo_no_membro("braco", s, "p", (0.66, 0.96), 11, 0.095, alvo=corpo_))
        p.append(_pelo_no_membro("antebraco", s, "p", (0.06, 0.90), 11, 0.100, alvo=corpo_, semente=7))
    g = luvas("p", cano=0.10, classe="pano", trama="pelo") + nos_dois(lambda s: _unhas(s, "o", 0.050, 0.0105))
    c, cc = calca("c", (0.012, 0.030, 0.036, 0.040), 1.62, 1.885, 0.08)
    recorta(c[0].obj, lambda q: 0.62 + 0.050 * np.sin(np.arctan2(np.abs(q[:, 0]) - 0.155, q[:, 1]) * 6) + 0.035 * np.abs(np.sin(np.arctan2(np.abs(q[:, 0]) - 0.155, q[:, 1]) * 11)) - q[:, 2])
    for x, z, w, h in ((0.150, 1.18, 0.050, 0.030), (-0.135, 0.98, 0.045, 0.026)):  # rasgos no joelho
        recorta(c[0].obj, lambda q, x=x, z=z, w=w, h=h: np.where(q[:, 1] < 0, 1 - ((q[:, 0] - x) / w) ** 2 - ((q[:, 2] - z) / (h * (1 + 0.4 * np.sin(q[:, 0] * 260)))) ** 2, -1.0))
    ac = Alvo(cc)
    c += cinta(ac, "d", "m", 1.85, 0.055)
    # pernas e patas
    q = pernas_pano(0.010, 1.30, 1.99)
    divide(q, 1)
    c.append(Peca(q, "p", "pano", "pes", "pelo", 0.3, teto=2400))
    for s in (1, -1):
        c.append(_pelo_no_membro("canela", s, "p", (0.40, 0.96), 11, 0.110, raio=0.10, alvo=Alvo(q), parte="pes", semente=8))
    b = pe(0.026, 0.30, 0.055, 0.16)
    recorta(b, lambda x: x[:, 2] - 0.30)
    co = pontos(b)
    for s in (1, -1):  # quatro dedos: gomos na ponta da pata
        k = (co[:, 0] * s > 0) & (co[:, 1] < -0.10)
        u = (co[k, 0] - J["foot.L" if s > 0 else "foot.R"][0] - s * 0.012) / 0.024
        co[k, 1] -= 0.012 * np.abs(np.cos(u * math.pi / 2)) * passo(-0.10, -0.20, co[k, 1])
        co[k, 2] += 0.012 * np.abs(np.cos(u * math.pi / 2)) * passo(-0.10, -0.18, co[k, 1])
    move(b, co)
    c.append(Peca(divide(b, 1), "p", "pano", "pes", "pelo", 0.3, teto=2600))
    ab = Alvo(b)
    for s in (1, -1):
        j_, tag = J["foot.L" if s > 0 else "foot.R"], "foot.L" if s > 0 else "foot.R"
        for k in range(4):
            x = j_[0] + s * 0.012 + (k - 1.5) * 0.036
            q, n = ab.raio((x, -1.0, 0.055), (0, 1, 0))
            if q is not None:
                e = np.linspace(0, 1, 6)
                c.append(Peca(tubo(q + np.c_[0 * e, 0.012 - 0.052 * e, 0.006 - 0.034 * e**2], 0.0125 * (1 - e) ** 0.8 + 0.0008, 7), "o", "osso", "pes", plana=True, pesos=tag, teto=90))
        P_ = [ab.perto(np.array([j_[0] + math.sin(a) * 0.09, j_[1] - math.cos(a) * 0.10, h])) for h in (0.30, 0.24) for a in np.linspace(0, 2 * math.pi, 15, endpoint=False)]
        c.append(pelagem([x for x, _ in P_], [n for _, n in P_], (0, -0.2, -1), 0.090, 0.026, 2, "p", "pes", cai=0.1, solta=0.25))
    w = cauda([(0, 0.150, 1.80), (0, 0.280, 1.68), (0.02, 0.420, 1.46), (0.05, 0.520, 1.18), (0.08, 0.580, 0.92)], ((0, 0.040), (0.35, 0.060), (0.8, 0.045), (1, 0.010)), "p", "pano", "cauda", 5, "baixo", "pelo", pelo="p", comp=0.130, larg=0.034, n=9, fileiras=16)
    return p + j + g + c + w


def _cabeca_de_lobo(zona="a", claro="b", escuro="e", olho="g", boca_="v", dente="o"):
    """Cabeça inteira, de boca entreaberta. Fica no lugar do rosto."""
    c = np.array([0, -0.005, 2.830])
    cr = esfera(c, (0.190, 0.205, 0.200), 40, 26)
    co = pontos(cr)
    d = (co - c) / [0.190, 0.205, 0.200]
    co[:, 1] -= 0.030 * np.clip(-d[:, 1], 0, 1) ** 2
    co += np.c_[np.sign(d[:, 0]) * 0.022 * np.exp(-((d[:, 2] + 0.35) / 0.35) ** 2) * np.clip(np.abs(d[:, 0]), 0, 1), 0 * d[:, 0], 0.018 * np.exp(-((d[:, 1] + 0.75) / 0.25) ** 2) * (np.abs(d[:, 0]) > 0.2) * (d[:, 2] > 0.1)]  # bochecha e arcada
    move(cr, co)
    u = np.linspace(0, 2 * math.pi, 36, endpoint=False)

    def cano_(topo, base, frente, abre, w0, w1, h0, h1, n=14, cima=True):
        lin = []
        for t in np.linspace(0, 1, n):
            w, h = w0 + (w1 - w0) * t**0.7, h0 + (h1 - h0) * t**0.8
            y = -0.120 - frente * t
            z = topo - 0.050 * t + abre * t
            k = np.cos(u)
            lin.append(np.c_[np.sin(u) * w * (1 - 0.18 * np.abs(k)), y + 0 * u, z + np.where((k > 0) == cima, k * h, k * base)])
        o = aneis(lin, True)
        return divide(virada(o, lin[5].mean(0)), 1)

    cima_ = cano_(2.815, 0.016, 0.255, 0.0, 0.098, 0.052, 0.085, 0.044)
    baixo = cano_(2.742, 0.014, 0.215, -0.062, 0.078, 0.040, 0.048, 0.026, cima=False)
    clara = lambda q, n, t: passo(0.0, 0.05, 2.790 - q[:, 2] - 0.25 * (q[:, 1] + 0.38) - 0.5 * np.clip(np.abs(q[:, 0]) - 0.13, 0, 1) + 0.02 * ruido(q, 18, 2))  # noqa: E731
    k = dict(trama="pelo", dobra=0.2, estampa=clara, zona2=claro)
    out = [P(cr, zona, "pano", **k, teto=1800), P(cima_, zona, "pano", **k, teto=1200), P(baixo, claro, "pano", trama="pelo", dobra=0.1, teto=700)]
    out += [P(esfera((0, -0.300, 2.752), (0.040, 0.115, 0.012), 14, 8, gira((1, 0, 0), 14)), boca_, "couro", plana=True, teto=200), P(esfera((0, -0.374, 2.800), (0.032, 0.020, 0.024), 16, 10), escuro, "placa", plana=True, teto=240)]
    pre = [(s * x, y, z, n, h) for s in (1, -1) for x, y, z, n, h in ((0.040, -0.352, 2.757, -1, 0.050), (0.046, -0.315, 2.766, -1, 0.022), (0.052, -0.285, 2.770, -1, 0.026), (0.058, -0.255, 2.774, -1, 0.024), (0.064, -0.225, 2.778, -1, 0.022), (0.014, -0.366, 2.760, -1, 0.020), (0.030, -0.312, 2.704, 1, 0.040), (0.038, -0.275, 2.712, 1, 0.022), (0.046, -0.240, 2.720, 1, 0.020))]
    for sinal in (1, -1):
        q = [x for x in pre if x[3] == sinal]
        out += [_de(x, "cabeca", "head") for x in espinhos([v[:3] for v in q], [(0, -0.08, sinal)] * len(q), [v[4] for v in q], 0.0088, dente, "osso", torce=0)]
    for s in (1, -1):
        out += orelha_de_bicho(s, zona, claro, 0.112, 2.985, 0.185, 0.125, 0.22, 0.025)
        al = Alvo(cr, cima_)
        q, n = al.raio((s * 0.092, -1.0, 2.880), (0, 1, 0))
        out.append(P(esfera(q + n * 0.004, (0.030, 0.012, 0.016), 16, 10, gira((0, 1, 0), s * 22)), olho, "luz", plana=True, teto=200))
        out.append(P(esfera(q + n * 0.0145 + [-s * 0.004, 0, 0], (0.0065, 0.004, 0.011), 10, 8), escuro, "placa", plana=True, teto=80))
        c_ = [al.raio((s * x, -1.0, z), (0, 1, 0)) for x, z in ((0.048, 2.884), (0.080, 2.908), (0.128, 2.916))]
        out.append(P(tubo(curva([a + m * 0.010 for a, m in c_], 12), 0.0115 * np.sin(np.linspace(0.5, 2.8, 12)), 8), escuro, "pano", plana=True, teto=160))
    return out, al


@peca("chapeu-lobisomem", {"a": ("Pelo", "#6a5a4c"), "b": ("Pelo claro", "#b8a68e"), "e": ("Nariz e contorno", "#1d1816"), "g": ("Olhos", "#ffb52e"), "v": ("Língua", "#b0404a"), "o": ("Presas", "#f2e8cf")}, 768, cobre_rosto=True, **touca(2.56, (0.120, 0.120, 0.120), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_lobisomem():
    out, al = _cabeca_de_lobo()
    r = np.random.default_rng(9)
    c = np.array([0, -0.005, 2.830])
    A, B, N = [], [], []
    for i in range(300):  # espiral de pontos pela cabeça
        z = 1 - 2 * (i + 0.5) / 300
        f = i * 2.39996
        d = np.array([math.sin(f) * math.sqrt(1 - z * z), -math.cos(f) * math.sqrt(1 - z * z), z])
        if d[1] < -0.45 and d[2] < 0.55 or d[2] < -0.75:
            continue
        q, n = al.raio(c + d * 0.6, -d)
        if q is not None and q[1] > -0.175:
            A.append(q), N.append(n)
            B.append(np.array([d[0] * 0.6, 0.9, -0.55 - 0.3 * abs(d[0])]) + r.normal(0, 0.1, 3))
    A, N, B = np.array(A), np.array(N), np.array(B)
    comp = np.where(A[:, 1] > 0.02, 0.120, 0.075)
    out.append(pelagem(A, N, B, comp, 0.028, 2, "a", "cabeca", "head", cai=0.1, solta=0.22))
    # juba clara na bochecha e no pescoço
    P_ = [al.perto((s * 0.19, y, z)) for s in (1, -1) for y, z in ((-0.10, 2.80), (-0.09, 2.76), (-0.07, 2.72), (-0.03, 2.70), (0.02, 2.69))]
    out.append(pelagem([p for p, _ in P_], [n for _, n in P_], [(n[0] * 0.8, 0.55, -0.55) for _, n in P_], 0.130, 0.032, 3, "b", "cabeca", "head", cai=0.1, solta=0.35))
    a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
    for h, rr, z in ((2.62, 0.120, "a"), (2.56, 0.140, "a")):
        q = np.c_[np.sin(a) * rr, 0.0 - np.cos(a) * rr, np.full(26, h)]
        out.append(Peca(tubo(q, 0.034, 8, volta=True), z, "pano", "cabeca", "pelo", 0, pesos="neck02", teto=300))
        out.append(pelagem(q + np.c_[np.sin(a), -np.cos(a), 0 * a] * 0.026, np.c_[np.sin(a), -np.cos(a), 0 * a], (0, 0, -1), 0.110, 0.030, 2, z, "cabeca", "neck02", cai=0.1, solta=0.35))
    return out


# ---------------------------------------------------------------- Robô de Fliperama
def _no_osso(a, b, perfil, zona, classe, parte, osso_, seg=18, **k):
    """Peça torneada ao longo de um osso: `perfil` em (raio, fração)."""
    a, b = J[a], J[b]
    n = np.linalg.norm(b - a)
    return Peca(torno([(r, t * n) for r, t in perfil], seg, a, b - a), zona, classe, parte, pesos=osso_, **({"plana": True} | k))


ROSTO_ = ["..#...#..", "..#...#..", "..#...#..", ".........", "#.......#", ".#.....#.", "..#####.."]


@peca("roupa-robo", {"a": ("Gabinete", "#3f6fe0"), "b": ("Faixas", "#ffc93a"), "k": ("Borracha", "#23262f"), "m": ("Metal", "#aab2c0"), "g": ("Tela", "#16213a"), "n": ("Imagem da tela", "#5dffb0"), "r": ("Botões", "#ff4f5e"), "w": ("Luvas e botas", "#eceef4"), "s": ("Sola", "#23262f")}, 1024, cano=0.60, **BARRA(1.98), cos=1.90, **SOBRE)
def robo():
    p = malha_justa("k", "couro", "malha", 0.012, 1.98)
    al = Alvo(p[0].obj)
    # gabinete: tronco em caixa, mais largo no alto
    lin = []
    a = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    q4 = lambda x: np.sign(x) * np.abs(x) ** 0.42  # noqa: E731
    for z, w, d in ((1.93, 0.185, 0.165), (1.95, 0.210, 0.190), (2.10, 0.232, 0.212), (2.30, 0.262, 0.222), (2.44, 0.270, 0.205), (2.495, 0.246, 0.170), (2.51, 0.185, 0.120)):
        lin.append(np.c_[q4(np.sin(a)) * w, 0.020 - q4(np.cos(a)) * d, np.full(64, z)])
    o = divide(virada(aneis(lin, True), (0, 0.02, 2.2)), 1)
    lado_ = lambda q, n, t: np.maximum(passo(0.012, 0.009, np.abs(q[:, 2] - 2.02)), passo(0.007, 0.005, np.abs(q[:, 2] - 1.985)))  # noqa: E731
    p.append(Peca(o, "a", "placa", trama="risco", dobra=0.2, estampa=lado_, zona2="b", pesos=lambda co: _peso_tronco(co), teto=1800, quina=False))
    ag = Alvo(o)
    p = por_baixo(p[:1], [p[-1]], 0.3) + p[1:]
    # tela com um rosto de pontinhos
    q, n = no_peito_de(ag, 2.315, 0, 0.0)
    b = para(n)
    moldura = tubo(np.array([q + b[:, 0] * x + b[:, 1] * y + n * 0.010 for x, y in arredonda([(-0.155, -0.105), (0.155, -0.105), (0.155, 0.105), (-0.155, 0.105)], 0.030).exterior.coords[:-1]]), 0.013, 8, volta=True)
    tela = caixa(q + n * 0.004, (0.305, 0.205, 0.020), b, 0.006, 2)
    p += [Peca(moldura, "k", "placa", plana=True, pesos=_peso_tronco, teto=900), Peca(tela, "g", "placa", trama=None, dobra=0, pesos=_peso_tronco, teto=400, quina=False)]
    m = [[c == "#" for c in linha] for linha in ROSTO_]
    pts = [caixa(q + n * 0.017 + b[:, 0] * (j - 4) * 0.026 * (1 if b[0, 0] > 0 else -1) + b[:, 1] * (3 - i) * 0.0235, (0.021, 0.0190, 0.004), b, 0.002, 1) for i, linha in enumerate(m) for j, c in enumerate(linha) if c]
    p.append(Peca(junta(pts), "n", "luz", plana=True, pesos=_peso_tronco, teto=9999))
    # painel de botões e alavanca
    q, n = no_peito_de(ag, 2.090, 0, 0.0)
    b = para((0, -0.85, 0.52))
    c = q + np.array([0, -0.020, 0])
    p.append(Peca(caixa(c, (0.300, 0.090, 0.050), b, 0.012, 2), "k", "placa", trama=None, dobra=0, pesos=_peso_tronco, teto=260, quina=False))
    up = b[:, 2]
    p += [Peca(tubo([c + up * 0.02 + b[:, 0] * -0.085, c + up * 0.085 + b[:, 0] * -0.092], 0.0075, 8), "m", "metal", plana=True, pesos=_peso_tronco), Peca(esfera(c + up * 0.095 + b[:, 0] * -0.093, 0.022, 14, 10), "r", "placa", plana=True, pesos=_peso_tronco, teto=240)]
    for i, (x, y) in enumerate(((0.010, 0.014), (0.052, 0.022), (0.094, 0.014), (0.010, -0.022), (0.052, -0.014), (0.094, -0.022))):
        p.append(Peca(torno([(0.017, 0), (0.017, 0.010), (0.012, 0.014), (0.001, 0.015)], 14, c + b[:, 0] * x + b[:, 1] * y + up * 0.024, up), ("r", "b", "n")[i % 3], "placa" if i % 3 != 2 else "luz", plana=True, pesos=_peso_tronco, teto=120))
    p.append(Peca(caixa(no_peito_de(ag, 1.985, 0.080, 0.008)[0], (0.060, 0.012, 0.044), None, 0.003), "m", "metal", plana=True, pesos="spine03", teto=80))
    p.append(Peca(caixa(no_peito_de(ag, 1.985, 0.080, 0.014)[0], (0.034, 0.008, 0.006), None, 0), "k", "placa", plana=True, pesos="spine03", teto=20))  # a ranhura da ficha
    # nas costas, grade e bateria
    for i in range(5):
        q, n = nas_costas_de(ag, 2.40 - i * 0.045, 0, 0.004)
        p.append(Peca(caixa(q, (0.24, 0.014, 0.018), None, 0.005), "k", "placa", plana=True, pesos=_peso_tronco, teto=60))
    q, n = nas_costas_de(ag, 2.08, 0, 0.022)
    p.append(Peca(caixa(q, (0.22, 0.055, 0.120), None, 0.014, 2), "b", "placa", plana=True, pesos=_peso_tronco, teto=200))
    p += [Peca(torno([(0.120, 0), (0.128, 0.018), (0.108, 0.036)], 26, (0, 0.018, 2.500)), "m", "metal", plana=True, pesos="spine01", teto=400)]
    for s in (1, -1):
        t = "L" if s > 0 else "R"
        j = J[f"upperarm01.{t}"]
        p.append(Peca(esfera(j + [s * 0.012, 0, 0.004], 0.098, 24, 16), "a", "placa", plana=True, pesos=peso_ombro(s), teto=700))
        p.append(Peca(torno([(0.100, -0.012), (0.106, 0), (0.100, 0.012)], 24, j + [s * 0.012, 0, 0.004], (s * 0.75, 0, -0.66), True), "b", "placa", plana=True, pesos=peso_ombro(s), teto=300))
        p.append(_no_osso(f"upperarm01.{t}", f"lowerarm01.{t}", [(0.052, 0.34)] + [(0.062 if i % 2 else 0.052, 0.36 + 0.052 * i) for i in range(11)], "k", "couro", "cima", f"upperarm01.{t}"))
        p.append(Peca(esfera(J[f"lowerarm01.{t}"], 0.070, 18, 12), "m", "metal", plana=True, pesos=f"lowerarm01.{t}", teto=400))
        p.append(_no_osso(f"lowerarm01.{t}", f"wrist.{t}", [(0.050, 0.10), (0.084, 0.16), (0.092, 0.30), (0.098, 0.74), (0.090, 0.84), (0.060, 0.90)], "a", "placa", "cima", f"lowerarm01.{t}", 24, teto=700))
        p.append(_no_osso(f"lowerarm01.{t}", f"wrist.{t}", [(0.099, 0.58), (0.104, 0.61), (0.104, 0.69), (0.099, 0.72)], "b", "placa", "cima", f"lowerarm01.{t}", 24, teto=300))
        p += [Peca(botao(J[f"lowerarm01.{t}"] + (J[f"wrist.{t}"] - J[f"lowerarm01.{t}"]) * v + np.array([s * 0.35, -0.55, 0.75]) / 0.994 * 0.094, (s * 0.35, -0.55, 0.75), 0.013, 0.010), z, "luz", plana=True, pesos=f"lowerarm01.{t}", teto=80) for v, z in ((0.34, "n"), (0.46, "r"))]
    p += cinta(al, "k", None, 1.885, 0.080, "cima", fivela_=False, classe="placa")
    meia_ = pe(0.010, 0.34, 0, 0)
    recorta(meia_, lambda q: q[:, 2] - 0.33)
    c = [Peca(meia_, "k", "couro", "pes", "malha", 0, teto=900)]
    for s in (1, -1):
        t = "L" if s > 0 else "R"
        c.append(_no_osso(f"upperleg01.{t}", f"lowerleg01.{t}", [(0.128, 0.14), (0.152, 0.20), (0.156, 0.40), (0.140, 0.62), (0.112, 0.70)], "a", "placa", "baixo", f"upperleg01.{t}", 24, teto=700))
        c.append(_no_osso(f"upperleg01.{t}", f"lowerleg01.{t}", [(0.1555, 0.30), (0.160, 0.33), (0.1595, 0.41), (0.154, 0.44)], "b", "placa", "baixo", f"upperleg01.{t}", 24, teto=300))
        c.append(Peca(esfera(J[f"lowerleg01.{t}"] + [0, -0.012, 0], 0.092, 20, 14), "m", "metal", "baixo", plana=True, pesos=f"lowerleg01.{t}", teto=500))
        c.append(_no_osso(f"lowerleg01.{t}", f"foot.{t}", [(0.066, 0.12), (0.106, 0.20), (0.118, 0.40), (0.142, 0.92), (0.132, 1.00), (0.09, 1.02)], "w", "placa", "pes", f"lowerleg02.{t}", 26, teto=800))
        c.append(_no_osso(f"lowerleg01.{t}", f"foot.{t}", [(0.1185, 0.34), (0.124, 0.37), (0.128, 0.46), (0.124, 0.49)], "b", "placa", "pes", f"lowerleg02.{t}", 26, teto=300))
        j = J[f"foot.{t}"]
        k = caixa((j[0] + s * 0.010, -0.075, 0.082), (0.176, 0.330, 0.130), None, 0.048, 4)
        c += [Peca(divide(k, 1), "w", "placa", "pes", None, 0, pesos=f"foot.{t}", teto=600, quina=False), Peca(caixa((j[0] + s * 0.010, -0.075, 0.018), (0.186, 0.342, 0.036), None, 0.014, 2), "s", "couro", "pes", plana=True, pesos=f"foot.{t}", teto=200)]
        c.append(Peca(caixa((j[0] + s * 0.010, -0.215, 0.070), (0.140, 0.070, 0.050), None, 0.018, 2), "b", "placa", "pes", plana=True, pesos=f"foot.{t}", teto=200))
    return p + c + luvas("w", cano=0.10, folga=0.013, classe="placa", trama=None) + nos_dois(lambda s: manopla(s, "a", None, "placa", 0))


def _peso_tronco(co):
    """Peça rígida do tronco: anda com o peito e cede só na cintura."""
    W = np.zeros((len(co), len(C.ossos)))
    k = passo(1.94, 2.16, co[:, 2])
    W[:, C.i["spine01"]], W[:, C.i["spine03"]] = k, 1 - k
    return W


@peca("chapeu-robo", {"a": ("Cabeça", "#3f6fe0"), "b": ("Faixas", "#ffc93a"), "k": ("Moldura", "#23262f"), "g": ("Tela", "#16213a"), "n": ("Imagem", "#5dffb0"), "m": ("Metal", "#aab2c0"), "r": ("Luz da antena", "#ff4f5e")}, 512, cobre_rosto=True, **touca(2.56, (0.120, 0.120, 0.120), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_robo():
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    q4 = lambda x: np.sign(x) * np.abs(x) ** 0.40  # noqa: E731
    lin = [np.c_[q4(np.sin(a)) * w, -0.015 - q4(np.cos(a)) * d, np.full(72, z)] for z, w, d in ((2.595, 0.110, 0.100), (2.600, 0.170, 0.150), (2.625, 0.214, 0.196), (2.70, 0.226, 0.212), (2.88, 0.230, 0.214), (2.965, 0.218, 0.200), (2.995, 0.176, 0.160), (3.000, 0.09, 0.08))]
    o = divide(virada(aneis(lin, True), (0, 0, 2.8)), 1)
    out = [P(o, "a", "placa", trama="risco", dobra=0.2, teto=1500, quina=False)]
    q, n = Alvo(o).raio((0, -1.5, 2.79), (0, 1, 0))
    b = para((0, -1.0, 0))
    out += [P(tubo(np.array([q + b[:, 0] * x + b[:, 1] * y + n * 0.004 for x, y in arredonda([(-0.180, -0.118), (0.180, -0.118), (0.180, 0.118), (-0.180, 0.118)], 0.045).exterior.coords[:-1]]), 0.017, 8, volta=True), "k", "placa", plana=True, teto=900)]
    out.append(P(caixa(q + n * 0.002, (0.356, 0.232, 0.018), b, 0.006, 2), "g", "placa", trama=None, dobra=0, teto=300, quina=False))
    s0 = 1 if b[0, 0] > 0 else -1
    px = lambda i, j: caixa(q + n * 0.014 + b[:, 0] * s0 * i * 0.0265 + b[:, 1] * j * 0.0265, (0.0225, 0.0225, 0.005), b, 0.002, 1)  # noqa: E731
    olhos = [(s * x, y) for s in (1, -1) for x, y in ((3, 1), (3, 2), (3, 0), (4, 1), (4, 2), (4, 0), (3, 3), (4, 3))]
    sorriso = [(-3, -2), (3, -2)] + [(x, -3) for x in range(-2, 3)]
    out.append(P(junta([px(*c) for c in olhos + sorriso]), "n", "luz", plana=True, teto=9999))
    for s in (1, -1):
        c = np.array([s * 0.228, -0.015, 2.79])
        out += [P(torno([(0.052, 0), (0.060, 0.012), (0.056, 0.034), (0.036, 0.042)], 22, c, (s, 0, 0)), "b", "placa", plana=True, teto=300), P(torno([(0.030, 0.040), (0.032, 0.052), (0.020, 0.058), (0.001, 0.058)], 16, c, (s, 0, 0)), "m", "metal", plana=True, teto=160)]
    out += [P(torno([(0.050, 0), (0.046, 0.014), (0.022, 0.024)], 20, (0, -0.012, 2.998)), "k", "placa", plana=True, teto=200), P(tubo([(0, -0.012, 3.015), (0, -0.012, 3.125)], 0.0075, 8), "m", "metal", plana=True, teto=80), P(esfera((0, -0.012, 3.150), 0.030, 16, 12), "r", "luz", plana=True, teto=300)]
    out += [P(volta(0.232, 0.216, z, 0.012, 0.006), "b", "placa", plana=True, teto=500) for z in ()]
    return out


# ---------------------------------------------------------------- Ciborgue Rebelde
@peca("roupa-ciborgue", {"a": ("Jaqueta", "#8c2f26"), "f": ("Forro", "#3a1a18"), "h": ("Regata", "#d8d2c6"), "b": ("Cromo", "#b8c0cc"), "e": ("Mecânica", "#3a3f4a"), "g": ("Energia", "#ff7a2a"), "c": ("Calça", "#2b2c36"), "d": ("Couro", "#1f1a1c"), "l": ("Cadarço", "#d8d2c6"), "s": ("Sola", "#0f0d10"), "m": ("Tachas", "#c9ced8")}, cano=0.56, **BARRA(1.94), cos=1.885, **{"aba": {"altura": 1.66, "dentro": False}})
def ciborgue():
    j, t, m = jaqueta("a", None, 0.090, 1.78, 1.90, 0.048, 0.10, "couro", "couro", abre=lambda z: 0.095 + 0.06 * np.clip((2.45 - z) / 0.7, 0, 1))
    for q in j:
        q.forro = "f"
    # a manga direita foi arrancada: o braço é de metal
    recorta(j[1].obj, lambda q: np.where(q[:, 0] < 0, longe_no_braco(q) - 0.20 - 0.05 * np.abs(np.sin(np.arctan2(q[:, 1], q[:, 2] - 2.3) * 4)), -1.0))
    al, am = Alvo(t), Alvo(m)
    j += lapela(al, "a", 0.130, 2.10, 0.090, classe="couro", pico=0.018) + gola_paleto(t, "a", 0.052, classe="couro") + ziper(al, lambda z: 0.092 + 0.06 * np.clip((2.45 - z) / 0.7, 0, 1), 1.80, 2.10, "m") + barra_canelada(t, "d", 0.045, 0.97, "couro")
    # tachas nos ombros e o punho cerrado com uma engrenagem nas costas
    e = ombro(1, 0.150)
    j += rebites(e, [(u, v) for v in (0.35, 0.60, 0.85) for u in np.linspace(-0.55, 0.55, 5)], e.projeta, "m", 0.0105, pesos=peso_ombro(1), off=-0.004)
    j[0].estampa, j[0].zona2 = _roda_e_raio, "h"
    b, bt = camisa("h", manga=0.0, barra_=1.70, folga=0.014, sobra=0.05, gola=(2.36, 2.52), v=0.0, trama="malha", raio=0.185)
    ab = Alvo(bt)
    r = b[0].obj
    recorta(r, lambda q: 1.71 + 0.030 * np.sin(np.arctan2(q[:, 0], q[:, 1]) * 11) - q[:, 2])
    recorta(r, lambda q: np.where(q[:, 1] < 0, 1 - ((q[:, 0] + 0.070 + 0.3 * (q[:, 2] - 2.02)) / (0.050 * (1 + 0.35 * np.sin(q[:, 2] * 70)))) ** 2 - ((q[:, 2] - 2.03) / 0.120) ** 2, -1.0))  # rasgo que mostra as costelas de metal
    b = por_baixo(b, j)
    ribs = corpo_pano(0.004, 1.80, 0, 1, 1)
    recorta(ribs, lambda q: np.maximum(np.hypot((q[:, 0] + 0.075) / 0.080, (q[:, 2] - 2.03) / 0.150) - 1, q[:, 1]))
    j.append(Peca(ribs, "e", "metal", trama="malha", dobra=0, teto=700))
    q, n = no_peito_de(ab, 2.055, -0.075, 0.0)
    j += [Peca(esfera(q - n * 0.010, (0.028, 0.028, 0.022), 14, 10), "g", "luz", plana=True, pesos="spine02", teto=260)]
    # braço: pistões, cabos e um punho enorme
    s, tg = -1, "R"
    A, B, W = J[f"upperarm01.{tg}"], J[f"lowerarm01.{tg}"], J[f"wrist.{tg}"]
    j += ombreira(s, [([(-0.95, -0.72), (0.95, -0.72), (1.10, 0.10), (0.70, 0.86), (-0.70, 0.86), (-1.10, 0.10)], 0.022, 0.024)], "b", "metal", 0.008, "e", 0.142)
    e = ombro(s, 0.142)
    j += rebites(e, [(-0.75, -0.45), (0.75, -0.45), (0.55, 0.62), (-0.55, 0.62)], e.projeta, "e", 0.012, pesos=peso_ombro(s), off=0.046)
    j.append(_no_osso(f"upperarm01.{tg}", f"lowerarm01.{tg}", [(0.040, 0.30), (0.044, 0.32), (0.044, 0.94), (0.036, 0.98)], "e", "metal", "cima", f"upperarm01.{tg}"))
    d = (B - A) / np.linalg.norm(B - A)
    for v in _roda(d, 0.056, 4):
        j += [Peca(tubo([A + d * 0.095 + v, A + d * 0.180 + v], 0.0155, 9), "b", "metal", plana=True, pesos=f"upperarm01.{tg}", teto=120), Peca(tubo([A + d * 0.170 + v, B - d * 0.030 + v * 0.9], 0.0085, 8), "m", "metal", plana=True, pesos=f"upperarm01.{tg}", teto=100)]
    j += [Peca(torno([(0.052, -0.050), (0.074, -0.034), (0.074, 0.034), (0.052, 0.050)], 20, B, np.cross(d, W - B)), "b", "metal", plana=True, pesos=f"lowerarm01.{tg}", teto=300), Peca(torno([(0.030, -0.056), (0.034, -0.052), (0.034, 0.052), (0.030, 0.056)], 14, B, np.cross(d, W - B)), "g", "luz", plana=True, pesos=f"lowerarm01.{tg}", teto=200)]
    j.append(_no_osso(f"lowerarm01.{tg}", f"wrist.{tg}", [(0.046, 0.14), (0.084, 0.24), (0.098, 0.42), (0.104, 0.80), (0.092, 0.90), (0.062, 0.94)], "b", "metal", "cima", f"lowerarm01.{tg}", 22, teto=700))
    f = (W - B) / np.linalg.norm(W - B)
    for v in _roda(f, 0.101, 6):
        j.append(Peca(tubo([B + f * 0.115 + v * 1.0, B + f * 0.205 + v * 1.05], 0.0085, 6), "g", "luz", plana=True, pesos=f"lowerarm01.{tg}", teto=60))
    c1 = curva([A + d * 0.06 + [0, 0.075, 0.0], (A + B) / 2 + [-0.03, 0.105, 0.0], B + [0.0, 0.095, 0.0], B + f * 0.10 + [0, 0.080, 0]], 22)
    j.append(Peca(tubo(c1, 0.0115 * (1 + 0.10 * np.sin(np.linspace(0, 70, 22))), 8), "e", "couro", plana=True, teto=300))
    # anéis: corrente no pescoço, calça com uma perna de metal
    x = np.linspace(-1.2, 1.2, 20)
    j += corrente(np.array([no_peito_de(ab, 2.42 - 0.10 * math.cos(a), 0.12 * math.sin(a), 0.014)[0] for a in x]), "m", 0.016, 0.0040, pesos="spine01")
    c, cc = calca("c", (0.012, 0.028, 0.032, 0.014), 1.94, 1.885, 0.09, "sarja")
    recorta(c[0].obj, lambda q: np.where(q[:, 0] < 0, 1.02 + 0.035 * np.sin(np.arctan2(q[:, 0] + 0.15, q[:, 1]) * 5) - q[:, 2], -1.0))
    ac = Alvo(cc)
    c += cinta(ac, "d", "m", 1.85, 0.060) + corrente(curva([(0.16, -0.135, 1.80), (0.235, -0.080, 1.62), (0.245, 0.060, 1.66), (0.200, 0.130, 1.80)], 24), "m", 0.018, 0.0042, "baixo", "root")
    c += rebites(Alvo(c[1].obj), [(u, 1.85) for u in np.linspace(-2.8, 2.8, 24) if abs(u) > 0.25], lambda u, v: (np.array([math.sin(u) * 0.5, 0.02 - math.cos(u) * 0.5, v]), -np.array([math.sin(u), -math.cos(u), 0])), "m", 0.0095, "baixo", "root")
    K, F = J["lowerleg01.R"], J["foot.R"]
    c += [Peca(esfera(K + [0, -0.012, 0], 0.076, 18, 12), "b", "metal", "baixo", plana=True, pesos="lowerleg01.R", teto=400), Peca(torno([(0.040, 0), (0.044, 0.008), (0.020, 0.018)], 16, K + [0, -0.082, 0], (0, -1, 0)), "g", "luz", "baixo", plana=True, pesos="lowerleg01.R", teto=160)]
    q = pernas_pano(0.010, 1.20, 1.90)
    recorta(q, lambda x: x[:, 0])
    divide(q, 1)
    c.append(Peca(q, "b", "metal", "baixo", "escova", 0.2, costuras=[([linha_em_volta(q, lambda x, h=h: x[:, 2] - h) for h in (0.80, 0.70)][0], 0.0035, -0.6, 0)], teto=1400))
    for h in (0.84, 0.62):
        k = K + (F - K) * (K[2] - h) / (K[2] - F[2])
        x = [Alvo(q).perto(k + v) for v in _roda((0, 0, 1), 0.12, 26)]
        c.append(Peca(tubo(np.array([a + m * 0.003 for a, m in x]), 0.0085, 7, volta=True), "e", "metal", "baixo", plana=True, pesos="lowerleg01.R", teto=320))
    _ = (F, am)
    return j + b + c + bota("d", "s", 0.56, cadarco="l", fivelas=(0.44,), biqueira="b", salto=0.024, larga=1.2) + luvas("d", False, 0.0)[:1] + manopla(-1, "b", None, "metal", 0)


def _roda_e_raio(q, n, t):
    """Roda dentada com um raio no meio, pintada nas costas da jaqueta."""
    u, v = q[:, 0] / 0.125, (q[:, 2] - 2.20) / 0.125
    d, a = np.hypot(u, v), np.arctan2(v, u)
    roda_ = np.minimum(0.88 + 0.12 * passo(-0.25, 0.25, np.sin(a * 12)) - d, d - 0.66)
    x = u + v * 0.34  # o raio: duas lascas desencontradas
    raio = np.maximum(np.minimum(np.minimum(v + 0.05, 0.56 - v), 0.17 - np.abs(x - 0.10)), np.minimum(np.minimum(0.10 - v, v + 0.56), 0.19 * (v + 0.60) - np.abs(x + 0.06)))
    return np.where((q[:, 1] > 0.02) & (d < 1.1), passo(-0.02, 0.02, np.maximum(roda_, raio)), 0)


@peca("chapeu-ciborgue", {"b": ("Cromo", "#b8c0cc"), "e": ("Mecânica", "#3a3f4a"), "g": ("Olho", "#ff5a2a")}, 128)
def chapeu_ciborgue():
    """Placa de metal numa têmpora, com o olho biônico."""
    al = Alvo(esfera((0, -0.012, 2.800), (0.196, 0.222, 0.215), 48, 32), C.objeto())
    cast = lambda u, v: (np.array([-0.085 + u, -0.9, 2.79 + v]), np.array([0.0, 1.0, 0]))  # noqa: E731
    f = lambda u, v: (np.array([-0.012 - math.sin(u) * 0.8, -math.cos(u) * 0.8, 2.79 + v]), np.array([math.sin(u), math.cos(u), 0]))  # noqa: E731
    p = placa(al, f, [(0.16, 0.050), (0.42, 0.075), (0.80, 0.060), (1.20, 0.085), (1.30, 0.020), (0.90, -0.020), (0.62, -0.060), (0.34, -0.050), (0.18, -0.014)][::-1], 0.012, 0.010, 0.004, borda=0.0035, passo=0.012, escala=(0.20, 1), alisa_=2)
    out = [P(p[0], "b", "metal", plana=True, teto=600), P(p[1], "e", "metal", plana=True, teto=400)]
    q, n = Alvo(p[0]).raio((-0.078, -0.9, 2.797), (0, 1, 0))
    if q is None:
        q, n = al.raio(*cast(0, 0))
        q = q + n * 0.02
    n = np.array([-0.18, -1.0, 0.02]) / 1.016
    out += [P(torno([(0.036, -0.010), (0.040, 0.004), (0.040, 0.018), (0.030, 0.024)], 22, q, n), "e", "metal", plana=True, teto=300), P(torno([(0.029, 0.016), (0.022, 0.026), (0.001, 0.029)], 18, q, n), "g", "luz", plana=True, teto=160), P(torno([(0.013, 0.027), (0.013, 0.031), (0.001, 0.032)], 14, q, n), "e", "placa", plana=True, teto=60)]
    for z in (0.045, 0.065):
        out.append(P(tubo(curva([q + [-0.040, 0.030, z * 0.4], q + [-0.085, 0.110, z], q + [-0.100, 0.215, z * 0.6], q + [-0.050, 0.330, -0.02]], 18), 0.0055, 7), "e", "couro", plana=True, teto=200))
    return out


# ---------------------------------------------------------------- Ferreiro do Vulcão
def _rachas(q, escala=11.0, larg=0.045):
    """Rede de rachaduras acesas numa pedra."""
    a, b = ruido(q, escala, 2), ruido(q + 3.7, escala * 1.7, 2)
    return np.maximum(passo(larg, larg * 0.3, np.abs(a)), 0.8 * passo(larg * 0.7, larg * 0.2, np.abs(b)))


@peca("roupa-ferreiro", {"a": ("Avental", "#6a3d24"), "h": ("Camisa", "#c9b48c"), "r": ("Rocha", "#3a3436"), "g": ("Lava", "#ff6a1f"), "b": ("Ferro", "#7a7f8a"), "c": ("Calça", "#3f3a3a"), "d": ("Couro escuro", "#2f1d14"), "s": ("Sola", "#17110d"), "m": ("Metal", "#c98a4a")}, cano=0.52, **BARRA(1.93), cos=1.885, **SOBRE)
def ferreiro():
    p, tr = camisa("h", manga=0.62, barra_=1.76, folga=0.022, sobra=0.08, gola=(2.42, 2.54), v=0.05)
    al, o = Alvo(tr), copia(p[0].obj)
    for q in beiras(o):  # mangas arregaçadas
        if abs(q[:, 0].mean()) > 0.30:
            s = "L" if q[:, 0].mean() > 0 else "R"
            p.append(Peca(canelado(q, J[f"upperarm01.{s}"] - J[f"lowerarm01.{s}"], 0.055, 1.08, 0.016, 48, 5), "h", trama="tela", dobra=0.5, teto=600))
    # avental de couro com veios de brasa
    fogo = lambda q, n, t: _rachas(q, 9.0, 0.040) * passo(1.55, 1.05, q[:, 2])  # noqa: E731
    c_ = [(-0.115, 2.36), (0.115, 2.36), (0.135, 2.20), (0.225, 2.02), (0.235, 1.86), (-0.235, 1.86), (-0.225, 2.02), (-0.135, 2.20)][::-1]
    q = placa(al, plano(0, 0), c_, 0.010, 0.012, 0.004, passo=0.018, alisa_=5)
    p.append(Peca(q[0], "a", "couro", trama="couro", dobra=0.8, pesponto=[(0.012, 0.014)], beira=[(0, 0.008, -0.3)], teto=1400))
    k = saia(al, 1.87, 0.66, 0.11, 11, 6, 3, 0.014, vao=math.pi - 1.35, giro=math.pi, zona="a", classe="couro", trama="couro", estampa=fogo, zona2="g", beira=[(0, 0.008, -0.3)], corte=lambda a, t: 0.92 + 0.05 * np.sin(a * 9) + 0.03 * np.sin(a * 23), topo=0.018, nome="avental", rigidez=0.02)
    p += k
    p += bolso(Alvo(q[0]), 0, 2.10, 0.170, 0.110, "a", "couro", trama="couro")
    # ferramentas no bolso
    b_, n = no_peito_de(al, 2.14, 0.040, 0.034)
    p += [Peca(tubo([b_ + [0, 0, -0.05], b_ + [0.004, 0, 0.085]], 0.0095, 8), "m", "metal", plana=True, pesos="spine02", teto=80), Peca(torno([(0.020, 0), (0.024, 0.010), (0.020, 0.040), (0.001, 0.044)], 12, b_ + [0.004, 0, 0.080]), "b", "metal", plana=True, pesos="spine02", teto=120)]
    for x in (-0.030, -0.052):
        b_, n = no_peito_de(al, 2.14, x, 0.032)
        p.append(Peca(tubo(curva([b_ + [0, 0, -0.05], b_ + [0.002, 0, 0.05], b_ + [-0.012 if x < -0.04 else 0.012, 0, 0.10]], 8), 0.0060, 7), "b", "metal", plana=True, pesos="spine02", teto=80))
    p += _alca(al, 1, "d") + _alca(al, -1, "d")
    p += cinta(Alvo(tr, q[0]), "d", "m", 1.865, 0.085, "cima") + bolsa(al, 1.35, 1.82, 0.10, 0.12, zona="d", parte="cima")
    # ombreira de rocha com lava, braceletes e luvas de forja
    s = -1
    for z, off, cont in (("r", 0.024, [(-0.98, -0.80), (-0.35, -0.98), (0.40, -0.84), (1.00, -0.55), (1.12, 0.10), (0.78, 0.72), (0.18, 0.98), (-0.52, 0.86), (-1.05, 0.32)]),):
        e = ombro(s, 0.152)
        c = [(u * s, v) for u, v in cont][::-1]
        x = _faz(e, e.projeta, c, (0.152, 0.152), z, "osso", "cima", 0, None, pesos=peso_ombro(s), off=off, esp=0.030, bojo=0.034, passo=0.013, alisa_=1, trama=None)
        co = pontos(x[0].obj)
        move(x[0].obj, co + normais(x[0].obj) * (0.012 * ruido(co, 16, 3))[:, None])
        x[0].estampa, x[0].zona2 = (lambda q, n, t: _rachas(q, 13.0, 0.060)), "g"
        p += x
        p += [_de(y, "cima", peso_ombro(s)) for y in lascas([(a + m * 0.050, m + [s * 0.2, 0, 0.6], h, 0.030) for (a, m), h in ((e.raio(e.projeta(0.2 * s, 0.75)[0], 0), 0.13), (e.raio(e.projeta(-0.35 * s, 0.55)[0], 0), 0.10), (e.raio(e.projeta(0.55 * s, 0.40)[0], 0), 0.09))], "r", "osso", grossa=0.9)]
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.30), (1.6, 0.34), (1.7, 0.98), (0, 1.02)]), "d", "couro", fio=0.006, fio_zona="b", off=0.018, esp=0.016, passo=0.014)
        cast = volta_de(J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"], (s * 0.9, -0.45, 0.5))
        size = np.linalg.norm(J["wrist.L"] - J["lowerarm01.L"])
        p += rebites(Alvo(C.objeto()), [(u, v * size) for u in (-0.6, 0, 0.6) for v in (0.42, 0.86)], cast, "b", 0.0115, off=0.024)
    c, cc = calca("c", (0.012, 0.030, 0.034, 0.024), 1.93, 1.885, 0.09, "sarja")
    return p + c + nos_dois(lambda s: joelheira(s, REDONDA, "d", "couro", 0.102, 0.006, "b")) + bota("d", "s", 0.52, folga=0.022, fivelas=(0.32, 0.43), biqueira="b", salto=0.030, larga=1.4) + luvas("d", cano=0.12, folga=0.014)


@peca("chapeu-ferreiro", {"r": ("Rocha", "#3a3436"), "g": ("Lava", "#ff6a1f"), "b": ("Ferro", "#7a7f8a"), "f": ("Fumaça", "#8a8288")}, 512, **touca(2.875))
def chapeu_ferreiro():
    a = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    perfil = [(0.205, 2.862), (0.216, 2.885), (0.196, 2.940), (0.158, 3.010), (0.118, 3.080), (0.090, 3.130), (0.082, 3.150), (0.066, 3.146), (0.052, 3.115), (0.001, 3.105)]
    pp = np.array(perfil)
    pp = np.stack([np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, 10), pp[:, k]) for k in (0, 1)], 1)
    o = virada(aneis([np.c_[np.sin(a) * r * 0.96, -0.012 - np.cos(a) * r * 1.07, np.full(60, z)] for r, z in pp], True), (0, 0, 2.95))
    divide(o, 1)
    co = pontos(o)
    r = np.hypot(co[:, 0], co[:, 1] + 0.012)
    ang = np.arctan2(co[:, 0], -(co[:, 1] + 0.012))
    move(o, co + normais(o) * ((0.012 * ruido(co, 14, 3) - 0.010 * np.abs(np.sin(ang * 4 + 6 * co[:, 2]))) * (co[:, 2] > 2.875))[:, None])
    rio = lambda q, n, t: np.maximum.reduce([passo(0.10, 0.05, np.abs(np.sin((np.arctan2(q[:, 0], -(q[:, 1] + 0.012)) - 0.35) * 1.5 + 0.35 * np.sin(q[:, 2] * 45))) * (0.4 + 5 * np.clip(3.13 - q[:, 2], 0, 1))) * (q[:, 2] > 2.93 + 0.05 * np.sin(np.arctan2(q[:, 0], -(q[:, 1] + 0.012)) * 3)), passo(3.122, 3.130, q[:, 2]) * (np.hypot(q[:, 0], q[:, 1] + 0.012) < 0.085), 0.8 * _rachas(q, 15.0, 0.035) * passo(3.06, 2.90, q[:, 2])])  # noqa: E731
    _ = r
    out = [P(o, "r", "osso", trama=None, dobra=0.6, estampa=rio, zona2="g", teto=3000), P(volta(0.200, 0.224, 2.868, 0.040, 0.008), "b", "metal", trama="risco", teto=800)]
    for i in range(12):
        x = 2 * math.pi * i / 12
        out.append(P(esfera((math.sin(x) * 0.210, -0.012 - math.cos(x) * 0.234, 2.868), 0.008, 8, 6), "b", "metal", plana=True, teto=60))
    out.append(P(torno([(0.060, 3.118), (0.045, 3.128), (0.001, 3.132)], 20, (0, -0.012, 0)), "g", "luz", plana=True, teto=160))
    for k, (x, y, h, w) in enumerate(((0.0, 0.0, 3.18, 0.045), (0.030, 0.040, 3.235, 0.056), (0.020, 0.105, 3.285, 0.060), (0.065, 0.165, 3.315, 0.048))):
        out.append(P(esfera((x, y, h), (w, w, w * 0.85), 14, 10), "f", "vidro", plana=True, tom=lambda co, k=k: np.full(len(co), 0.62 - 0.11 * k), teto=260))
    return out


# ---------------------------------------------------------------- Aprendiz de Poções
def _frasco(c, zona, tampa="d", vidro="v", alto=0.085, raio=0.024, pesos="root", parte="cima"):
    """Vidrinho com líquido aceso e rolha."""
    c = np.asarray(c, float)
    k = dict(parte=parte, plana=True, pesos=pesos)
    return [
        Peca(torno([(raio * 0.6, 0), (raio, 0.006), (raio, alto * 0.55), (raio * 0.45, alto * 0.75), (raio * 0.45, alto * 0.95), (raio * 0.55, alto)], 12, c, None, True), vidro, "vidro", **k, tom=lambda co: np.full(len(co), 0.24), teto=200),
        Peca(torno([(raio * 0.5, 0.004), (raio * 0.86, 0.010), (raio * 0.86, alto * 0.48), (0.001, alto * 0.50)], 12, c), zona, "luz", **k, teto=120),
        Peca(torno([(raio * 0.42, alto * 0.90), (raio * 0.46, alto * 1.12), (0.001, alto * 1.13)], 10, c), tampa, "couro", **k, teto=60),
    ]


@peca("roupa-alquimia", {"a": ("Casaco", "#6a48b0"), "b": ("Bordado", "#e8c060"), "f": ("Forro", "#2f8a7a"), "h": ("Túnica", "#efe6d2"), "g": ("Poção verde", "#5fe07a"), "k": ("Poção rosa", "#ff6fb0"), "n": ("Poção azul", "#5fc8ff"), "v": ("Vidro", "#e6f4f8"), "e": ("Cachecol", "#c8493a"), "c": ("Calça", "#3a3448"), "d": ("Couro", "#5a3a24"), "s": ("Sola", SOLA_), "m": ("Metal", "#c9a24a")}, cano=0.50, **BARRA(1.95), cos=1.885, **SOBRE)
def alquimia():
    galao = [(0.006, 0.018, 0, 1)]
    bolhas = lambda q, n, t: _bolhas(q)  # noqa: E731
    j, t, m = casaca("a", "b", "f", 0.115, 0.92, manga=1.70, gola="nada", galao=galao, vao=0.62, larg_=0.17, pregas=7, corte=lambda a, t: 0.94 + 0.05 * np.sin(a * 6))
    next(q for q in j if q.grade is not None).estampa = bolhas
    sino(j[1].obj, 0.12, 0.9, 0.09)
    al = Alvo(t)
    b, ab = debaixo("h", j, 0.0, None, 0.022, 1.70, 1.2, "tela")
    b += saia(ab, 1.86, 1.36, 0.03, 8, 4, 4, 0.012, vao=math.pi - 0.95, giro=math.pi, zona="h", beira=galao, zona2="b", nome="tunica", topo=0.006)
    b[-1].fundo = 0.5
    j += cachecol(pescoco_livre(0.036), "e", 0.62, 1, larg=0.062)
    # bandoleira cheia de frascos e cinto com caldeirão
    j += correia(Alvo(t, b[0].obj), (0.62, 1.90), (-0.95, 2.42), "d", 0.056, metal="m")
    ac = Alvo(t, b[0].obj)
    for i, z in enumerate("gkngk"):
        u, h = 0.62 - 1.57 * (0.14 + i * 0.135), 1.90 + 0.52 * (0.14 + i * 0.135)
        w = np.array([math.sin(u), -math.cos(u), 0])
        q, n = ac.raio(w * 1.2 + [0, 0.02, h], -w)
        j += _frasco(q + n * 0.036 - [0, 0, 0.050], z, pesos="spine02") + [Peca(caixa(q + n * 0.024 - [0, 0, 0.022], (0.056, 0.030, 0.030), para(n), 0.004), "d", "couro", plana=True, pesos="spine02", teto=60)]
    j += cinta(ac, "d", "m", 1.855, 0.080, "cima") + bolsa(ac, 1.20, 1.81, 0.115, 0.125, 0.06, "d", "m", "cima") + bolsa(ac, -1.25, 1.82, 0.090, 0.105, zona="d", parte="cima")
    for u, z in ((-0.62, "n"), (-0.80, "g")):
        w = np.array([math.sin(u), -math.cos(u), 0])
        q, n = ac.raio(w * 1.2 + [0, 0.02, 1.845], -w)
        j += _frasco(q + n * 0.042 - [0, 0, 0.150], z, alto=0.115, raio=0.032)
    c, _ = calca("c", (0.012, 0.028, 0.032, 0.020), 1.95, 1.885, 0.09, "sarja")
    return j + b + c + bota("d", "s", 0.50, cadarco="b", vira=(0.06, "d"), bico=0.040, salto=0.020) + luvas("d", False)


def _bolhas(q, n=46, semente=3, de=0.92, ate=1.7):
    r = np.random.default_rng(semente)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.40
    out = np.zeros(len(q))
    for _ in range(n):
        a0, z0 = r.uniform(-1.25, 1.25), de + (ate - de) * r.uniform() ** 1.5
        k = r.uniform(0.010, 0.032) * (1 - 0.4 * (z0 - de) / (ate - de))
        d = np.hypot(a - a0, q[:, 2] - z0)
        out = np.maximum(out, np.maximum(passo(0.0045, 0.003, np.abs(d - k)), passo(k * 0.30, k * 0.22, np.hypot(a - a0 + k * 0.35, q[:, 2] - z0 - k * 0.35))))
    return out


@peca("chapeu-alquimia", {"a": ("Chapéu", "#6a48b0"), "b": ("Fita", "#e8c060"), "r": ("Cogumelo", "#d8453a"), "w": ("Pintas e pés", "#f4ead6"), "g": ("Cogumelo aceso", "#5fe07a"), "l": ("Musgo", "#5f8a3c")}, 768, **touca(2.88, (0.176, 0.198, 0.21)))
def chapeu_alquimia():
    a_ = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    t = np.linspace(0, 1, 24)
    eixo = curva([(0, -0.012, 2.872), (0, -0.005, 3.00), (-0.012, 0.030, 3.13), (-0.055, 0.100, 3.21), (-0.120, 0.165, 3.20), (-0.165, 0.195, 3.14)], 24)
    r = np.interp(t, (0, 0.12, 0.45, 0.8, 1), (1, 0.90, 0.60, 0.28, 0.05)) * (1 + 0.04 * np.sin(t * 24) * passo(0.15, 0.5, t))
    lin = []
    for c, k, d in zip(eixo, r, np.gradient(eixo, axis=0)):
        d = d / np.linalg.norm(d)
        x = np.array([1.0, 0, 0]) - d * d[0]
        x /= np.linalg.norm(x)
        lin.append(c + np.outer(np.sin(a_) * 0.193 * k, x) - np.outer(np.cos(a_) * 0.216 * k, np.cross(d, x)))
    o = para_fora(aneis(lin, True))
    p, a = contorno(0.193, 0.216, 2.873, seg=80)
    b = aba(p, a, lambda a: 0.150 + 0.014 * np.sin(3 * a), lambda a, t: 0.055 * t**1.5 + 0.020 * np.sin(2 * a + 0.8) * t**1.5, 8, 0.010)
    out = [P(o, "a", trama="tela", dobra=1.1, estampa=lambda q, n, tt: _bolhas_soltas(q), zona2="b", teto=2400), P(b, "a", trama="tela", dobra=0.4, beira=[(0.006, 0.016, 0, 1)], zona2="b", teto=2600), P(volta(0.192, 0.215, 2.900, 0.050, 0.008), "b", "pano", trama="tela", dobra=0.2, teto=700)]
    al = Alvo(b, o)
    musgo = []
    for x, y, alto, raio, z in ((0.150, -0.180, 0.105, 0.062, "r"), (0.215, -0.120, 0.070, 0.044, "r"), (0.105, -0.225, 0.058, 0.034, "g"), (-0.185, -0.150, 0.080, 0.048, "g"), (-0.235, -0.080, 0.055, 0.032, "r"), (0.250, -0.045, 0.050, 0.030, "g")):
        q, n = al.raio((x, y, 3.4), (0, 0, -1))
        if q is None:
            continue
        eixo_ = np.array([x * 0.5, y * 0.5 + 0.03, 1.0])
        eixo_ /= np.linalg.norm(eixo_)
        out.append(P(torno([(raio * 0.30, -0.010), (raio * 0.24, alto * 0.5), (raio * 0.30, alto)], 12, q, eixo_), "w", "pano", plana=True, teto=100))
        cab_ = torno([(raio * 0.25, alto * 0.86), (raio * 0.95, alto * 0.84), (raio, alto * 0.94), (raio * 0.86, alto * 0.94 + raio * 0.40), (raio * 0.48, alto * 0.94 + raio * 0.70), (0.001, alto * 0.94 + raio * 0.78)], 20, q, eixo_)
        out.append(P(cab_, z, "placa" if z == "r" else "luz", plana=True, teto=300))
        ac = Alvo(cab_)
        for i in range(7):
            f, h = i * 2.4, 0.35 + 0.09 * i
            m = para(eixo_)
            d = (m[:, 0] * math.cos(f) + m[:, 1] * math.sin(f)) * math.cos(h * 1.3) + eixo_ * math.sin(h * 1.3)
            k, w = ac.raio(q + eixo_ * alto * 0.94 + d * 0.3, -d)
            if k is not None:
                out.append(P(torno([(raio * 0.13, 0), (raio * 0.10, 0.004), (0.001, 0.005)], 8, k, w), "w", "pano", plana=True, teto=40))
        musgo.append(q)
    r_ = np.random.default_rng(2)
    pts = np.concatenate([q + r_.normal(0, 0.020, (9, 3)) * [1, 1, 0] for q in musgo])
    out.append(pelagem(pts, np.broadcast_to([0, 0, 1.0], pts.shape), r_.normal(0, 1, pts.shape) + [0, 0, 0.6], 0.026, 0.012, 2, "l", "cabeca", "head", cai=0.1, solta=0.6))
    return out


def _bolhas_soltas(q, n=24, semente=5):
    r = np.random.default_rng(semente)
    c = q[r.choice(len(q), n, replace=False)]
    out = np.zeros(len(q))
    for p, k in zip(c, r.uniform(0.010, 0.024, n)):
        d = np.linalg.norm(q - p, axis=1)
        out = np.maximum(out, passo(0.0042, 0.0028, np.abs(d - k)))
    return out


# ---------------------------------------------------------------- Relojoeira de Latão
@peca("roupa-relojoeira", {"a": ("Vestido", "#1f7f78"), "b": ("Latão", "#d9a93f"), "h": ("Blusa", "#f2ead8"), "e": ("Espartilho", "#5a3a2a"), "k": ("Anáguas", "#f2ead8"), "w": ("Mostradores", "#fbf3dc"), "f": ("Forro", "#c8693a"), "c": ("Meia", "#2f2a3a"), "d": ("Couro", "#3a2417"), "s": ("Sola", SOLA_), "m": ("Metal", "#d9a93f"), "l": ("Cadarço", "#d9a93f")}, cano=0.62, **BARRA(1.98), cos=1.88, **SOBRE)
def relojoeira():
    galao = [(0.006, 0.020, 0, 1), (0.028, 0.032, 0, 1)]
    p, tr = camisa("h", manga=1.10, barra_=1.80, folga=0.026, sobra=0.10, gola=(2.46, 2.555))
    al, o = Alvo(tr), copia(p[0].obj)
    p += gola_alta(o, "h", 0.085, "malha", 0.86) + fecha_com(al, (2.44, 2.39, 2.34), "b", 0, 0.010, classe="metal")
    for q in beiras(o):
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            p.append(Peca(canelado(q, J[f"wrist.{s}"] - J[f"lowerarm01.{s}"], 0.045, 0.86, 0.010, 48, 5), "e", "couro", trama="couro", dobra=0.2, teto=600))
    # espartilho com barbatanas e fechos
    v = corpo_pano(0.034, 1.86, 0, 1, 5)
    recorta(v, lambda q: q[:, 2] - 2.215 - 0.060 * np.cos(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 2) - 0.03 * (np.abs(q[:, 0]) < 0.0))
    cobre_(v, p[0].obj)
    divide(v, 1)
    av = Alvo(v)
    ossos_ = [linha_em_volta(v, lambda q, a=a: np.where(np.cos(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) - a) > 0, np.sin(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) - a), 1.0)) for a in (-1.4, -0.95, -0.5, 0.5, 0.95, 1.4, 2.3, -2.3)]
    p.append(Peca(v, "e", "couro", trama="couro", dobra=0.5, costuras=[(sum(ossos_, []), 0.0030, 0.16, 0)], beira=[(0.004, 0.014, 0, 1)], zona2="b", teto=3200))
    for z in (1.93, 2.00, 2.07, 2.14):
        q, n = no_peito_de(av, z, 0, 0.006)
        p.append(Peca(caixa(q, (0.062, 0.018, 0.010), para(n), 0.004), "b", "metal", plana=True, pesos="spine03", teto=60))
    for s in (1, -1):
        p += correia(Alvo(tr), (s * 0.42, 2.20), (s * 0.62, 2.52), "e", 0.036) + correia(Alvo(tr), (math.pi - s * 0.42, 2.20), (math.pi - s * 0.62, 2.52), "e", 0.036)
    # saia repuxada, com a anágua por baixo presa ao mesmo pano: as duas balançam juntas e uma não fura a outra
    sobe = lambda a, t: 1 - 0.40 * np.exp(-(((np.abs(a - math.pi) - math.pi) / 0.85) ** 2)) - 0.05 * np.abs(np.sin(a * 4))  # noqa: E731
    fora_ = saia(al, 1.89, 0.92, 0.34, 15, 5, 9, 0.034, zona="a", forro="f", beira=galao, zona2="b", nome="saia", corte=sobe, topo=0.024, estampa=lambda q, n, t: _rodas_na_saia(q))
    q = saia(al, 1.88, 1.02, 0.29, 15, 5, 9, 0.030, zona="k", beira=[(0.010, 0.016, 0, 1), (0.024, 0.028, 0, 1)], zona2="b", nome="saia", corte=lambda a, t: 0.96 + 0.03 * np.abs(np.sin(a * 9)), topo=0.006)
    q[0].grade, q[0].fundo = fora_[0].grade, 0.4
    p += q + fora_
    ac = Alvo(v)
    p += cinta(ac, "d", None, 1.885, 0.056, "cima", fivela_=False) + mostrador(*no_peito_de(ac, 1.885, 0, 0.020), 0.048, "w", "d", "b", pesos="root") + bolsa(ac, 1.15, 1.85, 0.085, 0.100, zona="d", parte="cima")
    # engrenagens que rodam no ombro e a chave de corda nas costas
    e, w = ombro(-1, 0.142), peso_ombro(-1)
    p += ombreira(-1, OMBROS["uma"], "e", "couro", 0.006, "b", 0.142)
    q, n = e.raio(e.projeta(0, 0.35)[0], 0)
    p += engrenagem(q + n * 0.050, n, 0.074, "b", 12, pesos=w) + engrenagem(q + n * 0.062 + [0.030, -0.060, -0.030], n, 0.040, "m", 9, pesos=w) + engrenagem(q + n * 0.056 + [0.020, 0.070, -0.030], n, 0.048, "m", 10, pesos=w)
    q, n = nas_costas_de(av, 2.10, 0, 0.0)
    n = np.array([0, 1.0, 0])
    k = dict(classe="metal", plana=True, pesos="spine02")
    p += [Peca(torno([(0.040, 0), (0.046, 0.010), (0.024, 0.020), (0.015, 0.030), (0.015, 0.135)], 16, q, n), "b", **k, teto=400), Peca(caixa(q + n * 0.150, (0.062, 0.030, 0.034), None, 0.006), "b", **k, teto=100)]
    for s in (1, -1):
        a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
        p.append(Peca(tubo(q + n * 0.152 + np.c_[s * (0.088 + 0.062 * np.cos(a)), 0 * a, 0.052 * np.sin(a)], 0.0145, 8, volta=True), "b", **k, teto=500))
    m_ = pernas_pano(0.007, 1.86, 1.98)
    divide(m_, 1)
    c = [Peca(m_, "c", "fibra", "baixo", None, 0.3, teto=3000)]
    return p + c + bota("d", "s", 0.62, cadarco="l", fivelas=(0.46, 0.55), bico=0.040, salto=0.045) + luvas("e", False, 0.12)


def _rodas_na_saia(q):
    r = np.random.default_rng(21)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.44
    out = np.zeros(len(q))
    for _ in range(18):
        a0, z0, k = r.uniform(-1.3, 1.3), r.uniform(1.0, 1.55), r.uniform(0.028, 0.060)
        u, v = (a - a0) / k, (q[:, 2] - z0) / k
        d, w = np.hypot(u, v), np.arctan2(v, u)
        out = np.maximum(out, passo(0.0, 0.05, np.minimum(0.86 + 0.13 * passo(-0.2, 0.2, np.sin(w * 11)) - d, d - 0.60)))
        out = np.maximum(out, passo(0.22, 0.17, d))
    return out * 0.85


@peca("chapeu-relojoeira", {"a": ("Chapéu", "#1f7f78"), "b": ("Latão", "#d9a93f"), "w": ("Mostrador", "#fbf3dc"), "d": ("Couro", "#3a2417"), "p": ("Pena", "#c8693a")}, 512, **aperta(2.99, (0.165, 0.185, 9.0), 0.020, rumo=(0.6, -0.4, 0)))
def chapeu_relojoeira():
    """Chapeuzinho de lado, com um relógio de verdade na copa."""
    c = np.array([0.075, -0.085, 3.020])
    n = np.array([0.36, -0.42, 0.90])
    n /= np.linalg.norm(n)
    b = para(n, (0, 1, 0))
    a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    em = lambda r, h: c + (np.cos(a)[:, None] * b[:, 0] + np.sin(a)[:, None] * b[:, 1]) * r + n * h  # noqa: E731
    o = para_fora(aneis([em(0.094, 0), em(0.092, 0.050), em(0.100, 0.105), em(0.104, 0.115), em(0.098, 0.120), em(0.001, 0.121)], True))
    d = aneis([em(0.090, 0.004), em(0.140, -0.004), em(0.172, 0.006), em(0.178, 0.010), em(0.170, 0.014), em(0.090, 0.012)])
    out = [P(divide(o, 1), "a", dobra=0.2, teto=900), P(divide(para_fora(d), 1), "a", dobra=0.1, teto=900)]
    out += [P(tubo(em(r, h), w, 7, volta=True), z, "metal" if z == "b" else "couro", plana=True, teto=500) for r, h, w, z in ((0.178, 0.008, 0.0060, "b"), (0.098, 0.022, 0.0140, "d"), (0.104, 0.117, 0.0050, "b"))]
    f = np.array([0.10, -0.95, 0.10])
    f -= n * (f @ n) * 0.7
    f /= np.linalg.norm(f)
    q = c + f * 0.112 + n * 0.052
    out += [_de(x, "cabeca", "head") for x in mostrador(q, f, 0.050, "w", "d", "b", hora=(1.2, 4.0)) + engrenagem(c + n * 0.124, n, 0.074, "b", 12, grossa=0.010) + engrenagem(q + b[:, 0] * 0.075 + n * 0.028, f + b[:, 0] * 0.7, 0.036, "b", 9)]
    r = c - f * 0.05 + b[:, 0] * -0.095 + n * 0.03
    out.append(P(serie([r, r, r], [b[:, 0] * -1] * 3, [n + f * -0.7, n * 0.8 + f * -1.1, n * 1.2 + f * -0.3], (0.20, 0.17, 0.16), 0.046, "p", levanta=0.25, treme=0.02).obj, "p", plana=True, teto=400))
    return out


# ---------------------------------------------------------------- Gatuno de Gala
@peca("roupa-gatuno", {"a": ("Fraque", "#1b2a33"), "b": ("Filetes", "#d9a93f"), "f": ("Forro", "#1fa37a"), "h": ("Colete", "#1fa37a"), "k": ("Camisa", "#f4f2ec"), "g": ("Esmeralda", "#4fffb0"), "e": ("Gravata", "#17131c"), "p": ("Cauda", "#17131c"), "c": ("Calça", "#1b2129"), "d": ("Sapato", "#120f15"), "s": ("Sola", "#0b090d"), "m": ("Metal", "#d9a93f")}, cano=0.25, **BARRA(1.98), cos=1.885, **SOBRE)
def gatuno():
    galao = [(0.004, 0.012, 0, 1)]
    j, t, m = casaca("a", "b", "f", 0.105, 0.66, gola="nada", galao=galao, vao=1.55, larg_=0.07, pregas=3, corte=lambda a, t: 1 - 0.30 * np.exp(-(((a - math.pi) / 0.10) ** 2)) - 0.34 * passo(0.55, 1.4, np.abs(a - math.pi)))
    al, am = Alvo(t), Alvo(m)
    losango = lambda q, n, t: passo(0.0040, 0.0026, np.minimum(np.abs((q[:, 0] + q[:, 2] * 0.6 + 5) % 0.052 - 0.026), np.abs((q[:, 0] - q[:, 2] * 0.6 + 5) % 0.052 - 0.026))) * 0.7  # noqa: E731
    v, av = debaixo("h", j, 0.24, None, 0.022, 1.79, 0.2, "tela", estampa=losango, zona2="b")
    b, ab = debaixo("k", j + v, 0.03, "social", 0.012, 1.82, 0.3)
    j += lapela(al, "f", 0.128, 2.04, 0.098, pico=0.026) + gola_paleto(t, "f", 0.050)
    j += fecha_com(av, np.linspace(1.89, 2.18, 5), "m", 0, 0.0105, classe="metal")
    q, n = no_peito_de(ab, 2.452, 0, 0.018)  # gravata-borboleta
    for s in (1, -1):
        c = [(s * 0.008, -0.012), (s * 0.070, -0.034), (s * 0.078, 0.0), (s * 0.070, 0.034), (s * 0.008, 0.012)]
        k = para(n)
        o = aneis([np.array([q + k[:, 0] * x * (1 if k[0, 0] > 0 else -1) + k[:, 1] * y + n * h for x, y in c]) for h in (-0.006, 0.010)], True)
        j.append(Peca(divide(para_fora(o), 1), "e", "fibra", plana=True, pesos="spine01", teto=200))
    j.append(Peca(esfera(q + n * 0.008, (0.013, 0.012, 0.016), 12, 8), "e", "fibra", plana=True, pesos="spine01", teto=100))
    q, n = no_peito_de(al, 2.27, 0.180, 0.022)  # a joia roubada, na lapela
    j += gema(q, n, 0.022, "g", "b", pesos="spine01")
    r_, _ = no_peito_de(av, 2.02, 0.10, 0.014)
    j += corrente(curva([r_, no_peito_de(av, 1.965, 0.05, 0.022)[0], no_peito_de(av, 2.02, 0.004, 0.014)[0]], 16), "m", 0.010, 0.0026, pesos="spine03")
    for q in beiras(m):  # punho branco com abotoadura
        if abs(q[:, 0].mean()) > 0.5:
            s = "L" if q[:, 0].mean() > 0 else "R"
            j.append(Peca(canelado(q, J[f"wrist.{s}"] - J[f"lowerarm01.{s}"], 0.032, 0.86, 0.006, 48, 4), "k", trama="tela", dobra=0.1, teto=500))
    # capa curta presa num ombro só, forrada de verde
    k = capa(2.51, 0.74, 0.205, 0.50, "a", "f", K=7, pregas=4, funda=0.030, beira=galao, zona2="b", topo=al, corte=lambda u, t: 0.96 - 0.20 * (u + 1) / 2)
    w = cauda([(0, 0.150, 1.80), (0.01, 0.290, 1.62), (0.04, 0.420, 1.34), (0.10, 0.520, 1.12), (0.20, 0.560, 1.06), (0.30, 0.540, 1.16), (0.33, 0.500, 1.30)], ((0, 0.024), (0.8, 0.026), (0.95, 0.022), (1, 0.008)), "p", "pano", "cauda", 7, "baixo", "pelo", pelo="p", comp=0.045, larg=0.018, n=8, fileiras=34)
    c, cc = calca("c", (0.008, 0.014, 0.016, 0.016), 1.98, 1.885, 0.05, "tela", vinco=True, costura=False, estampa=lambda q, n, t: passo(0.010, 0.007, np.abs(np.arctan2(np.abs(q[:, 0]) - 0.150, -q[:, 1]) - 1.57) * 0.09), zona2="f")
    return j + v + b + k + c + w + sapato("d", "s", 0.055, 0.028) + luvas("k", trama="tela", classe="pano")


@peca("chapeu-gatuno", {"a": ("Cartola", "#1b2a33"), "b": ("Fita", "#1fa37a"), "m": ("Metal", "#d9a93f"), "p": ("Orelhas", "#17131c"), "q": ("Dentro da orelha", "#c9787a"), "k": ("Máscara", "#17131c")}, 512, **touca(2.88, (0.176, 0.198, 0.20)))
def chapeu_gatuno():
    a_ = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    perfil = [(0.0, 1.0), (0.10, 0.970), (0.5, 0.940), (0.85, 0.985), (0.96, 1.01), (1.0, 0.99), (1.004, 0.90), (1.0, 0.0)]
    o = virada(aneis([np.c_[np.sin(a_) * 0.190 * r, -0.012 - np.cos(a_) * 0.212 * r, np.full(64, 2.875 + 0.205 * h)] for h, r in perfil], True), EIXO + [0, 0, 3.0])
    p, a = contorno(0.190, 0.212, 2.876, seg=72)
    b = aba(p, a, lambda a: 0.092, lambda a, t: 0.014 * np.cos(a) ** 2 * t - 0.052 * np.sin(a) ** 2 * t**2, 6, 0.010)
    out = [P(o, "a", "fibra", dobra=0.3, teto=1400), P(b, "a", "fibra", dobra=0.1, beira=[(0, 0.008, 0, 1)], zona2="m", teto=1700), P(volta(0.189, 0.211, 2.912, 0.056, 0.006), "b", "fibra", dobra=0.2, teto=800)]
    out += _joia((0.0, -0.222, 2.914), (0, -1, 0), 0.016, "b", "m")
    for s in (1, -1):
        out += orelha_de_bicho(s, "p", "q", 0.105, 3.065, 0.115, 0.100, 0.26, -0.010, pelo=True)
    return out


if __name__ == "__main__":
    roda(sys.argv[1:])
