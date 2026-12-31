"""Lobo, raposa e o vira-lata: o mesmo desenho de corpo, com medidas, pelo e cores de cada um.

Uso: python caninos.py [nomes]
"""

from bicho import *  # noqa: F403


def quatro_patas(b, m):
    """O esqueleto de quem anda em quatro patas. `m`: onde fica cada junta, do lado esquerdo."""
    b.osso("raiz", None, m["raiz"])
    b.osso("bacia", "raiz", m["bacia"])
    b.osso("peito", "raiz", m["peito"])
    pai = "peito"
    for i, p in enumerate(m["pescoco"]):
        b.osso(f"pescoco{i + 1}", pai, p)
        pai = f"pescoco{i + 1}"
    b.osso("cabeca", pai, m["cabeca"])
    b.osso("mandibula", "cabeca", m["mandibula"])
    b.osso("focinho", "cabeca", m["focinho"])
    b.osso("olho.L", "cabeca", m["olho"])
    b.osso("orelha.L", "cabeca", m["orelha"])
    pai = "bacia"
    for i, p in enumerate(m["rabo"]):
        b.osso(f"rabo{i + 1}", pai, p)
        pai = f"rabo{i + 1}"
    for nomes, pai, juntas in ((("ombro.L", "cotovelo.L", "pulso.L", "pata.L"), "peito", m["braco"]), (("quadril.L", "joelho.L", "jarrete.L", "pe.L"), "bacia", m["perna"])):
        for n, p in zip(nomes, juntas):
            b.osso(n, pai, p)
            pai = n


def pata(b, osso, c, larg=0.055, comp=0.085, alto=0.045, dedos=4, pelo=(0.02, 0.6), garra=0.030, zona="k"):
    """Almofada, dedos e unhas."""
    e = b.e
    c = V(*c)
    e.bola(osso, c, (larg, comp, alto), parte="pata", k=0.03, pelo=pelo, rumo=(0, 1, -0.3))
    for i in range(dedos):
        a = (i - (dedos - 1) / 2) / max(dedos - 1, 1)
        q = c + V(a * larg * 1.55, comp * (0.92 - 0.55 * abs(a)), -alto * 0.22)
        e.bola(osso, q, (larg * 0.40, comp * 0.42, alto * 0.72), parte="pata", k=0.012, pelo=pelo, rumo=(0, 1, -0.3))
        if garra:
            p = q + V(a * 0.012, comp * 0.34, alto * 0.02)
            b.poe(tubo(curva([p, p + V(0, garra * 0.7, 0.002), p + V(0, garra * 1.15, -garra * 0.55)], 6), np.linspace(1, 0.06, 6) * larg * 0.17, 6), "osso", zona, osso)


def pernas(b, m, r):
    """`r`: raios de cada trecho, de cima para baixo."""
    e = b.e
    o, c, p, t = (V(*x) for x in m["braco"])
    pelo_c, pelo_b = r.get("pelo", ((0.05, 0.75), (0.026, 0.8)))
    e.cone("ombro.L", V(*r["escapula"]), o + V(0.008, 0.02, -0.02), r["ombro"][0] * 0.95, r["ombro"][0], k=0.07, chato=((1, 0, 0), 0.72), pelo=pelo_c, rumo=(0, -0.5, -1))
    e.cone("ombro.L", o, c, r["ombro"][0], r["ombro"][1], k=0.05, chato=((1, 0, 0), 0.8), pelo=pelo_c, rumo=(0, -0.4, -1))
    e.cone("cotovelo.L", c, p, r["ombro"][1] * 0.94, r["pulso"], k=0.03, pelo=pelo_b, rumo=(0, -0.2, -1))
    e.bola("cotovelo.L", c + V(0, -0.022, 0.006), 0.036 * r.get("no", 1), k=0.03, pelo=pelo_b)
    e.cone("pulso.L", p, t + V(0, -0.005, 0.03), r["pulso"] * 1.02, r["pulso"] * 0.96, k=0.02, pelo=pelo_b, rumo=(0, 0, -1))
    q, j, h, t = (V(*x) for x in m["perna"])
    e.cone("quadril.L", q, j, r["coxa"][0], r["coxa"][1], k=0.07, chato=((1, 0, 0), 0.72), pelo=pelo_c, rumo=(0, -0.7, -1))
    e.cone("joelho.L", j, h, r["coxa"][1] * 0.95, r["jarrete"], k=0.035, chato=((1, 0, 0), 0.8), pelo=pelo_b, rumo=(0, -0.7, -1))
    e.bola("joelho.L", h + V(0, -0.012, 0.018), (0.022 * r.get("no", 1), 0.030 * r.get("no", 1), 0.034 * r.get("no", 1)), k=0.03, pelo=pelo_b)
    e.cone("jarrete.L", h, t + V(0, 0.0, 0.03), r["jarrete"], r["jarrete"] * 0.98, k=0.02, pelo=pelo_b, rumo=(0, 0, -1))


