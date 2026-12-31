"""As grandes, que carregam gente: cavalo alado, cervo, rena, mamute, urso e capivara.

Uso: python montarias.py [nomes]
"""

from asas import *  # noqa: F403
from felinos import *  # noqa: F403


def cavalo_medidas():
    return dict(
        raiz=(0, -0.08, 0.84), bacia=(0, -0.42, 0.88), peito=(0, 0.18, 0.84),
        pescoco=[(0, 0.38, 0.95), (0, 0.51, 1.13), (0, 0.61, 1.31)], cabeca=(0, 0.675, 1.445), mandibula=(0, 0.800, 1.345), focinho=(0, 0.815, 1.375),
        olho=(0.055, 0.780, 1.468), orelha=(0.042, 0.665, 1.540),
        rabo=[(0, -0.640, 0.930), (0, -0.735, 0.820), (0, -0.775, 0.620), (0, -0.770, 0.420)],
        braco=[(0.112, 0.385, 0.700), (0.118, 0.275, 0.560), (0.112, 0.318, 0.320), (0.112, 0.335, 0.070)],
        perna=[(0.105, -0.445, 0.770), (0.135, -0.330, 0.590), (0.118, -0.590, 0.360), (0.118, -0.545, 0.070)],
    )  # fmt: skip


def casco(b, osso, c, r=0.044, alto=0.085, zona="k", fendido=False):
    c = V(*c)
    if not fendido:
        a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        an = [np.c_[c[0] + np.sin(a) * r * k, c[1] + np.cos(a) * r * k * 1.12 + dy, np.full(18, h)] for k, h, dy in ((1.18, 0.0, 0.012), (1.14, 0.012, 0.012), (0.92, alto, 0.0))]
        co = np.concatenate([[V(c[0], c[1] + 0.012, 0)], *an, [V(c[0], c[1], alto)]])
        tri = [(0, 1 + (i + 1) % 18, 1 + i) for i in range(18)] + [t for k in range(2) for i in range(18) for t in ((1 + k * 18 + i, 1 + k * 18 + (i + 1) % 18, 1 + (k + 1) * 18 + i), (1 + k * 18 + (i + 1) % 18, 1 + (k + 1) * 18 + (i + 1) % 18, 1 + (k + 1) * 18 + i))] + [(55, 37 + i, 37 + (i + 1) % 18) for i in range(18)]
        b.poe((co, np.array(tri)), "osso", zona, osso, tom=lambda p: 0.80 + 2.4 * p[:, 2])
        return
    for s in (-1, 1):
        q = [c + V(s * r * 0.46, -r * 0.2, alto - c[2]), c + V(s * r * 0.52, r * 0.35, alto * 0.45 - c[2]), c + V(s * r * 0.40, r * 1.15, 0.012 - c[2])]
        b.poe(tubo(curva(q, 7), np.array([0.62, 0.66, 0.66, 0.60, 0.48, 0.32, 0.12]) * r, 9, chato=0.8), "osso", zona, osso, tom=lambda p: 0.85 + 2.0 * p[:, 2])


def corpo_de_cavalo(b, m, g=1.0, cernelha=1.0, pelo=None, pescoco=(0.150, 0.118, 0.094, 0.074), chato=0.66):
    """Tronco cheio, pescoço achatado dos lados, pernas secas com casco."""
    e = b.e
    quatro_patas(b, m)
    lombo = pelo or b.pelo
    e.bola("peito", (0, 0.200, 0.745), V(0.150 * g, 0.215, 0.195 * g), parte="tronco", k=0.08, pelo=lombo, rumo=(0, -1, -0.35))
    dorso = [("peito", (0, 0.245, 0.800), 0.168 * g), ("raiz", (0, -0.12, 0.785), 0.170 * g), ("bacia", (0, -0.42, 0.825), 0.160 * g)]
    for (o1, p1, r1), (_, p2, r2) in zip(dorso, dorso[1:]):
        e.cone(o1, p1, p2, r1, r2, parte="tronco", k=0.08, chato=((1, 0, 0), 0.94), pelo=lombo, rumo=(0, -1, -0.25))
    e.bola("bacia", (0, -0.480, 0.850), V(0.150 * g, 0.185, 0.145 * g), parte="tronco", k=0.08, pelo=lombo, rumo=(0, -1, -0.5))
    e.cone("peito", (0, 0.290, 0.920), (0, 0.020, 0.925), 0.055, 0.045, parte="tronco", k=0.07, pelo=lombo, rumo=(0, -1, -0.1))
    # o meio do peito, cheio: sem ele cada ombro vira uma bola na frente
    e.cone("peito", (0, 0.300, 0.900), (0, 0.262, 0.735), 0.128 * g, 0.100 * g, parte="tronco", k=0.12, pelo=lombo, rumo=(0, -0.2, -1))
    # do ombro ao antebraço a frente desce reta
    o, c, p = (V(*x) for x in m["braco"][:3])
    e.cone("ombro.L", o + V(0, -0.012, -0.02), c * 0.72 + p * 0.28 + V(0, 0.022, 0), 0.080 * g, 0.040 * g, parte="ombro", k=0.07, chato=((1, 0, 0), 0.8), pelo=lombo, rumo=(0, -0.2, -1))
    pes = [m["peito"], *m["pescoco"], m["cabeca"]]
    nec = [(0, 0.310, 0.880), *m["pescoco"][1:], m["cabeca"]] if len(m["pescoco"]) > 2 else pes[1:]
    for i in range(len(nec) - 1):
        e.cone(f"pescoco{min(i + 1, len(m['pescoco']))}", nec[i], nec[i + 1], pescoco[i], pescoco[i + 1], parte="pescoco", k=0.07, chato=((1, 0, 0), chato), pelo=lombo, rumo=(0, -0.6, -0.9))


