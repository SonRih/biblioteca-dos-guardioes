"""Armadura em placas soltas que se sobrepõem, pensada para o esqueleto (ADR-118). Arte própria.

Cada objeto diz, quando não dobra, a que osso segue (`osso`); placa que acompanha o corpo leva `macio`.
"""

import math

import numpy as np

import figura as F
import moldes as M
from base import *  # noqa: F403
from figura import nova


def liso(v, a, b):
    k = min(max((v - a) / (b - a), 0), 1)
    return k * k * (3 - 2 * k)


def marca(obj, parte, osso=None):
    if osso:
        obj["osso"] = osso
    else:
        obj["macio"] = 1
    return obj


def chapa(ponto, aco, ouro, parte, osso, n=20, m=14, thick=0.016, lip=0.010, fio=0.0085, crista=0.0, aberta=False):
    """Placa fechada, com beira virada e filete. `ponto(u, v)` devolve lugar e normal, com u e v de 0 a 1."""
    fora, dentro = [], []
    for j in range(m + 1):
        for i in range(n + 1):
            u, v = i / n, j / m
            p, q = ponto(u, v)
            borda = min(u, 1 - u) * 1.0, min(v, 1 - v)
            sobe = lip * (1 - liso(min(borda[0] * 2.2, borda[1] * 2.0), 0.02, 0.16))
            sobe += crista * math.exp(-(((u - 0.5) / 0.035) ** 2))
            fora.append(p + q * (thick + sobe))
            dentro.append(p)
    w = n + 1
    faces = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(m) for i in range(n)]
    total = len(fora)
    beira = [i for i in range(w)] + [j * w + n for j in range(1, m + 1)] + [m * w + i for i in range(n - 1, -1, -1)] + [j * w for j in range(m - 1, 0, -1)]
    faces += [(a, total + a, total + b, b) for a, b in zip(beira, beira[1:] + beira[:1])]
    marca(F.mesh(fora + dentro, faces, aco, "chapa"), parte, osso)
    if ouro:
        marca(F.cord([fora[i] for i in beira], fio, ouro, closed=True), parte, osso)
    return fora, w


def tronco_em(b, a0, a1, low, top, out, bojo=0.0, mask="tronco"):
    """Superfície em volta do tronco: ângulos em graus, alturas por função do ângulo."""

    def ponto(u, v):
        a = math.radians(a0 + (a1 - a0) * u)
        z = low(u) + (top(u) - low(u)) * v
        r = float(b.radius(mask, z, a)) + out + bojo * math.sin(math.pi * v) * math.sin(math.pi * u)
        return np.array([math.sin(a) * r, -math.cos(a) * r, z]), np.array([math.sin(a), -math.cos(a), 0.0])

    return ponto


def cano(a, b_, frente, raio, a0, a1, t0, t1, bico=0.0):
    """Superfície em volta de um osso, de `a` até `b_`; `raio(t, ang)` em volta do eixo e `frente` é o ângulo zero."""
    a, b_ = np.array(a, float), np.array(b_, float)
    eixo = b_ - a
    eixo_u = eixo / np.linalg.norm(eixo)
    f = np.array(frente, float)
    f = f - eixo_u * (f @ eixo_u)
    f /= np.linalg.norm(f)
    lado = np.cross(eixo_u, f)

    def ponto(u, v):
        ang = math.radians(a0 + (a1 - a0) * u)
        t = t0 + (t1 - t0) * v - bico * (1 - v) * math.cos(math.pi * (u - 0.5)) ** 2 * (1 if bico > 0 else -1) * abs(1)
        way = f * math.cos(ang) + lado * math.sin(ang)
        return a + eixo * t + way * raio(t, ang), way

    return ponto


