"""Skins de festa no nível das lendárias (ADR-107).

As três de 2027 (`ventos`, do Folclore; `papelao`, do Dia das Crianças; `lanterna`, do Halloween), o acabamento
que as cinco anteriores ganharam (`refine`) e o que flutua em volta de cada uma (`floating`).
Tradição popular com respeito: são guardiões nossos, com elementos da festa; ninguém se fantasia de povo,
de entidade ou de religião. Nada de personagem conhecido.
"""

import math

from base import *  # noqa: F403
from moldes import belt, cape, coat, lapel  # noqa: F401
from carnaval import CORES
from colecoes import V, arc, belly, cuffs, ember_, halo, mirrored, star
from festas import JUNINA, PASTEL, egg, flag, flower, lantern
from herois import GOLD, STEEL, WOOD
from lendas import disc, glow, hoop, spike

NOVAS = ("ventos", "papelao", "lanterna")
ANTIGAS = ("cabra", "natal", "frevo", "toca", "arraial")
KINDS = (*NOVAS, *ANTIGAS)
GIZ = ("#ef4a3c", "#ffb52e", "#37b36a", "#2f8fe8", "#a45fd6", "#ff7ab0")


def leaf(at, size, material, turn=(0, 0, 0), fold=0.35):
    """Folha com nervura: duas metades dobradas."""
    outline = [(0, -0.5), (0.2, -0.28), (0.29, 0.02), (0.18, 0.34), (0, 0.6), (-0.18, 0.34), (-0.29, 0.02), (-0.2, -0.28)]
    plate([(a * size, b * size) for a, b in outline], size * 0.05, material, at, turn, size * 0.02)


def around(a, rx, ry=None, z=0.0):
    a = math.radians(a)
    return V(math.sin(a) * rx, -math.cos(a) * (ry or rx), z)


def pumpkin(at, size, face=True, light=2.6, skin_="#ee7a1a", turn=0.0, stem=True, mouth=True):
    """Abóbora de gomos, com a cara recortada e a luz dentro. `at` é o centro."""
    with Group("abobora") as group:
        peel, green = mat(skin_, 0.42, coat=0.5), mat("#4c6b2a", 0.7)
        for i in range(11):
            a = i / 11 * 2 * math.pi
            ball((math.sin(a) * size * 0.52, -math.cos(a) * size * 0.52, 0), (size * 0.5, size * 0.5, size * 0.78), peel)
        if stem:
            tube([(0, 0, size * 0.68), (size * 0.05, 0, size * 0.95), (size * 0.24, -size * 0.05, size * 1.12)], [size * 0.13, size * 0.1, size * 0.07], green)
            leaf(V(-size * 0.3, -size * 0.25, size * 0.8), size * 0.6, green, (60, 0, 50))
        if face:
            carve(size, light, mouth)
    group.root.location, group.root.rotation_euler = at, (0, 0, math.radians(turn))
    if Group.current:
        group.root.parent = Group.current.root
    return group


def carve(size, light=2.6, mouth=True, reach=1.0):
    """Olhos e sorriso acesos, na frente da casca."""
    fire = mat("#ffb327", 0.4, glow=light)
    y = -size * 0.985 * reach
    for side in (-1, 1):
        mirrored([(a * size, b * size) for a, b in ((0.12, 0.08), (0.46, 0.2), (0.4, 0.42), (0.2, 0.34))], size * 0.09, fire, side, (0, y + size * 0.06, 0), bevel=size * 0.012)
    if mouth:
        teeth = [(-0.56, -0.02), (-0.4, -0.18), (-0.27, -0.1), (-0.13, -0.24), (0, -0.14), (0.13, -0.24), (0.27, -0.1), (0.4, -0.18), (0.56, -0.02), (0.38, -0.4), (0.2, -0.36), (0.06, -0.5), (-0.1, -0.38), (-0.36, -0.42)]
        plate([(a * size, b * size) for a, b in teeth][::-1], size * 0.09, fire, (0, y + size * 0.04, 0), bevel=size * 0.01)


def candle(at, size, tone="#f4ead2"):
    """Vela com a cera escorrida."""
    at = Vector(at)
    wax = mat(tone, 0.4, coat=0.5)
    lathe([(0.004, 0), (size * 0.2, 0), (size * 0.2, size * 0.8), (0.004, size * 0.78)], wax, at)
    for i in range(5):
        p = at + around(i * 72 + 20, size * 0.19, None, size * (0.62 - 0.09 * (i % 3)))
        ball(p, (size * 0.06, size * 0.06, size * 0.2), wax)
    tube([at + V(0, 0, size * 0.84), at + V(size * 0.03, 0, size * 1.02), at + V(0, 0, size * 1.36)], [size * 0.09, size * 0.13, 0.002], mat("#ffb327", 0.4, glow=2.4))


def ghost(at, size, look=1, tone="#eef2ff"):
    """Fantasminha simpático de lençol."""
    at, sheet = Vector(at), mat(tone, 0.6, glow=0.35)
    lathe([(0.004, size * 0.62), (size * 0.26, size * 0.55), (size * 0.38, size * 0.3), (size * 0.37, 0), (size * 0.42, -size * 0.34), (size * 0.3, -size * 0.3), (0.004, -size * 0.2)], sheet, at)
    for i in range(7):
        ball(at + around(i * 51.4, size * 0.34, None, -size * 0.36 - size * 0.06 * (i % 2)), (size * 0.12, size * 0.12, size * 0.14), sheet)
    for side in (-1, 1):
        ball(at + V(side * size * 0.13 + look * size * 0.04, -size * 0.35, size * 0.3), (size * 0.05, size * 0.03, size * 0.08), mat("#1a1626", 0.2, coat=1))
        ball(at + V(side * size * 0.4, -size * 0.12, size * 0.12), (size * 0.12, size * 0.1, size * 0.09), sheet)
        ball(at + V(side * size * 0.23, -size * 0.335, size * 0.18), (size * 0.05, size * 0.02, size * 0.03), mat("#ff9fc0", 0.6))
    ball(at + V(look * size * 0.04, -size * 0.37, size * 0.14), (size * 0.05, size * 0.025, size * 0.055), mat("#1a1626", 0.3))


def paper_plane(at, size, material, turn=(0, 0, 0)):
    with Group("aviao") as group:
        plate([(0, 0.6), (-0.42, -0.4), (-0.06, -0.3)], 0.012 / size, material, (0, 0, 0.06), (90, 0, 0), 0.002)
        plate([(0, 0.6), (0.06, -0.3), (0.42, -0.4)], 0.012 / size, material, (0, 0, 0.06), (90, 0, 0), 0.002)
        plate([(0.6, 0), (-0.3, 0.06), (-0.3, -0.16)], 0.02 / size, material, (0, 0, 0.0), (0, 0, 90), 0.002)
    group.root.location = at
    group.root.rotation_euler = [math.radians(v) for v in turn]
    group.root.scale = (size,) * 3
    if Group.current:
        group.root.parent = Group.current.root


