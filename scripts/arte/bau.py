"""Baú do ano (ADR-091): quatro baús que se abrem, e a moldura e o banner de cada estilo.

Uso: python scripts/arte/bau.py <pasta> [amostras] [nomes…]
Baús saem em quadros (a tampa subindo); molduras têm o centro vazado, para a foto; banners são
paisagens de `horizonte.py` com um marco próprio. Arte própria.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import horizonte  # noqa: E402
from base import *  # noqa: E402,F403
from horizonte import cliff, flat, landscape, tower  # noqa: E402

GOLD = "#e0a83c"
ANGLES = (0, 5, 16, 34, 56, 78, 95, 104)

# madeira, metal, (aspereza, metálico), joia, brilho interno
CHESTS = {
    "madeira": ("#7a4b29", "#4b4b52", (0.5, 0.9), "#c9c4b8", "#ffcf87"),
    "prata": ("#24405e", "#cfd6de", (0.25, 1.0), "#5ad1f0", "#bfe8ff"),
    "ouro": ("#7d1f1a", "#e6b045", (0.22, 1.0), "#ff5a36", "#ffd27a"),
    "lendario": ("#17131f", "#f2c45c", (0.18, 1.0), "#b06bff", "#ffe6a8"),
}


def dome(radius, width, material, x=0.0, inner=0.0, squash=0.86):
    """Meia-lua em (y, z) puxada ao longo de x: a tampa e as cintas dela."""
    arc = [(math.cos(math.pi * i / 28) * radius, math.sin(math.pi * i / 28) * radius * squash) for i in range(29)]
    if inner:
        arc += [(math.cos(math.pi * i / 28) * inner, math.sin(math.pi * i / 28) * inner * squash) for i in range(28, -1, -1)]
    plate(arc, width, material, (x, 0, 0), (0, 0, 90), 0.02)


def chest(kind, angle):
    wood, metal, (rough, metallic), gem, light = CHESTS[kind]
    legend = kind == "lendario"
    planks, band = mat(wood, 0.45, coat=0.35), mat(metal, rough, metallic)
    dark = mat("#120d0a", 0.8)
    w, d, h = 2.5, 1.5, 1.05
    opened = angle / ANGLES[-1]
    # Corpo oco
    for y in (-d / 2, d / 2):
        for k in range(3):
            box((0, y, 0.2 + k * 0.33), (w, 0.12, 0.32), planks, bevel=0.03)
    for x in (-w / 2, w / 2):
        box((x, 0, 0.53), (0.12, d, h), planks, bevel=0.03)
    box((0, 0, 0.1), (w, d, 0.1), dark)
    straps = (-0.78, 0.78) if kind == "madeira" else (-1.16, -0.62, 0.62, 1.16)
    for x in straps:
        box((x, -d / 2 - 0.05, 0.53), (0.2, 0.07, h + 0.02), band, bevel=0.02)
        for z in (0.2, 0.86):
            ball((x, -d / 2 - 0.1, z), 0.045, band)
    for y in (-d / 2 - 0.05, d / 2 + 0.05):
        box((0, y, h - 0.03), (w + 0.16, 0.08, 0.13), band, bevel=0.02)
        box((0, y, 0.09), (w + 0.16, 0.08, 0.13), band, bevel=0.02)
    for x in (-w / 2 - 0.05, w / 2 + 0.05):
        box((x, 0, h - 0.03), (0.08, d + 0.16, 0.13), band, bevel=0.02)
        lathe([(0.14, -0.03), (0.2, -0.03), (0.2, 0.03), (0.14, 0.03)], band, (x * 1.03, 0, 0.55), (0, 90, 0))
    if kind in ("ouro", "lendario"):
        for x in (-1, 1):
            for y in (-1, 1):
                ball((x * 1.2, y * 0.72, 0.02), (0.18, 0.18, 0.14), band)
    if legend:
        rune = mat("#a85cff", 0.4, glow=2.6)
        for x in (-0.36, 0.36):
            plate([(0, 0.2), (0.1, 0), (0, -0.2), (-0.1, 0)], 0.015, rune, (x, -d / 2 - 0.075, 0.5), bevel=0.005)
            tube([(x - 0.14, -d / 2 - 0.08, 0.78), (x + 0.14, -d / 2 - 0.08, 0.78)], 0.016, rune)
            tube([(x - 0.14, -d / 2 - 0.08, 0.24), (x + 0.14, -d / 2 - 0.08, 0.24)], 0.016, rune)
    # Tampa, girando na dobradiça de trás
    with Group("tampa") as lid:
        with Group("casco") as hull:
            dome(d / 2 + 0.06, w + 0.08, planks, inner=d / 2 - 0.08)
            for x in (-w / 2, w / 2):
                dome(d / 2 + 0.03, 0.1, planks, x)
            for x in straps:
                dome(d / 2 + 0.12, 0.16, band, x, d / 2 + 0.02)
            box((0, -d / 2 - 0.05, 0.05), (w + 0.18, 0.1, 0.13), band, bevel=0.02)
            box((0, -d / 2 - 0.12, -0.02), (0.44, 0.1, 0.46), band, bevel=0.05)
            ball((0, -d / 2 - 0.19, 0.0), (0.14, 0.08, 0.17), mat(gem, 0.08, coat=1, glow=1.2 if kind != "madeira" else 0))
            if legend:
                for x, tall in ((-0.36, 0.2), (0, 0.34), (0.36, 0.2)):
                    lathe([(0.09, 0), (0.12, tall * 0.4), (0.01, tall)], band, (x, 0, d / 2 * 0.86 + 0.08), subsurf=0, segments=6)
                    ball((x, 0, d / 2 * 0.86 + 0.12 + tall), 0.07, mat(gem, 0.08, coat=1, glow=2.5))
        hull.root.parent = lid.root
        hull.root.location = (0, -d / 2, 0)
    lid.root.location = (0, d / 2, h + 0.04)
    lid.root.rotation_euler = (math.radians(-angle), 0, 0)
    if opened > 0.02:
        box((0, 0, 0.62), (w - 0.2, d - 0.2, 0.05), mat(light, 0.5, glow=2 + 9 * opened), bevel=0.02)
        for i in range(16):
            a = i * 2.4
            r = 0.16 + (i % 5) * 0.12
            ball((math.cos(a) * r * 1.7, math.sin(a) * r * 0.8, 0.74 + (i % 3) * 0.07), 0.13, mat(GOLD if i % 3 else gem, 0.2, 0.9, glow=0.4))
        area((0, -0.1, 0.8), (0, 0.1, 4), 1.6, 130 * opened, light)
        area((0, -0.1, 1.3), (0, 0.9, 1.8), 1.0, 60 * opened, light)


def chest_scene(kind, angle):
    chest(kind, angle)
    area((-3.6, -5.0, 5.4), (0, 0, 0.8), 3.2, 520, "#fff1dc")
    area((4.4, -3.6, 2.2), (0, 0, 0.8), 3.0, 260, "#c9d6ff" if kind != "lendario" else "#c79bff")
    area((2.8, 3.6, 4.4), (0, 0, 1.2), 1.6, 620, "#ffb04a")
    area((-3.4, 3.2, 3.0), (0, 0, 1.0), 1.6, 420, "#ffd9a0")
    camera((1.3, -13.0, 5.4), (0.02, 0.1, 1.2), 108)


def torus(radius, thick, material, y=0.0, depth=1.0):
    lathe([(radius + math.cos(i * math.pi / 5) * thick, y + math.sin(i * math.pi / 5) * thick * depth) for i in range(10)], material, rot=(90, 0, 0), segments=96, ring=True)


def around(count, radius, start=0.0):
    for i in range(count):
        a = 2 * math.pi * i / count + start
        yield i, a, math.sin(a) * radius, math.cos(a) * radius


def frame_explorador():
    brass, teal = mat("#d9a441", 0.25, 1), mat("#1f8f8a", 0.3, 0.6, coat=0.5)
    torus(1.12, 0.1, teal)
    torus(1.03, 0.035, brass, 0.06)
    torus(1.22, 0.035, brass, 0.06)
    for i, a, x, z in around(24, 1.12):
        if i % 6:
            box((x, -0.11, z), (0.03, 0.03, 0.1), brass, (0, math.degrees(a), 0), 0.008)
    for i, a, x, z in around(4, 1.2):
        long = 0.34 if i == 0 else 0.24
        plate([(0, long), (0.13, 0), (0, -0.16), (-0.13, 0)], 0.05, brass, (x, -0.12, z), (0, math.degrees(a), 0), 0.02)
        ball((x, -0.2, z), 0.06, mat("#e2552c" if i == 0 else "#eafff9", 0.1, coat=1, glow=0.6))


def frame_especialista():
    gold, amber = mat(GOLD, 0.2, 1), mat("#ff7a10", 0.08, coat=1, glow=0.35)
    torus(1.06, 0.06, gold)
    torus(1.24, 0.04, gold)
    for i, a, x, z in around(12, 1.15):
        if i % 2:
            box((x, 0, z), (0.05, 0.08, 0.18), gold, (0, math.degrees(a), 0), 0.015)
        else:
            tall = 0.3 if i == 0 else 0.2
            plate([(0, tall), (0.09, 0.02), (0, -0.12), (-0.09, 0.02)], 0.06, amber, (x * 1.03, -0.06, z * 1.03), (0, math.degrees(a), 0), 0.03)
            ball((x * 0.94, -0.08, z * 0.94), 0.05, gold)


def frame_conquistador():
    gold, red = mat("#efbd4e", 0.2, 1), mat("#c8281e", 0.08, coat=1, glow=0.8)
    torus(1.07, 0.075, mat("#7d1f1a", 0.3, coat=0.7))
    torus(1.0, 0.03, gold, 0.06)
    leaf = [(0, 0.25), (0.08, 0.1), (0.07, -0.06), (0, -0.14), (-0.07, -0.06), (-0.08, 0.1)]
    for side in (-1, 1):
        for k in range(10):
            a = side * (2.86 - k * 0.255)
            for r, tilt in ((1.13, 34), (1.25, 62)):
                plate(leaf, 0.025, gold, (math.sin(a) * r, -0.08, math.cos(a) * r), (0, math.degrees(a) - side * (90 - tilt), 0), 0.018)
    plate([(-0.36, -0.06), (0.36, -0.06), (0.44, 0.3), (0.2, 0.12), (0, 0.4), (-0.2, 0.12), (-0.44, 0.3)], 0.06, gold, (0, -0.14, 1.12), bevel=0.025)
    for x, z in ((0, 1.2), (-0.25, 1.14), (0.25, 1.14)):
        ball((x, -0.23, z), 0.065 if x else 0.09, red)
    ball((0, -0.12, -1.14), (0.14, 0.09, 0.14), red)


def frame_companheiro():
    colors = (mat("#2f7fd6", 0.25, 0.7, coat=0.5), mat("#f08a2c", 0.25, 0.7, coat=0.5))
    for k, color in enumerate(colors):
        points = []
        for i in range(145):
            t = 2 * math.pi * i / 144
            wave = t * 8 + k * math.pi
            r = 1.14 + 0.085 * math.cos(wave)
            points.append((math.sin(t) * r, 0.085 * math.sin(wave), math.cos(t) * r))
        tube(points, 0.062, color, caps=False, bezier=False)
    gold = mat(GOLD, 0.22, 1)
    for i, a, x, z in around(4, 1.14, math.pi / 4):
        ball((x, -0.06, z), 0.13, gold)
        ball((x, -0.17, z), 0.065, mat("#fff0cf", 0.1, coat=1, glow=1.4))
    heart = []
    for i in range(40):
        t = 2 * math.pi * i / 40
        heart.append((0.0165 * 16 * math.sin(t) ** 3, 0.0165 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    for _ in range(4):
        heart = [tuple((heart[i - 1][k] + 2 * heart[i][k] + heart[(i + 1) % 40][k]) / 4 for k in (0, 1)) for i in range(40)]
    plate(heart, 0.07, mat("#d8301a", 0.15, coat=1), (0, -0.16, 1.2), bevel=0.04)


def frame_guardiao():
    stone, gold = mat("#6a4bb8", 0.35, 0.3, coat=0.5), mat(GOLD, 0.22, 1)
    torus(1.08, 0.085, stone)
    torus(1.0, 0.03, gold, 0.06)
    for i, a, x, z in around(20, 1.2):
        if i not in (0, 1, 19):
            box((x, 0, z), (0.17, 0.14, 0.15), stone, (0, math.degrees(a), 0), 0.02)
    torus(1.12, 0.022, gold, 0.09)
    outline = [(-0.27, 0.24), (0, 0.33), (0.27, 0.24), (0.27, -0.02), (0.16, -0.24), (0, -0.35), (-0.16, -0.24), (-0.27, -0.02)]
    plate([(x * 1.18, z * 1.18) for x, z in outline], 0.05, gold, (0, -0.1, 1.17), bevel=0.02)
    plate(outline, 0.06, mat("#2a1b4d", 0.25, coat=0.8), (0, -0.14, 1.17), bevel=0.02)
    plate([(0, 0.16), (0.1, 0), (0, -0.18), (-0.1, 0)], 0.04, mat("#c78bff", 0.08, coat=1, glow=2.2), (0, -0.22, 1.18), bevel=0.02)


def frame_scene(name):
    FRAMES[name]()
    area((-3, -7, 5), (0, 0, 0), 4, 640, "#fff3df")
    area((5, -6, -1), (0, 0, 0), 4, 420, "#cfdcff")
    area((0, -9, 1), (0, 0, 0), 6, 190, "#ffffff")
    area((0, 4, 5), (0, 0, 0), 2, 500, "#ffb04a")
    camera((0, -30, 0), (0, 0, 0), 338)


# ---------------------------------------------------------------------------
# Marcos dos banners (silhuetas chapadas, na escala da cidadela)
# ---------------------------------------------------------------------------


def ilhas(x, y, z, s, stone, roof, window):
    """Ilhas flutuantes e um dirigível."""
    leaf = flat("#1f6f62")
    for dx, dz, size in ((-3.0, 5.4, 1.35), (1.9, 7.4, 1.05), (3.9, 3.6, 0.85), (-6.2, 8.6, 0.7)):
        cx, cz = x + dx * s, z + dz * s * 0.55
        lathe([(0.02, -1.7 * size * s), (0.35 * size * s, -1.0 * size * s), (0.8 * size * s, -0.42 * size * s), (1.25 * size * s, 0), (0.02, 0.08)], stone, (cx, y, cz), subsurf=0, segments=9)
        ball((cx, y - 0.3, cz), (1.28 * size * s, 0.7 * s, 0.2 * size * s), leaf)
        for t, h in ((-0.6, 0.8), (-0.2, 1.15), (0.55, 0.95)):
            lathe([(0.24 * size * s, 0), (0.01, h * size * s)], roof, (cx + t * size * s, y - 0.6, cz + 0.1), subsurf=0, segments=7)
        if size > 1.2:
            tower(cx + 0.15 * s, y - 0.2, cz, 0.42 * s, 1.5 * s, stone, roof, window)
    ax, az = x - 7.4 * s, z + 3.6 * s
    ball((ax, y - 2, az), (1.5 * s, 0.6 * s, 0.55 * s), roof)
    box((ax, y - 2, az - 0.72 * s), (0.9 * s, 0.3 * s, 0.26 * s), stone, bevel=0.1)
    for k in (-0.25, 0.05, 0.35):
        box((ax + k * s, y - 2.4 - 0.15 * s, az - 0.7 * s), (0.12 * s, 0.05, 0.12 * s), window, bevel=0.01)
    plate([(0, 0), (-0.7 * s, 0.5 * s), (-0.7 * s, -0.5 * s)], 0.05, roof, (ax - 1.0 * s, y - 2, az), bevel=0)


def ampulheta_gigante(x, y, z, s, stone, roof, window):
    k = 2.3 * s
    for level in (0.0, 2.0):
        box((x, y, z + level * k + 0.1 * k), (1.75 * k, 1.0, 0.2 * k), roof, bevel=0.08)
    for dx in (-0.76, 0.76):
        box((x + dx * k, y, z + 1.1 * k), (0.12 * k, 0.5, 2.0 * k), roof, bevel=0.05)
    glass = [(0.52, 0.2), (0.6, 0.42), (0.52, 0.72), (0.08, 1.1), (0.52, 1.48), (0.6, 1.78), (0.52, 2.0)]
    lathe([(0.02, 0.2), *glass, (0.02, 2.0)], stone, (x, y, z), subsurf=0).scale = (k, 0.4, k)
    sand = flat("#ffc861", 2.2)
    lathe([(0.02, 0.22), (0.5, 0.24), (0.42, 0.42), (0.02, 0.78)], sand, (x, y - 0.8, z), subsurf=0).scale = (k, 0.2, k)
    lathe([(0.02, 1.14), (0.1, 1.18), (0.42, 1.5), (0.02, 1.52)], sand, (x, y - 0.8, z), subsurf=0).scale = (k, 0.2, k)
    box((x, y - 0.9, z + 0.95 * k), (0.035 * k, 0.05, 0.4 * k), sand, bevel=0)
    for dx, h in ((-1.9, 1.7), (1.95, 1.3), (-2.75, 0.9)):
        tower(x + dx * k * 0.72, y + 1, z - 0.5, 0.6 * s, h * s * 1.5, stone, roof, window)


def colosso(x, y, z, s, stone, roof, window):
    """Troféu monumental entre estandartes."""
    k = 2.25 * s
    box((x, y, z + 0.25 * k), (1.5 * k, 1.0, 0.5 * k), roof, bevel=0.05)
    box((x, y, z + 0.6 * k), (1.05 * k, 0.9, 0.24 * k), stone, bevel=0.05)
    gold = flat("#ffb53d", 1.15)
    lathe([(0.02, 0.7), (0.36, 0.7), (0.12, 0.86), (0.1, 1.06), (0.42, 1.24), (0.62, 1.62), (0.66, 2.05), (0.02, 2.05)], gold, (x, y, z), subsurf=0).scale = (k, 0.4, k)
    for side in (-1, 1):
        tube([(x + side * 0.58 * k, y, z + 1.95 * k), (x + side * 0.98 * k, y, z + 1.86 * k), (x + side * 0.84 * k, y, z + 1.44 * k), (x + side * 0.44 * k, y, z + 1.28 * k)], 0.06 * k, gold)
    flag = flat("#e23a26", 1.1)
    for dx, h in ((-3.9, 4.4), (-2.6, 5.4), (2.7, 5.2), (4.0, 4.2)):
        px = x + dx * s
        box((px, y - 1, z + h * s / 2 - 0.5), (0.1 * s, 0.1, h * s), roof, bevel=0.02)
        plate([(0, 0), (1.05 * s, -0.12 * s), (0.8 * s, -0.45 * s), (1.05 * s, -0.85 * s), (0, -0.95 * s)], 0.03, flag, (px, y - 1.1, z + h * s - 0.5), bevel=0)


def explorador():
    landscape(("#ffe3a0", "#1f7f88"), ("#fffbe0", "#7fc4b0", "#a8d6b4", "#d4e6b4"),
              [("#8fd0b8", "#3f9a94"), ("#4fa89c", "#23706f"), ("#2c7f78", "#155250"), ("#175a56", "#082e2e")],
              "#2a6a68", "#0f4444", "#e08a24", "#15302c", marco=ilhas)


def especialista():
    landscape(("#ffa24a", "#3b1c4e"), ("#fff0c8", "#b5563f", "#d3724a", "#ee955a"),
              [("#c2624c", "#7a3a55"), ("#8a4152", "#542a4e"), ("#5c2c4a", "#361a3a"), ("#381a33", "#1a0c1f")],
              "#4a2347", "#26102b", "#f0a63a", "#1f1220", marco=ampulheta_gigante)


def conquistador():
    landscape(("#ff8a4a", "#4a0d16"), ("#fff2cc", "#c23a26", "#e0552f", "#f5803f"),
              [("#cf4a2c", "#8a2220"), ("#a02c22", "#64161b"), ("#6e1a1a", "#400d12"), ("#420f12", "#1e0608")],
              "#5e171a", "#2e090d", "#e9c46a", "#200d0d", marco=colosso)


def companheiro():
    """Três amigos em volta da fogueira, à noite."""
    landscape(("#3f7fae", "#081a33"), ("#fff6da", "#255277", "#356c92", "#4b89ab"),
              [("#3f7ba0", "#23526f"), ("#2c5f82", "#173a56"), ("#1d4664", "#0e263c"), ("#13304a", "#081624")],
              "#12324c", "#091c2e", "#d8472c", "#0f1c26", True,
              grupo=((0.2, 0.7, "#2f7fd6", 0.86), (5.7, 0.9, "#3f9a55", 0.88)))
    for x in (0.2, 5.8):
        cliff(x, -0.2, mat("#0f1c26", 0.9))
    for i, (x, h) in enumerate(((1.45, 0.5), (1.62, 0.85), (1.82, 0.58))):
        lathe([(0.02, 0), (0.17, 0.14), (0.12, 0.45 * h / 0.5), (0.01, h)], mat(("#ff8a2e", "#ffc24a", "#ff6a22")[i], 0.5, glow=2.6), (x, -0.5, -0.12), subsurf=1)
    for a in (-28, 28):
        tube([(1.62 - math.cos(math.radians(a)) * 0.42, -0.5 - math.sin(math.radians(a)) * 0.4, -0.1), (1.62 + math.cos(math.radians(a)) * 0.42, -0.5 + math.sin(math.radians(a)) * 0.4, -0.08)], 0.075, mat("#4a2c18", 0.8))
    area((1.62, -1.3, 0.6), (1.62, 2, 1), 0.8, 90, "#ff9a3c")
    area((1.6, -3.4, 1.4), (5.9, 0.9, 1.0), 1.2, 260, "#ffb56a")


def guardiao():
    landscape(("#f7a6c4", "#3a2a78"), ("#fff4ea", "#a763a8", "#c57cb2", "#e098bd"),
              [("#b678b8", "#6f4a9c"), ("#80519f", "#4a327c"), ("#543a86", "#302260"), ("#34245f", "#170f33")],
              "#3c2a70", "#1f1447", "#e08a24", "#1a1430")


FRAMES = {"explorador": frame_explorador, "especialista": frame_especialista, "conquistador": frame_conquistador, "companheiro": frame_companheiro, "guardiao": frame_guardiao}
PLACES = {"explorador": explorador, "especialista": especialista, "conquistador": conquistador, "companheiro": companheiro, "guardiao": guardiao}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    samples = int(sys.argv[2]) if len(sys.argv) > 2 else 48
    names = sys.argv[3:] or [*(f"bau-{k}" for k in CHESTS), *(f"moldura-{k}" for k in FRAMES), *(f"banner-{k}" for k in PLACES)]
    for name in names:
        kind, _, rest = name.partition("-")
        if kind == "bau":
            only, _, frame = rest.partition("@")
            for index, angle in enumerate(ANGLES):
                if frame and int(frame) != index:
                    continue
                reset()
                chest_scene(only, angle)
                render(str(out / f"bau-{only}-{index}.png"), 560, 560, samples)
        elif kind == "moldura":
            reset()
            frame_scene(rest)
            render(str(out / f"{name}.png"), 512, 512, samples)
        else:
            reset()
            horizonte.WIDE = True
            PLACES[rest]()
            width = 2400 if samples > 16 else 960
            render(str(out / f"{name}.png"), width, round(width * 0.3125), samples, 0.35, False, "#4a4a68")
