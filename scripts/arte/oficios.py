"""Skins de ofício e peças livres (ADR-108).

`ferreiro`, `alquimia`, `relojoeira` e `gatuno`: quatro ofícios de jogo, ganhos por missão. `refine_tempo` dá ao
Viajante do Tempo o acabamento que ele não tinha. As peças livres (cicatrizes, lenços, capuzes e tiaras) seguem o
padrão de `variedade.py`. Personagens nossos; nenhum lembra personagem conhecido.
"""

import math

from base import *  # noqa: F403
from celebracoes import GIZ, around, leaf
from colecoes import V, arc, belly, coat, cuffs, halo, mirrored, puff, robe, star, wraps, zigzag
from herois import GOLD, STEEL, WOOD
from lendas import disc, fur_ring, glow, hoop, spike

SKINS = ("ferreiro", "alquimia", "relojoeira", "gatuno")
LAVA = ("#ff4a08", "#ff8a14", "#ffd23a")


def brasa_(color):
    """Fogo sem estourar: quase só a cor."""
    return mat(color, 0.6, glow=0.25)


def cog(loc, radius, material, turn=(0, 0, 0), teeth=10, depth=0.04, hole=None):
    """Engrenagem de pé, de frente."""
    outline = []
    for i in range(teeth * 4):
        a = i / (teeth * 4) * 2 * math.pi
        r = radius if i % 4 < 2 else radius * 0.8
        outline.append((math.sin(a) * r, math.cos(a) * r))
    plate(outline, depth, material, loc, turn, 0.006)
    if hole:
        disc(Vector(loc) + V(0, -depth * 0.7, 0), radius * 0.42, hole, 0.02)


def flask(at, size, liquid, power=0.9, cork=True):
    """Frasco redondo; `at` é a base."""
    at = Vector(at)
    glass = mat(liquid, 0.06, coat=1, glow=power)
    lathe([(0.004, 0), (size * 0.6, size * 0.06), (size, size * 0.8), (size * 0.72, size * 1.5), (size * 0.32, size * 1.8), (size * 0.32, size * 2.3), (size * 0.42, size * 2.36), (0.004, size * 2.36)], glass, at)
    ball(at + V(-size * 0.42, -size * 0.8, size * 1.1), (size * 0.12, size * 0.05, size * 0.24), mat("#ffffff", 0.2, glow=1.2), (0, 20, 0))
    if cork:
        lathe([(0.004, size * 2.2), (size * 0.28, size * 2.2), (size * 0.36, size * 2.8), (0.004, size * 2.8)], mat("#b9814a", 0.9), at)


def toadstool(at, size, cap, turn=(0, 0, 0)):
    with Group("cogumelo") as group:
        tube([(0, 0, 0), (0.02 * size, 0, size * 0.5)], [size * 0.16, size * 0.12], mat("#f3e6cf", 0.7))
        lathe([(0.004, size * 0.42), (size * 0.44, size * 0.4), (size * 0.4, size * 0.62), (size * 0.2, size * 0.82), (0.004, size * 0.86)], mat(cap, 0.4, coat=0.6, glow=0.25))
        for a in (-50, 10, 70, 170):
            p = around(a, size * 0.33, None, size * 0.63)
            ball(p, (size * 0.07,) * 3, mat("#fff6e2", 0.6))
    group.root.location, group.root.rotation_euler = at, [math.radians(v) for v in turn]
    group.root.parent = Group.current.root


# ---------------------------------------------------------------------------
# Roupas
# ---------------------------------------------------------------------------


