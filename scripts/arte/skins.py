"""Skins completas do guarda-roupa (ADR-094): roupa, luvas e arma, e o que vai na cabeça.

Usado por `personagem.py skins`. Personagens nossos, inspirados em tipos de jogo; nenhum copia
personagem conhecido. `P` é o módulo personagem (peças e mãos em comum).
"""

import math

from base import *  # noqa: F403
from herois import GOLD, STEEL, WOOD, blade, d_pad
from luzes import FESTA, estrela, fio, lampada
import carnaval
import celebracoes
import colecoes
import festas
import lendas
import oficios

SKINS = ("arcade", "neon", "cristal", "dragao", "cacador", "detetive", "cyber", "solar", "tempo", "cabra", "natal", "frevo", *festas.KINDS, *lendas.LENDAS, *colecoes.KINDS, *celebracoes.NOVAS, *oficios.SKINS)
CYAN, PINK = "#3fe0ff", "#ff4fb0"


def glow(color, power=4):
    return mat(color, 0.3, glow=power)


def shard(base, tip, width, material):
    """Cristal: prisma que afina numa ponta."""
    base, tip = Vector(base), Vector(tip)
    tube([base, base.lerp(tip, 0.55), tip], [width, width * 0.85, 0.004], material, bezier=False)


def ring(z, inner, outer, height, material, squash=0.82):
    lathe([(inner, z), (outer, z), (outer, z + height), (inner, z + height)], material, squash=squash, subsurf=0)


def gear(loc, radius, material, rot=(0, 0, 0), teeth=10):
    outline = []
    for i in range(teeth * 4):
        a = i / (teeth * 4) * 2 * math.pi
        r = radius if i % 4 < 2 else radius * 0.78
        outline.append((math.sin(a) * r, math.cos(a) * r))
    plate(outline, 0.03, material, loc, rot, 0.006)


def disc_front(loc, radius, material, depth=0.03, rot=(90, 0, 0)):
    lathe([(0.004, 0), (radius, 0), (radius, depth), (0.004, depth)], material, loc, rot, subsurf=0)


def goat_horn(base, side, size, material, y=0.0):
    """Chifre de cabra em curva, com os anéis; `base` é onde ele nasce."""
    base = Vector(base)
    points, radii = [], []
    for i in range(19):
        t = i / 18
        a, r = math.radians(168 - 262 * t), size * (0.62 - 0.26 * t)
        points.append(base + Vector((side * (size * 0.6 + math.cos(a) * r), y * t, math.sin(a) * r)))
        radii.append(size * (0.25 * (1 - t) ** 0.8 + 0.02))
    tube(points, radii, material, bezier=False)
    for i in range(2, 13, 2):
        ahead = points[i + 1] - points[i - 1]
        turn = (0, math.degrees(math.atan2(ahead.x, ahead.z)), 0)
        lathe([(0.02, -size * 0.045), (radii[i] * 1.16, -size * 0.045), (radii[i] * 1.16, size * 0.045), (0.02, size * 0.045)], material, points[i], turn, subsurf=0)


def goat_medal(loc, radius, back="#c8231c"):
    """Medalhão com a cabeça da cabra em relevo e a franja, para pendurar."""
    x, y, z = loc
    gold, red = mat(GOLD, 0.25, 1, glow=0.15), mat("#e23b2a", 0.6)
    lathe([(0.004, 0), (radius, 0), (radius, radius * 0.16), (0.004, radius * 0.16)], gold, (x, y, z), (90, 0, 0), subsurf=0)
    lathe([(0.004, 0), (radius * 0.86, 0), (radius * 0.86, radius * 0.05), (0.004, radius * 0.05)], mat(back, 0.4, coat=0.6, glow=0.25), (x, y - radius * 0.16, z), (90, 0, 0), subsurf=0)
    front = y - radius * 0.26
    ball((x, front, z - radius * 0.02), (radius * 0.24, radius * 0.12, radius * 0.27), gold)
    ball((x, front - radius * 0.05, z - radius * 0.27), (radius * 0.15, radius * 0.11, radius * 0.17), gold)
    tube([(x, front, z - radius * 0.38), (x, front, z - radius * 0.62)], [radius * 0.07, radius * 0.01], gold)
    for side in (-1, 1):
        ball((x + side * radius * 0.33, front, z + radius * 0.02), (radius * 0.16, radius * 0.05, radius * 0.07), gold)
        goat_horn((x + side * radius * 0.08, front, z + radius * 0.26), side, radius * 0.4, gold)
    tube([(x, y, z - radius), (x, y, z - radius * 2.0)], [radius * 0.06, radius * 0.17], red)


