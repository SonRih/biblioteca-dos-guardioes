"""Oito heróis genéricos em 3D para o Salão, com fundo transparente.

Uso: python scripts/arte/herois.py <pasta> [largura] [amostras] [nomes…]
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403

STEEL = "#b9c0cc"
GOLD = "#e0a83c"
WOOD = "#6b4226"


def d_pad(loc, size, color=GOLD, rot=(0, 0, 0)):
    """Emblema da casa: o direcional de um controle."""
    a, b = size * 0.34, size
    outline = [(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)]
    plate(outline, 0.03, mat(color, 0.25, 1), loc, rot, 0.012)


def blade(base, length, width, color=STEEL, lean=0.0, curve=0.0):
    steps = 14
    left, right = [], []
    for i in range(steps + 1):
        t = i / steps
        half = width * (1 if t < 0.82 else max(0.02, (1 - t) / 0.18))
        bend = curve * t * t
        left.append((bend - half, t * length))
        right.append((bend + half, t * length))
    plate(left + right[::-1], 0.02, mat(color, 0.18, 1), base, (0, lean, 0), 0.014)


def cavaleiro():
    steel = mat(STEEL, 0.28, 1)
    face("media", brow="#4a2c18")
    body(steel, "#7d8591", "#8b93a0")
    cape("#a8321f")
    lathe([(0.3, 0.52), (0.52, 0.5), (0.47, 0.72), (0.42, 0.84)], mat("#a8321f", 0.7), squash=0.8)
    belt()
    d_pad((0, -0.37, 1.13), 0.12)
    lathe([(0.2, 1.4), (0.34, 1.42), (0.3, 1.52), (0.2, 1.54)], mat(GOLD, 0.25, 1))
    for side in (-1, 1):
        ball((side * 0.47, 0, 1.32), (0.23, 0.24, 0.2), steel)
        ball((side * 0.5, 0, 1.22), (0.25, 0.25, 0.12), mat(GOLD, 0.25, 1))
    shell(HEAD, 0.76, lambda x, y, z: max(z - 0.36, y - 0.02 + 0.25 * max(0, -z), abs(x) - 0.86 if y < 0.1 else -1), steel, 0.055, (1.02, 0.96, 0.98))
    shell(HEAD + Vector((0, -0.03, 0.12)), 0.83, lambda x, y, z: min(z - 0.36, 0.72 - z, 0.45 - y), mat("#9aa2b0", 0.25, 1), 0.04, (1.03, 0.98, 0.98))
    tube([(0, -0.62, 2.62), (0, -0.2, 2.86), (0, 0.4, 2.82), (0, 0.78, 2.4)], [0.03, 0.05, 0.05, 0.03], mat(GOLD, 0.25, 1))
    for i in range(9):
        t = i / 8
        top = Vector((0, -0.42 + 1.05 * t, 2.88 + 0.32 * math.sin(math.pi * (0.25 + t * 0.6)) - 0.35 * t))
        tube([(0, -0.35 + 0.95 * t, 2.78 - 0.4 * t * t), top, top + Vector((0, 0.26, -0.05))], [0.09, 0.12, 0.03], mat("#d8492a", 0.7))
    hand = arm(-1, (-0.78, -0.05, 1.12), (-1.0, -0.3, 0.98), steel, mat("#6b7280", 0.4, 1))
    blade(hand + Vector((0, 0, 0.2)), 1.5, 0.1, lean=-9)
    box(hand + Vector((0, 0, 0.18)), (0.46, 0.1, 0.09), mat(GOLD, 0.25, 1))
    tube([hand + Vector((0, 0, -0.2)), hand + Vector((0, 0, 0.16))], 0.05, mat(WOOD, 0.6))
    ball(hand + Vector((0, 0, -0.26)), 0.08, mat(GOLD, 0.25, 1))
    arm(1, (0.74, -0.02, 1.08), (0.66, -0.34, 0.92), steel, mat("#6b7280", 0.4, 1))
    outline = [(-0.4, 0.42), (-0.2, 0.47), (0, 0.52), (0.2, 0.47), (0.4, 0.42), (0.4, 0.05), (0.33, -0.22), (0.18, -0.42), (0, -0.56), (-0.18, -0.42), (-0.33, -0.22), (-0.4, 0.05)]
    plate([(x * 1.12, z * 1.1) for x, z in outline], 0.06, mat(GOLD, 0.25, 1), (0.74, -0.47, 0.92), (0, 0, 14), 0.02)
    plate(outline, 0.09, mat("#1d4f6e", 0.35, coat=0.6), (0.735, -0.5, 0.92), (0, 0, 14), 0.02)
    d_pad((0.72, -0.575, 0.96), 0.2, rot=(0, 0, 14))


def samurai():
    red, gold, dark = mat("#a3201c", 0.32, coat=0.7), mat(GOLD, 0.25, 1), mat("#1d1a22", 0.5)
    face("clara", brow="#15110f", smile=0.7)
    hair_cap("#17131a", 0.42)
    body(red, "#24202b", "#17141c")
    for i in range(4):
        z = 0.92 + i * 0.13
        lathe([(0.3, z), (0.445, z), (0.445, z + 0.1), (0.3, z + 0.1)], red, squash=0.8, subsurf=0)
        lathe([(0.3, z + 0.1), (0.45, z + 0.1), (0.45, z + 0.125), (0.3, z + 0.125)], gold, squash=0.8, subsurf=0)
    belt("#e6dcc8", GOLD, 0.84)
    for i in range(5):
        a = math.radians(-64 + i * 32)
        box((math.sin(a) * 0.45, -math.cos(a) * 0.38, 0.62), (0.22, 0.06, 0.32), red, (14, 0, math.degrees(a)), 0.03)
        box((math.sin(a) * 0.475, -math.cos(a) * 0.41, 0.49), (0.225, 0.065, 0.05), gold, (14, 0, math.degrees(a)), 0.015)
    shell(HEAD, 0.79, lambda _x, y, z: z - (0.4 - 0.36 * (y + 1) / 2), dark, 0.06, (1.02, 0.97, 0.97))
    for i in range(3):
        r = 0.84 + i * 0.09
        low = -0.08 - i * 0.17
        shell(HEAD, r, lambda x, y, z, low=low: min(z - low, low + 0.2 - z, y + 0.42), red if i % 2 == 0 else dark, 0.04, (1.03, 0.98, 0.98))
    box((0, -0.72, 2.46), (0.9, 0.2, 0.05), dark, (24, 0, 0), 0.02)
    for side in (-1, 1):
        points = [(side * 0.05, -0.74, 2.56), (side * 0.36, -0.76, 2.74), (side * 0.52, -0.74, 3.02), (side * 0.44, -0.7, 3.3)]
        tube(points, [0.075, 0.08, 0.06, 0.012], gold)
        box((side * 0.56, 0.0, 1.27), (0.32, 0.42, 0.3), red, (0, side * 22, 0), 0.05)
        box((side * 0.61, 0.0, 1.13), (0.33, 0.43, 0.06), gold, (0, side * 22, 0), 0.02)
    ball((0, -0.77, 2.58), (0.12, 0.05, 0.12), gold)
    hand = arm(-1, (-0.74, -0.08, 1.05), (-0.74, -0.38, 1.0), dark, skin("clara"), 0.13)
    blade(hand + Vector((-0.04, 0, 0.17)), 1.62, 0.055, "#e3e7ee", -8, -0.12)
    lathe([(0.02, -0.02), (0.13, -0.02), (0.13, 0.02), (0.02, 0.02)], gold, hand + Vector((-0.03, 0, 0.17)), (0, -8, 0), subsurf=0)
    tube([hand + Vector((0.05, 0, -0.3)), hand + Vector((-0.02, 0, 0.16))], 0.05, mat("#2f4c7a", 0.6))
    arm(1, (0.78, 0.02, 1.02), (0.5, -0.28, 0.86), dark, skin("clara"), 0.13)
    tube([(0.3, -0.38, 0.82), (0.66, 0.1, 0.72), (0.98, 0.56, 0.6)], [0.055, 0.055, 0.05], mat("#17131a", 0.25, coat=1))


def mago():
    robe, gold = mat("#4b2a86", 0.65), mat(GOLD, 0.25, 1)
    face("clara", brow="#e8e6ee", smile=0.8)
    lathe([(0.02, 0.0), (0.66, 0.0), (0.68, 0.06), (0.56, 0.45), (0.45, 0.85), (0.43, 1.15), (0.38, 1.36), (0.2, 1.5), (0.02, 1.5)], robe, squash=0.84)
    lathe([(0.6, 0.02), (0.7, 0.02), (0.68, 0.13), (0.6, 0.13)], gold, squash=0.84)
    belt("#e0a83c", "#7ef0dc", 0.86)
    white = "#efeef5"
    hair_cap(white, 0.4, -0.55)
    for x in (-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36):
        start, _ = on_face(x * 1.25, -0.38 + 0.12 * abs(x), 0.02)
        tube([start, Vector((x * 0.9, -0.66, 1.42)), Vector((x * 0.45, -0.6, 0.98 + abs(x) * 0.7))], [0.13, 0.13, 0.02], mat(white, 0.55))
    for side in (-1, 1):
        a, _ = on_face(side * 0.02, -0.2, 0.05)
        b, _ = on_face(side * 0.2, -0.25, 0.08)
        c, _ = on_face(side * 0.4, -0.36, 0.1)
        tube([a, b, c], [0.055, 0.07, 0.012], mat(white, 0.55))
    hat = mat("#3b1f70", 0.65)
    lathe([(0.02, -0.02), (1.02, -0.05), (1.08, -0.01), (1.02, 0.03), (0.72, 0.05), (0.02, 0.05)], hat, (0, 0, 2.46), (8, 0, 0))
    lathe([(0.66, 0), (0.7, 0.02), (0.69, 0.16), (0.64, 0.16)], gold, (0, 0.0, 2.48), (8, 0, 0))
    tube([(0, 0, 2.52), (0.01, 0.06, 2.85), (0.08, 0.12, 3.18), (0.3, 0.14, 3.42), (0.52, 0.1, 3.4)], [0.66, 0.46, 0.27, 0.14, 0.05], hat)
    for x, z, s in ((-0.28, 2.82, 0.07), (0.2, 2.98, 0.055), (0.02, 2.7, 0.045)):
        star = [(math.sin(i * math.pi / 5) * s * (1 if i % 2 == 0 else 0.45), math.cos(i * math.pi / 5) * s * (1 if i % 2 == 0 else 0.45)) for i in range(10)]
        plate(star, 0.02, mat("#ffd873", 0.3, glow=1.5), (x, -0.5 + (z - 2.7) * 0.62, z), (-24, 0, 0), 0.008)
    hand = arm(-1, (-0.74, -0.05, 1.12), (-0.82, -0.35, 1.12), robe, skin("clara"), 0.17)
    x, y = hand.x, hand.y
    tube([(x, y, 0.02), (x + 0.02, y, 0.9), (x - 0.02, y, 1.7), (x, y, 2.1)], [0.05, 0.055, 0.05, 0.06], mat(WOOD, 0.65))
    for i in range(4):
        a = i * math.pi / 2
        dx, dy = math.cos(a), math.sin(a)
        tube([(x, y, 2.05), (x + dx * 0.17, y + dy * 0.17, 2.2), (x + dx * 0.16, y + dy * 0.16, 2.42), (x + dx * 0.05, y + dy * 0.05, 2.52)], [0.05, 0.04, 0.03, 0.012], mat(WOOD, 0.65))
    ball((x, y, 2.32), 0.13, mat("#66f0dc", 0.15, glow=5))
    hand = arm(1, (0.74, -0.08, 1.06), (0.74, -0.42, 1.2), robe, skin("clara"), 0.17)
    for dx, dz, s in ((0, 0.28, 0.05), (0.14, 0.42, 0.03), (-0.12, 0.45, 0.025), (0.04, 0.6, 0.02)):
        ball(hand + Vector((dx, -0.05, dz)), s, mat("#66f0dc", 0.2, glow=6))


def arqueira():
    green, leather = mat("#2f6b3c", 0.7), mat("#7a4a28", 0.55)
    face("rosada", brow="#8f3d17", eyes="#1d3a24", lashes=True)
    hair_cap("#c4551c", 0.3)
    locks("#c4551c", [
        ([(-0.02, 0.6, 0.05), (-0.22, 0.42, 0.07), (-0.44, 0.2, 0.06), (-0.56, -0.05, 0.05)], 0.13),
        ([(0.02, 0.6, 0.05), (0.2, 0.44, 0.07), (0.42, 0.26, 0.06), (0.56, 0.02, 0.05)], 0.14),
    ])
    body(green, "#4a3a2a", "#5c3820")
    lathe([(0.3, 0.5), (0.54, 0.48), (0.46, 0.74), (0.4, 0.86)], green, squash=0.8)
    belt()
    shell(HEAD + Vector((0, 0.05, 0.02)), 0.86, lambda _x, y, z: max(min(y + 0.42 + 0.18 * z, 1), min(z - 0.62, 1)), green, 0.06, (1.02, 1.0, 1.04))
    tube([(0, 0.32, 2.88), (0, 0.72, 2.86), (0, 1.0, 2.62)], [0.22, 0.13, 0.02], green)
    lathe([(0.2, 1.3), (0.56, 1.24), (0.5, 1.4), (0.34, 1.54), (0.2, 1.56)], green, squash=0.85)
    ball((0, -0.44, 1.42), (0.08, 0.04, 0.08), mat(GOLD, 0.25, 1))
    for i in range(6):
        t = i / 5
        ball((0.44 - 0.03 * math.sin(t * 6), -0.4 - 0.06 * math.sin(t * 3), 1.62 - t * 0.62), (0.105 - 0.035 * t, 0.09, 0.1), mat("#c4551c", 0.42))
    ball((0.44, -0.42, 0.95), (0.07, 0.07, 0.05), mat(GOLD, 0.3, 1))
    hand = arm(-1, (-0.7, -0.1, 1.14), (-0.86, -0.36, 1.2), leather, skin("rosada"), 0.125)
    x, y, z = hand
    tube([(x + 0.34, y, z + 1.0), (x + 0.12, y, z + 0.82), (x - 0.06, y, z + 0.35), (x, y, z), (x - 0.06, y, z - 0.35), (x + 0.12, y, z - 0.82), (x + 0.34, y, z - 1.0)], [0.022, 0.04, 0.05, 0.055, 0.05, 0.04, 0.022], mat(WOOD, 0.4, coat=0.5))
    tube([(x + 0.34, y, z + 1.0), (x + 0.33, y, z - 1.0)], 0.008, mat("#f2ead8", 0.6), caps=False, bezier=False)
    tube([(0.34, 0.36, 0.85), (0.52, 0.42, 1.62)], [0.15, 0.17], leather)
    for i, dx in enumerate((-0.07, 0.03, 0.11)):
        top = Vector((0.6 + dx, 0.42, 2.0 + 0.06 * i))
        tube([(0.5 + dx, 0.42, 1.5), top], 0.016, mat("#d9c7a0", 0.6))
        box(top + Vector((0, 0, -0.08)), (0.1, 0.02, 0.17), mat("#e0a83c", 0.7), (0, 8, 0), 0.01)
    arm(1, (0.78, 0.0, 1.06), (0.5, -0.24, 0.84), leather, skin("rosada"), 0.125)


def astronauta():
    white, grey, amber = mat("#e9ebf0", 0.4, coat=0.3), mat("#4a4f5c", 0.5), mat("#ee8a2c", 0.45)
    face("escura", brow="#1c110b", lashes=True, open_mouth=True)
    hair_cap("#1c1210", 0.36)
    for side in (-1, 1):
        ball(HEAD + Vector((side * 0.42, 0.2, 0.52)), 0.23, mat("#1c1210", 0.8))
    body(white, "#e0e3ea", "#4a4f5c", stance=0.27)
    lathe([(0.3, 0.6), (0.47, 0.62), (0.52, 0.9), (0.5, 1.2), (0.4, 1.4), (0.2, 1.48)], white, squash=0.86)
    lathe([(0.3, 1.36), (0.56, 1.38), (0.6, 1.46), (0.54, 1.54), (0.3, 1.54)], amber)
    box((0, 0.5, 1.12), (0.86, 0.36, 0.86), mat("#c9ced8", 0.4), bevel=0.12)
    box((0, -0.46, 1.06), (0.46, 0.12, 0.28), grey, bevel=0.05)
    d_pad((-0.11, -0.53, 1.06), 0.075)
    for x, z, c in ((0.08, 1.1, "#e2552c"), (0.17, 1.06, "#5ad1c0"), (0.08, 1.02, "#f0c24a")):
        ball((x, -0.53, z), 0.032, mat(c, 0.3, glow=1.5))
    shell(HEAD + Vector((0, 0.03, 0.03)), 0.98, lambda x, y, z: max(y - 0.02, z - 0.72, abs(x) - 0.84), white, 0.06, (1.03, 0.98, 0.98))
    shell(HEAD + Vector((0, 0.0, 0.05)), 1.01, lambda _x, y, z: min(z - 0.66, 0.93 - z, 0.1 - y), mat("#ffb347", 0.08, 0.6, coat=1), 0.03, (1.03, 1, 1))
    for side in (-1, 1):
        lathe([(0.02, 0), (0.2, 0), (0.22, 0.05), (0.16, 0.1), (0.02, 0.1)], amber, HEAD + Vector((side * 1.0, 0.05, 0)), (0, side * 90, 0))
    tube([HEAD + Vector((0.72, 0.3, 0.7)), HEAD + Vector((0.8, 0.34, 1.12))], 0.02, grey)
    ball(HEAD + Vector((0.8, 0.34, 1.16)), 0.06, mat("#e2552c", 0.3, glow=2))
    arm(-1, (-0.84, -0.05, 1.3), (-0.98, -0.2, 1.72), white, amber, 0.17)
    for i in range(4):
        tube([(-1.07 + i * 0.06, -0.24, 1.8), (-1.13 + i * 0.09, -0.27, 1.95)], 0.045, amber)
    arm(1, (0.84, -0.05, 1.04), (0.6, -0.42, 0.88), white, amber, 0.17)
    for x in (-0.47, 0.47):
        lathe([(0.1, -0.03), (0.2, -0.03), (0.2, 0.03), (0.1, 0.03)], amber, (x * 1.45, -0.04, 1.2), (0, 60 if x > 0 else -60, 0), subsurf=0)


def pirata():
    coat, gold, hair = mat("#17415c", 0.6), mat(GOLD, 0.25, 1), "#2a1a12"
    face("media", brow=hair, patch=True)
    hair_cap(hair, 0.36, -0.75)
    body(mat("#efe6d2", 0.7), "#5b2b26", "#241812")
    for side in (-1, 1):
        tube([(side * 0.3, -0.22, 1.42), (side * 0.36, -0.3, 1.0), (side * 0.42, -0.28, 0.45)], [0.12, 0.13, 0.15], coat)
        for z in (1.2, 1.0, 0.8, 0.6):
            ball((side * 0.33, -0.44, z), 0.035, gold)
        ball((side * 0.48, 0, 1.33), (0.2, 0.22, 0.12), coat)
        for i in range(6):
            a = i * math.pi / 3
            tube([(side * 0.48, 0, 1.3), (side * 0.48 + math.cos(a) * 0.23, math.sin(a) * 0.23, 1.25)], 0.035, gold)
    cape("#17415c", 0.6, 1.1, 1.4, 0.2)
    belt("#8c2f22", GOLD, 0.82)
    for x in (-0.34, -0.2, -0.07, 0.07, 0.2, 0.34):
        start, _ = on_face(x * 1.35, -0.36 + 0.16 * abs(x), 0.02)
        tube([start, Vector((x * 1.05, -0.66, 1.56)), Vector((x * 0.7, -0.64, 1.3 + abs(x) * 0.5))], [0.12, 0.11, 0.02], mat(hair, 0.5))
    for side in (-1, 1):
        points = [on_face(side * x, z, o)[0] for x, z, o in ((0.02, -0.2, 0.05), (0.2, -0.21, 0.07), (0.36, -0.14, 0.1))]
        tube(points, [0.045, 0.055, 0.01], mat(hair, 0.5))
    spot, turn = on_face(0.255, -0.02, 0.0)
    ball(spot, (0.16, 0.045, 0.17), mat("#141014", 0.45), turn)
    tube([on_face(x, z, 0.02)[0] for x, z in ((0.3, 0.08), (0.05, 0.28), (-0.3, 0.42))], 0.018, mat("#141014", 0.5))
    hat = mat("#1a1518", 0.6)
    ball((0, 0.02, 2.62), (0.62, 0.58, 0.36), hat)
    for turn in (0, 125, 235):
        with Group("aba") as brim:
            points = [(-0.86, -0.28, 2.66), (-0.5, -0.66, 2.74), (0, -0.78, 2.9), (0.5, -0.66, 2.74), (0.86, -0.28, 2.66)]
            tube(points, [0.06, 0.17, 0.22, 0.17, 0.06], hat)
            tube([(x, y - 0.06 * (1 if abs(x) < 0.8 else 0), z + (0.2 if abs(x) < 0.1 else 0.15 if abs(x) < 0.6 else 0.05)) for x, y, z in points], 0.028, gold)
        brim.root.rotation_euler = (0, 0, math.radians(turn))
        if parent():
            brim.root.parent = parent().root
    skull = mat("#f1ece0", 0.5)
    ball((0, -1.0, 2.94), (0.12, 0.05, 0.11), skull)
    box((0, -1.0, 2.84), (0.12, 0.07, 0.08), skull, bevel=0.03)
    for side in (-1, 1):
        ball((side * 0.045, -1.045, 2.93), (0.03, 0.02, 0.034), hat)
    hand = arm(-1, (-0.76, -0.06, 1.08), (-0.82, -0.36, 1.05), coat, skin("media"), 0.15)
    blade(hand + Vector((0, 0, 0.12)), 1.25, 0.1, "#dfe4ea", -6, -0.3)
    tube([hand + Vector((0.17, -0.02, 0.12)), hand + Vector((0.22, -0.06, -0.04)), hand + Vector((0.05, -0.04, -0.2))], 0.035, gold)
    box(hand + Vector((0, 0, 0.13)), (0.36, 0.1, 0.06), gold, bevel=0.02)
    arm(1, (0.8, 0.0, 1.06), (0.56, -0.28, 0.86), coat, skin("media"), 0.15)


def parent():
    return Group.current


def ninja():
    cloth, red = mat("#262b40", 0.7), mat("#d23b2c", 0.6)
    face("clara", brow="#141220", eyes="#141220", lashes=True)
    body(cloth, "#262b40", "#1a1d2c")
    shell(HEAD, 0.75, lambda x, y, z: max(y - 0.0, 0.12 * 0 + (z - 0.4), -0.2 - z, abs(x) - 0.8), cloth, 0.055, (1.01, 0.96, 0.98))
    shell(HEAD, 0.78, lambda _x, _y, z: min(z - 0.3, 0.56 - z), red, 0.045, (1.02, 0.97, 0.98))
    plate([(-0.24, -0.075), (0.24, -0.075), (0.24, 0.075), (-0.24, 0.075)], 0.04, mat(STEEL, 0.25, 1), (0, -0.745, 2.42), (-24, 0, 0), 0.015)
    d_pad((0, -0.785, 2.43), 0.05, rot=(-24, 0, 0))
    ball((0.32, 0.72, 2.4), 0.12, red)
    tube([(0.3, 0.72, 2.42), (0.75, 0.8, 2.56), (1.05, 0.8, 2.36), (1.32, 0.8, 2.5)], [0.07, 0.12, 0.11, 0.02], red)
    tube([(0.3, 0.72, 2.36), (0.7, 0.8, 2.28), (0.98, 0.8, 2.06), (1.2, 0.8, 2.12)], [0.07, 0.11, 0.1, 0.02], red)
    for a, b in (((-0.34, 1.38), (0.3, 0.86)), ((0.34, 1.38), (-0.3, 0.86))):
        tube([(a[0], -0.24, a[1]), (0, -0.37, 1.12), (b[0], -0.28, b[1])], 0.045, red)
    belt("#d23b2c", STEEL, 0.8)
    lathe([(0.2, 1.38), (0.36, 1.42), (0.38, 1.52), (0.3, 1.6), (0.2, 1.6)], red)
    tube([(0.62, 0.42, 1.92), (0.0, 0.46, 1.1), (-0.4, 0.44, 0.6)], [0.06, 0.06, 0.05], mat("#15131c", 0.3, coat=0.8))
    tube([(0.92, 0.42, 2.3), (0.66, 0.42, 1.97)], 0.052, mat("#d23b2c", 0.6))
    lathe([(0.02, -0.02), (0.13, -0.02), (0.13, 0.02), (0.02, 0.02)], mat(GOLD, 0.25, 1), (0.65, 0.42, 1.95), (0, 38, 0), subsurf=0)
    hand = arm(-1, (-0.78, -0.12, 1.2), (-0.66, -0.5, 1.36), cloth, mat("#1a1d2c", 0.6), 0.125)
    kunai = [(0, 0.5), (0.1, 0.16), (0.03, 0.02), (-0.03, 0.02), (-0.1, 0.16)]
    plate(kunai, 0.03, mat(STEEL, 0.2, 1), hand + Vector((0, -0.05, 0.1)), (0, -18, 0), 0.012)
    tube([hand + Vector((0.08, -0.05, -0.2)), hand + Vector((0, -0.05, 0.12))], 0.032, mat("#15131c", 0.5))
    for turn in range(8):
        a, b = turn * math.pi / 4, (turn + 1) * math.pi / 4
        c = hand + Vector((0.11, -0.05, -0.28))
        tube([c + Vector((math.cos(a) * 0.07, 0, math.sin(a) * 0.07)), c + Vector((math.cos(b) * 0.07, 0, math.sin(b) * 0.07))], 0.018, mat(STEEL, 0.25, 1))
    hand = arm(1, (0.8, -0.04, 1.1), (0.72, -0.42, 1.0), cloth, mat("#1a1d2c", 0.6), 0.125)
    star = []
    for i in range(8):
        a, r = i * math.pi / 4, 0.27 if i % 2 == 0 else 0.085
        star.append((math.sin(a) * r, math.cos(a) * r))
    plate(star, 0.03, mat(STEEL, 0.2, 1), hand + Vector((0.08, -0.17, 0.05)), (0, 12, 10), 0.012)


def viking():
    beard, fur, leather = "#d98f2b", mat("#8a6a4a", 0.95), mat("#6b4226", 0.6)
    face("rosada", brow="#a8661a", open_mouth=True)
    hair_cap(beard, 0.4, -0.7)
    body(mat("#355a78", 0.7), "#4d3a2a", "#6b4a30")
    cape("#7a2a22", 0.62, 1.1, 1.38, 0.25)
    belt("#4a2d1a", GOLD, 0.8)
    for i in range(22):
        a = i / 22 * 2 * math.pi
        ball((math.cos(a) * 0.46, math.sin(a) * 0.36, 1.38 + 0.03 * math.sin(i * 2.4)), (0.15, 0.14, 0.13), fur)
    for x in (-0.44, -0.3, -0.16, 0.16, 0.3, 0.44):
        start, _ = on_face(x * 1.3, -0.4 + 0.42 * abs(x), 0.02)
        tube([start, Vector((x * 1.05, -0.66, 1.5)), Vector((x * 0.62, -0.68, 1.12 + abs(x) * 0.55))], [0.13, 0.13, 0.02], mat(beard, 0.5))
    for side in (-1, 1):
        for i in range(5):
            ball((side * 0.13, -0.72 + 0.01 * i, 1.55 - i * 0.12), (0.1 - 0.008 * i, 0.09, 0.085), mat(beard, 0.5))
        ball((side * 0.13, -0.7, 0.97), (0.06, 0.06, 0.05), mat(GOLD, 0.25, 1))
        points = [on_face(side * x, z, o)[0] for x, z, o in ((0.02, -0.18, 0.05), (0.2, -0.2, 0.08), (0.42, -0.3, 0.1))]
        tube(points, [0.055, 0.07, 0.012], mat(beard, 0.5))
    steel, gold = mat("#8d95a3", 0.32, 1), mat(GOLD, 0.25, 1)
    shell(HEAD, 0.78, lambda _x, _y, z: z - 0.32, steel, 0.06, (1.02, 0.97, 1.0))
    shell(HEAD, 0.81, lambda _x, _y, z: min(z - 0.3, 0.44 - z), gold, 0.05, (1.02, 0.97, 1.0))
    tube([(0, -0.7, 2.5), (0, -0.5, 2.76), (0, 0, 2.92), (0, 0.5, 2.76)], 0.045, gold)
    tube([(0, -0.76, 2.42), (0, -0.79, 2.12)], [0.06, 0.05], gold)
    for side in (-1, 1):
        lathe([(0.02, 0), (0.17, 0), (0.17, 0.08), (0.12, 0.1)], gold, (side * 0.7, 0, 2.5), (0, side * 62, 0))
        points = [(side * 0.72, 0, 2.52), (side * 1.0, -0.02, 2.62), (side * 1.14, -0.04, 2.9), (side * 1.06, -0.06, 3.2)]
        tube(points, [0.14, 0.12, 0.08, 0.012], mat("#f0e4c8", 0.4, coat=0.4))
    hand = arm(-1, (-0.74, -0.06, 1.1), (-0.86, -0.36, 1.05), mat("#355a78", 0.7), skin("rosada"), 0.155)
    x, y, z = hand
    tube([(x, y, 0.35), (x, y, 2.12)], 0.05, mat(WOOD, 0.6))
    for side in (-1, 1):
        head = [(0.04, 0.1), (0.2, 0.16), (0.34, 0.3), (0.42, 0.12), (0.44, -0.05), (0.38, -0.24), (0.28, -0.36), (0.18, -0.16), (0.04, -0.1)]
        head = [(side * a * 0.95, b) for a, b in head]
        plate(head if side == 1 else head[::-1], 0.04, steel, (x, y, 1.88), (0, 0, 0), 0.02)
    lathe([(0.02, -0.14), (0.085, -0.14), (0.085, 0.14), (0.02, 0.14)], gold, (x, y, 1.88), subsurf=0)
    arm(1, (0.8, 0.0, 1.06), (0.52, -0.3, 0.86), mat("#355a78", 0.7), skin("rosada"), 0.155)
    for side in (-1, 1):
        lathe([(0.1, -0.05), (0.18, -0.05), (0.18, 0.05), (0.1, 0.05)], leather, (side * 0.79, -0.18, 1.07), (60, 0, 0), subsurf=0)


HEROES = [cavaleiro, samurai, mago, arqueira, astronauta, pirata, ninja, viking]

if __name__ == "__main__":
    out = Path(sys.argv[1])
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 640
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    chosen = sys.argv[4:]
    for hero in HEROES:
        if chosen and hero.__name__ not in chosen:
            continue
        reset()
        with Group(hero.__name__) as figure:
            hero()
        figure.place(turn=9)
        area((-3.4, -4.6, 5.2), (0, 0, 1.6), 3.2, 520, "#fff1dc")
        area((4.2, -3.2, 2.4), (0, 0, 1.4), 3.5, 260, "#c9d6ff")
        area((2.6, 3.4, 4.2), (0, 0, 2.0), 1.6, 760, "#ffb04a")
        area((-3.2, 3.0, 2.6), (0, 0, 1.5), 1.6, 520, "#ffd9a0")
        camera((0.0, -13.2, 2.75), (0.0, 0, 1.66), 118)
        render(str(out / f"{hero.__name__}.png"), width, round(width * 1.25), samples)