def outfit(P, kind, pose):
    standing = pose == "pe"
    c, gold, steel = P.tint(0.6), mat(GOLD, 0.22, 1), mat(STEEL, 0.26, 1)
    if kind == "ferreiro":
        soot, rock, iron = mat("#2c2830", 0.8), mat("#3a3338", 0.92), mat("#575a66", 0.35, 0.9)
        P.torso(soot, mat("#3a2f2c", 0.8), mat("#2a2226", 0.4, coat=0.5), pose, 0.02)
        low = 0.34 if standing else 0.66
        # avental de couro, com a barra chamuscada
        for x in (-0.27, -0.09, 0.09, 0.27):
            tube([belly(x, 1.3, 0.05), belly(x, 1.0, 0.09), V(x * 1.12, -0.5 + abs(x) * 0.18, 0.8), V(x * 1.22, -0.52 + abs(x) * 0.18, low)], [0.09, 0.115, 0.125, 0.13], c)
        for i in range(9):
            x = -0.4 + i * 0.1
            spike((x, -0.55 + abs(x) * 0.16, low - 0.1), (x + 0.01, -0.56 + abs(x) * 0.16, low + 0.05 + 0.05 * (i % 2)), 0.05, brasa_(LAVA[i % 2]))
        for side in (-1, 1):
            tube([belly(side * 0.3, 1.3, 0.04), V(side * 0.34, -0.2, 1.46), V(side * 0.22, 0.26, 1.46), V(-side * 0.2, 0.42, 0.9)], 0.05, c)
            ball(belly(side * 0.3, 1.3, 0.12), 0.045, gold)
            for z in (1.12, 0.94):
                ball(belly(side * 0.36, z, 0.13), 0.026, gold)
        # a bigorna de ouro no peito
        plate([(-0.17, 0.09), (0.12, 0.09), (0.21, 0.05), (0.07, 0.0), (0.05, -0.06), (0.11, -0.12), (-0.11, -0.12), (-0.05, -0.06), (-0.07, 0.0), (-0.17, 0.03)][::-1], 0.05, gold, (0, -0.5, 1.12), bevel=0.012)
        belt("#4a2d1a", GOLD, 0.8)
        for x, tool in ((-0.4, 0), (0.42, 1)):  # ferramentas no cinto
            p = V(x, -0.32, 0.78)
            tube([p, p + V(0, -0.03, -0.3)], 0.026, mat(WOOD, 0.6))
            if tool:
                box(p + V(0, -0.02, 0.05), (0.17, 0.09, 0.09), iron, bevel=0.015)
            else:
                for k in (-1, 1):
                    tube([p, p + V(k * 0.05, -0.02, 0.1), p + V(k * 0.015, -0.02, 0.2)], [0.02, 0.02, 0.01], iron)
        for side in (-1, 1):  # ombreiras de basalto rachado, com brasa por dentro
            ball((side * 0.53, 0.0, 1.36), (0.24, 0.25, 0.2), mat("#ff5a00", 0.6, glow=0.22))
            for i in range(9):
                a, h = i * 40 + 14, 0.09 if i % 2 else -0.03
                q = V(side * 0.54, 0, 1.38) + around(a, 0.175, None, h)
                ball(q, (0.105, 0.1, 0.095), rock, (i * 31, i * 17, a))
            ball((side * 0.55, 0, 1.56), (0.13, 0.13, 0.07), rock)
            spike((side * 0.6, 0.02, 1.52), (side * 0.72, 0.04, 1.8), 0.075, rock)
            spike((side * 0.46, 0.02, 1.54), (side * 0.5, 0.04, 1.72), 0.055, rock)
        if standing:  # crosta de lava nas costas
            for i in range(7):
                a = -36 + i * 12
                p = around(180 + a, 0.42, 0.36, 1.18 - 0.05 * (i % 2))
                ball(p, (0.12, 0.09, 0.13), rock, (0, 0, a))
            tube([around(180 + x, 0.5, 0.45, z) for x, z in ((-26, 1.32), (-10, 1.2), (6, 1.26), (18, 1.08), (8, 0.94))], 0.024, mat("#ff6a00", 0.6, glow=0.25), bezier=False)
            for x, y, z, r in ((-0.6, 0.3, 0.14, 0.13), (0.62, 0.28, 0.12, 0.12), (0.42, 0.46, 0.09, 0.09), (-0.4, 0.46, 0.08, 0.08)):
                ball((x, y, z), (r, r, r * 0.8), rock)
                ball((x, y - 0.02, z + r * 0.42), (r * 0.62, r * 0.62, r * 0.42), mat("#ff6a00", 0.6, glow=0.25))
        P.sleeves(soot, pose, 0.14)
        cuffs(P, pose, c, 0.17, 0.72)
        for elbow, hand in P.hands(pose).values():
            ball(Vector(elbow).lerp(Vector(hand), 0.5), 0.152, iron)
        return mat("#5a3a26", 0.55)
    if kind == "alquimia":
        moss, cream, plum = mat("#3f6b4a", 0.8), mat("#f3e6cf", 0.8), mat("#4a2f5e", 0.7)
        P.torso(cream, mat("#4a3a5e", 0.8), mat("#6b4a2f", 0.5, coat=0.4), pose)
        coat(P, c, pose, gold, 0.34, 0.31)
        for side in (-1, 1):  # bolsões costurados, com o que ela colheu
            p = V(side * 0.42, -0.46, 0.68 if standing else 0.82)
            box(p, (0.25, 0.1, 0.22), plum, (0, 0, side * 16), 0.04)
            box(p + V(0, -0.045, 0.07), (0.27, 0.05, 0.07), mat("#5e3f76", 0.7), (0, 0, side * 16), 0.02)
            for k in range(3):
                q = p + V((k - 1) * 0.075, -0.05, 0.02)
                tube([q + V(0, 0, 0.04), q + V(0.0, 0, -0.04)], 0.008, cream, bezier=False)
        toadstool((-0.44, -0.5, 0.78 if standing else 0.92), 0.19, "#ff6f9c", (0, -14, 0))
        leaf(V(0.38, -0.5, 0.84 if standing else 0.98), 0.24, moss, (0, 12, 0))
        leaf(V(0.48, -0.5, 0.82 if standing else 0.96), 0.2, mat("#7fb85a", 0.7), (0, 40, 0))
        # bandoleira de poções
        strap = [belly(-0.36, 1.38, 0.05), belly(-0.12, 1.2, 0.1), belly(0.14, 1.0, 0.1), belly(0.36, 0.82, 0.08)]
        tube(strap, 0.06, mat("#6b4a2f", 0.55, coat=0.3))
        for i, tone in enumerate(("#4fe6a0", "#ff6fb4", "#ffc83a", "#5ab8ff")):
            t = 0.12 + i * 0.25
            k = min(2, int(t * 3))
            p = strap[k].lerp(strap[k + 1], t * 3 - k)
            flask(p + V(0.0, -0.08, -0.12), 0.062, tone, 1.0)
        for i in range(4):  # gola de folhas
            for side in (-1, 1):
                leaf(V(side * (0.12 + i * 0.1), -0.36 + i * 0.07, 1.44), 0.26, (moss, mat("#7fb85a", 0.7))[i % 2], (-24, side * (150 - i * 12), 0))
        ball((0, -0.44, 1.38), 0.07, mat("#ffc83a", 0.1, coat=1, glow=0.7))
        P.sleeves(c, pose, 0.155)
        cuffs(P, pose, cream, 0.165, 0.72)
        if standing:  # mochila-caldeirão borbulhando
            pot = mat("#2f3140", 0.35, 0.6, coat=0.6)
            lathe([(0.004, 0), (0.24, 0.02), (0.38, 0.2), (0.4, 0.38), (0.33, 0.54), (0.36, 0.58), (0.36, 0.63), (0.004, 0.62)], pot, (0, 0.56, 0.78))
            for i in range(13):
                a = i * 2.4
                r = 0.27 * math.sqrt(i / 13)
                ball((math.cos(a) * r, 0.56 + math.sin(a) * r, 1.42 + 0.04 * math.sin(i)), 0.085 + 0.03 * (i % 3), mat(("#7cf0a8", "#4fd68c", "#c2ffd8")[i % 3], 0.1, coat=1, glow=0.7))
            for x, z, r in ((-0.62, 1.7, 0.075), (-0.84, 1.98, 0.05), (0.66, 1.62, 0.06), (0.88, 1.86, 0.085), (1.02, 2.2, 0.045), (-1.02, 2.3, 0.06)):
                ball((x, 0.4, z), r, mat("#9dffc4", 0.05, coat=1, glow=0.5))
            for side in (-1, 1):
                tube([V(side * 0.32, -0.2, 1.42), V(side * 0.4, 0.1, 1.44), V(side * 0.3, 0.4, 1.3)], 0.045, mat("#6b4a2f", 0.55))
        return mat("#7a5236", 0.6)
    if kind == "relojoeira":
        brass, pearl, deep = mat("#d9a04a", 0.2, 1), mat("#f6f0e2", 0.6), mat("#143c44", 0.6)
        P.torso(pearl, deep, mat("#3d2617", 0.35, coat=0.8), pose)
        low = 0.36 if standing else 0.6
        # saia em gomos, com a barra de dentes de engrenagem
        lathe([(0.3, low), (0.66, low), (0.62, low + 0.1), (0.48, 0.78), (0.42, 0.9), (0.3, 0.92)], c, squash=0.84)
        for i in range(12):
            a = i * 30 + 15
            tube([around(a, 0.44, 0.37, 0.86), around(a, 0.55, 0.46, 0.64), around(a, 0.655, 0.55, low + 0.03)], [0.02, 0.022, 0.024], brass, bezier=False)
        hoop(low - 0.02, 0.5, 0.675, 0.07, brass, 0.84)
        for i in range(24):
            a = i * 15
            box(around(a, 0.69, 0.58, low + 0.015), (0.075, 0.07, 0.075), brass, (0, 0, a), 0.012)
        # espartilho com o relógio aberto
        lathe([(0.3, 0.84), (0.45, 0.84), (0.44, 1.0), (0.46, 1.2), (0.3, 1.22)], deep, squash=0.82)
        for x in (-0.3, -0.2, 0.2, 0.3):
            tube([belly(x, 0.86, 0.05), belly(x, 1.03, 0.05), belly(x, 1.2, 0.05)], 0.017, brass)
        disc(V(0, -0.43, 1.03), 0.18, brass, 0.05)
        disc(V(0, -0.475, 1.03), 0.145, mat("#fff6dc", 0.4, glow=0.5), 0.014)
        for i in range(12):
            a = math.radians(i * 30)
            ball((math.sin(a) * 0.12, -0.5, 1.03 + math.cos(a) * 0.12), 0.012 if i % 3 else 0.019, mat("#143c44", 0.4))
        tube([(0, -0.51, 1.03), (0.0, -0.51, 1.13)], 0.012, mat("#143c44", 0.4), bezier=False)
        tube([(0, -0.51, 1.03), (0.07, -0.51, 1.0)], 0.014, mat("#143c44", 0.4), bezier=False)
        ball((0, -0.515, 1.03), 0.022, mat("#e2382c", 0.2, coat=1))
        for i in range(3):  # jabô
            ball((0, -0.38 - i * 0.012, 1.4 - i * 0.06), (0.13 + i * 0.012, 0.05, 0.045), pearl)
        ball((0, -0.46, 1.42), (0.05, 0.03, 0.05), mat("#2fd0c0", 0.08, coat=1, glow=0.6))
        for side in (-1, 1):  # manga bufante e engrenagem no ombro
            ball((side * 0.5, 0, 1.34), (0.23, 0.23, 0.19), pearl)
            cog((side * 0.52, -0.23, 1.38), 0.17, brass, (0, 0, side * 14), 10, 0.045, c)
            cog((side * 0.7, -0.14, 1.5), 0.1, gold, (0, 0, side * 34), 8, 0.04)
        P.sleeves(pearl, pose, 0.13)
        wraps(P, pose, brass, (0.42, 0.78))
        if standing:  # a chave de corda nas costas, maior que ela
            tube([(0, 0.3, 1.16), (0, 0.72, 1.16)], 0.06, brass, bezier=False)
            for side in (-1, 1):
                halo((side * 0.5, 0.74, 1.2), 0.38, brass, 0.075)
                halo((side * 0.5, 0.74, 1.2), 0.19, gold, 0.03)
                for k in range(4):
                    a = math.radians(k * 90 + 45)
                    tube([(side * 0.5 + math.sin(a) * 0.19, 0.74, 1.2 + math.cos(a) * 0.19), (side * 0.5 + math.sin(a) * 0.36, 0.74, 1.2 + math.cos(a) * 0.36)], 0.022, gold, bezier=False)
            ball((0, 0.74, 1.18), 0.15, brass)
        return mat("#143c44", 0.5)
    # gatuno: gala preta, capa forrada de estrelas
    night, silk, white = mat("#1c1b2a", 0.5), mat("#0f1020", 0.25, coat=0.8), mat("#f8f5ee", 0.6)
    P.torso(night, night, mat("#121019", 0.12, coat=1), pose)
    ball((0, -0.17, 1.14), (0.29, 0.215, 0.4), white)
    for side in (-1, 1):  # só as frentes do fraque: a capa cobre as costas
        tube([(side * 0.33, -0.2, 1.42), (side * 0.37, -0.29, 1.0), (side * 0.45, -0.22, 0.38 if standing else 0.62)], [0.13, 0.14, 0.13], night)
        ball((side * 0.47, 0, 1.34), (0.2, 0.22, 0.12), night)
    for side in (-1, 1):  # lapelas de cetim
        mirrored([(0.06, 1.42), (0.3, 1.44), (0.34, 1.3), (0.26, 1.24), (0.3, 1.18), (0.1, 0.92)], 0.03, silk, side, (0, -0.42, 0), (-4, 0, side * -14))
    hoop(0.8, 0.3, 0.46, 0.13, c, 0.82)  # faixa
    for side in (-1, 1):  # gravata-borboleta
        mirrored([(0, 0.03), (0.15, 0.085), (0.17, 0.0), (0.15, -0.085), (0, -0.03)], 0.05, c, side, (0, -0.42, 1.4), (0, 0, side * -8))
    ball((0, -0.45, 1.4), 0.042, gold)
    for z in (1.22, 1.08, 0.96):
        ball((0, -0.385, z), 0.024, gold)
    plate(star(0.075, 0.45, 4), 0.02, gold, (-0.27, -0.47, 1.2), (0, 0, 14), 0.004)
    tube([V(0.12, -0.46, 0.92), V(0.24, -0.5, 0.82), V(0.36, -0.44, 0.88)], 0.012, gold)
    if standing:
        with_tail = [around(180 + a, 0.52, 0.46, 1.44) for a in range(-80, 81, 10)]
        cape(P.NEUTRAL, 0.98, 1.24, 1.46, 0.5)
        P.dye(P.NEUTRAL)
        sky = mat("#171a3e", 0.6)
        for side in (-1, 1):  # o forro aparece dos dois lados, estrelado
            mirrored([(0.34, 1.4), (0.58, 1.3), (0.86, 0.9), (1.02, 0.34), (0.92, 0.22), (0.76, 0.3), (0.62, 0.24), (0.46, 0.4)], 0.03, sky, side, (0, 0.3, 0), (0, 0, side * -10), 0.01)
            for i, (x, z, s) in enumerate(((0.62, 1.04, 0.05), (0.78, 0.72, 0.075), (0.62, 0.52, 0.045), (0.9, 0.42, 0.05), (0.56, 0.78, 0.035))):
                plate(star(s, 0.36, 4), 0.012, mat("#ffe59a", 0.3, glow=1.3), (side * x, 0.27 - 0.17 * x * 0.2, z), (0, i * 20, side * -10), 0.002)
        tube([p + V(0, 0, 0.02) for p in with_tail], 0.05, c)
        # rabo de gato, de veludo
        tube([(0.6, 0.62, 0.14), (0.98, 0.72, 0.24), (1.2, 0.72, 0.6), (1.12, 0.68, 0.96), (0.98, 0.66, 1.14)], [0.06, 0.078, 0.08, 0.072, 0.055], night)
        ball((0.96, 0.66, 1.18), 0.085, white)
    P.sleeves(night, pose, 0.14)
    cuffs(P, pose, white, 0.145, 0.76)
    return mat("#fbf8f0", 0.55)