@criatura("pegaso")
def pegaso():
    b = Bicho("pegaso", "quatro", malha=0.0115, teto=13500, pelo=(0.012, 0.85))
    b.zona(a=("Pelagem", "#f2f0f7"), b=("Crina e cauda", "#f0b94a"), c=("Focinho", "#e9d5d3"), o=("Olhos", "#3f8fe0"), k=("Cascos", "#d9a441"), p=("Penas", "#fbfaff"), q=("Ponta das penas", "#8fb7f0"), n=("Narinas", "#6b5560"))
    m = cavalo_medidas()
    corpo_de_cavalo(b, m)
    e = b.e
    pernas(b, m, dict(escapula=(0.085, 0.270, 0.900), ombro=(0.092, 0.050), pulso=0.030, coxa=(0.128, 0.066), jarrete=0.029, no=0.85, pelo=((0.012, 0.85), (0.010, 0.85))))
    for o, p in (("pata.L", m["braco"][3]), ("pe.L", m["perna"][3])):
        p = V(*p)
        e.cone(o, p + V(0, -0.004, 0.045), p + V(0, 0.012, 0.012), 0.031, 0.040, parte="pata", k=0.02, pelo=(0.018, 0.6), rumo=(0, -0.2, -1))
        casco(b, o, p + V(0, 0.016, -p[2]), r=0.043, alto=0.070)
        for a in range(6):  # franja sobre o casco
            t = -2.2 + a * 0.88
            e.tufo(o, p + V(math.sin(t) * 0.030, math.cos(t) * 0.030, 0.030), V(math.sin(t) * 0.55, math.cos(t) * 0.55, -1), 0.062, 0.014, parte="crina", pelo=(0.012, 0.7))
    # cabeça comprida, de perfil reto e ganacha redonda
    curto = (0.007, 0.85)
    e.bola("cabeca", (0, 0.720, 1.455), (0.060, 0.080, 0.078), parte="cabeca", k=0.05, pelo=curto, rumo=(0, 0.6, -1))
    par(e.bola("cabeca", (0.030, 0.750, 1.385), (0.040, 0.084, 0.088), parte="cabeca", k=0.035, pelo=curto, rumo=(0, 0.6, -1)))
    e.cone("cabeca", (0, 0.750, 1.480), (0, 0.880, 1.352), 0.046, 0.038, parte="cabeca", k=0.04, chato=((1, 0, 0), 0.90), pelo=curto, rumo=(0, 1, -1))
    e.cone("cabeca", (0, 0.770, 1.410), (0, 0.880, 1.300), 0.050, 0.034, parte="cabeca", k=0.04, chato=((1, 0, 0), 0.80), pelo=curto, rumo=(0, 1, -1))
    e.cone("focinho", (0, 0.870, 1.348), (0, 0.982, 1.236), 0.038, 0.032, parte="focinho", k=0.035, chato=((1, 0, 0), 0.94), pelo=curto, rumo=(0, 1, -1))
    e.bola("focinho", (0, 0.985, 1.222), (0.034, 0.036, 0.034), parte="focinho", k=0.03, pelo=(0.005, 0.8), rumo=(0, 1, -1))
    par(e.bola("focinho", (0.020, 1.000, 1.226), (0.017, 0.022, 0.021), parte="focinho", k=0.015, pelo=(0.005, 0.8), rumo=(0, 1, -1)))
    par(e.cone("cabeca", (0.040, 0.755, 1.498), (0.046, 0.815, 1.478), 0.013, 0.011, parte="testa", k=0.02, pelo=curto))
    q = b.pele("mandibula", 600, 0.0095)
    q.cone("mandibula", (0, 0.830, 1.300), (0, 0.955, 1.178), 0.032, 0.024, parte="queixo", k=0.03, chato=((1, 0, 0), 0.9), pelo=(0.005, 0.8), rumo=(0, 1, -1))
    b.poe(globo((0.0235, 1.010, 1.222), (0.0075, 0.013, 0.0115), 10, 8, base_de((0.5, 1, -0.3))), "placa", "n", "focinho", tom=0.8, par=True, sombra=0.0)
    b.olho("olho.L", (0.021, 0.768, 1.458), 0.042, (0.90, 0.42, 0.06), 0.032, 0.025, tomba=-0.10, cima=0.15, iris=1.10, pupila=1.1, grossa=0.0036)
    orelha_de_lobo(b, base=(0.038, 0.690, 1.520), ponta=(0.066, 0.716, 1.700), larg=0.038, frente=(0.30, 0.95, 0.0), fundo=0, pelo=(0.007, 0.8), dentro=1)
    crina(b, [(0, 0.655, 1.520), (0, 0.595, 1.460), (0, 0.510, 1.330), (0, 0.420, 1.180), (0, 0.330, 1.060), (0, 0.250, 0.985)], ["cabeca", "pescoco3", "pescoco3", "pescoco2", "pescoco1", "peito"], 0.420, 0.027, n=12)
    # topete na testa
    for x, L in ((-0.012, 0.150), (0.014, 0.165), (0.0, 0.120)):
        p0 = V(x, 0.700, 1.535)
        e.cone("cabeca", p0, p0 + V(x * 1.5, 0.070, 0.005), 0.024, 0.022, parte="crina", k=0.014, pelo=(0.030, 0.7))
        e.cone("cabeca", p0 + V(x * 1.5, 0.070, 0.005), p0 + V(x * 3, 0.070 + L * 0.55, -L * 0.70), 0.022, 0.004, parte="crina", k=0.010, pelo=(0.030, 0.7))
    e.cone("rabo1", (0, -0.620, 0.930), (0, -0.690, 0.890), 0.036, 0.034, parte="crina", k=0.03, pelo=(0.02, 0.8))
    cauda_de_fios(b, (0, -0.665, 0.905), ["rabo1", "rabo2", "rabo3", "rabo4"], 0.740, 0.030, n=16, pelo=(0.024, 0.7), abre=0.115)
    asa_de_penas(b, (0.120, 0.150, 0.965), (0.480, 0.000, 1.200), (0.920, 0.160, 1.330), (1.560, -0.260, 1.270), larga=0.105, longa=0.660, media=0.52)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("crina")
        rosa = q("focinho", "queixo") * passo(1.300, 1.225, z)
        return 1.0 + 0.03 * np.sin(p @ V(21, 17, 23)), manto, rosa * (1 - manto)

    b.grava(pinta, filhote=FILHOTE_CASCO, sela=dict(osso="peito", at=[0, 0.955, 0.02], larg=0.17), brotam={"asa1.L": 0.35, "asa1.R": 0.35})


#: Potro e corça: pernas compridas, corpo curto, focinho pequeno.
FILHOTE_CASCO = {
    "cabeca": [1.36, 1.22, 1.28, 1.26], "focinho": [1.20, 0.86, 1.08, 1.0], "mandibula": [1.20, 0.86, 1.08, 1.0],
    "olho": [1.75, 1.70, 1.70, 1.0], "orelha": [1.40, 1.30, 1.20, 1.0], "pescoco": [1.10, 1.0, 0.95, 0.72],
    "peito": [0.92, 0.78, 0.88, 0.76], "raiz": [0.92, 0.74, 0.88, 0.72], "bacia": [0.92, 0.78, 0.88, 0.76],
    "ombro": [1.04, 1.04, 0.80, 0.78], "cotovelo": [1.14, 1.14, 0.80, 0.78], "pulso": [1.22, 1.22, 0.84, 0.84], "pata": [1.16, 1.16, 1.10, 1.0],
    "quadril": [1.02, 1.00, 0.82, 0.78], "joelho": [1.14, 1.10, 0.80, 0.78], "jarrete": [1.22, 1.22, 0.84, 0.84], "pe": [1.16, 1.16, 1.10, 1.0],
    "rabo": [0.70, 0.70, 0.55, 0.50], "asa": [0.55, 0.55, 0.55, 0.55],
}  # fmt: skip


