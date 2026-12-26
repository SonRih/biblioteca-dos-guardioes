"""Trajes do Criador de Guardiões (ADR-096): corpo, roupas, chapéus e o que vai no pescoço, no pulso, nas
costas e nas mãos.

Usado por `personagem.py pecas`, como `pecas.py`. Arte própria: tipos e épocas, nunca personagem
conhecido, marca ou símbolo de franquia.
"""

import math
import random

from base import *  # noqa: F403
from herois import GOLD, STEEL, WOOD, blade, d_pad
from pecas import see_through

LEATHER, INK = "#5a3820", "#17171f"


def body(P, pose):
    """Pele por baixo da roupa: braços, pernas e peito, para mangas curtas, bermudas e coletes."""
    tone = P.tint(0.5)
    lathe([(0.02, 0.5), (0.33, 0.5), (0.38, 0.66), (0.37, 0.95), (0.39, 1.2), (0.34, 1.38), (0.2, 1.47), (0.02, 1.49)], tone, squash=0.78)
    for side, (elbow, hand) in P.hands(pose).items():
        tube([(side * 0.36, 0, 1.3), elbow, hand], [0.115, 0.108, 0.1], tone)
        if pose == "pe":
            tube([(side * 0.19, 0, 0.68), (side * 0.24, 0, 0.42), (side * 0.25, 0, 0.16)], [0.17, 0.135, 0.115], tone)
        else:
            tube([(side * 0.2, -0.1, 0.62), (side * 0.27, -0.72, 0.66), (side * 0.28, -0.84, 0.18)], [0.17, 0.16, 0.13], tone)


def short_sleeves(P, cloth, pose, radius=0.17, reach=0.6, trim=None):
    for side, (elbow, _) in P.hands(pose).items():
        shoulder, elbow = Vector((side * 0.36, 0, 1.32)), Vector(elbow)
        end = shoulder.lerp(elbow, reach)
        tube([shoulder, shoulder.lerp(elbow, reach * 0.5) + Vector((0, 0, 0.02)), end], [radius * 0.95, radius, radius * 1.04], cloth)
        if trim:
            ball(end, radius * 1.07, trim)


def shorts(P, cloth, pose, trim=None):
    for side in (-1, 1):
        if pose == "pe":
            tube([(side * 0.18, 0, 0.7), (side * 0.23, 0, 0.47)], [0.22, 0.225], cloth)
        else:
            tube([(side * 0.2, -0.1, 0.62), (side * 0.26, -0.56, 0.67)], [0.22, 0.215], cloth)


def shoes(pose, upper, sole="#f4f1ea", sock=None):
    top, base = mat(upper, 0.5) if isinstance(upper, str) else upper, mat(sole, 0.6)
    for side in (-1, 1):
        x, y, z = (side * 0.26, -0.1, 0.1) if pose == "pe" else (side * 0.29, -0.98, 0.05)
        ball((x, y, z), (0.18, 0.26, 0.13), top)
        ball((x, y - 0.01, z - 0.055), (0.19, 0.275, 0.07), base)
        if pose == "pe":
            tube([(side * 0.25, 0, 0.12), (side * 0.25, 0, 0.32 if sock else 0.24)], 0.15, sock or top)
        elif sock:
            tube([(side * 0.28, -0.86, 0.14), (side * 0.275, -0.82, 0.38)], 0.155, sock)


def lapels(cloth, shirt="#f4f1ea", low=0.95):
    """Decote em V com camisa e as duas golas do paletó."""
    plate([(-0.17, 1.44), (0.17, 1.44), (0.0, low)], 0.05, mat(shirt, 0.6), (0, -0.375, 0), bevel=0.01)
    for side in (-1, 1):
        points = [(side * 0.17, 1.46), (side * 0.3, 1.34), (side * 0.235, 1.27), (side * 0.27, 1.22), (side * 0.0, low - 0.02)]
        plate(points if side == -1 else points[::-1], 0.03, cloth, (0, -0.415, 0), bevel=0.012)


def tie_plate(material, z=1.36, y=-0.43, length=0.4):
    plate([(-0.045, 0), (0.045, 0), (0.03, -0.07), (0.062, -length + 0.06), (0, -length), (-0.062, -length + 0.06), (-0.03, -0.07)], 0.03, material, (0, y, z), (-4, 0, 0), 0.01)


def band(z, radius, height, material, squash=0.8):
    lathe([(0.2, z), (radius, z), (radius, z + height), (0.2, z + height)], material, squash=squash, subsurf=0)


