"""As que voam ou têm escama: dragão, raptor de penas, coruja, corvo, pássaro de fogo e morcego.

Uso: python aladas.py [nomes]
"""

from montarias import *  # noqa: F403


@criatura("dragao")
def dragao():
    b = Bicho("dragao", "quatro", malha=0.0110, teto=16000, pelo=(0.0, 0.5))
    b.zona(a=("Escamas", "#2f8f56"), b=("Dorso e membrana", "#145c46"), c=("Barriga", "#f1dc9a"), f=("Fogo", "#ff9a2e"), o=("Olhos", "#ffb52e"), k=("Garras", "#2b2622"), d=("Dentes", "#fffaf0"), r=("Boca", "#b8433c"), g=("Chifres e espinhos", "#e8d8b0"), m=("Asas", "#1f7a5a"))
    m = dict(
        raiz=(0, -0.10, 0.80), bacia=(0, -0.40, 0.80), peito=(0, 0.14, 0.82),
        pescoco=[(0, 0.36, 0.92), (0, 0.47, 1.10), (0, 0.53, 1.30)], cabeca=(0, 0.60, 1.46), mandibula=(0, 0.665, 1.395), focinho=(0, 0.760, 1.440),
        olho=(0.075, 0.735, 1.500), orelha=(0.105, 0.610, 1.480),
        rabo=[(0, -0.600, 0.780), (0, -0.800, 0.660), (0, -1.000, 0.540), (0, -1.200, 0.460), (0, -1.400, 0.440)],
        braco=[(0.150, 0.320, 0.690), (0.165, 0.205, 0.490), (0.155, 0.275, 0.220), (0.155, 0.305, 0.055)],
        perna=[(0.130, -0.430, 0.740), (0.185, -0.290, 0.510), (0.160, -0.560, 0.260), (0.160, -0.495, 0.055)],
    )  # fmt: skip
    pes = dict(larg=0.066, comp=0.090, alto=0.046, dedos=4, garra=0.046, pelo=(0.0, 0.5))
    nada = (0.0, 0.5)
    rabo = [(0, -0.560, 0.800), (0, -0.720, 0.710), (0, -0.890, 0.605), (0, -1.080, 0.515), (0, -1.270, 0.455), (0, -1.460, 0.445), (0, -1.620, 0.490)]

    def cabeca(b):
        e = b.e
        e.bola("cabeca", (0, 0.665, 1.480), (0.105, 0.120, 0.088), parte="cabeca", k=0.05, pelo=nada)
        par(e.bola("cabeca", (0.078, 0.665, 1.440), (0.050, 0.080, 0.056), parte="bochecha", k=0.045, pelo=nada))
        e.cone("focinho", (0, 0.750, 1.445), (0, 0.985, 1.405), 0.070, 0.046, parte="focinho", k=0.045, chato=((0, 0, 1), 0.80), pelo=nada)
        e.cone("focinho", (0, 0.770, 1.488), (0, 0.980, 1.436), 0.034, 0.026, parte="ponte", k=0.035, pelo=nada)
        par(e.bola("focinho", (0.026, 1.000, 1.440), (0.020, 0.026, 0.018), parte="focinho", k=0.015, pelo=nada))
        par(e.bola("focinho", (0.029, 1.018, 1.446), (0.008, 0.010, 0.007), k=0.006, corta=True))
        par(e.cone("cabeca", (0.030, 0.800, 1.505), (0.112, 0.720, 1.530), 0.018, 0.022, parte="testa", k=0.025, pelo=nada))
        boca = V(0, 0.985, 1.412)
        q = b.pele("mandibula", 900, 0.010)
        q.cone("mandibula", (0, 0.660, 1.395), (0, 0.955, 1.362), 0.058, 0.032, parte="queixo", k=0.03, chato=((0, 0, 1), 0.66), pelo=nada)
        meio = V(0, 0.820, 1.392)
        b.poe(globo(meio, (0.034, 0.130, 0.010), 14, 8), "placa", "r", "mandibula", tom=1.2, sombra=0.0)
        b.poe(globo(meio + V(0, 0.01, 0.014), (0.044, 0.140, 0.008), 14, 8), "placa", "r", "focinho", tom=0.4, sombra=0.0)
        for k, y in enumerate((0.965, 0.925, 0.885, 0.850)):
            x = 0.026 + 0.0085 * k
            b.poe(tubo([(x, y, 1.402), (x, y + 0.002, 1.384), (x, y - 0.002, 1.366 - 0.010 * (k == 0))], [0.0075, 0.005, 0.0008], 6), "osso", "d", "focinho", par=True, sombra=0.0)
            b.poe(tubo([(x - 0.003, y - 0.020, 1.380), (x - 0.003, y - 0.018, 1.396), (x - 0.003, y - 0.020, 1.408)], [0.0065, 0.0045, 0.0008], 6), "osso", "d", "mandibula", par=True, sombra=0.0)
        b.olho("olho.L", (0.048, 0.715, 1.494), 0.058, (0.72, 0.69, 0.05), 0.037, 0.025, tomba=0.36, iris=1.15, pupila=0.30, grossa=0.0040, brilho=0.12)
        # chifres para trás e espinhos na bochecha
        b.osso("chifre.L", "cabeca", (0.055, 0.605, 1.545))
        h = curva([(0.055, 0.610, 1.540), (0.090, 0.530, 1.620), (0.125, 0.400, 1.660), (0.130, 0.270, 1.640), (0.115, 0.170, 1.690)], 20)
        b.poe(tubo(h, np.linspace(0.030, 0.002, 20) * (1 + 0.10 * np.sin(np.arange(20) * 2.4)), 9), "osso", "g", "chifre.L", tom=lambda p: 0.62 + 0.55 * passo(0.62, 0.25, p[:, 1]), sombra=0.4)
        for y, z, L in ((0.640, 1.425, 0.090), (0.665, 1.395, 0.070), (0.600, 1.455, 0.075)):
            p0 = V(0.115, y, z)
            b.poe(tubo(curva([p0, p0 + V(0.030, -L * 0.6, -0.004), p0 + V(0.035, -L * 1.1, 0.012)], 7), np.linspace(0.013, 0.001, 7), 7), "osso", "g", "cabeca", par=True, sombra=0.3)

    def orelha(b):
        # barbatana no lugar da orelha
        base = V(0.108, 0.612, 1.492)
        raios = [un(V(0.75, -0.65, 0.35)), un(V(0.85, -0.55, 0.0)), un(V(0.70, -0.60, -0.35))]
        P, T = [base], []
        for i, r in enumerate(raios):
            P += [base + r * 0.075, base + r * (0.135 - 0.02 * i)]
            if i < 2:
                m_ = un(raios[i] + raios[i + 1])
                P += [base + m_ * 0.070, base + m_ * 0.100]
        n = 5
        for i in range(n - 1):
            a, c = 1 + i * 2, 1 + (i + 1) * 2
            T += [(0, a, c), (a, a + 1, c), (a + 1, c + 1, c)]
        P, T = np.array(P), np.array(T)
        for lado in (1, -1):
            b.duros.append((P if lado > 0 else P * ESPELHO, T if lado > 0 else T[:, ::-1], "couro", "m", "orelha.L" if lado > 0 else "orelha.R", 1.0, True, 0.2, None))
        for i, r in enumerate(raios):
            b.poe(tubo([base, base + r * (0.140 - 0.02 * i)], [0.0065, 0.002], 6), "osso", "g", "orelha.L", sombra=0.2)

    canino(
        b,
        m=m,
        tronco=dict(
            peito=((0, 0.190, 0.720), (0.180, 0.270, 0.230)),
            dorso=[("peito", (0, 0.270, 0.880), 0.120), ("peito", (0, 0.040, 0.860), 0.130), ("bacia", (0, -0.200, 0.840), 0.128), ("bacia", (0, -0.440, 0.800), 0.120)],
            ventre=[("peito", (0, 0.120, 0.660), 0.150), ("raiz", (0, -0.120, 0.690), 0.140), ("bacia", (0, -0.340, 0.730), 0.115)],
            garupa=((0, -0.440, 0.755), (0.150, 0.180, 0.150)),
            pescoco=[0.150, 0.122, 0.092, 0.082, 0.080],
        ),
        r=dict(escapula=(0.110, 0.240, 0.840), ombro=(0.105, 0.066), pulso=0.046, coxa=(0.150, 0.082), jarrete=0.044, no=1.0, pelo=(nada, nada), pe=pes),
        cabeca=cabeca, orelha=orelha,
        rabo=dict(pts=rabo, raios=[0.115, 0.092, 0.072, 0.054, 0.038, 0.024, 0.008], pelo=nada),
        tufos=lambda b: None,
    )  # fmt: skip
    # espinhos no dorso, do pescoço à ponta do rabo
    linha = curva([(0, 0.590, 1.560), (0, 0.440, 1.360), (0, 0.330, 1.140), (0, 0.230, 1.005), (0, 0.030, 0.985), (0, -0.220, 0.965), (0, -0.450, 0.915), *[(0, y, z + 0.055 - 0.045 * i / 5) for i, (_, y, z) in enumerate(rabo[1:6])]], 60)
    dono = lambda y, z: "cabeca" if z > 1.50 else "pescoco3" if z > 1.32 else "pescoco2" if z > 1.14 else "pescoco1" if z > 1.02 and y > 0.2 else "peito" if y > -0.10 else "bacia" if y > -0.58 else f"rabo{int(np.clip((-y - 0.60) / 0.20, 0, 4)) + 1}"  # noqa: E731
    for i in range(2, 58, 3):
        t = un(linha[i + 1] - linha[i - 1])
        n = un(np.cross(t, (1, 0, 0)))
        if n[2] < 0:
            n = -n
        h = 0.085 * (0.55 + 0.45 * math.sin(math.pi * min(i / 40, 1))) * (1 - 0.45 * (i / 58))
        p0 = linha[i] - n * 0.018
        q = np.array([p0 - t * h * 0.42, p0 + t * h * 0.34, p0 + t * h * 0.62 + n * h * 1.05])
        co = np.concatenate([q + V(0.0075, 0, 0) * k for k in (-1, 1)])
        co[[2, 5], 0] *= 0.15
        b.poe((co, np.array([(0, 1, 2), (3, 5, 4), (0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (2, 5, 0), (0, 5, 3)])), "osso", "g", dono(linha[i][1], linha[i][2]), lisa=False, sombra=0.2, tom=lambda p, z0=p0[2]: 0.75 + 2.2 * np.clip(p[:, 2] - z0, 0, 0.12))
    # ponta do rabo em lança
    p0, t = V(*rabo[-1]), un(V(*rabo[-1]) - V(*rabo[-2]))
    co = np.array([p0 - t * 0.02, p0 + t * 0.045 + V(0.060, 0, 0), p0 + t * 0.165, p0 + t * 0.045 - V(0.060, 0, 0), p0 + t * 0.050 + V(0, 0.004, 0.016), p0 + t * 0.050 - V(0, 0.004, 0.016)])
    b.poe((co, np.array([(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)])), "osso", "g", "rabo5", lisa=False, sombra=0.0)
    asa_de_couro(b, (0.130, 0.160, 0.945), (0.420, 0.020, 1.250), (0.820, 0.200, 1.480), [(1.620, 0.050, 1.560), (1.540, -0.420, 1.360), (1.180, -0.780, 1.180), (0.740, -0.860, 1.050)], raiz=(0.095, -0.330, 0.880), carne=0.040, pelo=nada)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "pescoco", "cabeca", "rabo", "testa", "ponte") * passo(0.15, 0.85, n[:, 2] - 0.15 * n[:, 1])
        manto = np.maximum(manto, q.osso("cotovelo", "pulso", "joelho", "jarrete", "pata", "pe") * passo(0.42, 0.22, z) * 0.8)
        frente = -n[:, 2] + 0.75 * n[:, 1]
        barriga = q("tronco", "ventre", "pescoco", "juba") * passo(0.35, 0.75, np.where(z > 0.95, n[:, 1] * 1.05 - 0.25 * n[:, 2], frente)) * passo(0.17, 0.13, np.abs(x))
        barriga = np.maximum(barriga, q("rabo") * passo(-0.45, -0.75, n[:, 2]))
        barriga = np.maximum(barriga, q("queixo") * passo(0.1, -0.3, n[:, 2]))
        # placas da barriga, em degraus
        s_ = np.where(z > 0.95, z, 0.95 + (0.45 - y))
        degrau = (s_ * 22) % 1
        tom = 1.0 + barriga * (0.10 - 0.26 * passo(0.80, 1.0, degrau)) + (1 - barriga) * 0.05 * np.sin(p @ V(31, 17, 23))
        return tom, manto * (1 - barriga), barriga, np.zeros(len(p))

    b.grava(pinta, filhote=FILHOTE | {"cabeca": [1.42, 1.28, 1.40, 1.36], "olho": [1.75, 1.45, 1.85, 1.0], "chifre": [0.55, 0.45, 0.50, 1.0], "asa": [0.62, 0.62, 0.62, 0.62], "dedo": [0.62, 0.62, 0.62, 0.62], "rabo": [0.95, 0.80, 0.95, 0.72]}, escamas=52, sela=dict(osso="peito", at=[0, 0.965, 0.02], larg=0.20))