def outfit(P, kind, pose):
    if kind in lendas.LENDAS:
        return lendas.outfit(P, kind, pose)
    if kind in colecoes.KINDS:
        return colecoes.outfit(P, kind, pose)
    if kind in celebracoes.NOVAS:
        return celebracoes.outfit(P, kind, pose)
    if kind in oficios.SKINS:
        return oficios.outfit(P, kind, pose)
    if kind == "frevo":
        return carnaval.outfit(P, pose)
    if kind in festas.KINDS:
        return festas.outfit(P, kind, pose)
    c, gold, steel = P.tint(0.6), mat(GOLD, 0.25, 1), mat(STEEL, 0.28, 1)
    dark = mat("#17171f", 0.5, coat=0.3)
    gloves = None
    if kind == "arcade":
        P.torso(c, mat("#23233a", 0.7), mat("#f2efe6", 0.5), pose, 0.03)
        for side in (-1, 1):
            tube([(side * 0.15, -0.34, 1.44), (side * 0.12, -0.4, 1.05), (side * 0.14, -0.38, 0.6)], 0.035, mat("#f2efe6", 0.6))
            ball((side * 0.47, 0, 1.33), (0.19, 0.2, 0.12), mat("#f2efe6", 0.5))
        box((0, -0.41, 1.12), (0.44, 0.1, 0.32), dark, bevel=0.04)
        for x, z, k in ((0, 1.2, CYAN), (-0.05, 1.15, CYAN), (0, 1.15, CYAN), (0.05, 1.15, CYAN), (-0.1, 1.1, CYAN), (-0.05, 1.1, PINK), (0, 1.1, CYAN), (0.05, 1.1, PINK), (0.1, 1.1, CYAN), (-0.1, 1.05, CYAN), (0.1, 1.05, CYAN)):
            box((x, -0.468, z), (0.044, 0.02, 0.044), glow(k, 2.5), bevel=0.004)
        P.sleeves(mat("#f2efe6", 0.6), pose, 0.15)
    elif kind == "neon":
        P.torso(dark, mat("#1d1d28", 0.4, coat=0.5), c, pose)
        for side in (-1, 1):
            tube([(side * 0.32, -0.2, 1.42), (side * 0.2, -0.36, 1.12), (side * 0.3, -0.3, 0.62)], 0.024, glow(CYAN))
            ball((side * 0.46, 0, 1.33), (0.2, 0.21, 0.13), c)
            for y in ((0.45, -0.3), (0.62, -0.18)):
                if pose == "pe":
                    ball((side * 0.29, -0.19, y[0]), (0.05, 0.03, 0.04), glow(CYAN, 3))
        ring(1.4, 0.2, 0.33, 0.12, c)
        d_pad((0, -0.4, 1.2), 0.1, "#ffffff")
        ring(0.72, 0.3, 0.45, 0.045, glow(PINK, 3))
        P.sleeves(c, pose, 0.145)
        gloves = mat("#2a2a38", 0.4)
    elif kind == "cristal":
        ice = mat("#7fd8f2", 0.08, 0.15, coat=1, glow=0.35)
        deep = mat("#24507e", 0.25, 0.7, coat=0.6)
        P.torso(deep, mat("#1c3a5e", 0.4, 0.6), mat("#5fb4d6", 0.2, 0.4, coat=1), pose)
        lathe([(0.3, 0.52), (0.52, 0.48), (0.46, 0.74), (0.4, 0.86)], c, squash=0.8)
        belt("#dfeffa", "#7fe6ff", 0.84)
        for side in (-1, 1):
            for dx, dz, w in ((0.0, 0.0, 0.12), (0.12, -0.05, 0.09), (-0.1, 0.02, 0.08)):
                shard((side * (0.42 + dx), -0.02, 1.28 + dz), (side * (0.62 + dx * 2.2), 0.02, 1.72 + dz), w, ice)
        plate([(0, 0.2), (0.12, 0.05), (0, -0.2), (-0.12, 0.05)], 0.06, glow("#a8f2ff", 1.8), (0, -0.4, 1.14), bevel=0.02)
        P.sleeves(deep, pose)
        gloves = mat("#9fe3f7", 0.15, 0.3, coat=1)
    elif kind == "dragao":
        scale, shadow = P.tint(0.35, coat=0.6), mat("#2a1416", 0.5)
        P.torso(shadow, mat("#2a1416", 0.6), scale, pose)
        for row in range(4):
            for i in range(7):
                a = math.radians(-66 + i * 22 + (11 if row % 2 else 0))
                ball((math.sin(a) * 0.45, -math.cos(a) * 0.37, 0.92 + row * 0.125), (0.1, 0.05, 0.095), scale)
        lathe([(0.3, 0.52), (0.52, 0.48), (0.47, 0.72), (0.42, 0.84)], scale, squash=0.8)
        belt("#1d0f10", GOLD, 0.8)
        for side in (-1, 1):
            ball((side * 0.48, 0, 1.33), (0.23, 0.23, 0.17), scale)
            for i in range(3):
                shard((side * (0.44 + i * 0.09), 0, 1.42 - i * 0.03), (side * (0.56 + i * 0.13), 0.04, 1.68 - i * 0.1), 0.05, mat("#f0dfb4", 0.4, coat=0.4))
            # asas atrás
            bone = [(side * 0.2, 0.42, 1.25), (side * 0.78, 0.5, 1.78), (side * 1.22, 0.5, 1.55)]
            tube(bone, [0.06, 0.05, 0.02], shadow)
            wing = [(0.2, 1.2), (0.78, 1.76), (1.2, 1.54), (1.0, 1.2), (0.92, 0.94), (0.72, 1.02), (0.58, 0.74), (0.42, 0.9), (0.22, 0.75)]
            wing = [(side * a, b) for a, b in wing]
            plate(wing if side == -1 else wing[::-1], 0.03, P.tint(0.7), (0, 0.52, 0), bevel=0.01)
        P.sleeves(shadow, pose)
        gloves = mat("#3a1b1c", 0.4, coat=0.5)
    elif kind == "cacador":
        leather, fur, bone = mat("#6d4529", 0.6), mat("#8b7258", 0.95), mat("#efe5cd", 0.5)
        P.torso(leather, mat("#3f3126", 0.75), mat("#54371f", 0.5), pose)
        lathe([(0.3, 0.5), (0.54, 0.46), (0.46, 0.74), (0.4, 0.86)], c, squash=0.8)
        belt("#2f1f14", "#efe5cd", 0.82)
        tube([(-0.36, -0.24, 1.4), (0.0, -0.4, 1.06), (0.34, -0.3, 0.8)], 0.05, mat("#3a2417", 0.5))
        for i in range(24):
            a = i / 24 * 2 * math.pi
            ball((math.cos(a) * 0.48, math.sin(a) * 0.38, 1.38 + 0.03 * math.sin(i * 2.4)), (0.15, 0.14, 0.13), fur)
        for i in range(5):
            a = math.radians(-34 + i * 17)
            p = Vector((math.sin(a) * 0.36, -math.cos(a) * 0.52, 1.3 - 0.1 * math.cos(a * 2)))
            shard(p, p + Vector((0, -0.01, -0.17)), 0.035, bone)
        P.sleeves(c, pose, 0.14)
        for side, (elbow, hand) in P.hands(pose).items():
            mid = Vector(elbow).lerp(Vector(hand), 0.62)
            ball(mid, 0.17, fur)
        gloves = mat("#4a2f1c", 0.6)
    elif kind == "detetive":
        shirt = mat("#efe9dc", 0.7)
        P.torso(shirt, mat("#2c2a33", 0.8), mat("#1a1512", 0.3, coat=0.7), pose)
        end = 0.42 if pose == "pe" else 0.62
        for side in (-1, 1):
            tube([(side * 0.3, -0.2, 1.42), (side * 0.33, -0.3, 1.0), (side * 0.38, -0.28, end)], [0.13, 0.15, 0.17], c)
            ball((side * 0.46, 0, 1.33), (0.2, 0.22, 0.12), c)
            plate([(0, 0.16), (side * 0.16, 0.06), (side * 0.06, -0.2)][:: 1 if side < 0 else -1], 0.04, c, (side * 0.12, -0.42, 1.3), bevel=0.012)
            for z in (1.02, 0.86):
                ball((side * 0.22, -0.47, z), 0.03, mat("#3a2417", 0.4))
        lathe([(0.3, 0.6), (0.49, 0.58), (0.47, 0.9), (0.44, 1.3), (0.3, 1.3)], c, (0, 0.06, 0), squash=0.72)
        plate([(-0.05, 0.12), (0.05, 0.12), (0.075, -0.2), (0, -0.28), (-0.075, -0.2)], 0.03, mat("#7d1f2a", 0.6), (0, -0.42, 1.2), bevel=0.01)
        tube([(-0.44, -0.18, 0.86), (0, -0.46, 0.8), (0.44, -0.18, 0.86)], 0.05, mat("#4a3524", 0.5))
        box((0.02, -0.5, 0.8), (0.13, 0.05, 0.12), gold, bevel=0.02)
        P.sleeves(c, pose, 0.16)
    elif kind == "cyber":
        chrome = mat("#c7ced8", 0.12, 1)
        P.torso(dark, mat("#1b1b26", 0.45, coat=0.4), mat("#30303f", 0.4, coat=0.4), pose)
        for side in (-1, 1):
            tube([(side * 0.3, -0.22, 1.44), (side * 0.26, -0.36, 1.1), (side * 0.32, -0.32, 0.72)], [0.1, 0.12, 0.12], c)
            tube([(side * 0.17, -0.4, 1.36), (side * 0.15, -0.46, 1.05), (side * 0.2, -0.42, 0.72)], 0.018, glow(PINK))
            ball((side * 0.48, 0, 1.33), (0.18, 0.19, 0.15), chrome)
            if pose == "pe":
                box((side * 0.27, -0.2, 0.52), (0.18, 0.08, 0.13), chrome, bevel=0.03)
        lathe([(0.2, 1.36), (0.42, 1.38), (0.44, 1.56), (0.36, 1.58), (0.2, 1.5)], c)
        belt("#2a2a38", CYAN, 0.76)
        for x in (-0.05, 0.05):
            box((x, -0.415, 1.18), (0.05, 0.03, 0.14), glow(CYAN, 2.5), bevel=0.01)
        P.sleeves(chrome, pose, 0.12)
        for side, (elbow, hand) in P.hands(pose).items():
            ball(Vector(elbow), 0.15, mat("#30303f", 0.35, 0.6))
            ball(Vector(elbow).lerp(Vector(hand), 0.55), 0.135, glow(PINK, 1.2))
        gloves = chrome
    elif kind == "solar":
        sun, white = mat("#ffc648", 0.18, 1, coat=0.6), mat("#fff3d8", 0.5)
        P.torso(sun, mat("#e8b654", 0.3, 0.9), sun, pose)
        lathe([(0.3, 0.5), (0.55, 0.42), (0.48, 0.74), (0.4, 0.86)], c, squash=0.8)
        for i in range(5):
            a = math.radians(-60 + i * 30)
            box((math.sin(a) * 0.5, -math.cos(a) * 0.43, 0.56), (0.17, 0.05, 0.28), white, (14, 0, math.degrees(a)), 0.03)
        belt("#fff3d8", "#ff8a2a", 0.84)
        disc_front((0, -0.36, 1.14), 0.15, glow("#ffd873", 2.5), 0.05)
        for i in range(12):
            a = i * math.pi / 6
            shard((math.sin(a) * 0.16, -0.4, 1.14 + math.cos(a) * 0.16), (math.sin(a) * 0.27, -0.4, 1.14 + math.cos(a) * 0.27), 0.028, sun)
        for side in (-1, 1):
            for k in range(3):
                ball((side * (0.46 + k * 0.05), 0, 1.38 - k * 0.1), (0.24 - k * 0.02, 0.25, 0.1), sun if k % 2 == 0 else white)
        # sol atrás da cabeça
        tube([(math.sin(i * math.pi / 16) * 1.0, 0.62, 2.12 + math.cos(i * math.pi / 16) * 1.0) for i in range(33)], 0.035, glow("#ffcf5a", 3), bezier=False)
        for i in range(16):
            a = i * math.pi / 8
            r = 1.36 if i % 2 == 0 else 1.2
            shard((math.sin(a) * 1.05, 0.62, 2.12 + math.cos(a) * 1.05), (math.sin(a) * r, 0.62, 2.12 + math.cos(a) * r), 0.06, glow("#ffb52e", 2))
        P.sleeves(sun, pose)
        gloves = mat("#fff0c8", 0.35, 0.4)
    elif kind == "tempo":
        brass = mat("#d08a3e", 0.25, 1)
        P.torso(mat("#efe3c8", 0.7), mat("#2b2233", 0.7), mat("#3d2617", 0.35, coat=0.6), pose)
        end = 0.4 if pose == "pe" else 0.6
        for side in (-1, 1):
            tube([(side * 0.3, -0.2, 1.42), (side * 0.34, -0.29, 1.0), (side * 0.42, -0.24, end)], [0.13, 0.14, 0.18], c)
            tube([(side * 0.19, -0.33, 1.42), (side * 0.21, -0.43, 1.0), (side * 0.27, -0.42, end)], 0.022, brass)
            ball((side * 0.47, 0, 1.34), (0.2, 0.22, 0.12), c)
            gear((side * 0.5, -0.22, 1.36), 0.13, brass, (0, 0, side * 18))
        lathe([(0.3, 0.55), (0.52, 0.5), (0.47, 0.9), (0.44, 1.3), (0.3, 1.3)], c, (0, 0.07, 0), squash=0.72)
        disc_front((0, -0.36, 1.08), 0.17, brass, 0.06)
        disc_front((0, -0.425, 1.08), 0.135, glow("#fff0c0", 1.2), 0.012)
        tube([(0, -0.45, 1.08), (0, -0.45, 1.18)], 0.012, dark, bezier=False)
        tube([(0, -0.45, 1.08), (0.065, -0.45, 1.05)], 0.012, dark, bezier=False)
        tube([(0.16, -0.42, 1.0), (0.26, -0.46, 0.86), (0.36, -0.4, 0.92)], 0.014, brass)
        belt("#4a2d1a", "#d08a3e", 0.76)
        P.sleeves(c, pose, 0.155)
        oficios.refine_tempo(P, pose)
        gloves = mat("#4a2d1a", 0.55)
    elif kind == "cabra":
        wool, hoof = mat("#f6efe0", 0.95), mat("#3a2a24", 0.35, coat=0.6)
        P.torso(c, wool, hoof, pose, 0.02)
        lathe([(0.3, 0.52), (0.53, 0.48), (0.47, 0.74), (0.4, 0.86)], c, squash=0.82)
        lathe([(0.46, 0.46), (0.56, 0.46), (0.55, 0.54), (0.46, 0.54)], gold, squash=0.82, subsurf=0)
        for i in range(26):  # gola de lã em cachos
            a = i / 26 * 2 * math.pi
            r = 0.14 + 0.02 * math.sin(i * 2.7)
            ball((math.cos(a) * 0.46, math.sin(a) * 0.37, 1.37 + 0.035 * math.sin(i * 1.9)), (r, r, r * 0.9), wool)
        belt("#7a1a16", GOLD, 0.84)
        # guizo dourado no peito
        ball((0, -0.52, 1.2), (0.11, 0.1, 0.11), gold)
        box((0, -0.615, 1.17), (0.12, 0.02, 0.025), hoof, bevel=0.008)
        for x, z, k in ((-0.25, 1.02, 1), (0.27, 0.66, 1), (-0.24, 0.62, 0.9)):  # nuvens
            for dx, dz, r in ((-0.06, 0, 0.045), (0, 0.03, 0.055), (0.06, 0, 0.045)):
                ball((x + dx * k, -0.4 - (0.05 if z < 0.8 else -0.02), z + dz * k), (r * k, 0.025, r * k), gold)
        P.sleeves(c, pose, 0.15)
        for side, (elbow, hand) in P.hands(pose).items():
            mid = Vector(elbow).lerp(Vector(hand), 0.7)
            for i in range(6):
                a = i * math.pi / 3
                ball(mid + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.03 * (i % 2))), 0.095, wool)
        gloves = hoof
    elif kind == "natal":
        fur, hoof = mat("#f7f3ea", 0.95), mat("#4a2418", 0.35, coat=0.6)
        P.torso(c, mat("#2b2a33", 0.7), hoof, pose, 0.03)
        hem = 0.4 if pose == "pe" else 0.5
        lathe([(0.3, 0.6), (0.6, hem), (0.55, 0.6), (0.445, 0.76)], c, squash=0.82)
        for i in range(24):  # barra e gola de pele
            a = i / 24 * 2 * math.pi
            ball((math.cos(a) * 0.59, math.sin(a) * 0.485, hem + 0.02), (0.1, 0.1, 0.085), fur)
            ball((math.cos(a) * 0.42, math.sin(a) * 0.34, 1.4 + 0.02 * math.sin(i * 2.3)), (0.135, 0.13, 0.11), fur)
        box((0, -0.36, 1.12), (0.13, 0.12, 0.48), fur, bevel=0.05)
        belt("#7a1a16", GOLD, 0.84)
        for z in (1.2, 1.03):
            ball((0, -0.455, z), 0.045, gold)
        if pose == "pe":
            for side in (-1, 1):
                for i in range(9):
                    a = i / 9 * 2 * math.pi
                    ball((side * 0.25 + math.cos(a) * 0.19, 0.02 + math.sin(a) * 0.19, 0.38), 0.075, fur)
        for turn in (0, 1):  # pisca-pisca enrolado no casaco
            line = []
            for i in range(13):
                a = math.radians(-96 + i * 16)
                z = 1.24 - turn * 0.36 - i * 0.03 - 0.045 * math.sin(math.pi * i / 12)
                r = 1.04 + (0.1 if z < 0.75 else 0)
                line.append((math.sin(a) * 0.46 * r, -math.cos(a) * 0.4 * r - 0.03, z))
            fio(line)
            for i in range(1, 12, 2 if pose != "pe" else 1):
                lampada(Vector(line[i]) + Vector((0, -0.025, -0.035)), 0.036, FESTA[(i + turn * 2) % len(FESTA)], 1 + (i + turn) % 2)
        P.sleeves(c, pose, 0.155)
        for side, (elbow, hand) in P.hands(pose).items():
            mid = Vector(elbow).lerp(Vector(hand), 0.72)
            for i in range(7):
                a = i * 2 * math.pi / 7
                ball(mid + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.02 * (i % 2))), 0.09, fur)
        gloves = mat("#b3231d", 0.6)
    return gloves