# ---------------------------------------------------------------------------
# Mãos
# ---------------------------------------------------------------------------


def weapon(P, kind):
    left, right = (Vector(P.hands("pe")[side][1]) for side in (-1, 1))
    x, y, _ = left
    gold, steel = mat(GOLD, 0.22, 1), mat(STEEL, 0.26, 1)
    if kind == "ferreiro":  # marreta de basalto com o magma dentro; na outra mão, a lâmina na tenaz
        wood, rock = mat(WOOD, 0.55, coat=0.3), mat("#3a3338", 0.92)
        tube([(x + 0.02, y, 0.05), (x, y, 1.1), (x, y, 2.0)], 0.05, wood, bezier=False)
        for z in (0.12, 1.22, 1.72):
            hoop(z, 0.03, 0.068, 0.07, gold, 1.0, (x, y, 0))
        box((x, y, 2.16), (0.62, 0.36, 0.36), mat("#ff5a00", 0.6, glow=0.25), bevel=0.05)
        for side in (-1, 1):
            box((x + side * 0.27, y, 2.16), (0.2, 0.44, 0.45), rock, bevel=0.05)
            box((x + side * 0.4, y, 2.16), (0.08, 0.36, 0.37), mat("#575a66", 0.35, 0.9), bevel=0.03)
        for i, (dx, dz) in enumerate(((-0.08, 0.15), (0.07, 0.14), (0.0, -0.15), (-0.1, -0.1), (0.1, -0.08), (-0.02, 0.02))):
            box((x + dx, y - 0.02, 2.16 + dz), (0.13, 0.4, 0.13), rock, (i * 20, i * 31, 0), 0.03)
        spike((x, y, 2.32), (x + 0.03, y, 2.66), 0.1, brasa_(LAVA[0]))
        spike((x - 0.09, y - 0.02, 2.32), (x - 0.14, y, 2.54), 0.07, brasa_(LAVA[1]))
        spike((x + 0.1, y - 0.03, 2.32), (x + 0.15, y, 2.5), 0.06, brasa_(LAVA[1]))
        p = right + V(0.0, -0.1, 0.0)
        iron = mat("#575a66", 0.35, 0.9)
        for side in (-1, 1):
            tube([p + V(side * 0.07, 0, -0.26), p + V(side * 0.03, -0.02, 0.02), p + V(side * 0.075, -0.02, 0.16), p + V(side * 0.05, -0.02, 0.28)], [0.024, 0.026, 0.026, 0.02], iron)
        blade_ = [(-0.075, 0), (0.075, 0), (0.09, 0.42), (0, 0.66), (-0.09, 0.42)]
        plate(blade_[::-1], 0.05, mat("#ff7a00", 0.4, glow=0.5), tuple(p + V(0, -0.03, 0.2)), (0, 10, 0), 0.016)
        plate([(a * 0.45, b * 0.9 + 0.03) for a, b in blade_][::-1], 0.03, mat("#ffe08a", 0.4, glow=1.6), tuple(p + V(0, -0.06, 0.2)), (0, 10, 0), 0.008)
        return
    if kind == "alquimia":  # a colher de mexer o caldeirão e um frasco que não cabe em si
        wood = mat("#8a5a34", 0.6, coat=0.3)
        tube([(x + 0.05, y, 0.05), (x - 0.02, y, 0.8), (x + 0.03, y, 1.5), (x - 0.02, y, 2.02)], [0.04, 0.042, 0.042, 0.05], wood)
        lathe([(0.004, -0.16), (0.16, -0.12), (0.25, 0.04), (0.23, 0.06), (0.14, -0.06), (0.004, -0.08)], wood, (x - 0.02, y - 0.02, 2.2), (0, 0, 0))
        potion = mat("#7cf0a8", 0.08, coat=1, glow=0.8)
        ball((x - 0.02, y - 0.02, 2.23), (0.215, 0.215, 0.06), potion)
        for dx, dz, r in ((-0.06, 0.1, 0.07), (0.07, 0.12, 0.055), (0.0, 0.24, 0.045), (0.08, 0.34, 0.03), (-0.07, 0.36, 0.036)):
            ball((x + dx, y - 0.04, 2.22 + dz), r, potion)
        tube([(x + 0.19, y - 0.1, 2.22), (x + 0.21, y - 0.13, 2.08), (x + 0.21, y - 0.13, 1.96)], [0.03, 0.026, 0.045], potion)
        tube([V(x + math.sin(t * 0.8) * 0.058, y - math.cos(t * 0.8) * 0.058, 0.9 + t * 0.06) for t in range(17)], 0.014, mat("#3f6b4a", 0.7), bezier=False)
        leaf(V(x + 0.07, y - 0.05, 1.5), 0.2, mat("#7fb85a", 0.7), (0, 60, 0))
        leaf(V(x - 0.06, y - 0.05, 1.22), 0.17, mat("#3f6b4a", 0.7), (0, -60, 0))
        p = right + V(0.02, -0.14, 0.05)
        flask(p, 0.2, "#c46bff", 0.8, cork=False)
        for i in range(8):  # espuma cor-de-rosa
            a = i * 2.4
            ball(p + V(math.cos(a) * 0.05 * (i % 3), math.sin(a) * 0.05, 0.47 + i * 0.022), 0.055 - 0.003 * i, mat(("#ffb0dc", "#ffd6ee")[i % 2], 0.3, coat=0.6, glow=0.3))
        for dx, dz, r in ((0.12, 0.78, 0.045), (-0.09, 0.88, 0.034), (0.05, 1.0, 0.025)):
            ball(p + V(dx, 0, dz), r, mat("#ffb0dc", 0.05, coat=1, glow=0.5))
        return
    if kind == "relojoeira":  # o ponteiro das horas, e um passarinho de corda
        brass, teal = mat("#d9a04a", 0.2, 1), mat("#2fd0c0", 0.08, coat=1, glow=0.7)
        tube([(x, y, 0.05), (x, y, 1.72)], 0.038, brass, bezier=False)
        for z in (0.1, 0.62, 1.3):
            ball((x, y, z), (0.065, 0.065, 0.04), gold)
        halo((x, y, 1.9), 0.17, brass, 0.034)
        cog((x, y, 1.9), 0.12, gold, (0, 0, 0), 9, 0.04, teal)
        plate([(0, 0.0), (0.16, 0.16), (0.07, 0.24), (0.05, 0.42), (0, 0.72), (-0.05, 0.42), (-0.07, 0.24), (-0.16, 0.16)], 0.045, steel, (x, y, 2.04), (0, 0, 0), 0.016)
        plate([(0, 0.0), (0.05, 0.14), (0, 0.24), (-0.05, 0.14)], 0.06, teal, (x, y, 2.13), (0, 0, 0), 0.01)
        p = right + V(0.02, -0.12, 0.2)
        ball(p, (0.15, 0.19, 0.15), c := P.tint(0.35, coat=0.8))
        ball(p + V(-0.02, -0.13, 0.15), 0.115, c)
        spike(p + V(-0.03, -0.23, 0.14), p + V(-0.05, -0.36, 0.12), 0.036, gold)
        for side in (-1, 1):
            ball(p + V(-0.02 + side * 0.055, -0.225, 0.18), 0.024, mat("#141018", 0.1, coat=1))
            plate([(0, 0), (side * 0.2, 0.16), (side * 0.3, 0.1), (side * 0.24, 0.0), (side * 0.16, -0.07)][:: -side], 0.03, brass, tuple(p + V(side * 0.12, 0.02, 0.04)), (0, 0, side * 24), 0.008)
            tube([p + V(side * 0.05, -0.02, -0.12), p + V(side * 0.05, -0.05, -0.2)], 0.014, gold)
        for k in (-1, 0, 1):
            tube([p + V(0, 0.15, 0.0), p + V(k * 0.07, 0.32, 0.08)], [0.03, 0.036], brass)
        tube([p + V(0.1, 0.04, 0.12), p + V(0.18, 0.05, 0.24)], 0.014, gold, bezier=False)
        halo(p + V(0.21, 0.05, 0.3), 0.055, gold, 0.016)
        for i, (dx, dz) in enumerate(((0.02, 0.44), (-0.12, 0.52))):  # notinhas
            q = p + V(dx - 0.05, -0.1, dz)
            ball(q, (0.035, 0.02, 0.028), gold, (0, 20, 0))
            tube([q + V(0.03, 0, 0), q + V(0.03, 0, 0.13), q + V(0.07, 0, 0.1)], 0.009, gold, bezier=False)
        return
    # gatuno: bengala-gancho com corda, e a joia da noite
    black, cord = mat("#17151f", 0.15, coat=1), mat("#e8d9b0", 0.8)
    tube([(x, y, 0.05), (x, y, 1.86)], 0.04, black, bezier=False)
    lathe([(0.004, 0), (0.05, 0), (0.05, 0.16), (0.004, 0.16)], gold, (x, y, 0.02), subsurf=0)
    hoop(1.78, 0.03, 0.066, 0.1, gold, 1.0, (x, y, 0))
    for a in (-90, 30, 150):  # três garras que se abrem
        d = around(a, 1.0)
        base = V(x, y, 1.88)
        tube([base, base + d * 0.12 + V(0, 0, 0.18), base + d * 0.28 + V(0, 0, 0.2), base + d * 0.34 + V(0, 0, 0.02)], [0.036, 0.036, 0.03, 0.005], steel)
    ball((x, y, 1.92), 0.07, gold)
    for k in range(5):  # corda enrolada
        halo((x, y - 0.02, 1.34 - k * 0.035), 0.105 + 0.006 * (k % 2), cord, 0.021, (90, 0, 0))
    tube([(x + 0.1, y - 0.06, 1.2), (x + 0.24, y - 0.1, 0.92), (x + 0.12, y - 0.08, 0.66), (x + 0.2, y - 0.1, 0.44)], 0.021, cord)
    p = right + V(0.03, -0.14, 0.2)
    gem = mat("#45d6ff", 0.04, 0.1, coat=1, glow=0.6)
    lathe([(0.004, -0.2), (0.21, 0.06), (0.15, 0.17), (0.004, 0.17)], gem, p, (8, 12, 0), segments=8, subsurf=0)
    lathe([(0.12, 0.165), (0.155, 0.165), (0.155, 0.18), (0.12, 0.18)], mat("#c9f4ff", 0.05, coat=1, glow=1.2), p, (8, 12, 0), segments=8, subsurf=0)
    for dx, dz, s in ((-0.2, 0.26, 0.085), (0.24, 0.1, 0.06), (0.1, 0.36, 0.05)):
        plate(star(s, 0.22, 4), 0.012, mat("#ffffff", 0.2, glow=2.2), tuple(p + V(dx, -0.1, dz)), bevel=0.001)


