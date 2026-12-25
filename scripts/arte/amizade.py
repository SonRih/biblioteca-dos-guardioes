"""Banner da amizade: a sala de jogos dos dois amigos, que cresce com o nível de parceria.

Uso: python scripts/arte/amizade.py <pasta> [largura] [amostras] [níveis…]
Nível 1: tapete e abajur. 2: sofá, lanche e luzinhas. 3: capas, troféus e quadro.
4: fliperama e coroas. 5: janela com aurora e a sala inteira em ouro.
No site, a sala sai em camadas por `personagem.py sala`, com os personagens montados por cima (ADR-092).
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


def friend(inner, tone, hoodie, hair, pants, pad, girl_hair=False, headset=None, cape_color=None, crown=False):
    """Amigo sentado; `inner` é o lado (−1/1) da mão que dá o soquinho."""
    cloth, outer = mat(hoodie, 0.8), -inner
    face(tone, brow=hair, open_mouth=True)
    if girl_hair:
        hair_cap(hair, 0.36, -0.7, 0.74, 0.08)
        for i in range(9):
            a = math.pi * (0.0 + i / 8)
            ball(HEAD + Vector((math.cos(a) * 0.62, 0.1 + math.sin(a) * 0.36, 0.42 + 0.2 * math.sin(i * 1.9) ** 2)), 0.25, mat(hair, 0.6))
        locks(hair, [([(0.1, 0.62, 0.06), (-0.16, 0.46, 0.09), (-0.4, 0.3, 0.06)], 0.13), ([(0.05, 0.62, 0.06), (0.26, 0.48, 0.08), (0.46, 0.26, 0.05)], 0.12)])
    else:
        hair_cap(hair, 0.36)
        locks(hair, [([(-0.3, 0.5, 0.02), (-0.1, 0.56, 0.1), (0.2, 0.42, 0.1), (0.46, 0.2, 0.04)], 0.15), ([(-0.34, 0.5, 0.02), (-0.44, 0.34, 0.06), (-0.54, 0.1, 0.03)], 0.11), ([(-0.1, 0.6, 0.02), (0.1, 0.62, 0.14), (0.36, 0.5, 0.08)], 0.14)])
    lathe([(0.02, 0.5), (0.4, 0.5), (0.47, 0.66), (0.45, 0.95), (0.44, 1.2), (0.38, 1.38), (0.24, 1.48), (0.02, 1.5)], cloth, squash=0.82)
    tube([(-0.3, 0.12, 1.42), (-0.34, 0.36, 1.5), (0, 0.5, 1.42), (0.34, 0.36, 1.5), (0.3, 0.12, 1.42)], 0.13, cloth)
    tube([(-0.26, -0.3, 1.42), (0, -0.38, 1.3), (0.26, -0.3, 1.42)], 0.07, cloth)
    for side in (-1, 1):
        tube([(side * 0.08, -0.39, 1.3), (side * 0.09, -0.43, 1.08)], 0.016, mat("#efe9dc", 0.7))
    box((0, -0.4, 0.8), (0.42, 0.07, 0.2), cloth, bevel=0.03)
    trousers = mat(pants, 0.8)
    for side in (-1, 1):
        tube([(side * 0.2, -0.1, 0.62), (side * 0.27, -0.72, 0.66), (side * 0.28, -0.84, 0.18)], [0.21, 0.2, 0.17], trousers)
        shoe = mat("#e9e6df", 0.5)
        ball((side * 0.29, -0.98, 0.07), (0.17, 0.27, 0.14), mat(hoodie, 0.5))
        ball((side * 0.29, -0.98, 0.0), (0.18, 0.28, 0.08), shoe)
    hand = arm(outer, (outer * 0.66, -0.3, 1.0), (outer * 0.3, -0.62, 0.98), cloth, skin(tone), 0.15)
    controller(hand + Vector((-outer * 0.14, -0.12, 0.05)), pad, (28, outer * 10, 0))
    fist = Vector((inner * 0.86, -0.4, 1.42))
    tube([(inner * 0.38, 0, 1.3), (inner * 0.64, -0.24, 1.12), fist - Vector((inner * 0.08, 0, 0.02))], [0.15, 0.145, 0.13], cloth)
    ball(fist, (0.15, 0.14, 0.14), skin(tone))
    for i in range(4):
        ball(fist + Vector((inner * 0.11, -0.01, 0.085 - i * 0.055)), (0.055, 0.07, 0.036), skin(tone))
    if headset:
        band = mat(headset, 0.35, coat=0.5)
        tube([HEAD + Vector((math.cos(a) * 0.86, 0.02, math.sin(a) * 0.84)) for a in [math.pi * i / 10 for i in range(11)]], 0.05, band)
        for side in (-1, 1):
            lathe([(0.02, -0.09), (0.19, -0.09), (0.23, 0), (0.19, 0.09), (0.02, 0.09)], band, HEAD + Vector((side * 0.84, 0.0, -0.04)), (0, 90, 0))
            ball(HEAD + Vector((side * 0.95, 0.0, -0.04)), (0.03, 0.09, 0.09), mat("#ffb347", 0.3, glow=2.5))
        tube([HEAD + Vector((outer * 0.84, -0.12, -0.14)), HEAD + Vector((outer * 0.7, -0.6, -0.36)), HEAD + Vector((outer * 0.42, -0.78, -0.4))], 0.022, band)
        ball(HEAD + Vector((outer * 0.42, -0.78, -0.4)), 0.05, mat("#17171c", 0.7))
    if cape_color:
        cape(cape_color, 0.7, 0.95, 1.46, 0.35)
        ball((0, -0.4, 1.38), (0.08, 0.05, 0.08), mat(GOLD, 0.25, 1))
    if crown:
        gold = mat(GOLD, 0.2, 1)
        with Group("coroa") as top:
            lathe([(0.33, 0), (0.37, 0), (0.39, 0.16), (0.35, 0.16)], gold)
            for i in range(7):
                a = i * 2 * math.pi / 7
                lathe([(0.075, 0), (0.05, 0.1), (0.005, 0.2)], gold, (math.cos(a) * 0.37, math.sin(a) * 0.37, 0.13), subsurf=0)
                ball((math.cos(a) * 0.38, math.sin(a) * 0.38, 0.34), 0.035, mat("#e2552c", 0.15, coat=1))
        top.root.location = HEAD + Vector((outer * 0.08, -0.05, 0.74 if not headset else 0.82))
        top.root.rotation_euler = (math.radians(-6), math.radians(outer * 7), 0)
        top.root.parent = Group.current.root


def cushion(loc, size, color, rot=(0, 0, 0)):
    box(loc, size, mat(color, 0.9), rot, 0.14)


def sofa(color):
    cushion((0, 0.35, 0.36), (4.4, 1.5, 0.5), color)
    for x in (-1.02, 1.02):
        cushion((x, 0.1, 0.62), (1.98, 1.3, 0.32), color)
        cushion((x, 0.86, 1.24), (1.98, 0.42, 1.25), color, (-8, 0, 0))
    for x in (-2.25, 2.25):
        cushion((x, 0.25, 0.68), (0.5, 1.6, 1.0), color)
    for x in (-2.1, 2.1):
        for y in (-0.3, 1.0):
            tube([(x, y, 0), (x, y, 0.16)], 0.06, mat("#2a1a10", 0.4))


def lamp(x, y):
    metal = mat("#3a2c20", 0.4, 0.8)
    lathe([(0.02, 0), (0.3, 0), (0.3, 0.05), (0.02, 0.07)], metal, (x, y, 0))
    tube([(x, y, 0), (x, y, 2.6)], 0.035, metal)
    lathe([(0.52, 0), (0.54, 0.01), (0.34, 0.6), (0.32, 0.6)], mat("#ffcf8a", 0.8, glow=2.2), (x, y, 2.35))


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


def shelf(x, y, z, width):
    box((x, y, z), (width, 0.36, 0.07), mat("#5a3820", 0.5), bevel=0.02)


def collection(x, y, z):
    """Videogame e duas caixas de jogo de frente (biblioteca de games: nada de fileira de lombadas)."""
    from vazios import case, console  # vazios.py usa peças daqui

    console(x + 0.42, y - 0.02, z + 0.035, size=0.8)
    for dx, color, mark in ((1.06, "#1d6f8e", "disco"), (1.44, "#4b2a86", "nave")):
        case((x + dx, y + 0.04, z + 0.29), color, (-8, 0, 0), (0.34, 0.07, 0.48), mark, False)


def snacks(big):
    wood = mat("#6b4226", 0.45, coat=0.3)
    box((0, -2.15, 0.34), (1.9, 0.72, 0.09), wood, bevel=0.04)
    for x in (-0.8, 0.8):
        tube([(x, -2.15, 0), (x, -2.15, 0.32)], 0.05, wood)
    lathe([(0.02, 0), (0.18, 0), (0.3, 0.2), (0.28, 0.2), (0.02, 0.05)], mat("#a8321f", 0.4, coat=0.5), (-0.1, -2.15, 0.39))
    draw = random.Random(4)
    for _ in range(46):
        a, r = draw.random() * 6.28, draw.random() ** 0.5 * 0.24
        ball((-0.1 + math.cos(a) * r, -2.15 + math.sin(a) * r, 0.6 + (0.24 - r) * 0.5 + draw.random() * 0.03), 0.045, mat("#ffe9b0", 0.7))
    for x, c in ((0.42, "#1d6f8e"), (0.66, "#d98f2b")):
        lathe([(0.02, 0), (0.085, 0), (0.095, 0.03), (0.095, 0.3), (0.075, 0.34), (0.02, 0.34)], mat(c, 0.25, 0.7), (x, -2.1, 0.39))
    if big:
        lathe([(0.02, 0), (0.36, 0), (0.4, 0.03), (0.02, 0.04)], mat("#d8cfbd", 0.5), (-0.66, -2.15, 0.39)).scale = (0.75,) * 3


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


def window(x, y, z):
    """Janela com estrelas e aurora."""
    sky = mat("#0c1c3a", 0.9, glow=0.6)
    box((x, y, z), (3.0, 0.04, 1.75), sky, bevel=0.005)
    for i, (c, power) in enumerate((("#4fe0a8", 2.2), ("#e9c46a", 2.6), ("#7fd7ff", 1.6))):
        points = [(x - 1.35 + 0.3 * k, y - 0.05 - i * 0.01, z + 0.05 + i * 0.22 + 0.16 * math.sin(k * 0.9 + i * 1.4)) for k in range(10)]
        tube(points, [0.02 + 0.09 * math.sin(math.pi * k / 9) for k in range(10)], mat(c, 0.5, glow=power), caps=False)
    draw = random.Random(3)
    for _ in range(34):
        ball((x - 1.4 + draw.random() * 2.8, y - 0.05, z - 0.8 + draw.random() * 1.6), 0.012 + draw.random() * 0.012, mat("#ffffff", 0.4, glow=6))
    frame = mat("#8a5a26", 0.4, coat=0.3)
    for dz in (-0.9, 0, 0.9):
        box((x, y - 0.08, z + dz), (3.2, 0.14, 0.1 if dz else 0.05), frame, bevel=0.02)
    for dx in (-1.55, 0, 1.55):
        box((x + dx, y - 0.08, z), (0.1 if dx else 0.05, 0.14, 1.85), frame, bevel=0.02)


def lamp_spot(level):
    """No último nível o abajur troca de lado e abre espaço para a janela."""
    return (-2.95, 1.3) if level >= 5 else (3.35, 1.3)


def room(level):
    wall = {1: "#2a2230", 2: "#31232a", 3: "#33211f", 4: "#22264a", 5: "#3a2716"}[level]
    box((0, 0, -0.06), (40, 14, 0.12), mat("#3a2418", 0.5, coat=0.2), bevel=0.01)
    box((0, 2.3, 3), (40, 0.1, 8), mat(wall, 0.9), bevel=0.01)
    lathe([(0.02, 0), (2.9, 0), (2.94, 0.03), (0.02, 0.05)], mat({1: "#59402f", 2: "#a8452a", 3: "#8a2a24", 4: "#30418c", 5: "#b57a22"}[level], 0.95), (0, -1.1, 0), squash=0.6)
    lathe([(2.3, 0.02), (2.42, 0.02), (2.42, 0.062), (2.3, 0.062)], mat("#f0d9ac", 0.95), (0, -1.1, 0), squash=0.6, subsurf=0)
    low = level == 1
    if low:
        for x, c in ((-1.02, "#a8452a"), (1.02, "#1d5a6e")):
            ball((x, 0.12, 0.3), (0.95, 0.85, 0.42), mat(c, 0.95))
            ball((x, 0.62, 0.75), (0.85, 0.42, 0.62), mat(c, 0.95))
    else:
        sofa({2: "#4b5a6e", 3: "#5e3a30", 4: "#3b3f7a", 5: "#6b2a2e"}[level])
        cushion((2.0, 0.42, 1.05), (0.6, 0.24, 0.6), "#e0a83c", (-14, 16, 10))
        cushion((-2.0, 0.42, 1.05), (0.6, 0.24, 0.6), "#d8cfbd", (-14, -16, -10))
        snacks(level >= 3)
        bulbs(2.15, 4.05, -6.2, 6.2, ["#ffc46b"] if level != 4 else ["#ffc46b", "#5ad1c0", "#e2552c", "#a777e3"])
    lamp(*lamp_spot(level))
    height = 0.05 if low else 0.28
    armored = level >= 3
    with Group("voce") as one:
        friend(1, "media", "#e08a24", "#2a1a12", "#2f3a52", "#e9e6df", headset="#22222a" if level >= 2 else None, cape_color="#a8321f" if armored else None, crown=level >= 4)
    one.place((-0.99, -0.12, height), 0, 1.0, 3)
    with Group("amigo") as two:
        friend(-1, "escura", "#1f8a83", "#17100d", "#4a3a34", "#2b2b33", girl_hair=True, cape_color="#1d4f6e" if armored else None, crown=level >= 4)
    two.place((0.99, -0.12, height), 0, 1.0, -3)
    # O brilho do soquinho.
    for i in range(9):
        a = math.pi * (0.08 + 0.84 * i / 8)
        r0, r1 = 0.3, 0.42 + 0.1 * (i % 2) + 0.03 * level
        c = Vector((0, -0.62, height + 1.52))
        tube([c + Vector((math.cos(a) * r0, 0, math.sin(a) * r0)), c + Vector((math.cos(a) * r1, 0, math.sin(a) * r1))], [0.026, 0.008], mat("#ffd873", 0.4, glow=9))
    if level >= 2:
        shelf(-4.3, 2.05, 2.2, 2.3)
        collection(-5.4, 2.05, 2.2)
        trophy(-3.52, 2.0, 2.23, 1.0, "#c58a5c")
    if level >= 3:
        shelf(-4.3, 2.05, 3.1, 2.3)
        trophy(-5.0, 2.0, 3.13, 1.15)
        trophy(-4.3, 2.0, 3.13, 1.35)
        trophy(-3.6, 2.0, 3.13, 1.15, "#c9ccd3")
        for s in (-1, 1):
            outline = [(-0.05, 0), (0.05, 0), (0.05, 1.5), (0, 1.66), (-0.05, 1.5)]
            plate(outline, 0.03, mat("#c9ccd3", 0.2, 1), (s * -0.62, 2.12, 2.85), (0, s * 42, 0), 0.012)
            box((s * -0.52, 2.08, 2.96), (0.34, 0.07, 0.07), mat(GOLD, 0.25, 1), (0, s * 42, 0), 0.02)
        plate([(-0.4, 0.42), (0, 0.5), (0.4, 0.42), (0.36, -0.1), (0, -0.52), (-0.36, -0.1)], 0.08, mat("#a8321f", 0.35, coat=0.5), (0, 2.02, 3.42))
        plate([(-0.09, 0.26), (0.09, 0.26), (0.09, 0.09), (0.26, 0.09), (0.26, -0.09), (0.09, -0.09), (0.09, -0.26), (-0.09, -0.26), (-0.09, -0.09), (-0.26, -0.09), (-0.26, 0.09), (-0.09, 0.09)], 0.03, mat(GOLD, 0.25, 1), (0, 1.95, 3.42), bevel=0.012)
    if level >= 4:
        arcade(4.7 if level == 4 else 3.85, 0.9)
    if level >= 5:
        window(6.05, 2.2, 2.9)
        for x in (-2.95, 2.75):
            trophy(x, -0.9, 0.0, 2.0)


def lights(level):
    area((0, -6.2, 1.5), (0, 0, 1.3), 2.6, 150, "#a9c4ff")  # a tela, na frente deles
    area((-4.5, -5, 5.5), (0, 0, 1.2), 3, 330 + 40 * level, "#ffe2bd")
    x, y = lamp_spot(level)
    area((x, y - 0.2, 2.3), (x * 0.4, -0.4, 0.9), 0.6, 150, "#ffb95e")
    area((0, 1.1, 4.3), (0, 0, 1.8), 1.6, 190, "#ffb04a")
    if level >= 4:
        area((4.4, -0.6, 1.9), (2.0, -0.6, 1.2), 0.8, 60, "#5ad1c0")
    if level >= 5:
        area((6.4, 1.6, 2.9), (2, 0, 1.4), 2.0, 140, "#9be8c8")


if __name__ == "__main__":
    out = Path(sys.argv[1])
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 1920
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    for level in [int(v) for v in sys.argv[4:]] or [1, 2, 3, 4, 5]:
        reset()
        room(level)
        lights(level)
        camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
        render(str(out / f"amizade-{level}.png"), width, round(width * 0.38), samples, 0.42, transparent=False)