def block(at, size, color, turn=(0, 0, 0), sign="+"):
    """Cubo de brinquedo com os sinais do controle em relevo."""
    with Group("cubo") as group:
        box((0, 0, 0), (1, 1, 1), mat(color, 0.35, coat=0.7), bevel=0.1)
        white = mat("#fff8ea", 0.4, coat=0.5)
        for rot, loc in (((0, 0, 0), (0, -0.51, 0)), ((0, 0, 90), (0.51, 0, 0)), ((90, 0, 0), (0, 0, 0.51))):
            flat_ = rot[0] == 90
            if sign == "+":
                box(loc, (0.56, 0.05, 0.18) if not flat_ and not rot[2] else (0.05, 0.56, 0.18) if rot[2] else (0.56, 0.18, 0.05), white, bevel=0.02)
                box(loc, (0.18, 0.05, 0.56) if not flat_ and not rot[2] else (0.05, 0.18, 0.56) if rot[2] else (0.18, 0.56, 0.05), white, bevel=0.02)
            elif sign == "o":
                ball(loc, (0.26, 0.05, 0.26) if not flat_ and not rot[2] else (0.05, 0.26, 0.26) if rot[2] else (0.26, 0.26, 0.05), white)
            else:
                for a in (45, -45):
                    turn_ = (0, a, 0) if not flat_ and not rot[2] else (a, 0, 0) if rot[2] else (0, 0, a)
                    box(loc, (0.62, 0.05, 0.17) if not flat_ and not rot[2] else (0.05, 0.62, 0.17) if rot[2] else (0.62, 0.17, 0.05), white, turn_, 0.02)
    group.root.location, group.root.scale = at, (size,) * 3
    group.root.rotation_euler = [math.radians(v) for v in turn]
    if Group.current:
        group.root.parent = Group.current.root


def pinwheel(at, size, colors=GIZ, stick=True, turn=0.0):
    at = Vector(at)
    for i in range(4):
        a = math.radians(i * 90 + turn)
        u, v = V(math.sin(a), 0, math.cos(a)), V(math.cos(a), 0, -math.sin(a))
        blade_ = [(0, 0), (0.02, 0.52), (0.34, 0.5), (0.3, 0.2)]
        plate([((u.x * b + v.x * k) * size, (u.z * b + v.z * k) * size) for k, b in blade_], size * 0.03, mat(colors[i % len(colors)], 0.5, coat=0.4), at, bevel=size * 0.01)
    ball(at + V(0, -size * 0.04, 0), size * 0.08, mat("#fff8ea", 0.3, coat=1))
    if stick:
        tube([at + V(0, 0.02, 0), at + V(0, 0.02, -size * 1.5)], size * 0.035, mat("#e9d2a4", 0.6))


def wind(center, turns, r0, r1, z0, z1, material, width=0.05, phase=0.0, squash=0.8, steps=54):
    """Fita de vento que sobe em espiral."""
    points, radii = [], []
    for i in range(steps + 1):
        t = i / steps
        a = phase + t * turns * 2 * math.pi
        r = r0 + (r1 - r0) * t
        points.append(Vector(center) + V(math.sin(a) * r, -math.cos(a) * r * squash, z0 + (z1 - z0) * t))
        radii.append(0.003 + width * math.sin(math.pi * t) ** 0.6)
    tube(points, radii, material, bezier=False)
    return points


# ---------------------------------------------------------------------------
# As três novas
# ---------------------------------------------------------------------------