# ---------------------------------------------------------------------------
# Cabeça
# ---------------------------------------------------------------------------


def headwear(P, kind, pose):
    HEAD, c, gold = P.HEAD, P.tint(0.65), mat(GOLD, 0.22, 1)
    if kind == "ferreiro":  # um vulcãozinho aceso na cabeça
        rock, dark = mat("#4a4046", 0.92), mat("#2f282d", 0.95)
        shell(HEAD, 0.8, lambda x, y, z: z - 0.34 + 0.2 * max(0, y), dark, 0.08, (1.04, 1.0, 1.0))
        top = HEAD + V(0, 0.04, 0)
        lathe([(0.84, 0.3), (0.86, 0.38), (0.66, 0.62), (0.46, 0.92), (0.34, 1.1), (0.27, 1.1), (0.24, 1.0), (0.004, 0.98)], rock, top, segments=14, subsurf=0)
        for i in range(18):  # pedras soltas na encosta
            a, h = i * 137.5, 0.36 + 0.034 * i
            r = 0.86 - (h - 0.3) * 0.66
            ball(top + around(a, r, None, h), (0.1 - 0.002 * i, 0.085, 0.07), (rock, dark)[i % 2], (i * 20, i * 33, a))
        magma = mat("#ff5a00", 0.5, glow=0.22)
        ball(top + V(0, 0, 1.06), (0.26, 0.26, 0.08), magma)
        for a, deep, w in ((-14, 0.42, 0.07), (28, 0.56, 0.055), (-58, 0.6, 0.05), (110, 0.44, 0.06), (180, 0.4, 0.07), (238, 0.52, 0.055)):  # lava escorrendo
            line = []
            for k in range(7):
                h = 1.1 - (1.1 - deep) * k / 6
                r = 0.3 if k == 0 else 0.86 - (h - 0.3) * 0.655 + 0.045
                line.append(top + around(a + 7 * math.sin(k * 1.4), r, None, h))
            tube(line, [w] * 6 + [w * 1.5], magma)
        for i, (dx, h, r) in enumerate(((0, 0.5, 0.15), (-0.13, 0.34, 0.1), (0.13, 0.36, 0.1), (0.04, 0.26, 0.08))):  # chamas
            spike(top + V(dx, -0.02 * i, 1.06), top + V(dx * 1.5 + 0.03, 0, 1.06 + h), r, brasa_(LAVA[i % 2] if i < 3 else LAVA[2]))
        for dx, dz, r in ((-0.36, 1.5, 0.05), (0.4, 1.42, 0.06), (0.2, 1.72, 0.035)):
            ball(top + V(dx, 0, dz), r, brasa_(LAVA[1]))
        band = [on_face(x_, 0.3, 0.12)[0] for x_ in (-0.7, -0.35, 0, 0.35, 0.7)]
        tube(band, 0.06, c)
        for side in (-1, 1):  # óculos de solda erguidos
            spot, _ = on_face(side * 0.24, 0.4, 0.27)
            halo(spot, 0.15, mat("#d08a3e", 0.25, 1), 0.04, (-24, 0, side * 16))
            disc(spot + V(0, 0.0, 0), 0.14, mat("#ffb03a", 0.06, coat=1, glow=0.7), 0.02, (66, 0, side * 16))
        return
    if kind == "alquimia":  # chapéu mole com cogumelos crescendo na aba
        tilt = (8, 0, 0)
        lathe([(0.02, -0.02), (0.8, -0.04), (1.18, -0.12), (1.22, -0.07), (0.96, 0.03), (0.72, 0.07), (0.02, 0.06)], c, (0, 0.02, 2.48), tilt)
        tube([(0, 0.02, 2.5), (0.0, 0.08, 2.84), (-0.08, 0.16, 3.14), (-0.34, 0.2, 3.34), (-0.66, 0.16, 3.26), (-0.84, 0.12, 3.02)], [0.68, 0.52, 0.35, 0.21, 0.13, 0.04], c)
        lathe([(0.6, 0.0), (0.735, 0.0), (0.72, 0.15), (0.6, 0.15)], mat("#3f6b4a", 0.8), (0, 0.02, 2.53), tilt)
        for i, (x_, z, s) in enumerate(((0.28, 2.9, 0.12), (-0.2, 3.0, 0.1), (0.1, 3.12, 0.07))):  # remendos
            box((x_, -0.5 + (z - 2.7) * 0.62, z), (s, 0.02, s), mat(("#ffc83a", "#7fb85a", "#ff8fc0")[i], 0.8), (-32, 0, i * 24), 0.006)
        for x_, y_, s, cap_, lean in ((-0.72, -0.5, 0.36, "#ff5f8f", -14), (-0.5, -0.66, 0.24, "#ffb03a", -4), (-0.92, -0.3, 0.22, "#5ab8ff", -26), (0.84, -0.34, 0.26, "#ff8a4a", 18)):
            toadstool((x_, y_, 2.47 + 0.02 * abs(x_)), s, cap_, (-6, lean, 0))
        for i, (a, s) in enumerate(((-60, 0.3), (-34, 0.26), (58, 0.24))):
            p = around(a, 0.8, 0.78, 2.5)
            leaf(p, s, mat(("#7fb85a", "#3f6b4a")[i % 2], 0.7), (-60, 30 * i, a))
        flask((-0.84, 0.1, 2.74), 0.085, "#7cf0a8", 1.2)  # um vidrinho pendurado na ponta
        return
    if kind == "relojoeira":  # mostrador de porcelana preso de lado, com o cuco
        brass, teal = mat("#d9a04a", 0.2, 1), mat("#143c44", 0.5)
        tube([HEAD + V(math.cos(a) * 0.82, 0.0, math.sin(a) * 0.78) for a in [math.pi * (0.06 + 0.88 * i / 16) for i in range(17)]], 0.05, c)
        o = 1 if pose == "dir" else -1
        face_ = HEAD + V(o * 0.42, -0.3, 0.86)
        turn = (76, 0, o * 24)
        lathe([(0.004, 0), (0.38, 0), (0.4, 0.04), (0.38, 0.09), (0.004, 0.09)], brass, face_, turn)
        lathe([(0.004, 0.085), (0.325, 0.085), (0.325, 0.105), (0.004, 0.105)], mat("#fffaf0", 0.25, coat=1, glow=0.25), face_, turn, subsurf=0)
        spin = Euler([math.radians(v) for v in turn])
        def on_dial(a, r, h):
            p = V(math.sin(math.radians(a)) * r, math.cos(math.radians(a)) * r, h)
            p.rotate(spin)
            return face_ + p
        for i in range(12):
            ball(on_dial(i * 30, 0.265, 0.108), 0.018 if i % 3 else 0.03, teal)
        tube([on_dial(0, 0, 0.12), on_dial(-52, 0.17, 0.12)], 0.02, teal, bezier=False)
        tube([on_dial(0, 0, 0.125), on_dial(52, 0.24, 0.125)], 0.014, teal, bezier=False)
        ball(on_dial(0, 0, 0.13), 0.034, mat("#e2382c", 0.2, coat=1))
        for i in range(16):  # dentes do aro
            box(on_dial(i * 22.5, 0.42, 0.045), (0.07, 0.07, 0.06), brass, (76, i * 0, o * 24), 0.01)
        cog(tuple(face_ + V(o * 0.32, 0.06, -0.34)), 0.17, mat(GOLD, 0.22, 1), (-14, 0, o * 40), 9)
        cog(tuple(face_ + V(-o * 0.42, 0.05, -0.02)), 0.13, brass, (-14, 0, o * 6), 8)
        for k in range(3):  # penas de latão
            a = o * (20 + k * 20)
            d = V(math.sin(math.radians(a)), 0.25, math.cos(math.radians(a)))
            q = face_ + V(o * 0.1, 0.16, 0.18)
            tube([q, q + d * 0.36, q + d * (0.68 - 0.08 * k) + V(o * 0.06, 0, -0.03)], [0.03, 0.085, 0.008], (c, brass, c)[k])
        for side in (-1, 1):
            disc(HEAD + V(side * 0.82, 0, 0), 0.14, brass, 0.05, (0, 90, 0))
            tube([HEAD + V(side * 0.86, -0.04, -0.12), HEAD + V(side * 0.87, -0.04, -0.34)], 0.012, gold, bezier=False)
            ball(HEAD + V(side * 0.87, -0.04, -0.4), 0.055, mat("#2fd0c0", 0.08, coat=1, glow=0.6))
        return
    # gatuno: chapéu de feltro com orelhas de gato
    felt, tilt = mat("#1c1b2a", 0.75), (7, -5, 0)
    lathe([(0.02, -0.02), (0.78, -0.03), (1.08, 0.0), (1.14, 0.06), (1.08, 0.07), (0.76, 0.05), (0.02, 0.06)], felt, (0, 0.0, 2.5), tilt)
    lathe([(0.02, 0), (0.7, 0), (0.67, 0.24), (0.56, 0.42), (0.02, 0.4)], felt, (0, 0.02, 2.51), tilt)
    lathe([(0.6, 0.0), (0.722, 0.0), (0.712, 0.14), (0.6, 0.14)], c, (0, 0.02, 2.55), tilt)
    for side in (-1, 1):
        base = V(side * 0.42 - 0.03, -0.06, 2.84 + side * 0.035)
        mirrored([(-0.24, 0), (0.24, -0.08), (0.15, 0.46)], 0.14, felt, side, tuple(base), (-6, 0, side * 10), 0.05)
        mirrored([(-0.12, 0.05), (0.14, 0.0), (0.1, 0.3)], 0.03, mat("#ff9db5", 0.6), side, tuple(base + V(0, -0.09, 0)), (-6, 0, side * 10), 0.02)
    q = V(0.5, -0.56, 2.66)  # carta espetada na fita
    plate([(-0.12, -0.17), (0.12, -0.17), (0.12, 0.17), (-0.12, 0.17)][::-1], 0.016, mat("#fffaf0", 0.5), tuple(q), (-10, 16, 38), 0.006)
    plate(star(0.075, 0.42, 4), 0.02, mat("#e2382c", 0.4), tuple(q + V(0.01, -0.02, 0)), (-10, 16, 38), 0.003)
    spike((-0.52, -0.5, 2.62), (-0.86, -0.44, 3.12), 0.06, c)  # pluma
    tube([(-0.54, -0.5, 2.62), (-0.74, -0.46, 2.9), (-0.98, -0.4, 3.02), (-1.16, -0.34, 2.92)], [0.04, 0.1, 0.085, 0.01], c)