def duas_patas(b, m):
    """O esqueleto de quem anda em duas: a bacia é o centro, o pescoço vai para a frente e o rabo equilibra."""
    b.osso("raiz", None, m["raiz"])
    b.osso("bacia", "raiz", m["bacia"])
    b.osso("peito", "raiz", m["peito"])
    pai = "peito"
    for i, p in enumerate(m["pescoco"]):
        b.osso(f"pescoco{i + 1}", pai, p)
        pai = f"pescoco{i + 1}"
    b.osso("cabeca", pai, m["cabeca"])
    for n in ("mandibula", "focinho"):
        if n in m:
            b.osso(n, "cabeca", m[n])
    b.osso("olho.L", "cabeca", m["olho"])
    pai = "bacia"
    for i, p in enumerate(m["rabo"]):
        b.osso(f"rabo{i + 1}", pai, p)
        pai = f"rabo{i + 1}"
    for ns, pai, juntas in ((("quadril.L", "joelho.L", "jarrete.L", "pe.L"), "bacia", m["perna"]), (("braco1.L", "braco2.L", "mao.L"), "peito", m.get("mao", []))):
        for n, p in zip(ns, juntas):
            b.osso(n, pai, p)
            pai = n


@criatura("raptor")
def raptor():
    b = Bicho("raptor", "duas", malha=0.0110, teto=14500, pelo=(0.034, 0.75))
    b.zona(a=("Plumagem", "#c65a2e"), b=("Listras e cauda", "#2c2f4a"), c=("Barriga", "#f3e3c3"), o=("Olhos", "#ffd23f"), k=("Garras", "#241f22"), d=("Dentes", "#fffaf0"), r=("Boca", "#b8433c"), p=("Penas dos braços", "#d8743a"), q=("Ponta das penas", "#2f5f8a"), l=("Pernas", "#d9a05a"))
    m = dict(
        raiz=(0, -0.05, 1.00), bacia=(0, -0.20, 1.00), peito=(0, 0.16, 1.02),
        pescoco=[(0, 0.34, 1.10), (0, 0.44, 1.26), (0, 0.50, 1.42)], cabeca=(0, 0.56, 1.54), mandibula=(0, 0.620, 1.485), focinho=(0, 0.710, 1.530),
        olho=(0.060, 0.680, 1.585),
        rabo=[(0, -0.420, 1.000), (0, -0.640, 1.010), (0, -0.880, 1.030), (0, -1.140, 1.050), (0, -1.420, 1.070)],
        perna=[(0.110, -0.120, 0.900), (0.150, 0.080, 0.640), (0.135, -0.180, 0.330), (0.135, -0.080, 0.060)],
        mao=[(0.120, 0.260, 0.980), (0.170, 0.130, 0.860), (0.185, 0.300, 0.800)],
    )  # fmt: skip
    duas_patas(b, m)
    e = b.e
    # corpo
    e.bola("peito", (0, 0.170, 0.985), (0.130, 0.220, 0.165), parte="tronco", k=0.08, rumo=(0, -1, -0.4))
    e.cone("peito", (0, 0.200, 1.030), (0, -0.080, 1.030), 0.118, 0.118, parte="tronco", k=0.08, rumo=(0, -1, -0.2))
    e.bola("bacia", (0, -0.200, 0.985), (0.128, 0.210, 0.155), parte="tronco", k=0.08, rumo=(0, -1, -0.3))
    nec = [(0, 0.260, 1.040), (0, 0.375, 1.170), (0, 0.450, 1.320), (0, 0.505, 1.450), (0, 0.545, 1.540)]
    for i in range(4):
        e.cone(f"pescoco{min(i + 1, 3)}", nec[i], nec[i + 1], (0.112, 0.084, 0.070, 0.066)[i], (0.084, 0.070, 0.066, 0.064)[i], parte="pescoco", k=0.06, pelo=(0.036, 0.7), rumo=(0, -0.7, -0.8))
    rab = [(0, -0.340, 1.000), (0, -0.560, 1.005), (0, -0.800, 1.025), (0, -1.050, 1.045), (0, -1.320, 1.065), (0, -1.600, 1.085)]
    for i in range(5):
        e.cone(f"rabo{i + 1}", rab[i], rab[i + 1], (0.100, 0.066, 0.045, 0.031, 0.022)[i], (0.066, 0.045, 0.031, 0.022, 0.012)[i], parte="rabo", k=0.03, pelo=(0.026, 0.8))
    # cabeça comprida e baixa
    curto = (0.010, 0.8)
    e.bola("cabeca", (0, 0.605, 1.565), (0.066, 0.098, 0.066), parte="cabeca", k=0.05, pelo=(0.016, 0.8), rumo=(0, -1, 0.1))
    par(e.bola("cabeca", (0.042, 0.605, 1.530), (0.034, 0.070, 0.044), parte="bochecha", k=0.035, pelo=(0.020, 0.7), rumo=(0.3, -1, -0.2)))
    e.cone("focinho", (0, 0.690, 1.545), (0, 0.895, 1.505), 0.050, 0.028, parte="focinho", k=0.035, chato=((1, 0, 0), 0.80), pelo=curto, rumo=(0, -1, 0.1))
    par(e.cone("cabeca", (0.026, 0.735, 1.598), (0.070, 0.650, 1.618), 0.011, 0.014, parte="testa", k=0.02, pelo=curto))
    q = b.pele("mandibula", 700, 0.0095)
    q.cone("mandibula", (0, 0.610, 1.490), (0, 0.870, 1.468), 0.038, 0.019, parte="queixo", k=0.03, chato=((0, 0, 1), 0.72), pelo=(0.008, 0.8), rumo=(0, -1, -0.2))
    meio = V(0, 0.760, 1.492)
    b.poe(globo(meio, (0.022, 0.110, 0.008), 12, 8), "placa", "r", "mandibula", tom=1.2, sombra=0.0)
    b.poe(globo(meio + V(0, 0, 0.012), (0.028, 0.115, 0.007), 12, 8), "placa", "r", "focinho", tom=0.4, sombra=0.0)
    for k in range(6):
        y, x = 0.880 - k * 0.030, 0.014 + 0.0042 * k
        b.poe(tubo([(x, y, 1.500), (x, y, 1.488), (x, y - 0.003, 1.475)], [0.0052, 0.0035, 0.0006], 5), "osso", "d", "focinho", par=True, sombra=0.0)
    b.olho("olho.L", (0.026, 0.672, 1.582), 0.045, (0.86, 0.50, 0.05), 0.030, 0.021, tomba=0.30, iris=1.12, pupila=0.42, grossa=0.0036)
    # crista de penas na cabeça e na nuca
    for i in range(9):
        t = i / 8
        base = V(0, 0.640 - 0.17 * t, 1.625 - 0.10 * t)
        for s in (0, 1):
            d = un(V(0.16 * s, -0.9, 0.85 - 0.75 * t))
            co, tri, tt = pena(base, d, (1, 0, 0), 0.150 - 0.030 * t, 0.034, curva_=-0.08)
            folhas(b, [(co, tri, tt)] if s else [(co, tri, tt)], "fibra", "p", lambda k: "cabeca", zona_ponta="q", corte=0.6)
    # pernas fortes, de escama
    a, j, h, t = (V(*p) for p in m["perna"])
    e.cone("quadril.L", a, j, 0.112, 0.060, parte="coxa", k=0.07, chato=((1, 0, 0), 0.74), pelo=(0.036, 0.7), rumo=(0, -0.5, -1))
    e.cone("joelho.L", j, h, 0.058, 0.028, parte="canela", k=0.035, pelo=(0.012, 0.8), rumo=(0, -0.6, -1))
    e.cone("jarrete.L", h, t + V(0, 0, 0.02), 0.029, 0.027, parte="canela", k=0.02, pelo=(0.0, 0.8))
    e.bola("pe.L", t + V(0, 0.010, -0.018), (0.042, 0.050, 0.032), parte="canela", k=0.02, pelo=(0.0, 0.8))
    for dx, L in ((-0.035, 0.130), (0.030, 0.150)):
        p0 = t + V(dx * 0.5, 0.030, -0.030)
        e.cone("pe.L", p0, p0 + V(dx, L * 0.8, 0.0), 0.023, 0.017, parte="canela", k=0.015, pelo=(0.0, 0.8))
        q0 = p0 + V(dx, L * 0.8, 0.0)
        b.poe(tubo(curva([q0, q0 + V(dx * 0.2, 0.030, 0.006), q0 + V(dx * 0.25, 0.058, -0.022)], 7), np.linspace(0.012, 0.001, 7), 7), "osso", "k", "pe.L", sombra=0.2)
    # a garra em foice, levantada
    p0 = t + V(-0.040, 0.030, 0.000)
    e.cone("pe.L", p0, p0 + V(-0.012, 0.050, 0.035), 0.018, 0.015, parte="canela", k=0.012, pelo=(0.0, 0.8))
    q0 = p0 + V(-0.012, 0.050, 0.035)
    b.poe(tubo(curva([q0, q0 + V(-0.004, 0.030, 0.038), q0 + V(-0.006, 0.075, 0.030), q0 + V(-0.006, 0.098, -0.020)], 12), np.linspace(0.016, 0.001, 12), 8, chato=0.7), "osso", "k", "pe.L", sombra=0.2)
    # braços com penas
    s_, c_, w_ = (V(*p) for p in m["mao"])
    f_ = w_ + V(0.010, 0.080, -0.030)
    e.cone("braco1.L", s_, c_, 0.046, 0.030, parte="braco", k=0.04, pelo=(0.026, 0.7), rumo=(0, -1, -0.6))
    e.cone("braco2.L", c_, w_, 0.029, 0.021, parte="braco", k=0.02, pelo=(0.020, 0.7), rumo=(0, 1, -0.2))
    for dx in (-0.018, 0.0, 0.018):
        q0 = w_ + V(dx, 0.045, -0.016)
        e.cone("mao.L", w_, q0, 0.017, 0.010, parte="canela", k=0.010, pelo=(0.0, 0.8))
        b.poe(tubo(curva([q0, q0 + V(dx * 0.3, 0.030, -0.010), q0 + V(dx * 0.3, 0.046, -0.040)], 6), np.linspace(0.008, 0.0008, 6), 6), "osso", "k", "mao.L", sombra=0.1)
    lista = []
    for i in range(11):
        u = i / 10
        base = mistura(c_, w_, u)
        d = un(V(0.55, -0.80 + 0.45 * u, -0.28))
        lista.append(pena(base, d, un(V(-0.2, -0.3, 1)), 0.250 * (0.75 + 0.35 * math.sin(math.pi * u)), 0.058, curva_=0.12, giro=0.15))
    folhas(b, lista, "fibra", "p", lambda k: "braco2.L", zona_ponta="q", corte=0.55)
    curtas = [pena(mistura(c_, w_, (i + 0.5) / 8) + V(0, 0, 0.012), un(V(0.55, -0.60 + 0.3 * i / 8, -0.20)), un(V(-0.2, -0.3, 1)), 0.120, 0.050, curva_=0.12, giro=0.15) for i in range(8)]
    folhas(b, curtas, "fibra", "p", lambda k: "braco2.L")
    # leque de penas no fim do rabo
    leque = {}
    for i in range(15):
        u = 0.30 + 0.70 * i / 14
        base = np.array([np.interp(u, np.linspace(0, 1, 6), np.array(rab)[:, k]) for k in range(3)])
        o = f"rabo{min(int(u * 5), 4) + 1}"
        L = 0.150 + 0.150 * u
        leque.setdefault(o, []).append(pena(base + V(0.006, 0, 0.006), un(V(0.75 - 0.45 * u, -1, 0.02)), (0, 0, 1), L, 0.060, curva_=0.05, giro=0.10))
    for o, ls in leque.items():
        n0 = len(b.duros)
        folhas(b, ls, "fibra", "p", lambda k, o=o: o, zona_ponta="q", corte=0.55)
        for i in range(n0, len(b.duros)):  # o rabo é um só: os dois lados andam com o mesmo osso
            pass

    def pinta(p, n, q, nome):
        x, y, z = p.T
        corpo = q("tronco", "coxa", "pescoco")
        lista = passo(0.25, 0.65, np.sin(y * 30 + np.sin(z * 10) * 1.2)) * corpo * passo(-0.2, 0.4, n[:, 2]) * 0.95
        lista = np.maximum(lista, q("rabo") * passo(0.0, 0.5, np.sin(y * 26)))
        lista = np.maximum(lista, q("cabeca", "bochecha", "testa") * passo(0.028, 0.012, np.abs(z - 1.570 + 0.10 * (0.70 - y))) * passo(0.60, 0.66, y))
        barriga = q("tronco", "coxa") * passo(0.0, -0.55, n[:, 2])
        barriga = np.maximum(barriga, q("pescoco") * passo(0.15, 0.65, n[:, 1] - 0.3 * n[:, 2]))
        barriga = np.maximum(barriga, q("queixo"))
        barriga = np.maximum(barriga, q("focinho") * passo(1.520, 1.500, z))
        perna = q("canela")
        tom = 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)) - perna * (0.10 + 0.12 * passo(0.3, 0.8, np.sin(z * 120)))
        return tom, lista * (1 - barriga) * (1 - perna), np.maximum(barriga, perna * 0.75)

    b.grava(pinta, filhote=FILHOTE | {"cabeca": [1.45, 1.30, 1.42, 1.38], "olho": [1.70, 1.45, 1.80, 1.0], "focinho": [1.20, 0.78, 1.15, 1.0], "mandibula": [1.20, 0.82, 1.1, 1.0], "rabo": [0.9, 0.75, 0.9, 0.70], "braco": [0.8, 0.8, 0.8, 0.8], "mao": [0.9, 0.9, 0.9, 0.9]}, sela=dict(osso="peito", at=[0, 1.135, 0.02], larg=0.15))