def outfit(P, kind, pose):
    standing = pose == "pe"
    c, gold = P.tint(0.65), mat(GOLD, 0.22, 1)
    if kind == "ventos":
        bark, moss, deep, lime = mat("#6b4a2f", 0.75), mat("#3f7a45", 0.7), mat("#245a3c", 0.7), mat("#86b84a", 0.65)
        cotton = mat("#f1e4c8", 0.85)
        P.torso(cotton, mat("#4a3a2c", 0.8), bark, pose, 0.0)
        rows = ((1.32, 0.45, 11, 0.32), (1.1, 0.47, 12, 0.34), (0.86, 0.5, 13, 0.38), (0.62, 0.54, 14, 0.4)) if standing else ((1.32, 0.45, 11, 0.32), (1.1, 0.47, 12, 0.34), (0.9, 0.5, 13, 0.32))
        greens = (moss, deep, lime)
        for r, (z, reach, count, size) in enumerate(rows):  # manto de folhas em camadas, de baixo para cima
            for i in range(count):
                a = (i + 0.5 * (r % 2)) / count * 360
                p = around(a, reach, reach * 0.82, z)
                leaf(p, size, greens[(i * 2 + r) % 3], (-14 - r * 3, 180 + 9 * math.sin(i * 2.7), a), 0.3)
        for i in range(21):  # cordão de sementes
            a = -150 + i * 15
            p = around(a, 0.4, 0.4, 1.4 - 0.1 * max(0, math.cos(math.radians(a))))
            ball(p, 0.05, mat(("#c2352b", "#f0b73c", "#2b2430")[i % 3], 0.2, coat=1))
        disc(V(0, -0.47, 1.27), 0.1, gold, 0.03, (84, 0, 0))
        tube([V(math.sin(t * 0.7) * 0.012 * t, -0.5, 1.27 + math.cos(t * 0.7) * 0.012 * t) for t in range(1, 7)] + [V(0.06, -0.5, 1.3)], 0.014, mat("#8ff0de", 0.3, glow=1.4), bezier=False)
        hoop(0.77, 0.3, 0.5, 0.1, c, 0.82)
        for side in (-1, 1):  # faixa que o vento leva
            tube([V(side * 0.42, 0.1, 0.8), V(side * 0.72, 0.28, 0.86), V(side * 0.92, 0.34, 0.68), V(side * 1.16, 0.3, 0.84)], [0.05, 0.075, 0.06, 0.008], c)
            for k in range(3):
                leaf(V(side * (0.46 + k * 0.08), 0.0, 1.44 - k * 0.1), 0.34, greens[k], (-8, side * (112 + k * 14), 0))
        P.sleeves(cotton, pose, 0.135)
        cuffs(P, pose, bark, 0.14, 0.72)
        for elbow, hand in P.hands(pose).values():
            for t in (0.5, 0.86):
                ball(Vector(elbow).lerp(Vector(hand), t) + V(0, -0.13, 0.02), 0.035, mat("#f0b73c", 0.2, coat=1))
        if standing:  # o redemoinho em volta das pernas
            air, pale = mat("#a9efe4", 0.12, coat=1, glow=0.55), mat("#eafffb", 0.2, coat=1, glow=0.7)
            wind((0, 0, 0), 2.4, 0.46, 0.86, 0.06, 0.66, air, 0.055, 0.4)
            wind((0, 0, 0), 2.1, 0.5, 0.95, 0.03, 0.6, pale, 0.03, 2.6)
            wind((0, 0, 0), 1.6, 0.62, 1.05, 0.08, 0.5, air, 0.035, 4.4)
            for i in range(9):
                p = around(i * 40 + 12, 0.72 + 0.12 * (i % 3), None, 0.14 + 0.06 * (i % 4))
                leaf(p, 0.17, greens[i % 3], (40 + i * 23, i * 47, i * 31))
        return None
    if kind == "papelao":
        card, edge, tape = mat("#c99658", 0.9), mat("#a87440", 0.95), mat("#efe2b8", 0.35, coat=0.6)
        shirt, jeans = mat("#ffffff", 0.8), mat("#3a5fa8", 0.8)
        P.torso(shirt, jeans, mat("#e2382c", 0.16, coat=1), pose, 0.0)
        # caixa vestida: quatro lados, com as abas de baixo abertas
        box((0, -0.02, 1.06), (0.98, 0.84, 0.66), card, bevel=0.05)
        for y, turn in ((-0.46, 18), (0.43, -18)):
            box((0, y, 0.68), (0.9, 0.03, 0.2), edge, (turn, 0, 0), 0.01)
        for side in (-1, 1):
            box((side * 0.53, -0.02, 0.68), (0.03, 0.74, 0.2), edge, (0, side * 18, 0), 0.01)
            box((side * 0.34, -0.445, 1.06), (0.1, 0.012, 0.67), tape, bevel=0.003)
            box((side * 0.34, 0.405, 1.06), (0.1, 0.012, 0.67), tape, bevel=0.003)
            ball((side * 0.53, -0.02, 1.3), (0.23, 0.27, 0.13), card)  # ombreira de tampa
            for k in range(3):
                tube(arc((side * 0.55, -0.25, 1.28), 0.07 + k * 0.045, side * -20, side * 100, 7), 0.011, mat(GIZ[k], 0.7), bezier=False)
        for i in range(12):  # papelão ondulado aparecendo na borda
            box((-0.44 + i * 0.08, -0.02, 1.395), (0.03, 0.78, 0.014), edge, bevel=0.002)
        # a estrela desenhada a giz de cera, e o controle em cima
        outline = [(a * 0.24, b * 0.24) for a, b in star(1, 0.45, 5)]
        plate(outline, 0.018, mat(GIZ[1], 0.75), (0, -0.446, 1.08), bevel=0.004)
        tube([V(a * 1.12, -0.462, 1.08 + b * 1.12) for a, b in [*outline, outline[0]]], 0.014, mat(GIZ[0], 0.8), bezier=False)
        for a, b in ((0.11, 0.035), (0.035, 0.11)):
            box((0, -0.462, 1.075), (a, 0.012, b), mat(GIZ[3], 0.7), bevel=0.003)
        for i, (x, z) in enumerate(((-0.36, 0.86), (0.37, 0.88), (-0.38, 1.3), (0.38, 1.31))):
            tube([V(x + math.sin(t * 0.9) * 0.012 * t, -0.455, z + math.cos(t * 0.9) * 0.012 * t) for t in range(8)], 0.009, mat(GIZ[(i + 2) % 6], 0.8), bezier=False)
        if standing:  # capa de cobertor, com remendos
            cape(P.NEUTRAL, 0.86, 1.1, 1.44, 0.46)
            P.dye(P.NEUTRAL)
            for i, (x, z, s) in enumerate(((-0.34, 1.02, 0.2), (0.3, 0.86, 0.24), (0.02, 1.2, 0.18), (-0.1, 0.62, 0.22), (0.42, 1.18, 0.14))):
                plate(star(s * 0.62, 0.45, 5), 0.02, mat(("#ffe07a", "#ffffff")[i % 2], 0.7), (x, 0.52 + (1.45 - z) * 0.24, z), (12, i * 17, 0), 0.004)
        for side in (-1, 1):  # nó da capa
            tube([V(side * 0.44, 0.1, 1.46), V(side * 0.24, -0.34, 1.47), V(side * 0.05, -0.42, 1.44)], [0.07, 0.065, 0.05], c)
            tube([V(0, -0.46, 1.43), V(side * 0.13, -0.5, 1.36), V(side * 0.17, -0.5, 1.25)], [0.05, 0.055, 0.02], c)
        ball((0, -0.46, 1.44), 0.07, c)
        P.sleeves(shirt, pose, 0.135)
        for elbow, hand in P.hands(pose).values():  # rolos de papelão nos braços
            elbow, hand = Vector(elbow), Vector(hand)
            turn = [math.degrees(v) for v in (hand - elbow).normalized().to_track_quat("Z", "Y").to_euler()]
            lathe([(0.1, -0.15), (0.165, -0.15), (0.165, 0.1), (0.1, 0.1)], card, elbow.lerp(hand, 0.58), turn, subsurf=0)
            for k, t in enumerate((0.42, 0.72)):
                lathe([(0.1, -0.022), (0.172, -0.022), (0.172, 0.022), (0.1, 0.022)], mat(GIZ[k * 3], 0.6), elbow.lerp(hand, t), turn, subsurf=0)
        if standing:
            for side in (-1, 1):  # joelheiras de tampinha
                disc(V(side * 0.2, -0.2, 0.5), 0.105, mat(GIZ[2 if side < 0 else 1], 0.3, coat=0.8), 0.05)
        return None
    # lanterna
    night, vine, bone = mat("#1f1a2b", 0.7), mat("#4c6b2a", 0.7), mat("#e9dcc0", 0.6)
    P.torso(night, mat("#2a2236", 0.75), mat("#17131f", 0.25, coat=0.9), pose, 0.0)
    coat(P, c, pose, mat("#e8902a", 0.35, 0.6), 0.36)
    if standing:  # capa rasgada, com o forro em brasa
        for i in range(13):
            a = 78 + i * 17
            p = around(a, 0.6, 0.52, 0.52)
            q = around(a, 0.74, 0.64, 0.16 + 0.12 * (i % 3))
            tube([around(a, 0.5, 0.46, 0.95), p, q], [0.1, 0.13, 0.008], c)
    for side in (-1, 1):  # gola alta em ponta
        mirrored([(0.1, 1.36), (0.38, 1.36), (0.62, 1.72), (0.42, 1.74), (0.2, 1.54)], 0.05, c, side, (0, -0.06, 0), (0, 0, side * -24))
        mirrored([(0.16, 1.4), (0.34, 1.4), (0.52, 1.66), (0.4, 1.67), (0.23, 1.53)], 0.02, mat("#e8902a", 0.5), side, (0, -0.1, 0), (0, 0, side * -24))
        with Group("ombro") as shoulder:  # meia abóbora de ombreira
            pumpkin((0, 0, 0), 0.2, True, 1.8, stem=False)
        shoulder.root.location = (side * 0.52, -0.08, 1.4)
        shoulder.root.rotation_euler = (0, 0, math.radians(side * 26))
        shoulder.root.parent = Group.current.root
        tube([V(side * 0.36, -0.2, 1.46), V(side * 0.5, -0.2, 1.24), V(side * 0.4, -0.33, 1.08), V(side * 0.46, -0.3, 0.86)], [0.02, 0.022, 0.018, 0.006], vine)
        for k, z in enumerate((1.2, 1.02, 0.88)):
            leaf(V(side * (0.47 - 0.04 * k), -0.34, z), 0.13, vine, (-20, side * (60 + k * 40), side * 20))
    for i, z in enumerate((1.26, 1.1, 0.94)):  # fechos de osso
        tube([belly(-0.13, z, 0.03), belly(0.13, z, 0.03)], 0.024, bone, bezier=False)
        for side in (-1, 1):
            for dz in (-0.022, 0.022):
                ball(belly(side * 0.14, z + dz, 0.035), 0.03, bone)
    belt("#3a241c", "#e8902a", 0.79)
    for i, a in enumerate((-58, -34, 34, 58)):  # velinhas no cinto
        candle(around(a, 0.5, 0.43, 0.56), 0.17, ("#f4ead2", "#c9b3e8")[i % 2])
    P.sleeves(c, pose, 0.15)
    cuffs(P, pose, mat("#e8902a", 0.4, 0.5), 0.155, 0.72)
    return mat("#2a2236", 0.55)