def outfit(P, kind, pose):
    c, gold, steel = P.tint(0.7), mat(GOLD, 0.25, 1), mat(STEEL, 0.28, 1)
    white, dark, jeans = mat("#f1eee6", 0.65), mat(INK, 0.6), mat("#3a4f7e", 0.8)
    brown = mat(LEATHER, 0.5, coat=0.2)
    gloves = None
    if kind == "camiseta":
        P.torso(c, jeans, mat("#f4f1ea", 0.5), pose, 0.01)
        short_sleeves(P, c, pose)
        band(1.4, 0.27, 0.07, c)
        d_pad((0, -0.375, 1.1), 0.13, "#fff8ea")
        shoes(pose, "#f4f1ea", "#e2552c")
    elif kind == "terno":
        cloth, edge = P.tint(0.55), P.tint(0.35)
        P.torso(cloth, cloth, mat("#14110f", 0.15, coat=1), pose, 0.02)
        lapels(edge)
        tie_plate(mat("#8c1f28", 0.4, coat=0.3))
        for z in (0.9, 0.76):
            ball((0.03, -0.38, z), 0.026, gold)
        box((0.24, -0.37, 1.2), (0.13, 0.04, 0.035), white, (0, 0, 18), 0.01)
        P.sleeves(cloth, pose, 0.145)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(hand).lerp(Vector(elbow), 0.3), 0.137, white)
    elif kind == "social":
        P.torso(c, mat("#2a2f3d", 0.7), mat("#3a2417", 0.25, coat=0.8), pose, 0.01)
        P.sleeves(c, pose, 0.145)
        for side in (-1, 1):
            plate([(side * 0.02, 1.46), (side * 0.2, 1.5), (side * 0.17, 1.34)][:: 1 if side == -1 else -1], 0.04, c, (0, -0.34, 0), bevel=0.012)
            tube([(side * 0.24, -0.27, 1.44), (side * 0.2, -0.39, 1.1), (side * 0.22, -0.36, 0.76)], 0.026, mat("#8c2f22", 0.6))
        for z in (1.28, 1.12, 0.96):
            ball((0, -0.385, z), 0.02, mat("#fdf9ee", 0.3))
        belt("#3a2417", GOLD, 0.74)
    elif kind == "jaqueta":
        leather = mat("#1b1a20", 0.32, coat=0.6)
        P.torso(c, jeans, mat("#1c1614", 0.3, coat=0.6), pose, 0.0)
        for side in (-1, 1):
            tube([(side * 0.3, -0.2, 1.42), (side * 0.29, -0.31, 1.08), (side * 0.32, -0.27, 0.68)], [0.13, 0.15, 0.14], leather)
            plate([(side * 0.08, 1.46), (side * 0.32, 1.42), (side * 0.2, 1.16)][:: 1 if side == -1 else -1], 0.05, leather, (0, -0.4, 0), (-6, 0, 0), 0.016)
            tube([(side * 0.165, -0.42, 1.2), (side * 0.17, -0.43, 0.72)], 0.012, steel)
            ball((side * 0.45, 0, 1.33), (0.19, 0.21, 0.13), leather)
        band(0.56, 0.455, 0.09, leather)
        P.sleeves(leather, pose, 0.15)
    elif kind == "colegial":
        wool, sleeve = P.tint(0.85), mat("#f2eee2", 0.5, coat=0.2)
        P.torso(wool, jeans, white, pose, 0.03)
        band(0.52, 0.47, 0.12, sleeve)
        band(0.56, 0.478, 0.03, wool)
        for side in (-1, 1):
            tube([(side * 0.17, -0.27, 1.48), (side * 0.06, -0.4, 1.22)], 0.05, sleeve)
        for z in (1.12, 0.96, 0.8):
            ball((0, -0.405, z), 0.028, gold)
        d_pad((0.21, -0.395, 1.13), 0.095, "#fff3d6")
        P.sleeves(sleeve, pose, 0.155)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(hand).lerp(Vector(elbow), 0.28), 0.142, wool)
        shoes(pose, wool)
    elif kind in ("basquete", "futebol"):
        P.torso(c, c if kind == "basquete" else white, white, pose, 0.0)
        if kind == "basquete":
            for side in (-1, 1):
                points = [(side * 0.33, -0.16, 1.4), (side * 0.43, 0.0, 1.16), (side * 0.36, 0.14, 1.38)]
                tube(points, 0.026, white)
            band(1.4, 0.23, 0.04, white)
            for path in ([(-0.13, 1.22), (0.11, 1.22), (-0.02, 0.92)],):
                tube([(x, -0.385, z) for x, z in path], 0.032, white, bezier=False)
            shorts(P, c, pose)
            shoes(pose, c, sock=white)
        else:
            short_sleeves(P, c, pose, trim=None)
            band(1.38, 0.28, 0.06, white)
            band(1.02, 0.452, 0.11, white)
            shorts(P, white, pose)
            shoes(pose, "#1a1a20", "#e9e4d8", sock=c)
    elif kind == "vestido":
        satin = P.tint(0.38, coat=0.4)
        if pose == "pe":
            lathe([(0.02, 0.22), (0.66, 0.2), (0.68, 0.25), (0.55, 0.5), (0.4, 0.78), (0.33, 0.92), (0.39, 1.12), (0.4, 1.28), (0.02, 1.3)], satin, squash=0.86)
            for i in range(14):
                a = i / 14 * 2 * math.pi
                ball((math.cos(a) * 0.62, math.sin(a) * 0.54, 0.24), (0.09, 0.09, 0.05), white)
            band(0.86, 0.36, 0.09, gold, 0.86)
        else:
            lathe([(0.02, 0.45), (0.46, 0.45), (0.44, 0.7), (0.34, 0.92), (0.39, 1.12), (0.4, 1.28), (0.02, 1.3)], satin, squash=0.84)
            for side in (-1, 1):
                tube([(side * 0.18, -0.1, 0.62), (side * 0.25, -0.62, 0.68), (side * 0.27, -0.8, 0.42)], [0.25, 0.26, 0.2], satin)
            band(0.86, 0.36, 0.09, gold, 0.84)
        for side in (-1, 1):
            ball((side * 0.4, 0, 1.33), (0.17, 0.17, 0.14), satin)
        ball((0, -0.37, 0.91), (0.075, 0.04, 0.075), satin)
        shoes(pose, satin, GOLD)
    elif kind == "kimono":
        P.torso(c, c, mat("#e8dcc4", 0.7), pose, 0.02)
        trim = mat("#1a1a22", 0.6)
        tube([(-0.26, -0.24, 1.46), (-0.02, -0.4, 1.14), (0.22, -0.36, 0.84)], 0.05, trim)
        tube([(0.26, -0.24, 1.46), (0.1, -0.37, 1.26), (0.0, -0.41, 1.12)], 0.05, trim)
        band(0.76, 0.468, 0.12, trim)
        ball((0, -0.4, 0.82), (0.09, 0.06, 0.07), trim)
        for side in (-1, 1):
            tube([(side * 0.02, -0.4, 0.8), (side * 0.09, -0.45, 0.62), (side * 0.12, -0.44, 0.46)], [0.045, 0.045, 0.04], trim)
        short_sleeves(P, c, pose, 0.19, 0.85)
        P.sleeves(mat("#efe8d6", 0.8), pose, 0.125)
        short_sleeves(P, c, pose, 0.19, 0.85)
    elif kind == "paladino":
        plate_white = mat("#e8ebf2", 0.22, 0.75, coat=0.5)
        P.torso(plate_white, mat("#c4cad6", 0.3, 0.9), plate_white, pose, 0.02)
        tabard = [(-0.21, 1.3), (0.21, 1.3), (0.24, 0.46), (0, 0.36), (-0.24, 0.46)]
        plate(tabard, 0.03, c, (0, -0.47, 0), bevel=0.015)
        tube([(x, -0.5, z) for x, z in (*tabard[1:], tabard[0])], 0.02, gold, bezier=False)
        d_pad((0, -0.52, 1.04), 0.14)
        belt("#c9a14a", "#fff2c9", 0.78)
        for side in (-1, 1):
            ball((side * 0.5, 0, 1.36), (0.28, 0.28, 0.2), plate_white)
            lathe([(0.2, -0.03), (0.29, -0.03), (0.29, 0.03), (0.2, 0.03)], gold, (side * 0.54, 0, 1.27), (0, side * 22, 0))
            ball((side * 0.55, -0.24, 1.38), 0.05, mat("#7fd8f2", 0.05, coat=1, glow=0.6))
        P.sleeves(plate_white, pose)
        gloves = mat("#c9a14a", 0.3, 1)
    elif kind == "barbaro":
        fur = mat("#6b4a2f", 0.95)
        P.torso(brown, mat("#4a3526", 0.8), fur, pose, 0.0) if False else None
        lathe([(0.3, 0.46), (0.5, 0.44), (0.46, 0.66), (0.4, 0.78)], fur, squash=0.82)
        for side in (-1, 1):
            if pose == "pe":
                tube([(side * 0.19, 0, 0.66), (side * 0.24, 0, 0.42)], [0.2, 0.18], mat("#4a3526", 0.8))
                lathe([(0.02, 0.0), (0.19, 0.0), (0.2, 0.05), (0.18, 0.18), (0.2, 0.34), (0.02, 0.38)], brown, (side * 0.25, 0.02, 0))
                ball((side * 0.264, -0.13, 0.1), (0.18, 0.25, 0.13), brown)
                for i in range(7):
                    a = i / 7 * 2 * math.pi
                    ball((side * 0.25 + math.cos(a) * 0.17, math.sin(a) * 0.17, 0.36), (0.09, 0.09, 0.08), fur)
            else:
                tube([(side * 0.2, -0.1, 0.62), (side * 0.27, -0.72, 0.66), (side * 0.28, -0.84, 0.3)], [0.2, 0.19, 0.17], mat("#4a3526", 0.8))
                ball((side * 0.29, -0.98, 0.05), (0.18, 0.28, 0.15), brown)
        belt(LEATHER, GOLD, 0.76)
        plate([(-0.16, 0.74), (0.16, 0.74), (0.13, 0.4), (0, 0.32), (-0.13, 0.4)], 0.04, c, (0, -0.42, 0), (4, 0, 0), 0.015)
        tube([(-0.36, -0.18, 1.38), (-0.04, -0.36, 1.1), (0.34, -0.24, 0.84)], 0.05, brown)
        ball((-0.03, -0.4, 1.09), (0.09, 0.04, 0.09), gold)
        rnd = random.Random(3)
        for i in range(24):
            a = i / 24 * 2 * math.pi
            ball((math.cos(a) * 0.45, math.sin(a) * 0.36, 1.4 + rnd.uniform(-0.03, 0.03)), (0.15, 0.14, 0.12), fur)
        for side, (elbow, hand) in P.hands(pose).items():
            tube([Vector(hand).lerp(Vector(elbow), 0.28), Vector(hand).lerp(Vector(elbow), 0.75)], 0.135, brown)
    elif kind == "sombra":
        hide = mat("#25222b", 0.55, coat=0.2)
        P.torso(hide, mat("#1d1b22", 0.7), mat("#15131a", 0.5), pose)
        lathe([(0.3, 0.48), (0.53, 0.44), (0.47, 0.7), (0.41, 0.84)], hide, squash=0.82)
        band(0.74, 0.462, 0.15, c)
        tube([(0.3, -0.24, 0.8), (0.36, -0.36, 0.6), (0.33, -0.36, 0.36)], [0.09, 0.1, 0.03], c)
        for a, b in (((-0.34, 1.38), (0.3, 0.9)), ((0.34, 1.38), (-0.3, 0.9))):
            tube([(a[0], -0.26, a[1]), (0, -0.4, 1.12), (b[0], -0.3, b[1])], 0.03, brown)
        plate([(0, 0.09), (0.05, 0), (0, -0.09), (-0.05, 0)], 0.04, steel, (0, -0.45, 1.12), bevel=0.012)
        for side in (-1, 1):
            for i in range(3):
                ball((side * (0.45 + i * 0.05), 0, 1.4 - i * 0.075), (0.2 - i * 0.015, 0.22 - i * 0.01, 0.07), steel if i == 2 else hide)
        P.sleeves(hide, pose, 0.135)
        for side, (elbow, hand) in P.hands(pose).items():
            tube([Vector(hand).lerp(Vector(elbow), 0.3), Vector(hand).lerp(Vector(elbow), 0.8)], 0.15, brown)
        gloves = mat("#15131a", 0.5)
    elif kind == "rei":
        velvet, ermine = P.tint(0.8), mat("#f6f1e6", 0.95)
        if pose == "pe":
            lathe([(0.02, 0.04), (0.64, 0.04), (0.65, 0.1), (0.54, 0.5), (0.45, 0.85), (0.43, 1.15), (0.38, 1.36), (0.2, 1.5), (0.02, 1.5)], velvet, squash=0.84)
            for i in range(20):
                a = i / 20 * 2 * math.pi
                ball((math.cos(a) * 0.62, math.sin(a) * 0.52, 0.1), (0.12, 0.12, 0.09), ermine)
            for z in (0.3, 0.52, 0.74):
                ball((0, -0.5 + z * 0.12, z), 0.03, gold)
        else:
            P.torso(velvet, velvet, mat("#3a2417", 0.4), pose, 0.02)
        rnd = random.Random(5)
        for i in range(22):
            a = i / 22 * 2 * math.pi
            ball((math.cos(a) * 0.47, math.sin(a) * 0.38, 1.36), (0.16, 0.15, 0.14), ermine)
            if i % 2:
                ball((math.cos(a) * 0.6, math.sin(a) * 0.52, 1.34 + rnd.uniform(-0.05, 0.05)), (0.02, 0.02, 0.035), dark)
        tube([(-0.24, -0.46, 1.32), (0, -0.55, 1.2), (0.24, -0.46, 1.32)], 0.026, gold)
        ball((0, -0.57, 1.14), 0.08, gold)
        ball((0, -0.63, 1.14), 0.045, mat("#d8263c", 0.05, coat=1, glow=0.3))
        P.sleeves(velvet, pose, 0.17)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(hand).lerp(Vector(elbow), 0.3), 0.17, ermine)
    elif kind == "explorador":
        P.torso(mat("#d9c39a", 0.8), mat("#7a6545", 0.8), brown, pose, 0.0)
        for side in (-1, 1):
            tube([(side * 0.27, -0.24, 1.42), (side * 0.27, -0.34, 1.05), (side * 0.3, -0.3, 0.72)], [0.09, 0.11, 0.1], c)
            box((side * 0.27, -0.45, 1.02), (0.17, 0.05, 0.15), c, bevel=0.02)
        tube([(-0.36, -0.14, 1.42), (0.02, -0.46, 1.08), (0.42, -0.24, 0.72)], 0.032, brown)
        box((0.5, -0.06, 0.66), (0.16, 0.34, 0.28), brown, bevel=0.05)
        belt(LEATHER, GOLD, 0.76)
        P.sleeves(mat("#d9c39a", 0.8), pose, 0.14)
    elif kind == "techwear":
        shell_black, line = mat("#14151c", 0.45, coat=0.4), P.tint(0.3)
        node = next(n for n in line.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Emission Color"].default_value, node.inputs["Emission Strength"].default_value = (1, 1, 1, 1), 0.8
        P.torso(shell_black, mat("#1d1f29", 0.6), mat("#101118", 0.35, coat=0.5), pose, 0.02)
        lathe([(0.22, 1.36), (0.36, 1.38), (0.4, 1.52), (0.36, 1.6), (0.28, 1.6)], shell_black, squash=0.9)
        tube([(0.03, -0.41, 1.4), (0.03, -0.42, 1.05), (0.03, -0.4, 0.62)], 0.012, steel)
        for side in (-1, 1):
            tube([(side * 0.34, -0.2, 1.4), (side * 0.2, -0.38, 1.24), (side * 0.2, -0.4, 0.94), (side * 0.34, -0.3, 0.78)], 0.02, line, bezier=False)
            box((side * 0.25, -0.4, 0.72), (0.18, 0.08, 0.15), mat("#262833", 0.6), bevel=0.02)
            ball((side * 0.46, 0, 1.33), (0.19, 0.2, 0.12), shell_black)
        P.sleeves(shell_black, pose, 0.15)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(hand).lerp(Vector(elbow), 0.42), 0.146, line)
    elif kind == "jaleco":
        P.torso(c, mat("#39415a", 0.75), mat("#2a2420", 0.4), pose, 0.0)
        for side in (-1, 1):
            tube([(side * 0.3, -0.2, 1.42), (side * 0.3, -0.31, 1.0), (side * 0.38, -0.27, 0.5 if pose == "pe" else 0.6)], [0.12, 0.13, 0.15], white)
            tube([(side * 0.28, 0.12, 1.36), (side * 0.36, 0.2, 0.9), (side * 0.42, 0.16, 0.5)], [0.14, 0.17, 0.17], white)
            ball((side * 0.45, 0, 1.33), (0.18, 0.2, 0.12), white)
        box((0.31, -0.455, 1.16), (0.13, 0.04, 0.12), white, bevel=0.015)
        for i, k in enumerate(("#2f7fd0", "#d23b2c")):
            tube([(0.28 + i * 0.05, -0.475, 1.2), (0.28 + i * 0.05, -0.475, 1.28)], 0.012, mat(k, 0.3))
        P.sleeves(white, pose, 0.15)
    return gloves