def coleira_de_tufos(b, linhas, comp, raio, parte="juba", n=9, cai=0.6, semente=3, pelo=(0.040, 0.6)):
    """Mechas em volta do pescoço. `linhas`: (osso, centro, raio, inclinação do anel, de que ângulo a que ângulo, tamanho)."""
    rnd = np.random.default_rng(semente)
    for i, (osso, c, r, tomba, a0, a1, s) in enumerate(linhas):
        c = V(*c)
        for k in range(n):
            a = mistura(a0, a1, (k + 0.5 * (i % 2)) / max(n - 0.5, 1))
            # 0 embaixo, pi em cima; só um lado, o outro sai sozinho
            fora = V(math.sin(a), math.cos(a) * math.sin(tomba), -math.cos(a) * math.cos(tomba))
            base = c + fora * np.asarray(r) * V(1, 1, 1)
            rumo = fora * 0.55 + V(0, -0.45 * math.sin(a / 1.2), -0.9 * (0.4 + 0.6 * math.cos(a / 2)))
            z = s * rnd.uniform(0.82, 1.18)
            for lado in (1,):
                e = b.e.v
                antes = len(e)
                b.e.tufo(osso, base - fora * raio * 0.3, rumo, comp * z, raio * rnd.uniform(0.80, 1.1), cai=cai, parte=parte, pelo=pelo)
                for v in e[antes:]:
                    v.dois = abs(base[0]) > 0.012


def canino(b, *, m, tronco, r, cabeca, rabo, tufos, orelha):
    e = b.e
    quatro_patas(b, m)
    lombo, macio = b.pelo, (b.pelo[0] * 0.9, 0.55)
    # tronco: caixa do peito funda, cintura fina, garupa
    e.bola("peito", tronco["peito"][0], tronco["peito"][1], parte="tronco", k=0.08, pelo=lombo, rumo=(0, -1, -0.35))
    for (o1, p1, r1), (o2, p2, r2) in zip(tronco["dorso"], tronco["dorso"][1:]):
        e.cone(o1, p1, p2, r1, r2, parte="tronco", k=0.08, pelo=lombo, rumo=(0, -1, -0.25))
    for (o1, p1, r1), (o2, p2, r2) in zip(tronco["ventre"], tronco["ventre"][1:]):
        e.cone(o1, p1, p2, r1, r2, parte="ventre", k=0.08, pelo=macio, rumo=(0, -1, -0.5))
    e.bola("bacia", tronco["garupa"][0], tronco["garupa"][1], parte="tronco", k=0.08, pelo=lombo, rumo=(0, -1, -0.6))
    pernas(b, m, r)
    pata(b, "pata.L", tuple(V(*m["braco"][3]) + V(0, 0.030, -0.015)), **r.get("pe", {}))
    pata(b, "pe.L", tuple(V(*m["perna"][3]) + V(0, 0.030, -0.015)), **{**r.get("pe", {}), **r.get("pe_tras", {})})
    pes = [m["peito"], *m["pescoco"], m["cabeca"]]
    for i in range(len(pes) - 1):
        e.cone("peito" if i == 0 else f"pescoco{i}", pes[i], pes[i + 1], tronco["pescoco"][i], tronco["pescoco"][i + 1], parte="pescoco", k=0.07, pelo=(b.pelo[0] * 1.3, 0.6), rumo=(0, -0.8, -0.8))
    cabeca(b)
    orelha(b)
    # rabo
    pts = [V(*m["bacia"]) * 0 + V(*p) for p in rabo["pts"]]
    n = len(m["rabo"])
    for i in range(len(pts) - 1):
        k = min(int(i * n / (len(pts) - 1)), n - 1)
        e.cone(f"rabo{k + 1}", pts[i], pts[i + 1], rabo["raios"][i], rabo["raios"][i + 1], parte="rabo", k=0.03, pelo=rabo.get("pelo", (0.09, 0.6)))
    tufos(b)


def lobo_medidas():
    return dict(
        raiz=(0, -0.10, 0.88), bacia=(0, -0.40, 0.90), peito=(0, 0.14, 0.90),
        pescoco=[(0, 0.38, 0.98), (0, 0.52, 1.14)], cabeca=(0, 0.62, 1.30), mandibula=(0, 0.715, 1.235), focinho=(0, 0.775, 1.285),
        olho=(0.062, 0.768, 1.352), orelha=(0.078, 0.63, 1.415),
        rabo=[(0, -0.62, 0.93), (0, -0.80, 0.85), (0, -0.96, 0.70), (0, -1.07, 0.52)],
        braco=[(0.125, 0.345, 0.77), (0.135, 0.225, 0.545), (0.130, 0.300, 0.245), (0.130, 0.330, 0.060)],
        perna=[(0.105, -0.44, 0.82), (0.150, -0.325, 0.545), (0.135, -0.635, 0.305), (0.135, -0.580, 0.060)],
    )  # fmt: skip