def weapon(P, kind):
    left, right = (Vector(P.hands("pe")[side][1]) for side in (-1, 1))
    x, y, _ = left
    wood = mat(WOOD, 0.55, coat=0.3)
    if kind == "ventos":  # galho torcido que segura um ciclone; na outra mão, a garrafa
        tube([(x + 0.05, y, 0.06), (x - 0.04, y, 0.6), (x + 0.03, y, 1.2), (x - 0.03, y, 1.8)], [0.035, 0.045, 0.045, 0.055], wood)
        for side in (-1, 1):
            tube([(x - 0.03, y, 1.76), (x + side * 0.24, y, 1.98), (x + side * 0.27, y, 2.3), (x + side * 0.08, y, 2.5)], [0.05, 0.05, 0.04, 0.012], wood)
        air = mat("#a9efe4", 0.12, coat=1, glow=0.7)
        wind((x, y, 0), 3.4, 0.03, 0.2, 1.94, 2.42, air, 0.035, 0.0, 1.0, 60)
        ball((x, y, 2.2), 0.06, glow("#8ff0de", 3))
        for i, (dx, z) in enumerate(((0.1, 1.5), (-0.12, 1.3), (0.1, 0.9))):
            leaf(V(x + dx, y - 0.05, z), 0.18, mat("#86b84a", 0.65), (0, 60 - i * 80, 20))
        glass = mat("#bfeee6", 0.05, coat=1, glow=0.18)
        spot = right + V(0.03, -0.14, 0.02)
        lathe([(0.004, 0), (0.15, 0), (0.17, 0.06), (0.17, 0.26), (0.13, 0.36), (0.06, 0.42), (0.06, 0.52), (0.075, 0.54), (0.004, 0.54)], glass, spot)
        lathe([(0.004, 0.52), (0.058, 0.52), (0.07, 0.64), (0.004, 0.64)], mat("#b9814a", 0.9), spot)
        wind(spot + V(0, -0.03, 0), 2.6, 0.03, 0.185, 0.03, 0.33, mat("#ffffff", 0.3, glow=1.2), 0.026, 0.0, 1.0, 50)
        hoop(0.42, 0.05, 0.08, 0.03, P.tint(0.6), 1.0, spot)
        return
    if kind == "papelao":  # lápis gigante e escudo de tampa
        h0, h1 = 0.28, 2.05
        paints = (mat("#ffc02e", 0.35, coat=0.7), mat("#eba51c", 0.35, coat=0.7))
        for i in range(6):
            a = i * 60 + 30
            tube([V(x, y, h0) + around(a, 0.062), V(x, y, h1) + around(a, 0.062)], 0.05, paints[i % 2], bezier=False)
        lathe([(0.004, h1), (0.118, h1 - 0.02), (0.04, h1 + 0.28), (0.004, h1 + 0.29)], mat("#f0cf9c", 0.7), (x, y, 0), subsurf=0)
        lathe([(0.004, h1 + 0.2), (0.058, h1 + 0.2), (0.004, h1 + 0.38)], P.tint(0.4), (x, y, 0), subsurf=0)
        lathe([(0.004, h0 - 0.1), (0.118, h0 - 0.1), (0.118, h0 + 0.05), (0.004, h0 + 0.05)], mat("#c9ced8", 0.25, 1), (x, y, 0), subsurf=0)
        lathe([(0.004, h0 - 0.24), (0.09, h0 - 0.24), (0.112, h0 - 0.18), (0.112, h0 - 0.08), (0.004, h0 - 0.08)], mat("#ff8fa8", 0.7), (x, y, 0))
        spot, turn = right + V(0.12, -0.2, 0.06), (90, 0, 14)
        for r, m, d in ((0.45, mat("#a87440", 0.95), 0.0), (0.42, mat("#c99658", 0.9), -0.025)):
            disc(spot + V(0, d, 0), r, m, 0.045, turn)
        q = spot + V(-0.01, -0.06, 0)
        disc(q, 0.17, mat(GIZ[1], 0.75), 0.014, turn)
        for i in range(10):  # sol desenhado, com cara contente
            a = i * math.pi / 5
            d = V(math.sin(a) * 0.97, math.sin(a) * 0.24, math.cos(a))
            tube([q + d * 0.21, q + d * (0.33 if i % 2 else 0.28)], 0.02, mat(GIZ[0 if i % 2 else 1], 0.8), bezier=False)
        for side in (-1, 1):
            ball(q + V(side * 0.06, side * 0.015 - 0.02, 0.035), 0.021, mat("#2b2430", 0.4))
        tube([q + V(a * 0.97, a * 0.24 - 0.02, b) for a, b in ((-0.08, -0.03), (-0.04, -0.075), (0.04, -0.075), (0.08, -0.03))], 0.012, mat("#2b2430", 0.5))
        for a in (30, 150, 270):
            p = spot + V(math.sin(math.radians(a)) * 0.38, math.sin(math.radians(a)) * 0.095 - 0.055, math.cos(math.radians(a)) * 0.38)
            box(p, (0.2, 0.012, 0.065), mat("#efe2b8", 0.35, coat=0.6), (0, a + 90, 14), 0.003)
        return
    # cajado com a abóbora acesa, e um fogo-fátuo na palma
    dark = mat("#3a2a22", 0.7)
    tube([(x + 0.04, y, 0.05), (x - 0.03, y, 0.7), (x + 0.03, y, 1.4), (x, y, 2.05), (x - 0.06, y, 2.36), (x - 0.28, y, 2.48), (x - 0.44, y, 2.32)], [0.035, 0.045, 0.045, 0.05, 0.05, 0.045, 0.02], dark)
    for z, side in ((0.95, 1), (1.62, -1)):
        tube([(x, y, z), (x + side * 0.12, y, z + 0.1), (x + side * 0.15, y - 0.02, z + 0.22)], [0.03, 0.022, 0.006], dark)
    tube([(x - 0.43, y, 2.34), (x - 0.43, y, 2.16)], 0.012, mat(STEEL, 0.3, 1), bezier=False)
    pumpkin((x - 0.43, y - 0.02, 1.92), 0.2, True, 3.2)
    tube([V(x + math.sin(t * 0.9) * 0.058, y - math.cos(t * 0.9) * 0.058, 1.0 + t * 0.075) for t in range(15)], 0.014, mat("#4c6b2a", 0.7), bezier=False)
    spot = right + V(0.03, -0.13, 0.16)
    for tone, w, h, dy in (("#7a3fe0", 0.15, 0.5, 0.0), ("#a86bff", 0.105, 0.38, -0.05), ("#d9c2ff", 0.06, 0.24, -0.09)):
        tube([spot + V(0, dy, 0), spot + V(0.03, dy, h * 0.42), spot + V(-0.03, dy, h * 0.75), spot + V(0.02, dy, h)], [w * 0.7, w, w * 0.5, 0.003], mat(tone, 0.4, glow=0.8))