def raio_do_corpo(b, mask, a, c, frente, folga):
    """Mede o braço ou a perna em volta do osso, em cada direção, para a placa ficar rente."""
    a, c, f = np.array(a, float), np.array(c, float), np.array(frente, float)
    eixo = c - a
    u = eixo / np.linalg.norm(eixo)
    f = f - u * (f @ u)
    f /= np.linalg.norm(f)
    lado = np.cross(u, f)
    d = b.verts[mask] - a
    t = d @ eixo / (eixo @ eixo)
    x, y = d @ f, d @ lado
    marks, turns = np.linspace(-0.2, 1.1, 27), np.linspace(-math.pi, math.pi, 49)
    size = np.full((27, 49), np.nan)
    for i, k in enumerate(marks):
        near = np.abs(t - k) < 0.06
        if near.sum() > 6:
            size[i] = (x[near][:, None] * np.cos(turns) + y[near][:, None] * np.sin(turns)).max(0)
    good = ~np.isnan(size[:, 0])
    cols = [np.interp(marks, marks[good], size[good, n]) for n in range(49)]
    table = np.array(cols).T

    def raio(k, ang=0.0):
        row = np.array([np.interp(k, marks, table[:, n]) for n in (int(v) for v in np.searchsorted(turns, [ang]) .clip(1, 48))])
        return float(row[0]) + folga

    return raio


def livro(centro, normal, escala, ouro, papel, parte, osso):
    """Emblema: um livro aberto."""
    z = Vector(normal).normalized()
    x = Vector((0, 0, 1)).cross(z).normalized()
    y = z.cross(x)
    at = lambda p, k: Vector(centro) + x * p[0] * escala + y * p[1] * escala + z * k  # noqa: E731
    for s in (-1, 1):
        for grande, k, material in ((1.0, 0.0, ouro), (0.84, 0.010, papel)):
            page = [(0.0, -0.62), (0.45, -0.44), (0.98, -0.52), (0.98, 0.46), (0.45, 0.56), (0.0, 0.40)]
            pts = [(s * (0.5 + (px - 0.5) * grande), py * grande) for px, py in page]
            verts = [at(p, k + 0.012) for p in pts] + [at(p, k - 0.02) for p in pts]
            n = len(pts)
            faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
            obj = F.mesh(verts, faces, material, "livro")
            for poly in obj.data.polygons:
                poly.use_smooth = False
            marca(obj, parte, osso)
        for k in range(3):
            yy = 0.22 - k * 0.22
            marca(nova(tube([at((s * 0.22, yy + 0.02), 0.026), at((s * 0.8, yy), 0.026)], 0.0035, ouro, caps=False)), parte, osso)


def tintas(P):
    """As cores de quem é herói: aço claro, ouro e esmalte na cor da skin."""
    return {
        "aco": mat("#d9dee8", 0.24, 0.86, coat=0.4), "escuro": mat("#6d7686", 0.34, 0.9), "ouro": mat("#e2ad4a", 0.24, 1),
        "esmalte": P.tint(0.26, 0.15, 0.8), "pano": P.tint(0.82), "malha": mat("#23252f", 0.78), "couro": mat("#4a3021", 0.6),
        "papel": mat("#fff3d2", 0.4, glow=0.5), "pedra": mat("#7fe3ff", 0.08, glow=2.4), "livro": True, "espinhos": False,
    }