def weapon(P, kind):
    if kind in lendas.LENDAS:
        return lendas.weapon(P, kind)
    if kind in colecoes.KINDS:
        colecoes.left(P, kind)
        colecoes.right(P, kind)
        return None
    if kind in celebracoes.NOVAS:
        return celebracoes.weapon(P, kind)
    if kind in oficios.SKINS:
        return oficios.weapon(P, kind)
    if kind == "frevo":
        return carnaval.weapon(P)
    if kind in festas.KINDS:
        return festas.weapon(P, kind)
    gold, steel = mat(GOLD, 0.25, 1), mat(STEEL, 0.25, 1)
    left, right = Vector(P.hands("pe")[-1][1]), Vector(P.hands("pe")[1][1])
    x, y, z = left
    wood = mat(WOOD, 0.6)
    if kind == "arcade":
        # ficha gigante
        disc_front(left + Vector((0, 0.02, 0.36)), 0.3, gold, 0.08)
        tube([left + Vector((math.sin(i * math.pi / 12) * 0.25, -0.075, 0.36 + math.cos(i * math.pi / 12) * 0.25)) for i in range(25)], 0.014, mat("#a8671a", 0.3, 1), bezier=False)
        d_pad(left + Vector((0, -0.09, 0.36)), 0.16, "#a8671a")
    elif kind == "neon":
        tube([(x, y - 0.03, z - 0.4), (x, y - 0.03, z + 1.05)], 0.03, mat("#d7dbe4", 0.3, 1))
        for i in range(5):
            for j in range(4):
                shade = "#f4f4f4" if (i + j) % 2 else "#15151b"
                box((x - 0.07 - i * 0.095, y - 0.03, z + 0.62 + j * 0.105), (0.097, 0.02, 0.107), mat(shade, 0.6), bevel=0.002)
    elif kind == "cristal":
        tube([(x, y, 0.05), (x, y, 1.95)], 0.045, mat("#dfeffa", 0.25, 0.7))
        ice = mat("#8fe6ff", 0.06, 0.1, coat=1, glow=1.6)
        shard((x, y, 1.9), (x, y, 2.6), 0.14, ice)
        shard((x, y, 2.15), (x, y, 1.8), 0.14, ice)
        for side in (-1, 1):
            shard((x + side * 0.08, y, 1.95), (x + side * 0.26, y, 2.3), 0.07, ice)
    elif kind == "dragao":
        blade(left + Vector((0, 0, 0.2)), 1.5, 0.13, "#ffb24a", lean=-9)
        tube([left + Vector((0, -0.05, 0.3)), left + Vector((-0.1, -0.05, 0.95)), left + Vector((-0.2, -0.05, 1.5))], 0.03, glow("#ff6a2a", 5))
        box(left + Vector((0, 0, 0.18)), (0.44, 0.12, 0.1), mat("#2a1416", 0.4), bevel=0.03)
        for side in (-1, 1):
            shard(left + Vector((side * 0.18, 0, 0.18)), left + Vector((side * 0.34, 0, 0.36)), 0.05, gold)
        tube([left + Vector((0, 0, -0.22)), left + Vector((0, 0, 0.16))], 0.05, mat("#2a1416", 0.6))
        ball(left + Vector((0, 0, -0.26)), 0.075, glow("#ff6a2a", 2))
    elif kind == "cacador":
        bone = mat("#efe5cd", 0.45, coat=0.3)
        tube([left + Vector((0, 0, -0.4)), left + Vector((0, 0, 0.35))], 0.055, wood)
        outline = [(-0.1, 0), (0.12, 0), (0.24, 0.45), (0.22, 1.0), (0.05, 1.35), (-0.1, 1.05), (-0.03, 0.9), (-0.16, 0.75), (-0.06, 0.6), (-0.17, 0.42), (-0.07, 0.25)]
        plate(outline, 0.07, bone, left + Vector((0, 0, 0.25)), (0, -8, 0), 0.02)
        for i in range(3):
            tube([left + Vector((-0.07, -0.02, 0.22 + i * 0.05)), left + Vector((0.08, -0.05, 0.24 + i * 0.05))], 0.03, mat("#7a2f22", 0.7))
    elif kind == "detetive":
        tube([left + Vector((0, -0.02, -0.18)), left + Vector((0, -0.02, 0.22))], 0.045, mat("#3a2417", 0.35, coat=0.6))
        center = left + Vector((0, -0.04, 0.48))
        tube([center + Vector((math.sin(i * math.pi / 12) * 0.26, 0, math.cos(i * math.pi / 12) * 0.26)) for i in range(25)], 0.035, gold, bezier=False)
        disc_front(center + Vector((0, 0.01, 0)), 0.25, mat("#cfeef5", 0.05, 0.3, coat=1), 0.012)
        tube([center + Vector((-0.12, -0.03, 0.02)), center + Vector((-0.04, -0.03, 0.13))], 0.016, glow("#ffffff", 1.5))
    elif kind == "cyber":
        blade(left + Vector((-0.02, 0, 0.18)), 1.5, 0.05, "#ffd6ee", -8, -0.1)
        tube([left + Vector((-0.02, -0.02, 0.2)), left + Vector((-0.13, -0.02, 0.95)), left + Vector((-0.28, -0.02, 1.62))], 0.03, glow(PINK, 6))
        box(left + Vector((0, 0, 0.17)), (0.2, 0.12, 0.07), mat("#2a2a38", 0.3, 0.7), bevel=0.02)
        tube([left + Vector((0.05, 0, -0.3)), left + Vector((-0.02, 0, 0.16))], 0.05, mat("#2a2a38", 0.4))
    elif kind == "solar":
        sun = mat("#ffc648", 0.18, 1, coat=0.6)
        blade(left + Vector((0, 0, 0.2)), 1.55, 0.11, "#fff4cf", lean=-9)
        tube([left + Vector((0, -0.05, 0.28)), left + Vector((-0.11, -0.05, 0.95)), left + Vector((-0.21, -0.05, 1.55))], 0.022, glow("#ffe08a", 5))
        for i in range(7):
            a = math.radians(-90 + i * 30)
            shard(left + Vector((0, 0, 0.16)), left + Vector((math.sin(a) * 0.27, 0, 0.16 + math.cos(a) * 0.16)), 0.05, sun)
        tube([left + Vector((0, 0, -0.22)), left + Vector((0, 0, 0.14))], 0.05, mat("#fff3d8", 0.5))
        for r, m, d in ((0.5, sun, 0.0), (0.42, P.tint(0.35, coat=0.6), -0.04), (0.17, sun, -0.09)):
            disc_front((0.72, -0.46 + d, 0.92), r, m, 0.05, (90, 0, 14))
        for i in range(12):
            a = i * math.pi / 6
            shard((0.71 + math.sin(a) * 0.19, -0.545, 0.92 + math.cos(a) * 0.19), (0.71 + math.sin(a) * 0.36, -0.545, 0.92 + math.cos(a) * 0.36), 0.04, glow("#ffcf5a", 1.5))
    elif kind == "tempo":
        brass = mat("#d08a3e", 0.25, 1)
        tube([(x, y, 0.05), (x, y, 1.62)], 0.045, mat("#3d2617", 0.4, coat=0.5))
        for h in (1.64, 2.24):
            disc_y = (x, y, h)
            lathe([(0.02, -0.03), (0.2, -0.03), (0.2, 0.03), (0.02, 0.03)], brass, disc_y, subsurf=0)
        lathe([(0.02, 0.0), (0.15, 0.0), (0.13, 0.16), (0.03, 0.29), (0.13, 0.42), (0.15, 0.56), (0.02, 0.56)], mat("#d8f1f5", 0.05, 0.2, coat=1), (x, y, 1.66))
        lathe([(0.01, 0.0), (0.1, 0.0), (0.09, 0.08), (0.01, 0.18)], glow("#ffc24a", 3), (x, y - 0.075, 1.7))
        for a in (0.7, 2.3, 4.0, 5.6):
            tube([(x + math.cos(a) * 0.17, y + math.sin(a) * 0.17, 1.64), (x + math.cos(a) * 0.17, y + math.sin(a) * 0.17, 2.24)], 0.016, brass, bezier=False)
    elif kind == "cabra":
        # cajado da montanha, com a curva e o guizo
        crook = [(x + 0.04, y, 0.05), (x, y, z), (x, y, z + 0.95)]
        crook += [(x - 0.2 + math.cos(a) * 0.2, y, z + 0.95 + math.sin(a) * 0.24) for a in [math.pi * i / 9 for i in range(1, 11)]]
        tube(crook, 0.045, mat("#8a5a34", 0.45, coat=0.5), bezier=False)
        for h in (0.62, 0.7):
            lathe([(0.02, -0.025), (0.065, -0.025), (0.065, 0.025), (0.02, 0.025)], gold, (x, y, z + h), subsurf=0)
        ball((x - 0.4, y, z + 0.68), 0.1, gold)
        box((x - 0.4, y - 0.09, z + 0.65), (0.11, 0.02, 0.024), mat("#3a2a24", 0.5), bevel=0.006)
        tube([(x - 0.4, y, z + 0.88), (x - 0.4, y, z + 0.76)], 0.014, mat("#e23b2a", 0.6))
    elif kind == "natal":
        # cetro listrado com a estrela do alto da árvore
        white, red = mat("#f7f3ea", 0.35, coat=0.7), mat("#d8261c", 0.3, coat=0.7)
        for i in range(17):
            lathe([(0.004, -0.075), (0.052, -0.05), (0.052, 0.07), (0.004, 0.045)], red if i % 2 else white, (x, y, 0.1 + i * 0.118), (0, 0, 0), subsurf=0)
        lathe([(0.02, 0), (0.07, 0), (0.13, 0.12), (0.02, 0.1)], gold, (x, y, 2.05))
        estrela((x, y - 0.02, 2.44), 0.3, 1, depth=0.1)
        for i in range(5):
            a = i * 2 * math.pi / 5 + math.pi / 5
            lampada((x + math.sin(a) * 0.27, y - 0.06, 2.44 + math.cos(a) * 0.27), 0.03, "#fff2c0", 2)
        ribbon = mat("#2f9a60", 0.4, coat=0.6)
        for side in (-1, 1):
            tube([(x, y - 0.06, 2.02), (x + side * 0.13, y - 0.1, 2.09), (x + side * 0.2, y - 0.08, 2.0), (x, y - 0.07, 1.99)], 0.035, ribbon)
            tube([(x, y - 0.07, 2.0), (x + side * 0.1, y - 0.09, 1.84), (x + side * 0.12, y - 0.07, 1.66)], [0.03, 0.045, 0.035], ribbon)
        # um presente na outra mão
        px, py, pz = right + Vector((0.02, -0.24, 0.2))
        box((px, py, pz), (0.38, 0.34, 0.3), mat("#17406e", 0.35, coat=0.6), (0, 0, 14), 0.03)
        box((px, py, pz + 0.12), (0.42, 0.38, 0.1), mat("#17406e", 0.3, coat=0.7), (0, 0, 14), 0.02)
        box((px, py, pz + 0.01), (0.075, 0.395, 0.34), gold, (0, 0, 14), 0.006)
        box((px, py, pz + 0.01), (0.435, 0.07, 0.34), gold, (0, 0, 14), 0.006)
        for side in (-1, 1):
            tube([(px, py, pz + 0.2), (px + side * 0.13, py - 0.02, pz + 0.32), (px + side * 0.17, py - 0.02, pz + 0.2), (px, py, pz + 0.19)], 0.032, gold)