@criatura("cervo")
def cervo():
    b = Bicho("cervo", "quatro", malha=0.0115, teto=12500, pelo=(0.020, 0.8))
    b.zona(a=("Pelagem", "#5c6f8f"), b=("Manto", "#2f3a5a"), c=("Peito e pintas", "#eaf6ff"), f=("Aurora", "#5ff0c8"), o=("Olhos", "#7ff5d8"), k=("Cascos e nariz", "#1f2536"), g=("Galhada", "#d9fff2"))
    m = cavalo_medidas()
    m |= dict(rabo=[(0, -0.600, 0.930), (0, -0.670, 0.900), (0, -0.720, 0.850)])
    corpo_de_cavalo(b, m, g=0.86, pescoco=(0.128, 0.098, 0.080, 0.066), chato=0.78)
    e = b.e
    pernas(b, m, dict(escapula=(0.075, 0.270, 0.880), ombro=(0.078, 0.040), pulso=0.024, coxa=(0.110, 0.054), jarrete=0.023, no=0.7, pelo=((0.018, 0.8), (0.012, 0.85))))
    for o, p in (("pata.L", m["braco"][3]), ("pe.L", m["perna"][3])):
        p = V(*p)
        e.cone(o, p + V(0, -0.004, 0.045), p + V(0, 0.008, 0.012), 0.025, 0.030, parte="pata", k=0.02, pelo=(0.012, 0.7), rumo=(0, -0.2, -1))
        casco(b, o, p + V(0, 0.010, -p[2]), r=0.036, alto=0.066, fendido=True)
    curto = (0.010, 0.85)
    e.bola("cabeca", (0, 0.720, 1.435), (0.066, 0.086, 0.074), parte="cabeca", k=0.05, pelo=curto, rumo=(0, 0.4, -1))
    e.cone("cabeca", (0, 0.735, 1.460), (0, 0.875, 1.375), 0.050, 0.038, parte="cabeca", k=0.04, pelo=curto, rumo=(0, 1, -0.7))
    e.cone("focinho", (0, 0.860, 1.375), (0, 0.965, 1.310), 0.038, 0.027, parte="focinho", k=0.035, pelo=(0.007, 0.8), rumo=(0, 1, -0.7))
    q = b.pele("mandibula", 500, 0.010)
    q.cone("mandibula", (0, 0.760, 1.385), (0, 0.935, 1.285), 0.032, 0.020, parte="queixo", k=0.03, pelo=(0.007, 0.8), rumo=(0, 1, -0.7))
    b.poe(globo((0, 0.985, 1.312), (0.024, 0.016, 0.019), 14, 8), "placa", "k", "focinho", sombra=0.0)
    b.olho("olho.L", (0.028, 0.765, 1.452), 0.042, (0.86, 0.50, 0.06), 0.033, 0.026, tomba=0.05, cima=0.1, iris=1.10, pupila=0.9, grossa=0.0036, brilho=0.25)
    orelha_de_lobo(b, base=(0.055, 0.660, 1.485), ponta=(0.185, 0.620, 1.560), larg=0.036, frente=(0.10, 0.95, -0.15), fundo=0.016, pelo=(0.014, 0.8), dentro=2)
    # galhada de luz
    base, ponta = V(0.036, 0.668, 1.500), None
    haste = curva([base, base + V(0.045, -0.045, 0.130), base + V(0.175, -0.110, 0.270), base + V(0.265, -0.070, 0.430), base + V(0.255, 0.030, 0.570)], 26)
    grossa = np.linspace(0.021, 0.006, 26)
    b.osso("galhada.L", "cabeca", base)
    b.poe(tubo(haste, grossa, 9), "placa", "g", "galhada.L", tom=lambda p: 0.55 + 0.55 * passo(1.50, 1.95, p[:, 2]), sombra=0.4)
    for i, d, L in ((3, (0.10, 0.95, 0.40), 0.130), (9, (0.35, 0.60, 0.75), 0.170), (14, (0.75, -0.15, 0.80), 0.150), (18, (-0.05, 0.75, 0.75), 0.150), (22, (0.55, -0.20, 0.85), 0.105)):
        d = un(V(*d))
        q0 = haste[i]
        b.poe(tubo(curva([q0, q0 + d * L * 0.55, q0 + d * L * 0.85 + V(0, 0, L * 0.35)], 9), np.linspace(grossa[i] * 0.85, 0.0025, 9), 7), "placa", "g", "galhada.L", tom=lambda p: 0.62 + 0.55 * passo(1.55, 1.98, p[:, 2]), sombra=0.3)
        b.poe(globo(q0 + d * L * 0.85 + V(0, 0, L * 0.38), 0.0105, 10, 8), "luz", "f", "galhada.L", sombra=0.0)
    b.poe(globo(haste[-1] + V(0, 0.002, 0.008), 0.012, 10, 8), "luz", "f", "galhada.L", sombra=0.0)
    coleira_de_tufos(b, [("pescoco2", (0, 0.520, 1.110), (0.072, 0.09, 0.070), 0.55, 0.0, math.pi * 0.42, 0.8), ("pescoco1", (0, 0.440, 0.990), (0.088, 0.11, 0.080), 0.65, 0.0, math.pi * 0.45, 1.0), ("pescoco1", (0, 0.375, 0.880), (0.100, 0.13, 0.090), 0.80, 0.0, math.pi * 0.42, 1.05)], 0.120, 0.027, n=6, pelo=(0.030, 0.6))
    e.cone("rabo1", (0, -0.590, 0.930), (0, -0.665, 0.890), 0.036, 0.034, parte="rabo", k=0.03, pelo=(0.045, 0.6))
    e.cone("rabo2", (0, -0.665, 0.890), (0, -0.720, 0.820), 0.034, 0.008, parte="rabo", k=0.02, pelo=(0.045, 0.6))

    def pinta(p, n, q, nome):
        x, y, z = p.T
        corpo = q("tronco", "quadril", "coxa", "ombro", "escapula")
        manto = q("tronco", "pescoco", "cabeca") * passo(0.10, 0.80, n[:, 2]) * passo(0.78, 0.95, z)
        manto = np.maximum(manto, q.osso("cotovelo", "pulso", "jarrete", "joelho") * passo(0.50, 0.32, z))
        # pintas claras na garupa e nas costas, que acendem
        from scipy.spatial import cKDTree

        rnd = np.random.default_rng(7)
        c = []
        lado = p[(np.abs(n[:, 0]) > 0.1) & (corpo > 0.6) & (z > 0.80) & (y < 0.20)]
        for i in rnd.permutation(len(lado)):
            if not c or np.linalg.norm(np.array(c) - lado[i], axis=1).min() > 0.080:
                c.append(lado[i])
        d = cKDTree(np.array(c)).query(p)[0] if c else np.full(len(p), 9.0)
        pinta_ = passo(0.026, 0.013, d) * corpo
        branco = q("tronco") * passo(-0.1, -0.7, n[:, 2]) * 0.8
        branco = np.maximum(branco, q("juba") * 0.95)
        branco = np.maximum(branco, q("rabo") * passo(0.1, -0.4, n[:, 2]))
        branco = np.maximum(branco, q("ouvido", "queixo"))
        tom = np.where(pinta_ > 0.45, 1.22, 1.0 + 0.04 * np.sin(p @ V(21, 17, 23)))
        return tom, manto * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE_CASCO | {"rabo": [1.1, 1.1, 1.1, 0.9], "galhada": [0.16, 0.16, 0.16, 1.0]}, sela=dict(osso="peito", at=[0, 0.925, 0.02], larg=0.15))


