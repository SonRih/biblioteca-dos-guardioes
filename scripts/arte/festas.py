"""Páscoa e Festa Junina (ADR-100): skins, banners e decorações da sala.

Uso: python scripts/arte/festas.py <pasta> [amostras] [banner-pascoa] [sala-pascoa] [banner-arraial] [sala-arraial]
As skins entram em `skins.py` (`toca` e `arraial`). Arte própria. A Páscoa é a do coelho e dos ovos, sem
símbolo religioso; o arraial tem lanternas penduradas, nunca balão solto, que é perigoso e proibido.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403
from moldes import belt, cape  # noqa: F401

GOLD = "#e0a83c"
PASTEL = ("#ff9fc0", "#8fd3ff", "#ffe07a", "#b9a2ff", "#9fe3b0", "#ffb98a")
JUNINA = ("#ffcf2e", "#2f7bea", "#ef3d34", "#2fb869", "#ff7ab0", "#ff8f2e")
KINDS = ("toca", "arraial")


def egg_radius(t):
    """Raio do ovo de 0 (base) a 1 (ponta), mais gordo embaixo."""
    return math.sin(math.pi * t) ** 0.62 * (0.5 - 0.13 * (t - 0.4))


def egg(x, y, z, size, base, accents, pattern=0):
    """Ovo pintado, em pé: `z` é o chão. Faixas, bolinhas ou ziguezague."""
    steps = [i / 22 for i in range(23)]
    lathe([(max(0.004, egg_radius(t) * size), z + t * size * 1.28) for t in steps], mat(base, 0.3, coat=0.8), (x, y, 0), segments=48)
    paints = [mat(color, 0.35, coat=0.7) for color in accents]

    def belt_at(low, high, paint):
        slices = [low + (high - low) * i / 5 for i in range(6)]
        outer = [(egg_radius(t) * size * 1.018, z + t * size * 1.28) for t in slices]
        inner = [(egg_radius(t) * size * 0.95, z + t * size * 1.28) for t in slices[::-1]]
        lathe(outer + inner, paint, (x, y, 0), segments=48, subsurf=0, ring=True)

    def dots(t, count, r, paint, turn=0.0):
        for i in range(count):
            a = (i + turn) / count * 2 * math.pi
            ring = egg_radius(t) * size
            ball((x + math.sin(a) * ring, y - math.cos(a) * ring, z + t * size * 1.28), r * size, paint)

    if pattern == 0:
        belt_at(0.38, 0.6, paints[0])
        belt_at(0.3, 0.34, paints[1])
        belt_at(0.64, 0.68, paints[1])
        dots(0.49, 12, 0.055, paints[1])
    elif pattern == 1:
        for row, t in enumerate((0.24, 0.42, 0.6, 0.77)):
            dots(t, 10 - row, 0.07 - row * 0.008, paints[row % 2], row * 0.5)
    else:
        belt_at(0.22, 0.27, paints[0])
        belt_at(0.72, 0.77, paints[0])
        line = []
        for i in range(33):
            a, t = i / 32 * 2 * math.pi, 0.5 + (0.09 if i % 2 else -0.09)
            ring = egg_radius(t) * size * 1.01
            line.append((x + math.sin(a) * ring, y - math.cos(a) * ring, z + t * size * 1.28))
        tube(line, size * 0.035, paints[1], caps=False, bezier=False)


def flower(x, y, z, size, color, face=(0, -1, 0.35)):
    front = Vector(face).normalized()
    side = front.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(front)
    petal, heart = mat(color, 0.6), mat("#ffd23a", 0.5)
    for k in range(5):
        a = k / 5 * 2 * math.pi + math.pi / 2
        ball(Vector((x, y, z)) + (side * math.cos(a) + up * math.sin(a)) * size * 0.62, size * 0.44, petal)
    ball(Vector((x, y, z)) + front * size * 0.26, size * 0.32, heart)


def flag(x, y, z, size, material, turn=0.0):
    """Bandeirinha de São João, com o recorte em V."""
    plate([(-0.5 * size, 0), (0.5 * size, 0), (0.5 * size, -1.3 * size), (0, -0.88 * size), (-0.5 * size, -1.3 * size)][::-1], 0.012, material, (x, y, z), (0, turn, 0), 0.004)


def flags(x0, x1, y, z, drop, count, size, seed=0, colors=JUNINA):
    cord = mat("#f4ead2", 0.7)
    points = [(x0 + (x1 - x0) * t / 24, y, z - drop * math.sin(math.pi * t / 24)) for t in range(25)]
    tube(points, 0.011, cord, bezier=False)
    paints = [mat(color, 0.75) for color in colors]
    for i in range(count):
        t = (i + 0.5) / count
        flag(x0 + (x1 - x0) * t, y, z - drop * math.sin(math.pi * t), size, paints[(i + seed) % len(paints)], 7 * math.sin(i * 2.3 + seed))


def lantern(x, y, z, size, color, light=1.6):
    """Lanterna de papel sanfonado, pendurada e acesa."""
    paper = mat(color, 0.6, glow=light)
    ribs = []
    for i in range(15):
        t = i / 14
        ribs.append((size * (0.2 + 0.34 * math.sin(math.pi * t) ** 0.7) * (1.0 if i % 2 else 0.93), z - size * 1.15 * t))
    lathe([(0.004, z), *ribs, (0.004, z - size * 1.15)], paper, (x, y, 0), segments=28, subsurf=0)
    rim = mat("#3a1c14", 0.6)
    for h in (0.0, -1.15):
        lathe([(0.004, -0.02), (size * 0.24, -0.02), (size * 0.24, 0.03), (0.004, 0.03)], rim, (x, y, z + size * h), segments=28, subsurf=0)
    for k in range(5):
        dx = (k - 2) * size * 0.08
        tube([(x + dx, y, z - size * 1.15), (x + dx * 1.3, y, z - size * 1.5)], size * 0.02, mat("#ffcf2e", 0.6), bezier=False)


# ---------------------------------------------------------------------------
# Skins
# ---------------------------------------------------------------------------


def outfit(P, kind, pose):
    import variedade

    gold = mat(GOLD, 0.22, 1)
    if kind == "toca":
        c, fur, cream = P.tint(0.7), mat("#fffaf2", 0.95), mat("#fff3df", 0.8)
        P.torso(cream, c, fur, pose, 0.02)
        lathe([(0.02, 0.48), (0.42, 0.48), (0.47, 0.64), (0.46, 0.9), (0.02, 0.92)], c, squash=0.82)
        plate([(-0.25, 0.86), (0.25, 0.86), (0.21, 1.22), (-0.21, 1.22)], 0.05, c, (0, -0.375, 0), bevel=0.02)
        egg(0, -0.4, 0.91, 0.19, PASTEL[2], (PASTEL[0], PASTEL[1]), 0)
        for side in (-1, 1):
            tube([(side * 0.18, -0.4, 1.18), (side * 0.25, -0.28, 1.42), (side * 0.22, 0.16, 1.44)], 0.045, c)
            ball((side * 0.18, -0.43, 1.18), 0.035, gold)
        for i in range(22):
            a = i / 22 * 2 * math.pi
            ball((math.cos(a) * 0.4, math.sin(a) * 0.33, 1.44 + 0.02 * math.sin(i * 2.4)), (0.12, 0.11, 0.1), fur)
        ball((0.0, 0.5, 0.72), 0.19, fur)
        P.sleeves(cream, pose, 0.15)
        for _, (elbow, hand) in P.hands(pose).items():
            spot = Vector(hand).lerp(Vector(elbow), 0.34)
            for i in range(9):
                a = i / 9 * 2 * math.pi
                ball(spot + Vector((math.cos(a) * 0.11, math.sin(a) * 0.11, 0.03 * math.sin(i * 2))), 0.075, fur)
        return fur
    flannel = variedade.plaid(P)
    denim = mat("#35508a", 0.85)
    P.torso(flannel, denim, mat("#6b3f22", 0.5), pose, 0.01)
    patches = [mat(color, 0.85) for color in ("#ffcf2e", "#ef3d34", "#2fb869", "#ff8f2e")]
    stitch = mat("#fff6e2", 0.8)

    def patch(x, y, z, size, paint, turn=0.0):
        box((x, y, z), (size, 0.03, size), paint, (0, turn, 0), 0.008)
        for k in range(4):
            a = math.radians(turn + k * 90)
            box((x + math.sin(a) * size * 0.5, y - 0.016, z + math.cos(a) * size * 0.5), (0.05 if k % 2 == 0 else 0.012, 0.014, 0.012 if k % 2 == 0 else 0.05), stitch, (0, turn, 0), 0.002)

    patch(-0.22, -0.395, 0.86, 0.17, patches[0], 8)
    patch(0.24, -0.385, 1.13, 0.14, patches[2], -10)
    if pose == "pe":
        patch(-0.24, -0.175, 0.46, 0.13, patches[1], -6)
        patch(0.25, -0.18, 0.5, 0.12, patches[3], 10)
    else:
        for side, paint in ((-1, patches[1]), (1, patches[3])):
            box((side * 0.25, -0.62, 0.86), (0.15, 0.15, 0.03), paint, (0, 0, 12 * side), 0.008)
    belt("#4a2c1a", GOLD, 0.68)
    scarf = mat("#e2322a", 0.55)
    tube([(math.cos(a) * 0.35, math.sin(a) * 0.33 - 0.04, 1.45) for a in [i / 24 * 2 * math.pi for i in range(25)]], 0.075, scarf, caps=False, bezier=False)
    plate([(-0.22, 0.06), (0.22, 0.06), (0, -0.26)], 0.03, scarf, (0, -0.44, 1.38), (-10, 0, 0), 0.012)
    ball((0, -0.45, 1.44), (0.075, 0.06, 0.06), scarf)
    for x, z in ((-0.08, 1.35), (0.07, 1.36), (0, 1.27)):
        ball((x, -0.475 + (1.4 - z) * 0.1, z), 0.018, stitch)
    P.sleeves(flannel, pose, 0.15)
    return None


def weapon(P, kind):
    left, right = (Vector(P.hands("pe")[side][1]) for side in (-1, 1))
    if kind == "toca":
        x, y, z = left
        wicker, pale = mat("#b9814a", 0.8), mat("#d8a868", 0.8)
        y -= 0.08
        for k in range(6):  # cesta trançada
            r = 0.22 + 0.018 * k
            lathe([(r - 0.03, -0.028), (r, -0.028), (r, 0.028), (r - 0.03, 0.028)], wicker if k % 2 else pale, (x - 0.04, y, z - 0.5 + k * 0.052), subsurf=0, ring=True)
        lathe([(0.004, 0), (0.24, 0), (0.24, 0.03), (0.004, 0.03)], wicker, (x - 0.04, y, z - 0.53), subsurf=0)
        tube([(x - 0.33, y, z - 0.24), (x - 0.24, y, z - 0.02), (x - 0.04, y, z + 0.06), (x + 0.16, y, z - 0.02), (x + 0.25, y, z - 0.24)], 0.034, wicker)
        for i, (dx, dy, s, p) in enumerate(((-0.13, -0.09, 0.2, 0), (0.05, -0.12, 0.21, 1), (-0.05, 0.06, 0.24, 2), (0.13, 0.04, 0.19, 0), (-0.17, 0.06, 0.18, 1))):
            egg(x - 0.04 + dx, y + dy, z - 0.36, s, PASTEL[i], (PASTEL[(i + 2) % 6], "#ffffff"), p)
        for i in range(16):
            a = i / 16 * 2 * math.pi
            ball((x - 0.04 + math.cos(a) * 0.25, y + math.sin(a) * 0.25, z - 0.23), (0.06, 0.06, 0.04), mat("#7fcf7a", 0.8))
        egg(right.x + 0.02, right.y - 0.08, right.z + 0.06, 0.38, PASTEL[1], (PASTEL[0], PASTEL[2]), 2)
        return
    # mastro de bandeirinhas na esquerda, maçã do amor na direita
    x, y, z = left
    wood = mat("#8a5a34", 0.7)
    tube([(x, y, 0.1), (x - 0.02, y, 2.55)], 0.032, wood)
    ball((x - 0.02, y, 2.6), 0.07, mat(GOLD, 0.25, 1))
    for i, color in enumerate(JUNINA[:5]):
        flag(x - 0.17 if i % 2 else x + 0.12, y - 0.03, 2.48 - i * 0.2, 0.19, mat(color, 0.7), 5 if i % 2 else -5)
    for i in range(5):
        tube([(x, y, 2.48 - i * 0.2), (x - 0.17 if i % 2 else x + 0.12, y - 0.02, 2.48 - i * 0.2)], 0.012, wood, bezier=False)
    tube([right + Vector((0, -0.02, -0.16)), right + Vector((0.02, -0.04, 0.34))], 0.02, mat("#f2dfb8", 0.6))
    top = right + Vector((0.02, -0.05, 0.42))
    ball(top, (0.17, 0.17, 0.155), mat("#d4141c", 0.05, coat=1))
    ball(top + Vector((-0.055, -0.14, 0.06)), (0.03, 0.014, 0.026), mat("#ffffff", 0.2, glow=0.8))
    for i in range(9):
        a = i / 9 * 2 * math.pi
        tube([top + Vector((math.cos(a) * 0.12, math.sin(a) * 0.12, -0.11)), top + Vector((math.cos(a) * 0.08, math.sin(a) * 0.08, -0.17))], 0.022, mat("#b00f16", 0.05, coat=1))


def headwear(P, kind):
    if kind == "toca":
        fur, pink, c = mat("#fffaf2", 0.95), mat("#ffb3c8", 0.7), P.tint(0.6)
        shell(P.HEAD, 0.82, lambda x, y, z: max(z - 0.36, min(y - 0.02, z + 0.55)), fur, 0.09, (1.02, 0.98, 1.0))
        for i in range(17):  # beirada de pelo em volta do rosto
            a = math.radians(-118 + i * 14.75)
            ball(P.HEAD + Vector((math.sin(a) * 0.83, -0.33 + 0.1 * abs(math.sin(a)), math.cos(a) * 0.62 - 0.02)), 0.105, fur)
        for i in range(13):  # franja de pelo na testa
            x = -0.76 + i * 1.52 / 12
            ball(P.HEAD + Vector((x, -math.sqrt(max(0.02, 0.87**2 - x * x - 0.38**2)), 0.39 + 0.02 * math.sin(i * 2.2))), (0.1, 0.09, 0.09), fur)
        # orelha em pé e orelha dobrada
        tube([P.HEAD + Vector((-0.34, 0.02, 0.62)), P.HEAD + Vector((-0.44, 0.0, 1.0)), P.HEAD + Vector((-0.4, -0.02, 1.36))], [0.15, 0.19, 0.06], fur)
        tube([P.HEAD + Vector((-0.36, -0.15, 0.8)), P.HEAD + Vector((-0.44, -0.18, 1.02)), P.HEAD + Vector((-0.41, -0.14, 1.26))], [0.05, 0.1, 0.03], pink)
        tube([P.HEAD + Vector((0.34, 0.02, 0.62)), P.HEAD + Vector((0.46, 0.0, 1.02)), P.HEAD + Vector((0.72, -0.12, 1.06)), P.HEAD + Vector((0.92, -0.2, 0.78))], [0.15, 0.18, 0.18, 0.07], fur)
        tube([P.HEAD + Vector((0.72, -0.29, 1.03)), P.HEAD + Vector((0.86, -0.33, 0.9)), P.HEAD + Vector((0.92, -0.29, 0.77))], [0.06, 0.09, 0.03], pink)
        for side in (-1, 1):  # laço na base da orelha
            tube([P.HEAD + Vector((-0.28, -0.6, 0.66)), P.HEAD + Vector((-0.28 + side * 0.16, -0.64, 0.76)), P.HEAD + Vector((-0.28 + side * 0.22, -0.62, 0.6))], [0.04, 0.09, 0.06], c)
        ball(P.HEAD + Vector((-0.28, -0.66, 0.67)), 0.065, c)
        return
    straw, dark = mat("#e8bd62", 0.85), mat("#c4923c", 0.9)
    tilt, base = (7, 0, 0), (0, 0.04, 2.5)
    lathe([(0.02, -0.02), (0.88, -0.05), (1.06, 0.03), (1.03, 0.06), (0.72, 0.03), (0.02, 0.05)], straw, base, tilt)
    lathe([(0.02, 0), (0.68, 0), (0.64, 0.24), (0.52, 0.38), (0.02, 0.42)], straw, base, tilt)
    for r, z in ((0.82, -0.02), (0.94, 0.0)):
        lathe([(r - 0.014, z + 0.02), (r, z + 0.035), (r + 0.014, z + 0.02), (r, z + 0.005)], dark, base, tilt, ring=True, subsurf=0)
    rnd = random.Random(6)
    for i in range(46):  # palha desfiada na aba
        a = i / 46 * 2 * math.pi
        p = Vector((math.cos(a) * 1.03, math.sin(a) * 1.03, 0.035))
        q = p * rnd.uniform(1.05, 1.13) + Vector((0, 0, rnd.uniform(-0.05, 0.06)))
        lean = math.radians(7)
        p, q = (Vector((v.x, v.y * math.cos(lean) - v.z * math.sin(lean), v.y * math.sin(lean) + v.z * math.cos(lean))) + Vector(base) for v in (p, q))
        tube([p, q], [0.018, 0.006], straw)
    lathe([(0.6, 0), (0.7, 0), (0.685, 0.12), (0.6, 0.12)], P.tint(0.6), (0, 0.04, 2.52), tilt)
    for i in range(7):  # bandeirinhas na fita
        a = math.radians(-60 + i * 20)
        flag(math.sin(a) * 0.72, 0.03 - math.cos(a) * 0.73, 2.55 + 0.02 * math.cos(a), 0.11, mat(JUNINA[i % 6], 0.7))


# ---------------------------------------------------------------------------
# Banners e salas
# ---------------------------------------------------------------------------


def tulip(x, y, z, size, color):
    stem = mat("#4f9a4a", 0.7)
    tube([(x, y, z), (x + 0.02, y, z + size)], size * 0.05, stem)
    for side in (-1, 1):
        tube([(x, y, z), (x + side * size * 0.22, y - 0.02, z + size * 0.35), (x + side * size * 0.26, y, z + size * 0.66)], [size * 0.05, size * 0.08, 0.004], stem)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        ball((x + 0.02 + math.cos(a) * size * 0.1, y + math.sin(a) * size * 0.1, z + size * 1.12), (size * 0.13, size * 0.13, size * 0.23), mat(color, 0.5, coat=0.3))


def burrow(x, y, z, size, door):
    """Toca no morro, com porta redonda e luz lá dentro."""
    grass = mat("#6fbf5a", 0.95)
    ball((x, y + size * 0.6, z), (size * 1.5, size * 1.1, size * 1.25), grass)
    stone = mat("#e8dcc4", 0.8)
    for i in range(15):
        a = math.radians(-20 + i * 220 / 14)
        ball((x + math.cos(a) * size * 0.56, y - size * 0.46, z + size * 0.5 + math.sin(a) * size * 0.56), size * 0.105, stone)
    from horizonte import disc

    disc(x, y - size * 0.44, z + size * 0.5, size * 0.5, mat(door, 0.5, coat=0.4))
    disc(x, y - size * 0.48, z + size * 0.62, size * 0.2, mat("#ffd27a", 0.4, glow=2.4))
    for a in (0, 90):
        box((x, y - size * 0.51, z + size * 0.62), (size * 0.4 if a == 0 else size * 0.03, 0.03, size * 0.03 if a == 0 else size * 0.4), mat("#6b4526", 0.7), bevel=0.004)
    ball((x + size * 0.32, y - size * 0.52, z + size * 0.42), size * 0.045, mat(GOLD, 0.2, 1))


def banner_pascoa(out, samples):
    from banners import halo, sparks
    from horizonte import fade, ridge

    focus, rnd = 2.7, random.Random(17)
    plate([(-110, -40), (110, -40), (110, 60), (-110, 60)], 0.02, fade("#eaf4ff", "#4fb0f0", -4, 13), (0, 70, 0), bevel=0)
    halo(focus * 5.4, 61, 6.4, 18, "#fff0b8", 0.7, power=1.8)
    ridge(44, -3, 4.6, 0.8, 21, fade("#a8d8c8", "#8fc0e6", -3, 4), 42)
    ridge(28, -3, 2.8, 0.6, 5, fade("#5fb35f", "#86cf7e", -3, 2), 34)
    greens = [mat(color, 0.95) for color in ("#6fbf5a", "#7fcc66", "#62b050")]
    box((0, 8, -2.55), (60, 26, 0.5), greens[0], bevel=0)
    for i in range(16):  # morros que escondem a linha do horizonte
        ball((-20 + i * 2.7, 19 + 2 * (i % 2), -2.3), (3.2, 2, 1.5 + 0.5 * math.sin(i * 1.7)), greens[i % 3])
    for i in range(46):
        x, y = rnd.uniform(-15, 16), rnd.uniform(1.2, 13)
        ball((x, y, -2.45), (rnd.uniform(1.3, 3.0), rnd.uniform(0.8, 1.6), rnd.uniform(0.3, 0.75)), greens[i % 3])
    burrow(focus - 3.6, 2.4, -2.15, 1.35, "#b9a2ff")
    burrow(focus + 4.2, 3.0, -2.1, 1.2, "#ffb98a")
    burrow(-7.4, 3.2, -2.1, 1.25, "#8fd3ff")
    egg(focus + 0.15, 0.2, -2.22, 2.05, "#ff9fc0", ("#fff3df", "#8fd3ff"), 0)
    egg(focus - 1.75, 0.0, -2.2, 1.25, "#8fd3ff", ("#ffe07a", "#ffffff"), 2)
    egg(focus + 1.95, -0.2, -2.2, 1.35, "#ffe07a", ("#b9a2ff", "#ff9fc0"), 1)
    egg(-3.6, 0.8, -2.05, 0.95, "#b9a2ff", ("#ffe07a", "#ffffff"), 1)
    egg(7.9, 0.8, -2.05, 1.0, "#9fe3b0", ("#ffffff", "#ff9fc0"), 2)
    egg(-9.6, 1.0, -2.05, 1.05, "#ffb98a", ("#ffffff", "#8fd3ff"), 0)
    for i in range(96):
        x, y = rnd.uniform(-11.5, 12.5), rnd.uniform(-1.9, 0.6)
        if abs(x - focus) < 2.9 and y > -1.0:
            continue
        tulip(x, y, -2.0, rnd.uniform(0.34, 0.6), PASTEL[i % 6]) if i % 2 else flower(x, y, -1.8 + rnd.uniform(0, 0.18), 0.11, rnd.choice(("#ffffff", "#ffe07a", "#ff9fc0")))
    for i in range(420):  # capim na frente
        x, y = rnd.uniform(-12, 13), rnd.uniform(-2.1, 0.2)
        h = rnd.uniform(0.12, 0.3)
        tube([(x, y, -2.2), (x + rnd.uniform(-0.06, 0.06), y, -2.1 + h)], [0.022, 0.004], greens[i % 3])
    for x, z, s in ((-9, 1.4, 1.0), (-3.2, 1.75, 0.8), (6.8, 1.6, 0.9), (11, 1.2, 0.8)):
        for dx, r in ((-0.6, 0.35), (0, 0.5), (0.6, 0.38), (1.05, 0.25)):
            ball((x + dx * s, 9, z + 0.4 * r), (r * s * 1.5, 0.5, r * s * 0.8), mat("#ffffff", 0.9, glow=0.25))
    sparks(80, (focus, -1.0, 0.0), (4.5, 2.0), "#fff6c8", 5, 0.013)
    area((-7, -7, 7), (0, 2, -1), 5, 1700, "#fff0d0")
    area((focus + 4, 5, 6), (focus, 0, -0.5), 3, 800, "#ffe2a8")
    area((focus - 2, -6, 2), (focus, 0, -0.8), 2.4, 330, "#ffffff")
    camera((0, -13.5, -0.1), (0, 0, -0.45), 38)
    render(str(out / "banner-pascoa.png"), 2400, 600, samples, 0.34, False, "#a8c8e8")


def stall(x, y, z, wide, cloth, goods):
    """Barraca de quermesse com toldo listrado."""
    wood = mat("#8a5a34", 0.75)
    for side in (-1, 1):
        tube([(x + side * wide * 0.46, y, z), (x + side * wide * 0.46, y, z + 1.75)], 0.05, wood)
    box((x, y - 0.1, z + 0.42), (wide, 0.6, 0.84), wood, bevel=0.03)
    white = mat("#fff3df", 0.8)
    stripes = 9
    for i in range(stripes):
        sx = x - wide * 0.56 + wide * 1.12 * (i + 0.5) / stripes
        paint = mat(cloth, 0.75) if i % 2 == 0 else white
        box((sx, y - 0.3, z + 1.86), (wide * 1.12 / stripes, 1.0, 0.05), paint, (24, 0, 0), 0.006)
        ball((sx, y - 0.78, z + 1.63), (wide * 0.56 / stripes, 0.03, 0.12), paint)
    box((x, y + 0.3, z + 1.1), (wide * 0.9, 0.05, 1.1), mat("#ffbf66", 0.6, glow=0.9), bevel=0)
    for i in range(5):
        gx = x - wide * 0.36 + wide * 0.18 * i
        if goods == "milho":
            ball((gx, y - 0.25, z + 0.95), (0.06, 0.06, 0.17), mat("#ffcf2e", 0.5))
            tube([(gx, y - 0.25, z + 0.84), (gx + 0.08, y - 0.27, z + 0.98)], [0.05, 0.01], mat("#5fae4a", 0.7))
        else:
            tube([(gx, y - 0.25, z + 0.84), (gx, y - 0.25, z + 1.06)], 0.012, white)
            ball((gx, y - 0.25, z + 1.1), 0.085, mat("#d4141c", 0.08, coat=1))


def bale(x, y, z, size, turn=0.0, seed=0):
    """Fardo de feno: palha solta por fora e dois barbantes."""
    rnd = random.Random(seed)
    straw = [mat(color, 0.95) for color in ("#e3b550", "#cf9a38", "#f0ca72")]
    w, d, h = size, size * 0.62, size * 0.56
    lean = math.radians(turn)

    def at(dx, dy, dz):
        return Vector((x + dx * math.cos(lean) - dy * math.sin(lean), y + dx * math.sin(lean) + dy * math.cos(lean), z + dz))

    box((x, y, z), (w, d, h), straw[1], (0, 0, turn), 0.04)
    for i in range(150):
        dx, dz = rnd.uniform(-w / 2, w / 2), rnd.uniform(-h / 2, h / 2)
        tilt, long = rnd.uniform(-0.03, 0.03), rnd.uniform(0.08, 0.2) * size
        front = i % 3 != 0
        a = at(dx, -d / 2 - 0.006, dz) if front else at(dx, rnd.uniform(-d / 2, d / 2), h / 2 + 0.006)
        b = a + Vector((long * math.cos(lean), long * math.sin(lean) - (0.02 if front else 0), tilt + (0 if front else 0.02)))
        tube([a, b], size * 0.011, straw[i % 3], bezier=False)
    for k in (-0.24, 0.24):
        points = [at(k * w, -d / 2 - 0.022, -h / 2), at(k * w, -d / 2 - 0.022, h / 2 + 0.02), at(k * w, d / 2, h / 2 + 0.02)]
        tube(points, size * 0.016, mat("#8a4a24", 0.8), bezier=False)


def bonfire(x, y, z, size):
    from horizonte import flat

    bark = mat("#5a3820", 0.85)
    for k in range(4):  # lenha em pilha quadrada
        for side in (-1, 1):
            if k % 2:
                tube([(x - size * 0.6, y + side * size * 0.4, z + size * (0.1 + 0.17 * k)), (x + size * 0.6, y + side * size * 0.4, z + size * (0.1 + 0.17 * k))], size * 0.085, bark)
            else:
                tube([(x + side * size * 0.44, y - size * 0.6, z + size * (0.1 + 0.17 * k)), (x + side * size * 0.44, y + size * 0.6, z + size * (0.1 + 0.17 * k))], size * 0.085, bark)
    for color, power, wide, tall, n in (("#ff5a00", 0.85, 0.36, 1.7, 7), ("#ff9500", 1.5, 0.27, 1.3, 6), ("#ffd23a", 2.6, 0.17, 0.9, 5)):
        flame = flat(color, power)
        for i in range(n):
            a = i / n * 2 * math.pi
            r = size * wide * (0.9 if i % 2 else 0.4)
            root = Vector((x + math.cos(a) * r, y + math.sin(a) * r * 0.7 - size * 0.28 * (power - 0.85), z + size * 0.5))
            h = size * tall * (1.0 if i % 2 == 0 else 0.66)
            tube([root, root + Vector((math.sin(i * 2.1) * size * 0.14, 0, h * 0.45)), root + Vector((-math.sin(i * 2.1) * size * 0.07 - math.cos(a) * r * 0.8, 0, h))], [size * wide * 0.5, size * wide * 0.55, 0.006], flame)


def banner_arraial(out, samples):
    from banners import halo, sparks, stars
    from horizonte import fade, ridge

    focus, rnd = 2.7, random.Random(24)
    plate([(-110, -40), (110, -40), (110, 70), (-110, 70)], 0.02, fade("#5a3a86", "#0b1138", -4, 13), (0, 70, 0), bevel=0)
    stars(380, 66, 24, "#fff4d8", (50, 24), (0.04, 0.14))
    ridge(40, -3, 4.2, 0.9, 11, fade("#3a2c6a", "#2a2458", -3, 4), 42)
    ridge(26, -3, 2.4, 0.8, 8, fade("#2a2350", "#1f1a42", -3, 2), 34)
    box((0, 6, -2.4), (60, 20, 0.5), mat("#7a5238", 0.95), bevel=0)
    for i in range(120):
        ball((rnd.uniform(-12, 13), rnd.uniform(-2, 4), -2.17), (rnd.uniform(0.2, 0.6), 0.2, 0.03), mat(rnd.choice(("#8a6044", "#6b4630")), 0.95))
    stall(focus - 4.7, 2.4, -2.15, 2.3, "#ef3d34", "maca")
    stall(focus + 4.6, 2.5, -2.15, 2.3, "#2f7bea", "milho")
    stall(-6.6, 3.0, -2.15, 2.4, "#2fb869", "milho")
    stall(-10.6, 3.2, -2.15, 2.2, "#ff8f2e", "maca")
    bonfire(focus, 0.6, -2.15, 1.25)
    halo(focus, 1.6, -0.7, 3.6, "#ff9a3a", 0.5, power=2)
    for i in range(9):  # fardos de feno
        x = (-3.6, -2.9, -3.25, 5.0, -8.6, 9.4, 10.0, 9.7, -12)[i]
        bale(x, 0.2 + 0.15 * (i % 2), -1.95 if i not in (2, 7) else -1.56, 0.7, rnd.uniform(-14, 14), i)
    flags(-13, -5.4, 0.8, 2.0, 0.55, 17, 0.27, 0)
    flags(-5.4, 2.4, 0.6, 2.05, 0.6, 17, 0.27, 3)
    flags(2.4, 9.8, 0.8, 2.05, 0.55, 16, 0.27, 1)
    flags(9.8, 15, 0.8, 2.0, 0.5, 12, 0.27, 4)
    flags(-11, 1.0, 3.6, 1.7, 0.4, 24, 0.24, 2)
    flags(1.0, 13, 3.6, 1.7, 0.4, 24, 0.24, 5)
    for i, (x, z) in enumerate(((-9.4, 1.25), (-6.4, 1.35), (-1.6, 1.0), (0.3, 1.25), (5.2, 1.2), (7.3, 1.0), (10.6, 1.25))):
        tube([(x, 0.7, 2.4), (x, 0.7, z)], 0.008, mat("#f4ead2", 0.7), bezier=False)
        lantern(x, 0.7, z, 0.62, JUNINA[(i * 2) % 6], 1.3)
        halo(x, 1.0, z - 0.35, 0.9, JUNINA[(i * 2) % 6], 0.28, power=2)
    sparks(150, (focus, 0.0, 0.2), (2.2, 2.2), "#ffb84a", 7, 0.015)
    area((focus, -1.4, 0.4), (focus, -2.6, -2.2), 1.6, 60, "#ff8a2a")
    area((focus - 1.6, -2.5, 0.8), (focus - 4.7, 2, -1), 1.6, 300, "#ffb066")
    area((focus + 1.6, -2.5, 0.8), (focus + 4.6, 2, -1), 1.6, 220, "#ffb066")
    area((-9, -6, 5), (-7, 2, -1), 4, 620, "#ffc890")
    area((8, -6, 6), (4, 1, 0), 5, 420, "#a8b4ff")
    camera((0, -13.5, -0.1), (0, 0, -0.3), 38)
    render(str(out / "banner-arraial.png"), 2400, 600, samples, 0.32, False, "#5a4f8c")


def catcher():
    floor = box((0, -1, -0.03), (18, 8, 0.06), mat("#3a2418", 0.6), bevel=0)
    floor.is_shadow_catcher = True


def sala(out, name, samples):
    import amizade

    amizade.lights(3)
    area((0, -6, 4), (0, 1.0, 4), 6, 240, "#ffe9c8")
    camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
    render(str(out / f"sala-{name}.png"), 2000, 760, samples, 0.42)


def sala_pascoa(out, samples):
    """Varal de flores e ovos pendurados; ninhos de ovos dos dois lados do tapete."""
    vine = mat("#6fae5a", 0.8)
    rnd = random.Random(9)
    for x0, x1 in ((-6.9, -0.7), (0.7, 7.2)):
        points = [(x0 + (x1 - x0) * i / 24, 1.0, 4.2 - 0.36 * math.sin(math.pi * i / 24)) for i in range(25)]
        tube(points, 0.022, vine, bezier=False)
        for i, (x, y, z) in enumerate(points[1:-1]):
            ball((x, y - 0.03, z), (0.09, 0.04, 0.05), vine, (0, rnd.uniform(-50, 50), 0))
            if i % 2 == 0:
                flower(x, y - 0.08, z + rnd.uniform(-0.05, 0.04), 0.1, ("#ff9fc0", "#ffffff", "#ffe07a", "#b9a2ff")[(i // 2) % 4], (0, -1, 0.05))
            if i in (4, 11, 18):
                tube([(x, y, z), (x, y, z - 0.34)], 0.007, mat("#f4ead2", 0.7), bezier=False)
                egg(x, y, z - 0.72, 0.3, PASTEL[(i // 4) % 6], (PASTEL[(i // 4 + 2) % 6], "#ffffff"), i % 3)
    for cx, cy, s in ((-5.2, -0.6, 1.0), (5.7, -0.5, 1.0), (-3.9, -1.7, 0.62)):
        for i in range(46):  # ninho
            a = rnd.uniform(0, 6.28)
            r = 0.5 * s * rnd.uniform(0.8, 1.12)
            p = Vector((cx + math.cos(a) * r, cy + math.sin(a) * r, rnd.uniform(0.02, 0.2) * s))
            tube([p, p + Vector((math.cos(a + 1.5) * 0.24 * s, math.sin(a + 1.5) * 0.24 * s, rnd.uniform(-0.03, 0.05)))], 0.02 * s, mat(rnd.choice(("#d8b066", "#c49a4e")), 0.9))
        for i, (dx, dy, k) in enumerate(((-0.2, -0.08, 0.5), (0.2, -0.12, 0.46), (0.0, 0.18, 0.62))):
            egg(cx + dx * s, cy + dy * s, 0.03, k * s, PASTEL[(i + int(abs(cx))) % 6], (PASTEL[(i + 3) % 6], "#ffffff"), i)
    catcher()
    sala(out, "pascoa", samples)


def sala_arraial(out, samples):
    """Bandeirinhas em três varais, lanternas, feno e milho."""
    flags(-7.2, 0.2, 1.05, 4.36, 0.36, 17, 0.26, 0)
    flags(0.2, 7.6, 1.05, 4.36, 0.36, 17, 0.26, 3)
    flags(-7.2, 7.6, 1.15, 4.5, 0.2, 30, 0.2, 2)
    for i, (x, z) in enumerate(((-5.6, 3.8), (-2.6, 3.85), (3.4, 3.85), (6.0, 3.8))):
        tube([(x, 0.95, 5.4), (x, 0.95, z)], 0.008, mat("#f4ead2", 0.7), bezier=False)
        lantern(x, 0.95, z, 0.56, JUNINA[(i * 2 + 2) % 6], 1.1)
    for cx, flip in ((-5.25, 1), (5.75, -1)):
        for i, (dx, dy, z, turn) in enumerate(((-0.3, 0, 0.24, 6), (0.55, -0.1, 0.24, -8), (0.1, 0.05, 0.72, 4))):
            bale(cx + dx * flip, -0.4 + dy, z, 0.84, turn * flip, i)
        for i in range(3):
            x = cx - 0.12 + i * 0.2
            ball((x, -0.5, 1.1), (0.065, 0.065, 0.2), mat("#ffcf2e", 0.5), (0, (i - 1) * 16, 0))
            tube([(x, -0.5, 0.95), (x + (i - 1) * 0.08 + 0.05, -0.52, 1.14)], [0.06, 0.01], mat("#5fae4a", 0.7))
    catcher()
    sala(out, "arraial", samples)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    JOBS = {"banner-pascoa": banner_pascoa, "sala-pascoa": sala_pascoa, "banner-arraial": banner_arraial, "sala-arraial": sala_arraial}
    for name in sys.argv[3:] or JOBS:
        reset()
        JOBS[name](folder, quality)
