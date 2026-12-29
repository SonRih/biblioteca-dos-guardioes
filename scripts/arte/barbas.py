"""As barbas do estilo figura de anime (ADR-117), em fios curtos sobre o queixo novo."""


import numpy as np

from base import *  # noqa: F403
from figura import around, at_head, decal, face_y, fine, lock, mesh, nova, oval
from penteados import fibre


def spot(x, t, out=0.0):
    return np.array([x, float(face_y(x, t)) - out, t])


def carpet(material, out=0.012, high=0.33, cheek=0.19, lip=0.098, reach=104):
    """O tapete da barba: do queixo até a linha da bochecha, abaixo da boca."""
    rows, cols = fine(16, 8), fine(72, 32)
    verts = []
    for i in range(rows):
        s = i / (rows - 1)
        for k in range(cols):
            az = -reach + 2 * reach * k / (cols - 1)
            off = abs(az)
            top = np.interp(off, (0, 9, 17, 30, 60, reach), (lip, lip, cheek * 0.88, cheek, cheek + 0.05, high))
            t = 0.004 + (top - 0.004) * s
            verts.append(around(az, t, out * (1 if 0 < i < rows - 1 else 0.2)))
    faces = [(i * cols + k, i * cols + k + 1, (i + 1) * cols + k + 1, (i + 1) * cols + k) for i in range(rows - 1) for k in range(cols - 1)]
    obj = mesh(at_head(verts), faces, material, "barba", sub=fine(1, 0))
    obj.data.uv_layers.new(name="fio")
    return obj


def whisker(m, size=1.0, curl=0.0, width=0.017):
    for s in (-1, 1):
        lock([spot(s * 0.004, 0.176, 0.012), spot(s * 0.030 * size, 0.172, 0.022), spot(s * 0.062 * size, 0.156 + curl * 0.2, 0.018), spot(s * 0.088 * size, 0.146 + curl, 0.012 + curl * 0.3)], width, m, thick=0.6, ridges=2, root=0.55)


def hang(m, length, width=0.050, spread=1.0, rows=2, seed=3):
    """Mechas que descem do queixo e se juntam numa ponta."""
    r = np.random.default_rng(seed)
    for row in range(rows):
        n = fine(13, 9) - 2 * row
        for i in range(n):
            x = -1 + 2 * i / (n - 1)
            az = x * 74
            root = around(az, 0.10 + 0.12 * abs(x) ** 1.5, 0.004)
            tip = np.array([x * 0.10 * spread, -0.40 + 0.10 * abs(x), -length * (1 - 0.45 * x * x) * r.uniform(0.9, 1.08)])
            mid = np.array([x * 0.235, -0.445 + 0.20 * x * x - 0.02 * row, 0.02])
            lock([root, mid, mid * 0.45 + tip * 0.55 + [0, -0.015, 0], tip], width, m, thick=0.45, ridges=3, root=0.6, seed=float(i))


def beard(P, kind):
    m = fibre(P)
    if kind in ("curta", "longa", "cerrada", "lenhador", "trancada"):
        carpet(m, 0.018 if kind in ("longa", "lenhador", "trancada") else 0.012)
    if kind == "bigode":
        whisker(m)
    elif kind == "curta":
        whisker(m, 0.95)
        hang(m, 0.075, 0.045, 1.6, rows=2)
    elif kind == "longa":
        whisker(m, 1.05)
        hang(m, 0.40, 0.056, 0.8, rows=3)
    elif kind == "cerrada":
        whisker(m, 0.95, width=0.014)
    elif kind == "lenhador":
        whisker(m, 1.15, width=0.021)
        hang(m, 0.24, 0.062, 1.5, rows=3)
    elif kind == "trancada":
        whisker(m, 1.05)
        hang(m, 0.10, 0.050, 0.7, rows=2)
        gold = mat("#e9c46a", 0.25, 1)
        for i in range(6):
            for s in (-1, 1):
                a = np.array([s * 0.020 * (1 - i * 0.08), -0.44 + 0.01 * i, -0.06 - i * 0.055])
                obj = nova(ball(tuple(at_head(a)), tuple(np.array([0.030, 0.028, 0.040]) * (1 - i * 0.07) * 0.47), m, (0, s * 28, 0)))
                obj.data.uv_layers.new(name="fio")
        for t in (-0.055, -0.36):
            nova(lathe([(0.008, -0.008), (0.020, -0.008), (0.020, 0.008), (0.008, 0.008)], gold, tuple(at_head((0, -0.43, t))), subsurf=0))
        lock([(0, -0.40, -0.36), (0.004, -0.40, -0.42), (0, -0.39, -0.48)], 0.030, m, thick=0.7, ridges=2)
    elif kind == "cavanhaque":
        whisker(m, 0.62, width=0.013)
        for s in (-1, 1):
            lock([spot(s * 0.056, 0.160, 0.010), spot(s * 0.064, 0.120, 0.012), spot(s * 0.050, 0.075, 0.014), spot(s * 0.016, 0.045, 0.012)], 0.017, m, thick=0.6, ridges=2, root=0.6)
        for x in (-0.028, 0, 0.028):
            lock([spot(x, 0.090, 0.006), spot(x, 0.045, 0.022), (x * 0.6, -0.432, -0.015), (x * 0.2, -0.418, -0.075)], 0.028, m, thick=0.6, ridges=2, root=0.6)
    elif kind == "mosca":
        lock([spot(0, 0.103, 0.004), spot(0, 0.080, 0.012), spot(0, 0.055, 0.008)], 0.017, m, thick=0.6, ridges=2, root=0.7)
    elif kind == "ancora":
        whisker(m, 0.72, width=0.011)
        lock([spot(0, 0.103, 0.004), spot(0, 0.070, 0.012), (0, -0.432, 0.010), (0, -0.420, -0.045)], 0.017, m, thick=0.6, ridges=2, root=0.7)
        for s in (-1, 1):
            lock([spot(0, 0.040, 0.010), spot(s * 0.050, 0.044, 0.012), spot(s * 0.098, 0.078, 0.008)], 0.015, m, thick=0.6, ridges=1, root=0.7)
    elif kind == "bigodao":
        whisker(m, 1.45, 0.060, 0.024)
    elif kind == "fino":
        whisker(m, 0.8, -0.004, 0.0075)
    elif kind in ("costeleta", "suicas"):
        for s in (-1, 1):
            for k in range(5 if kind == "suicas" else 3):
                az = s * (92 - 8 * k)
                end = 0.09 + 0.012 * k if kind == "suicas" else 0.20 + 0.02 * k
                lock([around(az, 0.42, 0.008), around(az, 0.32, 0.016), around(az - s * 6, (0.32 + end) / 2, 0.022), around(az - s * 14, end, 0.010)], 0.036, m, thick=0.45, ridges=2, root=0.6)
        if kind == "suicas":
            whisker(m, 1.3, 0.012, 0.018)
    elif kind == "rala":  # por fazer: só a sombra dos fios
        shade = mat(P.NEUTRAL, 0.9).copy()
        shade["tinge"] = 1
        node = next(n for n in shade.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Alpha"].default_value = 0.42
        obj = carpet(shade, 0.003)
        obj.name = "sombra"
        decal(oval(0, 0.170, 0.055, 0.011), shade, 1)