def headwear(P, kind):
    HEAD, c = P.HEAD, P.tint(0.7)
    if kind == "ventos":  # gorro comprido que o vento levanta
        shell(HEAD, 0.81, lambda x, y, z: z - 0.33 + 0.12 * y, c, 0.08, (1.02, 0.98, 1.0))
        tail = [V(-0.04, 0.16, 2.78), V(0.24, 0.24, 2.98), V(0.6, 0.26, 3.02), V(0.92, 0.2, 2.86), V(1.2, 0.14, 2.92)]
        tube(tail, [0.52, 0.36, 0.22, 0.14, 0.05], c)
        for k in range(3):  # faixas tecidas
            tube([HEAD + V(math.sin(i * 0.262) * 0.92 * math.cos(e), -math.cos(i * 0.262) * 0.885 * math.cos(e), math.sin(e) * 0.905) for i in range(25) for e in [math.radians(34 + k * 11)]], 0.022, mat(("#f0b73c", "#f1e4c8", "#245a3c")[k], 0.8), bezier=False)
        for i in range(30):  # barra trançada de palha
            a = i / 30 * 2 * math.pi
            ball((math.sin(a) * 0.79, -math.cos(a) * 0.75, 2.42 + 0.03 * math.cos(a)), (0.09, 0.07, 0.07), mat(("#e8bd62", "#c4923c")[i % 2], 0.85), (0, 24, math.degrees(a)))
        greens = [mat(k, 0.65) for k in ("#86b84a", "#3f7a45", "#245a3c")]
        for i, (x, turn, s) in enumerate(((-0.52, -40, 0.42), (-0.4, -8, 0.46), (-0.62, -72, 0.34))):
            spot, _ = on_face(x, 0.36, 0.16)
            leaf(spot + V(0, 0, 0.1), s, greens[i], (-20, turn, -26))
        spot, _ = on_face(-0.42, 0.3, 0.2)
        for i in range(3):
            ball(spot + V(0.07 * (i - 1), -0.02, 0.05 * (i % 2)), 0.06, mat("#f0b73c" if i % 2 else "#c2352b", 0.2, coat=1))
        for i, turn in enumerate((40, 90, 140)):  # a ponta termina em folhas
            leaf(V(1.26, 0.12, 2.93 + 0.07 * (1 - i)), 0.3, greens[i], (0, turn, 0))
        for i in range(3):
            ball(tail[3] + V(0.1 + 0.02 * i, -0.13, 0.03 * (i - 1)), 0.035, mat("#f0b73c", 0.2, coat=1))
        return
    if kind == "papelao":  # elmo de caixa, com penacho de tiras de papel
        card, edge, tape = mat("#c99658", 0.9), mat("#a87440", 0.95), mat("#efe2b8", 0.35, coat=0.6)
        shell(HEAD, 0.8, lambda x, y, z: max(z - 0.34, min(y - 0.02, z + 0.4)), card, 0.07, (1.04, 1.0, 1.0))
        tube([on_face(x, 0.3, 0.13)[0] for x in (-0.68, -0.34, 0, 0.34, 0.68)], 0.055, edge)
        for i, x in enumerate((-0.48, -0.24, 0.0, 0.24, 0.48)):  # coroa de papel recortado
            spot, _ = on_face(x, 0.42, 0.16)
            h = 0.4 - abs(x) * 0.3
            plate([(-0.13, -0.05), (0.13, -0.05), (0.12, h * 0.5), (0, h), (-0.12, h * 0.5)], 0.03, mat("#ffc02e", 0.55), spot, (-16, 0, x * 55), 0.008)
            ball(spot + V(x * 0.05, -0.05, h * 0.36), 0.045, mat(GIZ[(i * 2) % 6], 0.4, coat=0.6))
        for side in (-1, 1):
            disc(HEAD + V(side * 0.84, -0.02, 0.0), 0.17, mat(GIZ[0], 0.35, coat=0.7), 0.05, (0, 90, 0))
            disc(HEAD + V(side * 0.885, -0.02, 0.0), 0.08, mat("#fff8ea", 0.4), 0.02, (0, 90, 0))
        tube([HEAD + V(0, math.sin(e) * 0.875, math.cos(e) * 0.875) for e in [math.radians(k * 11) for k in range(0, 11)]], 0.028, tape, bezier=False)
        for x0 in (-0.05, 0.05):
            tube([HEAD + V(x0, math.sin(e) * 0.873, math.cos(e) * 0.873) for e in [math.radians(k * 11) for k in range(0, 11)]], 0.028, tape, bezier=False)
        for n, (lon, lat, s) in enumerate(((128, 12, 0.19), (-130, 20, 0.16), (156, -12, 0.12), (-158, -8, 0.13), (110, 44, 0.12))):  # desenhos de giz atrás
            lon, lat = math.radians(lon), math.radians(lat)
            out = V(math.sin(lon) * math.cos(lat), -math.cos(lon) * math.cos(lat), math.sin(lat))
            u = V(math.cos(lon), math.sin(lon), 0)
            v = out.cross(u) * -1
            shape = [*star(s, 0.45, 5), star(s, 0.45, 5)[0]] if n % 2 == 0 else [(math.sin(t * 0.7) * s * t / 14, math.cos(t * 0.7) * s * t / 14) for t in range(15)]
            tube([HEAD + V((out * 0.885).x * 1.04, (out * 0.885).y, (out * 0.885).z) + u * a + v * b - out * (a * a + b * b) * 0.55 for a, b in shape], 0.017, mat(GIZ[n], 0.8), bezier=False)
        for i in range(9):  # penacho
            a = -52 + i * 13
            d = V(math.sin(math.radians(a)), 0, math.cos(math.radians(a)))
            p = V(0, 0.24, 2.84)
            tube([p, p + d * 0.32 + V(0, 0.06, 0), p + d * 0.56 + V(d.x * 0.12, 0.2, -0.05)], [0.05, 0.07, 0.03], mat(GIZ[i % 6], 0.6))
        return
    # capuz de abóbora aberto no rosto, com dentes recortados e chama na testa
    peel, vine, ember = mat("#ee7a1a", 0.42, coat=0.6), mat("#4c6b2a", 0.7), mat("#ffb327", 0.4, glow=2.2)
    shell(HEAD + V(0, 0.03, 0.02), 0.83, lambda x, y, z: max(y + 0.2, abs(x) - 0.68, z - 0.44, -0.72 - z), peel, 0.08, (1.06, 1.02, 1.0))
    for i in range(12):  # gomos
        a = math.radians(i * 30 + 15)
        side = V(math.sin(a), -math.cos(a), 0)
        if math.cos(a) > 0.6:
            line = [HEAD + V(0, 0.03, 0.02) + V(side.x * 0.92 * math.cos(e) * 0.96, side.y * 0.92 * math.cos(e) * 0.93, math.sin(e) * 0.9) for e in [math.radians(k) for k in (36, 50, 66, 80)]]
        else:
            line = [HEAD + V(0, 0.03, 0.02) + V(side.x * 0.93 * math.cos(e) * 0.97, side.y * 0.93 * math.cos(e) * 0.93, math.sin(e) * 0.9) for e in [math.radians(k) for k in (-38, -10, 20, 50, 80)]]
        tube(line, [0.09, 0.15, 0.17, 0.15, 0.08][: len(line)], peel)
    for i in range(9):  # dentes na beirada de cima
        x = -0.56 + i * 0.14
        spot, _ = on_face(x, 0.46 - 0.2 * x * x, 0.17)
        spike(spot, spot + V(0, 0.0, -0.17 if i % 2 else -0.1), 0.055, peel)
    for side in (-1, 1):  # olhos acesos da abóbora, acima da testa
        plate([(side * a, b) for a, b in ((0.1, 0.0), (0.4, 0.1), (0.32, 0.27), (0.16, 0.2))][:: 1 if side < 0 else -1], 0.05, ember, (0, -0.76, 2.62), (-26, 0, side * 8), 0.01)
    tube([(0, 0.05, 2.9), (0.04, 0.08, 3.14), (0.2, 0.06, 3.32), (0.36, 0.0, 3.3)], [0.17, 0.12, 0.1, 0.07], vine)
    for a, s in ((-60, 0.4), (30, 0.36), (150, 0.4)):
        leaf(around(a, 0.24, None, 2.95), s, vine, (70, 0, a))
    tube([(-0.12, -0.1, 2.96), (-0.34, -0.3, 3.0), (-0.42, -0.3, 2.86), (-0.56, -0.34, 2.92), (-0.6, -0.34, 2.8)], [0.03, 0.026, 0.022, 0.018, 0.006], vine)