# ---------------------------------------------------------------------------
# Viajante do Tempo: o que faltava
# ---------------------------------------------------------------------------


def refine_tempo(P, pose):
    if pose != "pe":
        return
    brass, gold, sand = mat("#d08a3e", 0.22, 1), mat(GOLD, 0.2, 1), mat("#ffd98a", 0.4, glow=1.2)
    c = P.tint(0.6)
    spot = V(0, 0.66, 1.62)  # o grande relógio nas costas, com os ponteiros na meia-noite
    halo(spot, 1.16, brass, 0.06)
    halo(spot, 1.02, gold, 0.02)
    for i in range(12):
        a = math.radians(i * 30)
        d = V(math.sin(a), 0, math.cos(a))
        tube([spot + d * (0.86 if i % 3 == 0 else 0.93), spot + d * 1.03], 0.034 if i % 3 == 0 else 0.02, sand if i % 3 == 0 else gold, bezier=False)
    for i in range(36):
        a = math.radians(i * 10)
        box(spot + V(math.sin(a) * 1.235, 0, math.cos(a) * 1.235), (0.1, 0.05, 0.08), brass, (0, i * 10, 0), 0.01)
    tube([spot, spot + V(-0.36, -0.03, 0.62)], [0.04, 0.02], sand, bezier=False)
    tube([spot, spot + V(0.72, -0.03, 0.42)], [0.035, 0.012], sand, bezier=False)
    cog((-0.5, 0.6, 1.02), 0.27, gold, (0, 0, 0), 12, 0.05, mat("#2b2233", 0.6))
    cog((0.56, 0.6, 0.94), 0.2, brass, (0, 0, 0), 10, 0.05, gold)
    # casaca com cauda e barra dourada
    for side in (-1, 1):
        tube([V(side * 0.24, 0.3, 0.8), V(side * 0.36, 0.52, 0.5), V(side * 0.52, 0.66, 0.16)], [0.17, 0.17, 0.05], c)
        tube([V(side * 0.36, 0.28, 0.8), V(side * 0.52, 0.48, 0.48), V(side * 0.6, 0.62, 0.16)], [0.02, 0.022, 0.012], gold)
        cog((side * 0.72, -0.1, 1.5), 0.12, gold, (0, 0, side * 30), 9)
        ball((side * 0.5, -0.25, 1.36), 0.05, mat("#7fe0d0", 0.08, coat=1, glow=0.9))
    # areia do tempo girando em volta das pernas
    from celebracoes import wind

    wind((0, 0, 0), 1.5, 0.58, 0.98, 0.08, 0.62, sand, 0.035, 0.6)
    wind((0, 0, 0), 1.3, 0.66, 1.08, 0.04, 0.46, mat("#fff0c2", 0.4, glow=1.4), 0.018, 3.4)
    for i in range(22):
        ball(around(i * 137.5, 0.62 + 0.02 * i, None, 0.06 + 0.032 * i), 0.018 + 0.008 * (i % 3), sand)


