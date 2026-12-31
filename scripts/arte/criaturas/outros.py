"""Os que não cabem nas famílias: caranguejo-lanterna, robozinho, jabuti com uma ilha nas costas e coelho lunar.

Uso: python outros.py [nomes]
"""

from aladas import *  # noqa: F403


@criatura("caranguejo")
def caranguejo():
    b = Bicho("caranguejo", "lado", malha=0.0110, teto=8500, pelo=(0.0, 0.5))
    b.zona(a=("Casca", "#e0582a"), b=("Costas", "#9c2f1c"), c=("Barriga e juntas", "#ffe0b8"), o=("Olhos", "#2a1c16"), k=("Pontas", "#4a1c14"), g=("Latão", "#d9a441"), f=("Luz da lanterna", "#ffd75a"), v=("Vidro", "#ffe9a8"), s=("Craca", "#f3e8d8"))
    nada = (0.0, 0.5)
    b.osso("raiz", None, (0, 0, 0.42))
    b.osso("peito", "raiz", (0, 0, 0.42))
    b.osso("cabeca", "peito", (0, 0.200, 0.500))
    e = b.e
    e.bola("peito", (0, 0.000, 0.420), (0.360, 0.255, 0.150), parte="casca", k=0.06, pelo=nada)
    e.bola("peito", (0, -0.020, 0.500), (0.290, 0.210, 0.110), parte="casca", k=0.08, pelo=nada)
    e.bola("peito", (0, 0.030, 0.350), (0.290, 0.220, 0.110), parte="barriga", k=0.05, pelo=nada)
    for x, y in ((0.10, 0.225), (0.20, 0.190), (0.285, 0.130), (0.335, 0.050)):  # serrilha da borda
        par(e.cone("peito", (x, y - 0.02, 0.440), (x * 1.13, y * 1.18 + 0.02, 0.452), 0.036, 0.008, parte="casca", k=0.02, pelo=nada))
    # boca que sorri, com as peças dos lados
    par(e.bola("cabeca", (0.045, 0.245, 0.375), (0.040, 0.024, 0.038), parte="barriga", k=0.012, pelo=nada))
    # olhos em haste
    b.osso("haste.L", "cabeca", (0.095, 0.205, 0.520))
    b.osso("olho.L", "haste.L", (0.115, 0.235, 0.700))
    e.cone("haste.L", (0.090, 0.190, 0.500), (0.112, 0.225, 0.670), 0.030, 0.026, parte="haste", k=0.03, pelo=nada)
    e.bola("haste.L", (0.114, 0.228, 0.712), (0.056, 0.056, 0.058), parte="haste", k=0.02, pelo=nada)
    b.olho("olho.L", (0.114, 0.228, 0.712), 0.058, (0.16, 0.98, 0.04), 0.046, 0.046, canto=1.0, iris=0.95, pupila=1.5, grossa=0.0036, palpebra=0, brilho=0.2)
    # três pares de pernas em arco
    for i, (y, a) in enumerate(((0.090, 0.35), (-0.030, 0.0), (-0.145, -0.42))):
        d = un(V(math.cos(a), math.sin(a), 0))
        p0, p1, p2, p3 = (V(0.270, y, 0.390), V(0.270, y, 0.390) + d * 0.180 + V(0, 0, 0.130), V(0.270, y, 0.390) + d * 0.350 + V(0, 0, 0.010), V(0.270, y, 0.390) + d * 0.420 + V(0, 0, -0.370))
        b.osso(f"coxa{i + 1}.L", "peito", p0)
        b.osso(f"canela{i + 1}.L", f"coxa{i + 1}.L", p1)
        e.cone(f"coxa{i + 1}.L", p0, p1, 0.044, 0.038, parte="perna", k=0.02, pelo=nada)
        e.cone(f"canela{i + 1}.L", p1, p2, 0.040, 0.032, parte="perna", k=0.012, pelo=nada)
        e.cone(f"canela{i + 1}.L", p2, p3, 0.031, 0.006, parte="ponta", k=0.012, pelo=nada)
    # pinças, a direita maior
    c0, c1, c2 = V(0.265, 0.165, 0.400), V(0.420, 0.300, 0.440), V(0.440, 0.420, 0.480)
    b.osso("pinca1.L", "peito", c0)
    b.osso("pinca2.L", "pinca1.L", c1)
    e.cone("pinca1.L", c0, c1, 0.046, 0.050, parte="perna", k=0.02, pelo=nada)
    e.bola("pinca2.L", c2 + V(0.010, 0.010, 0.020), (0.098, 0.118, 0.092), parte="pinca", k=0.03, pelo=nada)
    e.cone("pinca2.L", c2 + V(0.045, 0.070, 0.040), c2 + V(0.020, 0.265, 0.060), 0.056, 0.014, parte="pinca", k=0.03, pelo=nada)
    e.cone("pinca2.L", c2 + V(0.020, 0.265, 0.060), c2 + V(-0.030, 0.300, 0.050), 0.016, 0.006, parte="ponta", k=0.012, pelo=nada)
    b.osso("pinca3.L", "pinca2.L", c2 + V(-0.045, 0.075, 0.000))
    q = b.pele("dedo.L", 700, 0.010)
    a0 = c2 + V(-0.045, 0.060, 0.000)
    q.cone("pinca3.L", a0, a0 + V(-0.030, 0.110, 0.010), 0.042, 0.032, parte="pinca", k=0.02, pelo=nada)
    q.cone("pinca3.L", a0 + V(-0.030, 0.110, 0.010), a0 + V(0.010, 0.205, 0.030), 0.032, 0.008, parte="ponta", k=0.02, pelo=nada)
    # a lanterna nas costas
    b.osso("lanterna", "peito", (0, -0.060, 0.600))
    z0 = 0.590
    def anel(z, r0, r1, h, zona="g"):
        a = np.linspace(0, 2 * math.pi, 24, endpoint=False)
        an = [np.c_[np.sin(a) * r, np.cos(a) * r - 0.060, np.full(24, zz)] for r, zz in ((r0, z), (r1, z + h * 0.5), (r0, z + h))]
        co = np.concatenate([[V(0, -0.060, z)], *an, [V(0, -0.060, z + h)]])
        tri = [(0, 1 + (i + 1) % 24, 1 + i) for i in range(24)] + [t for k in range(2) for i in range(24) for t in ((1 + k * 24 + i, 1 + k * 24 + (i + 1) % 24, 1 + (k + 1) * 24 + i), (1 + k * 24 + (i + 1) % 24, 1 + (k + 1) * 24 + (i + 1) % 24, 1 + (k + 1) * 24 + i))] + [(73, 49 + i, 49 + (i + 1) % 24) for i in range(24)]
        b.poe((co, np.array(tri)), "metal", zona, "lanterna", sombra=0.2)
    anel(z0, 0.150, 0.158, 0.030)
    anel(z0 + 0.030, 0.118, 0.120, 0.020)
    anel(z0 + 0.290, 0.118, 0.124, 0.022)
    b.poe(tubo([(0, -0.060, z0 + 0.310), (0, -0.060, z0 + 0.340), (0, -0.060, z0 + 0.385), (0, -0.060, z0 + 0.400)], [0.128, 0.100, 0.045, 0.030], 20), "metal", "g", "lanterna", sombra=0.0)
    a = np.linspace(0, 2 * math.pi, 26)
    b.poe(tubo(np.c_[np.cos(a) * 0.040, np.full(26, -0.060), np.sin(a) * 0.040 + z0 + 0.440], 0.0085, 8), "metal", "g", "lanterna", sombra=0.0)
    for i in range(4):
        t = math.pi / 4 + i * math.pi / 2
        x, y = math.sin(t) * 0.108, math.cos(t) * 0.108 - 0.060
        b.poe(tubo([(x, y, z0 + 0.045), (x, y, z0 + 0.295)], 0.0085, 7), "metal", "g", "lanterna", sombra=0.0)
    b.poe(tubo([(0, -0.060, z0 + 0.050), (0, -0.060, z0 + 0.170), (0, -0.060, z0 + 0.292)], [0.090, 0.100, 0.088], 22), "vidro", "v", "lanterna", tom=0.22, sombra=0.0)
    b.osso("chama", "lanterna", (0, -0.060, z0 + 0.070))
    b.poe(tubo(curva([(0, -0.060, z0 + 0.060), (0.004, -0.060, z0 + 0.120), (-0.004, -0.060, z0 + 0.185), (0, -0.060, z0 + 0.255)], 12), np.array([0.018, 0.036, 0.046, 0.050, 0.049, 0.044, 0.037, 0.030, 0.022, 0.014, 0.007, 0.001]), 12), "luz", "f", "chama", sombra=0.0)
    # cracas e uma estrelinha-do-mar
    rnd = np.random.default_rng(5)
    for x, y in ((0.215, -0.090), (0.255, -0.010), (-0.230, -0.050), (-0.195, 0.080), (0.180, 0.095)):
        z = 0.42 + 0.150 * math.sqrt(max(0, 1 - (x / 0.36) ** 2 - (y / 0.255) ** 2)) + 0.018
        n_ = un(V(x * 1.6, y * 1.6, 0.6))
        c = V(x, y, z)
        b.poe(tubo([c, c + n_ * 0.022, c + n_ * 0.030, c + n_ * 0.020], np.array([0.030, 0.021, 0.013, 0.008]) * rnd.uniform(0.8, 1.2), 9), "osso", "s", "peito", sombra=0.3)

    def pinta(p, n, q_, nome):
        x, y, z = p.T
        manto = q_("casca") * passo(0.35, 0.95, n[:, 2])
        manto = np.maximum(manto, q_("ponta"))
        barriga = np.maximum(q_("barriga") * passo(0.1, -0.4, n[:, 2] - 0.3 * n[:, 1]), q_("pinca") * passo(0.0, -0.6, n[:, 2]) * 0.8)
        from scipy.spatial import cKDTree
        pt = np.array([(0.10, -0.12, 0.60), (-0.10, -0.13, 0.60), (0.16, 0.04, 0.58), (-0.15, 0.06, 0.58), (0.27, -0.10, 0.50), (-0.28, -0.03, 0.50), (0.06, 0.13, 0.57), (-0.05, 0.15, 0.56)])
        barriga = np.maximum(barriga, passo(0.034, 0.022, cKDTree(pt).query(p)[0]) * 0.8)
        return 1.0 + 0.06 * np.sin(p @ V(41, 27, 33)) * np.sin(p @ V(-29, 47, 21)), manto * (1 - barriga), barriga

    b.grava(pinta, filhote={"peito": [0.86, 0.90, 0.95, 0.84], "haste": [1.25, 1.25, 1.10, 1.10], "olho": [1.40, 1.40, 1.40, 1.0], "pinca": [0.86, 0.80, 0.86, 0.82], "coxa": [0.95, 0.95, 0.90, 0.88], "canela": [0.95, 0.95, 0.90, 0.88], "lanterna": [0.78, 0.78, 0.72, 0.72], "chama": [0.80, 0.80, 0.80, 1.0]}, escamas=0, veste_=False)


