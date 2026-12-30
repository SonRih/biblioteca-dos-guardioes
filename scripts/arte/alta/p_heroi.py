"""Herói lendário — Aurel, o Bastião da Alvorada.

Conceito: o último guardião de um portão, que virou ele próprio a muralha.
Silhueta: triângulo largo no alto; ombro esquerdo em asa de aço, escudo-torre, manto só de um lado.
Paleta: marfim esmaltado, ouro velho, azul profundo, couro. Domina: a asa e o escudo com o sol nascente.
"""

from arsenal import *  # noqa: F403
from fios import *  # noqa: F403
from rua import calca_cargo, cinto, luvas

MARFIM, OURO, AZUL, NOITE, COURO, ACO = "#ddd4c0", "#c08a35", "#1f4487", "#1a2338", "#57341f", "#8b94a3"


def cabelos():
    """Juba ondulada até o ombro, com risca à direita dele: sai da testa, dá volume no alto e cai para trás."""
    c = Cabeleira("#38210f", "#7d4f27", "#dca75f", 11, 0.80)
    c.couro(lambda a: float(np.interp(abs(a), (0, 45, 66, 78, 100, 130, 180), (45, 41, 31, 5, 6, -16, -28))))
    g = lambda s: float(c.rnd.normal(0, s))  # noqa: E731
    # frente: nasce na linha da testa, sobe pouco e corre para trás, para os dois lados da risca
    for az, el, comp, larg, sobe, lado in ((-12, 47, 0.84, 0.052, 0.80, -0.10), (4, 47, 0.88, 0.056, 0.90, 0.16), (19, 46, 0.88, 0.056, 0.78, 0.24), (34, 44, 0.84, 0.054, 0.58, 0.32), (49, 40, 0.80, 0.050, 0.36, 0.38), (62, 34, 0.74, 0.046, 0.12, 0.36), (-28, 45, 0.82, 0.052, 0.64, -0.22), (-43, 42, 0.78, 0.050, 0.44, -0.32), (-57, 37, 0.74, 0.046, 0.18, -0.36)):
        c.tufo(guia(az, el, (lado, 0.90, sobe), comp, 0.92, 0.034, 0.020, az), larg, 5, junta=0.45, espalha=0.016)
    # topo e coroa: a camada de cima, a mais longa
    for az, el, comp, larg in ((14, 64, 0.92, 0.058), (-20, 62, 0.88, 0.056), (52, 60, 0.86, 0.056), (-58, 58, 0.84, 0.056), (96, 58, 0.80, 0.054), (-100, 58, 0.80, 0.054), (140, 64, 0.78, 0.056), (-142, 64, 0.78, 0.056), (180, 72, 0.80, 0.058), (60, 84, 0.84, 0.054), (-110, 82, 0.82, 0.054)):
        w = rumo_(az)
        c.tufo(guia(az, el, w * 0.16 + [0, 0.95, 0.06], comp, 0.95, 0.030 + abs(g(0.006)), 0.024, az), larg, 5, junta=0.42, espalha=0.020)
    # lados: passam por trás da orelha e pousam no ombro
    for s in (1, -1):
        for az, el, comp in ((74, 30, 0.58), (88, 24, 0.58), (102, 18, 0.56)):
            c.tufo(guia(s * az, el, (s * 0.25, 0.60, -0.60), comp, 0.80, 0.020, 0.020, az * s), 0.046, 4, junta=0.42, espalha=0.014)
        c.fio(guia(s * 66, 33, (s * 0.35, -0.05, -0.85), 0.42, 0.85, 0.022, 0.020, s), 0.012)
    # costas: camadas por baixo, que dão corpo
    for el, a0, a1, n, comp in ((40, 104, 256, 7, 0.68), (16, 112, 248, 7, 0.58), (-6, 126, 234, 5, 0.44)):
        for i in range(n):
            az = a0 + (a1 - a0) * i / (n - 1) + g(3)
            c.tufo(guia(az, el + g(2), rumo_(az) * 0.25 + [0, 0.30, -0.80], comp * (1 + g(0.07)), 0.75, 0.020 + abs(g(0.006)), 0.020, i), 0.054, 4, junta=0.40, espalha=0.016)
    # dois fios que escapam para a testa
    c.fio(guia(-10, 47, (-0.55, -0.55, 0.10), 0.30, 1.1, 0.018, 0.016, 2), 0.010)
    c.fio(guia(10, 47, (0.75, -0.50, 0.12), 0.36, 1.1, 0.020, 0.016, 5), 0.011)
    return c


