"""Enfeites de Natal das telas do app (ADR-103): festão, azevinho, pinheiro, Papai Noel, neve e gorro.

Uso: python scripts/arte/enfeites.py <pasta> [amostras] [festao] [azevinho] [arvore] [noel] [neve] [gorro]
Fundo transparente. Festão e pinheiro saem também só com as luzes (`-luz-1` e `-luz-2`).
O Papai Noel é o da tradição, desenhado no nosso estilo.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403
from luzes import FESTA, fio, lampada  # noqa: E402
from natal import GOLD, bow, gift, lights_of, tree  # noqa: E402

SNOW = "#f4faff"


def studio(power=1.0):
    area((-4, -7, 6), (0, 0, 0), 4, 760 * power, "#fff1dc")
    area((5, -5, 2), (0, 0, 0), 3, 260 * power, "#a8c4ff")
    area((0, 4, 5), (0, 0, 0.5), 3, 420 * power, "#ffd9a8")


def leaf_branch(points, rnd, greens, density=26, size=0.2):
    """Galho de pinheiro ao longo de uma linha."""
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        way = (b - a).normalized()
        for _ in range(max(2, int((b - a).length * density))):
            p = a.lerp(b, rnd.random())
            turn = rnd.uniform(0, 2 * math.pi)
            side = Vector((-way.z, 0, way.x)) * math.cos(turn) + Vector((0, -1, 0)) * math.sin(turn)
            tip = p + (way * rnd.uniform(0.35, 0.75) + side * rnd.uniform(0.5, 0.95)).normalized() * size * rnd.uniform(0.75, 1.2)
            tube([p, p.lerp(tip, 0.55), tip], [size * 0.07, size * 0.1, size * 0.012], rnd.choice(greens))


def greens():
    return [mat(c, 0.75) for c in ("#1c6b43", "#268a55", "#17573a", "#2f9a60")]


def berries(x, y, z, r):
    red = mat("#d8261c", 0.16, coat=1)
    for dx, dz in ((-0.9, 0), (0.85, 0.1), (0, 1.2)):
        ball((x + dx * r, y, z + dz * r), r, red)


def garland(out, samples):
    rnd, leaves = random.Random(4), greens()
    points, spans = [], 4
    for i in range(spans * 16 + 1):
        t = i / 16
        f = t - math.floor(t)
        points.append((-7.6 + 15.2 * i / (spans * 16), 0, 0.62 - 0.78 * math.sin(math.pi * f)))
    leaf_branch(points, rnd, leaves, 44, 0.27)
    line = []
    for i in range(62):
        k = i / 61 * (len(points) - 1)
        a, b = Vector(points[int(k)]), Vector(points[min(len(points) - 1, int(k) + 1)])
        p = a.lerp(b, k - int(k)) + Vector((0, -0.17, 0.11 * math.sin(i * 1.9)))
        line.append(tuple(p))
        lampada(tuple(p), 0.055, FESTA[i % len(FESTA)], 1 + i % 2)
    fio(line)
    for i in range(1, spans):
        bow(-7.6 + 15.2 * i / spans, -0.22, 0.6, 0.3, mat("#c8231c", 0.35, coat=0.7))
    for i in range(spans):
        berries(-7.6 + 15.2 * (i + 0.5) / spans, -0.2, -0.2, 0.075)
    studio()
    camera((0, -20, 0.02), (0, 0, 0.02), 46)
    render(str(out / "festao.png"), 2000, 236, samples, 0.4)
    lights_of(out / "festao-luz", (2000, 236), 0.5)


def holly(out, samples):
    """Canto superior esquerdo; o outro lado é o espelho."""
    rnd, leaves = random.Random(9), greens()
    for end in ((1.75, 0, -0.25), (1.1, 0, -0.5), (0.35, 0, -1.7), (0.75, 0, -1.05)):
        leaf_branch([(-0.1, 0, 0.1), (end[0] * 0.55, 0, end[2] * 0.45), end], rnd, leaves, 34, 0.34)
    dark, light = mat("#1f7a3c", 0.25, coat=0.9), mat("#2f9a4c", 0.25, coat=0.9)
    for i, (x, z, turn, s) in enumerate(((0.5, -0.12, 62, 0.62), (0.2, -0.5, -28, 0.62), (0.75, -0.55, 20, 0.5), (0.1, -0.05, 120, 0.5))):
        pts = []
        for side in (1, -1):  # folha de azevinho: pontas em arco dos dois lados
            for k in range(13) if side == 1 else range(12, 0, -1):
                t = k / 12
                bite = 0.62 + 0.38 * abs(math.cos(t * 4 * math.pi)) ** 1.6
                pts.append((side * s * 0.42 * math.sin(math.pi * t) ** 0.8 * bite, s * (1.6 * t - 0.8)))
        plate(pts, 0.03, light if i % 2 else dark, (x, -0.24 - 0.02 * i, z), (12, turn, 0), 0.012)
    berries(0.38, -0.42, -0.36, 0.15)
    studio()
    camera((0.85, -9, -0.85), (0.85, 0, -0.85), 160)
    render(str(out / "azevinho.png"), 480, 480, samples, 0.4)


def pine(out, samples):
    tree(0, 0, 0, 3.1, 11, 0.05)
    for dx, dy, s, turn, paper, ribbon in ((-0.95, -0.6, 0.62, 14, "#c8231c", GOLD), (0.9, -0.55, 0.66, -16, "#1f6b8a", "#f2efe6"), (-0.2, -1.05, 0.56, -4, "#6a3aa8", GOLD), (0.42, -1.25, 0.36, 18, "#1f7a4c", "#e2322a")):
        gift(dx, dy, 0, s, paper, ribbon, turn, 0.82)
    studio(1.2)
    camera((0, -13, 2.1), (0, 0, 1.62), 88)
    render(str(out / "arvore.png"), 620, 860, samples, 0.4)
    lights_of(out / "arvore-luz", (620, 860), 0.5)


def snow_pile(x0, x1, z, rnd, tall, depth=0.3):
    white = mat(SNOW, 0.75, coat=0.25)
    steps = int((x1 - x0) / 0.1)
    for i in range(steps):
        t = (i + 0.5) / steps
        edge = min(1, t / 0.12, (1 - t) / 0.12) ** 0.5
        h = tall * edge * (0.72 + 0.28 * math.sin(i * 0.71) * math.cos(i * 0.23 + 1))
        ball((x0 + (x1 - x0) * t, 0, z + h * 0.25), (0.13, depth, max(0.03, h)), white)


def santa(out, samples):
    red, white, skin = mat("#d2261e", 0.7), mat("#fbfaf5", 0.92), mat("#f0b48c", 0.55)
    brick, mortar = [mat(c, 0.85) for c in ("#a8452f", "#b9543a", "#94392a")], mat("#6e4a40", 0.9)
    rnd = random.Random(3)
    box((0, 0.1, -0.62), (1.62, 1.2, 1.24), mortar, bevel=0.03)
    for row in range(5):
        z = -1.12 + row * 0.25
        shift = 0.2 if row % 2 else 0
        for i in range(-2, 4):
            x = -0.2 + i * 0.4 + shift - 0.2
            if -0.95 < x < 0.95:
                left, right = max(-0.84, x - 0.185), min(0.84, x + 0.185)
                box(((left + right) / 2, -0.51, z), (right - left, 0.08, 0.21), rnd.choice(brick), bevel=0.025)
    box((0, 0.1, 0.02), (1.84, 1.42, 0.17), mat("#8c3a2a", 0.85), bevel=0.04)
    snow = mat(SNOW, 0.75, coat=0.25)
    for i in range(17):  # neve na beirada
        a = -1.0 + i * 0.125
        ball((a * 0.96, -0.56 + 0.06 * math.sin(i * 2), 0.14), (0.14, 0.19, 0.09 + 0.04 * math.sin(i * 1.7)), snow)
    # saco
    ball((0.78, 0.45, 0.92), (0.62, 0.5, 0.7), mat("#8a5a34", 0.9))
    tube([(0.5, 0.2, 1.42), (0.62, 0.3, 1.62), (0.8, 0.3, 1.72)], [0.12, 0.17, 0.26], mat("#9c6a40", 0.9))
    # corpo
    lathe([(0.02, 0.05), (0.62, 0.05), (0.6, 0.4), (0.44, 0.78), (0.02, 0.86)], red, (0, 0, 0))
    for i in range(16):
        a = i / 16 * 2 * math.pi
        ball((math.cos(a) * 0.36, math.sin(a) * 0.33, 0.84), (0.13, 0.12, 0.09), white)
    lathe([(0.55, 0.26), (0.64, 0.26), (0.63, 0.38), (0.55, 0.38)], mat("#241a16", 0.4), ring=True)
    box((0, -0.62, 0.32), (0.2, 0.06, 0.17), mat(GOLD, 0.2, 1), bevel=0.02)
    # braço acenando e braço no saco
    tube([(-0.42, -0.05, 0.66), (-0.78, -0.18, 0.72), (-0.98, -0.24, 1.12)], [0.17, 0.17, 0.15], red)
    for i in range(9):
        a = i / 9 * 2 * math.pi
        ball((-0.98 + math.cos(a) * 0.13, -0.24 + math.sin(a) * 0.13, 1.16), 0.08, white)
    mitten = mat("#2f7a4c", 0.8)
    ball((-1.01, -0.25, 1.36), (0.16, 0.12, 0.19), mitten)
    ball((-0.85, -0.27, 1.32), (0.07, 0.07, 0.1), mitten)
    tube([(0.42, -0.05, 0.66), (0.68, -0.2, 0.74), (0.62, 0.02, 1.14)], [0.17, 0.16, 0.14], red)
    ball((0.6, 0.0, 1.24), (0.14, 0.13, 0.15), mitten)
    # cabeça
    hx, hy, hz = 0, -0.06, 1.42
    ball((hx, hy, hz), (0.6, 0.55, 0.54), skin)
    for side in (-1, 1):
        ball((hx + side * 0.2, hy - 0.5, hz + 0.02), (0.075, 0.05, 0.1), mat("#17100c", 0.08, coat=1))
        ball((hx + side * 0.2 + 0.022, hy - 0.55, hz + 0.06), 0.024, mat("#ffffff", 0.2, glow=1))
        ball((hx + side * 0.33, hy - 0.42, hz - 0.12), (0.1, 0.05, 0.07), mat("#ee8a72", 0.7))
        tube([(hx + side * 0.1, hy - 0.55, hz + 0.2), (hx + side * 0.21, hy - 0.55, hz + 0.25), (hx + side * 0.33, hy - 0.48, hz + 0.19)], [0.03, 0.05, 0.03], white)
    ball((hx, hy - 0.57, hz - 0.08), 0.085, mat("#e58a68", 0.45))
    for row, (z, wide, r) in enumerate(((-0.24, 0.52, 0.17), (-0.4, 0.44, 0.19), (-0.58, 0.3, 0.18), (-0.74, 0.14, 0.14))):
        n = 7 - row
        for i in range(n):
            x = (i / (n - 1) * 2 - 1) * wide if n > 1 else 0
            ball((hx + x, hy - 0.42 - 0.12 * (1 - (x / 0.6) ** 2), hz + z + 0.12 * (x / 0.55) ** 2), (r, r * 0.75, r), white)
    for side in (-1, 1):
        tube([(hx + side * 0.02, hy - 0.62, hz - 0.18), (hx + side * 0.16, hy - 0.63, hz - 0.2), (hx + side * 0.3, hy - 0.55, hz - 0.12)], [0.07, 0.085, 0.02], white)
    ball((hx, hy - 0.6, hz - 0.29), (0.07, 0.03, 0.045), mat("#7a2018", 0.5))
    hat(hx, hy, hz + 0.3, 1.0, red, white)
    studio(1.1)
    camera((0, -12, 0.9), (0, 0, 0.68), 96)
    render(str(out / "noel.png"), 640, 760, samples, 0.4)
    from PIL import Image

    image = Image.open(out / "noel.png")  # rente à figura; o pé da chaminé some no bloco de baixo
    left, top, right, bottom = image.getbbox()
    image.crop((left, top, right, bottom - 110)).save(out / "noel.png")


def hat(x, y, z, s, red, white, lean=1):
    lathe([(0.02, 0), (0.6 * s, 0), (0.56 * s, 0.22 * s), (0.42 * s, 0.46 * s), (0.02, 0.56 * s)], red, (x, y, z))
    tube([(x, y, z + 0.4 * s), (x + 0.2 * s * lean, y, z + 0.72 * s), (x + 0.55 * s * lean, y - 0.05, z + 0.62 * s), (x + 0.74 * s * lean, y - 0.1, z + 0.3 * s)], [0.36 * s, 0.27 * s, 0.17 * s, 0.09 * s], red)
    ball((x + 0.77 * s * lean, y - 0.12, z + 0.2 * s), 0.15 * s, white)
    for i in range(20):
        a = i / 20 * 2 * math.pi
        ball((x + math.cos(a) * 0.58 * s, y + math.sin(a) * 0.54 * s, z + 0.02 * s), 0.13 * s, white)


def cap(out, samples):
    hat(0, 0, 0, 1.0, mat("#d2261e", 0.7), mat("#fbfaf5", 0.92))
    studio()
    camera((0.1, -9, 0.5), (0.1, 0, 0.3), 150)
    render(str(out / "gorro.png"), 200, 160, samples, 0.45)


def snow(out, samples):
    """Neve pousada na borda de um cartão, com pingentes. O lado direito é o espelho."""
    rnd = random.Random(21)
    white, ice = mat(SNOW, 0.75, coat=0.25), mat("#cfe6fb", 0.08, coat=1)
    points, radii = [], []
    for i in range(25):
        t = i / 24
        r = 0.27 * min(1, t / 0.04 + 0.25) * (1 - t) ** 0.5 * (0.8 + 0.2 * math.sin(i * 1.25) * math.cos(i * 0.4)) + 0.012
        points.append((-2.9 + 5.9 * t, 0, r * 0.42))
        radii.append(r)
    pile = tube(points, radii, white)
    pile.scale = (1, 1.2, 0.92)
    for t, size in ((0.07, 0.25), (0.24, 0.26), (0.43, 0.2), (0.6, 0.15)):  # montinhos
        ball((-2.9 + 5.9 * t, -0.03, 0.14), (size * 1.7, size, size), white)
    for t, long in ((0.05, 0.5), (0.13, 0.3), (0.2, 0.62), (0.34, 0.28), (0.47, 0.4), (0.62, 0.2)):
        x = -3 + 6 * t
        lathe([(0.004, -long), (0.03, -long * 0.6), (0.085, 0), (0.004, 0.02)][::1], ice, (x, -0.1, -0.08), segments=14)
        ball((x, -0.08, -0.09), (0.15, 0.16, 0.075), white)
    studio(1.1)
    camera((0, -16, -0.1), (0, 0, -0.1), 90)
    render(str(out / "neve.png"), 900, 170, samples, 0.5)


JOBS = {"festao": garland, "azevinho": holly, "arvore": pine, "noel": santa, "neve": snow, "gorro": cap}

if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 48
    for name in sys.argv[3:] or JOBS:
        reset()
        JOBS[name](folder, quality)
