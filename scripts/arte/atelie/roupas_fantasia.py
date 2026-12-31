"""python roupas_fantasia.py [nomes…] — fantasia, anime e futuro."""

import sys

from forja import *  # noqa: F403

OURO, ACO, COURO, SOLA_ = "#c9a24a", "#aab2c0", "#4a2f20", "#1f1612"
JUSTA = BARRA(1.98) | {"cos": 1.90}
SOBRE = {"aba": {"altura": 1.70, "dentro": False}}


def manto_de_pele(zona="p", alvo=None, raios=(0.13, 0.17, 0.21, 0.25), n=(24, 28, 32, 34), comp=0.13, larg=0.026, fitas=3, **k):
    """Gola grande de pelo sobre os ombros."""
    P, N, F = nos_ombros(alvo or Alvo(), raios, n)
    return [pelagem(P + N * 0.012, N, F, comp, larg, fitas, zona, **{"cai": 0.35, "solta": 0.30} | k)]


@peca("roupa-cavaleiro", {"a": ("Placas", ACO), "b": ("Filetes", OURO), "c": ("Pano", "#a3202c"), "e": ("Cota de malha", "#7a8294"), "d": ("Couro", COURO), "s": ("Sola", SOLA_), "m": ("Metal", OURO)}, cano=0.80, **JUSTA, **SOBRE)
def cavaleiro():
    p = malha_justa("e", "metal", "cota", 0.014, 1.95)
    p += peitoral("a", "b", "metal") + gorjal("a", "b")
    p += nos_dois(lambda s: ombreira(s, OMBROS["lisa"], raio=0.150)) + nos_dois(braco_de_placa) + nos_dois(perna_de_placa)
    al = Alvo(p[0].obj, p[2].obj)
    p += tabardo(al, 1.84, 0.98, 0.50, "c", zona2="b", forro="c") + saiote(al, "a", "b", n=8, comp=0.20, vao=0.55, camadas=1)
    p += cinta(al, "d", "m", 1.85, 0.060, "cima") + bolsa(al, 1.25, 1.80, parte="cima", zona="d")
    return p + bota_de_placa() + luvas("d", cano=0.25) + nos_dois(lambda s: manopla(s, "a", "b"))


@peca("roupa-paladino", {"a": ("Placas", "#eef0f4"), "b": ("Ouro", "#d9a93f"), "c": ("Pano", "#2f5fd0"), "e": ("Malha", "#3a4258"), "g": ("Gemas", "#6fc8ff"), "d": ("Couro", "#3a2a22"), "s": ("Sola", SOLA_), "m": ("Metal", "#d9a93f")}, cano=0.80, **JUSTA, **SOBRE)
def paladino():
    p = malha_justa("e", "pano", "acolchoado", 0.014, 1.95)
    p += peitoral("a", "b", "placa", 0.010, "bico") + gorjal("a", "b", "placa", 0.132, alto=0.105, fio=0.008)
    al = Alvo(p[0].obj, p[2].obj)
    # asas abertas no peito, em volta da gema
    for s in (1, -1):
        for i, (a, c, w) in enumerate(((12, 0.155, 0.030), (32, 0.150, 0.028), (54, 0.125, 0.026), (76, 0.095, 0.022))):
            r = math.radians(a)
            d, o = np.array([math.cos(r) * s, math.sin(r)]), np.array([-math.sin(r) * s, math.cos(r)]) * w / 2
            q = [np.array([s * 0.030, 2.215]) + v for v in (d * 0.015 - o * 0.6, d * c * 0.6 - o * 1.25, d * c, d * c * 0.6 + o * 1.1, d * 0.015 + o * 0.6)]
            r_ = placa(al, plano(0, 0), [tuple(v) for v in (q if s > 0 else q[::-1])], 0.010 + i * 0.002, 0.010, 0.004, passo=0.011, alisa_=1)
            if r_:
                p.append(Peca(r_[0], "b", "metal", plana=True, teto=160))
    p += medalhao(al, 0, 2.215, 0.042, "b", "g")
    p += nos_dois(lambda s: ombreira(s, OMBROS["grande"], classe="placa", fio=0.009, raio=0.158))
    for s in (1, -1):  # penas de ouro que sobem do ombro
        e = ombro(s, 0.158)
        P, N = zip(*[e.raio(e.projeta(u * s, 0.62)[0], 0) for u in (-0.55, -0.2, 0.15, 0.5)])
        p.append(serie(np.array(P) + np.array(N) * 0.05, N, [(s * 0.5, 0.25 + 0.2 * i, 1.0) for i in range(4)], [0.20, 0.25, 0.24, 0.18], 0.055, "b", "metal", levanta=0.35, pesos=peso_ombro(s), treme=0.0, forma={"curva_": 0.15}))
    p += nos_dois(lambda s: braco_de_placa(s, classe="placa")) + nos_dois(lambda s: perna_de_placa(s, classe="placa"))
    sol = lambda q, n, t: emblema_sol(q, 0.0, 1.52, 0.095)  # noqa: E731
    p += tabardo(al, 1.84, 0.62, 0.55, "c", zona2="b", estampa=sol, forro="c", beira=[(0.012, 0.030, 0, 1), (0.036, 0.041, 0, 1)])
    p += nos_dois(lambda s: _aba_quadril(s, "a", "b", "placa")) + cinta(al, "b", None, 1.85, 0.058, "cima", fivela_=False, classe="metal") + medalhao(al, 0, 1.85, 0.040, "b", "g")
    p += capa(2.50, 0.36, 0.200, 0.54, "c", "e", beira=[(0.014, 0.034, 0, 1)], zona2="b", topo=al)
    return p + bota_de_placa(classe="placa") + luvas("d", cano=0.25) + nos_dois(lambda s: manopla(s, "a", "b", "placa"))


