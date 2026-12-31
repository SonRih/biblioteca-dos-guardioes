"""O cabelo da skin base: um corte por corpo, em tons neutros, porque a cor é escolha de quem usa."""

from fios import *  # noqa: F403
from fios import _linear, _un

CORRENTES, JUNTAS = 20, 4
TONS = ("#6f6f6f", "#cfcfcf", "#ffffff")


def cabeca(dados):
    c = Cabeca(dados["verts"], dados["faces"].tolist(), dados["nela"], dados["centro"], dados["tam"], dados["queixo"])
    # o cabelo comprido também cai por cima do capuz e dos ombros
    c.obst.append(BVHTree.FromPolygons([tuple(p) for p in dados["corpo_verts"]], dados["corpo_faces"].tolist()))
    return c


def cabelos(cab, corpo):
    return curto(cab) if corpo == "m" else comprido(cab)


def curto(cab):
    """Curto e desfiado, com a franja jogada para um lado."""
    c = Cabeleira(*TONS, 7, 0.86, cab)
    c.couro(lambda a: float(np.interp(abs(a), (0, 40, 62, 78, 96, 125, 180), (50, 44, 26, 8, 2, -20, -34))), 0.004)
    g = lambda s: float(c.rnd.normal(0, s))  # noqa: E731
    k = {"grossa": 0.44, "junta": 0.66, "cheio": 0.28, "fim": 0.08, "varia": 0.12}
    # alto da cabeça: do redemoinho para fora, com as pontas levantadas
    for el, n, comp, sobe, larg in ((86, 5, 0.25, 0.50, 0.050), (72, 9, 0.27, 0.34, 0.050), (58, 11, 0.27, 0.10, 0.046)):
        for i in range(n):
            az = 180 + 360 * i / n + g(6)
            a = (az + 180) % 360 - 180
            if abs(a) < 64:
                continue
            c.tufo(cab.guia(az, el + g(3), rumo_(az) + [0.12, 0.14, sobe], comp * (1 + g(0.10)), 0.78, 0.026 + abs(g(0.012)), 0.010, i), larg, 5, **k)
    # franja: nasce de um lado, sobe um pouco e atravessa a testa
    for az, el, x, comp, larg in ((-58, 54, 0.30, 0.27, 0.042), (-46, 58, 0.42, 0.30, 0.046), (-32, 62, 0.52, 0.33, 0.050), (-17, 65, 0.56, 0.34, 0.052), (-2, 66, 0.52, 0.33, 0.052), (14, 65, 0.46, 0.31, 0.050), (31, 62, 0.40, 0.28, 0.048), (48, 57, 0.36, 0.25, 0.044)):
        c.tufo(cab.guia(az, el, rumo_(az) * 0.95 + [x, -0.10, 0.50], comp, 0.95, 0.036 + abs(g(0.006)), 0.010, az), larg, 5, **k)
        c.tufo(cab.guia(az + 4, el - 9, rumo_(az) * 0.95 + [x * 0.8, 0, 0.16], comp * 0.80, 0.95, 0.016, 0.008, az + 3), larg * 0.86, 4, **k)
    # lados e nuca, mais curtos
    for s in (1, -1):
        for az, el, comp in ((63, 46, 0.25), (72, 36, 0.22), (82, 44, 0.24), (92, 34, 0.21), (106, 42, 0.23), (118, 28, 0.20), (66, 24, 0.17), (76, 20, 0.13), (104, 17, 0.14)):
            c.tufo(cab.guia(s * az + g(3), el + g(2), rumo_(s * az) * 0.45 + [0, 0.30, -0.50], comp * (1 + g(0.07)), 0.85, 0.016, 0.006, az), 0.038, 4, **k)
    for el, a0, a1, n, comp in ((44, 122, 238, 7, 0.22), (28, 126, 234, 7, 0.19), (12, 130, 230, 7, 0.16), (-4, 138, 222, 6, 0.13)):
        for i in range(n):
            az = a0 + (a1 - a0) * i / (n - 1) + g(3)
            c.tufo(cab.guia(az, el, rumo_(az) * 0.42 + [0, 0.05, -0.75], comp * (1 + g(0.06)), 0.8, 0.018, 0.006, i), 0.042, 4, **k)
    # fios fora do lugar
    c.fio(cab.guia(10, 80, (0.45, -0.45, 0.95), 0.19, 0.95, 0.034), 0.010)
    c.fio(cab.guia(-70, 76, (-0.75, -0.10, 0.70), 0.18, 0.95, 0.030), 0.009)
    return c