def barba():
    """Barba cheia: mechas curtas que descem e se juntam sob o queixo, e bigode em duas asas."""
    return barba_cheia("#38210f", "#6b4222", "#a86f38")


def asa(lado):
    """O ombro em três fileiras de penas de aço, que sobem e se abrem para fora."""
    j = J[f"upperarm01.{tag(lado)}"]
    out = []
    osso = f"ombro.{tag(lado)}"
    for fila, (n, comp, larg, a0, a1, afasta_) in enumerate(((8, 0.86, 0.074, 80, -30, 0.105), (7, 0.58, 0.070, 74, -28, 0.145), (6, 0.34, 0.064, 66, -22, 0.180))):
        for i in range(n):
            f = i / (n - 1)
            a = math.radians(a0 + (a1 - a0) * f)
            size = comp * (1 - 0.42 * f**1.3)
            way = np.array([lado * math.cos(a), 0.30 + 0.10 * f, math.sin(a)])
            way /= np.linalg.norm(way)
            base = j + np.array([lado * (0.015 + 0.045 * f), -0.055 + 0.030 * f - fila * 0.022, 0.095 - 0.12 * f + fila * 0.012])
            fora = np.array([lado * 0.22, -1.0, 0.22])
            t = np.linspace(0, 1, 18)
            bend = np.array([0, 0.16, 0.10 * (1 - f)])
            path = base + way * (size * t)[:, None] + bend * (t**2)[:, None] * size + fora * 0.02 * (1 - t)[:, None]
            w = larg * np.interp(t, (0, 0.25, 0.70, 0.88, 0.96, 1.0), (0.45, 0.80, 1.0, 0.80, 0.42, 0.02))
            out.append(veste(folha(path + fora * -0.005, fora, w * 1.14 + 0.002, 0.007, graus=50), OURO, "metal", presa=osso, max=300))
            out.append(veste(folha(path + fora * 0.004, fora, w, 0.013, graus=50), MARFIM if fila != 1 else AZUL, "esmalte", presa=osso, max=400))
            out.append(veste(tubo(path[:-1] + fora * 0.015, 0.0065 * (1 - t[:-1]) + 0.0015, 6), OURO, "metal", presa=osso, max=260))
        _ = afasta_
    # a placa que fecha a raiz das penas
    e = Esfera(j + np.array([0, -0.005, 0.0]), (0.195, 0.200, 0.205), (lado * 0.55, -0.35, 0.80))
    p = placa_esfera(e, [(-0.72, -0.62), (0, -0.92), (0.72, -0.62), (1.02, 0.10), (0.60, 0.66), (0, 0.92), (-0.60, 0.66), (-1.02, 0.10)], off=0.045, esp=0.016, bojo=0.034, borda=0.009, passo=0.011, alisa=1)
    out += [veste(p[0], MARFIM, "esmalte", presa=osso), veste(p[1], OURO, "metal", presa=osso)]
    q, n = e.raio(e.projeta(0, 0.0)[0], 0)
    out.append(veste(tubo([q + n * d for d in (0.070, 0.078, 0.094, 0.100)], [0.020, 0.044, 0.030, 0.006], 18), OURO, "metal", presa=osso))
    return out


