"""Skins do ADR-097: três lendárias (Crepúsculo, Valquíria, Cometa) e as criaturas (vampiro, lobisomem,
robô e ciborgue). Personagens nossos; mesma divisão de `skins.py`: roupa, o que vai nas mãos e a cabeça.
"""

import math

from base import *  # noqa: F403
from herois import GOLD, STEEL, blade, d_pad
from luzes import lampada

LENDAS = ("crepusculo", "valquiria", "cometa", "vampiro", "lobisomem", "robo", "ciborgue")
VIOLET, STAR, NEON, RUBY = "#a06bff", "#7fdcff", "#29f0d0", "#ff2b45"


def glow(color, power=4):
    return mat(color, 0.35, glow=power * 0.32)  # mais que isso estoura para o branco


def spike(base, tip, width, material):
    base, tip = Vector(base), Vector(tip)
    tube([base, base.lerp(tip, 0.55), tip], [width, width * 0.8, 0.004], material, bezier=False)


def hoop(z, inner, outer, height, material, squash=0.82, loc=(0, 0, 0), rot=(0, 0, 0)):
    lathe([(inner, z), (outer, z), (outer, z + height), (inner, z + height)], material, loc, rot, squash=squash, subsurf=0)


def disc(loc, radius, material, depth=0.03, rot=(90, 0, 0)):
    lathe([(0.004, 0), (radius, 0), (radius, depth), (0.004, depth)], material, loc, rot, subsurf=0)


def feathers(side, material, rows=((9, 1.2, 1.55), (7, 0.92, 1.46), (5, 0.66, 1.38)), y=0.42):
    for row, (count, reach, z0) in enumerate(rows):
        for i in range(count):
            t = i / (count - 1)
            a = math.radians(72 - 104 * t)
            tip = Vector((side * (0.3 + math.cos(a) * reach), y - row * 0.05, z0 + math.sin(a) * reach * 0.9))
            base = Vector((side * (0.2 + 0.1 * (1 - t)), y - row * 0.05, z0 - 0.06 * t))
            tube([base, base.lerp(tip, 0.6), tip], [0.08, 0.115 - row * 0.012, 0.025], material)


def fur_ring(center, rx, ry, count, size, material, wave=0.03):
    for i in range(count):
        a = i / count * 2 * math.pi
        p = Vector(center) + Vector((math.cos(a) * rx, math.sin(a) * ry, wave * math.sin(i * 2.4)))
        ball(p, (size, size, size * 0.9), material)
        spike(p, p + Vector((math.cos(a) * size * 0.9, math.sin(a) * size * 0.9, -size * 1.5)), size * 0.62, material)


def ragged_cape(material, width=0.78, length=1.3, top=1.46, y=0.36):
    """Capa rasgada: a barra termina em pontas de tamanhos diferentes."""
    low = []
    teeth = 11
    for i in range(teeth * 2 + 1):
        u = i / (teeth * 2) * 2 - 1
        drop = 0.0 if i % 2 else 0.1 + 0.16 * abs(math.sin(i * 1.9))
        low.append((u * width * 1.12, top - length + drop))
    outline = [(-width * 0.55, top), (width * 0.55, top), *reversed(low)]
    plate(outline, 0.035, material, (0, y, 0), (-7, 0, 0), 0.012)
    for u in (-0.6, -0.2, 0.2, 0.6):
        tube([(u * width * 0.6, y - 0.02, top - 0.04), (u * width * 0.95, y + 0.0, top - length * 0.82)], [0.03, 0.055], material)


