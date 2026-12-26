"""As 18 skins das seis coleções (ADR-106): duas de missão e uma lendária em cada.

Mesma divisão de `skins.py`, com duas novidades: cada mão sai também sozinha (`left` e `right`), para virar
peça avulsa; e as lendárias têm camadas próprias (`extras`): `solto`, o que flutua e o app move, `fase2` e
`fase3`, os estágios. Personagens e símbolos nossos; nenhum lembra personagem conhecido.
"""

import math

from base import *  # noqa: F403
from herois import GOLD, STEEL, WOOD, blade
from lendas import disc, fur_ring, glow, hoop, spike

MISSAO = ("capita", "navegador", "cacadora", "fantasma", "brasa", "tambor", "plasma", "ronin", "runas", "cartografo", "jade", "aurora")
LENDARIAS = ("corsario", "ceifador", "monge", "estelar", "tempestade", "trovao")
KINDS = (*MISSAO, *LENDARIAS)
SEA, FIRE, SUN, BOLT, AMBER = "#4fe6d8", "#ff4a08", "#ffd25a", "#9fd8ff", "#ffb02e"


def ember_(color):
    """Fogo: brilho baixo, para a cor não estourar para o salmão."""
    return mat(color, 0.6, glow=0.55)


def V(*p):
    return Vector(p)


def arc(center, r, start, end, steps=14, axis="xz", squash=1.0):
    """Pontos de um arco, em graus: 0 é para cima, cresce para a direita de quem olha."""
    points = []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        u, v = math.sin(a) * r, math.cos(a) * r * squash
        points.append(Vector(center) + (V(u, 0, v) if axis == "xz" else V(u, -v, 0)))
    return points


def mirrored(outline, depth, material, side, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.015):
    points = [(side * a, b) for a, b in outline]
    return plate(points if side == -1 else points[::-1], depth, material, loc, rot, bevel)


def star(radius, inner=0.42, count=4):
    return [(math.sin(i * math.pi / count) * radius * (1 if i % 2 == 0 else inner), math.cos(i * math.pi / count) * radius * (1 if i % 2 == 0 else inner)) for i in range(count * 2)]


def coat(P, cloth, pose, trim=None, end=0.42, open_front=0.3):
    """Casaco aberto: as duas frentes, as costas inteiras e os ombros."""
    end = end if pose == "pe" else 0.62
    for side in (-1, 1):
        tube([(side * open_front, -0.2, 1.42), (side * (open_front + 0.04), -0.29, 1.0), (side * (open_front + 0.12), -0.24, end)], [0.13, 0.14, 0.17], cloth)
        if trim:
            tube([(side * (open_front - 0.11), -0.33, 1.42), (side * (open_front - 0.09), -0.43, 1.0), (side * (open_front - 0.03), -0.41, end)], 0.022, trim)
        ball((side * 0.47, 0, 1.34), (0.2, 0.22, 0.12), cloth)
    lathe([(0.3, end + 0.1), (0.54, end + 0.04), (0.48, 0.9), (0.44, 1.3), (0.3, 1.38)], cloth, (0, 0.07, 0), squash=0.74)


def robe(cloth, pose, trim=None, flare=0.62):
    """Túnica até os pés; no sofá, até o joelho."""
    low = 0.12 if pose == "pe" else 0.5
    lathe([(0.2, low), (flare, low), (flare * 0.94, low + 0.12), (0.46, 0.84), (0.44, 1.1), (0.44, 1.3), (0.3, 1.46), (0.1, 1.52)], cloth, squash=0.82)
    if trim:
        lathe([(flare - 0.04, low - 0.012), (flare + 0.02, low - 0.012), (flare + 0.006, low + 0.075), (flare - 0.04, low + 0.075)], trim, squash=0.82, subsurf=0)


def cuffs(P, pose, material, size=0.15, at=0.62):
    for elbow, hand in P.hands(pose).values():
        ball(Vector(elbow).lerp(Vector(hand), at), size, material)


def wraps(P, pose, cloth, ts=(0.3, 0.45, 0.6, 0.75)):
    for elbow, hand in P.hands(pose).values():
        elbow, hand = Vector(elbow), Vector(hand)
        turn = [math.degrees(v) for v in (hand - elbow).normalized().to_track_quat("Z", "Y").to_euler()]
        for t in ts:
            lathe([(0.1, -0.035), (0.152, -0.03), (0.152, 0.03), (0.1, 0.035)], cloth, elbow.lerp(hand, t), turn, subsurf=0)


def crack(points, material, width=0.014):
    tube(points, width, material, bezier=False)


def belly(x, z, out=0.0):
    """Ponto na frente do tronco."""
    return V(x, -(0.355 + out) * math.sqrt(max(0.05, 1 - (x / 0.47) ** 2)), z)


def zigzag(a, b, sway, steps=6):
    a, b = Vector(a), Vector(b)
    side = V(-(b - a).z, 0, (b - a).x).normalized()
    return [a.lerp(b, i / steps) + side * (0 if i in (0, steps) else sway * (1 if i % 2 else -1)) for i in range(steps + 1)]


def rune(center, size, material, kind=0):
    """Runas da casa: traços simples que não existem em nenhum alfabeto."""
    shapes = (
        ((0, -1), (0, 1), (0.6, 0.45), (0, 0.1)), ((-0.5, -1), (0.5, 0), (-0.5, 1)), ((-0.6, 0.7), (0, -0.2), (0.6, 0.7), (0, -0.2), (0, -1)),
        ((-0.5, -0.8), (-0.5, 0.8), (0.5, -0.2), (0.5, 0.9)), ((0, 1), (0.6, 0), (0, -1), (-0.6, 0), (0, 1)),
    )
    points = [Vector(center) + V(u * size * 0.6, 0, v * size) for u, v in shapes[kind % len(shapes)]]
    tube(points, size * 0.13, material, bezier=False)


def halo(center, r, material, width=0.03, turn=(0, 0, 0)):
    points = []
    for i in range(41):
        p = V(math.sin(i / 20 * math.pi) * r, 0, math.cos(i / 20 * math.pi) * r)
        p.rotate(Euler([math.radians(v) for v in turn]))
        points.append(Vector(center) + p)
    tube(points, width, material, caps=False, bezier=False)


def puff(center, size, material, seed=0):
    """Nuvem gordinha."""
    for i in range(6):
        a = i * 1.05 + seed
        ball(Vector(center) + V(math.cos(a) * size * 1.05, math.sin(a) * size * 0.45, math.sin(a * 1.7) * size * 0.32), size * (0.62 + 0.16 * math.sin(i * 2.1 + seed)), material)
    ball(center, (size, size * 0.8, size * 0.8), material)