@criatura("robo")
def robo():
    b = Bicho("robo", "flutua", malha=0.012, teto=6000)
    b.zona(a=("Carcaça", "#e9eef6"), b=("Detalhes", "#3f7bf0"), k=("Visor e juntas", "#1a2032"), f=("Luzes", "#4ff0ff"), g=("Metal", "#a9b4c6"), h=("Jato", "#ffb347"), v=("Vidro", "#bfe9ff"))
    b.osso("raiz", None, (0, 0, 1.0))
    b.osso("peito", "raiz", (0, 0, 0.90))
    b.osso("cabeca", "peito", (0, 0, 1.16))
    b.osso("olho.L", "cabeca", (0.075, 0.195, 1.320))

    def bloco(c, r, exp=3.2, seg=30, aneis=18, m_=None):
        """Caixa de cantos bem redondos."""
        u = np.linspace(-math.pi / 2, math.pi / 2, aneis + 1)[1:-1]
        a = np.linspace(-math.pi, math.pi, seg, endpoint=False)
        f = lambda t: np.sign(t) * np.abs(t) ** (2 / exp)  # noqa: E731
        p = np.concatenate([[[0, 0, -1]], *[np.c_[f(np.full(seg, math.cos(i))) * f(np.sin(a)), f(np.full(seg, math.cos(i))) * f(np.cos(a)), f(np.full(seg, math.sin(i)))] for i in u], [[0, 0, 1]]])
        tri = [(0, 1 + (k + 1) % seg, 1 + k) for k in range(seg)]
        for i in range(len(u) - 1):
            for k in range(seg):
                a_, b_ = 1 + i * seg + k, 1 + i * seg + (k + 1) % seg
                tri += [(a_, b_, a_ + seg), (b_, b_ + seg, a_ + seg)]
        fim = len(p) - 1
        tri += [(fim, fim - seg + k, fim - seg + (k + 1) % seg) for k in range(seg)]
        p = p * V(*r)
        if m_ is not None:
            p = p @ np.asarray(m_).T
        return p + V(*c), np.array(tri)

    # cabeça: capacete com visor preto e carinha de luz
    b.poe(bloco((0, 0, 1.330), (0.250, 0.215, 0.190), 3.4, 40, 24), "placa", "a", "cabeca")
    b.poe(bloco((0, 0.062, 1.325), (0.212, 0.172, 0.146), 3.6, 40, 24), "placa", "k", "cabeca", tom=0.8)
    for z in (1.330,):
        b.poe(bloco((0.255, -0.010, z), (0.030, 0.075, 0.075), 2.6, 24, 12), "placa", "b", "cabeca", par=True)
        b.poe(globo((0.284, -0.010, z), (0.012, 0.040, 0.040), 18, 10), "luz", "f", "cabeca", par=True)
    b.poe(bloco((0, -0.060, 1.512), (0.070, 0.090, 0.026), 2.6, 24, 12), "placa", "b", "cabeca")
    # olhos em arco, felizes; piscam com o osso
    a = np.linspace(0, math.pi, 12)
    olho = np.c_[np.cos(a) * 0.040 + 0.078, np.full(12, 0.232), np.sin(a) * 0.040 + 1.310]
    olho[:, 1] -= np.abs(olho[:, 0]) ** 2 * 0.55
    b.poe(tubo(olho, 0.0125, 8), "luz", "f", "olho.L", par=True)
    boca = np.c_[np.linspace(-0.030, 0.030, 9), np.full(9, 0.234), 1.262 - 0.012 * np.sin(np.linspace(0, math.pi, 9))]
    b.poe(tubo(boca, 0.0070, 6), "luz", "f", "cabeca")
    # antena
    b.osso("antena", "cabeca", (0.060, -0.060, 1.525))
    b.poe(tubo(curva([(0.060, -0.060, 1.525), (0.068, -0.066, 1.600), (0.090, -0.075, 1.665)], 8), 0.0085, 7), "metal", "g", "antena")
    b.poe(globo((0.092, -0.076, 1.682), 0.026, 16, 10), "luz", "f", "antena")
    # tronco em gota, com um coração de luz
    perfil = [(0.020, 1.135), (0.085, 1.120), (0.150, 1.060), (0.172, 0.980), (0.158, 0.890), (0.112, 0.800), (0.060, 0.735), (0.030, 0.715)]
    b.poe(tubo(np.array([(0, 0, z) for _, z in perfil]), np.array([r for r, _ in perfil]), 32), "placa", "a", "peito")
    b.poe(tubo([(0, 0, 1.128), (0, 0, 1.165)], [0.066, 0.072], 20), "metal", "g", "peito")
    aro = np.linspace(0, 2 * math.pi, 40)
    b.poe(tubo(np.c_[np.sin(aro) * 0.176, np.cos(aro) * 0.176, np.full(40, 0.975)], 0.0095, 8), "placa", "b", "peito")
    b.poe(globo((0, 0.160, 1.020), (0.046, 0.024, 0.046), 20, 12), "metal", "g", "peito")
    b.poe(globo((0, 0.172, 1.020), (0.033, 0.022, 0.033), 20, 12), "luz", "f", "peito")
    # jato
    b.poe(tubo([(0, 0, 0.735), (0, 0, 0.700), (0, 0, 0.665)], [0.050, 0.062, 0.074], 22), "metal", "g", "peito", tom=0.8)
    b.osso("chama", "peito", (0, 0, 0.670))
    b.poe(tubo([(0, 0, 0.672), (0, 0, 0.620), (0, 0, 0.545), (0, 0, 0.440)], [0.052, 0.056, 0.036, 0.001], 16), "luz", "h", "chama")
    b.poe(tubo([(0, 0, 0.672), (0, 0, 0.635), (0, 0, 0.590), (0, 0, 0.530)], [0.034, 0.036, 0.022, 0.001], 14), "luz", "f", "chama")
    # mãos soltas, de luva
    b.osso("mao.L", "peito", (0.300, 0.040, 0.920))
    b.poe(bloco((0.300, 0.040, 0.915), (0.056, 0.060, 0.064), 2.6, 24, 14), "placa", "a", "mao.L")
    b.poe(tubo([(0.296, 0.030, 0.968), (0.290, 0.022, 0.995)], [0.044, 0.050], 18), "placa", "b", "mao.L")
    for dx, dy, dz in ((0.030, 0.060, -0.030), (0.0, 0.070, -0.036), (-0.030, 0.060, -0.030)):
        b.poe(globo((0.300 + dx, 0.040 + dy * 0.75, 0.905 + dz), (0.019, 0.032, 0.022), 12, 8), "placa", "a", "mao.L")
    b.poe(globo((0.252, 0.062, 0.920), (0.020, 0.030, 0.020), 12, 8), "placa", "a", "mao.L")
    # o que ele ganha ao crescer: ombreiras, hélices e asas de carga
    b.osso("ombreira.L", "peito", (0.165, 0, 1.075))
    b.poe(bloco((0.205, 0.0, 1.080), (0.070, 0.085, 0.046), 2.8, 26, 14, base_de((0, 1, 0), (0.45, 0, 1))), "placa", "b", "ombreira.L")
    b.poe(tubo([(0.205, 0.055, 1.100), (0.215, 0.130, 1.098)], [0.021, 0.019], 14), "metal", "g", "ombreira.L")
    b.poe(globo((0.2155, 0.132, 1.098), (0.013, 0.006, 0.013), 12, 8), "luz", "f", "ombreira.L")
    b.osso("mochila", "peito", (0, -0.150, 1.000))
    b.poe(bloco((0, -0.185, 0.995), (0.110, 0.060, 0.125), 3.0, 28, 16), "placa", "b", "mochila")
    for s in (1,):
        b.poe(tubo([(0.075, -0.200, 0.900), (0.082, -0.205, 0.860), (0.090, -0.210, 0.820)], [0.030, 0.038, 0.046], 16), "metal", "g", "mochila", par=True)
        b.poe(tubo([(0.090, -0.210, 0.824), (0.092, -0.212, 0.780), (0.094, -0.214, 0.700)], [0.030, 0.026, 0.001], 12), "luz", "h", "mochila", par=True)
        P = np.array([(0.080, -0.215, 1.080), (0.400, -0.300, 1.250), (0.440, -0.310, 1.190), (0.330, -0.285, 1.060), (0.085, -0.215, 0.960)])
        co = np.concatenate([P + V(0, -0.010, 0), P + V(0, 0.010, 0)])
        tri = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (5, 7, 6), (5, 8, 7), (5, 9, 8)] + [t for i in range(5) for t in ((i, i + 5, (i + 1) % 5), ((i + 1) % 5, i + 5, (i + 1) % 5 + 5))]
        b.poe((co, np.array(tri)), "placa", "a", "mochila", par=True, lisa=False)
        b.poe(tubo([(0.120, -0.243, 1.075), (0.390, -0.318, 1.210)], 0.0075, 6), "luz", "f", "mochila", par=True)
    b.grava(lambda *a: None, filhote={"cabeca": [1.10, 1.06, 1.06, 1.06], "olho": [1.15, 1.0, 1.15, 1.0], "peito": [0.84, 0.84, 0.80, 0.86], "mao": [0.90, 0.90, 0.90, 1.0], "chama": [0.8, 0.8, 0.7, 1.0]}, brotam={"ombreira.L": 0.28, "ombreira.R": 0.28, "mochila": 0.60}, veste_=False)


