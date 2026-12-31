"""Peças que várias cenas usam: o controle, o troféu, o varal de luzes e o fliperama; e a luz da sala do Salão, para a decoração de
cada festa sair na mesma luz e cair no lugar certo. As salas em si são de `salas.py` (ADR-126).
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403

GOLD = "#e0a83c"


def controller(loc, color, rot=(0, 0, 0)):
    with Group("controle") as group:
        shellm = mat(color, 0.35, coat=0.4)
        box((0, 0, 0), (0.34, 0.2, 0.08), shellm, bevel=0.04)
        for side in (-1, 1):
            tube([(side * 0.15, 0.02, 0), (side * 0.21, -0.14, -0.03)], [0.085, 0.06], shellm)
            ball((side * 0.07, -0.05, 0.055), (0.035, 0.035, 0.03), mat("#17171c", 0.5))
        for dx, dy, c in ((0.13, 0.05, "#e2552c"), (0.17, 0.01, "#f0c24a"), (0.09, 0.01, "#5ad1c0"), (0.13, -0.03, "#a777e3")):
            ball((dx, dy, 0.045), 0.017, mat(c, 0.3, glow=2))
        box((-0.13, 0.01, 0.045), (0.09, 0.028, 0.02), mat("#17171c", 0.5), bevel=0.005)
        box((-0.13, 0.01, 0.045), (0.028, 0.09, 0.02), mat("#17171c", 0.5), bevel=0.005)
    group.root.location = loc
    group.root.rotation_euler = [math.radians(v) for v in rot]
    if Group.current:
        group.root.parent = Group.current.root


def bulbs(y, z, left, right, colors):
    points = []
    spans = 5
    for i in range(spans * 6 + 1):
        t = i / (spans * 6)
        points.append((left + (right - left) * t, y, z - 0.34 * abs(math.sin(t * spans * math.pi))))
    tube(points, 0.012, mat("#15131a", 0.6), caps=False)
    for i, (px, py, pz) in enumerate(points[1::2]):
        ball((px, py - 0.02, pz - 0.08), (0.055, 0.055, 0.075), mat(colors[i % len(colors)], 0.3, glow=7))


def trophy(x, y, z, size=1.0, color=GOLD):
    metal = mat(color, 0.2, 1)
    s = size
    box((x, y, z + 0.06 * s), (0.26 * s, 0.2 * s, 0.12 * s), mat("#241812", 0.4), bevel=0.02)
    lathe([(0.02, 0), (0.09, 0), (0.035, 0.08), (0.03, 0.16), (0.12, 0.22), (0.18, 0.36), (0.19, 0.5), (0.17, 0.5), (0.02, 0.3)], metal, (x, y, z + 0.12 * s)).scale = (s,) * 3
    for side in (-1, 1):
        tube([(x + side * 0.16 * s, y, z + 0.56 * s), (x + side * 0.29 * s, y, z + 0.52 * s), (x + side * 0.24 * s, y, z + 0.4 * s), (x + side * 0.12 * s, y, z + 0.34 * s)], 0.018 * s, metal)


def arcade(x, y):
    with Group("fliperama") as cab:
        dark, trim = mat("#20264f", 0.4, coat=0.4), mat("#f0a63a", 0.35, glow=0.7)
        side = [(-0.55, 0), (0.55, 0), (0.55, 2.9), (-0.3, 2.9), (-0.55, 2.62), (-0.4, 2.2), (-0.22, 1.5), (-0.7, 1.2), (-0.7, 1.0), (-0.55, 0.9)]
        for s in (-1, 1):
            plate(side, 0.07, dark, (s * 0.56, 0, 0), (0, 0, 90), 0.02)
        box((0, 0.1, 1.45), (1.06, 0.85, 2.85), mat("#15182f", 0.6), bevel=0.02)
        box((0, -0.32, 1.86), (0.9, 0.06, 0.72), mat("#5ad1c0", 0.2, glow=1.1), (-14, 0, 0), 0.03)
        draw = random.Random(8)
        for i in range(5):
            for j in range(3):
                if draw.random() > 0.3:
                    box((-0.3 + i * 0.15, -0.36 - j * 0.028, 1.98 - j * 0.12), (0.09, 0.03, 0.07), mat("#ffd873", 0.3, glow=2.5), (-14, 0, 0), 0.01)
        box((0, -0.42, 2.66), (1.0, 0.1, 0.32), trim, (12, 0, 0), 0.03)
        box((0, -0.48, 1.14), (1.0, 0.5, 0.1), mat("#2b3163", 0.4), (10, 0, 0), 0.03)
        tube([(-0.26, -0.52, 1.16), (-0.26, -0.55, 1.36)], 0.025, mat("#b9c0cc", 0.3, 1))
        ball((-0.26, -0.55, 1.4), 0.07, mat("#e2552c", 0.2, coat=1))
        for i, c in enumerate(("#e2552c", "#f0c24a", "#5ad1c0")):
            ball((0.06 + i * 0.14, -0.55, 1.2), (0.05, 0.05, 0.03), mat(c, 0.3, glow=1.5))
    cab.root.location = (x, y, 0)
    cab.root.rotation_euler = (0, 0, math.radians(-16))


def lights():
    """A luz da sala: a tela na frente, a janela, o abajur e a lâmpada do teto."""
    area((0, -6.2, 1.5), (0, 0, 1.3), 2.6, 150, "#a9c4ff")
    area((-4.5, -5, 5.5), (0, 0, 1.2), 3, 450, "#ffe2bd")
    area((3.35, 1.1, 2.3), (1.34, -0.4, 0.9), 0.6, 150, "#ffb95e")
    area((0, 1.1, 4.3), (0, 0, 1.8), 1.6, 190, "#ffb04a")