@criatura("rena")
def rena():
    """A rena do presente de Natal: mais baixa e cheia que o cervo, com a juba clara, cachecol, guizos e luzinhas na galhada."""
    b = Bicho("rena", "quatro", malha=0.0115, teto=13500, pelo=(0.030, 0.75))
    b.zona(a=("Pelagem", "#8f6b4d"), b=("Manto", "#5b4030"), c=("Juba e barriga", "#f6eee0"), o=("Olhos", "#7a4a1c"), k=("Cascos e nariz", "#261d1b"), g=("Galhada", "#c9a878"), r=("Cachecol", "#c4262c"), w=("Listras do cachecol", "#fbf6ec"), j=("Guizos", "#f0bc4a"), f=("Luzes", "#ffd45e"), v=("Azevinho", "#2f8a4a"))
    D = V(0, 0.045, -0.165)
    m = cavalo_medidas()
    m |= dict(
        pescoco=[(0, 0.390, 0.930), (0, 0.530, 1.050), (0, 0.640, 1.170)], cabeca=(0, 0.720, 1.280), mandibula=(0, 0.845, 1.180), focinho=(0, 0.860, 1.210),
        olho=(0.055, 0.825, 1.303), orelha=(0.042, 0.710, 1.375), rabo=[(0, -0.610, 0.930), (0, -0.670, 0.905), (0, -0.715, 0.860)],
    )
    corpo_de_cavalo(b, m, g=1.0, pescoco=(0.158, 0.130, 0.104, 0.084), chato=0.80)
    e = b.e
    pernas(b, m, dict(escapula=(0.088, 0.270, 0.880), ombro=(0.092, 0.050), pulso=0.031, coxa=(0.128, 0.064), jarrete=0.030, no=0.8, pelo=((0.026, 0.75), (0.018, 0.8))))
    for o, p in (("pata.L", m["braco"][3]), ("pe.L", m["perna"][3])):
        p = V(*p)
        e.cone(o, p + V(0, -0.004, 0.045), p + V(0, 0.010, 0.012), 0.032, 0.038, parte="pata", k=0.02, pelo=(0.020, 0.6), rumo=(0, -0.2, -1))
        casco(b, o, p + V(0, 0.012, -p[2]), r=0.045, alto=0.066, fendido=True)
        for a in range(6):  # tufos claros sobre o casco
            t = -2.2 + a * 0.88
            e.tufo(o, p + V(math.sin(t) * 0.030, math.cos(t) * 0.030, 0.034), V(math.sin(t) * 0.45, math.cos(t) * 0.45, -1), 0.056, 0.015, parte="franja", pelo=(0.014, 0.7))
    curto = (0.013, 0.8)
    e.bola("cabeca", D + V(0, 0.720, 1.435), (0.074, 0.092, 0.080), parte="cabeca", k=0.05, pelo=(0.018, 0.75), rumo=(0, 0.4, -1))
    e.cone("cabeca", D + V(0, 0.735, 1.455), D + V(0, 0.875, 1.372), 0.058, 0.047, parte="cabeca", k=0.04, pelo=curto, rumo=(0, 1, -0.7))
    e.cone("focinho", D + V(0, 0.860, 1.372), D + V(0, 0.968, 1.310), 0.047, 0.037, parte="focinho", k=0.035, pelo=(0.010, 0.8), rumo=(0, 1, -0.7))
    q = b.pele("mandibula", 500, 0.010)
    q.cone("mandibula", D + V(0, 0.760, 1.378), D + V(0, 0.938, 1.280), 0.038, 0.027, parte="queixo", k=0.03, pelo=(0.010, 0.8), rumo=(0, 1, -0.7))
    b.poe(globo(D + V(0, 0.992, 1.316), (0.030, 0.019, 0.023), 14, 8), "placa", "k", "focinho", sombra=0.0)
    b.olho("olho.L", D + V(0.031, 0.765, 1.452), 0.043, (0.86, 0.50, 0.06), 0.034, 0.028, tomba=0.02, cima=0.1, iris=1.10, pupila=1.0, grossa=0.0036)
    orelha_de_lobo(b, base=tuple(D + V(0.062, 0.655, 1.475)), ponta=tuple(D + V(0.195, 0.625, 1.515)), larg=0.036, frente=(0.10, 0.95, -0.15), fundo=0.016, pelo=(0.018, 0.8), dentro=2)
    # galhada comprida, em arco para trás e de volta para a frente
    base = D + V(0.040, 0.672, 1.496)
    haste = curva([base, base + V(0.040, -0.075, 0.085), base + V(0.135, -0.205, 0.230), base + V(0.225, -0.215, 0.430), base + V(0.235, -0.085, 0.610), base + V(0.190, 0.060, 0.715)], 34)
    grossa = np.r_[np.linspace(0.027, 0.020, 14), np.linspace(0.0195, 0.007, 20)]
    b.osso("galhada.L", "cabeca", base)
    cor = lambda p: 0.80 + 0.30 * passo(1.45, 2.00, p[:, 2])  # noqa: E731
    b.poe(tubo(haste, grossa, 10), "osso", "g", "galhada.L", tom=cor, sombra=0.4)
    for i, d, L in ((3, (-0.12, 0.98, 0.42), 0.205), (7, (0.30, 0.88, 0.55), 0.190), (19, (0.35, -0.85, 0.45), 0.130), (25, (0.40, -0.40, 0.90), 0.170), (29, (0.30, -0.05, 1.0), 0.155), (32, (-0.10, 0.45, 0.95), 0.120)):
        d = un(V(*d))
        q0 = haste[i]
        fim = q0 + d * L * 0.92 + V(0, 0, L * 0.34)
        b.poe(tubo(curva([q0, q0 + d * L * 0.55, fim], 10), np.linspace(grossa[i] * 0.80, 0.0042, 10), 8), "osso", "g", "galhada.L", tom=cor, sombra=0.3)
        if i <= 7:  # a pá sobre a testa
            for lado in (V(0.050, 0.030, 0.045), V(-0.020, 0.055, 0.050)):
                q1 = q0 + d * L * 0.62 + V(0, 0, L * 0.12)
                b.poe(tubo(curva([q1, q1 + lado * 0.55, q1 + lado * 1.15 + V(0, 0, 0.018)], 7), np.linspace(grossa[i] * 0.50, 0.0036, 7), 7), "osso", "g", "galhada.L", tom=cor, sombra=0.3)
    # o fio de luzinhas enrolado
    t = np.linspace(0.06, 0.97, 120)
    c = np.array([haste[min(int(x * 33), 32)] * (1 - (x * 33) % 1) + haste[min(int(x * 33) + 1, 33)] * ((x * 33) % 1) for x in t])
    k = np.gradient(c, axis=0)
    k /= np.linalg.norm(k, axis=1, keepdims=True)
    u = np.cross(k, V(0, 1, 0))
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    z = np.cross(k, u)
    g_ = np.interp(t * 33, np.arange(34), grossa) + 0.006
    fio = c + (np.cos(t * 44)[:, None] * u + np.sin(t * 44)[:, None] * z) * g_[:, None]
    b.poe(tubo(fio, np.full(120, 0.0026), 5), "pano", "v", "galhada.L", tom=0.8, sombra=0.0)
    for i, j_ in enumerate(range(6, 118, 9)):
        fora = un(fio[j_] - c[j_])
        b.poe(globo(fio[j_] + fora * 0.012, (0.0125, 0.0125, 0.0150), 9, 7), "luz", ("f", "r")[i % 2], "galhada.L", sombra=0.0)
    # juba: a barba de inverno, comprida embaixo do pescoço
    coleira_de_tufos(b, [("pescoco2", (0, 0.530, 0.985), (0.092, 0.108, 0.080), 0.80, 0.0, math.pi * 0.44, 0.9), ("pescoco1", (0, 0.465, 0.920), (0.112, 0.13, 0.098), 0.85, 0.0, math.pi * 0.45, 1.2), ("pescoco1", (0, 0.400, 0.820), (0.118, 0.14, 0.100), 0.95, 0.0, math.pi * 0.42, 1.2)], 0.150, 0.031, n=7, pelo=(0.042, 0.55))
    e.cone("rabo1", (0, -0.600, 0.930), (0, -0.665, 0.900), 0.042, 0.040, parte="rabo", k=0.03, pelo=(0.050, 0.6))
    e.cone("rabo2", (0, -0.665, 0.900), (0, -0.722, 0.835), 0.040, 0.010, parte="rabo", k=0.02, pelo=(0.050, 0.6))
    # cachecol de lã, com uma ponta caída de um lado
    eixo = un(V(0, 0.62, 0.78))
    alto = np.cross(eixo, V(1, 0, 0))
    a = np.linspace(0, 2 * math.pi, 49)
    for meio, raio, gordo, zona in (((0, 0.562, 1.088), 0.134, 0.036, "r"), ((0, 0.527, 1.043), 0.147, 0.039, "r"), ((0, 0.545, 1.066), 0.163, 0.017, "w")):
        an = V(*meio) + np.outer(np.sin(a), V(1, 0, 0)) * raio + np.outer(np.cos(a), alto) * raio * 1.10
        b.poe(tubo(an, np.full(49, gordo) * (1 + 0.07 * np.sin(a * 9)), 9), "pano", zona, "pescoco2", tom=lambda p: 0.94 + 0.10 * np.sin(p[:, 0] * 90) * np.sin(p[:, 2] * 90), sombra=0.35)
    topo = V(0.105, 0.625, 0.985)
    for i in range(7):
        z0, z1 = topo + V(0.018 * i / 6, 0.030 * i / 6 + 0.010, -0.052 * i), topo + V(0.018 * (i + 1) / 6, 0.030 * (i + 1) / 6 + 0.010, -0.052 * (i + 1))
        b.poe(tubo([z0, z1], [0.052, 0.054], 10, chato=0.34), "pano", "rwrrwrr"[i], "pescoco1", tom=0.98, sombra=0.4)
    for i in range(6):
        q0 = topo + V(0.018 - 0.045 + 0.018 * i, 0.042, -0.366)
        b.poe(tubo([q0, q0 + V(0, 0.004, -0.050)], [0.0075, 0.0045], 6), "pano", "w", "pescoco1", tom=0.96, sombra=0.2)
    # azevinho e guizos na frente
    p0 = V(0, 0.700, 1.000)
    for s_ in (1, -1):
        for d, L in ((V(s_ * 1.0, 0.35, 0.25), 0.085), (V(s_ * 0.75, 0.45, -0.55), 0.070)):
            d = un(d)
            b.poe(globo(p0 + d * L * 0.62 + V(0, 0.012, 0), (0.044, 0.010, 0.020), 12, 7, base_de(un(np.cross(d, V(0, 1, 0))), d) if False else None), "placa", "v", "pescoco2", tom=0.95, sombra=0.2)
    for x, z_ in ((-0.018, 0.010), (0.018, 0.012), (0.0, -0.016)):
        b.poe(globo(p0 + V(x, 0.030, z_), 0.0165, 12, 9), "placa", "r", "pescoco2", tom=1.05, sombra=0.0)
    for i, x in enumerate((-0.095, -0.050, 0.0, 0.050)):
        q0 = V(x, 0.690 - 0.9 * x * x * 4, 0.930 - 0.020 * math.cos(x * 20))
        b.poe(globo(q0, 0.0245, 14, 10), "metal", "j", "pescoco2", tom=1.0, sombra=0.0)
        b.poe(globo(q0 + V(0, 0.019, -0.010), (0.013, 0.006, 0.0035), 10, 6), "placa", "k", "pescoco2", tom=0.6, sombra=0.0)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "pescoco") * passo(0.05, 0.75, n[:, 2]) * passo(0.80, 0.98, z) * 0.85
        manto = np.maximum(manto, q.osso("cotovelo", "pulso", "jarrete", "joelho") * passo(0.56, 0.36, z) * 0.9)
        manto = np.maximum(manto, q("cabeca") * passo(0.35, 0.95, n[:, 2]) * 0.55)
        branco = q("tronco") * passo(-0.15, -0.65, n[:, 2]) * 0.95
        branco = np.maximum(branco, np.maximum(q("juba", "franja"), q("rabo")))
        branco = np.maximum(branco, q("pescoco") * passo(0.20, -0.35, n[:, 2] - n[:, 1] * 0.8))
        branco = np.maximum(branco, q("focinho", "queixo") * passo(0.940, 0.985, y))
        branco = np.maximum(branco, q("ouvido"))
        olho = np.linalg.norm(np.c_[np.abs(x) - 0.052, y - D[1] - 0.782, z - D[2] - 1.452], axis=1)
        branco = np.maximum(branco, passo(0.050, 0.032, olho) * q("cabeca") * 0.8)
        branco = np.maximum(branco, q("tronco") * passo(-0.545, -0.610, y) * 0.95)
        return 1.0 + 0.06 * np.sin(p @ V(21, 17, 23)) * np.sin(p @ V(-13, 29, 7)), manto * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE_CASCO | {"rabo": [1.1, 1.1, 1.1, 0.9], "galhada": [0.22, 0.22, 0.22, 1.0]}, sela=dict(osso="peito", at=[0, 0.945, 0.02], larg=0.17))