# Roupas que deixam pele à mostra: o app põe o corpo por baixo delas.
BARE = ("camiseta", "basquete", "futebol", "vestido", "barbaro")
OUTFITS = ("camiseta", "terno", "social", "jaqueta", "colegial", "basquete", "futebol", "vestido", "kimono", "paladino", "barbaro", "sombra", "rei", "explorador", "techwear", "jaleco")


# ---------------------------------------------------------------------------
# Chapéus
# ---------------------------------------------------------------------------


def headwear(P, kind):
    c, gold = P.tint(0.65), mat(GOLD, 0.22, 1)
    if kind == "gorro":
        wool = P.tint(0.95)
        shell(HEAD, 0.8, lambda _x, y, z: z - (0.32 - 0.3 * max(0, y)), wool, 0.06, (1.02, 0.98, 1.04))
        for i in range(30):
            a = i / 30 * 2 * math.pi
            y = math.sin(a)
            ball(HEAD + Vector((math.cos(a) * 0.79, y * 0.76, 0.3 - 0.24 * max(0, y))), (0.075, 0.075, 0.13), wool)
        ball(HEAD + Vector((0, 0.05, 0.92)), 0.17, mat("#f4efe4", 0.95))
    elif kind == "bandana":
        shell(HEAD, 0.785, lambda _x, y, z: z - (0.36 - 0.36 * (y + 1) / 2), c, 0.035, (1.02, 0.97, 0.99))
        tube([on_face(x, 0.24 + 0.06 * (1 - (x / 0.6) ** 2), 0.06)[0] for x in (-0.6, -0.3, 0, 0.3, 0.6)], 0.045, c)
        ball((0.36, 0.66, 2.22), 0.11, c)
        for tip in ((0.86, 0.74, 2.02), (0.72, 0.72, 1.8)):
            tube([(0.38, 0.68, 2.2), ((0.38 + tip[0]) / 2, 0.76, (2.24 + tip[2]) / 2), tip], [0.06, 0.1, 0.02], c)
        for x, z in ((-0.38, 0.5), (-0.1, 0.56), (0.2, 0.55), (-0.24, 0.4), (0.06, 0.42), (0.36, 0.42)):
            spot, turn = on_face(x, z, 0.09)
            ball(spot, (0.03, 0.012, 0.03), mat("#fff6e6", 0.6), turn)
    elif kind == "palha":
        straw = mat("#e2bd6b", 0.85)
        lathe([(0.02, -0.02), (1.02, -0.07), (1.12, -0.04), (1.05, 0.0), (0.72, 0.04), (0.02, 0.05)], straw, (0, 0.04, 2.48), (7, 0, 0))
        for r in (0.82, 0.92, 1.02):
            lathe([(r, -0.07), (r + 0.02, -0.055), (r, -0.04), (r - 0.02, -0.055)], mat("#c79c4a", 0.85), (0, 0.04, 2.5), (7, 0, 0), ring=True)
        lathe([(0.02, 0), (0.7, 0), (0.69, 0.22), (0.6, 0.4), (0.36, 0.48), (0.02, 0.5)], straw, (0, 0.04, 2.48), (7, 0, 0))
        lathe([(0.6, 0), (0.725, 0), (0.72, 0.16), (0.6, 0.16)], c, (0, 0.04, 2.51), (7, 0, 0))
    elif kind == "cowboy":
        felt = P.tint(0.8)
        mesh_rim = []
        for i in range(33):
            a = i / 32 * 2 * math.pi
            mesh_rim.append(Vector((math.cos(a) * 1.12, 0.04 + math.sin(a) * 0.9, 2.5 + 0.26 * math.cos(a) ** 2 - 0.05)))
        lathe([(0.02, -0.02), (0.74, -0.02), (0.76, 0.03), (0.02, 0.05)], felt, (0, 0.04, 2.47))
        for i in range(32):
            a, b = mesh_rim[i], mesh_rim[i + 1]
            tube([(a.x * 0.62, a.y * 0.72, 2.49), a.lerp(b, 0.5)], [0.09, 0.055], felt, caps=False)
        tube(mesh_rim, 0.05, felt, caps=False, bezier=False)
        lathe([(0.02, 0), (0.7, 0), (0.67, 0.26), (0.58, 0.46), (0.02, 0.5)], felt, (0, 0.04, 2.48))
        for side in (-1, 1):
            ball((side * 0.24, -0.02, 2.96), (0.34, 0.52, 0.13), felt, (0, side * -10, 0))
        lathe([(0.6, 0), (0.722, 0), (0.715, 0.1), (0.6, 0.1)], mat(LEATHER, 0.5), (0, 0.04, 2.52))
        ball((0, -0.69, 2.57), (0.07, 0.03, 0.07), gold)
    elif kind == "cartola":
        silk = P.tint(0.35, coat=0.6)
        lathe([(0.02, -0.02), (0.96, -0.02), (1.0, 0.03), (0.94, 0.05), (0.02, 0.05)], silk, (0, 0.02, 2.49), (6, 0, 0))
        lathe([(0.02, 0), (0.62, 0), (0.6, 0.35), (0.66, 0.76), (0.62, 0.8), (0.02, 0.8)], silk, (0, 0.02, 2.5), (6, 0, 0))
        lathe([(0.5, 0), (0.645, 0), (0.635, 0.15), (0.5, 0.15)], mat("#8c1f28", 0.5), (0, 0.02, 2.53), (6, 0, 0))
    elif kind == "tiara":
        points = [on_face(x, 0.42 + 0.1 * (1 - (x / 0.55) ** 2), 0.06)[0] for x in (-0.55, -0.28, 0, 0.28, 0.55)]
        tube(points, 0.028, gold)
        for x, tall in ((-0.36, 0.1), (-0.18, 0.17), (0, 0.27), (0.18, 0.17), (0.36, 0.1)):
            a = on_face(x, 0.42 + 0.1 * (1 - (x / 0.55) ** 2), 0.06)[0]
            tube([a, a + Vector((0, 0.03, tall))], [0.034, 0.014], gold)
            ball(a + Vector((0, 0.02, tall + 0.03)), 0.036 if x else 0.05, P.tint(0.08, coat=1))
    elif kind == "aureola":
        points = [HEAD + Vector((math.cos(a) * 0.44, math.sin(a) * 0.3 + 0.05, 1.06 + math.sin(a) * 0.05)) for a in [i / 40 * 2 * math.pi for i in range(41)]]
        tube(points, 0.05, mat("#ffe08a", 0.3, glow=3.2), caps=False, bezier=False)
    elif kind == "chifres":
        horn = P.tint(0.35, coat=0.6)
        for side in (-1, 1):
            tube([HEAD + Vector((side * 0.36, -0.2, 0.55)), HEAD + Vector((side * 0.66, -0.2, 0.86)), HEAD + Vector((side * 0.72, -0.24, 1.18)), HEAD + Vector((side * 0.56, -0.3, 1.42))], [0.15, 0.125, 0.08, 0.006], horn)
            for t, r in ((0.25, 0.15), (0.45, 0.13), (0.62, 0.105)):
                a, b = HEAD + Vector((side * 0.36, -0.2, 0.55)), HEAD + Vector((side * 0.76, -0.22, 1.12))
                ball(a.lerp(b, t) + Vector((side * 0.045 * math.sin(math.pi * t), 0, 0)), (r * 1.06, r * 1.06, 0.022), horn, (0, side * 42, 0))
    elif kind == "gato":
        fur = P.tint(0.8)
        points = [HEAD + Vector((math.cos(a) * 0.8, 0.0, math.sin(a) * 0.76)) for a in [math.pi * (0.08 + 0.84 * i / 12) for i in range(13)]]
        tube(points, 0.035, mat(INK, 0.5))
        for side in (-1, 1):
            base = HEAD + Vector((side * 0.46, -0.02, 0.62))
            plate([(-0.2, 0), (0.2, -0.04), (0.06, 0.38)][:: 1 if side == 1 else -1] if side == 1 else [(0.2, 0), (-0.2, -0.04), (-0.06, 0.38)][::-1], 0.12, fur, base, (0, side * 20, 0), 0.05)
            plate([(-0.1, 0.04), (0.11, 0.02), (0.04, 0.24)] if side == 1 else [(-0.04, 0.24), (-0.11, 0.02), (0.1, 0.04)], 0.03, mat("#ff9db5", 0.7), base + Vector((0, -0.1, 0)), (0, side * 20, 0), 0.02)
    elif kind == "viradinho":
        shell(HEAD, 0.8, lambda x, y, z: min(z - 0.3, max(0.24 - 1, math.hypot(x * 1.5, (z - 0.32) * 1.7) - 0.42 if y < 0 else 1)), c, 0.05, (1.02, 0.98, 0.98))
        tube([on_face(x, 0.235, 0.08)[0] for x in (-0.6, -0.3, 0, 0.3, 0.6)], 0.045, c)
        ball(HEAD + Vector((0, 0, 0.79)), (0.06, 0.06, 0.035), c)
        tube([HEAD + Vector((x, 0.7 + 0.2 * (1 - (x / 0.55) ** 2), 0.2)) for x in (-0.55, -0.28, 0, 0.28, 0.55)], 0.09, c)
    elif kind == "capacete":
        paint = P.tint(0.18, coat=1)
        shell(HEAD + Vector((0, 0.02, 0.02)), 0.94, lambda x, y, z: max(y - 0.05, z - 0.34, -0.56 - z + 0.0 * x), paint, 0.06, (1.0, 0.98, 1.0))
        shell(HEAD + Vector((0, 0.0, 0.05)), 0.97, lambda _x, y, z: min(z - 0.36, 0.7 - z, 0.1 - y), mat("#0f1016", 0.05, coat=1), 0.03, (1.0, 1, 1))
        for x in (-0.09, 0.09):
            tube([HEAD + Vector((x, math.sin(math.radians(a)) * 0.97, 0.02 + math.cos(math.radians(a)) * 0.98)) for a in (-36, 0, 40, 80, 110)], 0.03, mat("#f4f1ea", 0.3, coat=0.8))