@criatura("jabuti")
def jabuti():
    b = Bicho("jabuti", "quatro", malha=0.0115, teto=12000, pelo=(0.0, 0.5))
    b.zona(a=("Pele", "#7d8a52"), b=("Escamas escuras", "#4a5434"), c=("Pescoço e barriga", "#d9cf9a"), o=("Olhos", "#5a3a1c"), k=("Unhas e bico", "#5a4a34"), g=("Casco", "#8a5a34"), h=("Desenho do casco", "#d9a860"), v=("Grama", "#6fae3a"), t=("Tronco", "#7a5232"), p=("Copa da cerejeira", "#ffb3cf"), w=("Pedras", "#a9aeb8"))
    nada = (0.0, 0.5)
    m = dict(
        raiz=(0, -0.05, 0.42), bacia=(0, -0.30, 0.42), peito=(0, 0.20, 0.42),
        pescoco=[(0, 0.400, 0.440), (0, 0.520, 0.560)], cabeca=(0, 0.610, 0.660), mandibula=(0, 0.650, 0.620), focinho=(0, 0.740, 0.670),
        olho=(0.075, 0.700, 0.715), orelha=(0.09, 0.62, 0.70), rabo=[(0, -0.480, 0.340), (0, -0.560, 0.280)],
        braco=[(0.250, 0.300, 0.340), (0.335, 0.290, 0.240), (0.350, 0.350, 0.130), (0.350, 0.375, 0.050)],
        perna=[(0.235, -0.330, 0.320), (0.320, -0.300, 0.230), (0.325, -0.380, 0.130), (0.325, -0.365, 0.050)],
    )  # fmt: skip
    quatro_patas(b, m)
    e = b.e
    e.bola("raiz", (0, -0.020, 0.380), (0.330, 0.440, 0.130), parte="ventre", k=0.05, pelo=nada)
    for ns, js, r in ((("ombro.L", "cotovelo.L", "pulso.L", "pata.L"), m["braco"], (0.090, 0.082, 0.078)), (("quadril.L", "joelho.L", "jarrete.L", "pe.L"), m["perna"], (0.090, 0.078, 0.074))):
        for i in range(3):
            e.cone(ns[i], js[i], js[i + 1], r[i], r[min(i + 1, 2)], parte="perna", k=0.03, pelo=nada)
        c = V(*js[3])
        e.bola(ns[3], c + V(0, 0.018, -0.012), (0.084, 0.092, 0.042), parte="perna", k=0.03, pelo=nada)
        for a in (-0.7, -0.23, 0.23, 0.7):
            q0 = c + V(math.sin(a) * 0.078, 0.020 + math.cos(a) * 0.084, -0.024)
            b.poe(globo(q0, (0.019, 0.022, 0.015), 10, 6), "osso", "k", ns[3], sombra=0.2)
    e.cone("pescoco1", (0, 0.330, 0.430), (0, 0.500, 0.530), 0.105, 0.088, parte="pescoco", k=0.05, pelo=nada)
    e.cone("pescoco2", (0, 0.500, 0.530), (0, 0.620, 0.660), 0.086, 0.080, parte="pescoco", k=0.05, pelo=nada)
    e.bola("cabeca", (0, 0.665, 0.700), (0.098, 0.115, 0.085), parte="cabeca", k=0.05, pelo=nada)
    e.cone("focinho", (0, 0.720, 0.685), (0, 0.800, 0.665), 0.066, 0.048, parte="cabeca", k=0.04, pelo=nada)
    b.poe(tubo(curva([(0, 0.822, 0.690), (0, 0.848, 0.668), (0, 0.842, 0.640)], 7), np.linspace(0.026, 0.004, 7), 10, chato=1.1), "osso", "k", "focinho", sombra=0.2)
    par(e.bola("focinho", (0.018, 0.842, 0.700), (0.006, 0.010, 0.006), k=0.006, corta=True))
    q = b.pele("mandibula", 500, 0.0105)
    q.cone("mandibula", (0, 0.650, 0.628), (0, 0.785, 0.622), 0.056, 0.036, parte="queixo", k=0.03, chato=((0, 0, 1), 0.65), pelo=nada)
    b.olho("olho.L", (0.052, 0.700, 0.722), 0.050, (0.84, 0.54, 0.05), 0.031, 0.024, tomba=-0.12, iris=1.10, pupila=1.1, grossa=0.0040)
    e.cone("rabo1", (0, -0.420, 0.340), (0, -0.510, 0.310), 0.058, 0.040, parte="rabo", k=0.03, pelo=nada)
    e.cone("rabo2", (0, -0.510, 0.310), (0, -0.600, 0.255), 0.040, 0.008, parte="rabo", k=0.02, pelo=nada)
    # casco: cúpula com gomos, e a ilha em cima
    A, R = 84, 20
    centros = [(0, 0)] + [(0.50 * math.cos(t), 0.50 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7)[:-1]] + [(0.90 * math.cos(t), 0.90 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)[:-1] + 0.26] + [(1.20 * math.cos(t), 1.20 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 23)[:-1]]
    centros = np.array(centros)
    P = [V(0, -0.020, 0.785)]
    from scipy.spatial import cKDTree
    arv = cKDTree(centros)
    def gomo(u, v_):
        d, k = arv.query(np.c_[u, v_], 2)
        return d[:, 1] - d[:, 0]
    us, vs = [0.0], [0.0]
    for i in range(1, R):
        s_ = i / (R - 1)
        for k in range(A):
            t = 2 * math.pi * k / A
            u, v_ = s_ * 1.18 * math.cos(t), s_ * 1.18 * math.sin(t)
            f_ = s_ * math.pi / 2
            aba = 1 + 0.060 * passo(0.86, 1.0, s_)
            P.append(V(0.430 * math.cos(t) * math.sin(f_) * aba, -0.020 + 0.540 * math.sin(t) * math.sin(f_) * aba, 0.40 + 0.385 * math.cos(f_) ** 0.92))
            us.append(u)
            vs.append(v_)
    P = np.array(P)
    g_ = gomo(np.array(us), np.array(vs))
    alto = passo(0.0, 0.16, g_)
    T = [(0, 1 + k, 1 + (k + 1) % A) for k in range(A)] + [q_ for i in range(R - 2) for k in range(A) for q_ in ((1 + i * A + k, 1 + (i + 1) * A + k, 1 + i * A + (k + 1) % A), (1 + i * A + (k + 1) % A, 1 + (i + 1) * A + k, 1 + (i + 1) * A + (k + 1) % A))]
    no = normais(P, np.array(T))
    if no[0][2] < 0:
        no = -no
    P2 = P + no * (alto * 0.022)[:, None]
    b.poe((P2, np.array(T)), "couro", "g", "raiz", tom=0.50 + 0.52 * alto + 0.09 * np.sin(g_ * 46) * alto, sombra=0.2)
    # frisos claros em volta de cada gomo
    b.poe(tubo(np.c_[np.cos(np.linspace(0, 2 * math.pi, 60)) * 0.452, np.sin(np.linspace(0, 2 * math.pi, 60)) * 0.562 - 0.020, np.full(60, 0.404)], 0.030, 8, chato=0.8), "couro", "h", "raiz", sombra=0.3)
    # a ilha: grama, pedras e uma cerejeira, que crescem com ele
    b.osso("ilha", "raiz", (0, -0.030, 0.800))
    def monte(c, r, h, zona, classe, n1=26, n2=8, semente=1, treme=0.10):
        rnd = np.random.default_rng(semente)
        P_, T_ = [V(*c) + V(0, 0, h)], []
        f1, f2 = rnd.uniform(0, 6.28, 2)
        for i in range(1, n2):
            s_ = i / (n2 - 1)
            for k in range(n1):
                t = 2 * math.pi * k / n1
                rr = 1 + treme * (math.sin(3 * t + f1) + 0.6 * math.sin(5 * t + f2))
                P_.append(V(*c) + V(math.cos(t) * r[0] * s_ * rr, math.sin(t) * r[1] * s_ * rr, h * (1 - s_**2.4)))
        T_ = [(0, 1 + k, 1 + (k + 1) % n1) for k in range(n1)] + [q_ for i in range(n2 - 2) for k in range(n1) for q_ in ((1 + i * n1 + k, 1 + (i + 1) * n1 + k, 1 + i * n1 + (k + 1) % n1), (1 + i * n1 + (k + 1) % n1, 1 + (i + 1) * n1 + k, 1 + (i + 1) * n1 + (k + 1) % n1))]
        return np.array(P_), np.array(T_)
    gram = b.pele("grama", 1500, 0.013)
    gram.bola("ilha", (0, -0.030, 0.770), (0.250, 0.310, 0.075), parte="grama", k=0.02, pelo=(0.055, 0.35), rumo=(0.2, 0.3, 1))
    gram.bola("ilha", (0.060, -0.100, 0.800), (0.130, 0.140, 0.080), parte="grama", k=0.06, pelo=(0.055, 0.35), rumo=(0.2, 0.3, 1))
    rnd = np.random.default_rng(8)
    for x, y, r in ((-0.130, 0.090, 0.050), (-0.085, 0.140, 0.034), (0.150, 0.080, 0.038), (-0.150, -0.140, 0.040)):
        co, tri = globo((x, y, 0.835), (r, r * 0.85, r * 0.80), 9, 6)
        co += rnd.uniform(-0.12, 0.12, co.shape) * r
        b.poe((co, tri), "couro", "w", "ilha", lisa=False, sombra=0.4)
    tronco = curva([(0.050, -0.090, 0.850), (0.075, -0.100, 0.960), (0.030, -0.110, 1.070), (0.060, -0.090, 1.170)], 14)
    b.osso("arvore", "ilha", (0.050, -0.090, 0.850))
    b.poe(tubo(tronco, np.linspace(0.036, 0.016, 14), 9), "couro", "t", "arvore", sombra=0.3)
    for d, L in (((0.7, 0.2, 0.55), 0.15), ((-0.75, -0.1, 0.5), 0.17), ((0.1, 0.7, 0.55), 0.13)):
        q0 = tronco[8]
        d = un(V(*d))
        b.poe(tubo(curva([q0, q0 + d * L * 0.6, q0 + d * L + V(0, 0, 0.03)], 7), np.linspace(0.017, 0.007, 7), 7), "couro", "t", "arvore", sombra=0.2)
    for c, r in (((0.065, -0.090, 1.230), 0.105), ((0.170, -0.055, 1.165), 0.080), ((-0.085, -0.110, 1.165), 0.088), ((0.045, 0.010, 1.150), 0.075), ((0.040, -0.180, 1.165), 0.078), ((-0.010, -0.080, 1.270), 0.072)):
        co, tri = globo(c, r, 20, 14)
        d = un(co - V(*c))
        co = co + d * (np.sin(co @ V(63, 41, 57)) * np.sin(co @ V(-37, 71, 49)) * 0.16 * r)[:, None]
        b.poe((co, tri), "pano", "p", "arvore", tom=lambda p, c=c: 0.86 + 0.22 * passo(c[2] - 0.08, c[2] + 0.08, p[:, 2]), sombra=0.4)

    def pinta(p, n, q_, nome):
        x, y, z = p.T
        if nome == "grama":
            # a grama usa a cor dela, e não a da pele
            return np.full(len(p), 1.0), np.zeros(len(p)), np.zeros(len(p))
        manto = q_("perna") * passo(0.2, 0.9, n[:, 1] + 0.4 * np.abs(n[:, 0])) * 0.7
        manto = np.maximum(manto, q_("cabeca") * passo(0.3, 0.9, n[:, 2]) * 0.8)
        barriga = np.maximum(q_("ventre") * passo(0.1, -0.5, n[:, 2]), q_("pescoco", "cabeca", "queixo") * passo(0.2, -0.4, n[:, 2]))
        # faixa clara atrás do olho
        barriga = np.maximum(barriga, passo(0.016, 0.008, np.abs(z - 0.715 + (0.68 - y) * 0.35)) * passo(0.68, 0.64, y) * q_("cabeca", "pescoco"))
        return 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)), manto * (1 - barriga), barriga, np.zeros(len(p))

    b.grava(pinta, peles={"grama": "v"}, filhote=FILHOTE | {"cabeca": [1.30, 1.22, 1.30, 1.28], "olho": [1.65, 1.45, 1.75, 1.0], "raiz": [0.86, 0.84, 0.90, 0.84], "peito": [0.86, 0.84, 0.90, 0.84], "bacia": [0.86, 0.84, 0.90, 0.84], "ombro": [1, 1, .95, .9], "cotovelo": [1, 1, .95, .9], "pulso": [1.05, 1.05, 1, .95], "pata": [1.05, 1.05, 1, 1], "quadril": [1, 1, .95, .9], "joelho": [1, 1, .95, .9], "jarrete": [1.05, 1.05, 1, .95], "pe": [1.05, 1.05, 1, 1], "ilha": [0.72, 0.72, 0.60, 0.72], "arvore": [0.30, 0.30, 0.30, 0.3]}, escamas=34, marcha="lenta", veste_=dict(tem=("coleira", "armadura")))  # fmt: skip


