"""Presente de Natal de 2026 (ADR-095): a vila nevada, o pinheiro, a guirlanda e a caixa.

Uso: python scripts/arte/natal.py <pasta> [amostras] [banner] [cena] [sala] [moldura] [caixa]
A skin fica em `skins.py` (`natal`). Cada arte com pisca-pisca sai também só com as luzes
(`-luz-1` e `-luz-2`, ver `luzes.py`). Arte própria; biblioteca de games: controles no pinheiro.
"""

import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from amizade import controller  # noqa: E402
from base import *  # noqa: E402,F403
from moldes import belt, cape  # noqa: F401
from bau import around, torus  # noqa: E402
from horizonte import disc, fade, flat, ridge  # noqa: E402
from luzes import FESTA, estrela, fio, lampada, passadas, star_points  # noqa: E402
from vazios import case  # noqa: E402

GOLD = "#e0a83c"
X = 2.7  # o assunto do banner


def bow(x, y, z, size, material, tails=True):
    """Laço de fita."""
    for side in (-1, 1):
        loop = [(x + side * size * a, y + size * c, z + size * b) for a, b, c in ((0.05, 0.02, 0), (0.42, 0.42, -0.08), (0.86, 0.36, -0.1), (0.84, 0.02, -0.06), (0.4, -0.06, 0), (0.05, 0.0, 0))]
        tube(loop, [size * r for r in (0.1, 0.17, 0.19, 0.18, 0.14, 0.09)], material)
        if tails:
            tube([(x + side * size * 0.06, y, z), (x + side * size * 0.34, y - size * 0.06, z - size * 0.42), (x + side * size * 0.56, y, z - size * 0.86)], [size * 0.09, size * 0.13, size * 0.1], material)
    ball((x, y - size * 0.12, z + size * 0.03), (size * 0.2, size * 0.17, size * 0.19), material)


def gift(x, y, z, size, paper, ribbon, turn=0.0, tall=0.8):
    with Group("presente") as group:
        h = size * tall
        box((0, 0, h / 2), (size, size * 0.86, h), mat(paper, 0.4, coat=0.5), bevel=size * 0.04)
        box((0, 0, h * 0.9), (size * 1.08, size * 0.94, h * 0.22), mat(paper, 0.35, coat=0.6), bevel=size * 0.04)
        band = mat(ribbon, 0.3, 0.4, coat=0.5)
        box((0, 0, h * 0.51), (size * 0.17, size * 0.955, h * 1.03), band, bevel=size * 0.01)
        box((0, 0, h * 0.51), (size * 1.095, size * 0.15, h * 1.03), band, bevel=size * 0.01)
        bow(0, 0, h * 1.03, size * 0.42, band, False)
    group.root.location, group.root.rotation_euler = (x, y, z), (0, 0, math.radians(turn))
    return group