HATS = ("gorro", "bandana", "palha", "cowboy", "cartola", "tiara", "aureola", "chifres", "gato", "viradinho", "capacete")


# ---------------------------------------------------------------------------
# Pescoço e pulso
# ---------------------------------------------------------------------------


def drape(drop, width=0.3, y=-0.42, top=1.44, n=15):
    """A curva de um cordão no peito, de ombro a ombro."""
    points = []
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        points.append(Vector((t * width, y + 0.2 * t**4 + 0.02, top - drop * (1 - t * t))))
    return points


def neckwear(P, kind):
    gold = mat(GOLD, 0.18, 1)
    if kind == "corrente":
        for i, p in enumerate(drape(0.3, 0.3, n=17)):
            ball(p, (0.042, 0.02, 0.03) if i % 2 else (0.026, 0.03, 0.036), gold)
        d_pad((0, -0.45, 1.08), 0.1)
    elif kind == "pingente":
        tube(drape(0.34, 0.24, -0.41), 0.012, mat("#2a1c14", 0.7))
        lathe([(0.003, -0.13), (0.075, 0.0), (0.05, 0.05), (0.003, 0.055)], P.tint(0.05, coat=1), (0, -0.45, 1.04), segments=6, subsurf=0)
        ball((0, -0.45, 1.11), 0.024, gold)
    elif kind == "gravata":
        silk = P.tint(0.4, coat=0.3)
        ball((0, -0.44, 1.4), (0.065, 0.045, 0.05), silk)
        tie_plate(silk, 1.37, -0.46, 0.52)
    elif kind == "borboleta":
        silk = P.tint(0.4, coat=0.3)
        for side in (-1, 1):
            tube([(side * 0.03, -0.46, 1.38), (side * 0.12, -0.47, 1.385), (side * 0.19, -0.45, 1.385)], [0.035, 0.075, 0.09], silk)
        ball((0, -0.48, 1.38), (0.045, 0.04, 0.05), silk)
    elif kind == "cachecol":
        wool = P.tint(0.92)
        points = [Vector((math.cos(a) * 0.42, math.sin(a) * 0.37 - 0.02, 1.45 + 0.03 * math.sin(a * 2))) for a in [i / 20 * 2 * math.pi for i in range(21)]]
        tube(points, 0.13, wool, caps=False, bezier=False)
        tube([(0.18, -0.38, 1.42), (0.23, -0.5, 1.2), (0.22, -0.46, 0.86)], [0.12, 0.12, 0.1], wool)
        for i in range(4):
            tube([(0.15 + i * 0.045, -0.47, 0.84), (0.14 + i * 0.05, -0.47, 0.74)], 0.014, wool)
    elif kind == "plaquetas":
        for i, p in enumerate(drape(0.36, 0.25, n=23)):
            ball(p, 0.014, mat(STEEL, 0.2, 1))
        for x, turn in ((-0.02, -8), (0.035, 12)):
            box((x, -0.45, 1.0), (0.1, 0.02, 0.16), mat(STEEL, 0.25, 1), (0, turn, 0), 0.03)
    elif kind == "medalha":
        ribbon = P.tint(0.6)
        for side in (-1, 1):
            tube([(side * 0.24, -0.28, 1.45), (side * 0.14, -0.41, 1.24), (side * 0.02, -0.44, 1.02)], 0.035, ribbon)
        lathe([(0.004, 0), (0.13, 0), (0.13, 0.035), (0.004, 0.035)], gold, (0, -0.44, 0.92), (90, 0, 0), subsurf=0)
        d_pad((0, -0.49, 0.92), 0.07, "#fff2c9")


NECK = ("corrente", "pingente", "gravata", "borboleta", "cachecol", "plaquetas", "medalha")