@criatura("urso")
def urso():
    b = Bicho("urso", "quatro", malha=0.0125, teto=13500, pelo=(0.060, 0.65))
    b.zona(a=("Pelagem", "#e8f1f8"), b=("Manto de geada", "#9fc4e0"), c=("Barriga", "#ffffff"), o=("Olhos", "#5fc8ff"), k=("Focinho e garras", "#22262f"), d=("Dentes", "#fffaf0"), r=("Boca", "#b5484f"), g=("Gelo", "#8fdcff"))
    m = dict(
        raiz=(0, -0.10, 0.76), bacia=(0, -0.42, 0.78), peito=(0, 0.14, 0.76),
        pescoco=[(0, 0.38, 0.86), (0, 0.50, 0.93)], cabeca=(0, 0.60, 1.00), mandibula=(0, 0.700, 0.955), focinho=(0, 0.780, 0.985),
        olho=(0.070, 0.770, 1.045), orelha=(0.105, 0.640, 1.095), rabo=[(0, -0.660, 0.780), (0, -0.720, 0.740)],
        braco=[(0.170, 0.330, 0.640), (0.180, 0.225, 0.440), (0.175, 0.285, 0.190), (0.175, 0.310, 0.060)],
        perna=[(0.150, -0.450, 0.660), (0.190, -0.320, 0.430), (0.175, -0.540, 0.200), (0.175, -0.490, 0.060)],
    )  # fmt: skip
    grande = dict(larg=0.092, comp=0.105, alto=0.060, dedos=5, garra=0.046, pelo=(0.024, 0.7))

    def cabeca(b):
        e = b.e
        curto = (0.026, 0.75)
        e.bola("cabeca", (0, 0.655, 1.035), (0.142, 0.130, 0.112), parte="cabeca", k=0.06, pelo=(0.034, 0.7), rumo=(0, -1, 0.1))
        par(e.bola("cabeca", (0.095, 0.655, 0.985), (0.070, 0.090, 0.080), parte="bochecha", k=0.05, pelo=(0.050, 0.6), rumo=(0.5, -1, -0.4)))
        e.cone("focinho", (0, 0.755, 0.995), (0, 0.920, 0.965), 0.072, 0.050, parte="focinho", k=0.045, pelo=(0.014, 0.8), rumo=(0, -1, 0.1))
        e.cone("focinho", (0, 0.775, 1.038), (0, 0.925, 1.000), 0.034, 0.028, parte="ponte", k=0.030, pelo=(0.012, 0.8), rumo=(0, -1, 0.2))
        par(e.cone("cabeca", (0.026, 0.790, 1.082), (0.098, 0.735, 1.100), 0.018, 0.020, parte="testa", k=0.03, pelo=curto))
        boca_de_cacador(b, (0, 0.955, 1.005), (0, 0.690, 0.945), (0, 0.885, 0.918), s=1.35, presa=1.2)
        b.olho("olho.L", (0.052, 0.752, 1.046), 0.054, (0.60, 0.80, 0.04), 0.029, 0.021, tomba=0.18, iris=1.05, pupila=0.95, grossa=0.0036, brilho=0.10)

    def orelha(b):
        c = V(0.108, 0.630, 1.120)
        g = base_de((0.35, 0.92, 0.1))
        b.e.bola("orelha.L", c, (0.050, 0.026, 0.048), parte="orelha", k=0.030, pelo=(0.030, 0.75), rumo=(0.2, 0, 1), giro=g)
        b.e.bola("orelha.L", c + V(0.008, 0.024, 0.004), (0.030, 0.016, 0.030), k=0.012, giro=g, corta=True)

    def tufos(b):
        coleira_de_tufos(b, [("pescoco2", (0, 0.555, 0.960), (0.130, 0.10, 0.120), 0.55, 0.0, math.pi * 0.95, 0.8), ("pescoco1", (0, 0.440, 0.880), (0.165, 0.13, 0.155), 0.65, 0.0, math.pi * 0.95, 1.0), ("peito", (0, 0.320, 0.780), (0.185, 0.16, 0.180), 0.85, 0.0, math.pi * 0.85, 1.05)], 0.130, 0.042, n=8, pelo=(0.050, 0.6))
        for y, z in ((-0.56, 0.60), (-0.55, 0.50), (-0.50, 0.42)):
            b.e.tufo("quadril.L", (0.165, y, z), (0.15, -0.6, -0.9), 0.100, 0.038, cai=0.3, parte="coxa", pelo=(0.05, 0.6))

    canino(
        b,
        m=m,
        tronco=dict(
            peito=((0, 0.200, 0.680), (0.225, 0.280, 0.255)),
            dorso=[("peito", (0, 0.300, 0.850), 0.150), ("peito", (0, 0.080, 0.830), 0.180), ("bacia", (0, -0.200, 0.810), 0.185), ("bacia", (0, -0.450, 0.780), 0.180)],
            ventre=[("peito", (0, 0.120, 0.610), 0.195), ("raiz", (0, -0.120, 0.605), 0.200), ("bacia", (0, -0.360, 0.640), 0.180)],
            garupa=((0, -0.470, 0.710), (0.205, 0.200, 0.200)),
            pescoco=[0.170, 0.170, 0.150, 0.125],
        ),
        r=dict(escapula=(0.130, 0.260, 0.820), ombro=(0.138, 0.094), pulso=0.076, coxa=(0.180, 0.112), jarrete=0.078, no=1.2, pelo=((0.055, 0.65), (0.040, 0.7)), pe=grande),
        cabeca=cabeca, orelha=orelha,
        rabo=dict(pts=[(0, -0.630, 0.790), (0, -0.700, 0.760), (0, -0.745, 0.720)], raios=[0.050, 0.046, 0.020], pelo=(0.050, 0.6)),
        tufos=tufos,
    )  # fmt: skip
    # cristais de gelo na cernelha
    rnd = np.random.default_rng(3)
    for i, (x, y, h) in enumerate(((0.0, 0.300, 0.200), (0.070, 0.260, 0.150), (-0.070, 0.265, 0.160), (0.0, 0.190, 0.170), (0.105, 0.340, 0.115), (-0.105, 0.335, 0.105), (0.055, 0.140, 0.110), (-0.050, 0.130, 0.120), (0.0, 0.060, 0.090))):
        d = un(V(x * 2.4, -0.42, 1))
        p0 = V(x, y, 0.975 - abs(x) * 0.55 - 0.02)
        b.poe(tubo([p0, p0 + d * h * 0.55, p0 + d * h], [0.026, 0.021, 0.001], 6, torce=0.2), "vidro", "g", "peito", tom=0.62, lisa=False, sombra=0.0)
        b.poe(tubo([p0, p0 + d * h * 0.45, p0 + d * h * 0.88], [0.015, 0.012, 0.001], 5), "placa", "g", "peito", tom=1.15, lisa=False, sombra=0.0)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "juba", "pescoco", "cabeca", "testa") * passo(0.15, 0.85, n[:, 2]) * passo(0.72, 0.90, z) * 0.75
        manto = np.maximum(manto, q.osso("cotovelo", "pulso", "jarrete", "joelho") * passo(0.40, 0.20, z) * 0.55)
        branco = q("ventre", "juba", "bochecha") * passo(0.2, -0.5, n[:, 2])
        return 1.0 + 0.04 * np.sin(p @ V(21, 17, 23)), manto * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE | {"cabeca": [1.34, 1.28, 1.34, 1.30], "olho": [1.75, 1.45, 1.90, 1.0], "rabo": [1.0, 1.0, 1.0, 0.9]}, sela=dict(osso="peito", at=[0, 0.985, -0.06], larg=0.25))