# ---------------------------------------------------------------------------
# Peças livres
# ---------------------------------------------------------------------------

MARKS = ("garras", "olho", "queixo", "raio", "remendo")
HATS = ("amarrada", "lenco", "pirataria", "raposa", "farrapo", "felpudo", "lua", "louros", "gemas")


def mark(P, kind):
    def oval(x, z, size, material, out=0.0):
        spot, turn = on_face(x, z, out)
        ball(spot, size, material, turn)

    for side in (-1, 1):
        oval(side * 0.42, -0.2, (0.1, 0.022, 0.06), mat("#e8765e", 0.6), -0.012)
    pink, seam = mat("#b8453a", 0.45), mat("#6b2a26", 0.6)

    def cut(points, width=0.017):
        path = [on_face(x, z, 0.004)[0] for x, z in points]
        tube(path, [0.004, *[width] * (len(path) - 2), 0.004], pink)

    if kind == "garras":  # três arranhões na bochecha
        for k in range(3):
            cut(((0.56 - k * 0.11, 0.06 - k * 0.02), (0.5 - k * 0.11, -0.12 - k * 0.02), (0.4 - k * 0.1, -0.31 - k * 0.012)), 0.017 - 0.002 * k)
    elif kind == "olho":  # corte reto que passa pelo olho direito
        cut(((0.31, 0.4), (0.29, 0.27), (0.275, 0.17)), 0.02)
        cut(((0.255, -0.15), (0.245, -0.24), (0.225, -0.34)), 0.018)
    elif kind == "queixo":
        cut(((0.08, -0.37), (0.13, -0.44), (0.21, -0.5)), 0.018)
        for x, z in ((0.115, -0.415), (0.165, -0.465)):
            tube([on_face(x - 0.035, z - 0.03, 0.006)[0], on_face(x + 0.035, z + 0.03, 0.006)[0]], 0.008, pink)
    elif kind == "raio":  # galhos finos, como marca de relâmpago
        line = mat("#c9605a", 0.45)
        trunk = ((-0.6, 0.2), (-0.52, 0.06), (-0.55, -0.06), (-0.44, -0.18), (-0.45, -0.32))
        tube([on_face(x, z, 0.003)[0] for x, z in trunk], [0.014, 0.014, 0.012, 0.01, 0.003], line, bezier=False)
        for a, b in (((-0.52, 0.06), (-0.39, 0.0)), ((-0.55, -0.06), (-0.64, -0.14)), ((-0.44, -0.18), (-0.33, -0.21)), ((-0.39, 0.0), (-0.35, -0.07))):
            tube([on_face(*a, 0.003)[0], on_face(*b, 0.003)[0]], [0.01, 0.003], line, bezier=False)
    elif kind == "remendo":  # costura de boneco
        tube([on_face(x, z, 0.002)[0] for x, z in ((-0.6, -0.02), (-0.46, -0.1), (-0.3, -0.13))], 0.01, seam)
        for i in range(5):
            x = -0.56 + i * 0.06
            z = -0.05 - i * 0.018
            tube([on_face(x - 0.006, z + 0.045, 0.006)[0], on_face(x + 0.006, z - 0.045, 0.006)[0]], 0.008, seam, bezier=False)