def tree(x, y, z, tall, seed=1, bulb=0.05):
    """O pinheiro da festa: camadas macias com neve, enfeites, controles, pisca-pisca e a estrela."""
    rnd = random.Random(seed)
    greens = [mat(c, 0.85) for c in ("#1c6b43", "#1f7a4c", "#268a55", "#2f9a60", "#3aa86a")]
    snow, trunk = mat("#f2f8ff", 0.8, coat=0.2), mat("#5a3820", 0.8)
    lathe([(0.02, 0), (tall * 0.07, 0), (tall * 0.055, tall * 0.2), (0.02, tall * 0.2)], trunk, (x, y, z))
    tiers = 5
    for k in range(tiers):
        base, r, h = z + tall * (0.11 + 0.158 * k), tall * (0.335 - 0.058 * k), tall * (0.31 - 0.012 * k)
        lathe([(0.02, h * 0.14), (r * 0.72, h * 0.03), (r * 0.94, h * 0.02), (r, h * 0.1), (r * 0.8, h * 0.3), (r * 0.42, h * 0.68), (0.02, h)], greens[k], (x, y, base))
        lobes = 15 - k * 2
        for i in range(lobes):
            a = 2 * math.pi * (i + 0.5 * (k % 2)) / lobes
            dx, dy = math.sin(a), -math.cos(a)
            s = r * 0.2
            ball((x + dx * r * 0.93, y + dy * r * 0.93, base + h * 0.05), (s, s, s * 0.8), greens[k])
            if rnd.random() < 0.78:
                ball((x + dx * r * 0.9, y + dy * r * 0.9, base + h * 0.05 + s * 0.52), (s * rnd.uniform(0.75, 1.0), s * 0.85, s * 0.42), snow)
        for i in range(max(3, 6 - k)):  # enfeites
            a = 2 * math.pi * (i + 0.27 * k) / max(3, 6 - k) + 0.2
            dx, dy = math.sin(a), -math.cos(a)
            if dy > 0.35:
                continue
            px, py, pz = x + dx * r * 0.86, y + dy * r * 0.94 - 0.03, base + h * 0.27
            if (i + k) % 3 == 0:
                with Group("enfeite") as toy:
                    controller((0, 0, 0), rnd.choice(("#e9e6df", "#ffb43a", "#5ad1c0")), (62, 0, rnd.uniform(-14, 14)))
                toy.root.location, toy.root.scale = (px, py - tall * 0.02, pz - tall * 0.01), (tall * 0.25,) * 3
            else:
                color = rnd.choice(("#e2322a", "#f0b83a", "#3a78e0", "#c23ad0"))
                ball((px, py, pz), tall * 0.032, mat(color, 0.12, 0.6, coat=1))
                lathe([(0.004, 0), (tall * 0.012, 0), (tall * 0.012, tall * 0.014), (0.004, tall * 0.014)], mat(GOLD, 0.2, 1), (px, py, pz + tall * 0.03), subsurf=0)
    line, n = [], 92
    for i in range(n):  # pisca-pisca em espiral
        t = i / (n - 1)
        level = t * tiers * 0.985
        k = min(tiers - 1, int(level))
        f = level - k
        base, r, h = z + tall * (0.11 + 0.158 * k), tall * (0.335 - 0.058 * k), tall * 0.3
        radius = r * (1.12 - 0.56 * f)
        a = t * 5.6 * 2 * math.pi
        point = (x + math.sin(a) * radius, y - math.cos(a) * radius, base + h * (0.13 + 0.42 * f))
        line.append(point)
        lampada(point, bulb * (1 - 0.25 * t), FESTA[i % len(FESTA)], 1 + i % 2)
    fio(line)
    estrela((x, y - tall * 0.02, z + tall * 1.055), tall * 0.092, 1, depth=tall * 0.035)
    for i in range(5):
        a = i * 2 * math.pi / 5
        lampada((x + math.sin(a) * tall * 0.1, y - tall * 0.045, z + tall * 1.055 + math.cos(a) * tall * 0.1), bulb * 0.45, "#fff2c0", 2)


def small_pine(x, y, z, tall, seed):
    rnd = random.Random(seed)
    green, snow = mat(rnd.choice(("#17473f", "#1a5247", "#143c3a")), 0.9), mat("#dcebff", 0.85)
    tube([(x, y, z), (x, y, z + tall * 0.2)], tall * 0.035, mat("#3a2418", 0.9))
    for k in range(4):
        r, h, base = tall * (0.27 - 0.055 * k), tall * 0.36, z + tall * (0.13 + 0.19 * k)
        lathe([(0.02, 0.02), (r, 0), (r * 0.94, h * 0.08), (r * 0.4, h * 0.6), (0.01, h)], green, (x, y, base), segments=14, subsurf=0)
        lathe([(r * 0.5, h * 0.46), (r * 0.99, h * 0.07), (r * 0.9, h * 0.17), (r * 0.42, h * 0.63), (0.01, h * 1.04)], snow, (x, y, base + h * 0.015), segments=14, subsurf=0)