def ave(b, m, corpo, cabeca, asa, rabo, pernas_=True, escala_asa=1.0):
    """Corpo de pássaro em pé no ar: peito para a frente, asas abertas e cauda em leque."""
    e = b.e
    duas_patas(b, m)
    for o, c, r in corpo:
        e.bola(o, c, r, parte="tronco", k=0.08, rumo=(0, -0.5, -1))
    cabeca(b)
    asa_de_penas(b, *asa["pts"], larga=asa["larga"], longa=asa["longa"], media=asa["media"], carne=asa["carne"], pelo=asa.get("pelo", (0.018, 0.7)), tras=asa.get("tras", (0.05, -0.75, -0.65)))
    if rabo:
        ls = []
        for i in range(rabo["n"]):
            u = i / (rabo["n"] - 1) * 2 - 1
            if u < -0.01:
                continue
            d = un(V(u * rabo["abre"], *rabo["rumo"][1:]))
            ls.append(pena(V(u * 0.02, *rabo["base"][1:]), d, rabo.get("cima", (0, 0.6, 0.8)), rabo["comp"] * (1 - 0.18 * u * u), rabo["larg"], curva_=rabo.get("curva", 0.05)))
        n0 = len(b.duros)
        folhas(b, ls, "fibra", "p", lambda k: "rabo1", zona_ponta="q", corte=rabo.get("corte", 0.6))
        del n0