def emblema_sol(q, cx, cz, r, pontas=12):
    u, v = (q[:, 0] - cx) / r, (q[:, 2] - cz) / r
    d, a = np.hypot(u, v), np.arctan2(v, u)
    raio = 0.55 + 0.42 * np.abs(np.cos(a * pontas / 2)) ** 1.6
    dentro = np.maximum(np.minimum(raio - d, d - 0.42), 0.34 - d)
    return np.where((d < 1.2) & (q[:, 1] < 0.05), passo(-0.02, 0.02, dentro), 0)


def _aba_quadril(s, zona, fio_zona, classe, n=3):
    """Escarcelas: placas que descem do cinto por cima da coxa."""
    out = []
    for i in range(n):
        v = -0.10 + i * 0.105
        out += membro("coxa", s, [(-0.62, v), (0.72, v), (0.80, v + 0.11), (0.05, v + 0.16), (-0.66, v + 0.11)], zona, classe, giro=0.62, fio=0.005, fio_zona=fio_zona, off=0.062 - i * 0.007, bojo=0.010, passo=0.017, parte="cima")
    return out


@peca("roupa-mago", {"a": ("Manto", "#4a2f8c"), "b": ("Bordado", "#d9a93f"), "f": ("Forro", "#1f2a5a"), "h": ("Ombros", "#2a1a5a"), "c": ("Calça", "#23242c"), "d": ("Couro", COURO), "g": ("Cristais", "#7fe0ff"), "s": ("Sola", SOLA_), "m": ("Metal", "#d9a93f")}, cano=0.55, **BARRA(1.98), cos=1.80, **SOBRE)
def mago():
    o = corpo_pano(0.034, 1.78, 1.99, 1, 3)
    recorta(o, decote(2.45, 2.555, 0.165))
    cai(o, 0.09, 22, 0.022)
    sino(o, 0.13, 1.10, 0.13)
    divide(o, 1)
    al, oo = Alvo(so_tronco(o)), copia(o)
    barra_ = [(0.012, 0.030, 0, 1), (0.036, 0.041, 0, 1)]
    p = [Peca(o, "a", trama="tela", beira=barra_, zona2="b", forro="f", teto=9000)]
    estrela = lambda q, n, t: _ceu(q, 0.55)  # noqa: E731
    p += saia(al, 1.83, 0.24, 0.17, 18, 7, 8, 0.022, vao=0.16, zona="a", forro="f", beira=barra_, zona2="b", estampa=estrela)
    # mantelete com runas
    q = mantelete(0.42, 0.052, "h", beira=barra_, zona2="b", forro="f", corte=lambda a: 1 + 0.05 * np.cos(a * 8), sobre=p[0].obj)
    p += q + gola_pe(oo, "h", 0.105, 0.040, 0.030, beira=[(0.010, 0.022, 0, 1)])
    p[-1].zona2 = "b"
    p += medalhao(Alvo(q[0].obj), 0, 2.32, 0.038, "m", "g")
    p += cinta(al, "d", "m", 1.835, 0.066, "cima") + bolsa(al, 0.85, 1.79, 0.075, 0.095, zona="d", parte="cima") + bolsa(al, -1.15, 1.79, 0.070, 0.085, zona="d", parte="cima")
    for i, u in enumerate((-0.55, -0.75)):  # frascos no cinto
        w = np.array([math.sin(u), -math.cos(u), 0])
        a, _ = al.raio(w * 1.2 + [0, 0.02, 1.80], -w)
        c = a + w * 0.028 - [0, 0, 0.055]
        p += [Peca(torno([(0.020, 0), (0.022, 0.03), (0.010, 0.052), (0.010, 0.064)], 12, c), "g" if i else "f", "luz" if i else "placa", plana=True, pesos="root"), Peca(torno([(0.0115, 0.062), (0.0115, 0.076)], 10, c), "d", "couro", plana=True, pesos="root")]
    c, _ = calca("c", (0.010, 0.016, 0.018, 0.016), 1.98, 1.84, 0.05, "tela")
    return p + c + bota("d", "s", 0.55, vira=(0.06, "d"), bico=0.050, fivelas=(0.34,))