def outfit(P, kind, pose):
    c, gold, steel = P.tint(0.6), mat(GOLD, 0.22, 1), mat(STEEL, 0.25, 1)
    dark = mat("#17171f", 0.45, coat=0.4)
    gloves = None
    standing = pose == "pe"
    if kind == "crepusculo":
        iron, edge, rune = mat("#6d7186", 0.38, 0.55, coat=0.5), mat("#c08a4a", 0.25, 1), glow(VIOLET, 5)
        P.torso(iron, mat("#3f4252", 0.5, 0.4), mat("#565a6e", 0.38, 0.55, coat=0.4), pose, 0.02)
        if standing:
            ragged_cape(P.tint(0.8))
        for k, (z, r) in enumerate(((0.9, 0.44), (1.02, 0.45))):  # placas do ventre
            hoop(z, 0.3, r + 0.02, 0.09, iron)
            hoop(z - 0.012, 0.3, r + 0.03, 0.022, edge)
        plate([(0, 0.22), (0.2, 0.16), (0.27, 0.0), (0.13, -0.17), (0, -0.24), (-0.13, -0.17), (-0.27, 0.0), (-0.2, 0.16)], 0.06, iron, (0, -0.37, 1.24), (-8, 0, 0), 0.03)
        # sol se pondo no peito, a marca do Crepúsculo
        tube([(math.sin(a) * 0.12, -0.43, 1.2 + math.cos(a) * 0.12) for a in [math.radians(-90 + i * 15) for i in range(13)]], 0.02, rune, bezier=False)
        tube([(-0.2, -0.425, 1.19), (0.2, -0.425, 1.19)], 0.016, edge, bezier=False)
        lampada((0, -0.44, 1.245), 0.045, VIOLET, 1)
        for i in range(7):  # saia de placas com barra dourada
            a = math.radians(-75 + i * 25)
            p = Vector((math.sin(a) * 0.5, -math.cos(a) * 0.43, 0.6))
            box(p, (0.21, 0.06, 0.34), iron, (13, 0, math.degrees(a)), 0.03)
            box(p + Vector((math.sin(a) * 0.035, -math.cos(a) * 0.035, -0.15)), (0.215, 0.066, 0.045), edge, (13, 0, math.degrees(a)), 0.012)
        for x in (-0.13, 0.13):
            plate([(-0.1, 0.2), (0.1, 0.2), (0.1, -0.16), (0.03, -0.24), (0, -0.14), (-0.05, -0.26), (-0.1, -0.16)], 0.03, c, (x * 0.7, -0.5, 0.58), (10, 0, 0), 0.01)
        belt("#1d1a20", "#c08a4a", 0.82)
        for side in (-1, 1):
            for k in range(3):
                ball((side * (0.47 + k * 0.055), 0, 1.4 - k * 0.11), (0.26 - k * 0.025, 0.27 - k * 0.015, 0.11), iron)
                tube([(side * (0.47 + k * 0.055) + math.sin(a) * (0.255 - k * 0.025) * 1.0, -math.cos(a) * (0.262 - k * 0.015), 1.385 - k * 0.11) for a in [math.radians(-80 + i * 16) for i in range(11)]], 0.018, edge, bezier=False)
            spike((side * 0.52, 0.02, 1.47), (side * 0.74, 0.08, 1.86), 0.085, iron)
            spike((side * 0.64, 0.02, 1.42), (side * 0.9, 0.08, 1.66), 0.065, iron)
        P.sleeves(iron, pose)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(elbow), 0.155, iron)
            mid = Vector(elbow).lerp(Vector(hand), 0.55)
            ball(mid, 0.15, mat("#565a6e", 0.38, 0.55, coat=0.4))
            ball(mid + Vector((0, -0.12, 0.02)), (0.035, 0.03, 0.06), rune)
        gloves = mat("#4b4e61", 0.4, 0.5)
    elif kind == "valquiria":
        white, sky = mat("#f6f1e4", 0.7), glow("#ffe7a0", 2.2)
        P.torso(gold, mat("#e9e2d2", 0.7), gold, pose)
        for side in (-1, 1):
            feathers(side, mat("#fbf7ee", 0.65))
            for i in range(4):  # pontas douradas da asa
                a = math.radians(72 - 34 * i)
                tip = Vector((side * (0.3 + math.cos(a) * 1.2), 0.41, 1.55 + math.sin(a) * 1.2 * 0.9))
                ball(tip * 0.965 + Vector((0, 0.01, 0.05)), (0.045, 0.03, 0.06), gold)
        lathe([(0.3, 0.5), (0.56, 0.42), (0.48, 0.74), (0.4, 0.86)], c, squash=0.8)
        lathe([(0.48, 0.42), (0.585, 0.42), (0.57, 0.5), (0.48, 0.5)], gold, squash=0.8, subsurf=0)
        for i in range(5):
            a = math.radians(-60 + i * 30)
            p = Vector((math.sin(a) * 0.49, -math.cos(a) * 0.42, 0.62))
            plate([(-0.09, 0.15), (0.09, 0.15), (0.1, -0.06), (0, -0.19), (-0.1, -0.06)], 0.04, gold, p, (12, 0, math.degrees(a)), 0.02)
            ball(p + Vector((math.sin(a) * 0.03, -math.cos(a) * 0.03, 0.02)), (0.03, 0.025, 0.045), mat("#5fc8ff", 0.05, coat=1, glow=0.8))
        for side in (-1, 1):  # couraça em penas
            for r in range(3):
                for i in range(3 - r):
                    ball((side * (0.07 + i * 0.12), -0.375 + i * 0.03, 1.3 - r * 0.1), (0.085, 0.045, 0.085), gold)
            for k in range(3):
                ball((side * (0.46 + k * 0.06), 0, 1.4 - k * 0.09), (0.23 - k * 0.02, 0.24, 0.085), gold if k != 1 else white)
            spike((side * 0.5, 0, 1.45), (side * 0.82, 0.1, 1.72), 0.07, mat("#fbf7ee", 0.6))
        disc((0, -0.4, 1.14), 0.085, gold, 0.04)
        lampada((0, -0.46, 1.14), 0.055, "#8fe0ff", 1)
        belt("#f6f1e4", "#5fc8ff", 0.86)
        P.sleeves(mat("#efe3cf", 0.6), pose, 0.12)
        for side, (elbow, hand) in P.hands(pose).items():
            mid = Vector(elbow).lerp(Vector(hand), 0.6)
            ball(mid, 0.15, gold)
            ball(mid + Vector((0, -0.13, 0)), (0.04, 0.03, 0.05), sky)
        gloves = mat("#efe3cf", 0.55)
    elif kind == "cometa":
        shellw, rock = mat("#eef2fa", 0.2, 0.15, coat=1), mat("#2b3150", 0.4, 0.4, coat=0.5)
        P.torso(rock, mat("#20253e", 0.5, 0.3), shellw, pose, 0.01)
        if standing:  # cauda do cometa: faixas de luz subindo atrás
            for i in range(9):
                u = (i - 4) / 4
                reach = 1.9 - abs(u) * 0.65 + (0.18 if i % 2 else 0)
                line = [(u * 0.3, 0.42, 1.3), (u * 0.75, 0.5, 1.3 + reach * 0.3), (u * 1.25 + 0.12 * math.sin(i * 2), 0.52, 1.3 + reach * 0.68), (u * 1.5, 0.52, 1.3 + reach)]
                tube(line, [0.12, 0.1, 0.06, 0.004], mat(("#4f8dff", "#7fdcff", "#b79bff")[i % 3], 0.4, glow=1.7))
        plate([(0, 0.24), (0.24, 0.19), (0.3, 0.0), (0.12, -0.2), (-0.12, -0.2), (-0.3, 0.0), (-0.24, 0.19)], 0.08, shellw, (0, -0.36, 1.22), (-8, 0, 0), 0.035)
        for i in range(8):  # núcleo: estrela de oito pontas
            a = i * math.pi / 4
            r = 0.17 if i % 2 == 0 else 0.1
            spike((math.sin(a) * 0.03, -0.44, 1.22 + math.cos(a) * 0.03), (math.sin(a) * r, -0.445, 1.22 + math.cos(a) * r), 0.032, glow(STAR, 4))
        lampada((0, -0.46, 1.22), 0.055, "#dff7ff", 1)
        for a, b in (((-0.26, -0.36, 1.05), (-0.2, -0.4, 0.92)), ((0.27, -0.35, 1.06), (0.16, -0.41, 0.9)), ((0.02, -0.42, 0.98), (-0.03, -0.42, 0.86))):
            tube([a, Vector(a).lerp(Vector(b), 0.5) + Vector((0.03, 0, 0)), b], 0.013, glow(STAR, 5), bezier=False)
        for i in range(6):
            a = math.radians(-70 + i * 28)
            p = Vector((math.sin(a) * 0.49, -math.cos(a) * 0.42, 0.62))
            box(p, (0.2, 0.07, 0.26), shellw, (14, 0, math.degrees(a)), 0.05)
        belt("#2b3150", STAR, 0.82)
        for side in (-1, 1):
            ball((side * 0.5, 0, 1.36), (0.25, 0.25, 0.17), shellw)
            for i in range(3):
                spike((side * (0.42 + i * 0.1), 0.04, 1.46 - i * 0.03), (side * (0.58 + i * 0.15), 0.14, 1.78 - i * 0.12), 0.06, c)
            tube([(side * 0.5 + math.sin(a) * 0.255, -math.cos(a) * 0.255, 1.33) for a in [math.radians(-75 + i * 15) for i in range(11)]], 0.016, glow(STAR, 4), bezier=False)
        P.sleeves(rock, pose)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(elbow).lerp(Vector(hand), 0.6), (0.16, 0.16, 0.16), shellw)
            lampada(Vector(elbow).lerp(Vector(hand), 0.6) + Vector((0, -0.155, 0)), 0.03, STAR, 2)
        gloves = c
    elif kind == "vampiro":
        velvet, silk = P.tint(0.45, coat=0.4), mat("#f3eee6", 0.55)
        P.torso(mat("#1b1620", 0.55), mat("#17131c", 0.7), mat("#120e14", 0.2, coat=1), pose)
        # forro de cetim na capa preta, com a gola alta
        if standing:
            cape("#17121c", 0.86, 1.32, 1.46, 0.42)
        for side in (-1, 1):
            collar = [(0.1, 1.36), (0.3, 1.4), (0.62, 1.64), (0.74, 1.98), (0.54, 1.86), (0.34, 1.62), (0.14, 1.5)]
            collar = [(side * a, b) for a, b in collar]
            plate(collar if side == -1 else collar[::-1], 0.03, velvet, (0, 0.2, 0), (0, 0, side * -14), 0.012)
            back_collar = [(a * 1.05, b * 1.012) for a, b in collar]
            plate(back_collar if side == -1 else back_collar[::-1], 0.03, mat("#17121c", 0.6), (0, 0.25, 0), (0, 0, side * -14), 0.012)
            tube([(side * 0.3, -0.24, 1.42), (side * 0.24, -0.37, 1.1), (side * 0.3, -0.34, 0.66)], [0.09, 0.11, 0.1], velvet)
            tube([(side * 0.19, -0.35, 1.42), (side * 0.13, -0.455, 1.1), (side * 0.19, -0.43, 0.64)], 0.016, gold)
            for z in (1.06, 0.92, 0.78):
                ball((side * 0.1, -0.41, z), 0.026, gold)
        for i in range(4):  # babado
            ball((0, -0.4 - 0.012 * i, 1.4 - i * 0.075), (0.1 + 0.02 * i, 0.05, 0.05), silk)
        ball((0, -0.45, 1.44), (0.085, 0.05, 0.075), mat("#a3122a", 0.05, coat=1, glow=0.7))
        tube([(math.sin(i * math.pi / 10) * 0.1, -0.44, 1.44 + math.cos(i * math.pi / 10) * 0.09) for i in range(21)], 0.014, gold, bezier=False)
        P.sleeves(velvet, pose, 0.145)
        for side, (elbow, hand) in P.hands(pose).items():
            d = Vector(hand) - Vector(elbow)
            for i in range(7):
                a = i / 7 * 2 * math.pi
                ball(Vector(elbow) + d * 0.72 + Vector((math.cos(a) * 0.1, math.sin(a) * 0.1, 0)), 0.055, silk)
        gloves = mat("#f3eee6", 0.5)
    elif kind == "lobisomem":
        fur, pale = mat("#6b5a4c", 0.95), mat("#c9b79d", 0.95)
        P.torso(c, mat("#3b4d6e", 0.8), fur, pose, 0.03)
        for z in (0.88, 1.06, 1.24):  # xadrez
            hoop(z, 0.3, 0.462, 0.03, mat("#1d1a20", 0.8))
        for a in (-62, -34, 34, 62):
            r = math.radians(a)
            tube([(math.sin(r) * 0.44, -math.cos(r) * 0.36, 1.32), (math.sin(r) * 0.455, -math.cos(r) * 0.375, 1.06), (math.sin(r) * 0.44, -math.cos(r) * 0.36, 0.78)], 0.02, mat("#1d1a20", 0.8))
        for i in range(12):  # peito peludo na camisa aberta
            z = 1.4 - i * 0.05
            w = 0.16 * (1 - i / 13)
            for side in (-1, 1):
                ball((side * w * 0.6, -0.39, z), (0.075, 0.06, 0.07), pale)
                spike((side * w * 0.6, -0.42, z), (side * w * 0.9, -0.47, z - 0.13), 0.045, pale)
        fur_ring((0, 0, 1.4), 0.4, 0.32, 20, 0.12, fur)
        for i in range(9):  # barra rasgada
            a = math.radians(-80 + i * 20)
            spike((math.sin(a) * 0.43, -math.cos(a) * 0.35, 0.74), (math.sin(a) * 0.48, -math.cos(a) * 0.4, 0.55 + 0.05 * (i % 2)), 0.08, c)
        if standing:
            line = [Vector(p) for p in ((0.1, 0.35, 0.72), (0.5, 0.5, 0.62), (0.92, 0.5, 0.86), (1.1, 0.48, 1.3))]
            tube(line, [0.09, 0.17, 0.2, 0.03], fur)
            tube([line[3] + Vector((-0.02, -0.03, -0.12)), line[3] + Vector((0.03, 0, 0.16))], [0.1, 0.005], pale)
            for side in (-1, 1):
                fur_ring((side * 0.25, 0.0, 0.4), 0.15, 0.15, 9, 0.075, fur, 0.01)
                for i in range(3):
                    spike((side * 0.27 + (i - 1) * 0.1, -0.36, 0.08), (side * 0.27 + (i - 1) * 0.11, -0.47, 0.03), 0.035, mat("#f0e6d2", 0.35, coat=0.5))
        P.sleeves(c, pose, 0.15)
        for side, (elbow, hand) in P.hands(pose).items():
            elbow, hand = Vector(elbow), Vector(hand)
            for t in (0.35, 0.6, 0.85):
                p = elbow.lerp(hand, t)
                for i in range(6):
                    a = i * math.pi / 3 + t
                    q = p + Vector((math.cos(a) * 0.08, math.sin(a) * 0.08, 0))
                    ball(q, 0.085, fur)
        gloves = fur
    elif kind == "robo":
        plating, joint = P.tint(0.25, coat=0.8), mat("#3a3d4a", 0.35, 0.9)
        light = mat("#e8ebf2", 0.25, 0.3, coat=0.8)
        P.torso(joint, joint, plating, pose)
        box((0, 0.0, 1.13), (0.86, 0.66, 0.62), plating, bevel=0.13)
        box((0, -0.32, 1.15), (0.56, 0.08, 0.38), light, bevel=0.05)
        box((0, -0.355, 1.16), (0.46, 0.04, 0.28), mat("#0c1620", 0.1, coat=1), bevel=0.03)
        for x, z in ((-0.06, 1.2), (0.06, 1.2), (-0.1, 1.16), (0, 1.17), (0.1, 1.16), (-0.06, 1.12), (0, 1.12), (0.06, 1.12), (0, 1.075)):  # coração em pixels
            box((x, -0.38, z), (0.045, 0.02, 0.04), glow(NEON, 4), bevel=0.004)
        for i, k in enumerate(("#ff5a4a", "#ffd23a", "#5fd66a")):
            lampada((-0.17 + i * 0.09, -0.36, 0.9), 0.028, k, 1 + i % 2)
        box((0.17, -0.345, 0.9), (0.2, 0.03, 0.05), joint, bevel=0.01)
        box((0, 0, 0.7), (0.72, 0.54, 0.2), light, bevel=0.07)
        for side in (-1, 1):
            ball((side * 0.5, 0, 1.33), 0.2, joint)
            ball((side * 0.54, 0, 1.36), (0.21, 0.24, 0.17), plating)
            for z in (0.86, 1.4):
                ball((side * 0.36, -0.3, z), 0.026, steel)
            if standing:
                lathe([(0.16, -0.06), (0.21, -0.06), (0.21, 0.06), (0.16, 0.06)], joint, (side * 0.24, 0, 0.5), subsurf=0)
                box((side * 0.26, -0.17, 0.3), (0.2, 0.08, 0.16), light, bevel=0.03)
        if standing:
            for side in (-1, 1):
                lathe([(0.02, -0.22), (0.12, -0.2), (0.12, 0.2), (0.02, 0.24)], light, (side * 0.26, 0.45, 1.18))
        for side, (elbow, hand) in P.hands(pose).items():
            elbow, hand = Vector(elbow), Vector(hand)
            shoulder = Vector((side * 0.46, 0, 1.3))
            for a, b in ((shoulder, elbow), (elbow, hand)):
                for i in range(6):
                    ball(a.lerp(b, i / 6), 0.1, joint)
            ball(elbow, 0.135, plating)
            d = (hand - elbow).normalized()
            turn = [math.degrees(v) for v in d.to_track_quat("Z", "Y").to_euler()]
            lathe([(0.1, -0.13), (0.15, -0.13), (0.17, 0.1), (0.1, 0.1)], plating, elbow.lerp(hand, 0.62), turn, subsurf=0)
            lathe([(0.12, 0.05), (0.178, 0.05), (0.178, 0.08), (0.12, 0.08)], glow(NEON, 3), elbow.lerp(hand, 0.62), turn, subsurf=0)
        gloves = light
    elif kind == "ciborgue":
        chrome = mat("#d5dbe4", 0.22, 0.6, coat=0.6)
        P.torso(mat("#e9e6df", 0.6), mat("#22222e", 0.5, coat=0.3), mat("#2b2b38", 0.4, coat=0.4), pose)
        for side in (-1, 1):
            tube([(side * 0.31, -0.2, 1.44), (side * 0.27, -0.35, 1.1), (side * 0.33, -0.31, 0.7)], [0.11, 0.14, 0.13], c)
            tube([(side * 0.15, -0.38, 1.38), (side * 0.12, -0.47, 1.08), (side * 0.19, -0.43, 0.68)], 0.017, glow(NEON, 5))
            collar = [(0.08, 1.38), (0.34, 1.4), (0.5, 1.6), (0.42, 1.74), (0.22, 1.58)]
            collar = [(side * a, b) for a, b in collar]
            plate(collar if side == -1 else collar[::-1], 0.06, c, (0, -0.05, 0), (0, 0, side * -22), 0.02)
            tube([(side * 0.3, -0.12, 1.45), (side * 0.47, -0.2, 1.6), (side * 0.4, -0.18, 1.73)], 0.02, glow(NEON, 4), bezier=False)
            if standing:
                box((side * 0.27, -0.2, 0.53), (0.18, 0.08, 0.13), chrome, bevel=0.03)
                tube([(side * 0.14, -0.36, 0.06), (side * 0.27, -0.42, 0.06), (side * 0.4, -0.36, 0.06)], 0.018, glow(NEON, 4))
        lathe([(0.3, 0.72), (0.47, 0.7), (0.45, 1.0), (0.43, 1.3), (0.3, 1.36)], c, (0, 0.05, 0), squash=0.76)
        belt("#2a2a38", NEON, 0.76)
        d_pad((0, -0.4, 1.16), 0.1, "#2b2b38")
        hands = P.hands(pose)
        elbow, hand = (Vector(v) for v in hands[-1])
        tube([(-0.38, 0, 1.3), elbow, hand - (hand - elbow).normalized() * 0.06], [0.15, 0.145, 0.135], c)
        # braço de máquina: cromado, com anéis de luz e tubos
        elbow, hand = (Vector(v) for v in hands[1])
        shoulder = Vector((0.44, 0, 1.32))
        ball(shoulder, 0.2, chrome)
        lathe([(0.12, -0.03), (0.215, -0.03), (0.215, 0.03), (0.12, 0.03)], glow(NEON, 4), shoulder + Vector((0.03, 0, -0.02)), (0, 60, 0), subsurf=0)
        tube([shoulder, elbow, hand], [0.1, 0.1, 0.09], mat("#30303f", 0.35, 0.8))
        ball(elbow, 0.15, chrome)
        for t in (0.3, 0.52, 0.74):
            ball(elbow.lerp(hand, t), 0.125, chrome if t != 0.52 else glow(NEON, 3))
        for dy in (-0.1, 0.1):
            tube([shoulder.lerp(elbow, 0.2) + Vector((0.08, dy, 0.06)), elbow + Vector((0.12, dy, 0.08)), elbow.lerp(hand, 0.6) + Vector((0.09, dy, 0.05))], 0.022, mat("#ff7a3c", 0.4))
        gloves = mat("#3a3a4a", 0.35, 0.6)
    return gloves