def pes_de_ave(b, m, r=0.014, dedo=0.055, zona="l"):
    a, j, h, t = (V(*p) for p in m["perna"])
    b.e.cone("quadril.L", a, j, 0.050, 0.030, parte="coxa", k=0.04, rumo=(0, 0, -1))
    b.poe(tubo([j, h, t], [r * 1.15, r, r], 8), "couro", zona, "jarrete.L", sombra=0.3)
    for ang, L in ((-0.5, 1), (0.0, 1.1), (0.5, 1), (math.pi, 0.7)):
        d = V(math.sin(ang), math.cos(ang), 0)
        b.poe(tubo(curva([t, t + d * dedo * L * 0.6 + V(0, 0, 0.004), t + d * dedo * L + V(0, 0, -0.010)], 6), np.linspace(r, r * 0.7, 6), 7), "couro", zona, "pe.L", sombra=0.2)
        q0 = t + d * dedo * L + V(0, 0, -0.010)
        b.poe(tubo([q0, q0 + d * 0.014 + V(0, 0, -0.012), q0 + d * 0.014 + V(0, 0, -0.030)], [r * 0.62, r * 0.45, 0.0006], 6), "osso", "k", "pe.L", sombra=0.0)


#: Um pássaro a voar parado, do tamanho de meia cernelha.
AVE = dict(
    raiz=(0, 0.0, 1.00), bacia=(0, -0.06, 0.88), peito=(0, 0.04, 1.06), pescoco=[(0, 0.05, 1.20)], cabeca=(0, 0.06, 1.28), focinho=(0, 0.155, 1.300), mandibula=(0, 0.140, 1.275),
    olho=(0.060, 0.130, 1.340), rabo=[(0, -0.130, 0.830), (0, -0.200, 0.700)],
    perna=[(0.060, 0.000, 0.860), (0.070, 0.040, 0.780), (0.070, 0.020, 0.700), (0.070, 0.050, 0.630)],
)  # fmt: skip