def house(x, y, z, wide, tall, wall, seed):
    """Casinha com neve no telhado e janelas acesas."""
    rnd = random.Random(seed)
    deep, snow, wood = wide * 0.8, mat("#eef6ff", 0.85, coat=0.15), mat("#4a2c1c", 0.7)
    box((x, y, z + tall / 2), (wide, deep, tall), mat(wall, 0.8), bevel=0.03)
    peak = wide * 0.52
    plate([(-wide / 2, 0), (wide / 2, 0), (0, peak)], deep, mat(wall, 0.8), (x, y, z + tall - 0.01), bevel=0.01)
    roof = [(-wide * 0.66, -wide * 0.13), (0, peak * 1.02), (wide * 0.66, -wide * 0.13), (wide * 0.64, wide * 0.06), (0, peak * 1.34), (-wide * 0.64, wide * 0.06)]
    plate(roof[::-1], deep * 1.24, snow, (x, y, z + tall), bevel=wide * 0.045)
    box((x + wide * 0.27, y + deep * 0.1, z + tall + peak * 0.95), (wide * 0.15, wide * 0.15, peak * 0.9), mat("#7a3a2c", 0.9), bevel=0.02)
    ball((x + wide * 0.27, y + deep * 0.1, z + tall + peak * 1.42), (wide * 0.1, wide * 0.1, wide * 0.05), snow)
    front = y - deep / 2 - 0.01
    glow = mat("#ffc257", 0.4, glow=2.6)
    door = rnd.choice((-1, 1)) * wide * 0.24
    box((x + door, front, z + tall * 0.27), (wide * 0.2, 0.05, tall * 0.54), wood, bevel=0.02)
    box((x - door * 0.75, front, z + tall * 0.5), (wide * 0.3, 0.05, tall * 0.32), glow, bevel=0.015)
    for dx, dz, w, h in ((0, 0, wide * 0.022, tall * 0.33), (0, 0, wide * 0.31, tall * 0.03)):
        box((x - door * 0.75 + dx, front - 0.03, z + tall * 0.5 + dz), (w, 0.03, h), wood, bevel=0.004)
    disc(x, front - 0.01, z + tall + peak * 0.32, wide * 0.08, glow)
    ball((x - door * 0.75, front - 0.05, z + tall * 0.325), (wide * 0.19, 0.07, 0.035), snow)
    n = 11  # luzinhas na beira do telhado
    for i in range(n):
        u = (i / (n - 1)) * 2 - 1
        lampada((x + u * wide * 0.62, y - deep * 0.63, z + tall + peak * 1.02 * (1 - abs(u)) - wide * 0.13 * abs(u) - 0.02), wide * 0.026, FESTA[i % len(FESTA)], 1 + i % 2)


def snowman(x, y, z, s):
    """Boneco de neve de headset e controle na mão."""
    with Group("neve") as group:
        snow, coal = mat("#f4faff", 0.8, coat=0.25), mat("#1b1820", 0.4, coat=0.5)
        ball((0, 0, 0.42), (0.52, 0.5, 0.46), snow)
        ball((0, 0, 1.02), (0.39, 0.38, 0.35), snow)
        ball((0, 0, 1.52), (0.31, 0.3, 0.29), snow)
        lathe([(0.055, 0), (0.035, 0.12), (0.004, 0.3)], mat("#ff8a2a", 0.5), (0, -0.28, 1.5), (90, 0, 0))
        for side in (-1, 1):
            ball((side * 0.11, -0.27, 1.6), 0.035, coal)
            ball((side * 0.19, -0.25, 1.49), (0.05, 0.02, 0.03), mat("#ff9a9a", 0.7))
            lathe([(0.02, -0.05), (0.12, -0.05), (0.13, 0.04), (0.02, 0.05)], mat("#e0322a", 0.35, coat=0.6), (side * 0.32, 0, 1.54), (0, 90, 0))
            tube([(side * 0.34, -0.05, 1.12), (side * 0.52, -0.3, 1.0), (side * 0.2, -0.52, 0.98)], [0.035, 0.03, 0.03], mat("#5a3820", 0.8))
        tube([(math.cos(a) * 0.33, 0, 1.55 + math.sin(a) * 0.36) for a in [math.pi * i / 10 for i in range(11)]], 0.035, mat("#2a2a38", 0.35, coat=0.6))
        for i in range(5):
            a = math.radians(-32 + i * 16)
            ball((math.sin(a) * 0.17, -0.29, 1.43 - math.cos(a) * 0.03), 0.018, coal)
        scarf = mat("#c8231c", 0.8)
        tube([(math.sin(a) * 0.3, -math.cos(a) * 0.3, 1.27) for a in [2 * math.pi * i / 16 for i in range(17)]], 0.075, scarf)
        tube([(0.16, -0.3, 1.24), (0.24, -0.42, 1.02), (0.26, -0.44, 0.8)], [0.07, 0.08, 0.07], scarf)
        controller((0, -0.56, 0.99), "#2b2b38", (38, 0, 0))
    group.root.location, group.root.scale = (x, y, z), (s,) * 3
    group.root.rotation_euler = (0, 0, math.radians(14))