# ---------------------------------------------------------------------------
# Acabamento das cinco anteriores: costas e detalhes que faltavam
# ---------------------------------------------------------------------------


def refine(P, kind, pose):
    if pose != "pe":
        return
    c, gold = P.tint(0.6), mat(GOLD, 0.22, 1)
    if kind == "cabra":  # manto imperial com nuvens douradas
        cape(P.NEUTRAL, 0.82, 1.12, 1.44, 0.42)
        P.dye(P.NEUTRAL)
        disc(V(0, 0.56, 1.02), 0.24, gold, 0.02)
        halo((0, 0.585, 1.02), 0.17, mat("#8a1712", 0.4), 0.018)
        for x, z, s in ((-0.4, 0.62, 0.1), (0.38, 0.58, 0.11), (0.0, 0.44, 0.1), (-0.5, 1.0, 0.07), (0.5, 0.96, 0.07)):
            for dx, r in ((-1, 0.7), (0, 1), (1, 0.7)):
                ball((x + dx * s * 0.9, 0.52 + (1.44 - z) * 0.24, z), (s * r, 0.03, s * r * 0.8), gold)
        for side in (-1, 1):  # ombreiras de lã com borlas
            for i in range(6):
                ball((side * (0.42 + 0.045 * i), 0.02 * math.sin(i * 2), 1.45 - 0.035 * i), 0.12, mat("#fffaf2", 0.95))
            tube([V(side * 0.6, -0.2, 1.3), V(side * 0.63, -0.24, 1.12)], [0.03, 0.045], gold)
    elif kind == "natal":  # capa com barra de pelo e a estrela nas costas
        cape(P.NEUTRAL, 0.84, 1.12, 1.44, 0.42)
        P.dye(P.NEUTRAL)
        fur = mat("#fffaf2", 0.95)
        for i in range(17):
            x = -0.86 + i * 1.72 / 16
            ball((x, 0.62 + 0.05 * math.sin(i * 1.7), 0.34 + 0.03 * math.sin(i * 2.3)), 0.085, fur)
        plate(star(0.27, 0.46, 5), 0.04, gold, (0, 0.56, 1.02), (13, 0, 0), 0.012)
        for i in range(8):
            a = i * 45 + 22
            p = V(math.sin(math.radians(a)) * 0.38, 0.565 + math.cos(math.radians(a)) * -0.08, 1.02 + math.cos(math.radians(a)) * 0.34)
            ball(p, 0.032, mat(GIZ[i % 6], 0.15, coat=1, glow=0.9))
    elif kind == "frevo":  # leque de fitas nas costas
        for i in range(11):
            a = -100 + i * 20
            d = V(math.sin(math.radians(a)), 0, math.cos(math.radians(a)))
            p = V(0, 0.4, 1.2)
            tube([p, p + d * 0.42 + V(0, 0.1, 0), p + d * 0.82 + V(0, 0.16, -0.05), p + d * 1.02 + V(d.x * 0.08, 0.12, -0.16)], [0.05, 0.085, 0.07, 0.01], mat(CORES[i % len(CORES)], 0.4, coat=0.5))
        ball((0, 0.44, 1.2), 0.13, gold)
        for side in (-1, 1):
            for i in range(5):
                ball((side * (0.3 + 0.07 * i), -0.36 + 0.05 * i, 1.44 - 0.03 * i), 0.045, mat(CORES[i % len(CORES)], 0.2, coat=1))
    elif kind == "toca":  # capa de primavera
        cape(P.NEUTRAL, 0.72, 0.86, 1.42, 0.42)
        P.dye(P.NEUTRAL)
        for i in range(13):
            x = -0.66 + i * 1.32 / 12
            flower(x, 0.62 + 0.05 * math.cos(i), 0.6 + 0.03 * math.sin(i * 2), 0.1, PASTEL[i % 6], (0, 1, 0.1))
        for x, z, k in ((-0.24, 1.0, 0), (0.24, 1.02, 1), (0, 0.84, 2)):
            flower(x, 0.56, z, 0.13, ("#ffffff", "#ffe07a", "#ff9fc0")[k], (0, 1, 0.1))
        for i in range(9):  # colar de flores
            p = around(-88 + i * 22, 0.44, 0.44, 1.35)
            flower(p.x, p.y, p.z - 0.04 * math.cos(math.radians(-88 + i * 22)), 0.075, PASTEL[(i * 2) % 6], (p.x, p.y, 0.2))
    elif kind == "arraial":  # manto de bandeirinhas
        for r, (z, reach, count) in enumerate(((1.36, 0.47, 9), (1.12, 0.5, 9), (0.88, 0.54, 11))):
            for i in range(count):
                a = 92 + (i + 0.5) * 176 / count
                p = around(a, reach, reach * 0.88, z)
                flag_at(p, 0.23, mat(JUNINA[(i + r * 2) % 6], 0.75), a)
            tube([around(88 + k * 9.2, reach + 0.012, (reach + 0.012) * 0.88, z + 0.01) for k in range(21)], 0.016, mat("#f4ead2", 0.8), bezier=False)