FILHOTE_AVE = {
    "cabeca": [1.30, 1.25, 1.28, 1.26], "olho": [1.35, 1.30, 1.40, 1.0], "focinho": [1.0, 0.85, 1.0, 1.0], "peito": [1.05, 1.02, 0.90, 0.85], "bacia": [1.05, 1.0, 0.92, 0.9],
    "asa": [0.62, 0.62, 0.62, 0.62], "pena": [0.60, 0.60, 0.60, 1.0], "rabo": [0.70, 0.60, 0.60, 0.7], "pescoco": [1.0, 1.0, 1.0, 0.8],
}  # fmt: skip


@criatura("corvo")
def corvo():
    b = Bicho("corvo", "voa", malha=0.0105, teto=9000, pelo=(0.026, 0.7))
    b.zona(a=("Plumagem", "#2b2440"), b=("Reflexo", "#4a3a7a"), c=("Peito", "#3a3052"), f=("Eclipse", "#ffb347"), o=("Olhos", "#ffb347"), k=("Bico e garras", "#17141f"), l=("Pés", "#2a2533"), p=("Penas", "#332a4e"), q=("Ponta das penas", "#6a4fb0"))

    def cabeca(b):
        e = b.e
        e.cone("pescoco1", (0, 0.040, 1.130), (0, 0.060, 1.290), 0.110, 0.092, parte="pescoco", k=0.07, pelo=(0.036, 0.6), rumo=(0, -0.3, -1))
        e.bola("cabeca", (0, 0.070, 1.320), (0.094, 0.104, 0.088), parte="cabeca", k=0.05, pelo=(0.018, 0.75), rumo=(0, -1, -0.2))
        bico = curva([(0, 0.145, 1.318), (0, 0.235, 1.318), (0, 0.310, 1.285)], 12)
        b.poe(tubo(bico, np.linspace(0.040, 0.003, 12), 12, chato=0.78, cima=(1, 0, 0)), "placa", "k", "focinho", sombra=0.3)
        b.poe(tubo(curva([(0, 0.140, 1.292), (0, 0.220, 1.287), (0, 0.275, 1.276)], 10), np.linspace(0.026, 0.003, 10), 10, chato=0.6, cima=(0, 0, 1)), "placa", "k", "mandibula", tom=0.85, sombra=0.3)
        b.olho("olho.L", (0.048, 0.090, 1.335), 0.054, (0.80, 0.58, 0.06), 0.032, 0.027, tomba=0.18, iris=1.05, pupila=0.9, grossa=0.0034, brilho=0.35)
        for i in range(7):  # gola arrepiada
            a = math.pi * (0.08 + 0.80 * i / 6)
            f = V(math.sin(a), math.cos(a), 0)
            e.tufo("pescoco1", V(0, 0.045, 1.175) + f * 0.095, f * 0.7 + V(0, 0, -1), 0.090, 0.024, parte="juba", pelo=(0.018, 0.7))
            for v in e.v[-2:]:
                v.dois = True

    m = AVE
    ave(b, m, [("peito", (0, 0.030, 1.050), (0.132, 0.128, 0.165)), ("bacia", (0, -0.050, 0.900), (0.108, 0.118, 0.130))], cabeca, dict(pts=((0.095, -0.010, 1.110), (0.330, -0.050, 1.270), (0.640, 0.010, 1.330), (1.080, -0.110, 1.240)), larga=0.080, longa=0.470, media=0.40, carne=0.030), dict(n=9, abre=0.42, base=(0, -0.120, 0.840), rumo=(0, -0.50, -0.85), comp=0.430, larg=0.085))
    pes_de_ave(b, m)
    # o anel do eclipse atrás da cabeça
    a = np.linspace(0, 2 * math.pi, 50)
    c = V(0, -0.085, 1.330)
    anel = np.c_[np.sin(a) * 0.205, np.full(50, 0.0), np.cos(a) * 0.205] + c
    b.osso("halo", "cabeca", c)
    b.poe(tubo(anel, 0.0072 * (1 + 0.6 * np.maximum(np.cos(a - 0.8), 0)), 8), "luz", "f", "halo", sombra=0.0, so="adulto")
    for i in range(12):
        t = i * math.pi / 6
        d = V(math.sin(t), 0, math.cos(t))
        b.poe(tubo([c + d * 0.225, c + d * (0.262 + 0.022 * (i % 2))], [0.0062, 0.0008], 5), "luz", "f", "halo", sombra=0.0, so="adulto")

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "cabeca", "pescoco", "asa") * passo(0.1, 0.8, n[:, 2] - 0.6 * n[:, 1])
        peito = q("tronco", "juba", "pescoco") * passo(0.2, 0.8, n[:, 1])
        return 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)), manto * (1 - peito), peito

    b.grava(pinta, filhote=FILHOTE_AVE)