def outfit(P, kind, pose):
    standing = pose == "pe"
    c, gold, steel = P.tint(0.65), mat(GOLD, 0.22, 1), mat(STEEL, 0.26, 1)
    dark, leather, white = mat("#1b1a22", 0.6), mat("#5b3a24", 0.5, coat=0.3), mat("#f2ede2", 0.7)
    gloves = None
    if kind == "capita":
        P.torso(white, mat("#2a2f3d", 0.7), mat("#3a2417", 0.35, coat=0.7), pose)
        coat(P, c, pose, gold)
        end = 0.42 if standing else 0.62
        foam = mat("#dff7f4", 0.6)
        for i in range(24):  # a espuma do forro aparece na barra
            a = math.radians(-125 + i * 250 / 23) + math.pi
            ball((math.sin(a) * 0.545, 0.07 - math.cos(a) * 0.4, end + 0.06 + 0.025 * math.sin(i * 1.9)), 0.055, foam)
        for z in (1.24, 1.06, 0.88):
            for side in (-1, 1):
                ball((side * 0.3, -0.45, z), 0.032, gold)
        for i in range(3):  # jabô
            ball((0, -0.37 - i * 0.014, 1.4 - i * 0.075), (0.11 + i * 0.015, 0.05, 0.05), white)
        for side in (-1, 1):  # dragonas em onda
            tube([(side * 0.36, -0.12, 1.47), (side * 0.52, -0.16, 1.47), (side * 0.66, -0.1, 1.37)], [0.05, 0.06, 0.03], gold)
            for i in range(5):
                a = -60 + i * 30
                spike((side * 0.52 + math.sin(math.radians(a)) * 0.17, -math.cos(math.radians(a)) * 0.19, 1.36), (side * 0.54 + math.sin(math.radians(a)) * 0.2, -math.cos(math.radians(a)) * 0.22, 1.2), 0.03, gold)
        belt("#5b3a24", GOLD, 0.8)
        P.sleeves(c, pose, 0.15)
        cuffs(P, pose, white, 0.155, 0.72)
        if standing:
            for x, z, r in ((-0.72, 0.18, 0.09), (-0.9, 0.42, 0.055), (0.78, 0.26, 0.075), (0.62, 0.1, 0.05), (0.95, 0.52, 0.04)):
                ball((x, 0.12, z), r, mat("#a9ecec", 0.05, coat=1, glow=0.25))
    elif kind == "navegador":
        shirt = mat("#e9e0cc", 0.75)
        P.torso(shirt, mat("#46546e", 0.8), leather, pose)
        for side in (-1, 1):  # colete com bolsos
            tube([(side * 0.26, -0.24, 1.4), (side * 0.27, -0.33, 1.08), (side * 0.3, -0.28, 0.78)], [0.12, 0.14, 0.12], c)
            box((side * 0.29, -0.46, 0.92), (0.2, 0.08, 0.17), mat("#8a5a34", 0.55), (0, 0, side * 14), 0.03)
            for i, tone in enumerate(("#f3e6c4", "#e9d3a0")):
                tube([(side * (0.25 + i * 0.08), -0.47, 0.94), (side * (0.26 + i * 0.1), -0.48, 1.16 - i * 0.05)], 0.036, mat(tone, 0.7))
        lathe([(0.3, 0.76), (0.47, 0.74), (0.455, 1.0), (0.43, 1.3), (0.3, 1.37)], c, (0, 0.05, 0), squash=0.76)
        for i in range(5):  # lenço listrado
            hoop(1.37 + i * 0.04, 0.2, 0.33 - i * 0.012, 0.042, mat(("#d23b2c", "#f2ede2")[i % 2], 0.8))
        mirrored([(0, 0.1), (0.13, 0.04), (0.17, -0.2), (0.05, -0.14)], 0.03, mat("#d23b2c", 0.8), 1, (0.02, -0.4, 1.36))
        belt("#4a2d1a", GOLD, 0.78)
        P.sleeves(shirt, pose, 0.135)
        wraps(P, pose, leather, (0.55, 0.7))
        if standing:  # rosa dos ventos nas costas
            rose, needle = mat("#e8c274", 0.3, 0.8), glow("#ffe3a0", 2.5)
            halo((0, 0.62, 1.62), 1.02, rose, 0.028)
            halo((0, 0.62, 1.62), 0.86, rose, 0.014)
            for i in range(8):
                a = i * math.pi / 4
                tip = V(math.sin(a), 0, math.cos(a)) * (1.24 if i % 2 == 0 else 0.98)
                base = V(math.sin(a), 0, math.cos(a)) * 0.66
                spike(V(0, 0.62, 1.62) + base, V(0, 0.62, 1.62) + tip, 0.07 if i % 2 == 0 else 0.045, needle if i % 2 == 0 else rose)
    elif kind == "cacadora":
        P.torso(mat("#231a20", 0.65), mat("#2d2430", 0.7), mat("#17131a", 0.3, coat=0.8), pose)
        coat(P, c, pose, mat("#c9a46a", 0.3, 0.9), 0.3)
        for side in (-1, 1):  # gola alta
            mirrored([(0.08, 1.34), (0.36, 1.38), (0.5, 1.62), (0.36, 1.68), (0.18, 1.52)], 0.05, c, side, (0, -0.1, 0), (0, 0, side * -20))
        belt("#3a241c", "#c9c2b4", 0.84)
        tones = ("#66e08a", "#ff5a6a", "#8fd0ff", "#ffc24a")
        for i, tone in enumerate(tones):  # frascos no cinto
            a = math.radians((-52, -30, 30, 52)[i])
            p = V(math.sin(a) * 0.5, -math.cos(a) * 0.43, 0.7)
            lathe([(0.01, 0), (0.05, 0.01), (0.055, 0.1), (0.022, 0.14), (0.022, 0.17), (0.01, 0.17)], mat(tone, 0.1, coat=1, glow=0.7), p, subsurf=0)
            ball(p + V(0, 0, 0.18), 0.026, leather)
        tube([belly(-0.36, 1.36, 0.06), belly(0, 1.08, 0.1), belly(0.38, 0.84, 0.08)], 0.04, leather)
        P.sleeves(c, pose, 0.145)
        cuffs(P, pose, leather, 0.152, 0.7)
        gloves = mat("#2b2027", 0.55)
        if standing:  # morcegos de papel
            for x, z, s, turn in ((-1.0, 2.75, 0.2, 14), (1.05, 2.45, 0.25, -10), (0.98, 1.5, 0.15, 18)):
                wing = [(0, 0.12), (0.12, 0.2), (0.3, 0.42), (0.62, 0.4), (1, 0.1), (0.72, 0.08), (0.55, -0.12), (0.34, 0.02), (0.16, -0.24), (0, -0.12)]
                for side in (-1, 1):
                    mirrored([(u * s, v * s) for u, v in wing], 0.012, mat("#3b2a44", 0.8), side, (x, 0.35, z), (0, turn, side * 16), 0.004)
    elif kind == "fantasma":
        mist, pale = mat("#8f97a8", 0.85), mat("#dfe5ee", 0.8, glow=0.25)
        P.torso(mat("#5d6475", 0.8), mat("#4a5060", 0.8), mat("#3a3f4d", 0.6), pose)
        lathe([(0.3, 0.56), (0.5, 0.5), (0.47, 0.84), (0.44, 1.26), (0.3, 1.4)], c, squash=0.8)
        for i in range(15):  # a barra some no ar
            a = i / 15 * 2 * math.pi
            low = 0.2 + 0.14 * (i % 3)
            p = V(math.sin(a) * 0.48, -math.cos(a) * 0.39, 0.58)
            tube([p, p + V(math.sin(a) * 0.05, -math.cos(a) * 0.05, -0.16), V(p.x * 1.2, p.y * 1.2, low + 0.05)], [0.09, 0.065, 0.004], c)
            tube([V(p.x * 1.12, p.y * 1.12, low + 0.16), V(p.x * 1.3, p.y * 1.3, low - 0.08)], [0.035, 0.003], pale)
        for a, b in (((-0.34, 1.38), (0.3, 0.92)), ((0.34, 1.38), (-0.3, 0.92))):
            tube([belly(a[0], a[1], 0.03), belly(0, 1.16, 0.08), belly(b[0], b[1], 0.05)], 0.045, mist)
        belt("#3a3f4d", "#e6ebf2", 0.82)
        P.sleeves(c, pose, 0.13)
        wraps(P, pose, pale)
        gloves = mat("#5d6475", 0.7)
        if standing:  # cachecol que ficou para trás
            for i, (dx, dz) in enumerate(((0.0, 0.0), (0.16, -0.16))):
                tube([(0.1, 0.34, 1.5), (0.55, 0.55, 1.62 + dz), (0.95 + dx, 0.6, 1.36 + dz), (1.32 + dx * 0.5, 0.62, 1.62 + dz)], [0.1, 0.11, 0.075, 0.005], (c, pale)[i])
    elif kind == "brasa":
        coal, ember = mat("#2b272c", 0.8), ember_(FIRE)
        P.torso(coal, coal, mat("#54565f", 0.35, 0.9), pose)
        lathe([(0.3, 0.44), (0.58, 0.4), (0.5, 0.76), (0.44, 0.9), (0.3, 0.9)], coal, squash=0.82)
        for i in range(18):  # a barra em brasa
            a = i / 18 * 2 * math.pi
            p = V(math.sin(a) * 0.575, -math.cos(a) * 0.475, 0.42)
            spike(p, p + V(0, 0, 0.1 + 0.08 * (i % 3)), 0.055, ember if i % 2 else ember_("#ff9a14"))
        for side in (-1, 1):  # quimono cruzado
            tube([belly(side * 0.3, 1.42, 0.0), belly(side * 0.1, 1.22, 0.06), belly(-side * 0.2, 0.94, 0.07)], [0.07, 0.08, 0.07], c)
        hoop(0.78, 0.3, 0.475, 0.17, c, 0.8)
        tube([(0.12, -0.42, 0.88), (0.24, -0.5, 0.66), (0.2, -0.52, 0.46)], [0.05, 0.055, 0.03], c)
        for side in (-1, 1):  # fogueira bordada nos ombros
            ball((side * 0.45, 0, 1.36), (0.2, 0.22, 0.13), coal)
            for i in range(3):
                spike((side * (0.4 + i * 0.07), -0.2, 1.36), (side * (0.4 + i * 0.09), -0.21, 1.48 + 0.03 * (i == 1)), 0.03, ember)
        P.sleeves(coal, pose, 0.155)
        cuffs(P, pose, c, 0.15, 0.7)
        if standing:
            for x, z, r in ((-0.62, 2.9, 0.03), (0.78, 2.6, 0.035), (0.95, 1.9, 0.028), (-1.05, 2.2, 0.03), (0.7, 0.9, 0.03), (-0.6, 0.62, 0.026)):
                spike((x, 0.2, z), (x + 0.03, 0.2, z + 0.13), r, ember)
    elif kind == "tambor":
        wrap = mat("#f2ede2", 0.8)
        trunks = mat("#23273a", 0.75)
        P.trousers(trunks, mat("#4a2d1a", 0.6), pose)
        lathe([(0.02, 0.48), (0.37, 0.48), (0.44, 0.64), (0.43, 0.8), (0.02, 0.8)], trunks, squash=0.8)
        for z in (0.98, 1.06, 1.14):  # faixa na barriga
            hoop(z - 0.06, 0.3, 0.452, 0.07, wrap)
        for side in (-1, 1):  # colete aberto
            tube([(side * 0.3, -0.2, 1.43), (side * 0.32, -0.32, 1.1), (side * 0.34, -0.28, 0.78)], [0.12, 0.13, 0.12], c)
            tube([(side * 0.19, -0.34, 1.42), (side * 0.2, -0.45, 1.1), (side * 0.23, -0.4, 0.76)], 0.02, gold)
            ball((side * 0.44, 0, 1.36), (0.18, 0.21, 0.13), c)
        lathe([(0.3, 0.74), (0.47, 0.72), (0.455, 1.0), (0.43, 1.3), (0.3, 1.38)], c, (0, 0.05, 0), squash=0.76)
        for i in range(26):  # cinto de corda
            a = i / 26 * 2 * math.pi
            ball((math.sin(a) * 0.46, -math.cos(a) * 0.375, 0.74 + 0.012 * (i % 2)), (0.066, 0.05, 0.05), mat("#e4cd96", 0.9))
        for side in (-1, 1):
            tube([(side * 0.05, -0.42, 0.72), (side * 0.16, -0.48, 0.52)], [0.035, 0.045], mat("#e4cd96", 0.9))
        wraps(P, pose, wrap, (0.2, 0.34, 0.48, 0.62, 0.76))
        if standing:  # o tambor nas costas, com os anéis de som
            spot = V(0, 0.52, 1.34)
            lathe([(0.02, -0.26), (0.6, -0.26), (0.7, 0), (0.6, 0.26), (0.02, 0.26)], c, spot, (90, 0, 0))
            for y in (0.79, 0.25):
                disc(V(0, y, 1.34), 0.56, mat("#f3e6cc", 0.7), 0.02)
            for i in range(16):
                a = i / 16 * 2 * math.pi
                ball(V(math.sin(a) * 0.61, 0.77, 1.34 + math.cos(a) * 0.61), 0.035, gold)
            for i in range(3):  # a marca do tambor: três voltas que não se tocam
                tube([V(0, 0.812, 1.34) + V(math.sin(a), 0, math.cos(a)) * (0.12 + 0.2 * k / 10) for k in range(11) for a in [math.radians(i * 120 + k * 14)]], 0.034, c, bezier=False)
            for r, s, e in ((0.98, -62, -20), (0.98, 20, 62), (1.18, -56, -26), (1.18, 26, 56)):
                tube(arc((0, 0.5, 1.5), r, s, e), 0.026, glow("#ffce6a", 2.5), bezier=False)
    elif kind == "plasma":
        plate_, glowing = mat("#4f5566", 0.35, 0.7), glow("#6affb0", 3.5)
        P.torso(mat("#2c303c", 0.6), mat("#3a4152", 0.7), plate_, pose)
        lathe([(0.3, 0.98), (0.5, 0.9), (0.62, 0.86), (0.6, 1.0), (0.48, 1.24), (0.36, 1.42), (0.2, 1.5)], c, squash=0.86)  # poncho
        for i in range(13):
            a = math.radians(-120 + i * 20)
            p = V(math.sin(a) * 0.6, -math.cos(a) * 0.515, 0.9)
            tube([p, p + V(math.sin(a) * 0.02, -math.cos(a) * 0.02, -0.12 - 0.05 * (i % 3))], [0.05, 0.006], c)
        hoop(0.99, 0.5, 0.612, 0.035, mat("#e9d9b8", 0.8), 0.86)
        tube([belly(-0.34, 1.4, 0.08), belly(0, 1.24, 0.17), belly(0.34, 1.4, 0.08)], [0.08, 0.1, 0.08], mat("#8a3b2c", 0.8))
        box((0, -0.42, 0.76), (0.34, 0.08, 0.12), plate_, bevel=0.03)
        ball((0, -0.47, 0.76), 0.035, glowing)
        belt("#3a2a20", "#c9ced8", 0.72)
        box((0.36, -0.22, 0.6), (0.16, 0.2, 0.24), leather, (0, 0, 24), 0.03)
        if standing:
            for side in (-1, 1):
                box((side * 0.26, -0.19, 0.42), (0.21, 0.08, 0.2), plate_, bevel=0.04)
        P.sleeves(mat("#2c303c", 0.6), pose, 0.13)
        cuffs(P, pose, plate_, 0.155, 0.6)
        gloves = mat("#3a2a20", 0.5)
    elif kind == "ronin":
        cloth, cyan, pink = mat("#20222f", 0.55, coat=0.3), glow("#3fe0ff", 4), glow("#ff4fb0", 4)
        P.torso(cloth, mat("#181a24", 0.6), mat("#2f3342", 0.4, 0.5), pose)
        lathe([(0.3, 0.38), (0.6, 0.34), (0.5, 0.76), (0.44, 0.9), (0.3, 0.9)], cloth, squash=0.82)
        for i in range(10):
            a = i / 10 * 2 * math.pi
            tube([V(math.sin(a) * 0.605, -math.cos(a) * 0.5, 0.38), V(math.sin(a) * 0.53, -math.cos(a) * 0.435, 0.62)], 0.014, cyan if i % 2 else pink, bezier=False)
        for side, line in ((-1, cyan), (1, pink)):
            tube([belly(side * 0.3, 1.42, 0.0), belly(side * 0.1, 1.22, 0.06), belly(-side * 0.2, 0.94, 0.07)], [0.07, 0.08, 0.07], c)
            tube([belly(side * 0.22, 1.42, 0.07), belly(side * 0.03, 1.2, 0.14), belly(-side * 0.26, 0.96, 0.13)], 0.014, line)
            box((side * 0.52, 0, 1.36), (0.34, 0.42, 0.08), c, (0, side * 24, 0), 0.03)
            tube([V(side * 0.68, -0.21, 1.27), V(side * 0.68, 0.21, 1.27)], 0.016, line, bezier=False)
        hoop(0.78, 0.3, 0.475, 0.15, c, 0.8)
        ball((0, -0.4, 0.855), (0.07, 0.04, 0.07), cyan)
        P.sleeves(cloth, pose, 0.15)
        wraps(P, pose, cyan, (0.72,))
        gloves = mat("#181a24", 0.5)
        if standing:  # chuva de sinais que não dizem nada
            for i in range(20):
                x = (-1.32, -1.12, 1.06, 1.28, 0.9)[i % 5]
                z = 0.5 + (i * 0.37) % 2.5
                box((x, 0.5, z), ((0.05, 0.11, 0.07)[i % 3], 0.02, (0.12, 0.04, 0.07)[(i // 2) % 3]), cyan if i % 3 else pink, bevel=0.006)
    elif kind == "runas":
        stone, rune_ = mat("#8d948c", 0.8), glow("#9dff8a", 3.5)
        robe(c, pose, mat("#3c4a34", 0.8))
        P.torso(mat("#38402f", 0.8), mat("#38402f", 0.8), leather, pose, -0.02)
        for i in range(9):  # pedras costuradas no manto
            a = math.radians(-160 + i * 40)
            p = V(math.sin(a) * 0.42, -math.cos(a) * 0.35, 1.36)
            ball(p, (0.095, 0.06, 0.08), stone)
        for i, a in enumerate((-46, -16, 16, 46, 132, 164, 196, 228)):
            r = math.radians(a)
            for k, z in enumerate((0.95, 0.62, 0.34)):
                out = (0.47, 0.545, 0.6)[k]
                p = V(math.sin(r) * out, -math.cos(r) * out * 0.82, z)
                ball(p, (0.075, 0.03, 0.085), stone)
                if (i + k) % 2 and i < 4:
                    rune(p + V(math.sin(r) * 0.03, -math.cos(r) * 0.04, 0), 0.05, rune_, i + k)
        belt("#5b3a24", "#9dff8a", 0.82)
        P.sleeves(c, pose, 0.16)
        cuffs(P, pose, mat("#3c4a34", 0.8), 0.16, 0.68)
        if standing:
            for i, (x, z, s) in enumerate(((-1.12, 2.3, 0.13), (1.12, 2.62, 0.12), (1.2, 1.72, 0.1), (-0.98, 2.95, 0.1), (0.78, 3.12, 0.09))):
                rune((x, 0.3, z), s, rune_, i)
    elif kind == "cartografo":
        gleam = glow("#ffe9b0", 3)
        robe(c, pose, gold)
        for side in (-1, 1):
            tube([belly(side * 0.2, 1.44, 0.04), belly(side * 0.08, 1.12, 0.1), V(side * 0.1, -0.44, 0.7), V(side * 0.12, -0.52, 0.2 if standing else 0.56)], [0.045, 0.05, 0.05, 0.05], gold)
            ball((side * 0.42, 0, 1.38), (0.22, 0.24, 0.14), mat("#f0e6cf", 0.8))
        sky = ((-0.42, 0.95), (-0.3, 0.76), (-0.46, 0.56), (-0.33, 0.36), (0.3, 0.9), (0.44, 0.7), (0.3, 0.52), (0.5, 0.34))
        spots = []
        for x, z in sky:  # constelações na túnica
            r = 0.46 + max(0, 0.84 - z) * 0.2
            spots.append(V(x, -math.sqrt(max(0.01, r * r - x * x)) * 0.86, z))
        for i, p in enumerate(spots if standing else spots[:2] + spots[4:6]):
            ball(p, 0.03 if i % 2 else 0.04, gleam)
        if standing:
            for group in (spots[:4], spots[4:]):
                tube(group, 0.008, gleam, bezier=False)
        if standing:  # nas costas, a constelação do controle
            back = [V(x, 0.36 + (1.3 - z) * 0.21, z) for x, z in ((-0.34, 0.5), (-0.26, 0.86), (-0.1, 0.94), (0.1, 0.94), (0.26, 0.86), (0.34, 0.5), (0.16, 0.66), (-0.16, 0.66), (-0.34, 0.5))]
            tube(back, 0.009, gleam, bezier=False)
            for p in back[:-1]:
                ball(p, 0.036, gleam)
        belt("#2a2140", GOLD, 0.84)
        P.sleeves(c, pose, 0.165)
        cuffs(P, pose, gold, 0.158, 0.72)
        if standing:  # um céu ligado por linhas, atrás dele
            line = [V(-1.2, 0.5, 1.75), V(-0.95, 0.5, 2.3), V(-1.15, 0.5, 2.85), V(-0.55, 0.5, 3.15), V(0.1, 0.5, 3.3), V(0.72, 0.5, 3.05), V(1.18, 0.5, 2.6), V(0.98, 0.5, 2.0), V(1.25, 0.5, 1.4)]
            tube(line, 0.009, mat("#bcd0ff", 0.4, glow=0.8), bezier=False)
            for i, p in enumerate(line):
                plate(star(0.1 if i % 2 else 0.14, 0.3), 0.02, gleam, p, bevel=0.004)
    elif kind == "jade":
        jade, deep = mat("#57b98a", 0.16, coat=1), mat("#2c7a5a", 0.2, coat=1)
        P.torso(deep, mat("#2b4a3e", 0.6), jade, pose, 0.02)
        for r in range(4):  # placas presas com cordão dourado
            z = 1.32 - r * 0.13
            for i in range(5):
                a = math.radians(-62 + i * 31 + (15 if r % 2 else 0) * (i < 4))
                if r % 2 and i == 4:
                    continue
                p = V(math.sin(a) * 0.45, -math.cos(a) * 0.38, z)
                box(p, (0.19, 0.06, 0.12), jade if (r + i) % 2 else deep, (0, 0, math.degrees(a)), 0.025)
                ball(p + V(math.sin(a) * 0.035, -math.cos(a) * 0.035, 0.03), 0.016, gold)
        for i in range(7):
            a = math.radians(-84 + i * 28)
            p = V(math.sin(a) * 0.52, -math.cos(a) * 0.44, 0.6)
            box(p, (0.2, 0.06, 0.3), jade if i % 2 else deep, (13, 0, math.degrees(a)), 0.03)
        for side in (-1, 1):
            for k in range(2):
                ball((side * (0.48 + k * 0.07), 0, 1.38 - k * 0.12), (0.25 - k * 0.02, 0.27, 0.12), jade if k == 0 else deep)
            halo((side * 0.55, -0.265, 1.4), 0.075, gold, 0.018)
        hoop(0.74, 0.3, 0.48, 0.14, c, 0.8)
        tube([(0, -0.42, 0.78), (0.03, -0.53, 0.55), (-0.02, -0.55, 0.36)], [0.06, 0.07, 0.05], c)
        halo((0, -0.42, 0.81), 0.075, gold, 0.022)
        P.sleeves(deep, pose, 0.14)
        cuffs(P, pose, jade, 0.158, 0.6)
        gloves = mat("#2b4a3e", 0.5)
        if standing:
            leaf = mat("#8fe0a8", 0.5)
            for x, z, t in ((-1.05, 2.55, 30), (0.98, 2.8, -40), (1.15, 1.95, 70), (-1.18, 1.6, -20), (0.86, 0.5, 50)):
                plate([(0, 0.11), (0.05, 0.03), (0.04, -0.05), (0, -0.11), (-0.04, -0.05), (-0.05, 0.03)], 0.012, leaf, (x, 0.2, z), (20, t, 0), 0.004)
    elif kind == "aurora":
        armor = mat("#f4efe6", 0.22, 0.25, coat=1)
        P.torso(armor, mat("#d9cfc0", 0.6), armor, pose, 0.01)
        if standing:
            cape(P.NEUTRAL, 0.8, 1.3, 1.45, 0.4)
            P.dye(P.NEUTRAL)
        glass = [mat(k, 0.06, coat=1, glow=0.7) for k in ("#ff8fb8", "#ffb45a", "#ffe07a", "#8fd0ff")]
        plate([(0, 0.26), (0.24, 0.17), (0.28, -0.04), (0.13, -0.21), (-0.13, -0.21), (-0.28, -0.04), (-0.24, 0.17)], 0.05, gold, (0, -0.355, 1.2), (-8, 0, 0), 0.03)
        for i in range(8):  # vitral: a manhã em oito fatias
            a0, a1 = i * math.pi / 4 + 0.09, (i + 1) * math.pi / 4 - 0.09
            plate([(math.sin(a) * r, math.cos(a) * r) for a, r in ((a0, 0.065), (a0, 0.185), (a1, 0.185), (a1, 0.065))], 0.03, glass[i % 4], (0, -0.415, 1.2), (-8, 0, 0), 0.006)
        ball((0, -0.42, 1.2), (0.055, 0.03, 0.055), glow("#fff0b0", 3))
        for i in range(5):
            a = math.radians(-60 + i * 30)
            p = V(math.sin(a) * 0.5, -math.cos(a) * 0.43, 0.6)
            box(p, (0.24, 0.05, 0.3), armor, (13, 0, math.degrees(a)), 0.04)
            box(p + V(math.sin(a) * 0.03, -math.cos(a) * 0.035, 0), (0.1, 0.03, 0.19), glass[i % 4], (13, 0, math.degrees(a)), 0.012)
        for side in (-1, 1):
            ball((side * 0.5, 0, 1.38), (0.27, 0.27, 0.17), armor)
            tube([V(side * 0.5, 0, 1.36) + V(math.sin(a) * 0.272, -math.cos(a) * 0.272, 0) for a in [math.radians(-75 + i * 15) for i in range(11)]], 0.02, gold, bezier=False)
            ball((side * 0.52, -0.22, 1.44), (0.07, 0.04, 0.05), glass[1])
        belt("#d9cfc0", GOLD, 0.8)
        P.sleeves(armor, pose, 0.14)
        cuffs(P, pose, armor, 0.16, 0.6)
        gloves = armor
        if standing:
            for i in range(9):  # raios de sol suaves
                a = math.radians(-72 + i * 18)
                p = V(0, 0.62, 1.9)
                d = V(math.sin(a), 0, math.cos(a))
                tube([p + d * 1.0, p + d * (1.34 if i % 2 == 0 else 1.2)], [0.03, 0.006], glow("#ffd98a", 2.4), bezier=False)
    elif kind == "corsario":
        coral, pearl = mat("#241d2b", 0.45, 0.2, coat=0.7), mat("#dfeaf0", 0.12, 0.25, coat=1)
        P.torso(coral, mat("#1d1a26", 0.6), coral, pose, 0.02)
        if standing:  # capa de água-viva
            cape(P.NEUTRAL, 0.78, 1.05, 1.46, 0.42)
            P.dye(P.NEUTRAL)
            jelly = P.tint(0.3, coat=0.6)
            for i in range(9):
                x = -0.88 + i * 0.22
                tube([(x * 0.95, 0.5, 0.46), (x + 0.05 * math.sin(i * 2), 0.56, 0.28), (x * 1.06 - 0.05 * math.sin(i * 2), 0.52, 0.08 + 0.05 * (i % 2))], [0.045, 0.035, 0.008], jelly)
        plate([(0, 0.24), (0.22, 0.18), (0.29, 0), (0.12, -0.22), (0, -0.27), (-0.12, -0.22), (-0.29, 0), (-0.22, 0.18)], 0.07, pearl, (0, -0.36, 1.22), (-8, 0, 0), 0.035)
        for i in range(5):  # leque da concha
            a = math.radians(-44 + i * 22)
            tube([V(0, -0.425, 1.06), V(math.sin(a) * 0.22, -0.435, 1.06 + math.cos(a) * 0.26)], [0.012, 0.03], mat("#b9c9d6", 0.15, 0.3, coat=1), bezier=False)
        ball((0, -0.45, 1.06), 0.05, mat("#fdfaff", 0.08, coat=1, glow=0.5))
        for i in range(7):
            a = math.radians(-81 + i * 27)
            p = V(math.sin(a) * 0.51, -math.cos(a) * 0.43, 0.62)
            box(p, (0.2, 0.06, 0.28), pearl if i % 2 else coral, (13, 0, math.degrees(a)), 0.04)
        for side in (-1, 1):  # ombros de coral
            ball((side * 0.5, 0, 1.36), (0.25, 0.26, 0.15), pearl)
            for i, (dx, dy, h) in enumerate(((0.0, 0.05, 0.42), (0.13, 0.0, 0.34), (0.22, 0.08, 0.22))):
                p = V(side * (0.44 + dx), dy, 1.42 - dx * 0.4)
                q = p + V(side * (0.1 + dx * 0.7), 0.05, h)
                tube([p, p.lerp(q, 0.55) + V(side * 0.03, 0, 0), q], [0.065, 0.05, 0.03], coral)
                m = p.lerp(q, 0.6)
                tube([m, m + V(-side * 0.09, -0.02, 0.13)], [0.035, 0.02], coral)
        belt("#1d1a26", "#dfeaf0", 0.82)
        P.sleeves(coral, pose, 0.14)
        cuffs(P, pose, pearl, 0.16, 0.6)
        gloves = mat("#2c2536", 0.45, coat=0.5)
    elif kind == "ceifador":
        night = mat("#15131b", 0.75)
        robe(night, pose, None, 0.66)
        if standing:
            cape("#15131b", 0.8, 1.34, 1.48, 0.42)
        for side in (-1, 1):
            tube([belly(side * 0.26, 1.44, 0.02), belly(side * 0.16, 1.1, 0.09), V(side * 0.2, -0.46, 0.66), V(side * 0.27, -0.54, 0.16 if standing else 0.54)], [0.06, 0.07, 0.07, 0.07], c)
            for k in range(3):  # ombros em lua
                tube(arc((side * 0.5, -0.02, 1.36 - k * 0.09), 0.24 - k * 0.02, side * -30, side * 100, 10), [0.012 + 0.04 * math.sin(math.pi * i / 10) for i in range(11)], mat("#3a3648", 0.35, 0.8), bezier=False)
        ball((0, -0.43, 1.34), (0.085, 0.04, 0.085), mat("#0a090d", 0.2, coat=1))
        halo((0, -0.44, 1.34), 0.1, mat("#c9ced8", 0.2, 1), 0.02)
        hoop(0.8, 0.3, 0.485, 0.07, mat("#3a3648", 0.35, 0.8), 0.82)
        P.sleeves(night, pose, 0.17)
        cuffs(P, pose, c, 0.168, 0.7)
        gloves = mat("#2a2733", 0.6)
    elif kind == "monge":
        ochre = mat("#d99a3a", 0.75)
        P.torso(white, ochre, mat("#8a5a34", 0.7), pose)
        lathe([(0.3, 0.38), (0.58, 0.34), (0.5, 0.76), (0.44, 0.9), (0.3, 0.9)], white, squash=0.82)
        hoop(0.33, 0.5, 0.596, 0.06, ochre)
        tube([belly(-0.34, 1.42, 0.02), belly(-0.06, 1.16, 0.1), belly(0.3, 0.9, 0.08)], [0.1, 0.12, 0.1], c)
        tube([V(-0.3, 0.2, 1.44), V(0.02, 0.36, 1.2), V(0.34, 0.24, 0.94)], [0.1, 0.12, 0.1], c)
        hoop(0.76, 0.3, 0.478, 0.13, ochre, 0.8)
        tube([(0.1, -0.41, 0.8), (0.17, -0.52, 0.56), (0.14, -0.55, 0.38)], [0.055, 0.06, 0.04], ochre)
        sun = mat("#e9a72e", 0.4, 0.5)
        disc(V(0, 0.372, 1.14), 0.13, sun, 0.02)  # o sol bordado nas costas
        for i in range(12):
            a = i * math.pi / 6
            spike(V(math.sin(a) * 0.16, 0.37, 1.14 + math.cos(a) * 0.16), V(math.sin(a) * 0.26, 0.35, 1.14 + math.cos(a) * 0.26), 0.026, sun)
        for i in range(15):  # contas de madeira
            a = math.radians(-105 + i * 15)
            ball((math.sin(a) * 0.32, -math.cos(a) * 0.36 - 0.02, 1.4 - 0.2 * math.cos(a) * (abs(a) < 1.4)), 0.048, mat("#6b3a22", 0.35, coat=0.8))
        P.sleeves(white, pose, 0.15)
        for side, (elbow, hand) in P.hands(pose).items():
            elbow, hand = Vector(elbow), Vector(hand)
            turn = [math.degrees(v) for v in (hand - elbow).normalized().to_track_quat("Z", "Y").to_euler()]
            lathe([(0.1, -0.14), (0.165, -0.15), (0.175, 0.06), (0.1, 0.08)], gold, elbow.lerp(hand, 0.62), turn, subsurf=0)
        gloves = gold
    elif kind == "estelar":
        suit, seam = mat("#e6e9f0", 0.4, coat=0.4), mat("#d9a23a", 0.2, 1)
        P.torso(suit, mat("#cdd2dd", 0.5), mat("#5b6274", 0.45, 0.4), pose, 0.05, 0.85)
        plate([(-0.26, 0.22), (0.26, 0.22), (0.3, 0.02), (0.18, -0.2), (-0.18, -0.2), (-0.3, 0.02)], 0.07, mat("#39415a", 0.35, 0.5, coat=0.6), (0, -0.4, 1.2), (-6, 0, 0), 0.03)
        plate(star(0.17, 0.44, 5), 0.05, P.tint(0.2, coat=1), (0, -0.46, 1.2), (-6, 0, 0), 0.012)
        for line in (((-0.36, 1.36), (-0.28, 1.2), (-0.38, 1.08), (-0.3, 0.92)), ((0.38, 1.3), (0.31, 1.14), (0.4, 1.0)), ((-0.12, 0.92), (-0.02, 0.86), (0.06, 0.92), (0.16, 0.84))):
            crack([V(x, belly(x, z, 0.075).y, z) for x, z in line], seam, 0.02)
        for side in (-1, 1):
            ball((side * 0.5, 0, 1.36), (0.25, 0.26, 0.17), suit)
            crack([V(side * 0.4, -0.24, 1.44), V(side * 0.5, -0.265, 1.36), V(side * 0.58, -0.245, 1.42), V(side * 0.66, -0.19, 1.34)], seam, 0.02)
            if standing:
                box((side * 0.26, -0.2, 0.42), (0.2, 0.07, 0.16), c, bevel=0.03)
                crack([V(side * 0.18, -0.25, 0.48), V(side * 0.25, -0.255, 0.4), V(side * 0.33, -0.25, 0.44)], seam, 0.014)
        if standing:  # o que sobrou da mochila de voo
            box((0, 0.5, 1.12), (0.74, 0.34, 0.76), mat("#5b6274", 0.4, 0.5), bevel=0.1)
            for side in (-1, 1):
                lathe([(0.02, -0.12), (0.1, -0.12), (0.13, 0.1), (0.02, 0.12)], c, (side * 0.22, 0.54, 0.72), subsurf=0)
            crack([V(-0.28, 0.68, 1.36), V(-0.08, 0.685, 1.18), V(-0.18, 0.685, 1.04), V(0.1, 0.685, 0.88)], seam, 0.022)
        belt("#39415a", "#d9a23a", 0.76)
        P.sleeves(suit, pose, 0.165)
        cuffs(P, pose, c, 0.17, 0.66)
        gloves = mat("#cdd2dd", 0.5)
    elif kind == "tempestade":
        cloth, copper = mat("#6d7686", 0.85), mat("#c8733c", 0.25, 1)
        robe(cloth, pose, None, 0.64)
        for side in (-1, 1):
            tube([belly(side * 0.24, 1.44, 0.03), belly(side * 0.13, 1.1, 0.09), V(side * 0.16, -0.46, 0.66), V(side * 0.22, -0.53, 0.2 if standing else 0.56)], [0.05, 0.055, 0.055, 0.05], c)
            for k in range(3):  # ombreiras de cobre
                ball((side * (0.48 + k * 0.07), 0, 1.42 - k * 0.1), (0.24 - k * 0.02, 0.26 - k * 0.01, 0.1), copper)
            tube(zigzag((side * 0.44, -0.24, 1.47), (side * 0.66, -0.24, 1.18), 0.035, 4), 0.016, glow(BOLT, 3), bezier=False)
        for i in range(7):  # vento bordado
            a = math.radians(-66 + i * 22)
            p = V(math.sin(a) * 0.58, -math.cos(a) * 0.475, 0.42)
            tube([p + V(0, -0.015, 0.1), p + V(0.05, -0.03, 0.02), p + V(-0.02, -0.035, -0.04)], [0.012, 0.018, 0.01], mat("#aab6c8", 0.7))
        belt("#3b3f4b", "#c8733c", 0.84)
        P.sleeves(cloth, pose, 0.17)
        cuffs(P, pose, copper, 0.16, 0.72)
    elif kind == "trovao":
        hide, bronze = mat("#33261f", 0.6, coat=0.3), mat("#b5803c", 0.28, 1)
        P.torso(hide, mat("#2a211c", 0.7), mat("#3f2e22", 0.55), pose, 0.02)
        for r in range(3):
            hoop(1.0 + r * 0.115, 0.3, 0.458 + 0.006 * r, 0.05, bronze)
        plate([(0, 0.2), (0.24, 0.16), (0.27, 0), (0, -0.2), (-0.27, 0), (-0.24, 0.16)], 0.05, bronze, (0, -0.38, 1.3), (-10, 0, 0), 0.03)
        tube(zigzag((0, -0.45, 1.42), (0, -0.45, 1.14), 0.05, 4), 0.022, glow(BOLT, 3.4), bezier=False)
        for i in range(8):
            a = math.radians(-80 + i * 23)
            p = V(math.sin(a) * 0.5, -math.cos(a) * 0.42, 0.62)
            plate([(-0.1, 0.16), (0.1, 0.16), (0.09, -0.12), (0, -0.2), (-0.09, -0.12)], 0.03, hide if i % 2 else c, p, (12, 0, math.degrees(a)), 0.012)
        cloud = mat("#cfd8e6", 0.8)
        for a in (-52, 0, 52):  # tambores de nuvem no cinto
            r = math.radians(a)
            p = V(math.sin(r) * 0.53, -math.cos(r) * 0.47, 0.76)
            disc(p, 0.12, bronze, 0.09, (90, 0, a))
            disc(p + V(math.sin(r) * 0.095, -math.cos(r) * 0.095, 0), 0.095, cloud, 0.012, (90, 0, a))
        fur_ring((0, 0, 1.42), 0.42, 0.33, 18, 0.11, mat("#8d8378", 0.95))
        for side in (-1, 1):
            ball((side * 0.5, 0, 1.36), (0.23, 0.24, 0.14), bronze)
            tube([(side * 0.55, 0.02, 1.46), (side * 0.72, 0.05, 1.66), (side * 0.68, 0.04, 1.86)], [0.05, 0.04, 0.015], mat("#6b5140", 0.8))
            tube([(side * 0.7, 0.05, 1.62), (side * 0.86, 0.05, 1.74)], [0.03, 0.01], mat("#6b5140", 0.8))
        P.sleeves(hide, pose, 0.135)
        cuffs(P, pose, bronze, 0.16, 0.6)
        gloves = mat("#4a372b", 0.55)
    return gloves


def left(P, kind):
    """A mão da esquerda de quem olha. Devolve se há peça."""
    hand = Vector(P.hands("pe")[-1][1])
    x, y, z = hand
    gold, steel, wood = mat(GOLD, 0.22, 1), mat(STEEL, 0.25, 1), mat(WOOD, 0.45, coat=0.4)
    if kind == "capita":
        blade(hand + V(0, 0, 0.14), 1.35, 0.1, "#dfe6ee", -7, -0.34)
        box(hand + V(0, 0, 0.14), (0.16, 0.1, 0.07), gold, bevel=0.02)
        for side in (-1, 1):  # guarda de âncora
            tube([hand + V(0, -0.02, 0.16), hand + V(side * 0.17, -0.03, 0.1), hand + V(side * 0.25, -0.03, 0.27)], [0.04, 0.04, 0.03], gold)
            spike(hand + V(side * 0.25, -0.03, 0.25), hand + V(side * 0.31, -0.03, 0.34), 0.05, gold)
        halo(hand + V(0, -0.02, -0.26), 0.07, gold, 0.022)
        tube([hand + V(0, 0, -0.2), hand + V(0, 0, 0.12)], 0.045, mat("#12323a", 0.6))
    elif kind == "navegador":
        brass, d = mat("#d9a14a", 0.22, 1), V(-0.24, -0.28, 0.93).normalized()
        turn = [math.degrees(v) for v in d.to_track_quat("Z", "Y").to_euler()]
        for i, r in enumerate((0.115, 0.093, 0.072)):
            lathe([(0.02, 0), (r, 0), (r, 0.34), (0.02, 0.34)], mat("#6b3a22", 0.4, coat=0.7) if i % 2 == 0 else brass, hand + d * (-0.22 + i * 0.31), turn, subsurf=0)
            lathe([(0.02, 0), (r + 0.018, 0), (r + 0.018, 0.045), (0.02, 0.045)], brass, hand + d * (-0.22 + i * 0.31), turn, subsurf=0)
        lathe([(0.02, 0), (0.09, 0), (0.09, 0.05), (0.02, 0.05)], brass, hand + d * 0.74, turn, subsurf=0)
    elif kind == "cacadora":  # lanterna baixa
        iron = mat("#3a3440", 0.35, 0.9)
        halo(hand + V(0, -0.02, -0.14), 0.1, iron, 0.018)
        spot = hand + V(0, -0.02, -0.5)
        for dz, r in ((0.2, 0.15), (-0.2, 0.17)):
            lathe([(0.02, -0.03), (r, -0.03), (r * 0.8, 0.035), (0.02, 0.04)], iron, spot + V(0, 0, dz), subsurf=0)
        lathe([(0.02, -0.16), (0.12, -0.16), (0.13, 0), (0.11, 0.16), (0.02, 0.16)], mat("#ffcf6a", 0.2, glow=1.6), spot)
        for i in range(4):
            a = i * math.pi / 2 + 0.6
            tube([spot + V(math.cos(a) * 0.145, math.sin(a) * 0.145, -0.19), spot + V(math.cos(a) * 0.13, math.sin(a) * 0.13, 0.19)], 0.014, iron, bezier=False)
    elif kind in ("fantasma",):
        kama(hand, -1)
        chain = [hand + V(0, 0, -0.18), V(-0.75, -0.62, 0.62), V(-0.2, -0.74, 0.44), V(0.3, -0.66, 0.5), Vector(P.hands("pe")[1][1]) + V(0, 0, -0.16)]
        links(chain, mat("#c9d0dc", 0.25, 1), 26)
    elif kind == "brasa":  # katana trincada com brasa por dentro
        blade(hand + V(0, 0, 0.16), 1.62, 0.075, "#3d3f4a", -10, -0.12)
        lean = math.tan(math.radians(10))
        path = [hand + V(-lean * h - 0.045 * (h / 1.6) ** 2 + 0.025 * (-1) ** i, -0.03, 0.2 + h) for i, h in enumerate((0.05, 0.25, 0.42, 0.62, 0.8, 1.0, 1.2, 1.38))]
        crack(path, ember_(FIRE), 0.022)
        for i in (1, 3, 5):
            crack([path[i], path[i] + V(0.055 * (-1) ** i, 0, 0.09)], glow("#ffb03a", 4.5), 0.014)
        disc(hand + V(0, 0, 0.17), 0.13, mat("#8a4a2a", 0.3, 0.9), 0.035, (0, -10, 0))
        tube([hand + V(0.06, 0, -0.34), hand + V(0, 0, 0.16)], 0.048, mat("#d23b2c", 0.7))
    elif kind == "tambor":
        stick(hand, -1)
    elif kind == "ronin":  # lâmina de luz de duas cores
        lean = V(-0.17, 0, 0.985)
        tube([hand + lean * -0.34, hand + lean * 0.16], 0.052, mat("#20222f", 0.35, 0.6))
        box(hand + lean * 0.19, (0.2, 0.14, 0.06), mat("#8a90a6", 0.25, 1), (0, -10, 0), 0.015)
        tube([hand + lean * 0.24 + V(-0.028, 0, 0), hand + lean * 1.86 + V(-0.012, 0, 0)], [0.04, 0.028], glow("#3fe0ff", 5), bezier=False)
        tube([hand + lean * 0.24 + V(0.028, 0, 0), hand + lean * 1.8 + V(0.012, 0, 0)], [0.04, 0.028], glow("#ff4fb0", 5), bezier=False)
    elif kind == "runas":  # cinzel de cristal
        tube([hand + V(0.02, 0, -0.24), hand + V(-0.03, 0, 0.2)], 0.045, wood)
        lathe([(0.02, 0), (0.07, 0), (0.07, 0.05), (0.02, 0.05)], gold, hand + V(-0.035, 0, 0.2), subsurf=0)
        lathe([(0.02, 0), (0.09, 0.08), (0.085, 0.4), (0.004, 0.72)], mat("#b6ffc6", 0.05, coat=1, glow=0.9), hand + V(-0.04, 0, 0.24), (0, -6, 0), segments=6, subsurf=0)
    elif kind == "cartografo":  # astrolábio
        brass, spot = mat("#d9a14a", 0.22, 1), hand + V(-0.06, -0.06, 0.52)
        tube([hand + V(0, 0, -0.1), hand + V(-0.04, -0.03, 0.2)], 0.035, brass)
        for r, w, turn in ((0.32, 0.032, (0, 0, 12)), (0.265, 0.018, (58, 0, 12)), (0.255, 0.018, (0, 0, 74)), (0.2, 0.014, (28, 0, -36))):
            halo(spot, r, brass, w, turn)
        ball(spot, 0.075, glow("#ffe9b0", 2.6))
        ball(spot + V(0.19, -0.1, 0.12), 0.034, mat("#7fb2ff", 0.2, coat=1, glow=0.6))
    elif kind == "plasma":  # pistola larga com cilindro de plasma
        body_, spot = mat("#4f5566", 0.3, 0.8), hand + V(0, -0.1, 0.12)
        box(hand + V(0.02, 0, -0.02), (0.1, 0.13, 0.28), mat("#3a2a20", 0.6), (0, 12, 0), 0.03)
        box(spot + V(-0.1, 0, 0.09), (0.62, 0.2, 0.22), body_, bevel=0.05)
        tube([spot + V(-0.3, 0, 0.1), spot + V(-0.62, 0, 0.1)], [0.095, 0.115], body_)
        tube([spot + V(-0.6, 0, 0.1), spot + V(-0.66, 0, 0.1)], 0.08, glow("#6affb0", 4))
        tube([spot + V(-0.24, -0.11, 0.1), spot + V(0.1, -0.11, 0.1)], 0.062, glow("#6affb0", 3))
        for dx in (-0.25, -0.07, 0.11):
            halo(spot + V(dx, -0.11, 0.1), 0.07, mat("#c9ced8", 0.25, 1), 0.014, (0, 0, 90))
    elif kind == "aurora":  # espada larga de vidro
        lean = -7
        outline = [(-0.15, 0.0), (-0.17, 1.1), (0, 1.55), (0.17, 1.1), (0.15, 0.0)]
        plate(outline, 0.045, mat("#ffd0dd", 0.04, 0.1, coat=1, glow=0.55), hand + V(0, 0, 0.2), (0, lean, 0), 0.02)
        for i, tone in enumerate(("#ff8fb8", "#ffb45a", "#ffe07a", "#8fd0ff")):
            z = 0.1 + i * 0.3
            plate([(-0.095, z), (-0.1, z + 0.24), (0.1, z + 0.24 if i < 3 else z + 0.36), (0.095, z)], 0.07, mat(tone, 0.05, coat=1, glow=0.9), hand + V(0, 0, 0.2), (0, lean, 0), 0.01)
        box(hand + V(0, 0, 0.18), (0.5, 0.12, 0.08), gold, (0, lean, 0), 0.025)
        ball(hand + V(0, -0.06, 0.18), 0.06, glow("#fff0b0", 3))
        tube([hand + V(0.03, 0, -0.32), hand + V(0, 0, 0.14)], 0.048, mat("#f4efe6", 0.4, coat=0.6))
        ball(hand + V(0.035, 0, -0.35), 0.07, gold)
    elif kind == "corsario":  # âncora de duas pontas
        iron, pearl = mat("#39434f", 0.35, 0.8), mat("#dfeaf0", 0.12, 0.25, coat=1)
        tube([(x, y, 0.2), (x, y, 2.28)], 0.052, iron)
        for z0, up in ((0.2, 1), (2.28, -1)):
            for side in (-1, 1):
                tube([(x, y, z0), (x + side * 0.24, y, z0 + up * 0.03), (x + side * 0.4, y, z0 + up * 0.3)], [0.06, 0.06, 0.035], iron)
                plate([(0, 0.17), (0.1, -0.03), (-0.1, -0.03)], 0.05, pearl, (x + side * 0.41, y, z0 + up * 0.32), (0, side * 14 * up + (180 if up < 0 else 0), 0), 0.015)
        for h in (0.62, 1.84):
            lathe([(0.02, -0.05), (0.085, -0.05), (0.085, 0.05), (0.02, 0.05)], pearl, (x, y, h), subsurf=0)
        links([V(x, y - 0.08, 1.84), V(x + 0.2, y - 0.12, 1.5), V(x - 0.17, y - 0.12, 0.95), V(x + 0.12, y - 0.1, 0.62)], glow(SEA, 2.4), 13, 0.05)
    elif kind == "monge":
        solar(hand, -1)
    elif kind == "estelar":  # lança montada com o casco da nave
        hull, seam = mat("#6b7388", 0.35, 0.8), mat("#d9a23a", 0.2, 1)
        tube([(x, y, 0.06), (x, y, 2.0)], 0.045, hull)
        for h in (0.5, z - 0.22, z + 0.2, 1.72):
            lathe([(0.02, -0.035), (0.07, -0.035), (0.07, 0.035), (0.02, 0.035)], seam, (x, y, h), subsurf=0)
        plate([(-0.16, 0), (-0.24, 0.32), (-0.09, 0.62), (0.03, 0.98), (0.12, 0.55), (0.2, 0.36), (0.1, 0)], 0.07, mat("#e6e9f0", 0.3, 0.4, coat=0.5), (x, y, 1.96), bevel=0.02)
        plate([(-0.16, 0.02), (-0.235, 0.3), (-0.13, 0.4), (-0.02, 0.24), (-0.05, 0.02)], 0.09, P.tint(0.35, coat=0.6), (x, y, 1.96), bevel=0.012)
        crack([V(x - 0.02, y - 0.06, 2.0), V(x + 0.03, y - 0.06, 2.2), V(x - 0.05, y - 0.06, 2.36), V(x + 0.03, y - 0.06, 2.62)], seam, 0.018)
    elif kind == "tempestade":  # cajado com um raio preso na lanterna
        copper, spot = mat("#c8733c", 0.25, 1), V(x, y, 2.28)
        tube([(x, y, 0.04), (x, y, 1.96)], 0.045, mat("#4a3a30", 0.6))
        lathe([(0.02, -0.05), (0.1, -0.05), (0.15, 0.03), (0.02, 0.05)], copper, (x, y, 1.98), subsurf=0)
        lathe([(0.15, -0.03), (0.18, 0.0), (0.05, 0.12), (0.01, 0.2)], copper, (x, y, 2.6), subsurf=0)
        for i in range(5):
            a = i / 5 * 2 * math.pi + 0.3
            tube([(x + math.cos(a) * 0.13, y + math.sin(a) * 0.13, 2.0), (x + math.cos(a) * 0.23, y + math.sin(a) * 0.23, 2.3), (x + math.cos(a) * 0.14, y + math.sin(a) * 0.14, 2.6)], 0.018, copper)
        tube(zigzag(spot + V(0.02, 0, 0.27), spot + V(-0.02, 0, -0.27), 0.075, 5), [0.012, 0.03, 0.036, 0.036, 0.03, 0.01], glow(BOLT, 4.5), bezier=False)
    elif kind == "trovao":  # machado cerimonial
        bronze = mat("#b5803c", 0.28, 1)
        tube([(x, y, 0.2), (x, y, 2.1)], 0.048, mat("#4a3022", 0.55))
        edge = [(0.03, 0.16), (0.2, 0.3), (0.44, 0.4), (0.5, 0.06), (0.4, -0.26), (0.2, -0.13), (0.03, -0.1)]
        mirrored(edge, 0.06, bronze, -1, (x, y, 1.84), bevel=0.02)
        mirrored([(a * 0.55, b * 0.6) for a, b in edge], 0.06, bronze, 1, (x, y, 1.84), bevel=0.02)
        tube(zigzag((x - 0.12, y - 0.05, 1.98), (x - 0.4, y - 0.05, 1.86), 0.035, 4), 0.014, glow(BOLT, 3.4), bezier=False)
        spike((x, y, 2.08), (x, y, 2.34), 0.06, bronze)
        for h in (0.6, z - 0.2, 1.4):
            lathe([(0.02, -0.04), (0.068, -0.04), (0.068, 0.04), (0.02, 0.04)], bronze, (x, y, h), subsurf=0)
    else:
        return False
    return True


def right(P, kind):
    """A mão da direita de quem olha."""
    hand = Vector(P.hands("pe")[1][1])
    gold, wood = mat(GOLD, 0.22, 1), mat(WOOD, 0.45, coat=0.4)
    if kind == "navegador":  # mapa vivo: o papel flutua e o caminho acende
        paper, spot, turn = mat("#f0deb4", 0.8), hand + V(0.08, -0.2, 0.36), (14, 0, 10)
        plate([(-0.34, 0.24), (-0.1, 0.27), (0.14, 0.23), (0.36, 0.26), (0.34, -0.22), (0.1, -0.26), (-0.12, -0.21), (-0.36, -0.25)], 0.02, paper, spot, turn, 0.006)
        for side in (-1, 1):
            tube([spot + V(side * 0.35, side * 0.06, 0.29), spot + V(side * 0.35, side * 0.06 - 0.02, -0.28)], 0.035, mat("#dcc08a", 0.8))
        route = [spot + V(a, -0.05 + a * 0.17, b) for a, b in ((-0.24, -0.12), (-0.14, 0.03), (-0.02, -0.03), (0.08, 0.1), (0.2, 0.06))]
        tube(route, 0.014, glow("#ff9d3a", 3), bezier=False)
        for a in (45, -45):
            plate([(-0.06, 0.012), (0.06, 0.012), (0.06, -0.012), (-0.06, -0.012)], 0.02, mat("#d23b2c", 0.6), route[-1] + V(0, -0.02, 0), (0, a, 0), 0.004)
        for a, b, s in ((-0.2, 0.13, 0.06), (0.02, -0.15, 0.075), (0.24, -0.1, 0.05)):
            ball(spot + V(a, -0.03 + a * 0.17, b), (s, 0.012, s * 0.7), mat("#8fc0a0", 0.8))
    elif kind == "cacadora":  # besta dobrável
        steel, spot = mat("#c9c2b4", 0.28, 1), hand + V(0.02, -0.16, 0.1)
        tube([hand + V(-0.02, 0.02, -0.06), spot + V(0.02, -0.02, 0.62)], 0.05, wood)
        for side in (-1, 1):
            tube([spot + V(0.01, -0.02, 0.5), spot + V(side * 0.24, -0.02, 0.5), spot + V(side * 0.4, 0, 0.34)], [0.035, 0.032, 0.018], steel)
            tube([spot + V(side * 0.4, 0, 0.34), spot + V(0, -0.03, 0.14)], 0.008, mat("#f2ede2", 0.6), bezier=False)
        tube([spot + V(0, -0.06, 0.14), spot + V(0.02, -0.06, 0.74)], 0.014, steel, bezier=False)
        spike(spot + V(0.02, -0.06, 0.7), spot + V(0.025, -0.06, 0.86), 0.04, glow("#66e08a", 2.6))
    elif kind == "fantasma":
        kama(hand, 1)
    elif kind == "tambor":
        stick(hand, 1)
    elif kind == "runas":  # tábua de pedra
        spot, turn = hand + V(0.03, -0.16, 0.14), (-10, 0, 8)
        plate([(-0.22, 0.3), (0.16, 0.34), (0.25, 0.24), (0.22, -0.28), (-0.24, -0.3)], 0.08, mat("#8d948c", 0.85), spot, turn, 0.03)
        for i, (a, b) in enumerate(((-0.1, 0.18), (0.09, 0.18), (-0.1, 0.0), (0.09, -0.01), (-0.09, -0.18), (0.09, -0.18))):
            rune(spot + V(a, -0.075 + b * 0.17 + a * 0.12, b), 0.06, glow("#9dff8a", 3), i)
    elif kind == "cartografo":  # pena de luz
        tip = hand + V(-0.12, -0.12, 0.1)
        tube([tip, hand + V(0.06, -0.06, 0.3), hand + V(0.26, 0, 0.72)], [0.008, 0.016, 0.01], gold)
        plate([(0, -0.24), (0.08, -0.06), (0.1, 0.14), (0.03, 0.36), (-0.07, 0.16), (-0.06, -0.06)], 0.016, mat("#dfe9ff", 0.5, glow=0.8), hand + V(0.18, -0.03, 0.5), (0, 24, 0), 0.006)
        ball(tip, 0.035, glow("#ffe9b0", 4))
    elif kind == "jade":  # escudo redondo entalhado
        jade, deep, spot, turn = mat("#57b98a", 0.16, coat=1), mat("#2c7a5a", 0.2, coat=1), V(0.72, -0.47, 0.96), (90, 0, 14)
        for r, m, d in ((0.56, gold, 0.0), (0.51, jade, -0.035), (0.3, deep, -0.06), (0.12, gold, -0.09)):
            disc(spot + V(0, d, 0), r, m, 0.05, turn)
        for i in range(8):  # montanhas em volta do lago
            a = i * math.pi / 4
            q = spot + V(math.sin(a) * 0.4, -0.1 + math.sin(a) * 0.1, math.cos(a) * 0.4)
            spike(q, q + V(math.sin(a) * 0.09, 0, math.cos(a) * 0.09), 0.06, deep)
        for r in (0.18, 0.24):
            halo(spot + V(0, -0.115, 0), r, jade, 0.014, (0, 0, 14))
    elif kind == "monge":
        solar(hand, 1)
    elif kind == "trovao":  # trompa enorme
        horn, bronze = mat("#e6d3b0", 0.4, coat=0.7), mat("#b5803c", 0.28, 1)
        line = [hand + V(-0.26, -0.2, 0.02), hand + V(-0.02, -0.16, -0.16), hand + V(0.28, -0.14, -0.06), hand + V(0.5, -0.16, 0.3), hand + V(0.5, -0.24, 0.62)]
        tube(line, [0.035, 0.06, 0.1, 0.15, 0.22], horn, caps=False)
        for i, r in ((1, 0.075), (2, 0.115), (3, 0.165)):
            a, b = line[i - 1], line[i + 1]
            turn = [math.degrees(v) for v in (b - a).normalized().to_track_quat("Z", "Y").to_euler()]
            lathe([(r * 0.7, -0.03), (r + 0.012, -0.03), (r + 0.012, 0.03), (r * 0.7, 0.03)], bronze, line[i], turn, subsurf=0)
        mouth = line[4] + V(0, -0.03, 0.05)
        turn = [math.degrees(v) for v in V(0, -0.24, 0.97).to_track_quat("Z", "Y").to_euler()]
        lathe([(0.17, -0.04), (0.255, 0.0), (0.24, 0.035), (0.17, 0.0)], bronze, mouth, turn, subsurf=0)
        ball(mouth + V(0, 0, -0.03), (0.19, 0.19, 0.04), mat("#2a1d14", 0.9), turn)
        ball(line[0] + V(-0.03, -0.01, 0.02), 0.045, bronze)
    elif kind == "estelar":  # um pedaço de estrela na palma
        spot = hand + V(0.04, -0.12, 0.26)
        for i in range(5):
            a = i * 1.257
            spike(spot + V(math.sin(a) * 0.03, 0, math.cos(a) * 0.03), spot + V(math.sin(a) * 0.17, -0.03, math.cos(a) * 0.17), 0.06, mat("#ffe39a", 0.2, coat=1, glow=1.2))
        ball(spot, 0.075, glow("#fff3c4", 3))
    elif kind == "tempestade":  # uma nuvenzinha
        puff(hand + V(0.04, -0.12, 0.27), 0.1, mat("#c3ccda", 0.9), 1.2)
        tube(zigzag(hand + V(0.03, -0.2, 0.2), hand + V(0.0, -0.2, -0.02), 0.03, 4), 0.014, glow(BOLT, 4), bezier=False)
    else:
        return False
    return True


def kama(hand, side):
    """Foice curta de mão, uma em cada ponta da corrente."""
    tube([hand + V(side * 0.04, 0, -0.2), hand + V(-side * 0.02, 0, 0.42)], 0.036, mat("#4a5060", 0.6))
    top = hand + V(-side * 0.02, 0, 0.42)
    edge = [(0, 0.05), (0.2, 0.12), (0.42, 0.04), (0.56, -0.18), (0.38, -0.04), (0.18, 0.0), (0, -0.05)]
    mirrored(edge, 0.03, mat("#dfe5ee", 0.2, 1), side, top, bevel=0.01)
    ball(top, 0.05, mat("#8f97a8", 0.3, 0.9))


def links(path, material, count, size=0.042):
    """Corrente: elos alternados ao longo de uma curva."""
    path = [Vector(p) for p in path]
    for i in range(count):
        t = i / (count - 1) * (len(path) - 1)
        k = min(int(t), len(path) - 2)
        a, b = path[max(k - 1, 0)], path[min(k + 2, len(path) - 1)]
        p, q, u = path[k], path[k + 1], t - k
        m1, m2 = (q - a) * 0.5, (b - p) * 0.5  # curva suave que passa pelos pontos
        spot = p * (2 * u**3 - 3 * u**2 + 1) + m1 * (u**3 - 2 * u**2 + u) + q * (3 * u**2 - 2 * u**3) + m2 * (u**3 - u**2)
        halo(spot, size, material, size * 0.26, (0, 0, 80 if i % 2 else 10))


def stick(hand, side):
    """Baqueta do tambor."""
    tube([hand + V(side * -0.12, 0.02, -0.2), hand + V(side * 0.3, -0.06, 0.72)], [0.045, 0.034], mat("#e4cd96", 0.6, coat=0.3))
    ball(hand + V(side * 0.31, -0.06, 0.74), 0.095, mat("#d23b2c", 0.6))
    halo(hand + V(side * 0.02, -0.02, 0.12), 0.05, mat("#d23b2c", 0.7), 0.014, (90, 0, 0))


def solar(hand, side):
    """Disco solar da manopla."""
    gold, spot = mat(GOLD, 0.2, 1), hand + V(side * 0.02, -0.15, 0.02)
    disc(spot, 0.15, gold, 0.03)
    disc(spot + V(0, -0.035, 0), 0.09, mat("#ffdf8a", 0.3, glow=0.9), 0.012)
    for i in range(10):
        a = i * math.pi / 5
        spike(spot + V(math.sin(a) * 0.15, 0, math.cos(a) * 0.15), spot + V(math.sin(a) * 0.235, 0, math.cos(a) * 0.235), 0.03, gold)


def headwear(P, kind, pose):
    HEAD = P.HEAD
    c, gold = P.tint(0.6), mat(GOLD, 0.2, 1)
    if kind == "capita":  # abas largas viradas para cima, com a concha
        top = V(0, 0.02, 2.46)
        lathe([(0.02, 0.0), (0.98, 0.02), (1.02, 0.06), (0.98, 0.09), (0.02, 0.08)], c, top, (6, 0, 0), squash=0.86)
        for side in (-1, 1):
            tube([top + V(side * 0.5, -0.62, 0.06), top + V(side * 0.95, -0.1, 0.24), top + V(side * 0.62, 0.56, 0.12)], [0.05, 0.12, 0.05], c)
            tube([top + V(side * 0.5, -0.66, 0.12), top + V(side * 0.99, -0.12, 0.33), top + V(side * 0.64, 0.58, 0.18)], 0.026, gold)
        lathe([(0.02, 0.05), (0.7, 0.05), (0.68, 0.24), (0.56, 0.44), (0.3, 0.54), (0.02, 0.56)], c, top, (6, 0, 0), squash=0.92)
        lathe([(0.6, 0.09), (0.715, 0.09), (0.705, 0.2), (0.6, 0.2)], mat("#e9e0cc", 0.7), top, (6, 0, 0), squash=0.92, subsurf=0)
        shell_ = mat("#ffd9cc", 0.3, coat=0.9)
        for i in range(7):  # concha em leque
            a = math.radians(-60 + i * 20)
            tube([V(0.26, -0.74, 2.58), V(0.26 + math.sin(a) * 0.23, -0.76, 2.58 + math.cos(a) * 0.25)], [0.02, 0.05], shell_, bezier=False)
        ball((0.26, -0.8, 2.58), 0.045, mat("#fdfaff", 0.08, coat=1))
    elif kind == "navegador":  # gorro de marujo com bússola
        shell(HEAD, 0.8, lambda _x, y, z: z - 0.36 + 0.1 * y, c, 0.06, (1.02, 0.98, 0.98))
        tube(arc((0, 0.0, 2.42), 0.79, 0, 360, 24, "xy", 0.94), 0.075, mat("#e9e0cc", 0.8), bezier=False)
        spot, _ = on_face(0, 0.42, 0.2)
        brass = mat("#d9a14a", 0.22, 1)
        disc(spot, 0.15, brass, 0.04, (68, 0, 0))
        disc(spot + V(0, -0.04, 0.012), 0.12, mat("#fdf6e2", 0.5), 0.012, (68, 0, 0))
        plate(star(0.1, 0.3), 0.014, mat("#d23b2c", 0.4), spot + V(0, -0.062, 0.02), (-22, 0, 0), 0.004)
        ball((0, 0.02, 2.9), 0.08, mat("#d23b2c", 0.8))
    elif kind == "cacadora":  # chapéu de aba curta com fita e pena
        top = V(0.03, 0.02, 2.5)
        lathe([(0.02, -0.02), (0.92, -0.05), (0.97, -0.01), (0.9, 0.03), (0.02, 0.05)], c, top, (7, 3, 0))
        lathe([(0.66, 0), (0.67, 0.28), (0.6, 0.42), (0.4, 0.46), (0.02, 0.4)], c, top, (7, 3, 0))
        lathe([(0.6, 0.03), (0.69, 0.03), (0.69, 0.14), (0.6, 0.14)], mat("#231a20", 0.6), top, (7, 3, 0), subsurf=0)
        box((0.3, -0.62, 2.6), (0.13, 0.04, 0.12), mat("#c9c2b4", 0.25, 1), (-7, 0, 24), 0.02)
        plate([(0, 0), (0.09, 0.16), (0.07, 0.42), (0, 0.58), (-0.05, 0.36), (-0.05, 0.14)], 0.02, mat("#d8cfe0", 0.7), (0.56, -0.38, 2.6), (0, 26, 40), 0.008)
    elif kind == "fantasma":  # capuz e máscara lisa de porcelana
        shell(HEAD + V(0, 0.03, 0), 0.84, lambda x, y, z: max(y + 0.32, abs(x) - 0.7, z - 0.52), c, 0.06, (1.02, 1.0, 1.03))
        shell(HEAD, 0.76, lambda x, y, z: min(-y + 0.05, 0.93 - abs(x), 0.74 - z, z + 0.9), mat("#f7f8fb", 0.12, coat=1), 0.05, (1.02, 0.95, 0.97))
        for side in (-1, 1):
            tube([on_face(side * u, v, 0.1)[0] for u, v in ((0.15, 0.02), (0.27, -0.03), (0.4, 0.03))], [0.012, 0.03, 0.01], mat("#2a2e3a", 0.4))
        tube([on_face(0.2, 0.42, 0.1)[0], on_face(0.13, 0.22, 0.1)[0], on_face(0.2, 0.1, 0.1)[0]], 0.009, mat("#b9c2d0", 0.5), bezier=False)
    elif kind == "brasa":  # faixa com chapa e penacho em chama
        for z, w in ((0.3, 0.06),):
            tube([on_face(x, z - 0.05 * abs(x), 0.09)[0] for x in (-0.64, -0.36, 0, 0.36, 0.64)], w, c)
            tube(arc((0, 0.0, 2.36), 0.76, 88, 272, 14, "xy", 0.92), w, c, bezier=False)
        spot, _ = on_face(0, 0.31, 0.14)
        box(spot, (0.34, 0.04, 0.15), mat("#54565f", 0.3, 0.9), (-24, 0, 0), 0.03)
        crack([spot + V(-0.1, -0.03, 0.03), spot + V(-0.02, -0.035, -0.03), spot + V(0.04, -0.03, 0.03), spot + V(0.11, -0.03, -0.02)], ember_(FIRE), 0.012)
        for i, (x, h) in enumerate(((-0.13, 0.36), (0.0, 0.54), (0.13, 0.4), (0.05, 0.3))):
            tube([(x * 0.6, 0.3, 2.74), (x * 1.3, 0.42, 2.84 + h * 0.4), (x * 0.7 + 0.05, 0.48, 2.8 + h)], [0.1, 0.09, 0.006], ember_(FIRE if i % 2 else "#ff9a14"))
        for side in (-1, 1):
            tube([(side * 0.1, 0.72, 2.34), (side * 0.3, 0.86, 2.1), (side * 0.26, 0.86, 1.8)], [0.05, 0.06, 0.02], c)
    elif kind == "tambor":  # faixa torcida com o nó
        for i in range(30):
            a = i / 30 * 2 * math.pi
            ball((math.sin(a) * 0.77, -math.cos(a) * 0.71, 2.36 + 0.03 * math.cos(a)), (0.09, 0.075, 0.075), c if i % 2 else mat("#f2ede2", 0.85), (0, 26, math.degrees(a)))
        spot = V(0.5, -0.62, 2.42)
        ball(spot, 0.1, c)
        for a in (30, 100):
            r = math.radians(a)
            tube([spot, spot + V(math.sin(r) * 0.2, -0.04, math.cos(r) * 0.2), spot + V(math.sin(r) * 0.32, -0.04, math.cos(r) * 0.3)], [0.05, 0.075, 0.03], c)
    elif kind == "plasma":  # visor de um olho só
        unit, light = mat("#4f5566", 0.3, 0.8), glow("#6affb0", 3.4)
        tube(arc((0, 0.0, 2.24), 0.8, 60, 300, 16, "xy", 0.92), 0.045, unit, bezier=False)
        lathe([(0.02, -0.06), (0.17, -0.06), (0.19, 0), (0.14, 0.09), (0.02, 0.09)], unit, HEAD + V(0.76, 0.0, 0.0), (0, 90, 0))
        ball(HEAD + V(0.85, 0, 0), (0.03, 0.08, 0.08), light)
        tube([HEAD + V(0.78, -0.06, 0.08), HEAD + V(0.92, 0.0, 0.5)], [0.02, 0.012], unit)
        ball(HEAD + V(0.92, 0, 0.52), 0.035, light)
        shell(HEAD, 0.83, lambda x, y, z: min(x - 0.1, 0.85 - x, 0.2 - z, z + 0.26, -y), mat("#6affb0", 0.05, coat=1, glow=0.9), 0.03, (1.0, 0.95, 0.95))
        tube([V(*(HEAD + V(0.08, -0.79, z))) for z in (0.17, -0.2)], 0.022, unit, bezier=False)
        tube([(-0.72, 0.1, 2.3), (-0.4, 0.6, 2.36), (0.4, 0.6, 2.36), (0.72, 0.1, 2.3)], 0.04, c)
    elif kind == "ronin":  # chapéu cônico de vidro
        glass = P.tint(0.05, 0.1, 1)
        lathe([(1.12, 0), (1.14, 0.03), (0.6, 0.38), (0.12, 0.66), (0.01, 0.7), (0.01, 0.64), (0.58, 0.32), (1.06, 0.0)], glass, (0, 0, 2.36), (5, 0, 0), subsurf=0)
        for i in range(12):
            a = i * math.pi / 6
            p = V(math.sin(a) * 1.13, -math.cos(a) * 1.13, 0.03)
            q = V(math.sin(a) * 0.13, -math.cos(a) * 0.13, 0.675)
            for v in (p, q):
                v.rotate(Euler((math.radians(5), 0, 0)))
            tube([p + V(0, 0, 2.36), p.lerp(q, 0.52) + V(0, 0, 2.395), q + V(0, 0, 2.365)], 0.013, glow("#3fe0ff" if i % 2 else "#ff4fb0", 3.4), bezier=False)
        lathe([(0.66, -0.02), (0.72, -0.02), (0.7, 0.12), (0.64, 0.12)], mat("#20222f", 0.4), (0, 0, 2.38), (5, 0, 0), subsurf=0)
        lathe([(1.1, -0.01), (1.16, 0.0), (1.16, 0.035), (1.1, 0.04)], mat("#20222f", 0.3, 0.8), (0, 0, 2.36), (5, 0, 0), subsurf=0)
    elif kind == "runas":  # tiara de pedra e a trança com contas
        stone, rune_ = mat("#8d948c", 0.8), glow("#9dff8a", 3.4)
        tube([on_face(x, 0.36 - 0.12 * abs(x), 0.1)[0] for x in (-0.62, -0.32, 0, 0.32, 0.62)], 0.035, mat("#5b3a24", 0.6))
        for i, x in enumerate((-0.42, -0.2, 0.0, 0.2, 0.42)):
            spot, turn = on_face(x, 0.38 - 0.12 * abs(x), 0.13)
            s = 0.12 if i == 2 else 0.085
            ball(spot, (s, 0.05, s * 1.15), stone, turn)
            rune(on_face(x, 0.38 - 0.12 * abs(x), 0.2)[0], s * 0.55, rune_, i)
        braid = mat("#7a4526", 0.5)
        for i in range(9):
            z = 2.24 - i * 0.14
            ball((0.74 + 0.05 * math.sin(i * 0.8), -0.16 - i * 0.02, z), (0.115 - i * 0.005, 0.105, 0.105), braid if i % 3 != 2 else mat(("#9dff8a", "#e8c274", "#ff9d7a")[i // 3], 0.2, coat=1))
        spike((0.74, -0.34, 1.02), (0.73, -0.36, 0.84), 0.07, braid)
    elif kind == "cartografo":  # barrete de estrelas e lentes duplas
        top = V(0, 0.06, 2.5)
        lathe([(0.02, 0), (0.76, -0.02), (0.8, 0.05), (0.76, 0.12), (0.5, 0.3), (0.2, 0.62), (0.02, 0.8)], c, top, (-7, 0, 0))
        lathe([(0.7, -0.03), (0.82, -0.03), (0.82, 0.08), (0.7, 0.08)], gold, top, (-7, 0, 0), subsurf=0)
        plate(star(0.17, 0.32), 0.03, glow("#ffe9b0", 3), top + V(0, 0.1, 0.94), bevel=0.006)
        for x, z, s in ((-0.36, 2.78, 0.06), (0.3, 2.86, 0.05), (0.02, 2.95, 0.07)):
            plate(star(s, 0.3), 0.02, glow("#ffe9b0", 2.6), (x, -0.56 + (z - 2.7) * 0.8, z), (-40, 0, 0), 0.004)
        for side in (-1, 1):
            spot, _ = on_face(side * 0.26, -0.02, 0.12)
            halo(spot, 0.175, gold, 0.024, (0, 0, side * 16))
            halo(spot + V(side * 0.12, -0.05, 0.13), 0.1, gold, 0.018, (0, 0, side * 16))
            disc(spot + V(side * 0.12, -0.05, 0.13), 0.09, mat("#8fd0ff", 0.05, coat=1, glow=0.7), 0.01, (90, 0, side * 16))
            tube([spot + V(side * 0.17, 0.02, 0.02), HEAD + V(side * 0.76, -0.1, 0.02)], 0.016, gold)
        tube([on_face(-0.09, 0.0, 0.13)[0], on_face(0, 0.03, 0.15)[0], on_face(0.09, 0.0, 0.13)[0]], 0.018, gold)
    elif kind == "jade":  # a máscara fica erguida na testa
        jade, deep = mat("#57b98a", 0.16, coat=1), mat("#2c7a5a", 0.2, coat=1)
        shell(HEAD, 0.8, lambda x, y, z: max(z - 0.42, min(y + 0.05, z + 0.3)), deep, 0.06, (1.02, 0.98, 0.98))
        mask = HEAD + V(0, -0.6, 0.62)
        plate([(-0.34, 0.2), (0, 0.3), (0.34, 0.2), (0.36, -0.08), (0.2, -0.28), (0, -0.32), (-0.2, -0.28), (-0.36, -0.08)], 0.1, jade, mask, (-38, 0, 0), 0.05)
        for side in (-1, 1):
            tube([mask + V(side * 0.08, -0.09, -0.02), mask + V(side * 0.17, -0.1, 0.03), mask + V(side * 0.27, -0.08, 0.05)], [0.02, 0.032, 0.01], mat("#173a2c", 0.5))
            tube([mask + V(side * 0.06, -0.07, 0.1), mask + V(side * 0.2, -0.05, 0.17), mask + V(side * 0.31, 0.0, 0.16)], [0.022, 0.03, 0.012], gold)
            tube([(side * 0.42, -0.2, 2.78), (side * 0.62, -0.1, 3.02), (side * 0.56, -0.04, 3.22)], [0.07, 0.055, 0.01], deep)
            ball(HEAD + V(side * 0.8, 0, -0.02), (0.06, 0.13, 0.13), c)
        tube([mask + V(-0.1, -0.02, -0.19), mask + V(0, -0.03, -0.215), mask + V(0.1, -0.02, -0.19)], 0.018, mat("#173a2c", 0.5))
        ball(mask + V(0, 0.02, 0.22), (0.055, 0.04, 0.055), gold)
    elif kind == "aurora":  # elmo aberto com o sol nascendo
        armor = mat("#f4efe6", 0.22, 0.25, coat=1)
        shell(HEAD, 0.8, lambda x, y, z: max(z - 0.4, min(y - 0.05, z + 0.4)), armor, 0.06, (1.03, 0.99, 1.0))
        tube([on_face(x, 0.32 - 0.05 * abs(x), 0.13)[0] for x in (-0.6, -0.3, 0, 0.3, 0.6)], 0.045, gold)
        for i in range(7):
            a = math.radians(-60 + i * 20)
            tone = ("#ff8fb8", "#ffb45a", "#ffe07a", "#ffd0dd")[abs(i - 3)]
            base = V(math.sin(a) * 0.3, -0.52, 2.56 + math.cos(a) * 0.18)
            plate([(-0.05, 0), (0.05, 0), (0.075, 0.34 - 0.05 * abs(i - 3)), (0, 0.42 - 0.05 * abs(i - 3)), (-0.075, 0.34 - 0.05 * abs(i - 3))], 0.03, mat(tone, 0.05, coat=1, glow=0.8), base, (-10, a * 57.3, 0), 0.01)
        tube(arc((0, -0.56, 2.56), 0.3, -90, 90, 12, "xz", 0.62), 0.03, gold, bezier=False)
        for side in (-1, 1):
            ball(HEAD + V(side * 0.82, -0.04, 0.0), (0.05, 0.14, 0.16), c)
            ball(HEAD + V(side * 0.86, -0.06, 0.0), (0.03, 0.07, 0.08), gold)
    elif kind == "corsario":  # coroa de coral com a madrepérola na testa
        coral, pearl = mat("#241d2b", 0.4, 0.2, coat=0.8), mat("#dfeaf0", 0.12, 0.25, coat=1)
        shell(HEAD, 0.79, lambda x, y, z: max(z - 0.44, min(y - 0.1, z + 0.3)), coral, 0.06, (1.02, 0.98, 0.99))
        for i, a in enumerate((-70, -44, -20, 20, 44, 70)):
            r = math.radians(a)
            p = V(math.sin(r) * 0.62, -0.18, 2.3 + math.cos(r) * 0.5)
            h = (0.42, 0.56, 0.44)[min(i, 5 - i)]
            q = p + V(math.sin(r) * h * 0.75, 0.04, h)
            tube([p, p.lerp(q, 0.5) + V(0.04 * (-1) ** i, 0, 0), q], [0.08, 0.06, 0.03], coral)
            for t, s in ((0.45, -1), (0.68, 1)):
                m = p.lerp(q, t)
                tube([m, m + V(s * 0.12, -0.02, 0.11)], [0.04, 0.02], coral)
        spot, turn = on_face(0, 0.36, 0.14)
        for i in range(5):
            a = math.radians(-56 + i * 28)
            tube([spot + V(0, 0, -0.04), spot + V(math.sin(a) * 0.2, 0.04, math.cos(a) * 0.2)], [0.025, 0.055], pearl, bezier=False)
        ball(spot + V(0, -0.05, -0.02), 0.06, P.tint(0.1, coat=1))
        tube([on_face(x, 0.3 - 0.06 * abs(x), 0.11)[0] for x in (-0.62, -0.3, 0, 0.3, 0.62)], 0.04, pearl)
    elif kind == "ceifador":  # capuz sem rosto
        night = mat("#15131b", 0.75)
        shell(HEAD + V(0, 0.02, 0.02), 0.88, lambda x, y, z: max(y + 0.44, abs(x) - 0.62, z - 0.56, -0.78 - z), night, 0.07, (1.02, 1.02, 1.06))
        tube([(0, 0.2, 2.98), (0, 0.42, 3.06), (0, 0.72, 2.9)], [0.2, 0.14, 0.02], night)
        shell(HEAD, 0.76, lambda x, y, z: -y - 0.05, mat("#08070b", 0.9), 0.03, (1.02, 0.96, 1.0))
        rim = []
        for i in range(25):
            a = i / 24 * 2 * math.pi
            rim.append(V(math.sin(a) * 0.63, -0.6 + 0.12 * abs(math.sin(a)), 2.1 + math.cos(a) * 0.62))
        tube(rim, 0.045, c, caps=False, bezier=False)
        for side in (-1, 1):
            tube([on_face(side * u, v, 0.13)[0] for u, v in ((0.13, -0.05), (0.26, 0.0), (0.39, 0.08))], [0.02, 0.055, 0.012], glow(AMBER, 4.5))
    elif kind == "monge":  # aro de ouro com o sol na testa
        tube([on_face(x, 0.34 - 0.08 * abs(x), 0.09)[0] for x in (-0.64, -0.32, 0, 0.32, 0.64)], 0.035, gold)
        tube(arc((0, 0.0, 2.37), 0.75, 85, 275, 14, "xy", 0.92), 0.035, gold, bezier=False)
        spot, _ = on_face(0, 0.36, 0.13)
        disc(spot, 0.1, gold, 0.03, (66, 0, 0))
        ball(spot + V(0, -0.03, 0.01), (0.06, 0.035, 0.06), P.tint(0.15, coat=1))
        for i in range(9):
            a = math.radians(-80 + i * 20)
            spike(spot + V(math.sin(a) * 0.1, 0.01, math.cos(a) * 0.09), spot + V(math.sin(a) * 0.2, 0.05, math.cos(a) * 0.19), 0.026, gold)
        for side in (-1, 1):
            for i in range(3):
                ball(HEAD + V(side * 0.8, -0.02, -0.18 - i * 0.12), 0.05 - i * 0.006, mat("#6b3a22", 0.35, coat=0.8) if i < 2 else gold)
    elif kind == "estelar":  # capacete rachado, aberto
        suit, seam = mat("#e6e9f0", 0.35, coat=0.5), mat("#d9a23a", 0.2, 1)
        shell(HEAD + V(0, 0.02, 0.02), 0.9, lambda x, y, z: max(y + 0.22, abs(x) - 0.74, z - 0.58, -0.7 - z), suit, 0.06, (1.0, 0.98, 0.99))
        hoop(1.43, 0.5, 0.62, 0.12, mat("#5b6274", 0.4, 0.5), 0.92)
        for line in (((-0.62, 0.5), (-0.45, 0.62), (-0.5, 0.75), (-0.26, 0.84)), ((0.3, 0.86), (0.42, 0.72), (0.58, 0.66), (0.62, 0.48))):
            points = []
            for x, z in line:
                y = -math.sqrt(max(0.0, 1 - x * x - z * z))
                points.append(HEAD + V(0, 0.02, 0.02) + V(x, y * 0.98, z * 0.99) * 0.965)
            crack(points, seam, 0.024)
        crack([HEAD + V(-0.3, 0.88, 0.2), HEAD + V(-0.1, 0.95, 0.02), HEAD + V(-0.22, 0.93, -0.14), HEAD + V(0.08, 0.92, -0.32)], seam, 0.026)
        for side in (-1, 1):
            lathe([(0.02, -0.05), (0.2, -0.05), (0.21, 0.02), (0.14, 0.08), (0.02, 0.08)], c, HEAD + V(side * 0.9, 0.06, 0.0), (0, side * 90, 0))
        plate(star(0.13, 0.44, 5), 0.04, c, HEAD + V(0, -0.7, 0.7), (-42, 0, 0), 0.01)
    elif kind == "tempestade":  # capuz baixo e aro de cobre
        cloth, copper = mat("#6d7686", 0.85), mat("#c8733c", 0.25, 1)
        shell(HEAD + V(0, 0.03, 0.02), 0.84, lambda x, y, z: max(y + 0.1, z - 0.5), cloth, 0.07, (1.04, 1.0, 1.03))
        tube([(0, 0.3, 2.86), (0.05, 0.62, 2.9), (0.12, 0.92, 2.66)], [0.24, 0.17, 0.02], cloth)
        tube([on_face(x, 0.34 - 0.1 * abs(x), 0.12)[0] for x in (-0.62, -0.32, 0, 0.32, 0.62)], 0.04, copper)
        for side in (-1, 1):  # asas de cobre
            for i in range(3):
                a = math.radians(26 + i * 24)
                p = HEAD + V(side * 0.72, -0.3, 0.3)
                tube([p, p + V(side * math.sin(a) * (0.42 - i * 0.07), 0.05, math.cos(a) * (0.46 - i * 0.08))], [0.05, 0.012], copper)
        spot, _ = on_face(0, 0.37, 0.16)
        ball(spot, (0.075, 0.05, 0.09), P.tint(0.1, coat=1))
    elif kind == "trovao":  # coroa de galhos
        branch, bronze = mat("#6b5140", 0.8), mat("#b5803c", 0.28, 1)
        tube([on_face(x, 0.34 - 0.06 * abs(x), 0.1)[0] for x in (-0.64, -0.32, 0, 0.32, 0.64)], 0.05, bronze)
        tube(arc((0, 0.0, 2.38), 0.76, 85, 275, 14, "xy", 0.92), 0.05, bronze, bezier=False)
        for i, a in enumerate((-64, -40, -16, 16, 40, 64)):
            r = math.radians(a)
            p = V(math.sin(r) * 0.68, -0.34 + abs(math.sin(r)) * 0.3, 2.44)
            h = (0.55, 0.72, 0.5)[min(i, 5 - i)]
            q = p + V(math.sin(r) * h * 0.8, 0.06, h)
            m = p.lerp(q, 0.5) + V(0.05 * (-1) ** i, 0, 0.02)
            tube([p, m, q], [0.06, 0.045, 0.014], branch)
            tube([m, m + V(0.15 * (-1) ** i, -0.02, 0.16)], [0.034, 0.01], branch)
            tube([m.lerp(q, 0.4), m.lerp(q, 0.4) + V(-0.12 * (-1) ** i, 0, 0.13)], [0.026, 0.008], branch)
        ball(on_face(0, 0.36, 0.15)[0], (0.08, 0.05, 0.08), P.tint(0.12, coat=1))


def orbit(count, center, r, wave=0.18):
    for i in range(count):
        a = i / count * 2 * math.pi
        yield i, a, Vector(center) + V(math.cos(a) * r, math.sin(a) * r * 0.5 + 0.2, math.sin(a * 2 + 0.6) * wave)


def floating(P, kind):
    """O que flutua em volta da lendária. Fica atrás do corpo; o app gira ou balança."""
    if kind == "corsario":  # correntes de água em espiral
        for k in range(2):
            points = [V(math.cos(t * 0.42 + k * math.pi) * (1.16 - t * 0.012), 0.55 + math.sin(t * 0.42 + k * math.pi) * 0.28, 0.35 + t * 0.105) for t in range(27)]
            tube(points, [0.008 + 0.055 * math.sin(math.pi * i / 26) for i in range(27)], mat("#7fe9e6", 0.08, coat=1, glow=0.55))
        for i, _, p in orbit(12, (0, 0.4, 1.7), 1.24, 1.1):
            ball(p, 0.028 + 0.012 * (i % 3), glow(SEA, 3.4))
    elif kind == "ceifador":  # a foice em forma de lua
        steel, spot = mat("#d5dae6", 0.16, 1), V(0, 0.95, 1.7)
        tube([spot + V(-1.16, 0, -1.3), spot + V(0.98, 0, 1.26)], 0.05, mat("#2a2530", 0.4, coat=0.6))
        outer, inner = [], []
        for i in range(17):
            a = math.radians(-52 + i * 148 / 16)
            thick = math.sin(math.pi * i / 16) * 0.36
            outer.append((math.sin(a) * 1.24, math.cos(a) * 1.24))
            inner.append((math.sin(a) * (1.24 - thick) + 0.02, math.cos(a) * (1.24 - thick)))
        plate(outer + inner[::-1], 0.04, steel, spot + V(0.02, 0, 0.36), (0, -28, 0), 0.012)
        for h in (0.12, 0.5, 0.86):
            p = spot + V(-1.16, 0, -1.3).lerp(V(0.98, 0, 1.26), h)
            ball(p, 0.065, mat("#c9ced8", 0.2, 1))
    elif kind == "monge":  # ponteiros de luz em volta do corpo
        for i in range(24):
            a = i * math.pi / 12
            d = V(math.sin(a), 0, math.cos(a))
            r0, r1 = (1.02, 1.36) if i % 6 == 0 else (1.12, 1.3) if i % 2 == 0 else (1.18, 1.26)
            spike(V(0, 0.62, 1.7) + d * r0, V(0, 0.62, 1.7) + d * r1, 0.05 if i % 6 == 0 else 0.03, glow(SUN if i % 2 == 0 else "#ffb03a", 2.8))
    elif kind == "estelar":  # fragmentos de estrela em órbita
        for i, a, p in orbit(11, (0, 0.35, 1.75), 1.22, 0.5):
            tip = V(math.sin(i * 2.3), 0.2, math.cos(i * 1.7)).normalized() * (0.13 + 0.05 * (i % 3))
            tube([p - tip, p, p + tip * 0.8], [0.004, 0.075, 0.004], mat("#ffe39a", 0.15, coat=1, glow=1.0) if i % 2 else P.tint(0.15, coat=1), bezier=False)
    elif kind == "tempestade":  # nuvens baixas: a cor acompanha o último jogo
        cloud = P.tint(0.95)
        for i, (x, z, s) in enumerate(((-1.05, 0.3, 0.2), (-0.62, 0.12, 0.17), (0.7, 0.14, 0.19), (1.12, 0.36, 0.2), (-1.12, 2.5, 0.16), (1.1, 2.72, 0.17))):
            puff(V(x, 0.55, z), s, cloud, i)
    elif kind == "trovao":  # relâmpagos que desenham galhos
        for side in (-1, 1):
            for k, (x, z0, z1) in enumerate(((0.95, 0.5, 1.7), (1.22, 1.5, 2.9))):
                line = zigzag((side * x, 0.5, z0), (side * (x + 0.12), 0.5, z1), 0.09, 7)
                tube(line, [0.006, 0.022, 0.028, 0.03, 0.028, 0.024, 0.018, 0.005], glow(BOLT, 4), bezier=False)
                for i in (2, 4, 5):
                    tube([line[i], line[i] + V(side * 0.12, 0, 0.1), line[i] + V(side * 0.15, 0, 0.23)], [0.018, 0.013, 0.004], glow(BOLT, 4), bezier=False)


def stage2(P, kind):
    """O estágio 2 acende o que estava apagado. Fica por cima da roupa."""
    if kind == "corsario":
        light = mat("#c9fff6", 0.1, coat=1, glow=1.3)
        for i in range(5):
            a = math.radians(-44 + i * 22)
            tube([V(0, -0.45, 1.06), V(math.sin(a) * 0.225, -0.462, 1.06 + math.cos(a) * 0.265)], [0.014, 0.022], light, bezier=False)
        for side in (-1, 1):
            for dx, h in ((0.0, 0.42), (0.13, 0.34), (0.22, 0.22)):
                p = V(side * (0.44 + dx + 0.1 + dx * 0.7), 0.05 + (0.05 if dx != 0.13 else 0), 1.42 - dx * 0.4 + h)
                ball(p, 0.045, glow(SEA, 4))
            tube([V(side * 0.5, 0, 1.36) + V(math.sin(a) * 0.255, -math.cos(a) * 0.265, 0) for a in [math.radians(-75 + i * 15) for i in range(11)]], 0.018, glow(SEA, 3), bezier=False)
        for i in range(3):
            a = math.radians(-54 + i * 54)
            ball((math.sin(a) * 0.56, -math.cos(a) * 0.49, 0.6), 0.04, light)
    elif kind == "ceifador":
        lathe([(0.62, 0.1), (0.7, 0.1), (0.7, 0.16), (0.62, 0.16)], glow("#ffd58a", 3.4), squash=0.82, subsurf=0)
        halo((0, -0.46, 1.34), 0.1, glow("#ffd58a", 4), 0.018)
        for elbow, hand in P.hands("pe").values():
            elbow, hand = Vector(elbow), Vector(hand)
            turn = [math.degrees(v) for v in (hand - elbow).normalized().to_track_quat("Z", "Y").to_euler()]
            lathe([(0.14, -0.018), (0.182, -0.018), (0.182, 0.018), (0.14, 0.018)], glow("#ffd58a", 3.4), elbow.lerp(hand, 0.72), turn, subsurf=0)
    elif kind == "monge":
        for side, (_, hand) in P.hands("pe").items():
            spot = Vector(hand) + V(side * 0.02, -0.19, 0.02)
            disc(spot, 0.1, glow("#fff0b0", 4), 0.012)
            halo(spot, 0.3, glow(SUN, 3.4), 0.018)
            for i in range(6):
                a = i * math.pi / 3
                spike(spot + V(math.sin(a) * 0.32, 0, math.cos(a) * 0.32), spot + V(math.sin(a) * 0.42, 0, math.cos(a) * 0.42), 0.03, glow(SUN, 3.4))
        disc(V(0, 0.4, 1.14), 0.13, glow(SUN, 3), 0.02)
    elif kind == "estelar":
        light = glow("#ffcf5a", 4)
        for line in (((-0.36, 1.36), (-0.28, 1.2), (-0.38, 1.08), (-0.3, 0.92)), ((0.38, 1.3), (0.31, 1.14), (0.4, 1.0)), ((-0.12, 0.92), (-0.02, 0.86), (0.06, 0.92), (0.16, 0.84))):
            crack([V(x, belly(x, z, 0.09).y, z) for x, z in line], light, 0.021)
        for side in (-1, 1):
            crack([V(side * 0.4, -0.252, 1.445), V(side * 0.5, -0.278, 1.365), V(side * 0.58, -0.258, 1.425), V(side * 0.66, -0.2, 1.345)], light, 0.021)
        plate(star(0.115, 0.44, 5), 0.02, glow("#fff0b0", 4), (0, -0.5, 1.2), (-6, 0, 0), 0.006)
    elif kind == "tempestade":
        cloud = P.tint(0.95)
        for i in range(17):
            a = i / 17 * 2 * math.pi
            ball((math.sin(a) * 0.66, -math.cos(a) * 0.55, 0.13 + 0.035 * math.sin(i * 2.3)), 0.15 + 0.035 * math.sin(i * 1.7), cloud)
        for a in (-40, 10, 55):
            r = math.radians(a)
            p = V(math.sin(r) * 0.72, -math.cos(r) * 0.66, 0.22)
            tube(zigzag(p, p + V(0.05, -0.03, -0.2), 0.03, 4), 0.014, glow(BOLT, 4), bezier=False)
    elif kind == "trovao":
        for i, a in enumerate((-64, -40, -16, 16, 40, 64)):
            r = math.radians(a)
            p = V(math.sin(r) * 0.68, -0.34 + abs(math.sin(r)) * 0.3, 2.44)
            h = (0.55, 0.72, 0.5)[min(i, 5 - i)]
            q = p + V(math.sin(r) * h * 0.8, 0.06, h)
            ball(q, 0.045, glow(BOLT, 5))
            tube(zigzag(p.lerp(q, 0.35) + V(0, -0.07, 0), q, 0.035, 4), 0.012, glow(BOLT, 4.5), bezier=False)


def stage3(P, kind):
    """O estágio 3 abre a figura. Fica atrás do corpo."""
    if kind == "corsario":  # a capa vira água
        for k in range(5):
            x = -0.9 + k * 0.45
            points = [V(x * (0.6 + t * 0.075) + 0.1 * math.sin(t * 0.9 + k), 0.66, 1.62 - t * 0.17) for t in range(10)]
            tube(points, [0.05, 0.11, 0.15, 0.17, 0.17, 0.16, 0.15, 0.12, 0.09, 0.03], mat("#58d5df" if k % 2 else "#a8f3ee", 0.06, coat=1, glow=0.5))
        for i in range(13):
            ball((-1.12 + i * 0.187, 0.62, 0.1 + 0.05 * math.sin(i * 1.9)), 0.09 + 0.03 * (i % 2), mat("#eafffc", 0.6, glow=0.4))
    elif kind == "ceifador":  # corona completa do eclipse
        spot = V(0, 1.14, 2.12)
        disc(spot + V(0, 0.03, 0), 1.08, mat("#060509", 0.9), 0.02)
        halo(spot, 1.1, glow("#ffe2a8", 4.5), 0.034)
        for i in range(36):
            a = i * math.pi / 18
            d = V(math.sin(a), 0, math.cos(a))
            spike(spot + d * 1.11, spot + d * (1.22 + 0.13 * abs(math.sin(i * 1.9))), 0.034, glow("#ffc46a", 3.4))
    elif kind == "monge":  # coroa de raios atrás da cabeça
        spot = V(0, 0.6, 2.2)
        halo(spot, 0.92, glow(SUN, 3.4), 0.034)
        for i in range(17):
            a = math.radians(-104 + i * 13)
            d = V(math.sin(a), 0, math.cos(a))
            spike(spot + d * 0.94, spot + d * (1.34 if i % 2 == 0 else 1.14), 0.06, glow(SUN if i % 2 == 0 else "#ff9d3a", 3))
    elif kind == "estelar":  # os fragmentos formam a estrela inteira
        spot = V(0, 1.06, 1.8)
        plate(star(1.62, 0.48, 5), 0.05, mat("#ffe39a", 0.2, coat=1, glow=0.75), spot, bevel=0.02)
        plate(star(1.28, 0.48, 5), 0.07, mat("#fff3cf", 0.2, coat=1, glow=1.0), spot, bevel=0.02)
        for i in range(5):
            a = i * 2 * math.pi / 5
            crack([spot + V(0, -0.05, 0), spot + V(math.sin(a) * 0.6 + 0.05, -0.05, math.cos(a) * 0.6), spot + V(math.sin(a) * 1.5, -0.05, math.cos(a) * 1.5)], glow("#ffb52e", 3), 0.018)
    elif kind == "tempestade":  # chuva em volta e raios que sobem
        for i in range(26):
            x = (-1 if i % 2 else 1) * (0.85 + (i * 0.17) % 0.5)
            z = 0.55 + (i * 0.41) % 2.2
            tube([(x, 0.6, z), (x - 0.03, 0.6, z + 0.17)], [0.016, 0.004], mat("#cfe6ff", 0.1, coat=1, glow=0.7), bezier=False)
        for side in (-1, 1):
            tube(zigzag((side * 1.12, 0.62, 2.6), (side * 0.98, 0.62, 0.5), 0.1, 9), 0.026, glow(BOLT, 4.5), bezier=False)
    elif kind == "trovao":  # asas de relâmpago
        for side in (-1, 1):
            root = V(side * 0.26, 0.55, 1.4)
            for i in range(6):
                a = math.radians(24 + i * 21)
                reach = 1.42 - i * 0.12
                tip = root + V(side * math.sin(a) * reach * 0.86, 0.05, math.cos(a) * reach)
                tube(zigzag(root, tip, 0.05, 7), [0.05, 0.05, 0.046, 0.04, 0.034, 0.026, 0.016, 0.004], glow(BOLT if i % 2 else "#e4f4ff", 3.6), bezier=False)


def night_eyes():
    """Das 18h às 6h, os olhos do Ceifador ficam de prata."""
    for side in (-1, 1):
        tube([on_face(side * u, v, 0.15)[0] for u, v in ((0.13, -0.05), (0.26, 0.0), (0.39, 0.08))], [0.024, 0.06, 0.014], glow("#dfe9ff", 4.5))