def village(center=X, sky=(-3, 13), tall=2.92):
    """Noite de Natal na vila: aurora, casas, pinheiros e a árvore grande no meio."""
    from banners import aurora_ribbon, halo, sparks, stars

    rnd = random.Random(25)
    plate([(-110, -40), (110, -40), (110, 70), (-110, 70)], 0.02, fade("#1d4a86", "#050a22", *sky), (0, 70, 0), bevel=0)
    stars(420, 66, 25, "#eaf4ff", (50, 24), (0.04, 0.15))
    aurora_ribbon((-40, 38, 46, 0.4, 3.0), "#3dffb8", "#5a5dff", 11, 0.55)
    aurora_ribbon((-34, 40, 40, 2.6, 4.6), "#46f0d8", "#b04dff", 9, 0.34)
    ridge(34, -3.0, 6.2, 1.25, 18, fade("#4f7fb8", "#dcefff", -3, 3.8), 40)
    ridge(24, -3.0, 3.6, 1.2, 7, fade("#3a659c", "#b8d6f6", -3, 1.6), 34)
    snow, blue = mat("#eaf4ff", 0.9), mat("#c6dcf8", 0.95)
    box((0, 8, -2.35), (80, 40, 0.5), snow, bevel=0)
    for i in range(34):  # montes de neve
        x, y = rnd.uniform(-17, 19), rnd.uniform(1.5, 16)
        ball((x, y, -2.15), (rnd.uniform(1.4, 3.2), rnd.uniform(0.8, 1.6), rnd.uniform(0.25, 0.6)), rnd.choice((snow, blue)))
    for i in range(44):
        x, y = rnd.uniform(-17, 19), rnd.uniform(7, 17)
        if abs(x - center) > 1.5 or y > 12:
            small_pine(x, y, -2.1, rnd.uniform(1.7, 3.2), i)
    for x, y, w, h, wall, seed in ((center - 9.3, 3.4, 1.9, 1.15, "#8a3b30", 1), (center - 6.5, 5.2, 1.7, 1.25, "#3d5a86", 2), (center - 3.7, 3.7, 1.75, 1.1, "#a8683a", 3), (center + 3.5, 3.5, 1.9, 1.2, "#7a3048", 4), (center + 6.4, 4.8, 1.8, 1.2, "#3f6b5a", 5), (center - 12.6, 5.0, 1.9, 1.2, "#5a4a86", 6), (center + 9.6, 4.4, 1.9, 1.1, "#8a5a30", 7)):
        house(x, y, -2.1, w, h, wall, seed)
        area((x, y - 1.6, -1.2), (x, y - 5, -2.2), 0.8, 34, "#ffb65a")
    tree(center, 1.1, -2.12, tall, 3)
    halo(center, 2.4, -0.6, 3.0, "#ffcf7a", 0.3, power=2)
    papers = (("#c8231c", GOLD), ("#1f6b8a", "#f2efe6"), ("#2f7a4a", "#e2322a"), ("#6a3aa8", GOLD), ("#e0a83c", "#c8231c"))
    for i, (dx, dy, s, t) in enumerate(((-1.35, -0.5, 0.52, 14), (-0.8, -0.95, 0.44, -10), (1.3, -0.45, 0.56, -18), (0.72, -1.0, 0.42, 12), (1.85, -0.05, 0.42, 30))):
        gift(center + dx, 1.1 + dy, -2.1, s, *papers[i], t, rnd.uniform(0.7, 1.0))
    snowman(center - 2.35, 0.5, -2.12, 0.92)
    for x, y in ((center - 5.0, 1.6), (center + 2.6, 1.7), (center + 7.6, 2.0), (center - 8.0, 2.0)):  # lampiões
        iron = mat("#1d2436", 0.4, 0.7)
        tube([(x, y, -2.1), (x, y, -0.62)], 0.045, iron)
        lathe([(0.02, 0), (0.12, 0), (0.15, 0.24), (0.02, 0.24)], mat("#ffd27a", 0.3, glow=3.2), (x, y, -0.62), subsurf=0, segments=6)
        lathe([(0.02, 0), (0.2, 0), (0.02, 0.17)], iron, (x, y, -0.38), subsurf=0, segments=6)
        ball((x, y, -0.27), (0.15, 0.15, 0.06), snow)
        halo(x, y - 0.1, -0.5, 0.95, "#ffb84a", 0.6, power=2)
        area((x, y - 0.4, -0.5), (x, y - 1, -2.2), 0.3, 26, "#ffb65a")
    sparks(130, (center, 0.2, -0.2), (4.5, 2.4), "#fff2d0", 12, 0.013)
    area((-9, -7, 7), (0, 2, -1.5), 5, 1500, "#8fb4ff")
    area((center + 6, 6, 6), (center, 1, -0.6), 4, 900, "#6fe8d8")
    area((center - 1.5, -4.5, 1.6), (center, 1.1, -0.7), 2.2, 330, "#ffd9a8")