@criatura("coruja")
def coruja():
    b = Bicho("coruja", "voa", malha=0.0105, teto=9500, pelo=(0.024, 0.7))
    b.zona(a=("Plumagem", "#f0ebe0"), b=("Pintas e testa", "#b98a4e"), c=("Peito", "#fffaf0"), o=("Olhos", "#ffb52e"), k=("Bico e garras", "#3a3230"), g=("Latão", "#d9a441"), h=("Cobre", "#b0602e"), l=("Pés", "#c9954a"), p=("Penas", "#e9e2d2"), q=("Ponta das penas", "#a9793e"))

    def cabeca(b):
        e = b.e
        e.cone("pescoco1", (0, 0.020, 1.120), (0, 0.040, 1.300), 0.125, 0.125, parte="pescoco", k=0.08, pelo=(0.030, 0.6), rumo=(0, -0.2, -1))
        e.bola("cabeca", (0, 0.045, 1.335), (0.150, 0.125, 0.120), parte="cabeca", k=0.06, pelo=(0.020, 0.75), rumo=(0, -1, -0.2))
        par(e.bola("cabeca", (0.066, 0.115, 1.340), (0.072, 0.055, 0.076), parte="disco", k=0.03, pelo=(0.010, 0.6), rumo=(1, 0, 0)))
        for s in (1,):
            e.cone("cabeca", (0.092, 0.055, 1.430), (0.150, 0.030, 1.560), 0.036, 0.004, parte="penacho", k=0.03, pelo=(0.016, 0.8), rumo=(0.3, -0.1, 1))
            e.v[-1].dois = True
        b.poe(tubo(curva([(0, 0.150, 1.330), (0, 0.200, 1.312), (0, 0.205, 1.268)], 10), np.linspace(0.022, 0.002, 10), 10, chato=0.8), "placa", "k", "focinho", sombra=0.2)
        b.olho("olho.L", (0.062, 0.098, 1.346), 0.074, (0.34, 0.94, 0.02), 0.047, 0.047, tomba=0.0, canto=1.0, iris=0.98, pupila=1.15, grossa=0.0040, palpebra=1.04, brilho=0.10)
        # um monóculo de latão, de relojoeira
        n_ = un(V(0.34, 0.94, 0.02))
        c0 = V(0.062, 0.098, 1.346) + n_ * 0.084
        mm = base_de(n_)
        a = np.linspace(0, 2 * math.pi, 40)
        aro = c0 + np.cos(a)[:, None] * mm[:, 0] * 0.060 + np.sin(a)[:, None] * mm[:, 2] * 0.060
        b.poe(tubo(aro, 0.0085, 8), "metal", "g", "cabeca", par=False, sombra=0.0)
        for t in np.linspace(0, 2 * math.pi, 9)[:-1]:
            b.poe(globo(c0 + mm[:, 0] * math.cos(t) * 0.060 + mm[:, 2] * math.sin(t) * 0.060 + n_ * 0.007, 0.0052, 8, 6), "metal", "h", "cabeca", par=False, sombra=0.0)

    m = AVE
    ave(b, m, [("peito", (0, 0.020, 1.040), (0.150, 0.135, 0.175)), ("bacia", (0, -0.030, 0.890), (0.120, 0.120, 0.130))], cabeca, dict(pts=((0.110, -0.020, 1.110), (0.330, -0.060, 1.250), (0.600, 0.000, 1.300), (0.980, -0.110, 1.200)), larga=0.092, longa=0.440, media=0.42, carne=0.034), dict(n=7, abre=0.45, base=(0, -0.110, 0.840), rumo=(0, -0.45, -0.9), comp=0.300, larg=0.095))
    pes_de_ave(b, m, r=0.017, dedo=0.058)
    # engrenagens: uma no peito, girando, e as juntas das asas
    def engrenagem(c, n_, r, dentes, esp, zona, osso, furo=0.45):
        mm = base_de(n_)
        k = dentes * 4
        a = np.linspace(0, 2 * math.pi, k, endpoint=False)
        fora_ = np.where((np.arange(k) % 4) < 2, r, r * 0.80)
        an = lambda rr, h: V(*c) + (np.cos(a) * rr)[:, None] * mm[:, 0] + (np.sin(a) * rr)[:, None] * mm[:, 2] + un(V(*n_)) * h  # noqa: E731
        co = np.concatenate([an(fora_, -esp), an(fora_, esp), an(np.full(k, r * furo), esp), an(np.full(k, r * furo), -esp)])
        tri = [t for j in range(4) for i in range(k) for t in ((j * k + i, j * k + (i + 1) % k, ((j + 1) % 4) * k + i), (j * k + (i + 1) % k, ((j + 1) % 4) * k + (i + 1) % k, ((j + 1) % 4) * k + i))]
        b.poe((co, np.array(tri)), "metal", zona, osso, lisa=False, sombra=0.0)

    b.osso("engrenagem1", "peito", (0, 0.192, 1.076))
    engrenagem((0, 0.192, 1.076), (0, 0.97, 0.20), 0.066, 10, 0.010, "g", "engrenagem1")
    b.poe(globo((0, 0.200, 1.077), (0.025, 0.014, 0.025), 16, 10), "metal", "h", "engrenagem1", sombra=0.0)
    b.osso("engrenagem2", "peito", (0.066, 0.176, 0.985))
    engrenagem((0.066, 0.176, 0.985), (0.35, 0.92, 0.05), 0.040, 8, 0.009, "h", "engrenagem2")
    b.poe(globo((0.330, -0.045, 1.275), (0.032, 0.024, 0.030), 14, 10), "metal", "g", "asa2.L", sombra=0.0)
    # corda nas costas
    b.osso("chave", "peito", (0, -0.150, 1.080))
    b.poe(tubo([(0, -0.110, 1.080), (0, -0.215, 1.090)], 0.0085, 8), "metal", "g", "chave", sombra=0.0)
    a = np.linspace(0, 2 * math.pi, 24)
    b.poe(tubo(np.c_[np.cos(a) * 0.030 + 0.034, np.full(24, -0.222), np.sin(a) * 0.026 + 1.091], 0.0065, 7), "metal", "g", "chave", par=True, sombra=0.0)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        pintas = passo(0.55, 0.75, np.sin(x * 70) * np.sin(z * 58 + np.floor(x * 11) * 1.7) + 0.0) * q("tronco", "pescoco") * passo(0.0, 0.5, n[:, 1])
        manto = q("cabeca", "pescoco", "tronco") * passo(0.2, 0.9, n[:, 2] - 0.7 * n[:, 1]) * 0.75
        aro_ = q("disco", "palpebra") * passo(0.060, 0.074, np.hypot(np.abs(x) - 0.070, z - 1.342)) * 0.9
        manto = np.maximum.reduce([manto, pintas, aro_, q("penacho") * 0.8])
        peito = np.maximum(q("tronco") * passo(0.2, 0.8, n[:, 1]), q("disco", "palpebra"))
        return 1.0 + 0.04 * np.sin(p @ V(31, 17, 23)), manto, peito * (1 - manto)

    b.grava(pinta, filhote=FILHOTE_AVE)