def comprido(cab):
    """Rabo de cavalo alto e comprido, franja de lado e duas mechas emoldurando o rosto."""
    c = Cabeleira(*TONS, 11, 0.88, cab)
    c.couro(lambda a: float(np.interp(abs(a), (0, 40, 62, 80, 98, 130, 180), (50, 44, 26, 6, -4, -24, -36))), 0.004)
    g = lambda s: float(c.rnd.normal(0, s))  # noqa: E731
    k = {"grossa": 0.36, "varia": 0.04}
    p, n = cab.cranio(180, 38)
    no = p + n * 0.030
    alvo = _un(no - cab.centro)

    def puxada(az, el, alto):
        """Da beira do cabelo até o prendedor, rente à cabeça."""
        de = _un(cab.cranio(az, el)[0] - cab.centro)
        ang = math.acos(np.clip(de @ alvo, -1, 1))
        pts = []
        for t in np.linspace(0, 1, 22):
            w = (math.sin((1 - t) * ang) * de + math.sin(t * ang) * alvo) / math.sin(ang)
            hit = cab.raio.ray_cast(Vector(cab.centro + w), Vector(-w), 1.0)
            q = np.array(hit[0]) if hit[0] is not None else cab.centro + w * 0.15
            pts.append(q + w * (0.002 + alto * math.sin(min(t * 1.5, 1) * math.pi / 2)))
        return np.array(pts[:-1] + [no])

    beira = lambda a: float(np.interp(abs(a), (0, 40, 62, 80, 98, 130, 180), (52, 46, 29, 11, 0, -20, -32)))  # noqa: E731
    for az in np.r_[np.linspace(-172, 172, 27)]:
        if abs(az) > 7:
            c.tufo(puxada(az, beira(az), 0.016 + abs(g(0.005))), 0.046, 5, junta=0.45, cheio=0.45, fim=0.45, solto=False, **k)
    for az, el in ((-24, 68), (0, 72), (24, 68), (-60, 60), (60, 60), (-100, 52), (100, 52), (-140, 36), (140, 36)):  # volume por cima
        c.tufo(puxada(az, el, 0.030 + abs(g(0.004))), 0.056, 5, junta=0.45, cheio=0.45, fim=0.45, solto=False, **k)
    # prendedor
    eixo = _un(np.array([0, 0.95, 0.22]))
    u = _un(np.cross(eixo, [1.0, 0, 0]))
    v = np.cross(eixo, u)
    escuro = tuple(_linear(h) * 0.10 for h in TONS)
    for d in (-0.010, 0.012):
        a = np.linspace(0, 2 * math.pi, 26)[:, None]
        c.tufos.append({"p": refaz(no + eixo * d + 0.044 * (np.cos(a) * u + np.sin(a) * v), 40), "solto": False, "peso": 0.01})
        c.fita(no + eixo * d + 0.044 * (np.cos(a) * u + np.sin(a) * v), 0.014, 0.8, 0, 0.5, 1.0, tufo=len(c.tufos) - 1, cores=escuro, seg=24)
    # a cauda
    for anel, m, comp, larg in ((0.0, 1, 0.98, 0.056), (0.45, 6, 0.94, 0.050), (0.95, 10, 0.86, 0.046)):
        for i in range(m):
            a = 2 * math.pi * i / m + anel
            sai = u * math.cos(a) * anel + v * math.sin(a) * anel
            d = _un(eixo + sai * 0.34)
            q, pts = no + sai * 0.030, []
            for t in np.linspace(0, 1, 30):
                pts.append(q.copy())
                d = _un(d + np.array([0, -0.010, -0.21]) * (0.45 + t))
                q = q + d * comp * (1 + g(0.01)) / 30
            pts = np.array(pts)
            t = np.linspace(0, 1, 30)[:, None]
            pts = pts + sai * 0.050 * np.sin(np.minimum(t * 1.3, 1) * math.pi) + np.array([1.0, 0, 0]) * np.sin(t * 5.5 + 0.6) * 0.030 * t
            # o cabelo cai por fora do capuz
            for i_, x in enumerate(pts):
                for tree in cab.obst[1:]:
                    ps, m_, _, _ = tree.find_nearest(Vector(x))
                    if ps is not None and (x - np.array(ps)) @ np.array(m_) < 0.030:
                        pts[i_] = np.array(ps) + np.array(m_) * 0.030
            c.tufo(alisa(pts, 4), larg * (1 + g(0.06)), 6, junta=0.42, cheio=0.40, fim=0.12, espalha=0.018, grossa=0.36, varia=0.14)
    # franja de lado: sai da risca e passa por cima do olho
    f = {"grossa": 0.40, "junta": 0.62, "cheio": 0.34, "fim": 0.08, "varia": 0.08}
    for az, el, x, comp, larg in ((24, 60, -0.80, 0.30, 0.046), (14, 62, -0.82, 0.34, 0.048), (2, 62, -0.76, 0.35, 0.048), (-12, 60, -0.62, 0.33, 0.046), (-26, 56, -0.50, 0.30, 0.044), (32, 58, 0.72, 0.24, 0.044), (42, 54, 0.60, 0.24, 0.042)):
        c.tufo(cab.guia(az, el, rumo_(az) * 0.85 + [x, 0.02, 0.42], comp, 0.92, 0.030 + abs(g(0.005)), 0.012, az), larg, 5, **f)
    for s in (1, -1):  # moldura do rosto
        for az, comp, larg in ((60, 0.44, 0.030), (67, 0.52, 0.032)):
            c.tufo(cab.guia(s * az, 40, rumo_(s * az) * 0.55 + [s * 0.10, -0.16, -0.40], comp, 0.92, 0.022, 0.022, az), larg, 4, espalha=0.008, **f)
    c.fio(cab.guia(12, 74, (0.45, -0.60, 0.75), 0.26, 1.0, 0.030), 0.010)
    return c