SCALE = float(os.environ.get("ESCALA", 1))


def shot(path, size, samples, ambient=0.3, transparent=False, view="AgX"):
    size = [round(v * SCALE) for v in size]
    render(str(path), *size, samples, ambient, transparent, "#5b6f9c", view)


def lights_of(path, size, reach=1.0):
    passadas(path, lambda p: shot(p, size, 8, 0.0, True, "Standard"), reach=reach)


def banner(out, samples):
    village()
    camera((0, -13.5, -0.1), (0, 0, -0.32), 38)
    shot(out / "banner-natal.png", (2400, 600), samples)
    lights_of(out / "banner-natal-luz", (2400, 600), 0.55)


def scene(out, samples):
    village(0, (-3, 11), 3.55)
    camera((0, -13.5, 0.55), (0, 0, -0.28), 37)
    shot(out / "cena-natal.png", (2400, 1350), samples)
    lights_of(out / "cena-natal-luz", (2400, 1350), 0.6)


def salon(out, samples):
    """O pinheiro que fica no quarto do Salão, por cima da parede e do chão da sala."""
    import amizade

    x, y = -3.42, 0.35
    tree(x, y, 0.0, 2.95, 5, 0.047)
    for i, (dx, dy, s, t, paper, ribbon) in enumerate(((-0.78, -0.55, 0.46, 16, "#c8231c", GOLD), (0.62, -0.62, 0.5, -14, "#1f6b8a", "#f2efe6"), (-0.2, -0.95, 0.4, -6, "#6a3aa8", GOLD))):
        gift(x + dx, y + dy, 0, s, paper, ribbon, t, 0.8 + 0.1 * (i % 2))
    case((x + 1.0, y - 0.35, 0.24), "#2f7a4a", (-10, 0, 0), (0.34, 0.08, 0.48), "disco", False)
    floor = box((0, -1, -0.03), (16, 8, 0.06), mat("#3a2418", 0.6), bevel=0)
    floor.is_shadow_catcher = True
    amizade.lights(3)
    camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
    size = (2000, 760)
    render(str(out / "sala-pinheiro.png"), *size, samples, 0.42)
    lights_of(out / "sala-pinheiro-luz", size, 0.5)


def wreath(out, samples):
    """Moldura Guirlanda Encantada."""
    rnd = random.Random(12)
    greens = [mat(c, 0.7) for c in ("#1c6b43", "#268a55", "#17573a", "#2f9a60")]
    torus(1.09, 0.1, mat("#174a33", 0.8))
    for i in range(430):  # agulhas
        a = rnd.uniform(0, 2 * math.pi)
        out_ward = rnd.uniform(-1, 1)
        r = 1.09 + out_ward * 0.07
        lean = math.degrees(a) + (62 if i % 2 else 118) + rnd.uniform(-16, 16) + (0 if out_ward > 0 else 180)
        lathe([(0.004, 0), (0.036, 0.05), (0.03, 0.14), (0.003, rnd.uniform(0.21, 0.29))], greens[i % 4], (math.sin(a) * r, rnd.uniform(-0.12, 0.02), math.cos(a) * r), (rnd.uniform(4, 24), lean, 0), segments=8, subsurf=0)
    gold, red, snow = mat(GOLD, 0.18, 1, coat=0.4), mat("#d8261c", 0.2, coat=1), mat("#f4faff", 0.8, coat=0.2)
    for i, a, x, z in around(9, 1.1, 0.35):
        if z < -0.85:
            continue
        for dx, dz in ((-0.045, 0), (0.045, 0.01), (0, 0.075)):
            ball((x + dx, -0.17, z + dz), 0.046, red)
    for i, a, x, z in around(7, 1.1, 0.7):
        if z > -0.9:
            ball((x, -0.16, z), 0.068, gold if i % 2 else mat("#3a78e0", 0.15, 0.6, coat=1))
    for i in range(26):  # neve por cima
        a = rnd.uniform(-1.25, 1.25)
        r = 1.15 + rnd.uniform(-0.03, 0.05)
        ball((math.sin(a) * r, rnd.uniform(-0.12, 0), math.cos(a) * r), (rnd.uniform(0.05, 0.1), 0.06, rnd.uniform(0.03, 0.05)), snow)
    for i, a, x, z in around(20, 1.09, 0.16):
        if z > -0.98:
            lampada((x, -0.2, z), 0.036, FESTA[i % len(FESTA)], 1 + i % 2)
    bow(0, -0.2, -1.06, 0.36, mat("#c8231c", 0.35, coat=0.7))
    with Group("controle") as toy:
        controller((0, 0, 0), "#f2efe6", (68, 0, 0))
    toy.root.location, toy.root.scale = (0, -0.4, -1.13), (0.86,) * 3
    estrela((0, -0.2, 1.13), 0.19, 1, depth=0.06)
    area((-3, -7, 5), (0, 0, 0), 4, 640, "#fff3df")
    area((5, -6, -1), (0, 0, 0), 4, 420, "#cfdcff")
    area((0, -9, 1), (0, 0, 0), 6, 190, "#ffffff")
    area((0, 4, 5), (0, 0, 0), 2, 500, "#ffb04a")
    camera((0, -30, 0), (0, 0, 0), 338)
    size = (512, 512)
    render(str(out / "moldura-natal.png"), *size, samples)
    lights_of(out / "moldura-natal-luz", size, 0.75)


