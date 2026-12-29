"""Carnaval (ADR-100): a skin Passista de Frevo, o banner da ladeira e a decoração da sala.

Uso: python scripts/arte/carnaval.py <pasta> [amostras] [banner] [sala]
A skin entra em `skins.py` (`frevo`). Arte própria, de tradição popular: sombrinha, fitas e máscaras.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403
from moldes import belt, cape  # noqa: F401

GOLD = "#e0a83c"
CORES = ("#f2b51d", "#1d63c6", "#e2322a", "#1f9a55")
FESTA = ("#ffcf2e", "#2f7bea", "#ef3d34", "#2fb869", "#ff5fa2", "#8f5bea")


def umbrella(top, radius, axis, handle=0.0, colors=CORES):
    """Sombrinha aberta: oito gomos nas quatro cores, varetas e cabo. `top` é a ponta."""
    top, axis = Vector(top), Vector(axis).normalized()
    ball_radius = radius * 1.12
    center = top - axis * ball_radius
    side = axis.cross(Vector((0, 1, 0))).normalized()
    deep = axis.cross(side)
    low = math.sqrt(1 - (radius / ball_radius) ** 2)

    def gore(k):
        middle = k * math.pi / 4 + math.pi / 8

        def keep(x, y, z):
            p = Vector((x, y, z))
            around = math.atan2(p.dot(deep), p.dot(side)) - middle
            around = (around + math.pi) % (2 * math.pi) - math.pi
            return min(p.dot(axis) - low, math.pi / 8 + 0.05 - abs(around))

        return keep

    for k in range(8):
        shell(center, ball_radius, gore(k), mat(colors[k % len(colors)], 0.42, coat=0.4), 0.022)
        a = k * math.pi / 4
        rim = center + (side * math.cos(a) + deep * math.sin(a)) * radius + axis * low * ball_radius
        ball(rim, radius * 0.06, mat(GOLD, 0.25, 1))
    ball(top + axis * 0.03, (radius * 0.07,) * 3, mat(GOLD, 0.25, 1))
    if handle:
        tube([top, top - axis * handle], 0.022, mat("#f4ead2", 0.4, coat=0.5), bezier=False)


# ---------------------------------------------------------------------------
# Skin
# ---------------------------------------------------------------------------


def outfit(P, pose):
    import trajes

    c, gold = P.tint(0.35, coat=0.35), mat(GOLD, 0.22, 1)
    yellow, blue, red, green = (mat(color, 0.4, coat=0.35) for color in CORES)
    white = mat("#fbf6ea", 0.6)
    # camisa de cetim amarrada na cintura
    lathe([(0.02, 0.72), (0.4, 0.72), (0.43, 0.9), (0.43, 1.18), (0.37, 1.38), (0.24, 1.48), (0.02, 1.5)], c, squash=0.82)
    trajes.shorts(P, blue, pose)
    lathe([(0.02, 0.5), (0.39, 0.5), (0.43, 0.66), (0.41, 0.76), (0.02, 0.78)], blue, squash=0.82)
    for side in (-1, 1):
        tube([(side * 0.36, -0.2, 0.86), (side * 0.17, -0.38, 0.8), (0, -0.42, 0.8)], [0.05, 0.075, 0.05], c)
        tube([(0, -0.42, 0.8), (side * 0.13, -0.47, 0.68), (side * 0.2, -0.46, 0.56)], [0.045, 0.075, 0.015], c)
        plate([(side * 0.02, 1.2), (side * 0.12, 1.49), (side * 0.3, 1.44)][:: 1 if side == 1 else -1], 0.05, yellow, (0, -0.37, 0), (-6, 0, 0), 0.016)
        # listras de fita na camisa
        for x, tone in ((0.13, yellow), (0.23, red), (0.33, green)):
            tube([(side * x, -0.39 + x * 0.32, 1.26 - x * 0.1), (side * x, -0.4 + x * 0.34, 1.05), (side * (x - 0.01), -0.385 + x * 0.33, 0.88)], 0.022, tone)
    ball((0, -0.44, 0.81), (0.07, 0.05, 0.06), c)
    tube([(math.sin(a) * 0.43, -math.cos(a) * 0.36, 0.77) for a in [i / 32 * 2 * math.pi for i in range(33)]], 0.022, gold, caps=False, bezier=False)
    # mangas bufantes com babado nas quatro cores
    for side, (elbow, _) in P.hands(pose).items():
        shoulder, elbow = Vector((side * 0.4, 0, 1.3)), Vector(elbow)
        ball(shoulder.lerp(elbow, 0.22), (0.21, 0.2, 0.19), c)
        end, along = shoulder.lerp(elbow, 0.62), (elbow - shoulder).normalized()
        turn = along.to_track_quat("Z", "Y")
        for i in range(12):
            a = i / 12 * 2 * math.pi
            reach = Vector((math.cos(a), math.sin(a), 0))
            reach.rotate(turn)
            ball(end + reach * 0.15, 0.062, (yellow, red, green, blue)[i % 4])
        ball(shoulder.lerp(elbow, 0.5), 0.165, c)
    # barra da bermuda e meias listradas
    for side in (-1, 1):
        if pose == "pe":
            lathe([(0.2, -0.03), (0.245, -0.03), (0.245, 0.03), (0.2, 0.03)], yellow, (side * 0.235, 0, 0.44), subsurf=0, ring=True)
            for z, tone in ((0.31, red), (0.26, white), (0.21, red)):
                lathe([(0.1, -0.025), (0.148, -0.025), (0.148, 0.025), (0.1, 0.025)], tone, (side * 0.25, 0, z), subsurf=0, ring=True)
        else:
            tube([(side * 0.257, -0.53, 0.667), (side * 0.262, -0.58, 0.668)], 0.232, yellow)
            for z, tone in ((0.36, red), (0.3, white), (0.24, red)):
                ball((side * 0.277, -0.83, z), (0.148, 0.15, 0.042), tone)
    trajes.shoes(pose, yellow, "#f4f1ea")
    return None


def weapon(P):
    """A sombrinha na mão direita, sempre ao lado da cabeça e dentro da foto."""
    hand = Vector(P.hands("pe")[1][1])
    top = Vector((1.2, hand.y - 0.1, hand.z + 1.08))
    axis = (top - hand).normalized()
    umbrella(top, 0.43, axis + Vector((0.12, -0.42, 0)))
    tube([hand - axis * 0.16, hand + axis * 0.95], 0.026, mat("#f4ead2", 0.4, coat=0.5), bezier=False)
    ball(hand - axis * 0.18, 0.05, mat(CORES[2], 0.4, coat=0.5))


def headwear(P):
    """Faixa de cetim com roseta de fitas compridas."""
    c, gold = P.tint(0.4, coat=0.35), mat(GOLD, 0.22, 1)
    shell(P.HEAD, 0.79, lambda _x, y, z: 0.1 - abs(z - 0.33 + 0.26 * (y + 1) / 2), c, 0.05, (1.02, 0.97, 0.99))
    for i in range(9):
        x = -0.56 + i * 0.14
        ball(on_face(x, 0.29 + 0.03 * (1 - (x / 0.6) ** 2), 0.115)[0], 0.032, gold)
    root = P.HEAD + Vector((-0.6, -0.36, 0.46))
    for k in range(8):  # roseta: pétalas de fita nas quatro cores
        a = k * math.pi / 4
        out = Vector((math.cos(a), 0, math.sin(a)))
        tube([root, root + out * 0.15 + Vector((0, -0.07, 0)), root + out * 0.25], [0.03, 0.085, 0.04], mat(CORES[k % 4], 0.35, coat=0.5))
    for k, tone in enumerate(CORES):  # pontas compridas, soltas ao lado do rosto
        x = -0.2 + k * 0.075
        points = [root + Vector((x * 0.3, -0.02, -0.08)), root + Vector((x - 0.1, -0.05, -0.36 - 0.03 * k)), root + Vector((x - 0.02, -0.03, -0.62)), root + Vector((x - 0.12, -0.02, -0.86 - 0.08 * (k % 2)))]
        tube(points, [0.03, 0.042, 0.04, 0.03], mat(tone, 0.4, coat=0.35))
    ball(root + Vector((0, -0.09, 0)), 0.085, gold)
    ball(root + Vector((0, -0.16, 0)), 0.05, mat(CORES[2], 0.1, coat=1))


# ---------------------------------------------------------------------------
# Festa: serpentina, confete, máscaras, casario
# ---------------------------------------------------------------------------


def streamer(x, y, z, drop, color, seed, radius=0.13, width=0.024):
    rnd = random.Random(seed)
    turns, lean, points = rnd.uniform(4, 7), rnd.uniform(-0.25, 0.25), []
    for i in range(90):
        t = i / 89
        a = t * turns * 2 * math.pi
        points.append((x + lean * t + math.cos(a) * radius * (0.4 + 0.6 * t), y + math.sin(a) * radius, z - drop * t))
    tube(points, width, mat(color, 0.55, coat=0.2), bezier=False)


def confetti(count, low, high, seed, size=0.045, flatten=False):
    rnd = random.Random(seed)
    tones = [mat(color, 0.6) for color in FESTA]
    for _ in range(count):
        spot = [rnd.uniform(a, b) for a, b in zip(low, high)]
        rot = (0, 0, 0) if flatten else (rnd.uniform(0, 180), rnd.uniform(0, 180), 0)
        ball(spot, (size, size, size * 0.18), rnd.choice(tones), rot)


def mask_of(x, y, z, size, color, feathers):
    """Máscara de baile com penas, para a parede."""
    satin, gold = mat(color, 0.3, coat=0.7), mat(GOLD, 0.22, 1)
    for i in range(9):
        a = math.radians(-64 + i * 16)
        tip = Vector((x + math.sin(a) * size * 1.35, y + 0.04, z + size * 0.2 + math.cos(a) * size * 1.25))
        root = Vector((x + math.sin(a) * size * 0.4, y + 0.04, z + size * 0.15))
        tube([root, root.lerp(tip, 0.6), tip], [size * 0.05, size * 0.14, size * 0.03], mat(feathers[i % len(feathers)], 0.75))
    for side in (-1, 1):
        rim = [(side * size * (0.5 + 0.34 * math.cos(a)), size * 0.21 * math.sin(a)) for a in [i / 24 * 2 * math.pi for i in range(25)]]
        plate([(side * size * px, size * pz) for px, pz in ((0.0, 0.2), (0.4, 0.4), (0.95, 0.46), (0.88, 0.02), (0.55, -0.34), (0.16, -0.24), (0.0, -0.04))][:: -1 if side == 1 else 1], 0.06, satin, (x, y, z), bevel=0.03)
        ball((x + side * size * 0.48, y - 0.055, z + size * 0.05), (size * 0.25, 0.03, size * 0.14), mat("#140d18", 0.7), (0, side * -12, 0))
        tube([(x + px * 0.96, y - 0.085, z + size * 0.05 + pz * 0.85) for px, pz in rim], size * 0.03, gold, caps=False, bezier=False)
    ball((x, y - 0.09, z + size * 0.26), size * 0.1, mat("#ff4f7e", 0.05, coat=1, glow=0.6))


def facade(x, y, z, wide, tall, wall, trim, seed):
    """Sobrado colonial de ladeira: porta em arco, sacada e platibanda."""
    rnd = random.Random(seed)
    plaster, white, wood = mat(wall, 0.85), mat("#f8f2e4", 0.8), mat(trim, 0.6, coat=0.3)
    box((x, y, z + tall / 2), (wide, 1.2, tall), plaster, bevel=0.02)
    front = y - 0.61
    box((x, front, z + tall), (wide * 1.05, 0.2, 0.12), white, bevel=0.03)
    if rnd.random() < 0.6:
        plate([(-wide * 0.3, 0), (wide * 0.3, 0), (wide * 0.2, 0.24), (0, 0.42), (-wide * 0.2, 0.24)], 0.16, plaster, (x, front + 0.1, z + tall + 0.05), bevel=0.02)
    for edge in (-1, 1):
        box((x + edge * wide * 0.49, front, z + tall / 2), (0.08, 0.08, tall), white, bevel=0.01)
    floors = max(1, int(tall / 1.35))
    for floor in range(floors):
        for k in (-1, 0, 1):
            cx, low = x + k * wide * 0.3, z + 0.08 + floor * 1.35
            arch = [(-0.17, 0), (0.17, 0), (0.17, 0.62)] + [(math.cos(a) * 0.17, 0.62 + math.sin(a) * 0.17) for a in [math.radians(v) for v in range(15, 180, 15)]] + [(-0.17, 0.62)]
            plate([(px * 1.3, pz * 1.09 - (0 if floor else 0.03)) for px, pz in arch], 0.05, white, (cx, front - 0.02, low), bevel=0.008)
            lit = floor and rnd.random() < 0.55
            plate(arch, 0.05, mat("#ffc65a", 0.4, glow=1.5) if lit else wood, (cx, front - 0.06, low), bevel=0.008)
        if floor:
            box((x, front - 0.12, z + floor * 1.35 + 0.02), (wide * 0.92, 0.3, 0.06), white, bevel=0.012)
            iron = mat("#26222c", 0.5, 0.6)
            tube([(x - wide * 0.45, front - 0.25, z + floor * 1.35 + 0.34), (x + wide * 0.45, front - 0.25, z + floor * 1.35 + 0.34)], 0.018, iron, bezier=False)
            for i in range(13):
                px = x - wide * 0.45 + wide * 0.9 * i / 12
                tube([(px, front - 0.25, z + floor * 1.35 + 0.04), (px, front - 0.25, z + floor * 1.35 + 0.34)], 0.009, iron, bezier=False)


def banner(out, samples):
    from banners import halo, sparks
    from horizonte import disc, fade, flat, ridge

    focus = 2.7
    plate([(-110, -40), (110, -40), (110, 60), (-110, 60)], 0.02, fade("#ffb45e", "#5a3fb4", -4, 14), (0, 70, 0), bevel=0)
    disc(focus * 5.2, 62, 4.2, 5.4, flat("#fff0c4", 1.2))
    halo(focus * 5.2, 61, 4.2, 19, "#ffd58a", 0.8, power=1.8)
    ridge(40, -3, 3.6, 0.9, 9, fade("#3a8fb0", "#6a6cc0", -3, 3), 40)  # o mar lá embaixo
    paints = (("#f0a63a", "#1d63c6"), ("#e2574a", "#1f7a4c"), ("#4fb3c4", "#8c2f3c"), ("#f4d35e", "#2f5fa8"), ("#8fca72", "#7a3a8c"), ("#e98ab0", "#1f6b8a"), ("#6f8fe0", "#b03a2c"), ("#f4ead2", "#c8501f"))
    x, i = -13.4, 0
    while x < 14.5:
        wide = (1.7, 2.1, 1.85, 2.3)[i % 4]
        hill = -2.14 + 0.02 * abs(x - focus)
        facade(x + wide / 2, 4.6 + 0.35 * (i % 2), hill, wide, (1.7, 2.75, 2.3, 2.9, 1.6)[i % 5], *paints[i % 8], i)
        x, i = x + wide + 0.06, i + 1
    box((0, 6, -2.3), (60, 16, 0.4), mat("#8d6a68", 0.9), bevel=0)
    rnd = random.Random(4)
    stones = [mat(c, 0.9) for c in ("#a47e78", "#957069", "#b28d84")]
    for k in range(260):  # calçamento
        ball((rnd.uniform(-12, 13), rnd.uniform(-1.6, 3.6), -2.1), (0.24, 0.2, 0.035), stones[k % 3])
    for row, (y, z, drop) in enumerate(((2.6, 1.95, 0.5), (3.4, 1.35, 0.4))):  # fitas entre as casas
        cord = mat("#f4ead2", 0.7)
        for start in range(-14, 14, 7):
            line = [(start + 7 * t / 20, y, z - drop * math.sin(math.pi * t / 20)) for t in range(21)]
            tube(line, 0.012, cord, bezier=False)
            for t in range(1, 20):
                px, _, pz = line[t]
                tube([(px, y, pz), (px + 0.03, y, pz - 0.16), (px - 0.02, y, pz - 0.36)], [0.03, 0.034, 0.02], mat(FESTA[(t + row) % 6], 0.6))
    umbrella((focus + 0.1, -0.4, 0.72), 1.28, (0.2, -0.62, 1), 2.6)
    umbrella((focus - 2.75, 0.5, -0.35), 0.72, (-0.35, -0.6, 1), 1.5, ("#ffcf2e", "#ff5fa2", "#2fb869", "#8f5bea"))
    umbrella((focus + 2.8, 0.3, -0.15), 0.8, (0.45, -0.55, 1), 1.7, ("#2f7bea", "#ffcf2e", "#ef3d34", "#fbf6ea"))
    umbrella((-3.6, 1.2, 0.35), 0.5, (0.3, -0.6, 1), 1.0)
    umbrella((8.6, 1.2, 0.5), 0.55, (-0.3, -0.6, 1), 1.1)
    for k, sx in enumerate((-9.5, -7.4, -5.2, -1.4, 0.5, 4.6, 6.6, 9.9)):
        streamer(sx, 0.2, 2.1, 1.1 + 0.5 * (k % 3), FESTA[k % 6], k, 0.12, 0.022)
    confetti(260, (-11, -2.2, -2.0), (12, 1.6, 2.1), 9, 0.04)
    sparks(90, (focus, -1.0, 0.2), (4.5, 2.2), "#fff0c0", 3, 0.013)
    area((-7, -7, 6), (0, 2, -1), 4, 1300, "#ffe2b4")
    area((focus + 4, 5, 6), (focus, 0, 0), 3, 900, "#ffc07a")
    area((focus - 2, -6, 2), (focus, 0, 0), 2.2, 420, "#fff2dc")
    area((8, -4, 4), (9, 4, 0), 3, 500, "#ffd0b0")
    camera((0, -13.5, -0.1), (0, 0, -0.3), 38)
    render(str(out / "banner-carnaval.png"), 2400, 600, samples, 0.34, False, "#8f7fb8")


def salon(out, samples):
    """Sombrinhas, serpentinas e máscaras penduradas na sala, com confete no chão."""
    import amizade

    cord = mat("#2a1a14", 0.7)
    for i, (x, z, r) in enumerate(((-5.85, 3.95, 0.46), (-2.6, 4.12, 0.4), (-1.1, 4.25, 0.32), (1.9, 4.2, 0.36), (3.5, 4.12, 0.42), (6.3, 3.95, 0.5))):
        tube([(x, 0.9, 5.4), (x, 0.9, z)], 0.008, cord, bezier=False)
        umbrella((x, 0.9, z), r, ((-0.25, 0.25)[i % 2], -0.55, 1), r * 1.7, CORES if i % 2 else ("#ffcf2e", "#ff5fa2", "#2fb869", "#8f5bea"))
    for k, x in enumerate((-6.5, -4.6, -2.7, -0.5, 1.2, 3.2, 5.2, 6.9)):
        streamer(x, 1.0, 4.75, 0.9 + 0.35 * (k % 3), FESTA[k % 6], k + 20, 0.09, 0.018)
    mask_of(-5.95, 1.1, 2.5, 0.38, "#8f5bea", ("#ffcf2e", "#2fb869", "#ff5fa2"))
    mask_of(6.35, 1.1, 2.45, 0.38, "#e2322a", ("#2f7bea", "#ffcf2e", "#fbf6ea"))
    confetti(230, (-6.8, -2.6, 0.012), (7.2, 0.7, 0.016), 5, 0.042, True)
    floor = box((0, -1, -0.03), (18, 8, 0.06), mat("#3a2418", 0.6), bevel=0)
    floor.is_shadow_catcher = True
    amizade.lights(3)
    area((0, -6, 4), (0, 1.0, 4), 6, 220, "#ffe6bd")
    camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
    render(str(out / "sala-carnaval.png"), 2000, 760, samples, 0.42)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    for name in sys.argv[3:] or ["banner", "sala"]:
        reset()
        {"banner": banner, "sala": salon}[name](folder, quality)