def escudo():
    """Escudo-torre com o sol nascendo atrás da muralha."""
    a, b = J["lowerarm01.L"], J["wrist.L"]
    d = (b - a) / np.linalg.norm(b - a)
    n = np.array([0.55, -0.90, 0.0])
    n = n - d * (n @ d) * 0.6
    c = (a + b) / 2 + n / np.linalg.norm(n) * 0.205 + np.array([0, 0, -0.03])
    ch = Chapa(c, n, (0, 0, 1), 0.42, 0.05)
    fora = [(0, 0.86), (0.13, 0.78), (0.40, 0.80), (0.47, 0.70), (0.45, 0.20), (0.36, -0.36), (0.16, -0.78), (0, -0.98)]
    todo = fora + [(-u, v) for u, v in reversed(fora[1:-1])]
    dentro = [(u * 0.80, v * 0.86 - 0.01) for u, v in todo]
    out = []
    p = ch.peca(todo, off=0.0, esp=0.030, bojo=0.0, borda=0.016, passo=0.024)
    out += [veste(p[0], MARFIM, "esmalte"), veste(p[1], OURO, "metal")]
    p = ch.peca(dentro, off=0.010, esp=0.014, bojo=0.012, borda=0.007, passo=0.022)
    out += [veste(p[0], AZUL, "esmalte"), veste(p[1], OURO, "metal")]
    # sol: meia esfera e raios longos e curtos
    base = -0.10
    for i, ang in enumerate(np.linspace(0, 180, 13)):
        r = math.radians(ang)
        size = 0.42 if i % 2 == 0 else 0.29
        w = 0.030 if i % 2 == 0 else 0.020
        u0, v0 = math.cos(r) * 0.145, math.sin(r) * 0.145 + base
        u1, v1 = math.cos(r) * (0.145 + size * (0.62 + 0.38 * math.sin(r))), math.sin(r) * (0.145 + size) + base
        u1 = np.clip(u1, -0.31, 0.31)
        o = np.array([-(v1 - v0), u1 - u0])
        o = o / np.linalg.norm(o) * w
        ray = [(u0 - o[0] * 0.6, v0 - o[1] * 0.6), (u0 + o[0] * 0.6, v0 + o[1] * 0.6), ((u0 * 0.5 + u1 * 0.5) + o[0], (v0 * 0.5 + v1 * 0.5) + o[1]), (u1, v1), ((u0 * 0.5 + u1 * 0.5) - o[0], (v0 * 0.5 + v1 * 0.5) - o[1])]
        out.append(veste(ch.peca(ray, off=0.026, esp=0.012, bojo=0.008, passo=0.013)[0], OURO, "metal"))
    disco = [(math.cos(t) * 0.125, math.sin(t) * 0.125 + base) for t in np.linspace(0, math.pi, 22)]
    out.append(veste(ch.peca(disco, off=0.030, esp=0.016, bojo=0.040, passo=0.013)[0], OURO, "metal"))
    # a muralha: três fiadas de pedra em relevo
    for fiada, (v, meia, k) in enumerate(((-0.155, 0.31, 5), (-0.245, 0.29, 4), (-0.335, 0.26, 4), (-0.425, 0.225, 3), (-0.515, 0.18, 2))):
        passo = 2 * meia / k
        for i in range(k):
            u = -meia + passo * (i + 0.5)
            out.append(veste(ch.peca(arredonda([(u - passo * 0.46, v - 0.038), (u + passo * 0.46, v - 0.038), (u + passo * 0.46, v + 0.038), (u - passo * 0.46, v + 0.038)], 0.008), off=0.030 + 0.002 * ((i + fiada) % 2), esp=0.014, bojo=0.004, passo=0.014)[0], MARFIM, "esmalte"))
    for u, v in ((0, 0.74), (0.36, 0.70), (-0.36, 0.70), (0.38, 0.18), (-0.38, 0.18), (0.29, -0.36), (-0.29, -0.36), (0, -0.84)):
        q, m = ch.raio((u * 0.98, v), 0)
        out.append(veste(tubo([q + m * h for h in (0.0, 0.010, 0.020, 0.024)], [0.026, 0.024, 0.014, 0.003], 12), OURO, "metal"))
    for v in (-0.10, 0.12):  # correias por dentro
        q, m = ch.raio((0, v), 0)
        ring = np.array([q - m * 0.03 + ch.s * math.cos(t) * 0.09 - m * abs(math.sin(t)) * 0.13 for t in np.linspace(0, math.pi, 14)])
        out.append(veste(tubo(ring, 0.013, 8), COURO, "couro"))
    for o in out:
        o["presa"] = "lowerarm01.L"
    return out