def package(out, samples, part):
    """A caixa do presente em duas peças alinhadas: o corpo aberto e aceso por dentro, e a tampa com laço."""
    paper, ribbon, gold = mat("#17406e", 0.35, coat=0.7), mat("#d8261c", 0.3, coat=0.8), mat("#f0bc4e", 0.35, 0.35, coat=0.5, glow=0.3)
    w, d, h = 2.3, 1.75, 1.5
    if part == "corpo":
        for y in (-d / 2, d / 2):
            box((0, y, h / 2), (w, 0.08, h), paper, bevel=0.03)
        for x in (-w / 2, w / 2):
            box((x, 0, h / 2), (0.08, d, h), paper, bevel=0.03)
        box((0, 0, h * 0.5), (w - 0.1, d - 0.1, 0.05), mat("#ffd98a", 0.4, glow=7), bevel=0)
        box((0, -d / 2 - 0.045, h / 2), (0.42, 0.03, h), ribbon, bevel=0.01)
        box((w / 2 + 0.045, 0, h / 2), (0.03, 0.38, h), ribbon, bevel=0.01)
        rnd = random.Random(8)
        for i, (x, z) in enumerate(((-0.86, 1.05), (-0.5, 0.62), (-0.9, 0.3), (0.52, 1.0), (0.92, 0.6), (0.55, 0.26), (-0.47, 1.2), (0.94, 1.18))):  # estampa
            if i % 2:
                plate(star_points(0.11), 0.02, gold, (x, -d / 2 - 0.05, z), (0, rnd.uniform(-20, 20), 0), 0.006)
            else:
                a, b = 0.036, 0.11
                plate([(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)], 0.02, gold, (x, -d / 2 - 0.05, z), (0, rnd.uniform(-14, 14), 0), 0.006)
        area((0, 0, h * 0.7), (0, 0, 4), 1.2, 160, "#ffd27a")
    else:
        box((0, 0, h + 0.08), (w + 0.2, d + 0.2, 0.36), paper, bevel=0.05)
        box((0, 0, h + 0.09), (0.44, d + 0.24, 0.37), ribbon, bevel=0.012)
        box((0, 0, h + 0.09), (w + 0.24, 0.4, 0.37), ribbon, bevel=0.012)
        bow(0, -0.1, h + 0.34, 0.92, ribbon, tails=False)
        ball((0, -0.32, h + 0.38), (0.15, 0.1, 0.15), gold)
    area((-3.6, -5.0, 5.4), (0, 0, 0.8), 3.2, 520, "#fff1dc")
    area((4.4, -3.6, 2.2), (0, 0, 0.8), 3.0, 300, "#a9c6ff")
    area((2.8, 3.6, 4.4), (0, 0, 1.2), 1.6, 620, "#8fd8ff")
    area((-3.4, 3.2, 3.0), (0, 0, 1.0), 1.6, 420, "#ffd9a0")
    camera((1.1, -13.0, 4.6), (0.02, 0.1, 1.3), 104)
    render(str(out / f"caixa-natal-{part}.png"), 800, 800, samples)


if __name__ == "__main__":
    out = Path(sys.argv[1])
    samples = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    for name in sys.argv[3:] or ["moldura", "caixa", "sala", "banner", "cena"]:
        if name == "caixa":
            for part in ("corpo", "tampa"):
                reset()
                package(out, samples, part)
            continue
        reset()
        {"banner": banner, "cena": scene, "sala": salon, "moldura": wreath}[name](out, samples)