def headwear(P, kind, pose):
    if kind in lendas.LENDAS:
        return lendas.headwear(P, kind, pose)
    if kind in colecoes.KINDS:
        return colecoes.headwear(P, kind, pose)
    if kind in celebracoes.NOVAS:
        return celebracoes.headwear(P, kind)
    if kind in oficios.SKINS:
        return oficios.headwear(P, kind, pose)
    if kind == "frevo":
        return carnaval.headwear(P)
    if kind in festas.KINDS:
        return festas.headwear(P, kind)
    HEAD = P.HEAD
    c, gold, dark = P.tint(0.5), mat(GOLD, 0.22, 1), mat("#17171f", 0.4, coat=0.5)
    outer = 1 if pose == "dir" else -1
    if kind == "arcade":
        shell(HEAD, 0.8, lambda _x, y, z: z - 0.32, c, 0.06, (1.03, 0.98, 0.98))
        box((0, -0.68, 2.5), (0.92, 0.24, 0.26), dark, (-16, 0, 0), 0.05)
        box((0, -0.8, 2.51), (0.8, 0.03, 0.17), glow("#ffc04a", 2), (-16, 0, 0), 0.02)
        for i, k in enumerate((PINK, CYAN, "#ffffff", "#5fd66a")):
            ball((-0.27 + i * 0.18, -0.825, 2.52), (0.05, 0.03, 0.05), mat(k, 0.25, coat=0.8, glow=1.2))
        lathe([(0.02, 0), (0.2, 0), (0.16, 0.07), (0.02, 0.09)], dark, (0, 0, 2.88))
        tube([(0, 0, 2.9), (0.05 * outer, 0, 3.2)], 0.045, mat("#c9ced8", 0.2, 1), bezier=False)
        ball((0.06 * outer, 0, 3.32), 0.16, mat("#e0322a", 0.15, coat=1))
    elif kind == "neon":
        shell(HEAD + Vector((0, 0.03, 0.02)), 0.93, lambda x, y, z: max(y + 0.05, z - 0.42, abs(x) - 0.8, -0.62 - z), c, 0.06, (1.02, 1, 1))
        shell(HEAD + Vector((0, 0.0, 0.05)), 0.97, lambda _x, y, z: min(z - 0.44, 0.78 - z, 0.12 - y), mat("#101018", 0.08, 0.6, coat=1), 0.03, (1.02, 1, 1))
        shell(HEAD + Vector((0, 0.03, 0.02)), 0.96, lambda x, y, z: min(0.055 - abs(x), y + 0.35 if z < 0.8 else 1, z), glow(CYAN, 3), 0.03, (1.02, 1, 1))
        for side in (-1, 1):
            disc_front(HEAD + Vector((side * 0.93, 0.05, 0)), 0.17, glow(PINK, 2.5), 0.05, (0, side * 90, 0))
    elif kind == "cristal":
        ice = mat("#8fe6ff", 0.06, 0.1, coat=1, glow=0.7)
        shell(HEAD, 0.79, lambda _x, _y, z: min(z - 0.36, 0.52 - z), mat("#24507e", 0.2, 0.8), 0.05, (1.02, 0.97, 0.98))
        for i, h in enumerate((0.34, 0.5, 0.78, 0.5, 0.34)):
            a = math.radians(-56 + i * 28)
            p = HEAD + Vector((math.sin(a) * 0.72, -math.cos(a) * 0.68, 0.42))
            shard(p, p + Vector((math.sin(a) * 0.2, 0.06, h)), 0.1, ice if i != 2 else P.tint(0.1, coat=1))
        ball(HEAD + Vector((0, -0.76, 0.42)), (0.08, 0.05, 0.08), glow("#c8f8ff", 2))
    elif kind == "dragao":
        scale, bone, shadow = P.tint(0.35, coat=0.6), mat("#f0dfb4", 0.4, coat=0.4), mat("#2a1416", 0.5)
        shell(HEAD + Vector((0, 0.03, 0.02)), 0.84, lambda x, y, z: max(z - 0.36, y - 0.08, abs(x) - 0.86), scale, 0.07, (1.03, 0.98, 1))
        # focinho por cima da testa, com dentes
        ball((0, -0.72, 2.62), (0.42, 0.42, 0.19), scale)
        for side in (-1, 1):
            ball((side * 0.16, -1.08, 2.68), (0.07, 0.06, 0.06), shadow)
            ball((side * 0.36, -0.6, 2.78), (0.13, 0.12, 0.13), scale)
            ball((side * 0.38, -0.71, 2.8), (0.07, 0.05, 0.08), glow("#ffc02e", 2.5))
            for i in range(3):
                shard((side * (0.12 + i * 0.12), -1.02 + i * 0.12, 2.53), (side * (0.12 + i * 0.12), -1.04 + i * 0.12, 2.36), 0.045, bone)
            tube([(side * 0.42, 0.0, 2.78), (side * 0.72, 0.12, 3.05), (side * 0.78, 0.3, 3.38)], [0.13, 0.09, 0.012], bone)
        for i in range(4):
            shard((0, -0.2 + i * 0.25, 2.88 - i * i * 0.05), (0, -0.05 + i * 0.32, 3.2 - i * i * 0.07), 0.08, shadow)
    elif kind == "cacador":
        fur, light, bone = P.tint(0.95), mat("#e9dcc4", 0.95), mat("#f5efdf", 0.4)
        shell(HEAD + Vector((0, 0.05, 0.03)), 0.86, lambda _x, y, z: max(min(y + 0.36 + 0.22 * z, 1), min(z - 0.46, 1)), fur, 0.09, (1.04, 1, 1.03))
        ball((0, -0.74, 2.66), (0.3, 0.34, 0.17), fur)
        ball((0, -1.04, 2.7), (0.09, 0.07, 0.06), mat("#17120f", 0.3, coat=0.8))
        for side in (-1, 1):
            tube([(side * 0.46, -0.05, 2.82), (side * 0.62, 0.0, 3.08), (side * 0.66, 0.02, 3.3)], [0.2, 0.15, 0.02], fur)
            tube([(side * 0.47, -0.17, 2.86), (side * 0.61, -0.12, 3.06), (side * 0.65, -0.06, 3.2)], [0.1, 0.08, 0.01], light)
            shard((side * 0.17, -0.92, 2.56), (side * 0.18, -0.95, 2.36), 0.05, bone)
            ball((side * 0.24, -0.86, 2.8), (0.06, 0.05, 0.035), glow("#ffd23a", 2))
    elif kind == "detetive":
        band = mat("#2c2024", 0.6)
        lathe([(0.02, -0.02), (0.98, 0.0), (1.06, 0.06), (0.99, 0.07), (0.7, 0.04), (0.02, 0.04)], c, (0, 0, 2.46), (6, 0, 0))
        lathe([(0.7, 0), (0.7, 0.12), (0.64, 0.42), (0.5, 0.52), (0.3, 0.47), (0.02, 0.44)], c, (0, 0.02, 2.46), (6, 0, 0))
        lathe([(0.66, 0.02), (0.725, 0.02), (0.715, 0.15), (0.66, 0.15)], band, (0, 0.02, 2.47), (6, 0, 0))
        plate([(0, 0), (0.1, 0.1), (0.08, 0.32), (0.0, 0.42), (-0.05, 0.2)], 0.02, mat("#c23b2e", 0.6), (outer * 0.5, -0.5, 2.54), (0, outer * 18, outer * 40), 0.008)
    elif kind == "cyber":
        shell(HEAD, 0.83, lambda x, y, z: min(z - 0.22, 0.5 - z, -y + 0.12), dark, 0.05, (1.02, 1, 0.98))
        shell(HEAD, 0.87, lambda x, y, z: min(z - 0.29, 0.43 - z, -y - 0.12), glow(PINK, 3), 0.03, (1.02, 1, 0.98))
        for side in (-1, 1):
            lathe([(0.02, 0), (0.18, 0), (0.2, 0.05), (0.13, 0.1), (0.02, 0.1)], c, HEAD + Vector((side * 0.8, 0.05, 0.24)), (0, side * 90, 0))
            disc_front(HEAD + Vector((side * 0.9, 0.05, 0.24)), 0.07, glow(CYAN, 3), 0.02, (0, side * 90, 0))
        tube([HEAD + Vector((outer * 0.86, 0.1, 0.38)), HEAD + Vector((outer * 0.96, 0.14, 0.86))], 0.018, dark, bezier=False)
        ball(HEAD + Vector((outer * 0.96, 0.14, 0.88)), 0.04, glow(CYAN, 3))
    elif kind == "solar":
        sun = mat("#ffc648", 0.18, 1, coat=0.6)
        shell(HEAD, 0.78, lambda x, y, z: max(z - 0.36, y - 0.05 + 0.25 * max(0, -z)), sun, 0.055, (1.03, 0.97, 0.98))
        shell(HEAD, 0.82, lambda _x, _y, z: min(z - 0.34, 0.46 - z), mat("#fff3d8", 0.4), 0.04, (1.03, 0.97, 0.98))
        for i, h in enumerate((0.3, 0.4, 0.62, 0.4, 0.3)):
            a = math.radians(-60 + i * 30)
            p = HEAD + Vector((math.sin(a) * 0.7, -math.cos(a) * 0.66, 0.46))
            shard(p, p + Vector((math.sin(a) * 0.24, -0.02, h)), 0.085, sun)
        ball(HEAD + Vector((0, -0.79, 0.42)), (0.12, 0.06, 0.12), P.tint(0.12, coat=1))
        for side in (-1, 1):
            tube([HEAD + Vector((side * 0.8, 0.0, 0.2)), HEAD + Vector((side * 1.06, 0.1, 0.5)), HEAD + Vector((side * 1.12, 0.16, 0.86))], [0.12, 0.09, 0.012], mat("#fff3d8", 0.4))
    elif kind == "tempo":
        brass = mat("#d08a3e", 0.25, 1)
        top = (outer * 0.06, 0.02, 2.6)
        lathe([(0.02, -0.02), (0.84, 0.0), (0.92, 0.05), (0.86, 0.07), (0.6, 0.04), (0.02, 0.04)], c, top, (4, outer * 5, 0))
        lathe([(0.55, 0), (0.55, 0.3), (0.6, 0.66), (0.57, 0.7), (0.02, 0.7)], c, top, (4, outer * 5, 0))
        lathe([(0.5, 0.03), (0.58, 0.03), (0.585, 0.17), (0.5, 0.17)], brass, top, (4, outer * 5, 0))
        gear((outer * 0.34, -0.5, 2.86), 0.16, brass, (-4, 0, outer * 34))
        gear((outer * 0.12, -0.58, 3.04), 0.1, gold, (-4, 0, outer * 12), 8)
        for side in (-1, 1):
            center = Vector((side * 0.2, -0.7, 2.5))
            tube([center + Vector((math.sin(i * math.pi / 8) * 0.15, 0, math.cos(i * math.pi / 8) * 0.15)) for i in range(17)], 0.035, brass, bezier=False)
            disc_front(center, 0.14, mat("#7fe0d0", 0.08, 0.2, coat=1, glow=0.8), 0.015)
        shell(HEAD, 0.8, lambda _x, _y, z: min(z - 0.36, 0.5 - z), mat("#3d2617", 0.6), 0.04, (1.02, 0.97, 0.98))
    elif kind == "cabra":
        wool, horn, pink = mat("#f6efe0", 0.95), mat("#c79a5e", 0.4, coat=0.5), mat("#f2b5a4", 0.7)
        shell(HEAD + Vector((0, 0.05, 0.03)), 0.85, lambda _x, y, z: max(min(y + 0.36 + 0.22 * z, 1), min(z - 0.5, 1)), wool, 0.08, (1.03, 1, 1.03))
        for i in range(17):  # topete de cachos
            a = i * 2.4
            r = 0.055 * math.sqrt(i)
            ball((math.sin(a) * r * 2.1, -0.52 + math.cos(a) * r * 1.7, 2.86 - 0.05 * r * i / 4), 0.15, wool)
        for side in (-1, 1):
            goat_horn((side * 0.3, -0.08, 2.92), side, 0.6, horn, -0.25)
            # orelhas caídas
            tube([(side * 0.76, -0.1, 2.52), (side * 1.02, -0.18, 2.44), (side * 1.18, -0.24, 2.2)], [0.1, 0.15, 0.04], wool)
            tube([(side * 0.86, -0.22, 2.48), (side * 1.02, -0.3, 2.41), (side * 1.13, -0.31, 2.25)], [0.04, 0.085, 0.02], pink)
        # faixa da festa, na cor escolhida, com a joia
        shell(HEAD, 0.93, lambda _x, y, z: min(z - 0.4, 0.55 - z, 0.1 - y), c, 0.04, (1.02, 0.98, 0.98))
        disc_front((0, -0.86, 2.55), 0.12, gold, 0.04, (80, 0, 0))
        ball((0, -0.91, 2.56), (0.075, 0.04, 0.075), mat("#5fd6a0", 0.12, coat=1, glow=0.5))
    elif kind == "natal":
        fur, horn = mat("#f7f3ea", 0.95), mat("#e9b34a", 0.2, 0.95, coat=0.4)
        fall = 1 if pose == "pe" else outer  # a ponta cai para o lado livre
        shell(HEAD, 0.79, lambda _x, y, z: z - (0.42 - 0.2 * (y + 1) / 2), c, 0.055, (1.03, 0.98, 0.98))
        tube([(0, 0.04, 2.66), (fall * 0.06, 0.08, 2.98), (fall * 0.34, 0.1, 3.16), (fall * 0.72, 0.1, 2.98), (fall * 0.93, 0.08, 2.62)], [0.6, 0.36, 0.23, 0.14, 0.06], c)
        ball((fall * 0.96, 0.02, 2.5), 0.17, fur)
        for i in range(22):  # faixa de pele
            a = i / 22 * 2 * math.pi
            ball((math.sin(a) * 0.79, -math.cos(a) * 0.75, HEAD.z + 0.34 + 0.11 * math.cos(a)), (0.155, 0.15, 0.135), fur)
        tips = {}
        for side in (-1, 1):  # galhada dourada
            root = Vector((side * 0.46, 0.02, 2.72))
            main = [root, root + Vector((side * 0.24, -0.02, 0.24)), root + Vector((side * 0.52, -0.04, 0.4)), root + Vector((side * 0.68, -0.06, 0.72))]
            tube(main, [0.075, 0.065, 0.055, 0.02], horn)
            twigs = ((main[1], (side * -0.04, -0.04, 0.36)), (main[2], (side * 0.02, -0.04, 0.32)), (main[2], (side * 0.27, -0.06, 0.12)))
            tips[side] = [main[3]]
            for start, go in twigs:
                end = Vector(start) + Vector(go)
                tube([start, Vector(start).lerp(end, 0.55) + Vector((side * 0.03, 0, 0)), end], [0.05, 0.042, 0.016], horn)
                tips[side].append(end)
        n = 0
        for side in (-1, 1):
            for tip in tips[side]:
                lampada(tip + Vector((0, -0.03, 0.03)), 0.045, FESTA[n % len(FESTA)], 1 + n % 2)
                n += 1
        # o fio que vai de um chifre ao outro, pela frente do gorro
        a, b = tips[-1][1] + Vector((0, -0.05, -0.12)), tips[1][1] + Vector((0, -0.05, -0.12))
        line = [a.lerp(b, t) + Vector((0, -0.62 * math.sin(math.pi * t), -0.3 * math.sin(math.pi * t))) for t in [i / 16 for i in range(17)]]
        fio(line)
        for i in range(1, 16):
            lampada(line[i] + Vector((0, -0.03, -0.045)), 0.04, FESTA[(i + 2) % len(FESTA)], 1 + i % 2)
        # azevinho
        leaf = mat("#1f7a4c", 0.4, coat=0.6)
        for side in (-1, 1):
            plate([(0, 0), (0.07, 0.06), (0.09, 0.14), (0.06, 0.22), (0, 0.3), (-0.06, 0.22), (-0.09, 0.14), (-0.07, 0.06)], 0.03, leaf, (-fall * 0.34, -0.87, 2.56), (0, side * 62, 0), 0.012)
        for dx, dz in ((-0.045, 0), (0.045, 0), (0, 0.07)):
            ball((-fall * 0.34 + dx, -0.93, 2.56 + dz), 0.05, mat("#d8261c", 0.2, coat=1))