def cabeca_de_lobo(b):
    e = b.e
    curto = (0.020, 0.75)
    e.bola("cabeca", (0, 0.660, 1.350), (0.122, 0.125, 0.102), parte="cabeca", k=0.05, pelo=(0.032, 0.7), rumo=(0, -1, 0.1))
    e.bola("cabeca", (0, 0.728, 1.372), (0.082, 0.078, 0.052), parte="testa", k=0.04, pelo=curto, rumo=(0, -1, 0.35))
    par(e.bola("cabeca", (0.086, 0.672, 1.290), (0.060, 0.085, 0.074), parte="bochecha", k=0.045, pelo=(0.045, 0.6), rumo=(0.5, -1, -0.45)))
    # sobrancelha: dá o olhar
    par(e.cone("cabeca", (0.026, 0.800, 1.374), (0.104, 0.735, 1.402), 0.017, 0.019, parte="testa", k=0.028, pelo=curto, rumo=(0.3, -1, 0.4)))
    # focinho: ponte reta, lados cheios
    e.cone("focinho", (0, 0.760, 1.292), (0, 0.985, 1.262), 0.063, 0.036, parte="focinho", k=0.040, chato=((0, 0, 1), 0.84), pelo=(0.012, 0.8), rumo=(0, -1, 0.1))
    e.cone("focinho", (0, 0.790, 1.327), (0, 0.985, 1.284), 0.027, 0.022, parte="ponte", k=0.030, pelo=(0.010, 0.8), rumo=(0, -1, 0.2))
    par(e.cone("focinho", (0.032, 0.800, 1.272), (0.018, 0.972, 1.250), 0.034, 0.024, parte="focinho", k=0.025, pelo=(0.012, 0.8), rumo=(0.2, -1, -0.2)))
    boca_de_cacador(b, (0, 1.012, 1.288), (0, 0.700, 1.236), (0, 0.942, 1.220), largo=1.22)
    b.olho("olho.L", (0.047, 0.750, 1.352), 0.066, (0.66, 0.75, 0.06), 0.040, 0.0245, tomba=0.34, cima=0.10, iris=1.05, pupila=0.95, grossa=0.0036)


def par(v):
    """O volume também vai do outro lado, com o mesmo osso."""
    v.dois = True
    return v


def boca_de_cacador(b, nariz, junta_, queixo, s=1.0, presa=1.0, zona="k", largo=1.0):
    """Nariz, mandíbula à parte, língua e dentes. A boca abre de verdade."""
    n, j, q0 = V(*nariz), V(*junta_), V(*queixo)
    q = b.pele("mandibula", 700, 0.010)
    q.cone("mandibula", j, q0, 0.048 * s, 0.025 * s, parte="queixo", k=0.03, chato=((0, 0, 1), 0.70), pelo=(0.014, 0.7), rumo=(0, -1, -0.3))
    b.poe(globo(n, V(0.029, 0.025, 0.020) * s * largo, 16, 10), "placa", zona, "focinho", sombra=0.2)
    b.poe(globo(n + V(0.0115, 0.020, -0.005) * s * largo, V(0.0072, 0.006, 0.0062) * s * largo, 10, 6), "placa", zona, "focinho", tom=0.35, par=True)
    meio = (j + q0) / 2
    longe = np.linalg.norm(q0 - j)
    b.poe(globo(meio + V(0, 0, 0.012 * s), (0.030 * s, longe * 0.42, 0.010 * s), 14, 8), "placa", "r", "mandibula", tom=1.25, sombra=0.0)
    b.poe(globo(meio + V(0, 0.02, 0.022 * s), (0.034 * s, longe * 0.44, 0.008 * s), 14, 8), "placa", "r", "focinho", tom=0.45, sombra=0.0)
    for x, f, h in ((0.022, 0.0, 0.030 * presa), (0.030, -0.045, 0.014), (0.034, -0.075, 0.014)):
        p = V(x * s, q0[1] + f * s, q0[2] + 0.030 * s)
        b.poe(tubo([p, p + V(0, 0.003, -h * 0.6) * s, p + V(0, -0.002, -h) * s], V(0.0068, 0.0048, 0.0008) * s, 6), "osso", "d", "focinho", par=True, sombra=0.0)
    for x, f, h in ((0.019, -0.016, 0.024 * presa), (0.028, -0.060, 0.011)):
        p = V(x * s, q0[1] + f * s, q0[2] + 0.016 * s)
        b.poe(tubo([p, p + V(0, 0.002, h * 0.6) * s, p + V(0, 0, h) * s], V(0.0060, 0.0040, 0.0008) * s, 6), "osso", "d", "mandibula", par=True, sombra=0.0)


def orelha_de_lobo(b, base=(0.090, 0.612, 1.405), ponta=(0.152, 0.590, 1.632), larg=0.064, frente=(0.30, 0.94, 0.06), fundo=0.026, pelo=(0.020, 0.8), dentro=3):
    e = b.e
    base, ponta, frente = V(*base), V(*ponta), un(V(*frente))
    sobe = un(ponta - base)
    alto = np.linalg.norm(ponta - base)
    e.cone("orelha.L", base, ponta, larg, 0.007, parte="orelha", k=0.022, chato=(frente, 0.40), pelo=pelo, rumo=sobe)
    if fundo:
        e.cone("orelha.L", base + frente * fundo + sobe * alto * 0.12, ponta + frente * fundo * 0.45 - sobe * alto * 0.20, larg * 0.62, 0.007, k=0.012, chato=(frente, 0.55), corta=True)
    lado = un(np.cross(frente, sobe))
    for i in range(dentro):
        a = (i - (dentro - 1) / 2) / max(dentro - 1, 1)
        e.tufo("orelha.L", base + frente * (fundo or larg * 0.3) * 0.5 + lado * a * larg * 0.8 + sobe * 0.02, sobe + lado * a * 0.5 + frente * 0.3, alto * (0.36 - 0.1 * abs(a)), larg * 0.15, k=0.012, parte="ouvido", pelo=(0.025, 0.6))