def flag_at(at, size, material, turn):
    """Bandeirinha virada para fora, na direção `turn`."""
    s = size
    plate([(-0.5 * s, 0), (0.5 * s, 0), (0.5 * s, -1.25 * s), (0, -0.85 * s), (-0.5 * s, -1.25 * s)][::-1], 0.014, material, at, (-8, 0, turn), 0.004)


# ---------------------------------------------------------------------------
# O que flutua. Fica atrás do corpo; o app gira ou balança.
# ---------------------------------------------------------------------------


def ringed(count, r, z=1.7, depth=0.55):
    for i in range(count):
        a = i / count * 2 * math.pi
        yield i, a, V(math.sin(a) * r, depth, z + math.cos(a) * r)


def floating(P, kind):
    gold = mat(GOLD, 0.22, 1)
    if kind == "ventos":  # a cobra de fogo da mata, em espiral de vento
        scale_, flame, core = mat("#ffb327", 0.25, coat=1, glow=0.75), ember_("#ff5a10"), mat("#ffe79a", 0.3, glow=1.1)
        body = [V(math.cos(t * 0.33 + 0.5) * (1.2 - 0.004 * t), 0.62 + math.sin(t * 0.33 + 0.5) * 0.3, 0.42 + t * 0.052) for t in range(46)]
        tube(body, [0.006 + 0.125 * min(1, i / 12) * (1 if i < 40 else 0.92) for i in range(46)], scale_, bezier=False)
        for i in range(5, 45, 2):  # crista em chamas
            p = body[i]
            spike(p + V(0, 0, 0.06), p + V(0.03 * math.sin(i), 0, 0.2 + 0.07 * math.sin(i * 1.3)), 0.055, flame)
        for i in range(8, 45, 3):
            ball(body[i] + V(0, -0.1, 0), (0.05, 0.04, 0.05), core)
        head_ = body[-1] + V(0.0, -0.06, 0.1)
        ball(head_, (0.2, 0.22, 0.16), scale_)
        ball(head_ + V(0.02, -0.18, -0.04), (0.13, 0.13, 0.09), scale_)
        for side in (-1, 1):
            ball(head_ + V(side * 0.09, -0.17, 0.07), (0.06, 0.05, 0.065), mat("#5fd8ff", 0.1, coat=1, glow=2.2))
            ball(head_ + V(side * 0.09, -0.215, 0.07), (0.016, 0.012, 0.045), mat("#101826", 0.2))
            tube([head_ + V(side * 0.1, 0.05, 0.12), head_ + V(side * 0.2, 0.12, 0.32), head_ + V(side * 0.16, 0.14, 0.46)], [0.06, 0.05, 0.004], flame)
        air = mat("#a9efe4", 0.12, coat=1, glow=0.5)
        wind((0, 0.6, 0), 1.7, 1.05, 1.34, 0.3, 3.2, air, 0.035, 2.2, 0.35)
        for i in range(8):
            leaf(V(math.sin(i * 0.8) * 1.3, 0.5, 0.5 + i * 0.36), 0.2, mat(("#86b84a", "#3f7a45")[i % 2], 0.65), (i * 40, i * 61, i * 20))
    elif kind == "papelao":  # brinquedos em órbita
        white = mat("#fff8ea", 0.6)
        for i, a, p in ringed(10, 1.24):
            if i % 5 == 0:
                paper_plane(p, 0.42, white if i else mat("#8fd3ff", 0.6), (24, 18 - 40 * (i > 0), 120 + i * 50))
            elif i % 5 == 1:
                block(p, 0.25, GIZ[i % 6], (24, 18, 30), "+")
            elif i % 5 == 2:
                pinwheel(p, 0.42, GIZ, False, i * 23)
            elif i % 5 == 3:
                block(p, 0.22, GIZ[(i + 2) % 6], (-20, 32, -28), "o" if i > 5 else "x")
            else:
                ball(p, 0.15, mat("#ffffff", 0.2, coat=1))
                for k in range(4):
                    tube([p + V(math.sin(t) * 0.152 * math.cos(k * 0.8), -abs(math.cos(t)) * 0.13 - 0.02, math.sin(t) * 0.152 * math.sin(k * 0.8)) for t in [math.radians(-80 + 20 * j) for j in range(9)]], 0.028, mat(GIZ[k], 0.25, coat=1), bezier=False)
        for i, a, p in ringed(30, 1.24 + 0.02, depth=0.72):
            box(p, (0.055, 0.02, 0.055), mat(GIZ[i % 6], 0.6), (0, i * 37, 0), 0.006)
    elif kind == "lanterna":  # fantasminhas, velas e morcegos
        moon = mat("#ffd58a", 0.5, glow=0.8)
        for i, a, p in ringed(9, 1.26, 1.75):
            if i % 3 == 0:
                ghost(p, 0.42, -1 if p.x > 0 else 1)
            elif i % 3 == 1:
                candle(p - V(0, 0, 0.12), 0.26, ("#f4ead2", "#c9b3e8")[i % 2])
            else:
                bat(p, 0.26, mat("#3b2a4f", 0.6))
        for i, a, p in ringed(24, 1.02, 1.75, 0.8):
            ball(p, 0.022 + 0.012 * (i % 3), moon)
    elif kind == "cabra":  # portal da lua, com lanternas e nuvens
        halo((0, 0.62, 1.75), 1.18, gold, 0.036)
        halo((0, 0.64, 1.75), 1.02, mat("#c8231c", 0.4, coat=0.6), 0.024)
        for i, a, p in ringed(8, 1.18, 1.75, 0.6):
            if i % 2:
                lantern(p.x, p.y, p.z + 0.17, 0.34, "#e2322a", 0.4)
            else:
                for dx, s in ((-0.13, 0.08), (0, 0.12), (0.13, 0.08)):
                    ball(p + V(dx, 0, 0), (s, 0.04, s * 0.8), gold)
    elif kind == "natal":  # floco dourado com luzes na ponta
        ice, spot = mat("#e8f6ff", 0.12, coat=1, glow=0.6), V(0, 0.64, 1.75)
        for i in range(6):
            d = V(math.sin(i * math.pi / 3), 0, math.cos(i * math.pi / 3))
            tube([spot + d * 0.62, spot + d * 1.3], [0.03, 0.022], ice, bezier=False)
            for h in (0.86, 1.06):
                for turn in (-1, 1):
                    q = V(math.sin(i * math.pi / 3 + turn * 0.7), 0, math.cos(i * math.pi / 3 + turn * 0.7))
                    tube([spot + d * h, spot + d * h + q * 0.24], [0.022, 0.012], ice, bezier=False)
            plate(star(0.12, 0.45, 5), 0.03, gold, spot + d * 1.33, (0, i * 60, 0), 0.006)
            e = V(math.sin((i + 0.5) * math.pi / 3), 0, math.cos((i + 0.5) * math.pi / 3))
            ball(spot + e * 1.18, 0.07, mat(GIZ[i], 0.12, coat=1, glow=1.3))
        halo(spot, 0.92, gold, 0.016)
    elif kind == "frevo":  # a sombrinha gigante, girando como um sol
        spot = V(0, 0.95, 1.75)
        for i in range(8):
            a0, a1 = math.radians(i * 45), math.radians(i * 45 + 45)
            paint = mat(CORES[i % len(CORES)], 0.4, coat=0.5)
            rim = [(a0 + (a1 - a0) * k / 6, r) for k, r in enumerate((1.36, 1.27, 1.22, 1.2, 1.22, 1.27, 1.36))]
            inner = [(a0 + (a1 - a0) * k / 6, 0.84) for k in range(7)]
            points = [(math.sin(a) * r, math.cos(a) * r) for a, r in rim + inner[::-1]]
            plate(points, 0.03, paint, spot, bevel=0.006)
            tip = V(math.sin(a0), 0, math.cos(a0))
            tube([spot + tip * 0.8 + V(0, -0.03, 0), spot + tip * 1.38 + V(0, -0.03, 0)], 0.018, gold, bezier=False)
            ball(spot + tip * 1.42, 0.05, gold)
        halo(spot + V(0, -0.03, 0), 0.98, mat("#fff8ea", 0.5), 0.02)
    elif kind == "toca":  # grinalda de flores, ovos e borboletas
        vine = mat("#6fbf5a", 0.7)
        halo((0, 0.64, 1.75), 1.2, vine, 0.034)
        for i, a, p in ringed(16, 1.2, 1.75, 0.6):
            if i % 4 == 0:
                egg(p.x, p.y, p.z - 0.2, 0.3, PASTEL[(i // 4) % 6], (PASTEL[(i // 4 + 2) % 6], "#ffffff"), (i // 4) % 3)
            elif i % 4 == 2:
                for side in (-1, 1):
                    ball(p + V(side * 0.09, 0, 0.05), (0.1, 0.02, 0.1), mat(PASTEL[(i + 1) % 6], 0.5, glow=0.3))
                    ball(p + V(side * 0.07, 0, -0.07), (0.07, 0.02, 0.07), mat(PASTEL[(i + 3) % 6], 0.5, glow=0.3))
                tube([p + V(0, -0.02, 0.1), p + V(0, -0.02, -0.1)], 0.018, mat("#5a3a4a", 0.6))
            else:
                flower(p.x, p.y, p.z, 0.15, PASTEL[(i // 2) % 6], (0, -1, 0.1))
        for i in range(32):
            p = V(math.sin(i * 0.196) * 1.2, 0.62, 1.75 + math.cos(i * 0.196) * 1.2)
            leaf(p, 0.16, vine, (0, i * 11.25 + (60 if i % 2 else 120), 0))
    elif kind == "arraial":  # roda de bandeirinhas e lanternas, com fagulhas
        cord = mat("#f4ead2", 0.8)
        halo((0, 0.64, 1.75), 1.2, cord, 0.016)
        for i, a, p in ringed(20, 1.2, 1.75, 0.6):
            if i % 5 == 0:
                lantern(p.x, p.y, p.z + 0.14, 0.34, JUNINA[(i // 5) % 6], 0.45)
            else:
                flag(p.x, p.y, p.z, 0.2, mat(JUNINA[i % 6], 0.7), 0)
        for i in range(18):
            q = V(math.sin(i * 1.9) * (0.92 + 0.12 * (i % 3)), 0.7, 0.6 + (i * 0.47) % 2.5)
            spike(q, q + V(0.02, 0, 0.13), 0.03, ember_("#ff9a14" if i % 2 else "#ff5a10"))


def bat(at, size, material):
    outline = [(0, 0.12), (0.12, 0.2), (0.3, 0.42), (0.62, 0.4), (1, 0.1), (0.72, 0.08), (0.55, -0.12), (0.34, 0.02), (0.16, -0.24), (0, -0.12)]
    for side in (-1, 1):
        mirrored([(u * size, v * size) for u, v in outline], 0.02, material, side, at, (0, 0, side * 18), 0.004)
        ball(Vector(at) + V(side * size * 0.07, -0.05, size * 0.1), size * 0.05, mat("#ffb327", 0.3, glow=2.4))
    ball(at, (size * 0.17, 0.05, size * 0.2), material)
