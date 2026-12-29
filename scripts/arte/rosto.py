"""Olhos, sobrancelhas e bocas do estilo figura de anime (ADR-117), pintados na pele como numa figura de coleção.

Tudo em alturas de cabeça: x para a direita de quem olha, t do queixo (0) ao alto (1).
"""

import math

import numpy as np

from base import *  # noqa: F403
import figura as F
from figura import bow, decal, ink, oval, painted

EX, EY = 0.157, 0.378
LASH = "#241a1c"


def lash():
    return mat(LASH, 0.5)


def lit(P):
    """Íris acesa, na cor escolhida."""
    material = mat(P.NEUTRAL, 0.39, glow=1.6)
    material["tinge"] = 1
    return material


def shape(side, points):
    return np.array([(side * (EX + a), EY + b) for a, b in points])


def opening(kind, side):
    """A pálpebra de cima e a de baixo, de dentro para fora."""
    high = {"serio": 0.034, "puxados": 0.032, "bravos": 0.029, "sono": 0.020, "gota": 0.052, "estrela": 0.054, "duplo": 0.050, "anime": 0.049, "cilios": 0.048, "afiados": 0.034, "acesos": 0.036}.get(kind, 0.045)
    tilt = {"puxados": 0.026, "bravos": 0.026, "felino": 0.024, "serio": 0.014, "afiados": 0.024, "acesos": 0.022, "gota": 0.006}.get(kind, 0.012)
    low = {"puxados": 0.032, "bravos": 0.036, "sono": 0.040, "serio": 0.040, "afiados": 0.034, "acesos": 0.034, "gota": 0.050}.get(kind, 0.044)
    inner = {"bravos": -0.010, "afiados": -0.016, "acesos": -0.016}.get(kind, -0.014)
    up = np.r_[
        bow(shape(side, ((-0.072, inner), (-0.055, high * 0.75), (-0.018, high * 1.12), (0.018, high * 1.02 + tilt * 0.4)))),
        bow(shape(side, ((0.018, high * 1.02 + tilt * 0.4), (0.052, high * 0.9 + tilt), (0.075, high * 0.45 + tilt), (0.086, -0.004 + tilt))))[1:],
    ]
    down = np.r_[
        bow(shape(side, ((0.086, -0.004 + tilt), (0.066, -low * 0.74), (0.035, -low), (0.004, -low)))),
        bow(shape(side, ((0.004, -low), (-0.03, -low), (-0.056, -low * 0.76), (-0.072, inner))))[1:],
    ]
    return up, down