def espada():
    l = Lamina()
    out = []
    per = [(0.150, -0.075, 0.075), (0.225, -0.088, 0.088), (0.285, -0.066, 0.066), (0.42, -0.060, 0.060), (1.20, -0.054, 0.054), (1.38, -0.060, 0.060), (1.56, -0.034, 0.034), (1.68, -0.001, 0.001)]
    out.append(l.lamina(per, 0.017, 0.40, "#c2c9d3", "aco"))
    for s in (-1, 1):  # canal dourado
        q = np.array([l.ponto(t, 0, s * 0.0165) for t in np.linspace(0.24, 1.05, 24)])
        out.append(veste(folha(q, l.n * s, 0.014 * np.sin(np.linspace(0.25, 2.95, 24)) ** 0.4, 0.004), OURO, "metal", presa="wrist.R"))
    out += l.cabo(AZUL, OURO, -0.19, 0.12, 0.019)
    for s in (-1, 1):  # guarda em asa
        for k, (w, h, r) in enumerate(((0.26, 0.10, 0.020), (0.21, 0.15, 0.015), (0.155, 0.19, 0.012))):
            q = curva([l.ponto(0.125, s * 0.01), l.ponto(0.13 + k * 0.01, s * w * 0.55), l.ponto(0.125 + h, s * w)], 18)
            out.append(veste(folha(q, l.n, r * np.sin(np.linspace(0.5, 3.1, 18)) ** 0.6 + 0.001, 0.013), OURO if k % 2 == 0 else MARFIM, "metal" if k % 2 == 0 else "esmalte", presa="wrist.R"))
    for s in (-1, 1):
        q = l.ponto(0.135, 0, s * 0.014)
        out.append(veste(tubo([q, q + l.n * s * 0.010, q + l.n * s * 0.018, q + l.n * s * 0.020], [0.034, 0.030, 0.016, 0.002], 16), OURO, "metal", presa="wrist.R"))
    return out