def armadura(P, tinta):
    b = F.pose()
    j = b.j
    aco, escuro, ouro, esmalte, pano, malha, couro, papel, pedra = (tinta[k] for k in ("aco", "escuro", "ouro", "esmalte", "pano", "malha", "couro", "papel", "pedra"))

    M.torso(malha, None, None, "pe", 0.0)
    M.sleeves(malha, "pe", 0.12)
    cintura, ombro, gola = M.height(0.84), j["upperarm01.L"][2], j["neck01"][2]
    peito = cintura + (gola - cintura) * 0.62

    # Barriga: três lâminas que se sobrepõem.
    for k in range(3):
        z = cintura - 0.075 + k * 0.075
        chapa(tronco_em(b, -84, 84, lambda u, z=z: z - 0.018 * math.sin(math.pi * u), lambda u, z=z: z + 0.092 - 0.012 * math.sin(math.pi * u), 0.030 + 0.005 * (2 - k)), escuro if k == 1 else aco, ouro, "tronco", "spine04", 28, 5, 0.012, 0.004, 0.0055)
    # Peitoral em duas folhas e um centro de esmalte.
    baixo = cintura + 0.135
    for s in (-1, 1):
        a0, a1 = (6, 92) if s > 0 else (-92, -6)
        fim = lambda u, s=s: u if s > 0 else 1 - u  # noqa: E731
        chapa(tronco_em(b, a0, a1, lambda u, f=fim: baixo - 0.07 * (1 - f(u)) ** 1.5, lambda u, f=fim: gola - 0.085 - 0.02 * f(u) - 0.10 * max(0, f(u) - 0.55) ** 1.0 * 2, 0.040, 0.034), aco, ouro, "tronco", "spine02", 22, 16, 0.016, 0.010, 0.009)
    chapa(tronco_em(b, -11, 11, lambda u: baixo - 0.12 + 0.13 * abs(u - 0.5), lambda u: gola - 0.075 - 0.02 * abs(u - 0.5), 0.060, 0.030), esmalte, ouro, "tronco", "spine02", 10, 18, 0.014, 0.004, 0.0075, 0.006)
    frente = F.on_body(peito - 0.01, 0.0, 0.118, mask="tronco")
    if tinta["livro"]:
        livro(frente, (0, -1, 0.10), 0.105, ouro, papel, "tronco", "spine02")
    marca(nova(ball(F.on_body(baixo - 0.045, 0.0, 0.092, mask="tronco"), (0.022, 0.014, 0.030), pedra)), "tronco", "spine02")
    # Costas.
    for s in (-1, 1):
        a0, a1 = (100, 176) if s > 0 else (184, 260)
        chapa(tronco_em(b, a0, a1, lambda u: baixo - 0.06, lambda u: gola - 0.06 - 0.05 * abs(u - 0.5), 0.036, 0.016), aco, ouro, "tronco", "spine02", 18, 14, 0.014, 0.008, 0.0075)
    # Gola em pé.
    meio = float((j["neck01"][1] + j["neck03"][1]) / 2)

    def colar(u, v):
        a = math.radians(-140 + 280 * u)
        r = 0.128 + 0.030 * v + 0.012 * (1 - v) ** 2
        return np.array([math.sin(a) * r, meio - math.cos(a) * r, gola - 0.045 + (0.088 + 0.016 * math.cos(a)) * v]), np.array([math.sin(a), -math.cos(a), 0.15])

    chapa(colar, aco, ouro, "tronco", "spine01", 30, 6, 0.012, 0.006, 0.0075)

    # Cinto, saiote de placas e pano na frente e atrás.
    marca(F.wrap([(cintura - 0.055, 0.040), (cintura - 0.115, 0.044)], couro, mask="quadril", thick=0.014), "tronco")
    fivela = F.on_body(cintura - 0.085, 0.0, 0.066)
    marca(nova(lathe([(0.026, -0.010), (0.052, -0.010), (0.052, 0.010), (0.026, 0.010)], ouro, fivela, (90, 0, 0), ring=True)), "tronco", "root")
    marca(nova(ball(fivela, (0.026, 0.014, 0.026), pedra)), "tronco", "root")
    quadril = cintura - 0.095
    for s in (-1, 1):
        for k, (centro, tam, lado) in enumerate(((36, 0.255, 21), (80, 0.235, 24), (126, 0.225, 23))):
            c0, c1 = s * centro - lado, s * centro + lado
            for fila in (1, 0):
                alto = quadril - fila * tam * 0.46
                chapa(tronco_em(b, c0, c1, lambda u, a=alto, t=tam, f=fila: a - t * (0.60 if f else 0.56) - 0.035 * math.sin(math.pi * u), lambda u, a=alto: a, 0.056 + 0.012 * (1 - fila) + 0.012 * fila, 0.014, "quadril"), aco if fila == 0 else escuro, ouro, "tronco", f"upperleg01.{'L' if s > 0 else 'R'}" if k == 0 else None, 12, 8, 0.011, 0.005, 0.0062)
    for a0, a1, desce in ((-15, 15, 0.70), (160, 200, 0.62)):
        folga = lambda v: 0.050 + 0.05 * (1 - v)  # noqa: E731

        def aba(u, v, a0=a0, a1=a1, desce=desce):
            a = math.radians(a0 + (a1 - a0) * u)
            z = quadril - 0.01 - (desce + 0.06 * math.sin(math.pi * u)) * (1 - v)
            r = float(b.radius("quadril", max(z, quadril - 0.26), a)) + folga(v) + 0.007 * math.sin(u * 15) * (1 - v)
            return np.array([math.sin(a) * r, -math.cos(a) * r, z]), np.array([math.sin(a), -math.cos(a), 0.0])

        chapa(aba, pano, ouro, "tronco", None, 16, 18, 0.006, 0.0, 0.0065)

    # Ombreiras de três lâminas, com a de cima em bico.
    for tag, s in (("L", 1), ("R", -1)):
        o, cot, pul = j[f"upperarm01.{tag}"], j[f"lowerarm01.{tag}"], j[f"wrist.{tag}"]
        fora = np.array([s * 1.0, -0.15, 0.5])
        braco = np.array(cot) - np.array(o)
        for k in (2, 1, 0):
            t0, t1 = (-0.30, 0.20) if k == 0 else (0.06 + 0.15 * (k - 1), 0.34 + 0.15 * (k - 1))
            grosso = 0.168 - 0.020 * k

            def raio(t, ang, k=k, grosso=grosso, t0=t0, t1=t1):
                v = (t - t0) / (t1 - t0)
                if k == 0:
                    return grosso * math.sqrt(max(1 - (1 - min(max(v, 0), 1)) ** 2.4, 0.0)) + 0.010
                return grosso + 0.012 * v

            chapa(cano(o + fora * 0.012, o + fora * 0.012 + braco, fora, raio, -104 + 6 * k, 104 - 6 * k, t0, t1), aco if k != 1 else escuro, ouro, "tronco", f"upperarm01.{tag}", 24, 9, 0.013, 0.006, 0.0075)
        topo = o + fora / np.linalg.norm(fora) * 0.182 + braco * 0.02
        marca(nova(ball(topo, (0.030, 0.026, 0.034), pedra)), "tronco", f"upperarm01.{tag}")
        marca(nova(lathe([(0.030, -0.010), (0.046, -0.006), (0.040, 0.012), (0.030, 0.012)], ouro, topo - fora * 0.012, (0, s * 64, 0), ring=True)), "tronco", f"upperarm01.{tag}")
        # Braçal e cotoveleira.
        mask = (b.fore > 0.55) & (np.sign(b.rest[:, 0]) == s)
        rente = raio_do_corpo(b, mask, cot, pul, fora, 0.026)
        chapa(cano(cot, pul, (s * 1.0, -0.2, 0.8), rente, -150, 150, 0.30, 0.95), aco, ouro, "tronco", f"lowerarm01.{tag}", 26, 9, 0.012, 0.007, 0.007)
        chapa(cano(cot, pul, (s * 1.0, -0.2, 0.8), lambda t, a: rente(t, a) + 0.016 * math.cos(a * 1.2), -44, 44, 0.36, 0.86), esmalte, ouro, "tronco", f"lowerarm01.{tag}", 12, 9, 0.010, 0.002, 0.005)

        # Coxas, joelheiras e grevas.
        q, joe, pe = j[f"upperleg01.{tag}"], j[f"lowerleg01.{tag}"], j[f"foot.{tag}"]
        mask = (b.leg > 0.5) & (np.sign(b.rest[:, 0]) == s)
        coxa = raio_do_corpo(b, mask & (b.shin < 0.5), q, joe, (0, -1, 0), 0.030)
        chapa(cano(q, joe, (s * 0.35, -1, 0), coxa, -86, 86, 0.40, 0.90), aco, ouro, "pernas", f"upperleg02.{tag}", 20, 12, 0.013, 0.008, 0.0075, 0.006)
        canela = raio_do_corpo(b, mask & (b.shin > 0.4) & (b.foot < 0.4), joe, pe, (0, -1, 0), 0.040)
        alto = lambda t, a: 0.112 * math.sqrt(max(1 - ((t + 0.02) / 0.185) ** 2, 0.02)) + 0.022  # noqa: E731
        chapa(cano(joe, pe, (s * 0.05, -1, 0), alto, -82, 82, -0.19, 0.15), aco, ouro, "pernas", f"lowerleg01.{tag}", 18, 10, 0.014, 0.004, 0.0075)
        marca(nova(ball(np.array(joe) + [0, -0.146, -0.010], (0.026, 0.016, 0.034), pedra)), "pernas", f"lowerleg01.{tag}")
        chapa(cano(joe, pe, (0, -1, 0), canela, -128, 128, 0.17, 0.90), aco, ouro, "pes", f"lowerleg01.{tag}", 26, 14, 0.013, 0.009, 0.0078, 0.009)
        chapa(cano(joe, pe, (0, -1, 0), lambda t, a: canela(t, a) + 0.012, -30, 30, 0.24, 0.80), esmalte, ouro, "pes", f"lowerleg01.{tag}", 10, 12, 0.012, 0.002, 0.0055, 0.006)
    M.trousers(malha, escuro, "pe")
    if tinta["espinhos"]:
        espinhos(b, aco, pedra)
    return couro