def eyes(P, kind):
    from shapely.geometry import Polygon

    dark, white, iris = lash(), mat("#fbf8f6", 0.45, glow=0.05), lit(P) if kind == "acesos" else painted(P)
    glint = mat("#ffffff", 0.3, glow=0.6)
    skin_line = mat("#a5604f", 0.7)
    soft = kind in ("cilios", "gota", "estrela", "duplo", "anime")
    for side in (-1, 1):
        if kind == "fechados" or (kind == "piscada" and side == 1):
            curve = bow(shape(side, ((-0.074, 0.004), (-0.035, -0.040), (0.040, -0.042), (0.090, 0.012))))
            decal(ink(curve, (0.002, 0.007, 0.0085, 0.006)), dark, 4)
            for x, z, u, v in ((0.060, -0.022, 0.082, -0.046), (0.084, 0.004, 0.110, -0.012)):
                decal(ink(bow(shape(side, ((x, z), ((x + u) / 2, (z + v) / 2 - 0.004), (u, v))), 12), (0.004, 0.0025, 0.0006)), dark, 5)
            continue
        up, down = opening(kind, side)
        hole = Polygon(np.r_[up, down[1:-1]]).buffer(0)

        def lid(x, t):  # a sombra que a pálpebra faz no branco
            top = np.interp(x * side, up[:, 0] * side, up[:, 1])
            k = np.clip(1 - (top - t) / 0.024, 0, 1)[:, None]
            return 1 - k * np.array([0.34, 0.38, 0.28])

        decal(hole, painted(P, dye=False), 1, lid)
        cx, cy = side * (EX + 0.004) - 0.004, EY + (0.002 if kind not in ("bravos", "sono") else -0.010)
        rx, ry = {"puxados": (0.037, 0.043), "bravos": (0.035, 0.043), "gota": (0.050, 0.059), "serio": (0.039, 0.048), "afiados": (0.036, 0.045), "acesos": (0.036, 0.045)}.get(kind, (0.044, 0.056))
        disc = Polygon(oval(cx, cy, rx, ry)).buffer(0).intersection(hole)

        def shade(x, t):
            v = np.clip((t - cy + ry) / (2 * ry), 0, 1)
            r = np.hypot((x - cx) / rx, (t - cy) / ry)
            a = np.arctan2(t - cy, x - cx)
            tone = np.where(v < 0.45, 1.55 - 0.65 * v / 0.45, 0.9 - 0.6 * (v - 0.45) / 0.55)
            streak = (np.sin(a * 26) * 0.5 + np.sin(a * 41 + 1) * 0.5) * np.clip((r - 0.35) / 0.4, 0, 1) * np.clip(1 - v * 1.2, 0, 1)
            tone = tone * (1 + 0.14 * streak)
            rim = np.clip((r - 0.82) / 0.14, 0, 1)
            tone = tone * (1 - rim) + 0.2 * rim
            return np.repeat(np.clip(tone, 0.05, 1.6)[:, None], 3, 1)

        tint = painted(P, fixed="#e8a92c") if kind == "duplo" and side == 1 else iris
        decal(disc, tint, 2, shade, step=fine(0.0032, 0.010))
        if kind == "estrela":
            points = [(cx + math.sin(i * math.pi / 5) * (0.034 if i % 2 == 0 else 0.015), cy + math.cos(i * math.pi / 5) * (0.034 if i % 2 == 0 else 0.015)) for i in range(10)]
            decal(Polygon(points).intersection(hole), mat("#fff3b0", 0.3, glow=0.9), 3)
        else:
            pupil = oval(cx, cy + 0.004, 0.0085, 0.044) if kind == "felino" else oval(cx, cy + 0.004, rx * 0.35, ry * 0.40)
            decal(Polygon(pupil).intersection(hole), mat("#0d0a10", 0.3), 3)
        decal(Polygon(oval(cx - 0.017, cy + ry * 0.40, 0.0125, 0.0165, 0.2)).intersection(hole), glint, 4)
        decal(Polygon(oval(cx + 0.019, cy - ry * 0.40, 0.0062, 0.0085)).intersection(hole), glint, 4)
        # cílios de cima
        thick = 1.12 if soft or kind in ("piscada", "felino", "afiados", "acesos") else 0.98
        decal(ink(up + [0, 0.003], np.array((0.0016, 0.005, 0.0085, 0.0095, 0.0085, 0.006)) * thick), dark, 5)
        end = up[-1]
        flick = {"cilios": 0.030, "puxados": 0.034, "felino": 0.032, "afiados": 0.034, "acesos": 0.032}.get(kind, 0.027)
        tail = bow(np.array([end + [-side * 0.010, 0.014], end + [side * 0.008, 0.012], end + [side * flick, 0.022 + flick * 0.25]]), 16)
        decal(ink(tail, (0.007, 0.0048, 0.0006)), dark, 5)
        if kind in ("cilios", "estrela", "gota"):
            for a, b, c, d in ((0.055, 0.050, 0.084, 0.072), (0.036, 0.062, 0.058, 0.088)) + (((0.014, 0.068, 0.030, 0.094),) if kind == "cilios" else ()):
                decal(ink(bow(shape(side, ((a, b), ((a + c) / 2 + 0.004, (b + d) / 2 - 0.003), (c, d))), 12), (0.004, 0.0025, 0.0005)), dark, 5)
        decal(ink(down[8:52], (0.0006, 0.0026, 0.0020, 0.0008)), mat("#6a3a34", 0.6), 4)
        if kind == "sono":
            decal(ink(up[8:70] + [0, 0.018], (0.0006, 0.0024, 0.0024, 0.0006)), skin_line, 2)
        else:
            decal(ink(up[18:66] + [0, 0.017], (0.0005, 0.0015, 0.0017, 0.0006)), skin_line, 2)