def tufos_de_lobo(b, s=1.0):
    e = b.e
    pi = math.pi
    coleira_de_tufos(
        b,
        [
            ("pescoco2", (0, 0.575, 1.235), (0.100, 0.10, 0.100), 0.75, 0.0, pi * 0.92, 0.85),
            ("pescoco2", (0, 0.515, 1.145), (0.125, 0.12, 0.120), 0.80, 0.0, pi * 0.95, 1.0),
            ("pescoco1", (0, 0.445, 1.045), (0.145, 0.14, 0.140), 0.85, 0.0, pi * 0.95, 1.1),
            ("pescoco1", (0, 0.375, 0.945), (0.150, 0.16, 0.150), 0.90, 0.0, pi * 0.90, 1.1),
            ("peito", (0, 0.320, 0.840), (0.140, 0.18, 0.140), 1.00, 0.0, pi * 0.55, 1.0),
        ],
        0.155 * s,
        0.036,
        n=8,
    )
    # bochecha
    for k, (y, z, c) in enumerate(((0.665, 1.335, 0.075), (0.660, 1.290, 0.095), (0.670, 1.245, 0.085))):
        for v in (antes := len(e.v), e.tufo("cabeca", (0.092, y, z), (0.75, -0.75, -0.55 + 0.12 * k), c * s, 0.022, cai=0.4, parte="bochecha", pelo=(0.045, 0.6)))[:0]:
            pass
        for v in e.v[antes:]:
            v.dois = True
    # atrás da coxa, cotovelo e dorso
    for y, z, c in ((-0.565, 0.72, 0.085), (-0.545, 0.62, 0.080), (-0.505, 0.54, 0.065)):
        e.tufo("quadril.L", (0.125, y, z), (0.10, -0.75, -0.8), c * s, 0.030, cai=0.3, parte="coxa", pelo=(0.05, 0.6))
    e.tufo("ombro.L", (0.135, 0.180, 0.600), (0.10, -0.85, -0.55), 0.070 * s, 0.024, cai=0.3, parte="ombro", pelo=(0.045, 0.6))
    rnd = np.random.default_rng(5)
    for i in range(7):
        y = 0.26 - i * 0.125
        e.tufo("peito" if y > -0.1 else "bacia", (rnd.uniform(-0.01, 0.01), y, 1.035 - 0.02 * (i > 3)), (rnd.uniform(-0.15, 0.15), -1, 0.32), 0.10 * s, 0.026, cai=0.3, parte="tronco", pelo=(0.06, 0.6))


def tufos_no_rabo(b, pts, raios, comp, n=5, raio=0.030, semente=2, parte="rabo", ossos=4, pelo=(0.07, 0.6)):
    """Mechas em volta de uma linha, apontando para a ponta."""
    rnd = np.random.default_rng(semente)
    c = curva([*map(tuple, pts)], 26)
    rr = np.interp(np.linspace(0, 1, 26), np.linspace(0, 1, len(raios)), raios)
    for i in range(2, 25, 3):
        t = un(c[min(i + 1, 25)] - c[i - 1])
        x = un(np.cross(t, (1, 0.01, 0)))
        y = np.cross(t, x)
        for k in range(n):
            a = 2 * math.pi * (k + 0.5 * (i % 2)) / n + rnd.uniform(-0.15, 0.15)
            fora = math.cos(a) * x + math.sin(a) * y
            b.e.tufo(f"rabo{min(int(i / 26 * ossos), ossos - 1) + 1}", c[i] + fora * rr[i] * 0.72, t * 0.9 + fora * 0.52, comp * rnd.uniform(0.85, 1.15), raio, cai=0.15, parte=parte, pelo=pelo)