def fenda(points, r, material):
    """Rachadura acesa: quebrada, mais larga no meio."""
    n = len(points) - 1
    return nova(tube([tuple(p) for p in points], [r * (0.15 + 0.85 * math.sin(math.pi * (0.12 + 0.76 * i / n))) for i in range(n + 1)], material, caps=False, bezier=False))


def espinhos(b, aco, brilho):
    """O lado sombrio: pontas nos ombros, cotovelos e joelhos, e rachaduras acesas nas placas."""
    j = b.j

    def ponta(base_, tip, r, osso):
        a, c = np.array(base_, float), np.array(tip, float)
        curva = (a + c) / 2 + np.array([0, 0, 0.35 * np.linalg.norm(c - a) * 0.4])
        marca(nova(tube([tuple(a), tuple(curva), tuple(c)], [r, r * 0.62, r * 0.05], aco)), "tronco", osso)

    for tag, s in (("L", 1), ("R", -1)):
        o, cot, joe = j[f"upperarm01.{tag}"], j[f"lowerarm01.{tag}"], j[f"lowerleg01.{tag}"]
        for k, (dx, dy, dz, size, r) in enumerate(((0.10, -0.02, 0.15, 0.34, 0.046), (0.17, 0.02, 0.06, 0.26, 0.038), (0.03, 0.04, 0.17, 0.22, 0.034))):
            a = o + np.array([s * dx, dy, dz])
            ponta(a, a + np.array([s * size * 0.72, 0.05 + 0.04 * k, size * (0.86 - 0.3 * k)]), r, f"upperarm01.{tag}")
        fora = (cot - (o + j[f"wrist.{tag}"]) / 2)
        fora /= np.linalg.norm(fora)
        ponta(cot + fora * 0.05, cot + fora * 0.24, 0.036, f"lowerarm01.{tag}")
        ponta(joe + [0, -0.13, 0.02], joe + [s * 0.02, -0.24, 0.16], 0.034, f"lowerleg01.{tag}")
        for osso, a, c, r in ((f"upperarm01.{tag}", o, cot, 0.19), (f"lowerleg01.{tag}", joe, j[f"foot.{tag}"], 0.142)):
            for k in range(2):
                pts = []
                for q in range(5):
                    t = 0.02 + 0.13 * q if "arm" in osso else 0.26 + 0.12 * q
                    ang = math.radians((-34 + 68 * k) + 15 * (-1) ** q)
                    lado = np.array([s * math.cos(ang), math.sin(ang), 0.35]) if "arm" in osso else np.array([math.sin(ang), -math.cos(ang), 0])
                    pts.append(a + (c - a) * t + lado / np.linalg.norm(lado) * (r + 0.004))
                marca(fenda(pts, 0.013, brilho), "tronco", osso)
    for pts in (((0.05, 1.46), (0.13, 1.40), (0.10, 1.32), (0.20, 1.25), (0.17, 1.16)), ((-0.06, 1.42), (-0.15, 1.38), (-0.12, 1.28), (-0.22, 1.22)), ((-0.02, 1.30), (0.03, 1.20), (-0.02, 1.10))):
        marca(fenda([np.array(F.on_body(M.height(z), x, 0.094, mask="tronco")) for x, z in pts], 0.017, brilho), "tronco", "spine02")