@criatura("coelho")
def coelho():
    b = Bicho("coelho", "quatro", malha=0.0105, teto=10000, pelo=(0.036, 0.65))
    b.zona(a=("Pelagem", "#b9c0f0"), b=("Sombras do luar", "#7f86cf"), c=("Barriga e cauda", "#fbfbff"), f=("Lua", "#ffe08a"), o=("Olhos", "#5a7bff"), n=("Nariz", "#f0a0b4"), k=("Unhas", "#8a8fb8"), d=("Dentes e bigodes", "#fffaf0"), r=("Boca", "#d5808c"))
    m = dict(
        raiz=(0, -0.06, 0.50), bacia=(0, -0.26, 0.48), peito=(0, 0.10, 0.52),
        pescoco=[(0, 0.230, 0.600), (0, 0.290, 0.690)], cabeca=(0, 0.330, 0.780), mandibula=(0, 0.400, 0.760), focinho=(0, 0.470, 0.795),
        olho=(0.090, 0.430, 0.860), orelha=(0.050, 0.290, 0.930), rabo=[(0, -0.440, 0.450), (0, -0.490, 0.470)],
        braco=[(0.085, 0.200, 0.440), (0.095, 0.150, 0.310), (0.090, 0.210, 0.140), (0.090, 0.225, 0.045)],
        perna=[(0.120, -0.270, 0.420), (0.165, -0.090, 0.300), (0.140, -0.350, 0.110), (0.140, -0.200, 0.045)],
    )  # fmt: skip
    quatro_patas(b, m)
    e = b.e
    e.bola("peito", (0, 0.110, 0.470), (0.130, 0.170, 0.150), parte="tronco", k=0.07, rumo=(0, -1, -0.4))
    e.cone("raiz", (0, 0.080, 0.520), (0, -0.230, 0.470), 0.125, 0.170, parte="tronco", k=0.09, rumo=(0, -1, -0.1))
    e.bola("bacia", (0, -0.270, 0.430), (0.185, 0.190, 0.195), parte="tronco", k=0.08, rumo=(0, -1, -0.3))
    e.cone("pescoco1", (0, 0.180, 0.560), (0, 0.320, 0.760), 0.110, 0.098, parte="pescoco", k=0.07, pelo=(0.045, 0.6), rumo=(0, -0.7, -0.8))
    o, c, p, t = (V(*x) for x in m["braco"])
    e.cone("ombro.L", o, c, 0.062, 0.042, parte="ombro", k=0.05, rumo=(0, -0.3, -1))
    e.cone("cotovelo.L", c, p, 0.040, 0.030, parte="cotovelo", k=0.03, pelo=(0.020, 0.75), rumo=(0, 0, -1))
    e.cone("pulso.L", p, t, 0.030, 0.030, parte="pulso", k=0.02, pelo=(0.016, 0.75), rumo=(0, 0, -1))
    e.bola("pata.L", t + V(0, 0.022, -0.012), (0.036, 0.054, 0.030), parte="pata", k=0.02, pelo=(0.014, 0.7), rumo=(0, 1, -0.2))
    a, j, h, t = (V(*x) for x in m["perna"])
    e.cone("quadril.L", a, j, 0.128, 0.076, parte="coxa", k=0.06, chato=((1, 0, 0), 0.74), rumo=(0, 0.2, -1))
    e.cone("joelho.L", j, h, 0.062, 0.034, parte="joelho", k=0.04, pelo=(0.024, 0.75), rumo=(0, -1, -0.4))
    e.cone("jarrete.L", h, t + V(0, 0.02, 0), 0.034, 0.036, parte="jarrete", k=0.03, pelo=(0.018, 0.75), rumo=(0, 1, -0.1))
    e.cone("pe.L", t + V(0, -0.080, -0.008), t + V(0, 0.095, -0.010), 0.036, 0.038, parte="pata", k=0.02, pelo=(0.016, 0.7), rumo=(0, 1, -0.1))
    e.bola("cabeca", (0, 0.370, 0.840), (0.118, 0.130, 0.110), parte="cabeca", k=0.05, pelo=(0.024, 0.75), rumo=(0, -1, 0.2))
    par(e.bola("cabeca", (0.060, 0.410, 0.790), (0.062, 0.076, 0.060), parte="bochecha", k=0.04, pelo=(0.030, 0.65), rumo=(0.6, -1, -0.3)))
    par(e.bola("focinho", (0.024, 0.495, 0.785), (0.030, 0.026, 0.024), parte="focinho", k=0.02, pelo=(0.010, 0.8), rumo=(0.7, -0.6, 0)))
    e.cone("focinho", (0, 0.440, 0.830), (0, 0.500, 0.805), 0.040, 0.024, parte="focinho", k=0.03, pelo=(0.010, 0.8), rumo=(0, -1, 0.3))
    q = b.pele("mandibula", 300, 0.010)
    q.cone("mandibula", (0, 0.400, 0.750), (0, 0.485, 0.752), 0.038, 0.020, parte="queixo", k=0.03, pelo=(0.010, 0.8), rumo=(0, -1, -0.2))
    b.poe(globo((0, 0.524, 0.806), (0.014, 0.009, 0.010), 12, 8), "placa", "n", "focinho", sombra=0.0)
    b.poe(caixinha((0.0065, 0.508, 0.762), (0.012, 0.006, 0.022)), "osso", "d", "focinho", par=True, sombra=0.0)
    for a_, L in ((0.08, 0.105), (-0.08, 0.115), (-0.24, 0.095)):
        q0 = V(0.040, 0.505, 0.788)
        r_ = un(V(1, 0.10, a_))
        b.poe(tubo(curva([q0, q0 + r_ * L * 0.6, q0 + (r_ + V(0, -0.12, -0.08)) * L], 6), np.linspace(0.0015, 0.0004, 6), 4), "osso", "d", "focinho", par=True, sombra=0.0)
    b.olho("olho.L", (0.058, 0.408, 0.852), 0.066, (0.72, 0.68, 0.05), 0.042, 0.038, tomba=0.10, iris=1.05, pupila=1.1, grossa=0.0036, brilho=0.10)
    # orelhas compridas, com osso no meio para dobrar
    for x0, tip in (((0.050, 0.290, 0.925), (0.130, 0.215, 1.290)),):
        base, ponta = V(*x0), V(*tip)
        f = un(V(0.30, 0.93, 0.20))
        meio = mistura(base, ponta, 0.5) + V(0.006, -0.008, 0)
        e.cone("orelha.L", base, meio, 0.036, 0.052, parte="orelha", k=0.022, chato=(f, 0.36), pelo=(0.014, 0.8), rumo=ponta - base)
        e.cone("orelha.L", meio, ponta, 0.052, 0.012, parte="orelha", k=0.010, chato=(f, 0.34), pelo=(0.014, 0.8), rumo=ponta - base)
        e.cone("orelha.L", base + f * 0.026 + V(0.004, 0, 0.04), meio + f * 0.026, 0.018, 0.034, k=0.010, chato=(f, 0.6), corta=True)
        e.cone("orelha.L", meio + f * 0.026, ponta + f * 0.012 - V(0.012, 0, 0.055), 0.034, 0.006, k=0.010, chato=(f, 0.6), corta=True)
    e.bola("rabo1", (0, -0.470, 0.470), (0.062, 0.058, 0.060), parte="rabo", k=0.03, pelo=(0.055, 0.35), rumo=(0, -1, 0.5))
    for i in range(6):
        a_ = math.pi * (0.05 + 0.65 * i / 5)
        f = V(math.sin(a_), math.cos(a_) * 0.9, 0)
        e.tufo("pescoco1", V(0, 0.225, 0.640) + f * 0.095, f * 0.6 + V(0, 0, -1), 0.090, 0.026, parte="juba", pelo=(0.030, 0.6))
        for v in e.v[-2:]:
            v.dois = True

    def pinta(p, n, q_, nome):
        x, y, z = p.T
        manto = q_("tronco", "pescoco", "cabeca", "coxa") * passo(0.2, 0.9, n[:, 2]) * 0.55
        manto = np.maximum(manto, q_("orelha") * np.maximum(passo(0.1, -0.3, n[:, 1]) * 0.5, passo(1.18, 1.26, z)))
        # a lua crescente na testa
        d1 = np.hypot(x, z - 0.905 + 0.0 * y)
        d2 = np.hypot(x - 0.012, z - 0.914)
        lua = passo(0.034, 0.028, d1) * passo(0.026, 0.032, d2) * passo(0.40, 0.42, y)
        # e as pintas de luz no dorso
        pt = passo(0.60, 0.80, np.sin(x * 52 + 1.6) * np.sin(y * 41 + 0.7)) * q_("tronco") * passo(0.55, 0.85, n[:, 2])
        luz = np.maximum(lua, pt * 0.9)
        barriga = np.maximum(q_("tronco") * passo(0.0, -0.6, n[:, 2]), q_("rabo", "juba"))
        return 1.0 + 0.22 * passo(0.3, 0.8, luz), manto * (1 - barriga) * (1 - luz), barriga

    b.grava(pinta, filhote=FILHOTE | {"cabeca": [1.26, 1.20, 1.24, 1.22], "olho": [1.45, 1.30, 1.55, 1.0], "orelha": [1.05, 1.0, 0.80, 1.0], "rabo": [1.15, 1.15, 1.15, 1.0], "bacia": [0.94, 0.84, 0.92, 0.84]}, marcha="salto")


if __name__ == "__main__":
    roda()