def _ceu(q, denso=0.5, semente=2):
    """Estrelas de quatro pontas espalhadas, mais juntas perto da barra."""
    r = np.random.default_rng(semente)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02))
    out = np.zeros(len(q))
    for _ in range(int(70 * denso)):
        a0, z0, k = r.uniform(-math.pi, math.pi), 0.28 + 1.3 * r.uniform() ** 2.2, r.uniform(0.012, 0.030)
        u = np.angle(np.exp(1j * (a - a0))) * 0.38 / k
        v = (q[:, 2] - z0) / k
        m = (np.abs(u) < 1) & (np.abs(v) < 1)
        out[m] = np.maximum(out[m], passo(0.62, 0.50, np.sqrt(np.abs(u[m])) + np.sqrt(np.abs(v[m]))) if False else passo(1.02, 0.90, np.sqrt(np.abs(u[m])) + np.sqrt(np.abs(v[m]))))
    return out


@peca("roupa-arqueiro", {"a": ("Túnica", "#3f7a46"), "b": ("Bordado", "#d9c07a"), "h": ("Colete de couro", "#6b4226"), "c": ("Calça", "#4a4232"), "d": ("Couro", COURO), "e": ("Capa e capuz", "#2a4a32"), "s": ("Sola", SOLA_), "m": ("Metal", "#c9a24a")}, cano=0.72, **JUSTA, **SOBRE)
def arqueiro():
    p, tr = camisa("a", manga=1.30, barra_=1.80, folga=0.024, sobra=0.08, gola=(2.42, 2.54), v=0.06)
    barra_ = [(0.010, 0.024, 0, 1)]
    al = Alvo(tr)
    p += saia(al, 1.84, 1.36, 0.09, 14, 4, 6, 0.018, vao=0.20, zona="a", beira=barra_, zona2="b")
    v = corpo_pano(0.040, 1.84, 0, 1, 5)
    recorta(v, lambda q: np.abs(q[:, 0]) - 0.200 + 0.30 * np.clip(2.36 - q[:, 2], -0.1, 0.10))
    recorta(v, decote(2.38, 2.53, 0.165, 0.10))
    cobre_(v, p[0].obj)
    divide(v, 1)
    av = Alvo(v)
    p.append(Peca(v, "h", "couro", trama="couro", dobra=0.6, pesponto=[(0.012, 0.014)], beira=[(0, 0.005, -0.3)], teto=3600))
    for z in np.linspace(1.93, 2.24, 5):  # cadarço do colete
        for s in (1, -1):
            q = [av.raio((s * x, -1.2, z + s * 0.018 * (x / 0.045)), (0, 1, 0)) for x in np.linspace(-0.045, 0.045, 7)]
            p.append(Peca(tubo([a + n * 0.006 for a, n in q if a is not None], 0.0045, 5), "d", "couro", plana=True, teto=120))
    p += capuz(copia(p[0].obj), "e", "e", 0.95) + capa(2.50, 0.95, 0.17, 0.34, "e", "e", K=6, L=7, corte=rasgado(0.90, 0.10, 6))
    p += correia(Alvo(v), (-0.60, 1.90), (0.85, 2.44), "d", 0.040, metal="m") + cinta(Alvo(v), "d", "m", 1.86, 0.055, "cima") + bolsa(Alvo(v), -1.0, 1.83, zona="d", parte="cima") + bolsa(Alvo(v), 1.3, 1.83, 0.07, 0.10, zona="d", parte="cima")
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.18), (1.5, 0.22), (1.6, 0.90), (0, 0.96)]), "h", "couro", fio=0.004, fio_zona="d", fio_classe="couro", off=0.014, esp=0.012, passo=0.014)
    c, _ = calca("c", (0.010, 0.014, 0.016, 0.014), 1.98, 1.90, 0.06, "sarja")
    return p + c + bota("d", "s", 0.72, vira=(0.09, "h"), fivelas=(0.42, 0.55)) + luvas("d", False)