@criatura("capivara")
def capivara():
    b = Bicho("capivara", "quatro", malha=0.0120, teto=11000, pelo=(0.034, 0.75))
    b.zona(a=("Pelagem", "#a06a3c"), b=("Focinho e dorso", "#5f3a22"), c=("Barriga", "#d0a06a"), o=("Olhos", "#3a2416"), k=("Nariz e unhas", "#2a1d18"), d=("Dentes", "#f2dfb0"), r=("Boca", "#b5605c"), l=("Tangerina", "#ff8a1f"), v=("Folha", "#4fa03a"))
    m = dict(
        raiz=(0, -0.08, 0.66), bacia=(0, -0.38, 0.68), peito=(0, 0.14, 0.66),
        pescoco=[(0, 0.34, 0.75), (0, 0.44, 0.83)], cabeca=(0, 0.52, 0.91), mandibula=(0, 0.620, 0.860), focinho=(0, 0.700, 0.920),
        olho=(0.085, 0.665, 1.015), orelha=(0.085, 0.545, 1.035), rabo=[(0, -0.600, 0.640), (0, -0.630, 0.610)],
        braco=[(0.130, 0.300, 0.540), (0.140, 0.200, 0.370), (0.135, 0.255, 0.160), (0.135, 0.280, 0.045)],
        perna=[(0.120, -0.400, 0.560), (0.160, -0.260, 0.370), (0.140, -0.470, 0.180), (0.140, -0.420, 0.045)],
    )  # fmt: skip

    def cabeca(b):
        e = b.e
        curto = (0.016, 0.8)
        e.bola("cabeca", (0, 0.570, 0.950), (0.112, 0.130, 0.105), parte="cabeca", k=0.06, pelo=(0.024, 0.75), rumo=(0, -1, 0.1))
        # focinho alto e quadrado
        e.cone("focinho", (0, 0.660, 0.930), (0, 0.800, 0.915), 0.086, 0.074, parte="focinho", k=0.05, chato=((1, 0, 0), 0.92), pelo=(0.012, 0.8), rumo=(0, -1, 0.1))
        e.bola("focinho", (0, 0.830, 0.930), (0.066, 0.048, 0.064), parte="focinho", k=0.045, pelo=(0.010, 0.8), rumo=(0, -1, 0.2))
        e.cone("focinho", (0, 0.650, 1.000), (0, 0.830, 0.980), 0.044, 0.034, parte="ponte", k=0.04, pelo=(0.012, 0.8), rumo=(0, -1, 0.2))
        q = b.pele("mandibula", 600, 0.011)
        q.cone("mandibula", (0, 0.600, 0.860), (0, 0.785, 0.845), 0.060, 0.042, parte="queixo", k=0.03, chato=((0, 0, 1), 0.8), pelo=(0.012, 0.8), rumo=(0, -1, -0.2))
        par(e.bola("focinho", (0.028, 0.872, 0.955), (0.013, 0.010, 0.015), k=0.010, corta=True))
        b.poe(globo((0.027, 0.868, 0.955), (0.014, 0.008, 0.016), 12, 8), "placa", "k", "focinho", tom=0.6, par=True, sombra=0.0)
        b.poe(caixinha((0.010, 0.838, 0.862), (0.016, 0.008, 0.030)), "osso", "d", "focinho", par=True, sombra=0.0)
        # olhar de quem está em paz: a pálpebra a meio caminho
        b.olho("olho.L", (0.058, 0.640, 1.015), 0.042, (0.82, 0.55, 0.10), 0.026, 0.015, tomba=-0.08, iris=1.35, pupila=1.1, grossa=0.0042)

    def orelha(b):
        c = V(0.086, 0.535, 1.050)
        g = base_de((0.6, 0.75, 0.1))
        b.e.bola("orelha.L", c, (0.034, 0.016, 0.034), parte="orelha", k=0.022, pelo=(0.010, 0.8), rumo=(0.2, 0, 1), giro=g)
        b.e.bola("orelha.L", c + V(0.010, 0.013, 0.002), (0.020, 0.012, 0.020), k=0.010, giro=g, corta=True)

    canino(
        b,
        m=m,
        tronco=dict(
            peito=((0, 0.180, 0.580), (0.185, 0.260, 0.215)),
            dorso=[("peito", (0, 0.270, 0.700), 0.130), ("peito", (0, 0.060, 0.700), 0.160), ("bacia", (0, -0.180, 0.700), 0.170), ("bacia", (0, -0.400, 0.660), 0.165)],
            ventre=[("peito", (0, 0.100, 0.520), 0.170), ("raiz", (0, -0.120, 0.505), 0.180), ("bacia", (0, -0.320, 0.530), 0.165)],
            garupa=((0, -0.420, 0.600), (0.180, 0.180, 0.180)),
            pescoco=[0.145, 0.138, 0.125, 0.110],
        ),
        r=dict(escapula=(0.100, 0.230, 0.690), ombro=(0.096, 0.058), pulso=0.042, coxa=(0.135, 0.076), jarrete=0.044, no=0.9, pelo=((0.032, 0.75), (0.016, 0.8)), pe=dict(larg=0.054, comp=0.072, alto=0.036, garra=0.016, pelo=(0.008, 0.8))),
        cabeca=cabeca, orelha=orelha,
        rabo=dict(pts=[(0, -0.575, 0.650), (0, -0.605, 0.635), (0, -0.625, 0.610)], raios=[0.034, 0.028, 0.012], pelo=(0.02, 0.7)),
        tufos=lambda b: None,
    )  # fmt: skip
    # a tangerina equilibrada na cabeça
    c = V(0, 0.585, 1.105)
    b.poe(globo(c, (0.050, 0.050, 0.044), 22, 14), "couro", "l", "cabeca", tom=lambda p: 0.92 + 0.10 * np.sin(p @ V(420, 130, 310)) * np.sin(p @ V(-190, 410, 260)), sombra=0.4)
    b.poe(tubo([c + V(0, 0, 0.040), c + V(0.002, -0.002, 0.056)], [0.005, 0.0035], 6), "couro", "v", "cabeca", tom=0.6, sombra=0.0)
    for s in (1, -1):
        co, tri, _ = pena(c + V(0, 0, 0.050), V(s * 0.9, 0.2, 0.35), V(0, 0, 1), 0.055, 0.026, curva_=0.25)
        b.duros.append((co, tri, "couro", "v", "cabeca", 1.05, True, 0.0, None))

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "pescoco") * passo(0.3, 0.95, n[:, 2]) * 0.55
        manto = np.maximum(manto, q("focinho", "ponte", "queixo") * passo(0.70, 0.82, y) * 0.9)
        manto = np.maximum(manto, q.osso("pulso", "jarrete", "pata", "pe") * 0.7)
        manto = np.maximum(manto, q("orelha") * 0.7)
        barriga = q("ventre") * passo(0.2, -0.5, n[:, 2]) * 0.8
        fio = 0.92 + 0.14 * np.sin(p @ V(90, 20, 60)) * np.sin(p @ V(-40, 70, 85))
        return fio, manto * (1 - barriga), barriga

    b.grava(pinta, filhote=FILHOTE | {"cabeca": [1.30, 1.22, 1.30, 1.26], "focinho": [1.18, 0.88, 1.16, 1.0], "olho": [1.60, 1.40, 1.60, 1.0]}, sela=dict(osso="peito", at=[0, 0.845, -0.10], larg=0.22))


