"""Mascotes do ADR-097: um companheiro em miniatura ao lado do personagem. Ficam na própria camada, com
uma sombra pequena de quem flutua; a cor escolhida pinta o corpo.
"""

import math

from base import *  # noqa: F403
from herois import GOLD
from lendas import disc, feathers, glow, spike  # noqa: F401
from luzes import lampada

PETS = ("dragao", "coruja", "fenix", "robo", "gato", "lobo", "morcego", "caranguejo", "raposa", "corvo")
INK = "#17100c"


def spot(pose):
    """Ao lado do ombro direito em pé; no sofá, do lado de fora de cada um."""
    return Vector({"pe": (1.05, -0.3, 1.72), "esq": (-1.12, -0.35, 2.0), "dir": (1.12, -0.35, 2.0)}[pose])


def eyes(at, gap, size, color=INK, y=-0.2):
    for side in (-1, 1):
        ball(at + Vector((side * gap, y, 0)), (size, size * 0.5, size * 1.25), mat(color, 0.08, coat=1))
        ball(at + Vector((side * gap + size * 0.3, y - size * 0.5, size * 0.5)), (size * 0.32, size * 0.15, size * 0.38), mat("#ffffff", 0.3, glow=0.8))


def bat_wing(root, side, size, material, lift=0.3):
    outline = [(0, 0), (0.5, 0.55 + lift), (1.0, 0.5), (0.86, 0.16), (0.68, 0.2), (0.56, -0.08), (0.36, 0.04), (0.16, -0.18)]
    outline = [(side * a * size, b * size) for a, b in outline]
    plate(outline if side == -1 else outline[::-1], 0.02, material, root, (0, 0, side * -14), 0.008)