@criatura("lobo")
def lobo():
    b = Bicho("lobo", "quatro", malha=0.0115, teto=12500, pelo=(0.055, 0.65))
    b.zona(a=("Pelagem", "#93a8c9"), b=("Manto", "#3d4d78"), c=("Peito e patas", "#f3f6ff"), o=("Olhos", "#ffc23a"), k=("Focinho e unhas", "#2a2b38"), d=("Dentes", "#fffaf0"), r=("Boca", "#c2525c"))
    m = lobo_medidas()
    rabo = [(0, -0.60, 0.935), (0, -0.74, 0.900), (0, -0.89, 0.790), (0, -1.02, 0.620), (0, -1.10, 0.440), (0, -1.13, 0.300)]
    canino(
        b,
        m=m,
        tronco=dict(
            peito=((0, 0.215, 0.790), (0.172, 0.285, 0.245)),
            dorso=[("peito", (0, 0.30, 0.945), 0.122), ("peito", (0, 0.05, 0.945), 0.112), ("bacia", (0, -0.20, 0.935), 0.108), ("bacia", (0, -0.45, 0.925), 0.115)],
            ventre=[("peito", (0, 0.12, 0.735), 0.140), ("raiz", (0, -0.12, 0.795), 0.112), ("bacia", (0, -0.34, 0.845), 0.095)],
            garupa=((0, -0.465, 0.850), (0.145, 0.185, 0.160)),
            pescoco=[0.150, 0.138, 0.118, 0.095],
        ),
        r=dict(escapula=(0.090, 0.270, 0.960), ombro=(0.088, 0.056), pulso=0.035, coxa=(0.130, 0.066), jarrete=0.034, pe=dict(larg=0.056, comp=0.082, alto=0.044)),
        cabeca=cabeca_de_lobo,
        orelha=orelha_de_lobo,
        rabo=dict(pts=rabo, raios=[0.045, 0.064, 0.080, 0.082, 0.056, 0.008], pelo=(0.085, 0.55)),
        tufos=lambda b: (tufos_de_lobo(b), tufos_no_rabo(b, rabo, [0.045, 0.064, 0.080, 0.082, 0.056, 0.02], 0.150)),
    )

    def pinta(p, n, q, nome):
        x, y, z = p.T
        cima = passo(-0.1, 0.75, n[:, 2])
        tronco = q("tronco", "ombro", "quadril", "escapula", "coxa")
        manto = tronco * passo(0.80, 0.97, z) * passo(-0.2, 0.55, n[:, 2])
        manto = np.maximum(manto, q("juba", "pescoco") * passo(0.10, 0.55, n[:, 2] - 0.35 * n[:, 1]) * passo(0.95, 1.10, z + y * 0.0))
        manto = np.maximum(manto, q("rabo") * np.maximum(passo(0.10, 0.65, n[:, 2]), passo(0.50, 0.36, z)))
        manto = np.maximum(manto, q("testa", "cabeca") * passo(-0.10, 0.35, n[:, 2] - 0.2 * n[:, 1]))
        manto = np.maximum(manto, q("ponte", "focinho") * passo(0.45, 0.85, n[:, 2]) * passo(0.99, 0.90, y))
        manto = np.maximum(manto, q("orelha") * np.maximum(passo(0.2, -0.3, n[:, 1]), passo(1.55, 1.61, z)))
        branco = q("ventre") * passo(0.2, -0.4, n[:, 2])
        branco = np.maximum(branco, q("juba", "pescoco", "tronco") * passo(0.05, -0.50, n[:, 2] - n[:, 1] * 0.55))
        branco = np.maximum(branco, passo(0.34, 0.20, z) * q("cotovelo", "pulso", "joelho", "jarrete", "pata"))
        branco = np.maximum(branco, q("focinho", "queixo") * passo(0.35, -0.10, n[:, 2]))
        branco = np.maximum(branco, q("bochecha") * passo(1.350, 1.315, z))
        branco = np.maximum(branco, q("ouvido"))
        # pinta clara acima dos olhos
        branco = np.maximum(branco, np.exp(-(((np.abs(x) - 0.062) / 0.024) ** 2 + ((z - 1.402) / 0.015) ** 2)) * passo(0.70, 0.74, y))
        manto = manto * (1 - branco)
        tom = 1.0 + 0.06 * np.sin(p @ V(31, 17, 23)) * np.sin(p @ V(-19, 37, 11))
        return tom, manto, branco

    b.grava(pinta, filhote=FILHOTE, sela=dict(osso="peito", at=[0, 1.045, 0.0], larg=0.17))


#: Quanto cada osso muda no filhote: tamanho (lado, frente, alto) e comprimento até o próximo.
FILHOTE = {
    "cabeca": [1.42, 1.36, 1.42, 1.40],
    "focinho": [1.34, 0.72, 1.30, 1.0],
    "mandibula": [1.30, 0.80, 1.25, 1.0],
    "olho": [1.85, 1.50, 2.05, 1.0],
    "orelha": [1.35, 1.20, 1.00, 1.0],
    "pescoco": [1.06, 0.92, 0.95, 0.62],
    "peito": [1.02, 0.80, 0.90, 0.74],
    "raiz": [1.06, 0.78, 0.92, 0.72],
    "bacia": [1.05, 0.80, 0.92, 0.74],
    "ombro": [1.08, 1.05, 0.70, 0.66],
    "cotovelo": [1.22, 1.22, 0.70, 0.64],
    "pulso": [1.30, 1.30, 0.80, 0.80],
    "pata": [1.30, 1.18, 1.20, 1.0],
    "quadril": [1.05, 1.00, 0.72, 0.66],
    "joelho": [1.20, 1.10, 0.70, 0.62],
    "jarrete": [1.32, 1.32, 0.72, 0.70],
    "pe": [1.30, 1.18, 1.20, 1.0],
    "rabo": [0.80, 0.80, 0.80, 0.66],
}

def cabeca_de_raposa(b):
    e = b.e
    curto = (0.018, 0.75)
    e.bola("cabeca", (0, 0.655, 1.345), (0.118, 0.118, 0.096), parte="cabeca", k=0.05, pelo=(0.028, 0.7), rumo=(0, -1, 0.1))
    e.bola("cabeca", (0, 0.720, 1.362), (0.080, 0.075, 0.050), parte="testa", k=0.04, pelo=curto, rumo=(0, -1, 0.35))
    par(e.bola("cabeca", (0.090, 0.660, 1.292), (0.062, 0.080, 0.066), parte="bochecha", k=0.045, pelo=(0.050, 0.6), rumo=(0.8, -1, -0.35)))
    par(e.cone("cabeca", (0.026, 0.788, 1.362), (0.100, 0.722, 1.392), 0.015, 0.017, parte="testa", k=0.028, pelo=curto, rumo=(0.3, -1, 0.4)))
    e.cone("focinho", (0, 0.750, 1.290), (0, 1.000, 1.248), 0.054, 0.024, parte="focinho", k=0.040, chato=((0, 0, 1), 0.86), pelo=(0.010, 0.8), rumo=(0, -1, 0.1))
    e.cone("focinho", (0, 0.780, 1.320), (0, 1.000, 1.262), 0.024, 0.016, parte="ponte", k=0.030, pelo=(0.010, 0.8), rumo=(0, -1, 0.2))
    boca_de_cacador(b, (0, 1.006, 1.266), (0, 0.690, 1.238), (0, 0.955, 1.216), s=0.86)
    b.olho("olho.L", (0.047, 0.742, 1.342), 0.064, (0.66, 0.75, 0.04), 0.041, 0.0245, tomba=0.40, cima=0.10, iris=1.02, pupila=0.62, grossa=0.0036)