@peca("roupa-viking", {"a": ("Túnica", "#2f5f7a"), "b": ("Trançado", "#d9a93f"), "e": ("Cota de malha", "#7a8294"), "p": ("Pele", "#8a6a4a"), "c": ("Calça", "#4a4238"), "f": ("Faixas da perna", "#8a7a5a"), "d": ("Couro", COURO), "s": ("Sola", SOLA_), "m": ("Metal", "#c9a24a")}, cano=0.42, **JUSTA, **SOBRE)
def viking():
    no_ = lambda q, n, t: passo(-0.05, 0.05, 0.30 - np.abs(np.sin(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 13) * 0.5 - (q[:, 2] - 1.24) / 0.045)) * (np.abs(q[:, 2] - 1.24) < 0.045)  # noqa: E731
    p, tr = camisa("a", manga=1.0, barra_=1.80, folga=0.020, sobra=0.06)
    al = Alvo(tr)
    p += saia(al, 1.84, 1.17, 0.13, 14, 5, 6, 0.018, vao=0.14, zona="a", estampa=no_, zona2="b", beira=[(0.006, 0.014, 0, 1)])
    m = corpo_pano(0.036, 1.82, 0.50, 1, 3)
    recorta(m, decote(2.44, 2.54, 0.165))
    simula(m, 0.02, lambda q: 1.0 if q[2] > 2.3 else 0, 14)
    divide(m, 1)
    am = Alvo(so_tronco(m))
    p.append(Peca(m, "e", "metal", trama="cota", dobra=0.6, teto=5600))
    p = por_baixo(p[:1], [p[-1]]) + p[1:]
    p += manto_de_pele("p", am, comp=0.15) + correia(am, (-0.55, 1.92), (0.90, 2.40), "d", 0.050, metal="m")
    p += cinta(am, "d", "m", 1.86, 0.095, "cima") + bolsa(am, 1.1, 1.80, zona="d", parte="cima")
    for s in (1, -1):  # broches que seguram a pele
        p += medalhao(am, s * 0.150, 2.40, 0.036, "m", None)
        p += membro("antebraco", s, espelho([(0, 0.14), (1.6, 0.16), (1.7, 0.94), (0, 0.98)]), "d", "couro", fio=0.005, fio_zona="m", off=0.014, esp=0.014, passo=0.014)
        a, d, _ = eixo_braco("L" if s > 0 else "R")
        P = [a - d * 0.235 + v for v in _roda(d, 0.075, 12)]
        ab = Alvo(C.objeto())
        Q = [ab.perto(x) for x in P]
        p.append(pelagem([x[0] + x[1] * 0.012 for x in Q], [x[1] for x in Q], d * 1.0, 0.075, 0.020, 2, "p", cai=0.2))
    c, _ = calca("c", (0.012, 0.030, 0.034, 0.016), 1.95, 1.90, 0.10, "sarja")
    q = pernas_pano(0.030, 0.93, 1.97)
    cobre_(q, c[0].obj, 0.008)
    divide(q, 1)
    c.append(Peca(q, "f", trama="tiras", parte="baixo", dobra=0.4, teto=2600))
    b = bota("d", "s", 0.42, costura=False, cadarco="d")
    ab = Alvo(b[0].obj)
    for s in (1, -1):
        j = J["foot.L" if s > 0 else "foot.R"]
        Q = [ab.perto(np.array([j[0], j[1] - 0.01, 0.40 - 0.035 * k]) + v) for k in range(2) for v in _roda((0, 0, 1), 0.10, 16)]
        b.append(pelagem([x[0] + x[1] * 0.006 for x in Q], [x[1] for x in Q], (0, 0, -1), 0.085, 0.020, 2, "p", "pes"))
    return p + c + b


def _roda(eixo, raio, n):
    b = para(eixo)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    return raio * (np.cos(a)[:, None] * b[:, 0] + np.sin(a)[:, None] * b[:, 1])


def tanga(alvo, zona="d", pele_="p", z0=1.86, z1=1.36, n=16, comp=0.12):
    """Saia de couro rasgada com pele na cintura."""
    s = saia(alvo, z0, z1, 0.08, 14, 5, 5, 0.014, zona=zona, classe="couro", trama="couro", corte=rasgado(0.84, 0.15, 5), nome="tanga", parte="baixo", pesponto=False, beira=[(0, 0.006, -0.3)], topo=0.022)
    P, N = pontos_em_volta(Alvo(s[0].obj), z0 - 0.02, 30)
    P2, N2 = pontos_em_volta(Alvo(s[0].obj), z0 - 0.055, 30)
    return s + [pelagem(np.r_[P, P2] + np.r_[N, N2] * 0.006, np.r_[N, N2], (0, 0, -1), comp, 0.024, 2, pele_, "baixo", pesos="root")]