def pet(P, kind, pose):
    c, gold = P.tint(0.4, coat=0.5), mat(GOLD, 0.25, 0.8)
    o = spot(pose)
    if kind == "dragao":
        cream = mat("#f6e3b8", 0.6)
        ball(o, (0.2, 0.18, 0.22), c)
        ball(o + Vector((0, -0.08, -0.02)), (0.13, 0.12, 0.17), cream)
        head = o + Vector((0, -0.06, 0.29))
        ball(head, (0.2, 0.18, 0.17), c)
        ball(head + Vector((0, -0.15, -0.05)), (0.13, 0.1, 0.08), c)
        eyes(head + Vector((0, 0, 0.02)), 0.1, 0.045, y=-0.16)
        for side in (-1, 1):
            ball(head + Vector((side * 0.045, -0.245, -0.03)), 0.014, mat("#2a1416", 0.5))
            spike(head + Vector((side * 0.1, 0.02, 0.13)), head + Vector((side * 0.17, 0.09, 0.32)), 0.045, cream)
            bat_wing(o + Vector((side * 0.13, 0.12, 0.08)), side, 0.36, P.tint(0.55))
            ball(o + Vector((side * 0.12, -0.08, -0.2)), (0.07, 0.1, 0.06), c)
            ball(o + Vector((side * 0.17, -0.15, -0.02)), (0.045, 0.07, 0.045), c)
        tube([o + Vector((0.05, 0.1, -0.15)), o + Vector((0.26, 0.14, -0.24)), o + Vector((0.36, 0.1, -0.08))], [0.1, 0.065, 0.02], c)
        spike(o + Vector((0.35, 0.1, -0.1)), o + Vector((0.41, 0.08, 0.07)), 0.05, cream)
        flame = head + Vector((-0.02, -0.3, -0.06))
        ball(flame, (0.045, 0.05, 0.045), glow("#ff9a2e", 5))
        lampada(flame + Vector((0, -0.03, 0)), 0.03, "#ff8a2a", 1)
    elif kind == "coruja":
        brass = mat("#d08a3e", 0.28, 0.75)
        ball(o, (0.21, 0.18, 0.25), c)
        ball(o + Vector((0, -0.09, -0.04)), (0.14, 0.11, 0.17), mat("#efe0c0", 0.5))
        head = o + Vector((0, -0.03, 0.27))
        ball(head, (0.23, 0.19, 0.18), c)
        for side in (-1, 1):
            ring = head + Vector((side * 0.095, -0.17, 0.02))
            disc(ring + Vector((0, 0.04, 0)), 0.1, brass, 0.05)
            disc(ring + Vector((0, -0.005, 0)), 0.072, glow("#ffc85a", 2.4), 0.02)
            ball(ring + Vector((0, -0.03, 0)), (0.032, 0.02, 0.036), mat(INK, 0.1, coat=1))
            lampada(ring + Vector((side * 0.03, -0.04, 0.03)), 0.014, "#fff0c0", 1 if side < 0 else 2)
            spike(head + Vector((side * 0.13, 0, 0.12)), head + Vector((side * 0.22, 0.02, 0.28)), 0.05, brass)
            for i in range(4):
                tube([o + Vector((side * 0.17, 0.03, 0.1)), o + Vector((side * (0.36 - i * 0.02), 0.06, 0.12 - i * 0.12))], [0.05, 0.035], c if i % 2 else brass)
            tube([o + Vector((side * 0.07, -0.08, -0.22)), o + Vector((side * 0.08, -0.14, -0.3))], 0.025, brass)
        spike(head + Vector((0, -0.18, -0.04)), head + Vector((0, -0.25, -0.11)), 0.035, gold)
        teeth = []
        for i in range(32):
            r = 0.075 if i % 4 < 2 else 0.055
            teeth.append((math.sin(i / 16 * math.pi) * r, math.cos(i / 16 * math.pi) * r))
        plate(teeth, 0.03, brass, o + Vector((0, -0.2, -0.02)), bevel=0.006)
        tube([o + Vector((0, 0.17, 0)), o + Vector((0, 0.26, 0))], 0.025, brass)
        for a in (0, 90):
            box(o + Vector((0, 0.27, 0)), (0.05, 0.03, 0.17), brass, (0, 45 + a, 0), 0.015)
    elif kind == "fenix":
        hot, fire = mat("#ffd23a", 0.5, glow=0.5), mat("#ff7a2a", 0.5, glow=0.4)
        ball(o, (0.17, 0.17, 0.2), c)
        ball(o + Vector((0, -0.09, -0.02)), (0.11, 0.09, 0.14), hot)
        head = o + Vector((0, -0.06, 0.25))
        ball(head, (0.15, 0.14, 0.14), c)
        eyes(head + Vector((0, 0, 0.02)), 0.07, 0.034, y=-0.125)
        spike(head + Vector((0, -0.12, -0.02)), head + Vector((0, -0.23, -0.05)), 0.04, gold)
        for i in range(3):
            spike(head + Vector(((i - 1) * 0.04, 0.02, 0.1)), head + Vector(((i - 1) * 0.12, 0.08, 0.32 - abs(i - 1) * 0.05)), 0.04, (fire, hot, fire)[i])
        for side in (-1, 1):
            for i in range(5):
                a = math.radians(68 - i * 24)
                tip = o + Vector((side * (0.12 + math.cos(a) * 0.36), 0.1, 0.06 + math.sin(a) * 0.36))
                root = o + Vector((side * 0.1, 0.08, 0.06))
                tube([root, root.lerp(tip, 0.6), tip], [0.045, 0.055, 0.006], c if i % 2 == 0 else fire)
        for i in range(5):
            u = (i - 2) / 2
            tube([o + Vector((u * 0.04, 0.08, -0.14)), o + Vector((u * 0.13, 0.1, -0.34)), o + Vector((u * 0.26, 0.08, -0.52 + abs(u) * 0.08))], [0.05, 0.055, 0.006], (fire, c, hot, c, fire)[i])
        for i, (dx, dz) in enumerate(((-0.3, 0.34), (0.3, 0.32), (0.0, -0.42))):
            lampada(o + Vector((dx, 0.02, dz)), 0.022, "#ffb03a", 1 + i % 2)
    elif kind == "robo":
        light, joint = mat("#e8ebf2", 0.25, 0.2, coat=0.8), mat("#3a3d4a", 0.35, 0.8)
        box(o + Vector((0, 0, 0.1)), (0.5, 0.4, 0.38), c, bevel=0.12)
        box(o + Vector((0, -0.18, 0.11)), (0.38, 0.07, 0.25), mat("#0a141d", 0.06, coat=1), bevel=0.03)
        for side in (-1, 1):
            tube([o + Vector((side * 0.085 + dx, -0.222, 0.12 + dz)) for dx, dz in ((-0.04, -0.015), (0, 0.03), (0.04, -0.015))], 0.014, glow("#29f0d0", 5), bezier=False)
            lampada(o + Vector((side * 0.085, -0.235, 0.135)), 0.014, "#29f0d0", 1)
            disc(o + Vector((side * 0.25, 0, 0.1)), 0.09, joint, 0.04, (0, side * 90, 0))
            tube([o + Vector((side * 0.24, 0, -0.06)), o + Vector((side * 0.34, -0.05, -0.14)), o + Vector((side * 0.3, -0.16, -0.2))], [0.03, 0.028, 0.04], light)
        lathe([(0.02, -0.16), (0.07, -0.16), (0.15, -0.06), (0.02, -0.06)], joint, o)
        tube([o + Vector((0, 0, -0.16)), o + Vector((0, 0, -0.36))], [0.055, 0.004], glow("#ff9a4a", 5))
        lampada(o + Vector((0, -0.04, -0.21)), 0.03, "#ffa24a", 2)
        tube([o + Vector((0.08, 0, 0.27)), o + Vector((0.11, 0, 0.42))], 0.014, joint)
        ball(o + Vector((0.11, 0, 0.44)), 0.035, glow("#ff5a4a", 3))
    elif kind == "gato":
        # gatinho pirata num barrilzinho voador
        cream, wood = mat("#fbf1de", 0.7), mat("#8a5a34", 0.55)
        lathe([(0.02, -0.3), (0.15, -0.3), (0.2, -0.14), (0.18, 0.02), (0.13, 0.02), (0.02, -0.02)], wood, o, squash=0.9)
        for h in (-0.24, -0.04):
            lathe([(0.1, h), (0.2, h), (0.2, h + 0.03), (0.1, h + 0.03)], gold, o, squash=0.9, subsurf=0)
        for side in (-1, 1):
            for i in range(3):
                a = math.radians(40 - i * 32)
                root = o + Vector((side * 0.16, 0.05, -0.12))
                tube([root, root + Vector((side * math.cos(a) * 0.27, 0.04, math.sin(a) * 0.27))], [0.035, 0.045], cream)
        head = o + Vector((0, -0.03, 0.19))
        ball(head, (0.22, 0.18, 0.18), c)
        for side in (-1, 1):
            spike(head + Vector((side * 0.13, 0, 0.09)), head + Vector((side * 0.2, 0, 0.27)), 0.08, c)
            ball(head + Vector((side * 0.045, -0.165, -0.06)), (0.06, 0.045, 0.045), cream)
            ball(o + Vector((side * 0.12, -0.15, 0.02)), (0.055, 0.06, 0.045), cream)
            for dz in (0.0, -0.035):
                tube([head + Vector((side * 0.11, -0.17, -0.055 + dz)), head + Vector((side * 0.25, -0.15, -0.05 + dz * 1.8))], 0.005, cream)
        ball(head + Vector((0, -0.21, -0.035)), (0.02, 0.014, 0.016), mat("#e8765e", 0.4))
        ball(head + Vector((-0.09, -0.155, 0.03)), (0.04, 0.02, 0.05), mat(INK, 0.08, coat=1))
        ball(head + Vector((-0.077, -0.175, 0.05)), 0.013, mat("#ffffff", 0.3, glow=0.8))
        disc(head + Vector((0.09, -0.135, 0.03)), 0.06, mat("#17131c", 0.4), 0.04)
        tube([head + Vector((-0.17, -0.09, 0.1)), head + Vector((0.09, -0.17, 0.05)), head + Vector((0.2, -0.07, 0.0))], 0.012, mat("#17131c", 0.4))
        brim = [(-0.24, 0), (-0.13, 0.14), (0, 0.1), (0.13, 0.14), (0.24, 0), (0, -0.05)]
        plate(brim[::-1], 0.09, mat("#2a2030", 0.6), head + Vector((0, -0.05, 0.15)), (-8, 0, 0), 0.02)
        ball(head + Vector((0, -0.13, 0.19)), (0.035, 0.02, 0.035), mat("#fbf1de", 0.4))
    elif kind == "lobo":
        pale = mat("#f2eadb", 0.9)
        cloud = mat("#dfe8ff", 0.9, glow=0.15)
        for dx, dz, r in ((-0.2, -0.27, 0.11), (0, -0.3, 0.14), (0.2, -0.27, 0.11), (-0.09, -0.22, 0.11), (0.11, -0.22, 0.11)):
            ball(o + Vector((dx, 0, dz)), (r, r * 0.8, r * 0.75), cloud)
        fur = P.tint(0.85)
        ball(o + Vector((0, 0.02, -0.06)), (0.17, 0.17, 0.2), fur)
        ball(o + Vector((0, -0.1, -0.04)), (0.11, 0.09, 0.14), pale)
        head = o + Vector((0, -0.05, 0.2))
        ball(head, (0.21, 0.18, 0.17), fur)
        ball(head + Vector((0, -0.15, -0.055)), (0.1, 0.1, 0.07), pale)
        ball(head + Vector((0, -0.25, -0.03)), (0.032, 0.025, 0.025), mat(INK, 0.1, coat=1))
        eyes(head + Vector((0, 0, 0.03)), 0.09, 0.038, y=-0.155)
        for side in (-1, 1):
            spike(head + Vector((side * 0.12, 0.01, 0.1)), head + Vector((side * 0.17, 0.01, 0.31)), 0.08, fur)
            spike(head + Vector((side * 0.12, -0.05, 0.11)), head + Vector((side * 0.16, -0.045, 0.25)), 0.045, mat("#d99a86", 0.8))
            spike(head + Vector((side * 0.17, -0.05, -0.05)), head + Vector((side * 0.29, -0.06, -0.13)), 0.07, pale)
            ball(o + Vector((side * 0.08, -0.15, -0.2)), (0.055, 0.075, 0.05), pale)
        tube([o + Vector((0.12, 0.1, -0.16)), o + Vector((0.32, 0.12, -0.06)), o + Vector((0.32, 0.1, 0.16))], [0.06, 0.1, 0.015], fur)
    elif kind == "morcego":
        fur = P.tint(0.8)
        ball(o + Vector((0, 0, 0.02)), (0.22, 0.2, 0.21), fur)
        ball(o + Vector((0, -0.1, -0.04)), (0.13, 0.11, 0.12), mat("#e6d8e8", 0.85))
        eyes(o + Vector((0, 0, 0.07)), 0.085, 0.045, y=-0.17)
        for side in (-1, 1):
            spike(o + Vector((side * 0.12, 0, 0.16)), o + Vector((side * 0.19, 0.0, 0.42)), 0.085, fur)
            spike(o + Vector((side * 0.12, -0.05, 0.18)), o + Vector((side * 0.175, -0.045, 0.35)), 0.048, mat("#e08aa6", 0.7))
            bat_wing(o + Vector((side * 0.16, 0.06, 0.02)), side, 0.38, P.tint(0.6), 0.1)
            spike(o + Vector((side * 0.035, -0.205, -0.02)), o + Vector((side * 0.035, -0.215, -0.075)), 0.016, mat("#fffdf6", 0.2))
            ball(o + Vector((side * 0.07, -0.06, -0.2)), (0.04, 0.05, 0.03), fur)
        tube([o + Vector((a, -0.2, b)) for a, b in ((-0.05, -0.01), (0, -0.025), (0.05, -0.01))], 0.009, mat("#3c0f2d", 0.5))
    elif kind == "caranguejo":  # carrega uma lanterna do fundo do mar no casco
        pale, brass = mat("#ffe9d2", 0.5), mat("#d9a14a", 0.25, 0.9)
        ball(o + Vector((0, 0, -0.08)), (0.27, 0.2, 0.16), c)
        ball(o + Vector((0, -0.08, -0.13)), (0.2, 0.13, 0.1), pale)
        for side in (-1, 1):
            tube([o + Vector((side * 0.08, -0.06, 0.04)), o + Vector((side * 0.1, -0.1, 0.15))], 0.022, c)
            ball(o + Vector((side * 0.1, -0.12, 0.17)), (0.052, 0.045, 0.055), mat(INK, 0.08, coat=1))
            ball(o + Vector((side * 0.1 + 0.015, -0.16, 0.19)), 0.015, mat("#ffffff", 0.3, glow=0.8))
            for i in range(3):
                a = o + Vector((side * 0.2, -0.02 + i * 0.05, -0.16))
                tube([a, a + Vector((side * 0.15, 0, 0.0)), a + Vector((side * 0.2, 0, -0.13))], [0.035, 0.03, 0.01], c)
            claw = o + Vector((side * 0.36, -0.14, 0.03))
            tube([o + Vector((side * 0.22, -0.08, -0.06)), claw], [0.05, 0.05], c)
            for turn in (24, -26):
                spike(claw, claw + Vector((side * 0.07 + 0.09 * math.sin(math.radians(turn)), -0.03, 0.18)), 0.062, c)
        tube([o + Vector((-0.045, -0.2, -0.08)), o + Vector((0, -0.21, -0.1)), o + Vector((0.045, -0.2, -0.08))], 0.01, mat("#5c1a17", 0.5))
        top = o + Vector((0, 0.06, 0.24))
        for dz, r in ((-0.13, 0.13), (0.13, 0.1)):
            lathe([(0.02, -0.02), (r, -0.02), (r * 0.8, 0.03), (0.02, 0.035)], brass, top + Vector((0, 0, dz)), subsurf=0)
        lathe([(0.02, -0.11), (0.085, -0.11), (0.1, 0), (0.08, 0.11), (0.02, 0.11)], glow("#4fe6d8", 5), top)
        for a in (0.6, 2.1, 3.7, 5.2):
            tube([top + Vector((math.cos(a) * 0.11, math.sin(a) * 0.11, -0.12)), top + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.13))], 0.011, brass, bezier=False)
        lampada(top + Vector((0, -0.11, 0)), 0.03, "#8ff5ea", 1)
    elif kind == "raposa":  # a ponta da cauda é uma brasa
        cream, dark = mat("#ffeedb", 0.85), mat("#3a221c", 0.8)
        ball(o + Vector((0, 0.02, -0.08)), (0.16, 0.16, 0.19), c)
        ball(o + Vector((0, -0.09, -0.06)), (0.1, 0.08, 0.13), cream)
        head = o + Vector((0, -0.05, 0.18))
        ball(head, (0.21, 0.17, 0.16), c)
        for side in (-1, 1):
            ball(head + Vector((side * 0.11, -0.1, -0.05)), (0.09, 0.08, 0.075), cream)
            spike(head + Vector((side * 0.12, 0, 0.08)), head + Vector((side * 0.2, 0, 0.32)), 0.085, c)
            spike(head + Vector((side * 0.185, 0, 0.26)), head + Vector((side * 0.203, 0, 0.335)), 0.03, dark)
            spike(head + Vector((side * 0.12, -0.05, 0.1)), head + Vector((side * 0.18, -0.04, 0.26)), 0.045, cream)
            ball(o + Vector((side * 0.075, -0.13, -0.24)), (0.05, 0.07, 0.045), dark)
        ball(head + Vector((0, -0.17, -0.055)), (0.065, 0.1, 0.05), cream)
        ball(head + Vector((0, -0.26, -0.04)), 0.026, mat(INK, 0.1, coat=1))
        eyes(head + Vector((0, 0, 0.03)), 0.09, 0.036, y=-0.15)
        tail = [o + Vector(p) for p in ((0.1, 0.12, -0.2), (0.34, 0.14, -0.22), (0.42, 0.12, 0.04), (0.33, 0.1, 0.24))]
        tube(tail, [0.05, 0.11, 0.13, 0.05], c)
        for dx, h, k in ((0, 0.24, "#ff7a2a"), (-0.06, 0.16, "#ffb03a"), (0.06, 0.17, "#ffd25a")):
            tube([tail[3] + Vector((dx * 0.4, 0, -0.04)), tail[3] + Vector((dx * 1.3, -0.01, h * 0.45)), tail[3] + Vector((dx * 0.7, 0, h))], [0.075, 0.06, 0.004], glow(k, 5))
        lampada(tail[3] + Vector((0, -0.07, 0.06)), 0.028, "#ffb35a", 1)
    elif kind == "corvo":  # penas da noite e o anel do eclipse no peito
        ball(o, (0.18, 0.17, 0.22), c)
        head = o + Vector((0, -0.05, 0.25))
        ball(head, (0.17, 0.155, 0.155), c)
        tube([head + Vector((0, -0.12, 0.0)), head + Vector((0, -0.25, -0.02)), head + Vector((0, -0.31, -0.08))], [0.06, 0.045, 0.006], mat("#3a3440", 0.3, coat=0.8))
        for side in (-1, 1):
            ball(head + Vector((side * 0.085, -0.125, 0.035)), (0.042, 0.03, 0.046), glow("#ffb02e", 5))
            ball(head + Vector((side * 0.085, -0.155, 0.035)), (0.014, 0.01, 0.03), mat(INK, 0.2))
            for i in range(5):
                a = math.radians(50 - i * 27)
                root = o + Vector((side * 0.13, 0.06, 0.07))
                tip = root + Vector((side * math.cos(a) * 0.38, 0.05, math.sin(a) * 0.38))
                tube([root, root.lerp(tip, 0.6), tip], [0.05, 0.06, 0.006], c)
            tube([o + Vector((side * 0.06, -0.05, -0.2)), o + Vector((side * 0.07, -0.1, -0.3))], 0.018, mat("#3a3440", 0.4))
        for i in range(3):
            spike(head + Vector((0, 0.02 + i * 0.05, 0.12 - i * 0.02)), head + Vector(((i - 1) * 0.06, 0.14 + i * 0.05, 0.27 - i * 0.05)), 0.04, c)
        for i in range(3):
            u = i - 1
            tube([o + Vector((u * 0.05, 0.1, -0.16)), o + Vector((u * 0.12, 0.13, -0.4))], [0.05, 0.02], c)
        ring = [o + Vector((math.sin(i * math.pi / 12) * 0.085, -0.175 + abs(math.cos(i * math.pi / 12)) * 0.012, 0.0 + math.cos(i * math.pi / 12) * 0.085)) for i in range(25)]
        tube(ring, 0.014, glow("#ffd58a", 5), bezier=False)
        lampada(o + Vector((0, -0.19, 0.0)), 0.02, "#ffd58a", 1)