@criatura("fenix")
def fenix():
    b = Bicho("fenix", "voa", malha=0.0105, teto=9500, pelo=(0.028, 0.7))
    b.zona(a=("Plumagem", "#d8321f"), b=("Costas", "#8f1424"), c=("Peito", "#ffb02e"), f=("Chama", "#ffd75a"), o=("Olhos", "#fff0a0"), k=("Bico e garras", "#f0a030"), l=("Pés", "#e08a24"), p=("Penas", "#e8431f"), q=("Ponta das penas", "#ffc23a"))

    def cabeca(b):
        e = b.e
        e.cone("pescoco1", (0, 0.040, 1.110), (0, 0.080, 1.300), 0.098, 0.066, parte="pescoco", k=0.07, pelo=(0.032, 0.6), rumo=(0, -0.3, -1))
        e.bola("cabeca", (0, 0.095, 1.335), (0.076, 0.092, 0.074), parte="cabeca", k=0.05, pelo=(0.016, 0.75), rumo=(0, -1, -0.1))
        b.poe(tubo(curva([(0, 0.165, 1.338), (0, 0.235, 1.335), (0, 0.275, 1.285)], 12), np.linspace(0.031, 0.002, 12), 12, chato=0.75, cima=(1, 0, 0)), "placa", "k", "focinho", sombra=0.2)
        b.poe(tubo(curva([(0, 0.160, 1.314), (0, 0.215, 1.306), (0, 0.240, 1.294)], 8), np.linspace(0.020, 0.003, 8), 10, chato=0.6), "placa", "k", "mandibula", tom=0.85, sombra=0.2)
        b.olho("olho.L", (0.038, 0.112, 1.348), 0.048, (0.80, 0.58, 0.05), 0.029, 0.022, tomba=0.34, iris=1.10, pupila=0.7, grossa=0.0034, brilho=0.55)
        ls = []
        for i in range(5):  # crista
            t = i / 4
            ls.append(pena(V(0.006, 0.090 - 0.05 * t, 1.395 - 0.02 * t), un(V(0.10 + 0.16 * t, -0.75, 0.95 - 0.7 * t)), (1, 0, 0), 0.250 - 0.05 * abs(t - 0.3), 0.036, curva_=-0.22))
        folhas(b, ls, "fibra", "q", lambda k: "cabeca", zona_ponta="q")

    m = AVE | dict(rabo=[(0, -0.120, 0.830), (0, -0.230, 0.560), (0, -0.300, 0.250)])
    ave(b, m, [("peito", (0, 0.030, 1.045), (0.118, 0.120, 0.160)), ("bacia", (0, -0.045, 0.895), (0.096, 0.108, 0.126))], cabeca, dict(pts=((0.090, -0.010, 1.110), (0.360, -0.050, 1.320), (0.700, 0.020, 1.430), (1.240, -0.120, 1.420)), larga=0.092, longa=0.560, media=0.44, carne=0.030, tras=(0.10, -0.70, -0.72)), dict(n=9, abre=0.50, base=(0, -0.110, 0.840), rumo=(0, -0.45, -0.9), comp=0.330, larg=0.070))
    pes_de_ave(b, m)
    # três plumas compridas, com um olho de fogo na ponta
    for i, (dx, L) in enumerate(((0.0, 0.78), (0.10, 0.66), (0.20, 0.52))):
        c = curva([(dx * 0.10, -0.115, 0.840), (dx * 0.6, -0.210, 0.840 - L * 0.35), (dx * 1.0, -0.300, 0.840 - L * 0.72), (dx * 1.5, -0.300, 0.840 - L * 1.0)], 22)
        osso = lambda p: {"rabo1": passo(0.60, 0.75, p[:, 2]), "rabo2": np.clip(1 - np.abs(p[:, 2] - 0.50) / 0.22, 0, 1), "rabo3": passo(0.42, 0.25, p[:, 2]) + 1e-4}  # noqa: E731
        w = np.array([0.012, 0.024, 0.030, 0.032, 0.032, 0.030, 0.028, 0.026, 0.025, 0.024, 0.023, 0.022, 0.021, 0.020, 0.020, 0.026, 0.046, 0.062, 0.066, 0.054, 0.032, 0.004])
        P = np.concatenate([c + V(1, 0, 0) * w[:, None] * s - V(0, -0.012, 0) * abs(s) for s in (-1, 0, 1)])
        T = [t for j in range(21) for k in range(2) for t in ((k * 22 + j, (k + 1) * 22 + j, k * 22 + j + 1), ((k + 1) * 22 + j, (k + 1) * 22 + j + 1, k * 22 + j + 1))]
        soma = lambda p, f=osso: (lambda d: {k: v / sum(d.values()) for k, v in d.items()})(f(p))  # noqa: E731
        b.poe((P, np.array(T)), "fibra", "p", soma, par=dx > 0, sombra=0.0, tom=lambda p: 0.85 + 0.3 * passo(0.7, 0.2, p[:, 2]))
        b.poe(globo(c[18] + V(0, 0.010, 0), (0.030, 0.008, 0.034), 14, 8), "luz", "f", "rabo3", par=dx > 0, sombra=0.0)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "pescoco", "cabeca", "asa") * passo(0.1, 0.85, n[:, 2] - 0.7 * n[:, 1]) * 0.85
        peito = q("tronco", "pescoco") * passo(0.15, 0.75, n[:, 1])
        tom = 1.0 + 0.20 * passo(0.35, 1.0, peito * passo(1.20, 0.94, z))
        return tom, manto * (1 - peito), peito

    b.grava(pinta, filhote=FILHOTE_AVE | {"rabo": [0.62, 0.55, 0.45, 0.5]})