def wristwear(P, kind, pose):
    side = -1 if pose == "esq" else 1
    elbow, hand = (Vector(v) for v in P.hands(pose)[side])
    spot, along = hand.lerp(elbow, 0.42), (elbow - hand).normalized()
    turn = [math.degrees(v) for v in along.to_track_quat("Z", "Y").to_euler()]
    face_dir = (Vector((0, -1, 0.25)) - along * along.dot(Vector((0, -1, 0.25)))).normalized()

    def cuff(radius, half, material):
        lathe([(radius - 0.03, -half), (radius, -half), (radius, half), (radius - 0.03, half)], material, spot, turn, subsurf=0, ring=True)

    def dial(radius, material, face):
        out = [math.degrees(v) for v in face_dir.to_track_quat("Z", "Y").to_euler()]
        lathe([(0.004, 0), (radius, 0), (radius, 0.04), (0.004, 0.04)], material, spot + face_dir * 0.16, out, subsurf=0)
        lathe([(0.004, 0.035), (radius * 0.8, 0.035), (radius * 0.8, 0.05), (0.004, 0.05)], face, spot + face_dir * 0.16, out, subsurf=0)

    if kind == "relogio":
        gold = mat(GOLD, 0.2, 1)
        cuff(0.178, 0.05, gold)
        dial(0.095, gold, mat("#fbf6ea", 0.3))
        tube([spot + face_dir * 0.22, spot + face_dir * 0.22 + Vector((0.03, 0, 0.05))], 0.008, mat(INK, 0.4))
        tube([spot + face_dir * 0.22, spot + face_dir * 0.22 + Vector((-0.045, 0, 0.0))], 0.007, mat(INK, 0.4))
    elif kind == "inteligente":
        cuff(0.176, 0.055, P.tint(0.6))
        out = [math.degrees(v) for v in face_dir.to_track_quat("Z", "Y").to_euler()]
        box(spot + face_dir * 0.17, (0.17, 0.2, 0.05), mat("#17171f", 0.2, coat=1), out, 0.02)
        box(spot + face_dir * 0.198, (0.13, 0.16, 0.012), mat("#57e0c8", 0.3, glow=1.6), out, 0.01)
    elif kind == "pulseiras":
        for i, k in enumerate((None, "#2a1c14", None)):
            z = (i - 1) * 0.06
            for j in range(16):
                a = j / 16 * 2 * math.pi
                offset = Vector((math.cos(a) * 0.168, math.sin(a) * 0.168, z))
                offset.rotate(along.to_track_quat("Z", "Y"))
                ball(spot + offset, 0.032, mat(k, 0.4) if k else P.tint(0.25, coat=0.8))
    elif kind == "munhequeira":
        cuff(0.182, 0.1, P.tint(0.95))
        cuff(0.186, 0.02, mat("#f4f1ea", 0.9))
    elif kind == "bracelete":
        gold = mat(GOLD, 0.2, 1)
        cuff(0.178, 0.11, gold)
        for z in (-0.1, 0.1):
            offset = along * z
            lathe([(0.15, -0.018), (0.196, -0.018), (0.196, 0.018), (0.15, 0.018)], gold, spot + offset, turn, subsurf=0, ring=True)
        ball(spot + face_dir * 0.18, 0.05, P.tint(0.05, coat=1))


WRIST = ("relogio", "inteligente", "pulseiras", "munhequeira", "bracelete")


# ---------------------------------------------------------------------------
# Costas
# ---------------------------------------------------------------------------


def straps(material, radius=0.05, both=True):
    for side in (-1, 1) if both else (-1,):
        tube([(side * 0.27, 0.16, 1.46), (side * 0.29, -0.2, 1.46), (side * 0.3, -0.37, 1.16), (side * 0.38, -0.2, 0.84)], radius, material)


def cross_strap(material):
    tube([(-0.32, 0.1, 1.44), (-0.3, -0.24, 1.4), (0.02, -0.44, 1.1), (0.4, -0.22, 0.78)], 0.045, material)


def back(P, kind, front):
    """`front` é o que passa na frente da roupa (alças)."""
    c, leather, gold = P.tint(0.7), mat(LEATHER, 0.5), mat(GOLD, 0.25, 1)
    if kind == "mochila":
        if front:
            straps(c)
            return
        box((0, 0.56, 1.1), (1.24, 0.5, 1.12), c, bevel=0.2)
        tube([(-0.72, 0.52, 1.6), (0.72, 0.52, 1.6)], 0.17, mat("#d9c39a", 0.9))
        for side in (-1, 1):
            tube([(side * 0.46, 0.34, 1.6), (side * 0.46, 0.4, 1.78), (side * 0.46, 0.6, 1.76)], 0.03, leather)
        tube([(-0.12, 0.5, 1.78), (0, 0.5, 1.92), (0.12, 0.5, 1.78)], 0.035, leather)
        for side in (-1, 1):
            box((side * 0.68, 0.52, 0.88), (0.22, 0.36, 0.46), c, bevel=0.08)
    elif kind == "asas":
        if front:
            return
        feather = P.tint(0.7)
        for side in (-1, 1):
            for row, (count, reach, z0) in enumerate(((8, 1.5, 1.5), (6, 1.08, 1.42), (5, 0.72, 1.36))):
                for i in range(count):
                    t = i / (count - 1)
                    a = math.radians(66 - 96 * t)
                    tip = Vector((side * (0.3 + math.cos(a) * reach), 0.4 + row * -0.05, z0 + math.sin(a) * reach * 0.86))
                    base = Vector((side * (0.22 + 0.1 * (1 - t)), 0.42 - row * 0.05, z0 - 0.06 * i / count))
                    tube([base, base.lerp(tip, 0.6), tip], [0.09, 0.125 - row * 0.012, 0.03], feather)
    elif kind == "morcego":
        if front:
            return
        skin_wing, bone = P.tint(0.5), P.tint(0.35, coat=0.4)
        for side in (-1, 1):
            joint = Vector((side * 1.0, 0.44, 2.28))
            tips = [Vector((side * 1.72, 0.46, 1.86)), Vector((side * 1.5, 0.46, 1.2)), Vector((side * 1.0, 0.46, 0.82)), Vector((side * 0.34, 0.46, 0.92))]
            root = Vector((side * 0.2, 0.42, 1.4))
            outline = [(root.x, root.z), (joint.x, joint.z)]
            for a, b in zip(tips, tips[1:]):
                outline.append((a.x, a.z))
                for t in (0.25, 0.5, 0.75):
                    p = a.lerp(b, t)
                    pull = joint - p
                    p = p + pull * 0.24 * math.sin(math.pi * t)
                    outline.append((p.x, p.z))
            outline.append((tips[-1].x, tips[-1].z))
            plate(outline if side == -1 else outline[::-1], 0.03, skin_wing, (0, 0.46, 0), bevel=0.012)
            tube([root, joint], [0.08, 0.06], bone)
            for tip in tips:
                tube([joint, joint.lerp(tip, 0.5) + Vector((side * 0.05, 0, 0.03)), tip], [0.05, 0.036, 0.012], bone)
            tube([joint, joint + Vector((side * 0.02, -0.02, 0.24))], [0.05, 0.004], mat("#f0e4c8", 0.4))
    elif kind == "aljava":
        if front:
            cross_strap(leather)
            return
        tube([(0.9, 0.42, 1.84), (0.3, 0.44, 0.84)], 0.18, leather)
        lathe([(0.13, -0.04), (0.2, -0.04), (0.2, 0.04), (0.13, 0.04)], gold, (0.88, 0.42, 1.8), (0, 31, 0))
        for i, (dx, dz) in enumerate(((-0.09, 0.42), (0.03, 0.5), (0.13, 0.36))):
            a, b = Vector((0.9 + dx * 0.7, 0.42, 1.84)), Vector((1.1 + dx, 0.42, 1.86 + dz))
            tube([a, b], 0.018, mat("#c9a46a", 0.6))
            for turn in (-28, 28):
                box(b + Vector((0, 0, -0.03)), (0.12, 0.014, 0.19), c, (0, 24, turn), 0.01)
    elif kind == "laminas":
        if front:
            cross_strap(leather)
            return
        for side in (-1, 1):
            top, low = Vector((side * 1.12, 0.44, 2.24)), Vector((side * -0.66, 0.44, 0.5))
            tube([low, top.lerp(low, 0.28)], 0.06, mat("#17131c", 0.3, coat=0.8))
            tube([top.lerp(low, 0.27), top], 0.046, c)
            d = (top - low).normalized()
            lathe([(0.02, -0.02), (0.13, -0.02), (0.13, 0.02), (0.02, 0.02)], gold, top.lerp(low, 0.275), [math.degrees(v) for v in d.to_track_quat("Z", "Y").to_euler()], subsurf=0)
            ball(top, 0.055, gold)
    elif kind == "jato":
        if front:
            straps(mat("#2a2b36", 0.5), 0.045)
            return
        for side in (-1, 1):
            lathe([(0.02, -0.5), (0.2, -0.46), (0.25, -0.2), (0.25, 0.26), (0.16, 0.46), (0.02, 0.52)], P.tint(0.25, coat=0.8), (side * 0.46, 0.5, 1.22))
            lathe([(0.1, -0.1), (0.2, -0.1), (0.15, 0.06), (0.1, 0.06)], mat("#3a3d4a", 0.35, 0.9), (side * 0.46, 0.5, 0.72))
            tube([(side * 0.46, 0.5, 0.64), (side * 0.48, 0.5, 0.4), (side * 0.46, 0.5, 0.12)], [0.14, 0.1, 0.004], mat("#ffb347", 0.4, glow=4))
            tube([(side * 0.46, 0.49, 0.64), (side * 0.47, 0.49, 0.36)], [0.085, 0.004], mat("#fff4cf", 0.4, glow=6))
            band_z = 1.36
            lathe([(0.2, -0.04), (0.262, -0.04), (0.262, 0.04), (0.2, 0.04)], mat("#f4f1ea", 0.4), (side * 0.46, 0.5, band_z), subsurf=0)
    elif kind == "violao":
        if front:
            cross_strap(c)
            return
        wood, top = mat("#a8642c", 0.35, coat=0.7), mat("#e0a35a", 0.35, coat=0.7)
        axis = (0, -34, 0)
        for loc, size in (((-0.52, 0.46, 0.74), (0.46, 0.14, 0.42)), ((-0.24, 0.46, 1.16), (0.35, 0.14, 0.32))):
            ball(loc, size, wood, axis)
            ball((loc[0], loc[1] - 0.05, loc[2]), (size[0] * 0.94, 0.12, size[2] * 0.94), top, axis)
        tube([(-0.1, 0.44, 1.2), (1.02, 0.44, 2.16)], 0.065, mat("#4a2c18", 0.4))
        head_at = Vector((1.14, 0.44, 2.27))
        box(head_at, (0.17, 0.07, 0.34), wood, (0, 49, 0), 0.02)
        for i in range(3):
            for side in (-1, 1):
                offset = Vector((side * 0.11, 0, (i - 1) * 0.1))
                offset.rotate(Euler((0, math.radians(49), 0)))
                ball(head_at + offset, 0.028, gold)