@criatura("raposa")
def raposa():
    b = Bicho("raposa", "quatro", malha=0.0115, teto=13500, pelo=(0.045, 0.65))
    b.zona(a=("Pelagem", "#e0621f"), b=("Meias e orelhas", "#2c2024"), c=("Peito e máscara", "#fff3e2"), o=("Olhos", "#ffb12e"), k=("Focinho e unhas", "#1f1a20"), d=("Dentes", "#fffaf0"), r=("Boca", "#c2525c"), f=("Brasa", "#ffa526"))
    m = lobo_medidas()
    m |= dict(
        braco=[(0.105, 0.330, 0.760), (0.115, 0.220, 0.540), (0.110, 0.290, 0.245), (0.110, 0.318, 0.055)],
        perna=[(0.092, -0.43, 0.810), (0.130, -0.320, 0.540), (0.115, -0.615, 0.300), (0.115, -0.560, 0.055)],
    )
    rabo = [(0, -0.58, 0.930), (0, -0.74, 0.960), (0, -0.92, 1.020), (0, -1.10, 1.130), (0, -1.24, 1.290), (0, -1.30, 1.480)]
    b.osso("rabo1.L", "bacia", (0.045, -0.600, 0.920))
    canino(
        b,
        m=m | dict(rabo=[(0, -0.62, 0.94), (0, -0.84, 0.99), (0, -1.05, 1.10), (0, -1.21, 1.27)]),
        tronco=dict(
            peito=((0, 0.205, 0.790), (0.142, 0.265, 0.215)),
            dorso=[("peito", (0, 0.29, 0.940), 0.104), ("peito", (0, 0.05, 0.935), 0.098), ("bacia", (0, -0.20, 0.925), 0.094), ("bacia", (0, -0.45, 0.915), 0.100)],
            ventre=[("peito", (0, 0.12, 0.745), 0.112), ("raiz", (0, -0.12, 0.800), 0.094), ("bacia", (0, -0.34, 0.845), 0.082)],
            garupa=((0, -0.455, 0.845), (0.122, 0.170, 0.145)),
            pescoco=[0.126, 0.114, 0.100, 0.088],
        ),
        r=dict(escapula=(0.075, 0.260, 0.945), ombro=(0.074, 0.045), pulso=0.027, coxa=(0.112, 0.054), jarrete=0.026, no=0.8, pe=dict(larg=0.045, comp=0.070, alto=0.038, garra=0.022)),
        cabeca=cabeca_de_raposa,
        orelha=lambda b: orelha_de_lobo(b, base=(0.082, 0.600, 1.395), ponta=(0.150, 0.575, 1.665), larg=0.074),
        rabo=dict(pts=rabo, raios=[0.038, 0.075, 0.115, 0.128, 0.090, 0.010], pelo=(0.095, 0.5)),
        tufos=lambda b: (
            coleira_de_tufos(b, [("pescoco2", (0, 0.560, 1.215), (0.088, 0.09, 0.090), 0.75, 0.0, math.pi * 0.62, 0.8), ("pescoco1", (0, 0.480, 1.100), (0.110, 0.11, 0.105), 0.80, 0.0, math.pi * 0.62, 1.0), ("pescoco1", (0, 0.400, 0.985), (0.120, 0.13, 0.120), 0.85, 0.0, math.pi * 0.55, 1.0), ("peito", (0, 0.335, 0.880), (0.115, 0.15, 0.115), 1.0, 0.0, math.pi * 0.42, 0.9)], 0.125, 0.030, n=7),
            tufos_no_rabo(b, rabo, [0.038, 0.075, 0.115, 0.128, 0.090, 0.03], 0.150, n=6, raio=0.034),
            [par(b.e.cone("cabeca", (0.115, 0.640, z), (0.205, 0.575, z - 0.050), 0.026, 0.004, parte="bochecha", k=0.02, pelo=(0.030, 0.6))) for z in (1.325, 1.285, 1.250)],
        ),
    )
    # duas caudas a mais, que só o adulto tem
    for i, (p, q) in enumerate((((0.045, -0.600, 0.920), (0.200, -0.790, 0.900)), ((0.200, -0.790, 0.900), (0.360, -0.960, 0.960)), ((0.360, -0.960, 0.960), (0.480, -1.080, 1.110)))):
        if i:
            b.osso(f"rabo{i + 1}.L", f"rabo{i}.L", p)
    lado = [(0.030, -0.585, 0.925), (0.130, -0.710, 0.895), (0.250, -0.850, 0.905), (0.370, -0.970, 0.970), (0.470, -1.070, 1.100), (0.510, -1.120, 1.260)]
    r = [0.032, 0.062, 0.095, 0.104, 0.074, 0.008]
    for i in range(5):
        e = b.e.cone(f"rabo{min(i // 2 + 1, 3)}.L", lado[i], lado[i + 1], r[i], r[i + 1], parte="rabo", k=0.02, pelo=(0.090, 0.5))
    rnd = np.random.default_rng(9)
    c = curva(lado, 22)
    for i in range(4, 21, 3):
        t = un(c[i + 1] - c[i - 1])
        x = un(np.cross(t, (0, 0, 1)))
        y = np.cross(t, x)
        for k in range(5):
            a = 2 * math.pi * (k + 0.5 * (i % 2)) / 5
            f = math.cos(a) * x + math.sin(a) * y
            b.e.tufo(f"rabo{min(i // 8 + 1, 3)}.L", c[i] + f * np.interp(i / 21, np.linspace(0, 1, 6), r) * 0.72, t * 0.9 + f * 0.5, 0.125 * rnd.uniform(0.85, 1.15), 0.028, cai=0.1, parte="rabo", pelo=(0.065, 0.6))
    def pinta(p, n, q, nome):
        x, y, z = p.T
        perna = q.osso("cotovelo", "pulso", "pata", "jarrete", "pe")
        manto = perna * passo(0.44, 0.34, z)
        manto = np.maximum(manto, q("orelha") * np.maximum(passo(0.1, -0.35, n[:, 1]) * passo(1.46, 1.54, z), passo(1.60, 1.64, z)))
        branco = q("ventre") * passo(0.1, -0.5, n[:, 2])
        branco = np.maximum(branco, q("juba", "pescoco", "tronco") * passo(0.05, -0.45, n[:, 2] - n[:, 1] * 0.60))
        branco = np.maximum(branco, q("focinho", "queixo", "bochecha", "palpebra") * passo(1.325, 1.285, z))
        branco = np.maximum(branco, q("ouvido"))
        # a ponta da cauda, clara
        d = np.minimum(np.linalg.norm(p - V(*rabo[5]), axis=1), np.linalg.norm(p * V(1, 1, 1) - V(*lado[5]), axis=1))
        d = np.minimum(d, np.linalg.norm(p - V(*lado[5]) * ESPELHO, axis=1))
        ponta = passo(0.34, 0.20, d) * q("rabo")
        branco = np.maximum(branco, ponta)
        tom = 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)) - 0.10 * q("tronco") * passo(0.5, 1.0, n[:, 2])
        # a brasa: a ponta acende sozinha
        tom = np.maximum(tom, mistura(1.0, 1.22, passo(0.42, 0.28, d)) * passo(0.5, 0.9, q("rabo")))
        return tom, manto * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE | {"rabo": [0.85, 0.85, 0.85, 0.70]}, brotam={"rabo1.L": 0.55, "rabo1.R": 0.55})