@criatura("morcego")
def morcego():
    b = Bicho("morcego", "voa", malha=0.0105, teto=8500, pelo=(0.036, 0.65))
    b.zona(a=("Pelagem", "#7a52c8"), b=("Costas e orelhas", "#3f2a78"), c=("Barriga", "#c9b2f2"), o=("Olhos", "#ffd23f"), k=("Garras e focinho", "#2a1d42"), d=("Dentes", "#fffaf0"), r=("Boca", "#e0708a"), m=("Asas", "#4f3594"))
    m = AVE | dict(orelha=None)
    duas_patas(b, m)
    b.osso("orelha.L", "cabeca", (0.075, 0.055, 1.400))
    e = b.e
    e.bola("peito", (0, 0.020, 1.045), (0.130, 0.120, 0.150), parte="tronco", k=0.08, rumo=(0, -0.3, -1))
    e.bola("bacia", (0, -0.020, 0.910), (0.100, 0.100, 0.115), parte="tronco", k=0.08, rumo=(0, -0.2, -1))
    e.cone("pescoco1", (0, 0.030, 1.130), (0, 0.050, 1.270), 0.110, 0.105, parte="pescoco", k=0.08, pelo=(0.050, 0.6), rumo=(0, -0.2, -1))
    e.bola("cabeca", (0, 0.065, 1.325), (0.128, 0.116, 0.108), parte="cabeca", k=0.05, pelo=(0.028, 0.75), rumo=(0, -1, 0.1))
    e.bola("focinho", (0, 0.160, 1.300), (0.052, 0.042, 0.036), parte="focinho", k=0.03, pelo=(0.010, 0.8), rumo=(0, -1, 0.1))
    q = b.pele("mandibula", 400, 0.010)
    q.cone("mandibula", (0, 0.105, 1.258), (0, 0.162, 1.264), 0.034, 0.022, parte="queixo", k=0.03, pelo=(0.010, 0.8), rumo=(0, -1, 0))
    b.poe(globo((0, 0.150, 1.272), (0.026, 0.034, 0.008), 12, 8), "placa", "r", "mandibula", tom=1.2, sombra=0.0)
    b.poe(globo((0, 0.203, 1.313), (0.017, 0.010, 0.012), 12, 8), "placa", "k", "focinho", sombra=0.0)
    b.poe(tubo([(0.019, 0.188, 1.284), (0.019, 0.190, 1.268), (0.018, 0.188, 1.254)], [0.0058, 0.0040, 0.0006], 6), "osso", "d", "focinho", par=True, sombra=0.0)
    b.olho("olho.L", (0.050, 0.098, 1.338), 0.066, (0.46, 0.89, 0.04), 0.042, 0.037, tomba=0.16, iris=1.04, pupila=0.55, grossa=0.0036)
    orelha_de_lobo(b, base=(0.080, 0.050, 1.395), ponta=(0.170, 0.030, 1.620), larg=0.074, frente=(0.25, 0.96, 0.10), fundo=0.028, pelo=(0.012, 0.8), dentro=3)
    for i in range(6):
        a = math.pi * (0.06 + 0.60 * i / 5)
        f = V(math.sin(a), math.cos(a), 0)
        e.tufo("pescoco1", V(0, 0.040, 1.170) + f * 0.098, f * 0.75 + V(0, 0, -0.9), 0.095, 0.026, parte="juba", pelo=(0.024, 0.65))
        for v in e.v[-2:]:
            v.dois = True
    asa_de_couro(b, (0.095, 0.000, 1.110), (0.300, -0.030, 1.260), (0.560, 0.010, 1.400), [(1.020, -0.050, 1.480), (0.960, -0.120, 1.160), (0.700, -0.160, 0.940), (0.380, -0.150, 0.850)], raiz=(0.070, -0.060, 0.860), carne=0.022, pelo=(0.010, 0.7))
    a, j, h, t = (V(*p) for p in m["perna"])
    e.cone("quadril.L", a, j, 0.044, 0.026, parte="coxa", k=0.04, rumo=(0, 0, -1))
    e.cone("jarrete.L", j, t + V(0, 0, 0.03), 0.020, 0.018, parte="perna", k=0.02, pelo=(0.010, 0.7), rumo=(0, 0, -1))
    for dx in (-0.018, 0.0, 0.018):
        p0 = t + V(dx * 0.6, 0.006, 0.026)
        b.poe(tubo(curva([p0, p0 + V(dx * 0.5, 0.020, -0.016), p0 + V(dx * 0.6, 0.014, -0.044)], 6), np.linspace(0.008, 0.0008, 6), 6), "osso", "k", "pe.L", sombra=0.0)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        manto = q("tronco", "cabeca", "pescoco") * passo(0.1, 0.8, n[:, 2] - 0.7 * n[:, 1]) * 0.85
        manto = np.maximum(manto, q("orelha") * passo(0.2, -0.3, n[:, 1]))
        barriga = np.maximum(q("tronco", "juba", "pescoco") * passo(0.1, 0.7, n[:, 1]), q("ouvido", "focinho", "queixo") * 0.8)
        barriga = np.maximum(barriga, q("orelha") * passo(0.0, 0.5, n[:, 1]) * 0.8)
        return 1.0 + 0.04 * np.sin(p @ V(31, 17, 23)), manto * (1 - barriga), barriga

    b.grava(pinta, filhote=FILHOTE_AVE | {"dedo": [0.66, 0.66, 0.66, 0.66], "asa": [0.66, 0.66, 0.66, 0.66], "orelha": [1.15, 1.1, 1.05, 1.0]})


if __name__ == "__main__":
    roda()
