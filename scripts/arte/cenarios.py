"""Banners, decorações da sala, moldura e presente de Folclore, Dia das Crianças e Halloween (ADR-107).

Uso: python scripts/arte/cenarios.py <pasta> [amostras] [nomes…]
Nomes: banner-, sala- com folclore, brinquedos e halloween; e, do presente, moldura-, cena-, caixa-brinquedos.
Tradição popular com respeito: a cobra de fogo, o boto e o vento da mata, no nosso traço.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from banners import halo, sparks, stars  # noqa: E402
from base import *  # noqa: E402,F403
from celebracoes import GIZ, bat, block, candle, ghost, leaf, paper_plane, pinwheel, pumpkin, wind  # noqa: E402
from colecoes import V, star  # noqa: E402
from festas import catcher, flower, sala  # noqa: E402
from horizonte import disc, fade, flat, ridge  # noqa: E402
from lendas import glow, spike  # noqa: E402

GOLD = "#e0a83c"
X = 3.3  # o assunto do banner
FIRE = ("#ff5a10", "#ff9a14", "#ffd23a")


def sky(low, high, a=-4, b=13):
    plate([(-110, -40), (110, -40), (110, 70), (-110, 70)], 0.02, fade(low, high, a, b), (0, 70, 0), bevel=0)


def shot(out, name, size=(2400, 600), samples=40, ambient=0.32, color="#6a78a8"):
    render(str(out / f"{name}.png"), *size, samples, ambient, False, color)


# ---------------------------------------------------------------------------
# Folclore
# ---------------------------------------------------------------------------


def serpent(points, size, head=True):
    """A cobra de fogo da mata: corpo dourado, crista em chamas e olhos de água."""
    points = [Vector(p) for p in points]
    n = len(points)
    body, belly = mat("#e2500a", 0.22, 0.25, coat=1, glow=0.16), mat("#ffb327", 0.3, coat=0.8, glow=0.35)
    tube(points, [size * (0.05 + min(1, i / (n * 0.3))) for i in range(n)], body)
    tube([p + V(0, -size * 0.62, -size * 0.35) for p in points[2:]], [size * 0.52 * min(1, (i + 2) / (n * 0.3)) for i in range(n - 2)], belly)
    for i in range(int(n * 0.12), n - 1):
        for k in range(3):
            p = points[i].lerp(points[i + 1], k / 3)
            spike(p + V(0, -0.02, size * 0.7), p + V(size * 0.3 * math.sin(i + k), 0, size * (3.2 + 1.3 * math.sin(i * 2.3 + k * 2))), size * 0.8, flat(FIRE[(i + k) % 3], 1.0))
            spike(p + V(size * 0.2, -size * 0.5, size * 0.5), p + V(size * 0.7, -size * 0.6, size * (2.1 + 0.8 * math.sin(i + k * 3))), size * 0.5, flat(FIRE[(i + k + 1) % 3], 1.0))
    if not head:
        return
    p, way = points[-1], (points[-1] - points[-2]).normalized()
    ball(p, (size * 1.7, size * 1.35, size * 1.3), body)
    nose = p + way * size * 1.4
    ball(nose, (size * 1.2, size * 1.0, size * 0.75), body)
    for side in (-1, 1):
        eye = p + V(way.x * size * 0.7, -size * 1.0, size * 0.75) + V(0, side * size * 0.3, 0)
        ball(eye, size * 0.44, mat("#5fd8ff", 0.1, coat=1, glow=3))
        ball(eye + V(way.x * size * 0.14, -size * 0.36, 0), (size * 0.12, size * 0.1, size * 0.3), mat("#101826", 0.2))
        tube([p + V(-way.x * size * 0.4, side * size * 0.5, size * 0.9), p + V(-way.x * size * 1.4, side * size * 0.7, size * 2.2), p + V(-way.x * size * 1.2, side * size * 0.8, size * 3.1)], [size * 0.5, size * 0.4, 0.004], flat("#ff7a1a", 1.4))


def lily(x, y, z, size, blossom=False):
    """Vitória-régia: prato verde de borda erguida."""
    green, rim = mat("#3f8a52", 0.5, coat=0.5), mat("#8a4a5c", 0.6)
    lathe([(0.004, 0), (size * 0.9, 0), (size, size * 0.14), (size * 0.96, size * 0.15), (size * 0.86, 0.02), (0.004, 0.02)], green, (x, y, z), segments=36)
    lathe([(size * 0.965, size * 0.13), (size * 1.0, size * 0.135), (size * 0.98, size * 0.165)], rim, (x, y, z), segments=36, ring=True, subsurf=0)
    if blossom:
        for r, count, tone in ((0.34, 9, "#ffd3e6"), (0.22, 7, "#fff0f6")):
            for i in range(count):
                a = i / count * 2 * math.pi
                q = V(x + math.cos(a) * size * r * 0.4, y + math.sin(a) * size * r * 0.4, z + 0.04)
                tube([q, q + V(math.cos(a) * size * r * 0.7, math.sin(a) * size * r * 0.7, size * 0.2), q + V(math.cos(a) * size * r * 0.8, math.sin(a) * size * r * 0.8, size * 0.42)], [size * 0.05, size * 0.09, 0.004], mat(tone, 0.5, glow=0.25))
        ball((x, y, z + size * 0.16), size * 0.09, mat("#ffd23a", 0.4, glow=0.8))


def dolphin(at, size, turn=0.0):
    """O boto cor-de-rosa saltando, de chapéu de palha."""
    with Group("boto") as group:
        pink, pale = mat("#ff9fb8", 0.25, coat=0.9), mat("#ffd9e2", 0.35, coat=0.6)
        line = [(-1.25, 0, -0.75), (-0.8, 0, -0.1), (-0.15, 0, 0.3), (0.5, 0, 0.26), (0.92, 0, -0.02)]
        tube(line, [0.05, 0.24, 0.38, 0.36, 0.2], pink)
        tube([(a, -0.1, c - 0.12) for a, _, c in line[1:]], [0.12, 0.27, 0.27, 0.13], pale)
        tube([(0.92, -0.02, 0.0), (1.2, -0.02, -0.2), (1.42, -0.02, -0.3)], [0.15, 0.08, 0.05], pink)
        for side in (-1, 1):
            tube([(0.25, side * 0.3, 0.0), (0.05, side * 0.55, -0.3), (-0.12, side * 0.6, -0.5)], [0.13, 0.12, 0.02], pink)
            tube([(-1.2, side * 0.03, -0.72), (-1.42, side * 0.22, -0.9), (-1.6, side * 0.4, -0.86)], [0.07, 0.1, 0.01], pink)
        tube([(-0.2, 0, 0.62), (-0.34, 0, 0.82), (-0.5, 0, 0.92)], [0.14, 0.09, 0.01], pink)
        ball((0.86, -0.24, 0.12), (0.05, 0.03, 0.06), mat("#1a1626", 0.1, coat=1))
        straw = mat("#e8bd62", 0.85)
        lathe([(0.004, 0), (0.42, 0.0), (0.44, 0.03), (0.24, 0.05), (0.22, 0.22), (0.004, 0.25)], straw, (0.66, -0.02, 0.5), (0, 24, 0))
        lathe([(0.2, 0.05), (0.25, 0.05), (0.24, 0.12), (0.2, 0.12)], mat("#c4372c", 0.7), (0.66, -0.02, 0.5), (0, 24, 0), subsurf=0)
    group.root.location, group.root.scale = at, (size,) * 3
    group.root.rotation_euler = (0, math.radians(turn), 0)


def jungle_tree(x, y, z, tall, seed, dark=False):
    rnd = random.Random(seed)
    bark = mat("#2b2a2a" if dark else "#4a3a30", 0.9)
    greens = [mat(k, 0.85) for k in (("#12403a", "#0f3532", "#1a4f42") if dark else ("#2f6b48", "#245a3c", "#3f7f4a"))]
    lean = rnd.uniform(-0.3, 0.3)
    tube([(x, y, z), (x + lean * 0.3, y, z + tall * 0.5), (x + lean, y, z + tall)], [tall * 0.055, tall * 0.035, tall * 0.02], bark)
    for i in range(5):  # raízes
        a = i * 1.26
        tube([(x, y, z + tall * 0.12), (x + math.cos(a) * tall * 0.09, y + math.sin(a) * tall * 0.06, z + 0.03)], [tall * 0.03, tall * 0.012], bark)
    for i in range(16):
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0.05, 0.3) * tall
        ball((x + lean + math.cos(a) * r, y + math.sin(a) * r * 0.6, z + tall * rnd.uniform(0.88, 1.12)), (tall * rnd.uniform(0.1, 0.17), tall * 0.1, tall * rnd.uniform(0.06, 0.1)), greens[i % 3])
    for i in range(4):  # cipós
        a = rnd.uniform(-0.25, 0.25) * tall
        top = z + tall * 0.92
        tube([(x + lean + a, y - 0.1, top), (x + lean + a * 0.9, y - 0.12, top - tall * 0.2), (x + lean + a * 1.05, y - 0.1, top - tall * rnd.uniform(0.3, 0.45))], 0.014, greens[0])


def banner_folclore(out, samples):
    rnd = random.Random(22)
    sky("#2f8a86", "#0a1f4a", -3.5, 10)
    stars(160, 66, 8, "#e9f6ff", (50, 24), (0.04, 0.13))
    disc(X + 3.6, 60, 5.2, 3.3, flat("#fff4d0", 1.15))
    halo(X + 3.6, 61, 5.2, 12, "#bff0dc", 0.6, power=2)
    ridge(42, -3, 4.0, 0.8, 31, fade("#2b7a78", "#164f62", -3, 4), 42)
    ridge(28, -3, 3.0, 0.6, 12, fade("#1c5a56", "#103c4a", -3, 3), 34)
    water = mat("#0d3b48", 0.3, 0.1, coat=0.25)
    box((0, 12, -2.5), (60, 34, 0.5), water, bevel=0)
    for i in range(26):  # mata das margens
        side = -1 if i % 2 else 1
        x = X + side * rnd.uniform(4.6, 15)
        jungle_tree(x, rnd.uniform(5, 13), -2.25, rnd.uniform(3.6, 5.6), i, i % 3 == 0)
    for i in range(12):
        ball((X + (-1 if i % 2 else 1) * rnd.uniform(5.4, 14), rnd.uniform(2.6, 5), -2.35), (rnd.uniform(0.9, 1.8), 0.8, rnd.uniform(0.3, 0.6)), mat(("#1f5a44", "#2b6b4a", "#184a3c")[i % 3], 0.9))
    path = [(X - 5.4, 2.2, -2.5), (X - 4.7, 2.0, -1.5), (X - 3.7, 1.8, -0.8), (X - 2.7, 1.7, -1.5), (X - 2.0, 1.6, -2.45), (X - 1.4, 1.5, -2.35), (X - 0.7, 1.4, -1.2), (X + 0.4, 1.3, -0.05), (X + 1.7, 1.2, -0.05), (X + 2.6, 1.1, -0.65)]
    serpent([(x - 0.9, y, z) for x, y, z in path], 0.23)
    halo(X - 0.2, 3.2, 0.1, 2.3, "#ff8a2a", 0.32, power=2)
    dolphin((X + 3.7, 0.2, -1.15), 0.66, -14)
    for i in range(18):  # respingos do salto
        a = rnd.uniform(-0.9, 0.9)
        ball((X + 2.95 + a, 0.0, -2.15 + rnd.uniform(0, 0.7) * (1 - abs(a))), rnd.uniform(0.025, 0.07), mat("#d6fbff", 0.05, coat=1, glow=0.5))
    for i, (x, y, s) in enumerate(((X - 3.4, -0.6, 0.6), (X - 1.6, -0.9, 0.5), (X + 0.3, -0.5, 0.66), (X + 2.0, -1.0, 0.5), (X + 3.6, -0.7, 0.56), (-4.6, 0.0, 0.62), (-6.6, -0.6, 0.5), (-9.2, 0.0, 0.7), (X + 8.0, -0.4, 0.62))):
        lily(x, y, -2.24, s, i % 2 == 0)
    wind((-7.2, 1.2, 0), 3.4, 0.12, 0.95, -2.2, 0.6, mat("#a9efe4", 0.12, coat=1, glow=0.7), 0.05, 0.4, 0.7, 90)
    wind((-7.2, 1.2, 0), 2.6, 0.2, 1.15, -2.1, 0.4, mat("#eafffb", 0.12, coat=1, glow=0.8), 0.028, 3.0, 0.7, 80)
    for i in range(14):
        a = i * 0.9
        leaf((-7.2 + math.sin(a) * (0.4 + i * 0.06), 0.8, -1.9 + i * 0.18), 0.24, mat(("#86b84a", "#3f7a45", "#e8a23a")[i % 3], 0.65), (i * 37, i * 61, i * 23))
    for side in (-1, 1):  # folhagem em primeiro plano
        for i in range(9):
            leaf((X * 0.2 + side * (8.6 + 0.42 * i), -2.6, -2.3 + 0.12 * (i % 3)), 1.5, mat(("#17503c", "#0f3d32", "#226a48")[i % 3], 0.7), (-16, side * (-30 + i * 13), 0))
    sparks(130, (0.6, -0.6, -0.7), (9.2, 1.9), "#d8ff8a", 3, 0.014)
    area((X - 1, -2.6, 0.8), (X - 1, 2, -1.2), 2.4, 420, "#ffb066")
    area((X + 5, -6, 5), (X + 4, 1, -1), 4, 900, "#cfe9ff")
    area((-8, -6, 5), (-6, 2, -1), 4, 700, "#a8e0d8")
    area((0, 3, 7), (0, 6, 0), 8, 900, "#9ad8d0")
    camera((0, -13.5, 0.1), (0, 0, -0.36), 30)
    shot(out, "banner-folclore", samples=samples, color="#4f8aa0")


def sala_folclore(out, samples):
    """Cipós com folhas e vaga-lumes no alto; folhagem e a garrafa do redemoinho no chão."""
    rnd = random.Random(5)
    greens = [mat(k, 0.7) for k in ("#3f7a45", "#245a3c", "#6a9a4a")]
    for x0, x1, drop in ((-7.2, -2.4, 0.42), (-2.4, 2.6, 0.46), (2.6, 7.6, 0.42)):
        line = [(x0 + (x1 - x0) * i / 24, 1.0, 4.42 - drop * math.sin(math.pi * i / 24)) for i in range(25)]
        tube(line, 0.035, mat("#5a4632", 0.9), bezier=False)
        for i, (x, y, z) in enumerate(line):
            for k in range(2):
                leaf((x, y - 0.05, z - 0.06), rnd.uniform(0.24, 0.36), greens[(i + k) % 3], (-14, 180 + rnd.uniform(-50, 50), rnd.uniform(-20, 20)))
            if i % 6 == 3:
                ball((x, y - 0.12, z - 0.3), 0.05, glow("#d8ff8a", 3.4))
                tube([(x, y, z), (x, y - 0.1, z - 0.26)], 0.008, greens[1], bezier=False)
            if i % 8 == 4:
                flower(x, y - 0.1, z, 0.13, ("#ff9a3a", "#ff5f7a", "#ffd23a")[i // 8 % 3], (0, -1, 0.05))
    for cx, side in ((-5.4, -1), (5.9, 1)):
        lathe([(0.004, 0), (0.42, 0), (0.5, 0.42), (0.46, 0.5), (0.4, 0.44), (0.004, 0.44)], mat("#b5673a", 0.7), (cx, -0.4, 0))
        for i in range(12):
            a = -66 + i * 12
            leaf((cx + math.sin(math.radians(a)) * 0.52, -0.42 + 0.1 * (i % 2), 0.72 + math.cos(math.radians(a)) * 0.5), 0.86, greens[i % 3], (-10, a, 0))
    glass = mat("#bfeee6", 0.05, coat=1, glow=0.18)
    x = -4.2
    lathe([(0.004, 0), (0.27, 0), (0.3, 0.1), (0.3, 0.46), (0.23, 0.62), (0.1, 0.72), (0.1, 0.9), (0.13, 0.93), (0.004, 0.93)], glass, (x, -1.2, 0))
    lathe([(0.004, 0.9), (0.1, 0.9), (0.12, 1.08), (0.004, 1.08)], mat("#b9814a", 0.9), (x, -1.2, 0))
    wind((x, -1.24, 0), 3.2, 0.05, 0.33, 0.06, 0.6, mat("#ffffff", 0.3, glow=1.4), 0.03, 0.0, 1.0, 70)
    catcher()
    sala(out, "folclore", samples)


# ---------------------------------------------------------------------------
# Dia das Crianças
# ---------------------------------------------------------------------------


def pencil(x, y, z, tall, r, color, lean=0.0):
    paint, dark = mat(color, 0.35, coat=0.7), mat(color, 0.5)
    with Group("lapis") as group:
        for i in range(6):
            a = math.radians(i * 60 + 30)
            tube([(math.sin(a) * r * 0.55, -math.cos(a) * r * 0.55, 0), (math.sin(a) * r * 0.55, -math.cos(a) * r * 0.55, tall)], r * 0.48, paint if i % 2 else dark, bezier=False)
        lathe([(0.004, tall), (r, tall - 0.02), (r * 0.34, tall + r * 2.2), (0.004, tall + r * 2.2)], mat("#f0cf9c", 0.7), subsurf=0)
        lathe([(0.004, tall + r * 1.7), (r * 0.5, tall + r * 1.7), (0.004, tall + r * 3.0)], paint, subsurf=0)
    group.root.location, group.root.rotation_euler = (x, y, z), (0, math.radians(lean), 0)


def castle(x, y, z, s):
    """Castelo de blocos de montar, com lápis de torre e bandeiras de papel."""
    for row in range(3):
        for i in range(5 - (row == 2)):
            if row < 2 and i == 2:
                continue
            block((x + (i - 2 + 0.5 * (row == 2)) * s * 0.92, y, z + s * (0.46 + 0.92 * row)), s * 0.9, GIZ[(i * 2 + row) % 6], (0, 0, 4 * math.sin(i * 3 + row)), "+ox"[(i + row) % 3])
    plate([(-0.42 * s, 0), (0.42 * s, 0), (0.42 * s, 0.9 * s), (0.3 * s, 1.24 * s), (0, 1.42 * s), (-0.3 * s, 1.24 * s), (-0.42 * s, 0.9 * s)][::-1], s * 0.12, mat("#a5642f", 0.6), (x, y - s * 0.1, z))
    ball((x + s * 0.2, y - s * 0.2, z + s * 0.62), s * 0.06, mat(GOLD, 0.2, 1))
    for side in (-1, 1):
        pencil(x + side * s * 2.75, y, z, s * 3.1, s * 0.42, ("#ffc02e", "#ef4a3c")[side > 0])
        pencil(x + side * s * 1.4, y + s * 0.4, z + s * 2.2, s * 1.7, s * 0.3, ("#37b36a", "#2f8fe8")[side > 0])
        for k, top in ((2.75, 4.35), (1.4, 4.75)):
            tube([(x + side * s * k, y, z + s * top), (x + side * s * k, y, z + s * (top + 0.62))], s * 0.03, mat("#fff8ea", 0.5), bezier=False)
            plate([(0, 0), (0.6 * s, 0.17 * s), (0, 0.34 * s)][::-1], 0.02, mat(GIZ[int(k * 2) % 6], 0.6), (x + side * s * k, y, z + s * (top + 0.26)))


def kite(x, y, z, s, colors, lean=20):
    with Group("pipa") as group:
        for k, (a, b) in enumerate((((0, 1), (0.7, 0.2)), ((0.7, 0.2), (0, -1)), ((0, -1), (-0.7, 0.2)), ((-0.7, 0.2), (0, 1)))):
            plate([(0, 0.2), a, b], 0.03, mat(colors[k % len(colors)], 0.6, glow=0.12), bevel=0.004)
        tube([(0, -0.03, 1), (0, -0.03, -1)], 0.025, mat("#a5642f", 0.7), bezier=False)
        tube([(-0.7, -0.03, 0.2), (0.7, -0.03, 0.2)], 0.025, mat("#a5642f", 0.7), bezier=False)
        tail = [(0.22 * math.sin(i * 1.1), 0, -1 - i * 0.26) for i in range(9)]
        tube(tail, 0.018, mat("#fff8ea", 0.6))
        for i in range(1, 9, 2):
            for side in (-1, 1):
                plate([(0, 0), (side * 0.2, 0.1), (side * 0.2, -0.1)][:: -side], 0.02, mat(colors[(i // 2) % len(colors)], 0.6), tail[i], bevel=0.003)
    group.root.location, group.root.scale = (x, y, z), (s,) * 3
    group.root.rotation_euler = (0, math.radians(lean), 0)


def paper_boat(x, y, z, s, color):
    paper = mat(color, 0.7)
    plate([(-1, 0.4), (-0.62, -0.05), (0.62, -0.05), (1, 0.4), (0.34, 0.24), (0, 0.72), (-0.34, 0.24)][::-1], s * 0.5, paper, (x, y, z), bevel=s * 0.02)


def rocket(x, y, z, s):
    """Foguete de papelão pintado a giz."""
    card = mat("#c99658", 0.9)
    with Group("foguete") as group:
        lathe([(0.004, 0), (0.42, 0), (0.46, 0.6), (0.4, 1.4), (0.2, 1.95), (0.004, 2.2)], card)
        lathe([(0.004, 1.42), (0.405, 1.42), (0.2, 1.97), (0.004, 2.22)], mat(GIZ[0], 0.6))
        for h, k in ((0.24, 1), (0.36, 3)):
            lathe([(0.3, h), (0.47, h), (0.475, h + 0.08), (0.3, h + 0.08)], mat(GIZ[k], 0.6), subsurf=0)
        disc(0, -0.45, 0.98, 0.2, mat(GOLD, 0.25, 1))
        disc(0, -0.48, 0.98, 0.15, mat("#8fd3ff", 0.05, coat=1, glow=0.5))
        for side in (-1, 1):
            plate([(side * 0.38, 0.1), (side * 0.8, -0.28), (side * 0.78, 0.2), (side * 0.42, 0.66)][:: side], 0.06, mat(GIZ[3], 0.6), (0, 0, 0))
        for i in range(7):
            a = i * 0.9
            tube([(math.cos(a) * 0.2, math.sin(a) * 0.12, 0), (math.cos(a) * 0.26, -0.1, -0.35), (math.cos(a) * 0.1, -0.1, -0.7 - 0.1 * (i % 3))], [0.13, 0.12, 0.004], flat(FIRE[i % 3], 1.2))
    group.root.location, group.root.scale = (x, y, z), (s,) * 3
    group.root.rotation_euler = (0, math.radians(16), 0)


def playground(cx=X, spread=1.0):
    """Um mundo de brinquedo ao ar livre: o quintal visto por quem brinca."""
    rnd = random.Random(12)
    greens = [mat(k, 0.95) for k in ("#7fd06a", "#93db78", "#6cc25e")]
    ridge(44, -3, 4.4, 0.8, 9, fade("#a8e0d0", "#86c8ee", -3, 4), 42)
    box((0, 12, -2.55), (60, 34, 0.5), greens[0], bevel=0)
    for i in range(18):
        ball((-22 + i * 2.7, 19 + 2 * (i % 2), -2.3), (3.2, 2, 1.7 + 0.5 * math.sin(i * 1.7)), greens[i % 3])
    for i in range(34):
        ball((rnd.uniform(-15, 16), rnd.uniform(4.5, 14), -2.5), (rnd.uniform(1.3, 2.6), rnd.uniform(0.8, 1.6), rnd.uniform(0.3, 0.7)), greens[i % 3])
    castle(cx, 4.6, -2.3, 0.86)
    for x, y, z, s, k in ((cx - 5.4, 9, 2.0, 0.9, 0), (cx + 5.6, 10, 2.3, 0.84, 1), (cx - 9.6, 10, 1.5, 0.8, 2)):
        kite(x, y, z, s, (GIZ[k], GIZ[k + 1], GIZ[k + 3], "#fff8ea"), 24 - k * 22)
    for i, (x, z, s) in enumerate(((-9, 2.6, 1.0), (-3.4, 3.0, 0.8), (7.6, 2.9, 0.9), (12.6, 2.4, 0.8), (1.5, 3.7, 0.7))):
        for dx, r in ((-0.6, 0.35), (0, 0.5), (0.6, 0.38), (1.05, 0.25)):
            ball((x + dx * s, 14, z + 0.4 * r), (r * s * 1.5, 0.5, r * s * 0.8), mat("#ffffff", 0.9, glow=0.25))
    return rnd, greens


def banner_brinquedos(out, samples):
    sky("#c4ecff", "#1f8ff0")
    rnd, greens = playground()
    rocket(X + 5.5, 2.8, -0.9, 0.95)
    for i, (x, y, s) in enumerate(((X - 4.2, 1.6, 0.9), (X - 5.6, 2.4, 0.7), (-5.4, 1.8, 0.8), (-7.4, 1.2, 0.95), (-9.6, 2.0, 0.8), (X + 8.2, 1.6, 0.85))):
        pinwheel((x, y, -0.95 + 0.16 * (i % 3)), s, GIZ[i % 3:] + GIZ[: i % 3], True, i * 27)
    for i, (x, y, s) in enumerate(((X - 2.9, 0.4, 0.5), (X - 2.35, 0.1, 0.4), (X + 3.0, 0.3, 0.52), (X + 3.5, 0.0, 0.38), (-3.8, 0.4, 0.5), (-8.4, 0.1, 0.46), (X + 7.2, 0.2, 0.5))):
        block((x, y, -2.28 + s / 2), s, GIZ[i % 6], (0, 0, rnd.uniform(-30, 30)), "+ox"[i % 3])
    ball((X - 1.4, -0.3, -1.98), 0.32, mat("#ffffff", 0.2, coat=1))
    for k in range(4):
        tube([(X - 1.4 + math.sin(t) * 0.325 * math.cos(k * 0.8), -0.3 - abs(math.cos(t)) * 0.3, -1.98 + math.sin(t) * 0.325 * math.sin(k * 0.8)) for t in [math.radians(-80 + 20 * j) for j in range(9)]], 0.05, mat(GIZ[k], 0.25, coat=1), bezier=False)
    for i, (x, y, z, s) in enumerate(((X - 2.6, 1.5, 0.95, 0.75), (X + 3.0, 1.0, 1.2, 0.65), (-4.4, 1.4, 1.1, 0.8), (-7.0, 2, 1.35, 0.6), (X + 8.4, 1.6, 0.9, 0.7))):
        paper_plane((x, y, z), s, mat(("#ffffff", "#ffe07a", "#ff9fc0", "#ffffff", "#b9f0c8")[i], 0.7, glow=0.15), (20, 10, 100 + i * 14))
        tube([(x - 0.4 * s - k * 0.24, y, z - 0.06 - 0.05 * math.sin(k)) for k in range(2, 7)], 0.012, mat("#ffffff", 0.7, glow=0.4), bezier=False)
    for i in range(80):
        x, y = rnd.uniform(-11.5, 12.5), rnd.uniform(-1.9, 0.9)
        flower(x, y, -2.05 + rnd.uniform(0, 0.12), rnd.uniform(0.07, 0.12), rnd.choice(("#ffffff", "#ffe07a", "#ff9fc0", "#b9a2ff")))
    for i in range(380):
        x, y = rnd.uniform(-12, 13), rnd.uniform(-2.1, 0.8)
        tube([(x, y, -2.3), (x + rnd.uniform(-0.06, 0.06), y, -2.16 + rnd.uniform(0.1, 0.26))], [0.022, 0.004], greens[i % 3])
    area((-7, -7, 7), (0, 2, -1), 5, 1700, "#fff0d0")
    area((X + 4, -5, 6), (X, 3, 0), 4, 900, "#fff6e2")
    camera((0, -13.5, 0.1), (0, 0, -0.36), 30)
    shot(out, "banner-brinquedos", samples=samples, ambient=0.4, color="#a8d0f0")


def cena_brinquedos(out, samples):
    """O quintal inteiro, com um tapete de grama livre na frente para a pessoa e a caixa."""
    sky("#e6f7ff", "#3f9ce8", -4, 16)
    rnd, greens = playground(0)
    rocket(6.4, 5, 1.6, 1.3)
    for i, x in enumerate((-9.5, -7.4, -5.6, 5.8, 7.8, 9.8)):
        pinwheel((x, 2.6 + (i % 2), -0.5 + 0.3 * (i % 3)), 1.0, GIZ[i % 3:] + GIZ[: i % 3], True, i * 31)
    for i, (x, y, s) in enumerate(((-6.2, 0.4, 0.8), (-5.4, -0.2, 0.55), (-7.4, -0.3, 0.6), (6.2, 0.3, 0.8), (5.4, -0.4, 0.55), (7.5, -0.1, 0.62))):
        block((x, y, -2.28 + s / 2), s, GIZ[i % 6], (0, 0, rnd.uniform(-30, 30)), "+ox"[i % 3])
    for i, (x, y, z, s) in enumerate(((-3.6, 4, 3.4, 0.9), (3.4, 5, 4.2, 0.8), (-7.6, 5, 4.4, 0.8), (8.6, 6, 4.9, 0.7))):
        paper_plane((x, y, z), s, mat(("#ffffff", "#ffe07a", "#ff9fc0", "#ffffff")[i], 0.7, glow=0.15), (20, 10, 100 + i * 14))
    for i in range(70):
        x, y = rnd.uniform(-11, 11), rnd.uniform(-4.5, 3)
        if abs(x) > 3.6 or y > 1.5:
            flower(x, y, -2.1 + rnd.uniform(0, 0.1), rnd.uniform(0.08, 0.13), rnd.choice(("#ffffff", "#ffe07a", "#ff9fc0", "#b9a2ff")))
    for i in range(700):
        x, y = rnd.uniform(-11, 11), rnd.uniform(-5, 3)
        tube([(x, y, -2.3), (x + rnd.uniform(-0.06, 0.06), y, -2.2 + rnd.uniform(0.05, 0.22))], [0.024, 0.004], greens[i % 3])
    area((-8, -8, 9), (0, 2, -1), 6, 2600, "#fff0d0")
    area((6, -6, 8), (0, 4, 0), 5, 1300, "#fff6e2")
    camera((0, -15, 1.3), (0, 2, 0.75), 32)
    shot(out, "cena-brinquedos", (2400, 1350), samples, 0.42, "#a8d0f0")


def sala_brinquedos(out, samples):
    """Aviões e cata-ventos no varal; castelo de blocos e lápis gigantes no chão."""
    cord = mat("#fff8ea", 0.7)
    for x0, x1 in ((-7.2, 0.2), (0.2, 7.6)):
        line = [(x0 + (x1 - x0) * i / 24, 1.0, 4.42 - 0.4 * math.sin(math.pi * i / 24)) for i in range(25)]
        tube(line, 0.012, cord, bezier=False)
        for i in range(1, 24):
            x, y, z = line[i]
            kind = i % 6
            if kind in (0, 3):
                pinwheel((x, y - 0.06, z - 0.16), 0.3, GIZ[i % 3:] + GIZ[: i % 3], False, i * 19)
            elif kind in (1, 4):
                tube([(x, y, z), (x, y, z - 0.26)], 0.006, cord, bezier=False)
                paper_plane((x, y - 0.05, z - 0.34), 0.44, mat(("#ffffff", "#8fd3ff", "#ffe07a")[i % 3], 0.7, glow=0.1), (20, 10, 112))
            else:
                plate(star(0.15, 0.45, 5), 0.02, mat(GIZ[i % 6], 0.6), (x, y - 0.03, z - 0.1), (0, i * 13, 0), 0.004)
    for cx, side in ((-5.3, -1), (5.8, 1)):
        for i, (dx, dz, s) in enumerate(((-0.5, 0, 0.5), (0.05, 0, 0.5), (0.6, 0, 0.5), (-0.24, 0.5, 0.48), (0.32, 0.5, 0.48), (0.04, 0.98, 0.44))):
            block((cx + dx, -0.4, dz + s / 2), s, GIZ[(i + (side > 0) * 2) % 6], (0, 0, 8 * math.sin(i * 2.1)), "+ox"[i % 3])
        pencil(cx + side * 1.05, 0.0, 0, 1.9, 0.17, GIZ[1 if side < 0 else 0], side * 5)
    catcher()
    sala(out, "brinquedos", samples)


def moldura_brinquedos(out, samples):
    """Moldura de giz e blocos."""
    from bau import torus

    torus(1.1, 0.085, mat("#c99658", 0.85))
    for i in range(60):  # papelão ondulado
        a = i * math.pi / 30
        box((math.sin(a) * 1.1, -0.075, math.cos(a) * 1.1), (0.022, 0.03, 0.17), mat("#a87440", 0.95), (0, math.degrees(a), 0), 0.004)
    for i in range(1, 11):  # o alto é da coroa
        a = i * math.pi / 6 + 0.26
        x, z = math.sin(a) * 1.12, math.cos(a) * 1.12
        if i % 3 == 0:
            block((x, -0.18, z), 0.21, GIZ[i % 6], (14, i * 21, 22), "+ox"[(i // 3) % 3])
        elif i % 3 == 1:
            pinwheel((x, -0.2, z), 0.3, GIZ[i % 3:] + GIZ[: i % 3], False, i * 17)
        else:
            plate(star(0.14, 0.45, 5), 0.05, mat(GIZ[(i * 2) % 6], 0.4, coat=0.7), (x, -0.16, z), (0, i * 30, 0), 0.012)
    plate([(-0.34, 0), (0.34, 0), (0.38, 0.3), (0.2, 0.17), (0, 0.4), (-0.2, 0.17), (-0.38, 0.3)][::-1], 0.08, mat("#ffc02e", 0.4, coat=0.6), (0, -0.2, 1.04), bevel=0.02)
    for x, k in ((-0.2, 0), (0, 3), (0.2, 2)):
        ball((x, -0.26, 1.13), 0.05, mat(GIZ[k], 0.2, coat=1))
    area((-3, -7, 5), (0, 0, 0), 4, 640, "#fff3df")
    area((5, -6, -1), (0, 0, 0), 4, 420, "#cfdcff")
    area((0, -9, 1), (0, 0, 0), 6, 190, "#ffffff")
    camera((0, -30, 0), (0, 0, 0), 338)
    render(str(out / "moldura-brinquedos.png"), 512, 512, samples)


def caixa_brinquedos(out, samples, part):
    """Caixa de papelão riscada de giz: o corpo aceso por dentro e a tampa com laço."""
    card, edge, tape = mat("#c99658", 0.88), mat("#a87440", 0.95), mat("#efe2b8", 0.35, coat=0.6)
    ribbon = mat("#ef4a3c", 0.35, coat=0.7)
    w, d, h = 2.3, 1.75, 1.5
    if part == "corpo":
        for y in (-d / 2, d / 2):
            box((0, y, h / 2), (w, 0.08, h), card, bevel=0.03)
        for x in (-w / 2, w / 2):
            box((x, 0, h / 2), (0.08, d, h), card, bevel=0.03)
        box((0, 0, h * 0.5), (w - 0.1, d - 0.1, 0.05), mat("#ffd98a", 0.4, glow=7), bevel=0)
        box((0, -d / 2 - 0.045, h / 2), (0.36, 0.02, h), tape, bevel=0.006)
        box((w / 2 + 0.045, 0, h / 2), (0.02, 0.32, h), tape, bevel=0.006)
        y = -d / 2 - 0.055
        plate(star(0.25, 0.45, 5), 0.02, mat(GIZ[1], 0.75), (-0.68, y, 0.98), (0, 8, 0), 0.005)
        plate(star(0.17, 0.45, 5), 0.02, mat(GIZ[4], 0.75), (0.86, y, 0.4), (0, -14, 0), 0.005)
        for k in range(4):  # arco-íris de giz
            tube([(0.7 + math.sin(math.radians(a)) * (0.2 + k * 0.06), y, 0.88 + math.cos(math.radians(a)) * (0.2 + k * 0.06)) for a in range(-90, 91, 15)], 0.022, mat(GIZ[3 - k], 0.8), bezier=False)
        tube([(-0.72 + math.sin(t * 0.7) * 0.02 * t, y, 0.42 + math.cos(t * 0.7) * 0.02 * t) for t in range(14)], 0.02, mat(GIZ[3], 0.8), bezier=False)
        area((0, 0, h * 0.7), (0, 0, 4), 1.2, 160, "#ffd27a")
    else:
        from natal import bow

        box((0, 0, h + 0.08), (w + 0.2, d + 0.2, 0.36), card, bevel=0.04)
        for i in range(30):
            box((-w / 2 - 0.06 + i * (w + 0.12) / 29, -d / 2 - 0.105, h - 0.085), (0.035, 0.012, 0.03), edge, bevel=0.002)
        box((0, 0, h + 0.09), (0.4, d + 0.24, 0.37), ribbon, bevel=0.012)
        box((0, 0, h + 0.09), (w + 0.24, 0.36, 0.37), ribbon, bevel=0.012)
        bow(0, -0.1, h + 0.34, 0.92, ribbon, tails=False)
        pinwheel((0, -0.42, h + 0.46), 0.42, GIZ[1:], False, 12)
    area((-3.6, -5.0, 5.4), (0, 0, 0.8), 3.2, 520, "#fff1dc")
    area((4.4, -3.6, 2.2), (0, 0, 0.8), 3.0, 300, "#cfe0ff")
    area((2.8, 3.6, 4.4), (0, 0, 1.2), 1.6, 520, "#bfe8ff")
    area((-3.4, 3.2, 3.0), (0, 0, 1.0), 1.6, 420, "#ffd9a0")
    camera((1.1, -13.0, 4.6), (0.02, 0.1, 1.3), 104)
    render(str(out / f"caixa-brinquedos-{part}.png"), 800, 800, samples)


# ---------------------------------------------------------------------------
# Halloween
# ---------------------------------------------------------------------------


def bare_tree(x, y, z, tall, seed, tone="#241a30"):
    rnd, bark = random.Random(seed), mat(tone, 0.85)

    def grow(p, way, reach, r, depth):
        q = p + way * reach
        m = p.lerp(q, 0.5) + V(rnd.uniform(-0.12, 0.12), 0, rnd.uniform(-0.05, 0.1)) * reach
        tube([p, m, q], [r, r * 0.8, r * 0.55], bark)
        if depth == 0:
            return
        for k in range(3 if depth > 2 else 2):
            turn = rnd.uniform(-1.0, 1.0)
            grow(q, V(way.x * math.cos(turn) - way.z * math.sin(turn), rnd.uniform(-0.2, 0.2), way.x * math.sin(turn) + way.z * math.cos(turn)).normalized(), reach * rnd.uniform(0.55, 0.75), r * 0.55, depth - 1)

    grow(V(x, y, z), V(rnd.uniform(-0.2, 0.2), 0, 1).normalized(), tall * 0.42, tall * 0.055, 4)


def mansion(x, y, z, s):
    """Casarão torto, com as janelas acesas."""
    wall, roof, trim = mat("#3a2c52", 0.8), mat("#1d1630", 0.7), mat("#5a4478", 0.7)
    warm = mat("#ffb327", 0.4, glow=2.6)

    def house(cx, wide, tall, peak, lean):
        with Group("ala") as wing:
            box((0, 0, tall / 2), (wide, wide * 0.8, tall), wall, bevel=0.02)
            box((0, 0, tall), (wide * 1.16, wide * 0.96, 0.08 * s), trim, bevel=0.02)
            plate([(-wide * 0.66, 0), (wide * 0.66, 0), (wide * 0.2, peak * 0.5), (0, peak), (-wide * 0.2, peak * 0.5)][::-1], wide * 0.8, roof, (0, 0, tall), bevel=0.02)
            floors = max(1, int(tall / (0.8 * s)))
            for f in range(floors):
                for side in ((-1, 1) if wide > 0.9 * s else (0,)):
                    wx, wz = side * wide * 0.24, (f + 0.62) * tall / floors
                    plate([(-0.13 * s, -0.22 * s), (0.13 * s, -0.22 * s), (0.13 * s, 0.1 * s), (0, 0.24 * s), (-0.13 * s, 0.1 * s)][::-1], 0.03, warm, (wx, -wide * 0.41, wz), bevel=0)
                    box((wx, -wide * 0.42, wz), (0.02 * s, 0.03, 0.44 * s), roof, bevel=0)
                    box((wx, -wide * 0.42, wz), (0.26 * s, 0.03, 0.02 * s), roof, bevel=0)
            tube([(0, 0, tall + peak * 0.95), (0, 0, tall + peak + 0.4 * s)], 0.015 * s, trim, bezier=False)
        wing.root.location, wing.root.rotation_euler = (cx, y, z), (0, math.radians(lean), 0)

    house(x, 1.7 * s, 1.9 * s, 1.3 * s, 1)
    house(x - 1.25 * s, 0.86 * s, 2.7 * s, 1.5 * s, -4)
    house(x + 1.3 * s, 0.8 * s, 2.2 * s, 1.7 * s, 5)
    house(x + 0.25 * s, 0.56 * s, 3.4 * s, 1.2 * s, 3)
    plate([(-0.24 * s, 0), (0.24 * s, 0), (0.24 * s, 0.6 * s), (0, 0.84 * s), (-0.24 * s, 0.6 * s)][::-1], 0.05, mat("#1a1226", 0.6), (x, y - 0.75 * s, z))


def banner_halloween(out, samples):
    rnd = random.Random(31)
    sky("#8a4a9a", "#1a0f38", -4, 10)
    stars(220, 66, 5, "#ffe9d0", (50, 24), (0.04, 0.12))
    disc(X, 60, 3.6, 5.4, flat("#ffd98a", 1.05))
    for dx, dz, r in ((-2, 1.4, 0.9), (1.6, -1.2, 1.2), (2.4, 1.8, 0.6), (-1.2, -2.4, 0.7)):
        disc(X + dx, 59.5, 3.6 + dz, r, flat("#f2bf68", 1.0))
    halo(X, 61, 3.6, 15, "#ffab5a", 0.6, power=2)
    ridge(42, -3, 3.4, 0.9, 14, fade("#6a3a84", "#3a2060", -3, 4), 42)
    ridge(28, -3, 2.2, 0.7, 3, fade("#4a2a68", "#2c1a4c", -3, 2), 34)
    ground = [mat(k, 0.95) for k in ("#5a4a7c", "#685690", "#4c3c6c")]
    box((0, 12, -2.55), (60, 34, 0.5), mat("#5a4a7c", 0.95, glow=0.16), bevel=0)
    for i in range(40):
        ball((rnd.uniform(-15, 16), rnd.uniform(1, 13), -2.5), (rnd.uniform(1.3, 2.8), rnd.uniform(0.8, 1.6), rnd.uniform(0.25, 0.6)), ground[i % 3])
    mansion(X, 8, -2.1, 1.15)
    for i, (x, y, t) in enumerate(((X - 5.0, 4.5, 4.4), (X + 5.2, 4.0, 4.6), (-6.4, 5, 4.2), (-10.4, 4, 4.6), (X + 9.4, 5, 4.2))):
        bare_tree(x, y, -2.3, t, i + 3)
    spots = ((X - 3.3, 1.0, 0.62), (X - 2.2, 0.0, 0.42), (X + 2.2, 0.2, 0.44), (X + 3.4, 0.9, 0.66), (X - 4.6, 0.2, 0.4), (X + 4.7, 0.0, 0.42), (-4.0, 0.7, 0.55), (-5.6, 0.0, 0.4), (-7.8, 0.8, 0.62), (-9.6, 0.1, 0.44), (X + 7.4, 0.8, 0.6), (X + 8.8, 0.1, 0.42))
    for i, (x, y, s) in enumerate(spots):
        pumpkin((x, y, -2.24 + s * 0.76), s, True, 3.0, ("#ee7a1a", "#e2661a", "#f08c2a")[i % 3], rnd.uniform(-22, 22))
        halo(x, y - s - 0.1, -2.1 + s * 0.6, s * 2.2, "#ff9a3a", 0.2, power=2)
    for x, y, z, s, look in ((X - 2.5, 2.4, 0.15, 0.85, 1), (X + 2.6, 2.8, 0.7, 0.8, -1), (-3.2, 2.0, 0.5, 0.9, 1), (-8.4, 3, 0.85, 0.8, 1), (X + 6.4, 2.4, 0.6, 0.9, -1)):
        ghost((x, y, z), s, look)
    for i in range(17):
        bat((X + rnd.uniform(-7.5, 7.5) - (3 if i % 3 == 0 else 0), rnd.uniform(6, 14), rnd.uniform(1.4, 3.8)), rnd.uniform(0.3, 0.6), mat("#1a1028", 0.7))
    for i, (x, y, s) in enumerate(((X - 1.2, -0.6, 0.5), (X - 0.9, -0.8, 0.36), (X + 1.1, -0.7, 0.46), (X + 1.4, -0.5, 0.34), (-6.7, -0.4, 0.46), (-3.0, -0.5, 0.4))):
        candle((x, y, -2.3), s, ("#f4ead2", "#c9b3e8")[i % 2])
    for i in range(120):
        leaf((rnd.uniform(-12, 13), rnd.uniform(-2, 2), -2.22), rnd.uniform(0.12, 0.2), mat(("#c8541c", "#e8902a", "#7a2f1c")[i % 3], 0.8), (-84, rnd.uniform(-40, 40), rnd.uniform(0, 360)))
    sparks(90, (X, 0.0, -0.4), (6.5, 1.8), "#ffcf7a", 9, 0.014)
    area((X, -5, 5), (X, 2, -1), 4, 560, "#ffc890")
    area((-8, -6, 5), (-6, 2, -1), 4, 620, "#c8a8ff")
    area((X + 8, -5, 5), (X + 6, 2, -1), 4, 500, "#c8a8ff")
    area((X - 2, 3, 5), (X, 8, 0), 4, 700, "#b88aff")
    camera((0, -13.5, 0.1), (0, 0, -0.36), 30)
    shot(out, "banner-halloween", samples=samples, color="#6a4f9c")


def sala_halloween(out, samples):
    """Varal de morcegos, abóboras e fantasminhas; abóboras e velas no chão."""
    cord = mat("#4c6b2a", 0.8)
    for x0, x1 in ((-7.2, 0.2), (0.2, 7.6)):
        line = [(x0 + (x1 - x0) * i / 24, 1.0, 4.42 - 0.4 * math.sin(math.pi * i / 24)) for i in range(25)]
        tube(line, 0.02, cord, bezier=False)
        for i in range(1, 24):
            x, y, z = line[i]
            if i % 6 == 0:
                pumpkin((x, y - 0.1, z - 0.24), 0.19, True, 2.6)
            elif i % 6 == 3:
                tube([(x, y, z), (x, y, z - 0.24)], 0.006, cord, bezier=False)
                ghost((x, y - 0.05, z - 0.5), 0.36, 1 if i % 12 == 3 else -1)
            elif i % 3 == 1:
                bat((x, y - 0.05, z - 0.12), 0.24, mat("#3b2a4f", 0.6))
            else:
                leaf((x, y - 0.04, z - 0.08), 0.22, mat(("#c8541c", "#e8902a")[i % 2], 0.8), (-10, 180 + 30 * math.sin(i * 2), 0))
    for cx, side in ((-5.3, -1), (5.8, 1)):
        for dx, dy, s in ((0, 0, 0.62), (side * 0.95, 0.2, 0.46), (-side * 0.8, -0.35, 0.36)):
            pumpkin((cx + dx, -0.4 + dy, s * 0.76), s, True, 2.6, turn=-side * 12)
        for dx, dy, s in ((-side * 1.3, -0.4, 0.5), (-side * 1.5, -0.1, 0.7), (side * 0.45, -0.95, 0.4)):
            candle((cx + dx, -0.4 + dy, 0), s, ("#f4ead2", "#c9b3e8")[int(s * 10) % 2])
    catcher()
    sala(out, "halloween", samples)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    JOBS = {
        "banner-folclore": banner_folclore, "banner-brinquedos": banner_brinquedos, "banner-halloween": banner_halloween,
        "sala-folclore": sala_folclore, "sala-brinquedos": sala_brinquedos, "sala-halloween": sala_halloween,
        "moldura-brinquedos": moldura_brinquedos, "cena-brinquedos": cena_brinquedos, "caixa-brinquedos": caixa_brinquedos,
    }
    for name in sys.argv[3:] or JOBS:
        for part in ("corpo", "tampa") if name.startswith("caixa") else (None,):
            reset()
            JOBS[name](folder, quality, *([part] if part else []))
            print("PRONTO", name, flush=True)