def cabeca_de_vira_lata(b):
    e = b.e
    curto = (0.012, 0.8)
    e.bola("cabeca", (0, 0.655, 1.340), (0.116, 0.120, 0.102), parte="cabeca", k=0.05, pelo=(0.016, 0.8), rumo=(0, -1, 0.1))
    e.bola("cabeca", (0, 0.724, 1.365), (0.082, 0.074, 0.056), parte="testa", k=0.04, pelo=curto, rumo=(0, -1, 0.35))
    par(e.bola("cabeca", (0.070, 0.680, 1.288), (0.052, 0.082, 0.064), parte="bochecha", k=0.045, pelo=(0.014, 0.8), rumo=(0.3, -1, -0.35)))
    e.cone("focinho", (0, 0.760, 1.290), (0, 0.940, 1.262), 0.064, 0.043, parte="focinho", k=0.040, chato=((0, 0, 1), 0.88), pelo=(0.009, 0.8), rumo=(0, -1, 0.1))
    par(e.cone("focinho", (0.030, 0.800, 1.268), (0.022, 0.935, 1.246), 0.036, 0.029, parte="focinho", k=0.025, pelo=(0.009, 0.8), rumo=(0.2, -1, -0.2)))
    boca_de_cacador(b, (0, 0.968, 1.292), (0, 0.700, 1.232), (0, 0.905, 1.212), s=1.08, presa=0.6)
    b.olho("olho.L", (0.046, 0.742, 1.345), 0.064, (0.58, 0.81, 0.04), 0.036, 0.029, tomba=0.10, cima=0.10, iris=1.00, pupila=1.0, grossa=0.0036)
    # sobrancelhas de quem pede comida
    par(e.cone("cabeca", (0.034, 0.794, 1.392), (0.086, 0.752, 1.398), 0.013, 0.013, parte="testa", k=0.025, pelo=curto))


def orelha_caida(b, base, meio, ponta, larg=0.055, grossa=0.35):
    base, meio, ponta = V(*base), V(*meio), V(*ponta)
    b.e.cone("orelha.L", base, meio, larg * 0.80, larg, parte="orelha", k=0.022, chato=((1, 0.35, 0.3), grossa), pelo=(0.014, 0.8), rumo=meio - base)
    b.e.cone("orelha.L", meio, ponta, larg, larg * 0.30, parte="orelha", k=0.012, chato=((1, 0.15, 0.1), grossa * 0.8), pelo=(0.014, 0.8), rumo=ponta - meio)