def weapon(P, kind):
    gold, steel = mat(GOLD, 0.22, 1), mat(STEEL, 0.25, 1)
    left, right = Vector(P.hands("pe")[-1][1]), Vector(P.hands("pe")[1][1])
    x, y, z = left
    if kind == "crepusculo":
        iron, edge = mat("#6d7186", 0.36, 0.55, coat=0.5), mat("#c08a4a", 0.25, 1)
        blade(left + Vector((0, 0.03, 0.24)), 1.85, 0.2, "#4a4d5e", -8)
        blade(left + Vector((0, 0.0, 0.26)), 1.72, 0.13, "#8f94a8", -8)
        lean = math.tan(math.radians(8))
        for i in range(6):  # runas que acendem em turnos
            h = 0.5 + i * 0.24
            p = left + Vector((-lean * (h - 0.24), -0.075, h))
            tube([p + Vector((-0.045, 0, -0.05)), p + Vector((0.03, 0, 0.0)), p + Vector((-0.03, 0, 0.055))], 0.016, glow(VIOLET, 5), bezier=False)
            lampada(p + Vector((0.0, -0.005, 0)), 0.022, VIOLET, 1 + i % 2)
        box(left + Vector((0, 0, 0.2)), (0.5, 0.14, 0.1), iron, bevel=0.03)
        for side in (-1, 1):
            spike(left + Vector((side * 0.2, 0, 0.2)), left + Vector((side * 0.42, 0, 0.36)), 0.07, edge)
        ball(left + Vector((0, -0.08, 0.2)), 0.07, glow(VIOLET, 3))
        tube([left + Vector((0.02, 0, -0.36)), left + Vector((0, 0, 0.16))], 0.052, mat("#241d22", 0.7))
        ball(left + Vector((0.02, 0, -0.4)), 0.085, edge)
    elif kind == "valquiria":
        tube([(x, y, 0.02), (x, y, 2.35)], 0.04, mat("#f3ead6", 0.35, coat=0.6))
        for h in (0.5, 1.5, 2.2):
            lathe([(0.02, -0.05), (0.065, -0.05), (0.065, 0.05), (0.02, 0.05)], gold, (x, y, h), subsurf=0)
        for side in (-1, 1):  # asinhas na base da ponta
            for i in range(3):
                a = math.radians(20 + i * 24)
                tube([(x, y, 2.28), (x + side * math.cos(a) * 0.26, y, 2.28 + math.sin(a) * 0.26)], [0.05, 0.012], gold)
        plate([(0, 0.62), (0.13, 0.24), (0.06, 0), (-0.06, 0), (-0.13, 0.24)], 0.06, mat("#fff3c4", 0.15, 0.6, glow=0.9), (x, y, 2.36), bevel=0.02)
        lampada((x, y - 0.06, 2.6), 0.045, "#fff2b0", 2)
        spot, turn = Vector((0.74, -0.47, 0.94)), (90, 0, 14)
        for r, m, d in ((0.52, gold, 0.0), (0.44, P.tint(0.3, coat=0.8), -0.04), (0.2, gold, -0.08)):
            disc(spot + Vector((0, d, 0)), r, m, 0.05, turn)
        for i in range(8):
            a = i * math.pi / 4
            q = spot + Vector((math.sin(a) * 0.33, -0.1 + math.sin(a) * 0.08, math.cos(a) * 0.33))
            ball(q, (0.05, 0.03, 0.05), mat("#fbf7ee", 0.4))
        for side in (-1, 1):
            for i in range(4):
                a = math.radians(74 - i * 26)
                tube([spot + Vector((0, -0.12, 0)), spot + Vector((side * math.cos(a) * 0.34, -0.12 + side * 0.07, math.sin(a) * 0.34))], [0.045, 0.014], mat("#fbf7ee", 0.4))
        ball(spot + Vector((0, -0.13, 0)), (0.09, 0.06, 0.09), mat("#5fc8ff", 0.05, coat=1, glow=1.2))
    elif kind == "cometa":
        tube([(x, y, 0.04), (x, y, 2.2)], 0.042, mat("#eef2fa", 0.2, 0.2, coat=1))
        for h in (0.3, z - 0.2, z + 0.22, 2.0):
            lathe([(0.02, -0.035), (0.068, -0.035), (0.068, 0.035), (0.02, 0.035)], glow(STAR, 3), (x, y, h), subsurf=0)
        core = Vector((x, y, 2.5))
        ball(core, 0.16, mat("#dff7ff", 0.2, glow=3.5))
        lampada(core + Vector((0, -0.14, 0)), 0.07, STAR, 1)
        for i in range(9):  # pedaços do cometa em volta do núcleo
            a = i * 2 * math.pi / 9
            r = 0.3 + 0.05 * math.sin(i * 2.3)
            p = core + Vector((math.cos(a) * r, math.sin(i * 1.7) * 0.1, math.sin(a) * r))
            spike(p, p + Vector((math.cos(a) * 0.17, 0, math.sin(a) * 0.17 + 0.05)), 0.065, P.tint(0.25, coat=0.8) if i % 3 == 0 else mat("#eef2fa", 0.2, 0.2, coat=1))
        ringp = []
        for i in range(33):
            v = Vector((math.cos(i / 16 * math.pi) * 0.42, math.sin(i / 16 * math.pi) * 0.42, 0))
            v.rotate(Euler((math.radians(22), math.radians(18), 0)))
            ringp.append(core + v)
        tube(ringp, 0.014, glow(STAR, 4), caps=False, bezier=False)
    elif kind == "vampiro":
        tube([(x, y, 0.04), (x, y, z + 0.22)], 0.035, mat("#17121c", 0.15, coat=1))
        lathe([(0.02, 0), (0.05, 0), (0.05, 0.07), (0.02, 0.07)], gold, (x, y, 0.02), subsurf=0)
        top = Vector((x, y, z + 0.32))
        ball(top, (0.1, 0.1, 0.1), gold)
        for side in (-1, 1):  # punho de morcego
            wing = [(0.05, 0.03), (0.2, 0.17), (0.34, 0.1), (0.27, 0.02), (0.22, -0.06), (0.14, -0.01), (0.07, -0.07)]
            wing = [(side * a, b) for a, b in wing]
            plate(wing if side == -1 else wing[::-1], 0.03, gold, top, bevel=0.01)
            spike(top + Vector((side * 0.04, 0, 0.06)), top + Vector((side * 0.07, 0, 0.18)), 0.032, gold)
            ball(top + Vector((side * 0.035, -0.09, 0.02)), 0.02, glow(RUBY, 4))
        # rosa na outra mão
        hand = right + Vector((0.02, -0.08, 0.05))
        tube([hand + Vector((0.03, 0, -0.26)), hand, hand + Vector((-0.02, -0.02, 0.36))], 0.018, mat("#2f6b3a", 0.6))
        plate([(0, 0), (0.11, 0.07), (0.17, 0.0), (0.09, -0.03)], 0.015, mat("#3a8a4a", 0.5), hand + Vector((0, -0.02, 0.15)), bevel=0.006)
        rose = hand + Vector((-0.02, -0.02, 0.44))
        petal = P.tint(0.4, coat=0.3)
        ball(rose, 0.07, petal)
        for ring_i, (n, r, s) in enumerate(((4, 0.055, 0.07), (6, 0.1, 0.075))):
            for i in range(n):
                a = i / n * 2 * math.pi + ring_i
                ball(rose + Vector((math.cos(a) * r, math.sin(a) * r, 0.02 - ring_i * 0.04)), (s, s, s * 0.8), petal)
    elif kind == "lobisomem":
        claw = mat("#f4ecd9", 0.25, coat=0.8)
        for side, hand in ((-1, left), (1, right)):
            for i in range(4):
                p = hand + Vector(((i - 1.5) * 0.065, -0.09, -0.07))
                spike(p, p + Vector((side * 0.02, -0.12, -0.17)), 0.032, claw)
    elif kind == "robo":
        # chave inglesa gigante
        grip, bright = mat("#3a3d4a", 0.35, 0.9), mat("#d5dbe4", 0.25, 0.6, coat=0.6)
        tube([left + Vector((0.03, 0, -0.45)), left + Vector((-0.12, 0, 0.95))], 0.07, bright)
        tube([left + Vector((0.02, 0, -0.3)), left + Vector((-0.03, 0, 0.2))], 0.085, P.tint(0.4))
        jaw = [(-0.12, -0.12), (0.12, -0.12), (0.26, 0.06), (0.26, 0.34), (0.12, 0.34), (0.1, 0.13), (-0.1, 0.13), (-0.12, 0.34), (-0.26, 0.34), (-0.26, 0.06)]
        plate(jaw, 0.1, bright, left + Vector((-0.13, 0, 1.05)), (0, -7, 0), 0.03)
        ball(left + Vector((-0.13, -0.09, 1.05)), 0.045, grip)
        lampada(left + Vector((-0.13, -0.12, 1.05)), 0.03, NEON, 1)
    elif kind == "ciborgue":
        # lâmina de energia presa no braço de carne e campo no punho de metal
        blade(left + Vector((-0.02, 0, 0.2)), 1.45, 0.07, "#d8fff6", -9, -0.06)
        tube([left + Vector((-0.02, -0.03, 0.22)), left + Vector((-0.13, -0.03, 0.9)), left + Vector((-0.25, -0.03, 1.55))], 0.032, glow(NEON, 6))
        box(left + Vector((0, 0, 0.18)), (0.26, 0.15, 0.08), mat("#2a2a38", 0.3, 0.7), bevel=0.02)
        tube([left + Vector((0.05, 0, -0.3)), left + Vector((-0.02, 0, 0.16))], 0.052, mat("#2a2a38", 0.4))
        for i, r in enumerate((0.24, 0.31)):
            points = []
            for k in range(33):
                v = Vector((math.cos(k / 16 * math.pi) * r, 0, math.sin(k / 16 * math.pi) * r))
                v.rotate(Euler((0, 0, math.radians(20 - 50 * i))))
                points.append(right + v)
            tube(points, 0.013, glow(NEON, 5), caps=False, bezier=False)
        for i in range(6):
            a = i * math.pi / 3
            lampada(right + Vector((math.cos(a) * 0.24, -0.06, math.sin(a) * 0.24)), 0.024, NEON, 1 + i % 2)