def brows(P, kind):
    hair = P.tint(0.6)
    paths = {
        "arco": ((-0.080, 0.072), (-0.03, 0.090), (0.04, 0.110), (0.106, 0.090)),
        "reta": ((-0.084, 0.078), (-0.03, 0.084), (0.04, 0.092), (0.108, 0.086)),
        "brava": ((-0.094, 0.050), (-0.03, 0.070), (0.04, 0.112), (0.112, 0.108)),
        "triste": ((-0.080, 0.116), (-0.03, 0.118), (0.04, 0.104), (0.098, 0.072)),
        "arqueada": ((-0.075, 0.082), (-0.02, 0.112), (0.055, 0.150), (0.104, 0.088)),
        "unida": ((-0.160, 0.082), (-0.05, 0.094), (0.03, 0.120), (0.100, 0.088)),
    }
    widths = {"grossa": 2.0, "fina": 0.6, "brava": 1.55, "reta": 1.5, "unida": 1.9, "cortada": 1.5}.get(kind, 1.2)
    for side in (-1, 1):
        lift = 0.020 if kind == "torta" and side == 1 else -0.006 if kind == "torta" else 0
        path = bow(shape(side, paths.get(kind, paths["arco"]))) + [0, lift]
        w = np.array((0.0040, 0.0062, 0.0050, 0.0008)) * widths
        if kind == "cortada" and side == 1:
            decal(ink(path[:22], w[:3]), hair, 1)
            decal(ink(path[26:], (w[2], w[3])), hair, 1)
        else:
            decal(ink(path, w), hair, 1)