def monta():
    L = linear_
    pescoco = (B.neck > 0.30) | ((B.verts[:, 2] > 2.50 * K) & (B.arm < 0.1) & (np.abs(B.verts[:, 0]) < 0.16))

    def rosto(p, rgb, mix):  # barba por baixo dos fios, e a cicatriz que corta a sobrancelha
        baixo = np.clip((LABIO[2] + 0.02 - p[:, 2]) / 0.03, 0, 1) * (p[:, 2] > QUEIXO - 0.06) * (p[:, 1] < CENTRO[1] + 0.02)
        rgb = mix(rgb, baixo * 0.45, L("#4a2c18"))
        e = OLHO[-1]
        x = e[0] - 0.012 + (p[:, 2] - e[2]) * 0.30
        cic = np.clip(1 - np.abs(p[:, 0] - x) / 0.010, 0, 1) * (np.abs(p[:, 2] - e[2]) < 0.085) * (np.abs(p[:, 2] - e[2]) > 0.020) * (p[:, 1] < e[1])
        return mix(rgb, cic * 0.8, L("#e6b39b"))

    out = [pele(pescoco & (B.verts[:, 2] > 2.40 * K), L("#d49a76"), (L("#a35a4c"), 0.55), extra=rosto, olheira=0.7)]
    out += olhos("#3f7fc4", tamanho=0.47) + cilios("#1c120f", 0.8) + sobrancelhas("#4a2d18", 0.0125, dentro=-0.006, fora=0.004, falha=(-1, 0.42, 0.56)) + boca()

    out.append(malha_justa(NOITE, "malha", pernas=False))
    out += mangas(NOITE, "sarja")
    out += calca_cargo("#2a2f40", 0.80, 0.026, 0.12, "sarja")[:1]
    # panos: tabardo azul com barra de ouro, e saia aberta dos lados
    out.append(aba((0.46, 0.44), 1.84, 0.62, 0.0, AZUL, corte=lambda p: p[2] / K < 0.66 + 0.9 * abs(p[0])))
    for s in (1, -1):
        out.append(aba((0.66, 0.74), 1.82, 0.90, s * 1.85, MARFIM, abre_=0.20))
    out.append(aba((0.62, 0.70), 1.80, 0.60, math.pi, AZUL, abre_=0.22))
    # couraça: três planos sobrepostos e o sol no peito
    quilha = lambda u, v: 0.018 * math.exp(-((u / 0.10) ** 2)) * np.clip((v - 1.95) / 0.2, 0.2, 1) + 0.014 * math.exp(-(((abs(u) - 0.55) / 0.28) ** 2)) * np.clip((v - 2.14) / 0.12, 0, 1)  # noqa: E731
    peito = espelha([(0.0, 2.470), (0.30, 2.500), (0.62, 2.565), (0.98, 2.555), (1.14, 2.43), (1.30, 2.30), (1.40, 2.17), (1.22, 2.075), (0.72, 2.03), (0.34, 1.99), (0.0, 1.945)])
    a = tronco(peito, off=0.034, esp=0.020, bojo=0.024, crista=quilha, borda=0.010)
    out += [veste(a[0], MARFIM, "esmalte", max=9000), veste(a[1], OURO, "metal")]
    b = tronco(espelha([(0.0, 2.36), (0.10, 2.33), (0.24, 2.40), (0.50, 2.475), (0.46, 2.36), (0.26, 2.24), (0.13, 2.10), (0.0, 1.985)]), off=0.056, esp=0.014, bojo=0.014, crista=quilha, borda=0.0065)
    out += [veste(b[0], AZUL, "esmalte"), veste(b[1], OURO, "metal")]
    for i, ang in enumerate(np.linspace(10, 170, 9)):  # raios sobre o peito
        r = math.radians(ang)
        size = 0.15 if i % 2 == 0 else 0.105
        du, dv = math.cos(r), math.sin(r)
        w = 0.013
        ray = [(du * 0.045 / 0.21 - dv * w / 0.21, 2.235 + dv * 0.045 + du * w), (du * 0.045 / 0.21 + dv * w / 0.21, 2.235 + dv * 0.045 - du * w), (du * size / 0.21, 2.235 + dv * size)]
        out.append(veste(tronco(ray, off=0.078, esp=0.012, bojo=0.004, crista=quilha, borda=0)[0], OURO, "metal"))
    out.append(veste(tronco([(math.cos(t) * 0.040 / 0.21, 2.235 + math.sin(t) * 0.040) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)], off=0.080, esp=0.012, bojo=0.020, crista=quilha, borda=0)[0], OURO, "metal"))
    for i, z in enumerate((2.005, 1.940, 1.875)):
        c = espelha([(0.0, z + 0.020), (0.70, z + 0.050), (1.42, z + 0.070), (1.46, z - 0.005), (0.72, z - 0.028), (0.0, z - 0.058)])
        p = tronco(c, off=0.028 - i * 0.003, esp=0.013, bojo=0.010, borda=0.005)
        out += [veste(p[0], ACO, "aco"), veste(p[1], OURO, "metal")]
    costa = tronco(espelha([(0.0, 2.53), (0.60, 2.56), (0.95, 2.46), (1.36, 2.22), (1.46, 2.04), (0.80, 1.94), (0.0, 1.88)]), False, 0.030, 0.018, 0.016, borda=0.009, crista=lambda u, v: 0.014 * math.exp(-((u / 0.16) ** 2)))
    out += [veste(costa[0], MARFIM, "esmalte", max=5000), veste(costa[1], OURO, "metal")]
    # gorjal e cachecol azul que cai na frente
    for z, r, h in ((2.560, 0.185, 0.044), (2.605, 0.165, 0.040), (2.640, 0.150, 0.032)):
        ang = np.linspace(0, 2 * math.pi, 80)
        ring = np.c_[np.sin(ang) * r, 0.02 - np.cos(ang) * r * 0.95, z * K - 0.045 * np.cos(ang) + 0.010 * np.sin(ang * 4 + z * 40)]
        rad = h * (1 + 0.13 * np.sin(ang * 8 + z * 70) + 0.06 * np.sin(ang * 21))
        out.append(veste(tubo(ring, rad, 14, cap=False), AZUL, "pano"))
    # ombros: asa à esquerda, bacinete baixo à direita
    out += asa(1)
    direita = [
        ([(-0.80, 0.55), (0.80, 0.55), (0.66, 1.02), (0.0, 1.24), (-0.66, 1.02)], 0.010, 0.010),
        ([(-0.98, 0.14), (0.98, 0.14), (0.84, 0.64), (0.0, 0.90), (-0.84, 0.64)], 0.026, 0.012),
        ([(-0.80, -0.80), (0.0, -1.02), (0.80, -0.80), (1.10, -0.14), (0.98, 0.26), (0.0, 0.54), (-0.98, 0.26), (-1.10, -0.14)], 0.042, 0.034),
    ]
    out += ombreira(-1, direita, MARFIM, "esmalte", OURO, raio=0.205, sobe=-0.01, borda=0.008)
    # cinto largo, fivela e escarcelas azuis
    quad = casca((B.arm < 0.3) & (B.verts[:, 2] > 1.5 * K) & (B.verts[:, 2] < 2.05 * K), 0.044, "quadril", 1, alisa=14)
    alvo = Alvo(quad)
    bpy.data.objects.remove(quad)
    out += cinto(alvo, 1.815, 0.075, COURO, "couro", OURO)[:1]
    fiv = placa(alvo, volta((0, 0, 1.6 * K), (0, 0, 2.0 * K), frente=(0, -1, 0)), arredonda([(-0.34, 0.16 * K), (0.34, 0.16 * K), (0.34, 0.28 * K), (-0.34, 0.28 * K)], 0.02), 0.040, 0.018, 0.012, None, 0.007, escala=(0.24, 1), passo=0.011, alisa=3)
    out += [veste(fiv[0], MARFIM, "esmalte", presa="root"), veste(fiv[1], OURO, "metal", presa="root")]
    for s in (1, -1):
        for i in range(4):
            v = 0.045 + i * 0.092
            p = membro("coxa", s, [(-0.74, v), (0.74, v), (0.70, v + 0.105), (0.0, v + 0.150), (-0.70, v + 0.105)], off=0.080 - i * 0.009, esp=0.013, bojo=0.014, giro=0.35 * s, borda=0.0055)
            out += [veste(p[0], MARFIM if i % 2 == 0 else AZUL, "esmalte", presa="aba"), veste(p[1], OURO, "metal", presa="aba")]
        # braçais
        p = membro("braco", s, espelha([(0.0, 0.17), (1.15, 0.185), (1.45, 0.25), (1.10, 0.31), (0.0, 0.35)]), off=0.070, bojo=0.014, borda=0.0055)
        out += [veste(p[0], ACO, "aco"), veste(p[1], OURO, "metal")]
        c = espelha([(0.0, -0.045), (0.60, 0.010), (1.25, 0.06), (1.50, 0.12), (1.30, 0.27), (0.0, 0.300)])
        p = membro("antebraco", s, c, off=0.066, bojo=0.016, crista=lambda u, v: 0.014 * math.exp(-((u / 0.18) ** 2)), borda=0.007)
        out += [veste(p[0], MARFIM, "esmalte"), *[veste(x, OURO, "metal") for x in p[1:]]]
        # pernas
        out += joelho(s, [(-0.80, -0.60), (0.0, -0.86), (0.80, -0.60), (1.05, 0.10), (0.60, 0.66), (0.0, 0.98), (-0.60, 0.66), (-1.05, 0.10)], MARFIM, "esmalte", OURO, raio=0.112)
        c = espelha([(0.0, 0.095), (0.85, 0.135), (1.50, 0.21), (1.45, 0.46), (1.00, 0.66), (0.0, 0.72)])
        p = membro("canela", s, c, off=0.036, bojo=0.016, crista=lambda u, v: 0.022 * math.exp(-((u / 0.18) ** 2)), borda=0.008)
        out += [veste(p[0], MARFIM, "esmalte"), veste(p[1], OURO, "metal")]
        p = membro("canela", s, espelha([(0.0, 0.17), (0.34, 0.24), (0.28, 0.44), (0.0, 0.62)]), off=0.058, bojo=0.008, crista=lambda u, v: 0.022 * math.exp(-((u / 0.18) ** 2)), borda=0.004)
        out += [veste(p[0], AZUL, "esmalte"), veste(p[1], OURO, "metal")]
        out += bota(s, COURO, "couro", "#241c18", MARFIM, "esmalte", OURO, cano=0.88, largo=1.06)
    out += luvas(COURO, "couro", dedos=True)
    # manto só do ombro direito, até o calcanhar, com forro claro
    manto = capa(2.50, 0.24, 0.37, 0.74, AZUL, 0.0, x0=-0.03, sobra=0.05, ondas=6, atras=0.26, extras=(costa[0],))
    out.append(manto)
    pano = Alvo(manto)
    tras = lambda u, v: (np.array([-u, 2.2, v]), np.array([0, -1.0, 0]))  # noqa: E731
    cola = lambda c, off=0.012, cor=OURO: out.append(veste(placa(pano, tras, c, off, 0.005, 0, None, 0, passo=0.010, alisa=0)[0], cor, "pano", presa="capa"))  # noqa: E731
    # o sol da ordem, aplicado no manto, e a muralha embaixo dele
    cx, cz = 0.03, 1.62 * K
    cola([(cx + math.cos(t) * 0.135, cz + math.sin(t) * 0.135) for t in np.linspace(0, math.pi, 26)])
    for k, ang in enumerate(np.linspace(0, 180, 13)):
        r = math.radians(ang)
        a, b = 0.165, 0.42 if k % 2 == 0 else 0.30
        w = 0.026 if k % 2 == 0 else 0.018
        d, o = np.array([math.cos(r), math.sin(r)]), np.array([-math.sin(r), math.cos(r)])
        c = np.array([cx, cz])
        cola([tuple(c + d * a - o * w * 0.5), tuple(c + d * a + o * w * 0.5), tuple(c + d * (a + b) / 2 + o * w), tuple(c + d * b), tuple(c + d * (a + b) / 2 - o * w)])
    for fiada, k in enumerate((5, 4, 5, 4)):
        for i in range(k):
            u = cx + (i - (k - 1) / 2) * 0.135
            v = cz - 0.055 - fiada * 0.066
            cola([(u - 0.060, v - 0.026), (u + 0.060, v - 0.026), (u + 0.060, v + 0.026), (u - 0.060, v + 0.026)], cor=MARFIM)
    base = pontos(manto)
    low = base[base[:, 2] < 0.24 * K + 0.12]
    xs = np.linspace(low[:, 0].min() + 0.03, low[:, 0].max() - 0.03, 60)
    for h, larg_ in ((0.33 * K, 0.030), (0.39 * K, 0.009)):  # barra dourada
        pts = [(q, n) for q, n in (pano.raio((x, 2.2, h), (0, -1, 0)) for x in xs) if q is not None]
        if len(pts) > 20:
            out.append(veste(folha([q + n * 0.010 for q, n in pts], np.array([n for _, n in pts]), larg_, 0.004, graus=60), OURO, "pano", presa="capa", max=700))
    # gola de pele clara sobre os ombros
    rnd = np.random.default_rng(8)
    for fila, (h, comp) in enumerate(((0.205, 0.20), (0.245, 0.19), (0.285, 0.17))):
        for u in np.linspace(-1.95, 1.95, 34):
            q, n = molde("tronco").raio(*volta((0, 0.02, 2.2 * K), (0, 0.02, 2.7 * K), frente=(0, 1, 0))(u + rnd.normal(0, 0.03), (h - 0.012 * abs(u)) * K))
            if q is None:
                continue
            size = comp * rnd.uniform(0.8, 1.2)
            d = np.array([n[0] * 0.6 + rnd.normal(0, 0.12), n[1] * 0.6, -0.75])
            t_ = np.linspace(0, 1, 9)
            path = q + n * (0.075 + 0.045 * np.sin(t_ * 2.2))[:, None] + d * (size * t_)[:, None]
            out.append(veste(folha(path, n + [0, 0, 0.3], 0.030 * np.sin(np.clip(0.35 + t_ * 0.66, 0, 1) * math.pi) ** 0.8 + 0.001, 0.013, graus=60), "#d8cbb2" if (fila + int(u * 9)) % 3 else "#b9a888", "pano", presa="spine01", max=110))
    for s in (1, -1):
        q = np.array([s * 0.215, -0.135 if s < 0 else -0.10, 2.475 * K])
        hit = molde("tronco").raio((q[0], -1.5, q[2]), (0, 1, 0))[0]
        if hit is not None:
            out.append(veste(tubo([hit + [0, -d, 0] for d in (0.045, 0.060, 0.078, 0.084)], [0.030, 0.044, 0.026, 0.004], 16), OURO, "metal", presa="spine01"))
    out += escudo() + espada()
    return out