def headpiece(P, kind):
    HEAD, c, gold = P.HEAD, P.tint(0.7), mat(GOLD, 0.22, 1)
    dots = mat("#fff6e6", 0.6)
    if kind == "amarrada":  # bandana dobrada, com o nó na frente
        shell(HEAD, 0.815, lambda _x, y, z: 0.13 - abs(z - 0.4 + 0.3 * (y + 1) / 2), c, 0.05, (1.02, 0.98, 0.99))
        spot, _ = on_face(0.02, 0.42, 0.2)
        ball(spot, (0.09, 0.07, 0.08), c)
        for side, up in ((-1, 0.17), (1, 0.23)):
            tube([spot, spot + V(side * 0.14, -0.05, up * 0.7), spot + V(side * 0.27, -0.03, up * 1.25)], [0.05, 0.085, 0.012], c)
        for x, z in ((-0.5, 0.3), (-0.3, 0.36), (0.3, 0.36), (0.5, 0.3)):
            p, turn = on_face(x, z, 0.145)
            ball(p, (0.028, 0.012, 0.028), dots, turn)
    elif kind == "lenco":  # lenço na cabeça toda, com nó embaixo do queixo
        shell(HEAD, 0.8, lambda x, y, z: max(min(y + 0.4 + 0.22 * z, 1), z - 0.5 - 0.1 * abs(x)), c, 0.05, (1.02, 1.0, 1.0))
        for side in (-1, 1):
            tube([HEAD + V(side * 0.66, -0.42, -0.2), HEAD + V(side * 0.42, -0.62, -0.56), HEAD + V(side * 0.06, -0.66, -0.74)], [0.07, 0.075, 0.05], c)
            tube([HEAD + V(0, -0.68, -0.74), HEAD + V(side * 0.14, -0.76, -0.82), HEAD + V(side * 0.22, -0.76, -0.96)], [0.05, 0.075, 0.012], c)
        ball(HEAD + V(0, -0.7, -0.74), 0.065, c)
        for i in range(16):
            a = math.radians(-64 + (i % 6) * 26 + (13 if i // 6 else 0))
            e = math.radians(44 + (i // 6) * 17)
            ball(HEAD + V(math.sin(a) * math.cos(e) * 0.865, -math.cos(a) * math.cos(e) * 0.85, math.sin(e) * 0.85), 0.028, dots)
    elif kind == "pirataria":  # lenço de marujo, com pontas e argola
        shell(HEAD, 0.785, lambda _x, y, z: z - (0.34 - 0.3 * (y + 1) / 2), c, 0.04, (1.02, 0.97, 1.0))
        for k in range(4):
            r = [HEAD + V(math.sin(a) * 0.835 * math.cos(e), -math.cos(a) * 0.8 * math.cos(e), math.sin(e) * 0.835) for a in [math.radians(v) for v in range(-90, 91, 15)] for e in [math.radians(34 + k * 13)]]
            tube(r, 0.018, dots, bezier=False)
        tube([on_face(x, 0.25 + 0.05 * (1 - (x / 0.6) ** 2), 0.06)[0] for x in (-0.62, -0.3, 0, 0.3, 0.62)], 0.05, mat("#f3e6cf", 0.8))
        ball((0.62, 0.3, 2.28), 0.1, c)
        for tip in ((1.06, 0.3, 2.12), (0.96, 0.28, 1.82)):
            tube([(0.64, 0.3, 2.28), ((0.62 + tip[0]) / 2 + 0.06, 0.32, (2.34 + tip[2]) / 2), tip], [0.06, 0.1, 0.014], c)
    elif kind == "raposa":  # capuz de raposa
        cream = mat("#fff3e0", 0.9)
        shell(HEAD + V(0, 0.05, 0.02), 0.86, lambda _x, y, z: max(min(y + 0.4 + 0.18 * z, 1), min(z - 0.6, 1)), c, 0.07, (1.02, 1.0, 1.02))
        for side in (-1, 1):
            base = HEAD + V(side * 0.46, -0.06, 0.72)
            mirrored([(-0.26, 0), (0.24, -0.14), (0.16, 0.56)], 0.18, c, side, tuple(base), (-4, 0, side * 14), 0.06)
            mirrored([(-0.13, 0.05), (0.13, -0.03), (0.1, 0.36)], 0.04, cream, side, tuple(base + V(0, -0.11, 0)), (-4, 0, side * 14), 0.02)
            mirrored([(-0.02, 0.36), (0.17, 0.32), (0.16, 0.57)], 0.2, mat("#3a2417", 0.8), side, tuple(base), (-4, 0, side * 14), 0.04)
            ball(HEAD + V(side * 0.22, -0.72, 0.66), (0.045, 0.03, 0.06), mat("#17100c", 0.1, coat=1), (30, 0, 0))
        ball(HEAD + V(0, -0.8, 0.54), (0.15, 0.11, 0.09), cream)
        ball(HEAD + V(0, -0.9, 0.57), 0.05, mat("#17100c", 0.1, coat=1))
    elif kind == "farrapo":  # capuz rasgado de andarilho
        shell(HEAD + V(0, 0.05, 0.02), 0.87, lambda x, y, z: max(min(y + 0.42 + 0.18 * z + 0.05 * math.sin(x * 16), 1), min(z - 0.56 + 0.05 * math.sin(x * 13), 1)), c, 0.06, (1.04, 1.0, 1.05))
        tube([(0, 0.3, 2.92), (0.05, 0.62, 3.02), (0.14, 0.94, 2.86), (0.1, 1.06, 2.6)], [0.28, 0.18, 0.1, 0.015], c)
        for i in range(17):  # a barra em tiras sobre os ombros
            a = 58 + i * 15.2
            p = HEAD + around(a, 0.62, 0.62, -0.62)
            tube([p, p + around(a, 0.1, None, -0.12), p + around(a, 0.15, None, -0.2 - 0.09 * (i % 3))], [0.11, 0.09, 0.01], c)
        for x, z in ((-0.5, 0.52), (0.46, 0.6)):
            p, turn = on_face(x, z, 0.15)
            for k in (-1, 0, 1):
                tube([p + V(k * 0.05, 0, 0.04), p + V(k * 0.05, 0, -0.04)], 0.009, mat("#e8d9b0", 0.8), bezier=False)
    elif kind == "felpudo":  # capuz de inverno com pelo em volta do rosto
        fur = mat("#f4ecdd", 0.98)
        shell(HEAD + V(0, 0.06, 0.02), 0.86, lambda _x, y, z: max(min(y + 0.34 + 0.16 * z, 1), min(z - 0.66, 1)), c, 0.07, (1.04, 1.0, 1.03))
        for i in range(30):
            a = i / 30 * 2 * math.pi
            r = 0.115 + 0.022 * math.sin(i * 2.3)
            ball(HEAD + V(math.sin(a) * 0.83, -0.36 - 0.06 * math.cos(a), math.cos(a) * 0.82 + 0.02), (r, r, r), fur)
        for side in (-1, 1):
            tube([HEAD + V(side * 0.2, -0.5, -0.8), HEAD + V(side * 0.22, -0.58, -1.0)], 0.018, mat("#e8d9b0", 0.8), bezier=False)
            ball(HEAD + V(side * 0.22, -0.59, -1.05), 0.05, fur)
    elif kind == "lua":  # tiara de prata com a lua
        silver, gem = mat("#dfe5f0", 0.16, 1), P.tint(0.08, coat=1)
        line = [on_face(x, 0.4 + 0.09 * (1 - (x / 0.58) ** 2), 0.17)[0] for x in (-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6)]
        tube(line, 0.022, silver)
        top = line[3] + V(0, -0.01, 0.2)
        crescent = [(math.sin(math.radians(a)) * 0.19, math.cos(math.radians(a)) * 0.19) for a in range(50, 311, 13)]
        crescent += [(math.sin(math.radians(a)) * 0.15, 0.055 + math.cos(math.radians(a)) * 0.15) for a in range(300, 59, -13)]
        plate(crescent, 0.04, silver, tuple(top), (-14, 0, 0), 0.008)
        ball(top + V(0, -0.03, 0.05), 0.05, gem)
        for x in (-0.4, -0.2, 0.2, 0.4):
            p = on_face(x, 0.4 + 0.09 * (1 - (x / 0.58) ** 2), 0.18)[0]
            plate(star(0.07 if abs(x) < 0.3 else 0.055, 0.36, 4), 0.02, silver, tuple(p + V(0, -0.01, 0.08)), (-16, 0, x * 60), 0.003)
            ball(p + V(0, -0.02, -0.05), 0.022, gem)
    elif kind == "louros":  # louros do campeão, abertos na frente
        for side in (-1, 1):
            line = [on_face(side * x, 0.38 + 0.12 * (1 - (x / 0.62) ** 2), 0.17)[0] for x in (0.12, 0.3, 0.48, 0.62)]
            tube(line, 0.022, c)
            for i in range(9):
                t = i / 8 * 3
                k = min(2, int(t))
                p = line[k].lerp(line[k + 1], t - k)
                up = 1 if i % 2 else -1
                leaf(p + V(0, -0.02, 0), 0.34 - 0.01 * i, c, (-20, side * (62 + up * 30), side * -30 * i / 8), 0.3)
        ball(on_face(0, 0.48, 0.2)[0], 0.05, mat("#e2382c", 0.1, coat=1))
    elif kind == "gemas":  # diadema alto de cristais
        rim = [on_face(x, 0.4 + 0.1 * (1 - (x / 0.6) ** 2), 0.17)[0] for x in (-0.62, -0.42, -0.21, 0, 0.21, 0.42, 0.62)]
        tube(rim, 0.036, gold)
        gem = P.tint(0.06, coat=1)
        for i, p in enumerate(rim[1:-1]):
            h = (0.24, 0.36, 0.52, 0.36, 0.24)[i]
            lean = (i - 2) * 0.08
            tube([p, p + V(lean * 0.6, 0.02, h * 0.62), p + V(lean, 0.04, h)], [0.055, 0.07, 0.004], gem, bezier=False)
            ball(p + V(0, -0.03, 0.0), 0.04, gold)
        for i in range(4):
            p = rim[i + 1].lerp(rim[i + 2], 0.5)
            tube([p, p + V(0, 0.02, 0.17)], [0.034, 0.004], mat("#ffffff", 0.06, coat=1, glow=0.3), bezier=False)


def ribbon(out, samples):
    """O laço das campanhas de outubro e novembro, para a moldura da foto."""
    for name, color in (("rosa", "#ff6fae"), ("azul", "#2f7fe0")):
        reset()
        silk = mat(color, 0.32, coat=0.8)
        for side in (1, -1):
            points = [V(side * -0.5, 0.05 * side, -1.0), V(side * -0.12, 0.06 * side, -0.2), V(side * 0.36, 0.02 * side, 0.55), V(side * 0.22, 0, 0.98), V(0, 0, 1.06)]
            for k in range(7):  # fita chata: várias linhas lado a lado
                d = (k - 3) * 0.052
                tube([p + V(d * (0.9 if i < 3 else 0.35), -0.02 * side, d * (0.35 if i < 3 else 1.0)) for i, p in enumerate(points)], 0.055, silk)
        area((-3, -6, 5), (0, 0, 0), 3, 520, "#fff3df")
        area((4, -5, 0), (0, 0, 0), 3, 260, "#dfe8ff")
        area((0, 4, 4), (0, 0, 0), 2, 300, "#ffffff")
        camera((0, -20, 0), (0, 0, 0), 270)
        render(f"{out}/laco-{name}.png", 256, 256, samples)


if __name__ == "__main__":
    import sys

    ribbon(sys.argv[1], 40)