def headwear(P, kind, pose):
    HEAD = P.HEAD
    c, gold = P.tint(0.45), mat(GOLD, 0.2, 1)
    if kind == "crepusculo":
        iron, edge = mat("#6d7186", 0.36, 0.55, coat=0.5), mat("#c08a4a", 0.25, 1)
        shell(HEAD + Vector((0, 0.02, 0.0)), 0.83, lambda _x, _y, z: z + 0.78, iron, 0.07, (1.02, 0.98, 1.02))
        shell(HEAD + Vector((0, 0.0, 0.0)), 0.9, lambda x, y, z: min(-y - 0.28, 0.62 - abs(x), 0.36 - z, z + 0.72), mat("#4b4e61", 0.36, 0.5, coat=0.5), 0.05, (1.0, 1.0, 1.0))
        for side in (-1, 1):  # fendas dos olhos acesas
            tube([(side * 0.1, -0.93, 2.13), (side * 0.27, -0.88, 2.19), (side * 0.42, -0.8, 2.27)], [0.03, 0.04, 0.012], glow(VIOLET, 7))
            lampada((side * 0.26, -0.93, 2.19), 0.035, VIOLET, 1)
            for i in range(3):
                tube([(side * (0.13 + i * 0.11), -0.92 + i * 0.03, 1.92 - i * 0.01), (side * (0.12 + i * 0.1), -0.86 + i * 0.03, 1.72)], 0.018, mat("#0c0c11", 0.6))
            tube([(side * 0.03, -0.95, 2.36), (side * 0.36, -0.86, 2.42), (side * 0.64, -0.6, 2.4), (side * 0.8, -0.2, 2.34)], 0.032, edge)
        tube([(0, -0.95, 2.5), (0, -0.97, 2.2), (0, -0.93, 1.75)], [0.045, 0.05, 0.03], edge)
        # sol poente em pontas, atrás do elmo
        for i in range(9):
            a = math.radians(-78 + i * 19.5)
            r = 0.62 if i % 2 == 0 else 0.42
            base = Vector((math.sin(a) * 0.72, 0.2, 2.2 + math.cos(a) * 0.72))
            spike(base, base + Vector((math.sin(a) * r, 0.06, math.cos(a) * r)), 0.075, edge if i % 2 == 0 else c)
    elif kind == "valquiria":
        shell(HEAD, 0.8, lambda x, y, z: max(z - 0.4, min(y - 0.12, z + 0.35)), gold, 0.06, (1.03, 0.99, 1.0))
        tube([on_face(px, pz, 0.12)[0] for px, pz in ((-0.62, 0.2), (-0.36, 0.3), (0, 0.22), (0.36, 0.3), (0.62, 0.2))], [0.04, 0.05, 0.065, 0.05, 0.04], gold)
        ball(on_face(0, 0.3, 0.13)[0], (0.075, 0.05, 0.095), mat("#5fc8ff", 0.05, coat=1, glow=1.3))
        lampada(on_face(0, 0.3, 0.19)[0], 0.035, "#8fe0ff", 1)
        for i in range(6):  # crista
            spike((0, -0.42 + i * 0.2, 2.86 - (i - 2) ** 2 * 0.02), (0, -0.28 + i * 0.24, 3.16 - (i - 2) ** 2 * 0.035), 0.075, c)
        white = mat("#fbf7ee", 0.6)
        for side in (-1, 1):  # asas do elmo
            root = HEAD + Vector((side * 0.8, -0.05, 0.16))
            disc(root, 0.14, gold, 0.06, (0, side * 90, 0))
            for i in range(6):
                a = math.radians(100 - i * 17)
                reach = 0.86 - i * 0.085
                tip = root + Vector((side * (0.08 + math.cos(a) * reach), 0.16, math.sin(a) * reach))
                tube([root, root.lerp(tip, 0.6) + Vector((side * 0.03, 0, 0)), tip], [0.07, 0.085, 0.015], white if i % 2 == 0 else mat("#efe3c4", 0.6))
    elif kind == "cometa":
        shellw = mat("#eef2fa", 0.2, 0.15, coat=1)
        shell(HEAD + Vector((0, 0.03, 0.02)), 0.82, lambda x, y, z: max(z - 0.4, y - 0.05, abs(x) - 0.88), shellw, 0.07, (1.03, 0.99, 1.0))
        tube([on_face(px, pz, 0.13)[0] for px, pz in ((-0.6, 0.18), (-0.3, 0.28), (0, 0.24), (0.3, 0.28), (0.6, 0.18))], 0.024, glow(STAR, 4))
        star = HEAD + Vector((0, -0.7, 0.46))
        for i in range(8):
            a = i * math.pi / 4
            r = 0.24 if i % 2 == 0 else 0.13
            spike(star, star + Vector((math.sin(a) * r, -0.05, math.cos(a) * r)), 0.045, glow("#dff7ff", 3))
        lampada(star + Vector((0, -0.1, 0)), 0.05, STAR, 1)
        for side in (-1, 1):
            disc(HEAD + Vector((side * 0.84, 0.0, -0.02)), 0.17, c, 0.07, (0, side * 90, 0))
            disc(HEAD + Vector((side * 0.91, 0.0, -0.02)), 0.09, glow(STAR, 3), 0.02, (0, side * 90, 0))
        for i in range(5):  # cauda de luz saindo do alto
            u = (i - 2) / 2
            line = [(u * 0.16, 0.05, 2.82), (u * 0.34, 0.3, 3.02), (u * 0.5 + 0.1, 0.5, 3.14 - abs(u) * 0.1), (u * 0.6 + 0.3, 0.6, 3.36 - abs(u) * 0.16)]
            tube(line, [0.09, 0.085, 0.05, 0.004], mat(("#7fdcff", "#4f8dff", "#b79bff")[i % 3], 0.4, glow=1.6))
    elif kind == "vampiro":
        band = mat("#17121c", 0.3, coat=0.8)
        tube([on_face(px, pz, 0.1)[0] for px, pz in ((-0.68, 0.1), (-0.5, 0.33), (-0.25, 0.42), (0, 0.4), (0.25, 0.42), (0.5, 0.33), (0.68, 0.1))], [0.02, 0.035, 0.042, 0.045, 0.042, 0.035, 0.02], gold)
        spot = on_face(0, 0.4, 0.12)[0]
        for side in (-1, 1):
            wing = [(0.03, 0.05), (0.2, 0.28), (0.5, 0.34), (0.66, 0.2), (0.5, 0.17), (0.42, 0.04), (0.29, 0.1), (0.19, -0.05), (0.1, 0.02), (0.03, -0.08)]
            wing = [(side * a, b) for a, b in wing]
            plate(wing if side == -1 else wing[::-1], 0.035, mat("#2a2030", 0.35, coat=0.7), spot + Vector((0, 0.02, 0.08)), (-14, 0, side * 12), 0.012)
            tube([spot + Vector((side * a, -0.03, 0.08 + b)) for a, b in ((0.03, 0.05), (0.2, 0.28), (0.5, 0.34), (0.66, 0.2))], 0.014, gold, bezier=False)
            # orelhas pontudas, da cor da pele cinza-lunar
            tube([HEAD + Vector((side * 0.7, 0.02, -0.05)), HEAD + Vector((side * 0.86, 0.06, 0.06)), HEAD + Vector((side * 1.02, 0.14, 0.32))], [0.13, 0.1, 0.006], band)
        ball(spot + Vector((0, -0.05, 0.1)), (0.085, 0.05, 0.1), mat("#c4142f", 0.04, coat=1, glow=1.4))
        lampada(spot + Vector((0, -0.1, 0.1)), 0.04, RUBY, 1)
        for side in (-1, 1):  # presas
            tooth = on_face(side * 0.075, -0.3, 0.03)[0]
            spike(tooth, tooth + Vector((0, -0.01, -0.1)), 0.028, mat("#fffdf6", 0.2, coat=0.8))
    elif kind == "lobisomem":
        fur, pale, nose = P.tint(0.95), mat("#e6d9c0", 0.95), mat("#17120f", 0.2, coat=1)
        shell(HEAD + Vector((0, 0.05, 0.03)), 0.83, lambda x, y, z: max(y + 0.22 + 0.2 * z, z - 0.5), fur, 0.09, (1.05, 1, 1.03))
        for i in range(19):  # juba em volta do rosto
            a = math.radians(-128 + i * 14.2)
            p = HEAD + Vector((math.sin(a) * 0.82, -0.24 - 0.1 * math.cos(a), math.cos(a) * 0.76))
            spike(p, p + Vector((math.sin(a) * 0.3, -0.1, math.cos(a) * 0.24 - 0.06)), 0.14, fur if i % 2 else pale)
        for i in range(11):  # franja de pelo sobre a testa
            u = (i - 5) / 5
            p = Vector((u * 0.62, -0.62 + 0.3 * u * u, 2.62 - 0.12 * u * u))
            spike(p, p + Vector((u * 0.1 + 0.05 * math.sin(i * 3), -0.2, -0.13 - 0.05 * (i % 2))), 0.12, fur if i % 2 else pale)
            q = Vector((u * 0.5, -0.42 + 0.2 * u * u, 2.8 - 0.1 * u * u))
            spike(q, q + Vector((u * 0.12, -0.18, 0.12)), 0.12, fur)
        for side in (-1, 1):
            tube([(side * 0.44, 0.0, 2.7), (side * 0.6, 0.02, 3.02), (side * 0.72, 0.0, 3.32)], [0.23, 0.17, 0.012], fur)
            tube([(side * 0.45, -0.14, 2.76), (side * 0.6, -0.12, 3.0), (side * 0.7, -0.08, 3.2)], [0.13, 0.095, 0.008], mat("#c98a78", 0.8))
            ball((side * 0.1, -0.76, 1.82), (0.15, 0.13, 0.1), pale)
            spike((side * 0.1, -0.83, 1.76), (side * 0.1, -0.86, 1.6), 0.036, mat("#fffdf6", 0.2, coat=0.8))
        ball((0, -0.73, 1.72), (0.16, 0.11, 0.06), pale)
        tube([(0, -0.7, 2.02), (0, -0.84, 1.9)], [0.1, 0.12], pale)
        ball((0, -0.92, 1.93), (0.085, 0.06, 0.06), nose)
    elif kind == "robo":
        plating, light, joint = P.tint(0.25, coat=0.8), mat("#e8ebf2", 0.25, 0.3, coat=0.8), mat("#3a3d4a", 0.35, 0.9)
        box(HEAD + Vector((0, 0.02, 0.02)), (1.68, 1.5, 1.42), plating, bevel=0.34)
        box(HEAD + Vector((0, -0.7, 0.0)), (1.36, 0.18, 1.02), light, bevel=0.085)
        box(HEAD + Vector((0, -0.76, 0.0)), (1.18, 0.14, 0.84), mat("#0a141d", 0.06, coat=1), bevel=0.065)
        eye = glow(NEON, 5)
        for side in (-1, 1):  # olhos e sorriso na tela
            box(HEAD + Vector((side * 0.27, -0.835, 0.07)), (0.17, 0.02, 0.27), eye, bevel=0.009)
            lampada(HEAD + Vector((side * 0.27, -0.85, 0.12)), 0.045, "#dffff8", 1)
            box(HEAD + Vector((side * 0.13, -0.835, -0.21)), (0.07, 0.02, 0.055), eye, bevel=0.005)
            disc(HEAD + Vector((side * 0.84, 0.02, 0.0)), 0.25, joint, 0.09, (0, side * 90, 0))
            disc(HEAD + Vector((side * 0.93, 0.02, 0.0)), 0.16, light, 0.04, (0, side * 90, 0))
            for h in (0.55, -0.55):
                ball(HEAD + Vector((side * 0.66, -0.66, h)), 0.035, joint)
        box(HEAD + Vector((0, -0.835, -0.26)), (0.2, 0.02, 0.055), eye, bevel=0.005)
        tube([HEAD + Vector((0, 0, 0.7)), HEAD + Vector((0, 0, 1.02))], 0.045, joint)
        ball(HEAD + Vector((0, 0, 1.1)), 0.12, glow("#ff7a3c", 2.5))
        lampada(HEAD + Vector((0, -0.12, 1.1)), 0.05, "#ff9a4a", 2)
    elif kind == "ciborgue":
        chrome, dark = mat("#d5dbe4", 0.22, 0.6, coat=0.6), mat("#2b2b38", 0.35, 0.7)
        # placa de metal de um lado do rosto, com o olho de luz
        shell(HEAD, 0.72, lambda x, y, z: min(x - 0.1 - 0.12 * abs(z), -y - 0.12, 0.62 - z, z + 0.42), chrome, 0.045, (1.03, 0.96, 0.96))
        spot, turn = on_face(0.27, 0.0, 0.05)
        ball(spot, (0.155, 0.045, 0.155), dark, turn)
        spot, turn = on_face(0.27, 0.0, 0.085)
        ball(spot, (0.09, 0.04, 0.09), glow(NEON, 5), turn)
        lampada(on_face(0.27, 0.0, 0.13)[0], 0.04, NEON, 1)
        for a, b in (((0.46, 0.3), (0.5, 0.05)), ((0.4, -0.18), (0.24, -0.3))):
            tube([on_face(*a, 0.06)[0], on_face(*b, 0.06)[0]], 0.012, glow(NEON, 4))
        for px, pz in ((0.2, 0.36), (0.52, 0.2), (0.5, -0.2), (0.17, -0.2)):
            ball(on_face(px, pz, 0.06)[0], 0.024, dark)
        for side in (-1, 1):
            disc(HEAD + Vector((side * 0.76, 0.02, -0.04)), 0.2, c, 0.1, (0, side * 90, 0))
            tube([HEAD + Vector((side * 0.88, 0.02 + math.cos(t) * 0.13, -0.04 + math.sin(t) * 0.13)) for t in [i / 12 * 2 * math.pi for i in range(13)]], 0.02, glow(NEON, 4), caps=False, bezier=False)
        tube([(math.sin(t) * 0.86, 0.06, 2.06 + math.cos(t) * 0.86) for t in [math.radians(-86 + i * 14.4) for i in range(13)]], 0.05, dark, bezier=False)
        tube([HEAD + Vector((0.86, 0.08, 0.1)), HEAD + Vector((0.98, 0.12, 0.62))], [0.035, 0.012], dark)
        ball(HEAD + Vector((0.98, 0.12, 0.64)), 0.04, glow("#ff7a3c", 4))