@criatura("caramelo")
def caramelo():
    b = Bicho("caramelo", "quatro", malha=0.0115, teto=10500, pelo=(0.018, 0.8))
    b.zona(a=("Pelagem", "#d28a3c"), b=("Focinho e costas", "#8a4f20"), c=("Peito e patas", "#fff0da"), o=("Olhos", "#7a4418"), k=("Nariz e unhas", "#241a18"), d=("Dentes", "#fffaf0"), r=("Boca", "#e0707a"), l=("Bandana", "#1f8a5a"), g=("Estampa", "#ffd23f"))
    m = lobo_medidas()
    rabo = [(0, -0.60, 0.955), (0, -0.72, 1.030), (0, -0.78, 1.160), (0, -0.72, 1.280), (0, -0.59, 1.320), (0, -0.49, 1.270)]
    canino(
        b,
        m=m | dict(rabo=[(0, -0.62, 0.95), (0, -0.76, 1.08), (0, -0.76, 1.23), (0, -0.62, 1.32)]),
        tronco=dict(
            peito=((0, 0.205, 0.785), (0.150, 0.270, 0.225)),
            dorso=[("peito", (0, 0.29, 0.945), 0.108), ("peito", (0, 0.05, 0.935), 0.104), ("bacia", (0, -0.20, 0.930), 0.098), ("bacia", (0, -0.45, 0.925), 0.106)],
            ventre=[("peito", (0, 0.12, 0.735), 0.122), ("raiz", (0, -0.12, 0.800), 0.096), ("bacia", (0, -0.34, 0.850), 0.084)],
            garupa=((0, -0.455, 0.850), (0.132, 0.175, 0.150)),
            pescoco=[0.128, 0.110, 0.096, 0.086],
        ),
        r=dict(escapula=(0.080, 0.265, 0.950), ombro=(0.080, 0.048), pulso=0.031, coxa=(0.122, 0.060), jarrete=0.030, pelo=((0.018, 0.8), (0.012, 0.8)), pe=dict(larg=0.050, comp=0.076, alto=0.042, garra=0.018, pelo=(0.009, 0.8))),
        cabeca=cabeca_de_vira_lata,
        orelha=lambda b: orelha_caida(b, (0.092, 0.640, 1.420), (0.158, 0.655, 1.435), (0.182, 0.690, 1.300), larg=0.052),
        rabo=dict(pts=rabo, raios=[0.040, 0.044, 0.046, 0.042, 0.032, 0.010], pelo=(0.034, 0.6)),
        tufos=lambda b: None,
    )
    # bandana no pescoço
    a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    aro = lambda k, dz: np.c_[np.sin(a) * 0.122 * k, 0.505 + np.cos(a) * 0.118 * k * 0.92, 1.150 - np.cos(a) * 0.060 + dz]  # noqa: E731
    co = np.concatenate([aro(1.00, 0.034), aro(1.09, 0.012), aro(1.09, -0.018), aro(1.0, -0.040)])
    n = 40
    tri = [t for r_ in range(3) for i in range(n) for t in ((r_ * n + i, r_ * n + (i + 1) % n, (r_ + 1) * n + i), (r_ * n + (i + 1) % n, (r_ + 1) * n + (i + 1) % n, (r_ + 1) * n + i))]
    b.poe((co, np.array(tri)), "pano", "l", "pescoco1", tom=lambda p: 0.92 + 0.16 * np.sin(p[:, 0] * 70) * 0.5)
    L = 9
    P, T = [], []
    for i in range(L):
        for j in range(L - i):
            u, w = j / (L - 1), i / (L - 1)
            x = (u + w / 2 - 0.5) * 0.250
            P.append((x, 0.628 - 1.9 * x * x - 0.020 * w + 0.022 * math.sin(w * 5), 1.080 - w * 0.215))
    ids = {}
    k = 0
    for i in range(L):
        for j in range(L - i):
            ids[i, j] = k
            k += 1
    for i in range(L - 1):
        for j in range(L - 1 - i):
            T.append((ids[i, j], ids[i, j + 1], ids[i + 1, j]))
            if (i + 1, j + 1) in ids:
                T.append((ids[i, j + 1], ids[i + 1, j + 1], ids[i + 1, j]))
    P = np.array(P)
    T = np.array(T)
    b.duros.append((P, T, "pano", "l", "pescoco1", 1.0, True, 0.4, None))
    for x, z in ((-0.045, 1.040), (0.045, 1.040), (0.0, 0.985), (-0.012, 1.050), (0.0, 0.925)):
        i = np.argmin(np.hypot(P[:, 0] - x, P[:, 2] - z))
        b.poe(globo(P[i] + V(0, 0.003, 0), (0.0105, 0.004, 0.0105), 10, 6), "pano", "g", "pescoco1", sombra=0.2)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("focinho", "queixo", "ponte") * passo(0.80, 0.90, y) * 0.95
        manto = np.maximum(manto, q("orelha") * 0.75)
        manto = np.maximum(manto, q("tronco") * passo(0.4, 0.95, n[:, 2]) * passo(0.90, 1.02, z) * 0.55)
        branco = q("ventre") * passo(0.1, -0.5, n[:, 2]) * 0.9
        branco = np.maximum(branco, q("pescoco", "tronco") * passo(0.10, -0.40, n[:, 2] - n[:, 1] * 0.75) * passo(0.10, 0.05, np.abs(x)))
        branco = np.maximum(branco, q.osso("pata", "pe") * passo(0.14, 0.09, z))
        branco = np.maximum(branco, q("rabo") * passo(0.18, 0.08, np.linalg.norm(p - V(0, -0.49, 1.27), axis=1)))
        tom = 1.0 + 0.05 * np.sin(p @ V(21, 17, 23))
        return tom, manto * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE, sorri=0.16)


if __name__ == "__main__":
    roda()