def caixinha(c, m):
    c, m = V(*c), V(*m) / 2
    co = np.array([c + m * V(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])
    tri = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
    return co, np.array(tri)


@criatura("mamute")
def mamute():
    b = Bicho("mamute", "quatro", malha=0.0130, teto=15000, pelo=(0.060, 0.8))
    b.zona(a=("Pelagem", "#7a4a2c"), b=("Topete e saia", "#4a2a1a"), c=("Pele e tromba", "#a27a5e"), o=("Olhos", "#e0a040"), k=("Unhas", "#d8c4a0"), d=("Presas", "#fbf0d8"), r=("Boca", "#9a5a52"), n=("Dobras", "#5a3a2c"))
    m = dict(
        raiz=(0, -0.08, 0.72), bacia=(0, -0.38, 0.70), peito=(0, 0.14, 0.74),
        pescoco=[(0, 0.32, 0.86), (0, 0.42, 0.94)], cabeca=(0, 0.48, 1.00), mandibula=(0, 0.560, 0.860), focinho=(0, 0.640, 0.900),
        olho=(0.120, 0.610, 0.965), orelha=(0.150, 0.470, 1.000), rabo=[(0, -0.560, 0.740), (0, -0.610, 0.620), (0, -0.620, 0.480)],
        braco=[(0.165, 0.270, 0.600), (0.170, 0.225, 0.400), (0.170, 0.250, 0.190), (0.170, 0.262, 0.060)],
        perna=[(0.150, -0.360, 0.600), (0.165, -0.310, 0.400), (0.165, -0.370, 0.190), (0.165, -0.350, 0.060)],
    )  # fmt: skip
    e = b.e
    quatro_patas(b, m)
    longo = (0.085, 0.85)
    e.bola("peito", (0, 0.170, 0.680), (0.225, 0.260, 0.270), parte="tronco", k=0.09, pelo=longo, rumo=(0, -0.3, -1))
    for o, p1, p2, r1, r2 in (("peito", (0, 0.230, 0.840), (0, -0.050, 0.800), 0.190, 0.200), ("bacia", (0, -0.050, 0.790), (0, -0.360, 0.690), 0.200, 0.185)):
        e.cone(o, p1, p2, r1, r2, parte="tronco", k=0.09, pelo=longo, rumo=(0, -0.4, -1))
    e.cone("raiz", (0, 0.120, 0.590), (0, -0.300, 0.580), 0.200, 0.190, parte="ventre", k=0.09, pelo=longo, rumo=(0, -0.2, -1))
    e.bola("bacia", (0, -0.380, 0.630), (0.205, 0.190, 0.215), parte="tronco", k=0.09, pelo=longo, rumo=(0, -0.3, -1))
    for nomes, js, r in ((("ombro.L", "cotovelo.L", "pulso.L", "pata.L"), m["braco"], (0.115, 0.092, 0.086)), (("quadril.L", "joelho.L", "jarrete.L", "pe.L"), m["perna"], (0.130, 0.098, 0.088))):
        e.cone(nomes[0], js[0], js[1], r[0], r[1], parte="perna", k=0.06, pelo=(0.060, 0.85), rumo=(0, 0, -1))
        e.cone(nomes[1], js[1], js[2], r[1], r[2], parte="perna", k=0.04, pelo=(0.050, 0.85), rumo=(0, 0, -1))
        e.cone(nomes[2], js[2], js[3], r[2], r[2] * 1.08, parte="perna", k=0.03, pelo=(0.030, 0.85), rumo=(0, 0, -1))
        c = V(*js[3])
        e.bola(nomes[3], c + V(0, 0.012, -0.020), (0.098, 0.104, 0.046), parte="pata", k=0.03, pelo=(0.010, 0.8), rumo=(0, 0, -1))
        for a in (-0.8, -0.27, 0.27, 0.8):
            b.poe(globo(c + V(math.sin(a) * 0.092, 0.012 + math.cos(a) * 0.098, -0.034), (0.024, 0.014, 0.020), 10, 6, base_de((math.sin(a), math.cos(a), 0.2))), "osso", "k", nomes[3], sombra=0.3)
    # cabeça alta, com a corcova da testa
    e.cone("pescoco1", (0, 0.280, 0.850), (0, 0.460, 0.980), 0.175, 0.150, parte="pescoco", k=0.09, pelo=longo, rumo=(0, -0.4, -1))
    e.bola("cabeca", (0, 0.520, 1.020), (0.150, 0.140, 0.165), parte="cabeca", k=0.08, pelo=(0.045, 0.8), rumo=(0, -0.4, -1))
    e.bola("cabeca", (0, 0.480, 1.150), (0.105, 0.105, 0.100), parte="topete", k=0.07, pelo=(0.075, 0.7), rumo=(0, 0.2, 1))
    par(e.bola("cabeca", (0.080, 0.580, 0.925), (0.065, 0.075, 0.080), parte="cabeca", k=0.05, pelo=(0.030, 0.8), rumo=(0, 0.2, -1)))
    # tromba: ossos próprios, em curva
    tromba = curva([(0, 0.600, 0.960), (0, 0.700, 0.830), (0, 0.730, 0.660), (0, 0.735, 0.490), (0, 0.775, 0.340), (0, 0.870, 0.270), (0, 0.950, 0.310)], 15)
    raios = np.interp(np.linspace(0, 1, 15), [0, 0.15, 0.5, 0.85, 1], [0.105, 0.084, 0.058, 0.042, 0.036])
    pai = "cabeca"
    for i in range(6):
        b.osso(f"tromba{i + 1}", pai, tuple(tromba[1 + i * 2]))
        pai = f"tromba{i + 1}"
    for i in range(14):
        e.cone("cabeca" if i < 1 else f"tromba{min((i - 1) // 2 + 1, 6)}", tromba[i], tromba[i + 1], raios[i], raios[i + 1], parte="tromba", k=0.03, pelo=(0.030 * (1 - i / 16) + 0.004, 0.85), rumo=tromba[i + 1] - tromba[i])
    q = b.pele("mandibula", 500, 0.012)
    q.cone("mandibula", (0, 0.540, 0.850), (0, 0.660, 0.760), 0.066, 0.034, parte="queixo", k=0.03, pelo=(0.040, 0.8), rumo=(0, 0.2, -1))
    # presas: nascem ao lado da tromba, abrem e viram para dentro
    p0 = V(0.082, 0.640, 0.820)
    b.osso("presa.L", "cabeca", p0)
    presa = curva([p0, p0 + V(0.045, 0.090, -0.150), p0 + V(0.120, 0.230, -0.270), p0 + V(0.165, 0.420, -0.250), p0 + V(0.120, 0.560, -0.110), p0 + V(0.030, 0.600, 0.040)], 26)
    b.poe(tubo(presa, np.r_[np.linspace(0.036, 0.030, 14), np.linspace(0.029, 0.002, 12)], 12), "osso", "d", "presa.L", tom=lambda p: 0.80 + 0.25 * passo(0.60, 1.05, p[:, 1]), sombra=0.4)
    b.olho("olho.L", (0.092, 0.565, 0.985), 0.054, (0.80, 0.58, 0.02), 0.024, 0.017, tomba=0.05, iris=1.10, pupila=1.0, grossa=0.0046)
    # orelha pequena, caída
    e.cone("orelha.L", (0.140, 0.470, 1.040), (0.205, 0.430, 0.930), 0.060, 0.052, parte="orelha", k=0.03, chato=((0.45, 0.85, 0.2), 0.32), pelo=(0.040, 0.8), rumo=(0.1, -0.2, -1))
    # franja de pelo comprido que balança embaixo do corpo
    rnd = np.random.default_rng(4)
    for i in range(12):
        y = 0.330 - i * 0.070
        for k, (x, z) in enumerate(((0.205, 0.560), (0.170, 0.470))):
            b.e.tufo("peito" if y > -0.05 else "bacia", (x, y + rnd.uniform(-0.01, 0.01), z), (0.10, rnd.uniform(-0.12, 0.05), -1), rnd.uniform(0.17, 0.23), 0.034, parte="saia", pelo=(0.030, 0.8), k=0.016)
            for v in b.e.v[-2:]:
                v.dois = True
    for a in np.linspace(-1.1, 1.1, 7):
        b.e.tufo("cabeca", (math.sin(a) * 0.095, 0.500 + math.cos(a) * 0.060, 1.200), (math.sin(a) * 0.7, 0.75, -0.15), 0.115, 0.030, cai=1.0, parte="topete", pelo=(0.030, 0.8))
    for i in range(6):
        b.e.tufo("pescoco1", (0.0, 0.360 - i * 0.05, 1.030 - i * 0.012), (rnd.uniform(-0.2, 0.2), -0.7, 0.6), 0.11, 0.032, parte="topete", pelo=(0.040, 0.7))
    pts = [(0, -0.550, 0.760), (0, -0.605, 0.640), (0, -0.620, 0.500), (0, -0.615, 0.400)]
    for i in range(3):
        e.cone(f"rabo{i + 1}", pts[i], pts[i + 1], (0.030, 0.024, 0.030)[i], (0.024, 0.030, 0.006)[i], parte="rabo", k=0.02, pelo=(0.030 + 0.03 * i, 0.8))

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = np.maximum(q("topete"), q("saia") * passo(0.55, 0.38, z))
        manto = np.maximum(manto, q("tronco", "ventre") * passo(0.55, 0.42, z) * 0.7)
        manto = np.maximum(manto, q("rabo") * passo(0.55, 0.45, z))
        pele = np.maximum(q("tromba") * passo(0.80, 0.55, z), q("pata"))
        pele = np.maximum(pele, passo(0.075, 0.035, np.linalg.norm(np.c_[np.abs(x) - 0.135, y - 0.600, z - 0.985], axis=1)) * 0.8)
        anel = 1 - 0.20 * q("tromba") * passo(0.2, 0.8, np.sin((z * 0.9 - y * 0.5) * 95))
        tom = (0.92 + 0.12 * np.sin(p @ V(26, 13, 9)) * np.sin(p @ V(-9, 31, 14))) * anel
        return tom, manto * (1 - pele), pele

    b.grava(pinta, filhote=FILHOTE | {"cabeca": [1.22, 1.16, 1.18, 1.16], "olho": [1.75, 1.50, 1.90, 1.0], "presa": [0.34, 0.34, 0.34, 1.0], "tromba": [0.95, 0.95, 0.95, 0.80], "orelha": [1.35, 1.2, 1.25, 1.0], "ombro": [1.0, 1.0, 0.82, 0.80], "cotovelo": [1.04, 1.04, 0.80, 0.80], "pulso": [1.06, 1.06, 0.9, 0.9], "quadril": [1.0, 1.0, 0.82, 0.80], "joelho": [1.04, 1.04, 0.80, 0.80], "jarrete": [1.06, 1.06, 0.9, 0.9], "pata": [1.06, 1.06, 1.0, 1.0], "pe": [1.06, 1.06, 1.0, 1.0], "rabo": [1, 1, 1, 0.8]}, sela=dict(osso="peito", at=[0, 1.045, 0.10], larg=0.24))  # fmt: skip


if __name__ == "__main__":
    roda()