def bota_de_pele(zona="d", pele_="p", sola_="s", cano=0.60, comp=0.10, amarra=None):
    b = bota(zona, sola_, cano, 0.018, costura=False, dobra=1.0, sobra=0.08)
    ab = Alvo(b[0].obj)
    for s in (1, -1):
        j, k_ = J["foot.L" if s > 0 else "foot.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
        Q = []
        for k in range(3):
            h = cano - 0.01 - 0.045 * k
            c = j + (k_ - j) * (h - j[2]) / (k_[2] - j[2])
            Q += [ab.perto(np.array([c[0], c[1], h]) + v) for v in _roda((0, 0, 1), 0.11, 16)]
        b.append(pelagem([x[0] + x[1] * 0.006 for x in Q], [x[1] for x in Q], (0, 0, -1), comp, 0.024, 2, pele_, "pes"))
        if amarra:
            meio = lambda h, j=j, k_=k_: j + (k_ - j) * (h - j[2]) / (k_[2] - j[2])  # noqa: E731
            for h in np.linspace(0.30, cano - 0.16, 4):
                b.append(Peca(_volta_perna(ab, meio, h - 0.007, h + 0.007, 0.002, 0.008), amarra, "couro", "pes", "corda", 0, teto=320))
    return b


@peca("roupa-barbaro", {"d": ("Couro", "#5a3420"), "p": ("Pele", "#6b4a30"), "a": ("Pano", "#a8501f"), "b": ("Metal", "#8f8a80"), "o": ("Osso", "#e0d2b0"), "s": ("Sola", SOLA_)}, cano=0.60, **BARRA(1.0, True), cos=1.86, **SOBRE)
def barbaro():
    al = Alvo()
    p = correia(al, (-0.72, 1.88), (0.95, 2.42), "d", 0.060) + correia(al, (0.72, 1.88), (-0.95, 2.42), "d", 0.060)
    p += [x for z in (2.14,) for x in medalhao(al, 0, z, 0.052, "b", None)]
    p += _faixa_no_peito("a")
    P, N, F = nos_ombros(al, (0.12, 0.16, 0.20), (24, 28, 30))
    p.append(pelagem(P + N * 0.010, N, F, 0.14, 0.026, 3, "p"))
    p += ombreira(-1, OMBROS["uma"] and [([(-0.90, -0.80), (0.90, -0.80), (1.05, 0.0), (0.72, 0.78), (0, 1.0), (-0.72, 0.78), (-1.05, 0.0)], 0.040, 0.024)], "d", "couro", 0.008, "b", raio=0.150)
    e = ombro(-1, 0.150)
    Q = [e.raio(e.projeta(-u, v)[0], 0) for u, v in ((0, 0.1), (0.45, 0.35), (-0.45, 0.35), (0, 0.62), (0.4, -0.25), (-0.4, -0.25))]
    p += espinhos([a + n * 0.055 for a, n in Q], [n for _, n in Q], 0.085, 0.018, "o", "osso", pesos=peso_ombro(-1))
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.10), (1.6, 0.14), (1.7, 0.92), (0, 0.98)]), "d", "couro", fio=0.005, fio_zona="b", off=0.014, esp=0.016, passo=0.014)
        cast = volta_de(J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"], (s * 0.9, -0.45, 0.5))
        size = np.linalg.norm(J["wrist.L"] - J["lowerarm01.L"])
        p += rebites(Alvo(C.objeto()), [(u, v * size) for u in (-0.5, 0, 0.5) for v in (0.30, 0.55, 0.80)], cast, "b", 0.010, off=0.018)
        p += [q for q in _braceletes(s, "b")]
    c = tanga(al) + tabardo(al, 1.86, 1.02, 0.30, "a", False, beira=[(0, 0.004, -0.3)], zona2=None, nome="tanga-frente", bico=0.25, parte="baixo")
    c += cinta(Alvo(c[0].obj), "d", None, 1.84, 0.085, fivela_=False) + _caveira_no_cinto(Alvo(c[0].obj), "o")
    return p + c + bota_de_pele(amarra="d")


def _faixa_no_peito(zona="a", z0=2.10, z1=2.37, so="f", folga=0.012, trama="tiras"):
    """Só no corpo feminino: uma faixa enrolada no busto."""
    o = corpo_pano(folga, z0, 0, 1, 1)
    recorta(o, lambda p: p[:, 2] - z1 + 0.05 * np.clip((p[:, 1] - 0.02) / 0.1, -1, 1) * 0)
    recorta(o, lambda p: np.abs(p[:, 0]) - 0.235)
    divide(o, 1)
    return [Peca(o, zona, "pano", trama=trama, dobra=0.4, beira=[(0, 0.004, -0.3)], teto=2200, so=so)]


def _braceletes(s, zona="b", ts=(0.50, 0.58)):
    a, b = J["upperarm01.L" if s > 0 else "upperarm01.R"], J["lowerarm01.L" if s > 0 else "lowerarm01.R"]
    d = (b - a) / np.linalg.norm(b - a)
    al, out = Alvo(C.objeto()), []
    for t in ts:
        c = a + (b - a) * t
        P = [al.perto(c + v) for v in _roda(d, 0.085, 28)]
        out.append(Peca(tubo([q + n * 0.004 for q, n in P], 0.010, 7, volta=True), zona, "metal", plana=True, pesos="upperarm01.L" if s > 0 else "upperarm01.R"))
    return out


def _caveira_no_cinto(alvo, zona="o", x=0.0, z=1.83, k=1.0, parte="baixo"):
    p, n = alvo.raio(*plano(x, z)(0, 0))
    c = p + n * 0.030 * k
    out = [esfera(c + [0, 0, 0.012 * k], (0.036 * k, 0.034 * k, 0.036 * k), 16, 10), caixa(c + [0, -0.006 * k, -0.022 * k], (0.040 * k, 0.044 * k, 0.026 * k), chanfro=0.007 * k)]
    fundo = [esfera(c + [s * 0.014 * k, -0.027 * k, 0.010 * k], (0.0095 * k, 0.010 * k, 0.011 * k), 10, 6) for s in (1, -1)] + [caixa(c + [0, -0.030 * k, -0.006 * k], (0.006 * k, 0.010 * k, 0.010 * k), chanfro=0)]
    q = junta(fundo)
    return [Peca(junta(out), zona, "osso", parte, plana=True, pesos="root"), Peca(q, zona, "osso", parte, plana=True, pesos="root", tom=np.full(len(q.data.vertices), 0.18))]


@peca("roupa-rei", {"a": ("Gibão", "#7a1f2c"), "b": ("Ouro", "#d9a93f"), "p": ("Arminho", "#f2efe8"), "f": ("Forro da capa", "#3a0f16"), "h": ("Capa", "#a3202c"), "c": ("Calça", "#23242c"), "g": ("Gemas", "#5ad0a0"), "d": ("Bota", "#2a1a16"), "s": ("Sola", SOLA_), "m": ("Metal", "#d9a93f")}, cano=0.74, **JUSTA, **SOBRE)
def rei():
    damasco = lambda q, n, t: passo(0.12, 0.30, np.cos(t[:, 1] * 62) * np.cos(t[:, 0] * 44) - 0.45 + 0.35 * np.cos(t[:, 1] * 124) * np.cos(t[:, 0] * 88)) * 0.75  # noqa: E731
    p, tr = camisa("a", manga=1.94, barra_=1.80, folga=0.028, sobra=0.06, estampa=damasco, zona2="b", trama="tela")
    al, o = Alvo(tr), copia(p[0].obj)
    p += saia(al, 1.84, 1.42, 0.08, 14, 4, 0, 0.0, vao=0.12, zona="a", estampa=damasco, beira=[(0.006, 0.026, 0, 1)], zona2="b")
    p += gola_pe(o, "a", 0.080, 0.030, 0.010, beira=[(0, 0.014, 0, 1)]) + carcela(al, 1.86, 2.44, "b", 0.044, classe="metal") + fecha_com(al, np.linspace(1.92, 2.38, 6), "g", 0, 0.011, classe="luz") + punhos(o, "b", 0.050, 0.98, 0.008, "tela")
    p[-1].zona2 = p[-2].zona2 = "b"
    k = capa(2.50, 0.10, 0.215, 0.66, "h", "f", L=10, topo=al)
    p += k
    ac = Alvo(k[0].obj)
    P, N, F = nos_ombros(Alvo(o), (0.125, 0.165, 0.205, 0.240), (26, 30, 34, 36))
    p.append(pelagem(P + N * 0.016, N, F, 0.085, 0.024, 3, "p", solta=0.40))
    pinta_ = [i for i in range(len(P)) if i % 7 == 3]
    p.append(pelagem(P[pinta_] + N[pinta_] * 0.045, N[pinta_], F[pinta_], 0.055, 0.010, 1, "f", solta=0.3))
    B_ = pontos(k[0].obj)
    low = [q for q in B_ if q[2] < 0.10 + 0.045]
    _ = ac, low
    # corrente com medalhão
    pts = [Alvo(o).raio(*plano(x, z)(0, 0)) for x, z in [(0.17 * math.sin(a), 2.38 - 0.22 * math.cos(a * 0.9) + 0.02) for a in np.linspace(-1.35, 1.35, 26)]]
    p += corrente([q + n * 0.040 for q, n in pts if q is not None], "b", 0.018, 0.0045)
    p += medalhao(Alvo(o), 0, 2.17, 0.050, "b", "g")
    p += cinta(al, "b", None, 1.85, 0.060, "cima", fivela_=False, classe="metal") + medalhao(al, 0, 1.85, 0.042, "b", "g")
    c, _ = calca("c", (0.010, 0.014, 0.016, 0.014), 1.98, 1.90, 0.05, "tela")
    return p + c + bota("d", "s", 0.74, vira=(0.08, "b"), salto=0.03) + luvas("p", cano=0.12, trama=None)


@peca("roupa-pirata", {"a": ("Casaca", "#23406e"), "b": ("Galões", "#d9a93f"), "f": ("Forro", "#7a1f2c"), "h": ("Camisa", "#efe6d6"), "e": ("Faixa", "#a3202c"), "c": ("Calça", "#3a2f2a"), "d": ("Couro", COURO), "s": ("Sola", SOLA_), "m": ("Metal", "#d9a93f")}, cano=0.78, **JUSTA, **SOBRE)
def pirata():
    galao = [(0.006, 0.020, 0, 1), (0.026, 0.030, 0, 1)]
    j, t, m = jaqueta("a", None, 0.075, 1.80, 1.80, 0.044, 0.09, "pano", "tela", abre=lambda z: 0.080 + 0.05 * np.clip((2.45 - z) / 0.7, 0, 1))
    for q in j:
        q.beira, q.zona2, q.pesponto, q.forro = galao, "b", [], "f"
    al = Alvo(t)
    s_ = saia(al, 1.84, 0.82, 0.13, 13, 6, 6, 0.022, vao=0.42, zona="a", forro="f", beira=galao, zona2="b", topo=0.004)
    j += s_ + lapela(al, "f", 0.130, 2.02, 0.090) + gola_pe(t, "a", 0.095, 0.075, 0.022, beira=[(0.006, 0.020, 0, 1)])
    j[-1].zona2 = "b"
    for x in (0.150, -0.150):
        j += fecha_com(al, np.linspace(1.92, 2.26, 5), "m", x, 0.0135, classe="metal")
    for q in beiras(m):  # canhão da manga
        if abs(q[:, 0].mean()) > 0.5:
            s = "L" if q[:, 0].mean() > 0 else "R"
            j.append(Peca(canelado(q, J[f"lowerarm01.{s}"] - J[f"wrist.{s}"], 0.115, 1.22, 0.012, 48, 5), "f", trama="tela", dobra=0.3, beira=galao, zona2="b", teto=800))
    b, bt = camisa("h", manga=1.98, barra_=1.82, folga=0.018, sobra=0.06, gola=(2.42, 2.55), v=0.16)
    ab = Alvo(bt)
    b += punhos(copia(b[0].obj), "h", 0.050, 1.05, 0.016, "tela") + colarinho(copia(b[0].obj), "h", 0.05, 0.02, 0.06, 0.05)
    b = por_baixo(b, j)
    for q in b:  # nas costas a casaca cobre tudo
        recorta(q.obj, lambda x: np.where(x[:, 2] < 2.56, x[:, 1] - 0.03, -1.0) * (np.abs(x[:, 0]) < 0.3))
    f = cinta(ab, "e", None, 1.84, 0.120, "cima", fivela_=False, classe="pano", grossa=0.018) + laco(ab, 0.150, 1.82, "e", 0.075, "cima", None, 0.36) + correia(ab, (0.75, 1.90), (-0.60, 2.38), "d", 0.055, metal="m")
    c, _ = calca("c", (0.012, 0.034, 0.038, 0.014), 1.98, 1.90, 0.10, "sarja")
    return j + b + f + c + bota("d", "s", 0.78, vira=(0.13, "d"), salto=0.030, fivelas=(0.30,), larga=1.6)


@peca("roupa-druida", {"a": ("Manto", "#5a5a34"), "b": ("Bordado", "#c9b070"), "l": ("Folhas", "#4f8a3c"), "k": ("Folhas claras", "#9dbf4a"), "d": ("Casca e cipó", "#5a3f28"), "c": ("Calça", "#4a4232"), "g": ("Âmbar", "#ffb040"), "s": ("Sola", SOLA_), "m": ("Metal", "#a87f3a")}, cano=0.50, **BARRA(1.98), cos=1.80, **SOBRE)
def druida():
    o = corpo_pano(0.032, 1.78, 1.90, 1, 3)
    recorta(o, decote(2.42, 2.55, 0.165, 0.05))
    cai(o, 0.10, 22, 0.022)
    sino(o, 0.08, 1.15, 0.07)
    divide(o, 1)
    al = Alvo(so_tronco(o))
    p = [Peca(o, "a", trama="tela", zona2="b", beira=[(0.010, 0.022, 0, 1)], teto=8000)]
    p += saia(al, 1.83, 0.34, 0.14, 16, 7, 6, 0.024, vao=0.22, zona="a", corte=rasgado(0.90, 0.10, 6), beira=[(0, 0.005, -0.3)], estampa=lambda q, n, t: _folhagem(q), zona2="b")
    P, N, F = nos_ombros(al, (0.12, 0.155, 0.19, 0.225, 0.26), (20, 24, 28, 30, 32))
    for i, z in ((0, "l"), (1, "k")):
        s = np.arange(len(P)) % 3 == 1 if i else np.arange(len(P)) % 3 != 1
        p.append(serie(P[s] + N[s] * 0.016, N[s], F[s], 0.135, 0.062, z, levanta=0.42, forma={"curva_": -0.25, "cava": 0.35}, treme=0.22, semente=4 + i))
    p += _cipo(al, "d") + medalhao(al, 0, 2.30, 0.040, "m", "g")
    P, N = pontos_em_volta(al, 1.83, 26)
    p.append(serie(P + N * 0.02, N, (0, 0, -1), 0.12, 0.05, "l", levanta=0.30, forma={"curva_": -0.2, "cava": 0.35}, treme=0.25, pesos="root"))
    for s in (1, -1):
        p += membro("antebraco", s, espelho([(0, 0.25), (1.4, 0.30), (1.5, 0.92), (0.4, 1.02), (0, 0.94)]), "d", "couro", off=0.022, esp=0.016, passo=0.014, trama="madeira")
    c, _ = calca("c", (0.012, 0.020, 0.022, 0.018), 1.98, 1.84, 0.07, "tela")
    return p + c + bota("d", "s", 0.50, fivelas=(0.36,), trama="madeira")


def _folhagem(q, n=90, semente=7):
    """Ramos bordados que sobem da barra."""
    r = np.random.default_rng(semente)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.40
    out = np.zeros(len(q))
    for a0 in np.linspace(-1.2, 1.2, 14):
        h = r.uniform(0.35, 0.75)
        eixo = a0 + 0.035 * np.sin((q[:, 2] - 0.3) * 16 + a0 * 5)
        alto = (q[:, 2] - 0.36) / h
        ok = (alto > 0) & (alto < 1)
        out = np.maximum(out, ok * passo(0.0045, 0.0025, np.abs(a - eixo)))
        for k in range(9):
            z0 = 0.36 + h * (k + 0.5) / 9
            s = 1 if k % 2 else -1
            u, v = (a - a0 - 0.035 * math.sin((z0 - 0.3) * 16 + a0 * 5)) * s, q[:, 2] - z0
            x, y = u * 0.8 + v * 0.6, -u * 0.6 + v * 0.8
            tam = 0.040 * (1 - 0.45 * k / 9)
            out = np.maximum(out, passo(1.0, 0.85, ((x - tam) / tam) ** 2 + (y / (tam * 0.38)) ** 2))
    return out


def _cipo(alvo, zona="d", parte="cima"):
    out = []
    for f, z0, z1, g in ((0.0, 1.80, 2.40, 1.1), (2.1, 1.84, 2.30, -1.3)):
        P, N = [], []
        for t in np.linspace(0, 1, 60):
            a = f + g * t * 2 * math.pi * 0.62
            q, n = pontos_em_volta(alvo, z0 + (z1 - z0) * t + 0.02 * math.sin(t * 20), 1, a, a + 1e-3)
            if len(q):
                P.append(q[0])
                N.append(n[0])
        out.append(tubo(suaviza(np.array(P) + np.array(N) * 0.014, 5), 0.0095, 6))
    return [Peca(junta(out), zona, "couro", parte, "madeira", 0, teto=1600, nitidez=0.4)]


if __name__ == "__main__":
    roda(sys.argv[1:])