BACK = ("mochila", "asas", "morcego", "aljava", "laminas", "jato", "violao")


# ---------------------------------------------------------------------------
# Mãos
# ---------------------------------------------------------------------------


def left_hand(P, kind):
    """O que se segura com a mão da esquerda de quem olha."""
    c, gold, steel, wood = P.tint(0.4, coat=0.4), mat(GOLD, 0.25, 1), mat(STEEL, 0.25, 1), mat(WOOD, 0.6)
    hand = Vector(P.hands("pe")[-1][1])
    x, y, z = hand

    def up(points, radius, material):
        tube([(x + a, y, z + b) for a, b in points], radius, material)

    if kind == "espada":
        blade(hand + Vector((0, 0, 0.2)), 1.5, 0.1, lean=-9)
        box(hand + Vector((0, 0, 0.18)), (0.46, 0.1, 0.09), gold)
        up(((0, -0.2), (0, 0.16)), 0.05, c)
        ball(hand + Vector((0, 0, -0.26)), 0.08, gold)
    elif kind == "montante":
        blade(hand + Vector((0, 0.02, 0.22)), 1.72, 0.17, "#8d95a6", -7)
        blade(hand + Vector((0, -0.005, 0.24)), 1.5, 0.05, "#dfe5ef", -7)
        box(hand + Vector((0, 0, 0.2)), (0.62, 0.12, 0.1), mat("#3a3f4d", 0.3, 1), bevel=0.03)
        ball(hand + Vector((0, -0.06, 0.2)), 0.07, P.tint(0.05, coat=1))
        up(((0.02, -0.38), (0, 0.16)), 0.05, mat("#2a1c18", 0.6))
        ball(hand + Vector((0.02, 0, -0.42)), 0.07, mat("#3a3f4d", 0.3, 1))
    elif kind == "katana":
        blade(hand + Vector((-0.04, 0, 0.17)), 1.62, 0.055, "#e3e7ee", -8, -0.12)
        lathe([(0.02, -0.02), (0.13, -0.02), (0.13, 0.02), (0.02, 0.02)], gold, hand + Vector((-0.03, 0, 0.17)), (0, -8, 0), subsurf=0)
        up(((0.05, -0.3), (-0.02, 0.16)), 0.05, c)
    elif kind == "sabre":
        blade(hand + Vector((0, 0, 0.12)), 1.25, 0.1, "#dfe4ea", -6, -0.3)
        tube([hand + Vector((0.17, -0.02, 0.12)), hand + Vector((0.22, -0.06, -0.04)), hand + Vector((0.05, -0.04, -0.2))], 0.035, gold)
        box(hand + Vector((0, 0, 0.13)), (0.36, 0.1, 0.06), gold, bevel=0.02)
        up(((0.03, -0.2), (0, 0.12)), 0.045, c)
    elif kind == "cristal":
        glow = P.tint(0.12, coat=1)
        node = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Emission Color"].default_value, node.inputs["Emission Strength"].default_value = (1, 1, 1, 1), 0.45
        for dx, dy, tall, w, lean in ((0, 0, 1.5, 0.15, -6), (0.12, 0.02, 0.86, 0.1, 9), (-0.13, 0.03, 0.7, 0.09, -20)):
            lathe([(0.004, 0), (w, 0.14), (w * 0.9, tall * 0.72), (0.004, tall)], glow, hand + Vector((dx, dy, 0.2)), (0, lean, 12), segments=6, subsurf=0)
        ball(hand + Vector((0, 0, 0.2)), (0.24, 0.16, 0.11), mat("#4a4458", 0.7))
        up(((0, -0.26), (0, 0.16)), 0.05, mat("#2a2436", 0.6))
    elif kind == "machado":
        up(((0, -0.71), (0, 1.06)), 0.05, wood)
        for side in (-1, 1):
            edge = [(0.04, 0.1), (0.2, 0.16), (0.34, 0.3), (0.42, 0.12), (0.44, -0.05), (0.38, -0.24), (0.28, -0.36), (0.18, -0.16), (0.04, -0.1)]
            edge = [(side * a * 0.95, b) for a, b in edge]
            plate(edge if side == 1 else edge[::-1], 0.04, steel, (x, y, 1.88), bevel=0.02)
        lathe([(0.02, -0.14), (0.085, -0.14), (0.085, 0.14), (0.02, 0.14)], c, (x, y, 1.88), subsurf=0)
    elif kind == "martelo":
        up(((0, -0.5), (0, 0.86)), 0.055, wood)
        box((x, y, 2.0), (0.62, 0.36, 0.4), mat("#8b93a3", 0.32, 1), bevel=0.05)
        for side in (-1, 1):
            box((x + side * 0.26, y, 2.0), (0.09, 0.4, 0.44), c, bevel=0.03)
        d_pad((x, y - 0.2, 2.0), 0.11)
    elif kind == "lanca":
        up(((0, -1.02), (0, 1.35)), 0.04, wood)
        plate([(0, 0.62), (0.13, 0.22), (0.05, 0), (-0.05, 0), (-0.13, 0.22)], 0.04, steel, (x, y, z + 1.32), bevel=0.018)
        ball((x, y, z + 1.32), (0.075, 0.075, 0.06), gold)
        tube([(x, y, z + 1.24), (x + 0.16, y, z + 1.12), (x + 0.2, y, z + 0.86)], [0.05, 0.07, 0.01], c)
    elif kind == "cajado":
        up(((0, -1.04), (0.02, -0.16), (-0.02, 0.64), (0, 1.04)), [0.05, 0.055, 0.05, 0.06], wood)
        for i in range(4):
            a = i * math.pi / 2
            dx, dy = math.cos(a), math.sin(a)
            tube([(x, y, 2.05), (x + dx * 0.17, y + dy * 0.17, 2.2), (x + dx * 0.16, y + dy * 0.16, 2.42), (x + dx * 0.05, y + dy * 0.05, 2.52)], [0.05, 0.04, 0.03, 0.012], wood)
        orb = P.tint(0.1, coat=1)
        node = next(n for n in orb.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Emission Color"].default_value, node.inputs["Emission Strength"].default_value = (1, 1, 1, 1), 1.1
        ball((x, y, 2.32), 0.13, orb)
    elif kind == "cetro":
        up(((0, -0.62), (0, 0.86)), 0.045, gold)
        for b in (-0.62, -0.2, 0.22, 0.78):
            ball((x, y, z + b), (0.075, 0.075, 0.05), gold)
        for i in range(6):
            a = i / 6 * 2 * math.pi
            tube([(x, y, z + 0.84), (x + math.cos(a) * 0.15, y + math.sin(a) * 0.15, z + 0.98), (x + math.cos(a) * 0.05, y + math.sin(a) * 0.05, z + 1.18)], [0.03, 0.026, 0.012], gold)
        ball((x, y, z + 1.0), 0.1, P.tint(0.05, coat=1))
        d_pad((x, y, z + 1.27), 0.09)
    elif kind == "arco":
        tube([(x + 0.34, y, z + 1.0), (x + 0.12, y, z + 0.82), (x - 0.06, y, z + 0.35), (x, y, z), (x - 0.06, y, z - 0.35), (x + 0.12, y, z - 0.82), (x + 0.34, y, z - 1.0)], [0.022, 0.04, 0.05, 0.055, 0.05, 0.04, 0.022], mat(WOOD, 0.4, coat=0.5))
        tube([(x + 0.34, y, z + 1.0), (x + 0.33, y, z - 1.0)], 0.008, mat("#f2ead8", 0.6), caps=False, bezier=False)
        up(((-0.01, -0.13), (0.0, 0.13)), 0.066, c)
    elif kind == "varinha":
        up(((0.02, -0.12), (-0.03, 0.62)), [0.045, 0.02], wood)
        star = [(math.sin(i * math.pi / 5) * (0.17 if i % 2 == 0 else 0.075), math.cos(i * math.pi / 5) * (0.17 if i % 2 == 0 else 0.075)) for i in range(10)]
        plate(star, 0.05, mat("#ffd873", 0.3, glow=2), (x - 0.03, y, z + 0.76), (0, 10, 0), 0.02)
    elif kind == "guitarra":
        body_mat = P.tint(0.15, coat=1)
        for loc, size in (((0.12, -0.02, -0.34), (0.3, 0.08, 0.27)), ((0.0, -0.02, -0.02), (0.22, 0.08, 0.2))):
            ball(hand + Vector(loc), size, body_mat, (0, 18, 0))
        for side in (-1, 1):
            tube([hand + Vector((side * 0.12 - 0.02, -0.02, 0.04)), hand + Vector((side * 0.24 - 0.06, -0.02, 0.24))], [0.09, 0.02], body_mat)
        tube([hand + Vector((-0.02, -0.08, 0.1)), hand + Vector((-0.4, -0.08, 1.24))], 0.05, mat("#3a2417", 0.4))
        box(hand + Vector((-0.45, -0.08, 1.38)), (0.17, 0.06, 0.3), body_mat, (0, -18, 0), 0.02)
        for i in range(2):
            box(hand + Vector((0.03 + i * 0.05, -0.105, -0.1 - i * 0.16)), (0.2, 0.03, 0.05), mat("#f4f1ea", 0.4), (0, 18, 0), 0.01)
    elif kind == "microfone":
        up(((0.02, -0.2), (-0.03, 0.3)), [0.04, 0.055], mat(INK, 0.35, coat=0.5))
        ball(hand + Vector((-0.05, 0, 0.42)), 0.125, mat("#9aa1b0", 0.4, 1))
        lathe([(0.06, -0.025), (0.128, -0.025), (0.128, 0.025), (0.06, 0.025)], c, hand + Vector((-0.045, 0, 0.385)), (0, -6, 0), subsurf=0)
    elif kind == "lanterna":
        points = [hand + Vector((math.cos(a) * 0.12, 0, -0.12 + math.sin(a) * 0.12)) for a in [math.pi * i / 8 for i in range(9)]]
        tube(points, 0.016, gold)
        lathe([(0.02, 0.06), (0.17, 0.02), (0.18, -0.02), (0.02, -0.02)], c, hand + Vector((0, 0, -0.14)))
        lathe([(0.02, 0), (0.13, 0), (0.15, -0.14), (0.13, -0.28), (0.02, -0.28)], mat("#ffd98a", 0.2, glow=2.6), hand + Vector((0, 0, -0.16)))
        for i in range(4):
            a = math.pi / 4 + i * math.pi / 2
            tube([hand + Vector((math.cos(a) * 0.15, math.sin(a) * 0.15, -0.15)), hand + Vector((math.cos(a) * 0.15, math.sin(a) * 0.15, -0.45))], 0.016, gold)
        lathe([(0.02, 0.02), (0.18, 0.02), (0.18, -0.04), (0.02, -0.04)], c, hand + Vector((0, 0, -0.46)))

    elif kind == "foice":
        up(((0.02, -1.0), (0.0, 0.0), (-0.03, 1.25)), 0.045, mat("#2f2830", 0.5))
        edge = [(0.12, 0.06), (-0.1, 0.24), (-0.46, 0.3), (-0.8, 0.16), (-1.02, -0.16), (-0.78, 0.02), (-0.46, 0.1), (-0.14, 0.02), (0.12, -0.08)]
        plate([(a * 0.62, b) for a, b in edge], 0.045, steel, (x - 0.02, y, z + 1.24), bevel=0.018)
        ball((x - 0.03, y - 0.03, z + 1.27), 0.085, c)
        for b in (-0.7, 0.55):
            ball((x, y, z + b), (0.07, 0.07, 0.045), gold)
    elif kind == "tridente":
        up(((0, -1.02), (0, 1.0)), 0.042, gold)
        tube([(x - 0.24, y, z + 1.42), (x - 0.23, y, z + 1.12), (x, y, z + 1.0), (x + 0.23, y, z + 1.12), (x + 0.24, y, z + 1.42)], 0.042, gold)
        for dx, h in ((-0.24, 1.38), (0, 1.36), (0.24, 1.38)):
            plate([(0, 0.26 if dx else 0.36), (0.075, 0.05), (0.03, 0), (-0.03, 0), (-0.075, 0.05)], 0.05, gold, (x + dx, y, z + h), bevel=0.016)
        tube([(x, y, z + 1.0), (x, y, z + 1.4)], 0.04, gold)
        ball((x, y - 0.03, z + 1.02), 0.085, P.tint(0.05, coat=1))
    elif kind == "alabarda":
        up(((0, -1.0), (0, 1.3)), 0.045, wood)
        blade_edge = [(-0.04, 0.2), (-0.3, 0.32), (-0.42, 0.06), (-0.36, -0.24), (-0.04, -0.12)]
        plate(blade_edge, 0.045, steel, (x, y, z + 0.98), bevel=0.02)
        plate([(0.04, 0.09), (0.26, 0.0), (0.04, -0.09)], 0.045, steel, (x, y, z + 0.98), bevel=0.016)
        plate([(0, 0.4), (0.08, 0.06), (0.04, 0), (-0.04, 0), (-0.08, 0.06)], 0.045, steel, (x, y, z + 1.24), bevel=0.016)
        lathe([(0.02, -0.15), (0.075, -0.15), (0.075, 0.15), (0.02, 0.15)], c, (x, y, z + 0.98), subsurf=0)
        tube([(x, y, z + 0.78), (x + 0.13, y, z + 0.68), (x + 0.15, y, z + 0.44)], [0.05, 0.07, 0.01], c)
    elif kind == "mangual":
        up(((0.03, -0.32), (-0.02, 0.62)), 0.05, wood)
        ball((x - 0.02, y, z + 0.64), 0.065, steel)
        end = Vector((x - 0.4, y, z + 0.76))
        for i in range(6):
            t = i / 5
            p = Vector((x - 0.02, y, z + 0.66)).lerp(end, t) + Vector((0, 0, 0.2 * math.sin(math.pi * t)))
            ball(p, (0.036, 0.025, 0.036), steel)
        ball(end + Vector((-0.06, 0, -0.18)), 0.17, c)
        for i in range(14):
            h = 1 - 2 * (i + 0.5) / 14
            a = i * 2.4
            d = Vector((math.cos(a) * math.sqrt(1 - h * h), math.sin(a) * math.sqrt(1 - h * h), h))
            q = end + Vector((-0.06, 0, -0.18))
            tube([q + d * 0.14, q + d * 0.25], [0.045, 0.003], steel, bezier=False)
    elif kind == "besta":
        body = hand + Vector((0, -0.1, 0.2))
        tube([body + Vector((0.12, 0, -0.42)), body + Vector((-0.06, 0, 0.42))], 0.06, wood)
        for side in (-1, 1):
            tube([body + Vector((-0.05, -0.02, 0.36)), body + Vector((side * 0.28 - 0.04, -0.02, 0.38)), body + Vector((side * 0.46 - 0.03, -0.02, 0.14))], [0.05, 0.042, 0.022], c)
            tube([body + Vector((side * 0.46 - 0.03, -0.02, 0.14)), body + Vector((0.02, -0.06, -0.02))], 0.008, mat("#f2ead8", 0.6), caps=False, bezier=False)
        tube([body + Vector((0.02, -0.075, -0.04)), body + Vector((-0.09, -0.075, 0.6))], 0.018, mat("#c9a46a", 0.6))
        plate([(0, 0.13), (0.055, 0), (-0.055, 0)], 0.03, steel, body + Vector((-0.09, -0.075, 0.58)), (0, -9, 0), 0.01)
        ball(body + Vector((0.01, -0.08, 0.1)), 0.04, gold)
    elif kind == "canhao":
        # canhão de braço, com o miolo aceso
        d = Vector((-0.42, -0.2, 0.82)).normalized()
        turn = [math.degrees(v) for v in d.to_track_quat("Z", "Y").to_euler()]
        lathe([(0.02, -0.24), (0.17, -0.2), (0.21, 0.06), (0.21, 0.36), (0.02, 0.36)], c, hand, turn)
        lathe([(0.14, 0.34), (0.25, 0.34), (0.25, 0.46), (0.14, 0.46)], mat("#3a3d4a", 0.35, 0.8), hand, turn, subsurf=0)
        lathe([(0.02, 0.36), (0.15, 0.36), (0.13, 0.45), (0.02, 0.47)], mat("#7ff3ff", 0.3, glow=1.6), hand, turn, subsurf=0)
        for h in (0.02, 0.2):
            lathe([(0.18, h), (0.222, h), (0.222, h + 0.035), (0.18, h + 0.035)], mat("#7ff3ff", 0.3, glow=1.1), hand, turn, subsurf=0)
    elif kind == "adaga":
        plate([(-0.02, 0), (-0.11, 0.2), (-0.03, 0.42), (-0.08, 0.6), (0.0, 0.82), (0.07, 0.56), (0.04, 0.4), (0.1, 0.2), (0.03, 0)], 0.035, steel, hand + Vector((0, 0, 0.16)), (0, -10, 0), 0.016)
        box(hand + Vector((0, 0, 0.15)), (0.3, 0.09, 0.06), gold, (0, -8, 0), 0.02)
        up(((0.03, -0.18), (0, 0.13)), 0.045, c)
        ball(hand + Vector((0.035, 0, -0.21)), 0.055, gold)
    elif kind == "leque":
        ribs = [math.radians(-78 + i * 19.5) for i in range(9)]
        for i, a in enumerate(ribs):
            tip = Vector((math.sin(a) * 0.62, -0.02, math.cos(a) * 0.62))
            tube([hand, hand + tip], [0.02, 0.012], mat("#2f2830", 0.5))
        outline = [(math.sin(a) * 0.6, math.cos(a) * 0.6) for a in [math.radians(-78 + i * 6.5) for i in range(25)]]
        outline += [(math.sin(a) * 0.24, math.cos(a) * 0.24) for a in [math.radians(78 - i * 6.5) for i in range(25)]]
        plate(outline, 0.02, c, hand, bevel=0.008)
        tube([hand + Vector((math.sin(a) * 0.6, -0.02, math.cos(a) * 0.6)) for a in [math.radians(-78 + i * 6.5) for i in range(25)]], 0.022, gold, bezier=False)
        ball(hand + Vector((0, -0.03, 0)), 0.04, gold)


LEFT = ("espada", "montante", "katana", "sabre", "cristal", "machado", "martelo", "lanca", "cajado", "cetro", "arco", "varinha", "guitarra", "microfone", "lanterna", "foice", "tridente", "alabarda", "mangual", "besta", "canhao", "adaga", "leque")


def right_hand(P, kind):
    """O que se segura com a mão da direita de quem olha."""
    c, gold, steel = P.tint(0.35, coat=0.6), mat(GOLD, 0.25, 1), mat(STEEL, 0.25, 1)
    hand = Vector(P.hands("pe")[1][1])
    if kind == "controle":
        P.controller(hand + Vector((-0.2, -0.12, 0.05)), P.NEUTRAL, (30, -8, 0))
        P.dye(P.NEUTRAL)
    elif kind == "escudo":
        outline = [(-0.4, 0.42), (-0.2, 0.47), (0, 0.52), (0.2, 0.47), (0.4, 0.42), (0.4, 0.05), (0.33, -0.22), (0.18, -0.42), (0, -0.56), (-0.18, -0.42), (-0.33, -0.22), (-0.4, 0.05)]
        plate([(a * 1.12, b * 1.1) for a, b in outline], 0.06, gold, (0.74, -0.47, 0.92), (0, 0, 14), 0.02)
        plate(outline, 0.09, c, (0.735, -0.5, 0.92), (0, 0, 14), 0.02)
        d_pad((0.72, -0.575, 0.96), 0.2, rot=(0, 0, 14))
    elif kind == "broquel":
        wood = mat("#7a4c2a", 0.6)
        lathe([(0.02, 0), (0.46, 0), (0.46, 0.06), (0.02, 0.1)], c, (0.72, -0.44, 0.92), (90, 0, 14))
        for i in range(8):
            a = i / 8 * 2 * math.pi
            tube([(0.72, -0.545, 0.92), (0.72 + math.cos(a) * 0.4, -0.52 + math.cos(a) * 0.1, 0.92 + math.sin(a) * 0.4)], 0.022, wood)
        lathe([(0.42, 0), (0.5, 0), (0.5, 0.09), (0.42, 0.09)], steel, (0.72, -0.44, 0.92), (90, 0, 14), subsurf=0)
        ball((0.7, -0.56, 0.92), (0.14, 0.1, 0.14), steel)
    elif kind == "orbe":
        orb = P.tint(0.08, coat=1)
        node = next(n for n in orb.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Emission Color"].default_value, node.inputs["Emission Strength"].default_value = (1, 1, 1, 1), 0.9
        spot = hand + Vector((0.14, -0.12, 0.34))
        ball(spot, 0.17, orb)
        for tilt in (24, -40):
            points = []
            for i in range(33):
                a = i / 32 * 2 * math.pi
                v = Vector((math.cos(a) * 0.27, math.sin(a) * 0.27, 0))
                v.rotate(Euler((math.radians(tilt), math.radians(tilt * 0.4), 0)))
                points.append(spot + v)
            tube(points, 0.011, mat("#ffffff", 0.3, glow=1.6), caps=False, bezier=False)
    elif kind == "portatil":
        base = hand + Vector((-0.16, -0.16, 0.08))
        box(base, (0.62, 0.09, 0.3), c, (28, 0, 0), 0.06)
        box(base + Vector((0, -0.05, 0.02)), (0.34, 0.03, 0.22), mat("#5fe0c8", 0.2, glow=1.1), (28, 0, 0), 0.01)
        d_pad(base + Vector((-0.235, -0.06, 0.03)), 0.05, "#1a1a22", (28, 0, 0))
        for dx, dz in ((0.215, 0.05), (0.255, 0.0)):
            ball(base + Vector((dx, -0.062, dz)), (0.024, 0.015, 0.024), mat("#1a1a22", 0.4))
    elif kind == "caneca":
        base = hand + Vector((0.0, -0.17, -0.06))
        lathe([(0.02, 0), (0.14, 0), (0.15, 0.03), (0.15, 0.28), (0.13, 0.28), (0.12, 0.05), (0.02, 0.05)], c, base)
        lathe([(0.004, 0.235), (0.13, 0.235), (0.13, 0.25), (0.004, 0.25)], mat("#4a2a18", 0.3), base, subsurf=0)
        tube([base + Vector((0.14, 0, 0.22)), base + Vector((0.27, 0, 0.18)), base + Vector((0.14, 0, 0.06))], 0.028, c)
        for i in range(2):
            tube([base + Vector((-0.04 + i * 0.08, 0, 0.34)), base + Vector((0.0 + i * 0.08, 0, 0.46)), base + Vector((-0.04 + i * 0.08, 0, 0.6))], [0.02, 0.026, 0.004], see_through("#ffffff", 0.4))
    elif kind == "celular":
        box(hand + Vector((0.0, -0.15, 0.14)), (0.21, 0.035, 0.4), c, (8, -10, 0), 0.03)
        box(hand + Vector((0.0, -0.172, 0.14)), (0.175, 0.02, 0.345), mat("#8fd3ff", 0.2, glow=0.9), (8, -10, 0), 0.012)
    elif kind == "pocao":
        base = hand + Vector((0.02, -0.18, -0.08))
        lathe([(0.02, 0), (0.13, 0.01), (0.19, 0.12), (0.15, 0.25), (0.055, 0.31), (0.055, 0.42), (0.075, 0.43), (0.075, 0.46), (0.02, 0.46)], see_through("#e8f6ff", 0.32), base)
        lathe([(0.02, 0.015), (0.12, 0.025), (0.175, 0.12), (0.15, 0.21), (0.02, 0.215)], P.tint(0.1, coat=1), base)
        lathe([(0.02, 0.43), (0.05, 0.43), (0.06, 0.53), (0.02, 0.53)], mat("#a8763e", 0.8), base)
    elif kind == "trofeu":
        base = hand + Vector((0.02, -0.16, 0.02))
        lathe([(0.02, 0), (0.12, 0), (0.12, 0.05), (0.04, 0.09), (0.035, 0.2), (0.14, 0.3), (0.19, 0.52), (0.17, 0.52), (0.02, 0.34)], gold, base)
        box(base + Vector((0, 0, -0.05)), (0.28, 0.2, 0.12), mat("#2a1c18", 0.4), bevel=0.02)
        for side in (-1, 1):
            tube([base + Vector((side * 0.17, 0, 0.47)), base + Vector((side * 0.3, 0, 0.42)), base + Vector((side * 0.13, 0, 0.29))], 0.02, gold)
        d_pad(base + Vector((0, -0.165, 0.42)), 0.06, "#fff2c9")
    elif kind == "estrela":
        star = []
        for i in range(8):
            a, r = i * math.pi / 4, 0.3 if i % 2 == 0 else 0.09
            star.append((math.sin(a) * r, math.cos(a) * r))
        plate(star, 0.03, steel, hand + Vector((0.12, -0.17, 0.05)), (0, 12, 10), 0.012)
        ball(hand + Vector((0.12, -0.19, 0.05)), (0.05, 0.03, 0.05), c)


RIGHT = ("controle", "escudo", "broquel", "orbe", "portatil", "caneca", "celular", "pocao", "trofeu", "estrela")