def mouth(P, kind):
    from shapely.affinity import scale
    from shapely.geometry import Polygon, box as rect

    def decal(shape, material, order):  # a boca cresce um pouco, para se ler de longe
        area = shape if hasattr(shape, "bounds") else Polygon(shape).buffer(0)
        F.decal(scale(area, 1.28, 1.22, origin=(0, 0.134)), material, order)

    line, lip, inside, white = mat("#8a3f3a", 0.6), mat("#d98478", 0.5), mat("#6e2226", 0.6), mat("#ffffff", 0.45)
    tongue = mat("#e8737c", 0.5)

    def stroke(points, widths=(0.0005, 0.0024, 0.0028, 0.0024, 0.0005), material=line, order=4):
        decal(ink(bow(points), widths), material, order)

    def lower(width=0.022, at=0.122):
        decal(oval(0, at, width, 0.0055), lip, 1)

    def open_(width, top, low, teeth=True, inner=inside):
        hole = np.r_[bow(((-width, top), (-width * 0.4, top - 0.008), (width * 0.4, top - 0.008), (width, top))), bow(((width, top), (width * 0.75, low - 0.006), (-width * 0.75, low - 0.006), (-width, top)))[1:-1]]
        area = Polygon(hole).buffer(0)
        decal(area, inner, 2)
        decal(area.intersection(Polygon(oval(0, low - 0.004, width * 0.6, (top - low) * 0.42))), tongue, 3)
        if teeth:
            decal(area.intersection(rect(-1, top - 0.017, 1, 1)), white, 3)
        stroke(((-width - 0.003, top + 0.002), (-width * 0.4, top - 0.007), (width * 0.4, top - 0.007), (width + 0.003, top + 0.002)))
        return area

    smile = ((-0.044, 0.146), (-0.016, 0.129), (0.016, 0.129), (0.044, 0.146))
    if kind == "aberta":
        open_(0.042, 0.146, 0.106)
    elif kind == "sorriso":
        lower()
        stroke(smile)
    elif kind == "torta":
        lower()
        stroke(((-0.038, 0.134), (-0.010, 0.128), (0.020, 0.130), (0.050, 0.154)))
    elif kind == "dentes":
        area = open_(0.054, 0.150, 0.108, teeth=False)
        decal(area, white, 4)
        stroke(((-0.046, 0.133), (-0.016, 0.128), (0.016, 0.128), (0.046, 0.133)), (0.0004, 0.0009, 0.0009, 0.0004), mat("#b9aaa0", 0.6), 5)
    elif kind == "seria":
        lower()
        stroke(((-0.036, 0.135), (-0.012, 0.137), (0.012, 0.137), (0.036, 0.135)))
    elif kind == "surpresa":
        decal(oval(0, 0.126, 0.018, 0.024), line, 2)
        decal(oval(0, 0.125, 0.0145, 0.020), inside, 3)
    elif kind == "triste":
        lower(at=0.116)
        stroke(((-0.040, 0.122), (-0.014, 0.139), (0.014, 0.139), (0.040, 0.122)))
    elif kind == "lingua":
        stroke(smile)
        decal(np.r_[bow(((0.000, 0.133), (0.000, 0.098), (0.034, 0.098), (0.032, 0.137)))], tongue, 3)
        stroke(((0.016, 0.130), (0.017, 0.122), (0.017, 0.116), (0.017, 0.112)), (0.0008, 0.0010, 0.0004), line, 5)
    elif kind == "presas":
        lower()
        stroke(smile)
        for s in (-1, 1):
            decal(((s * 0.030, 0.136), (s * 0.016, 0.131), (s * 0.022, 0.112)), white, 5)
    elif kind == "batom":
        red = mat("#b8283e", 0.3, coat=0.7)
        decal(np.r_[bow(((-0.036, 0.137), (-0.014, 0.154), (-0.004, 0.147), (0, 0.146)), 20), bow(((0, 0.146), (0.004, 0.147), (0.014, 0.154), (0.036, 0.137)), 20)[1:], bow(((0.036, 0.137), (0.016, 0.112), (-0.016, 0.112), (-0.036, 0.137)), 30)[1:-1]], red, 2)
        stroke(((-0.034, 0.137), (-0.012, 0.133), (0.012, 0.133), (0.034, 0.137)), (0.0004, 0.0014, 0.0004), mat("#6e1322", 0.5))
    elif kind == "gatinho":
        for s in (-1, 1):
            stroke(((0, 0.142), (s * 0.006, 0.124), (s * 0.030, 0.122), (s * 0.038, 0.140)), (0.0020, 0.0026, 0.0024, 0.0006))
    elif kind == "beijo":
        pink = mat("#d8526a", 0.3, coat=0.6)
        decal(oval(0, 0.139, 0.017, 0.009), pink, 2)
        decal(oval(0, 0.124, 0.019, 0.010), pink, 2)
        stroke(((-0.012, 0.132), (0, 0.129), (0, 0.129), (0.012, 0.132)), (0.0005, 0.0014, 0.0005))
    elif kind == "chiclete":
        from figura import H, at_head, nova

        stroke(((-0.020, 0.134), (0, 0.137), (0, 0.137), (0.020, 0.134)))
        middle = at_head((0.0, -0.50, 0.122))
        nova(ball(tuple(middle), 0.062 * H, mat("#ff8fbd", 0.12, coat=1)))
        nova(ball(tuple(middle + np.array([-0.02, -0.05, 0.028]) * H), 0.010 * H, mat("#ffffff", 0.2, glow=0.8)))
    else:  # janelinha e ouro
        area = open_(0.050, 0.150, 0.106, teeth=False)
        gold = mat("#e9c46a", 0.25, 1)
        for i in range(4):
            if kind == "janelinha" and i == 2:
                continue
            x = -0.040 + 0.020 * i
            decal(area.intersection(rect(x + 0.0006, 0.126, x + 0.0194, 0.2)), gold if kind == "ouro" and i == 2 else white, 4)
