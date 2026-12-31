"""Baú do ano (ADR-091): quatro baús que se abrem e a moldura de cada estilo.

Uso: python scripts/arte/bau.py <pasta> [amostras] [nomes…]
Baús saem em quadros (a tampa subindo); molduras têm o centro vazado, para a foto. Os banners dos
estilos ficam em `banners.py`. Arte própria.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403

GOLD = "#e0a83c"
ANGLES = (0, 5, 16, 34, 56, 78, 95, 104)

# madeira, metal, (aspereza, metálico), joia, brilho interno
CHESTS = {
    "madeira": ("#7a4b29", "#4b4b52", (0.5, 0.9), "#c9c4b8", "#ffcf87"),
    "prata": ("#24405e", "#cfd6de", (0.25, 1.0), "#5ad1f0", "#bfe8ff"),
    "ouro": ("#7d1f1a", "#e6b045", (0.22, 1.0), "#ff5a36", "#ffd27a"),
    "lendario": ("#17131f", "#f2c45c", (0.18, 1.0), "#b06bff", "#ffe6a8"),
}


def dome(radius, width, material, x=0.0, inner=0.0, squash=0.86):
    """Meia-lua em (y, z) puxada ao longo de x: a tampa e as cintas dela."""
    arc = [(math.cos(math.pi * i / 28) * radius, math.sin(math.pi * i / 28) * radius * squash) for i in range(29)]
    if inner:
        arc += [(math.cos(math.pi * i / 28) * inner, math.sin(math.pi * i / 28) * inner * squash) for i in range(28, -1, -1)]
    plate(arc, width, material, (x, 0, 0), (0, 0, 90), 0.02)


def chest(kind, angle):
    wood, metal, (rough, metallic), gem, light = CHESTS[kind]
    legend = kind == "lendario"
    planks, band = mat(wood, 0.45, coat=0.35), mat(metal, rough, metallic)
    dark = mat("#120d0a", 0.8)
    w, d, h = 2.5, 1.5, 1.05
    opened = angle / ANGLES[-1]
    # Corpo oco
    for y in (-d / 2, d / 2):
        for k in range(3):
            box((0, y, 0.2 + k * 0.33), (w, 0.12, 0.32), planks, bevel=0.03)
    for x in (-w / 2, w / 2):
        box((x, 0, 0.53), (0.12, d, h), planks, bevel=0.03)
    box((0, 0, 0.1), (w, d, 0.1), dark)
    straps = (-0.78, 0.78) if kind == "madeira" else (-1.16, -0.62, 0.62, 1.16)
    for x in straps:
        box((x, -d / 2 - 0.05, 0.53), (0.2, 0.07, h + 0.02), band, bevel=0.02)
        for z in (0.2, 0.86):
            ball((x, -d / 2 - 0.1, z), 0.045, band)
    for y in (-d / 2 - 0.05, d / 2 + 0.05):
        box((0, y, h - 0.03), (w + 0.16, 0.08, 0.13), band, bevel=0.02)
        box((0, y, 0.09), (w + 0.16, 0.08, 0.13), band, bevel=0.02)
    for x in (-w / 2 - 0.05, w / 2 + 0.05):
        box((x, 0, h - 0.03), (0.08, d + 0.16, 0.13), band, bevel=0.02)
        lathe([(0.14, -0.03), (0.2, -0.03), (0.2, 0.03), (0.14, 0.03)], band, (x * 1.03, 0, 0.55), (0, 90, 0))
    if kind in ("ouro", "lendario"):
        for x in (-1, 1):
            for y in (-1, 1):
                ball((x * 1.2, y * 0.72, 0.02), (0.18, 0.18, 0.14), band)
    if legend:
        rune = mat("#a85cff", 0.4, glow=2.6)
        for x in (-0.36, 0.36):
            plate([(0, 0.2), (0.1, 0), (0, -0.2), (-0.1, 0)], 0.015, rune, (x, -d / 2 - 0.075, 0.5), bevel=0.005)
            tube([(x - 0.14, -d / 2 - 0.08, 0.78), (x + 0.14, -d / 2 - 0.08, 0.78)], 0.016, rune)
            tube([(x - 0.14, -d / 2 - 0.08, 0.24), (x + 0.14, -d / 2 - 0.08, 0.24)], 0.016, rune)
    # Tampa, girando na dobradiça de trás
    with Group("tampa") as lid:
        with Group("casco") as hull:
            dome(d / 2 + 0.06, w + 0.08, planks, inner=d / 2 - 0.08)
            for x in (-w / 2, w / 2):
                dome(d / 2 + 0.03, 0.1, planks, x)
            for x in straps:
                dome(d / 2 + 0.12, 0.16, band, x, d / 2 + 0.02)
            box((0, -d / 2 - 0.05, 0.05), (w + 0.18, 0.1, 0.13), band, bevel=0.02)
            box((0, -d / 2 - 0.12, -0.02), (0.44, 0.1, 0.46), band, bevel=0.05)
            ball((0, -d / 2 - 0.19, 0.0), (0.14, 0.08, 0.17), mat(gem, 0.08, coat=1, glow=1.2 if kind != "madeira" else 0))
            if legend:
                for x, tall in ((-0.36, 0.2), (0, 0.34), (0.36, 0.2)):
                    lathe([(0.09, 0), (0.12, tall * 0.4), (0.01, tall)], band, (x, 0, d / 2 * 0.86 + 0.08), subsurf=0, segments=6)
                    ball((x, 0, d / 2 * 0.86 + 0.12 + tall), 0.07, mat(gem, 0.08, coat=1, glow=2.5))
        hull.root.parent = lid.root
        hull.root.location = (0, -d / 2, 0)
    lid.root.location = (0, d / 2, h + 0.04)
    lid.root.rotation_euler = (math.radians(-angle), 0, 0)
    if opened > 0.02:
        box((0, 0, 0.62), (w - 0.2, d - 0.2, 0.05), mat(light, 0.5, glow=2 + 9 * opened), bevel=0.02)
        for i in range(16):
            a = i * 2.4
            r = 0.16 + (i % 5) * 0.12
            ball((math.cos(a) * r * 1.7, math.sin(a) * r * 0.8, 0.74 + (i % 3) * 0.07), 0.13, mat(GOLD if i % 3 else gem, 0.2, 0.9, glow=0.4))
        area((0, -0.1, 0.8), (0, 0.1, 4), 1.6, 130 * opened, light)
        area((0, -0.1, 1.3), (0, 0.9, 1.8), 1.0, 60 * opened, light)


def chest_scene(kind, angle):
    chest(kind, angle)
    area((-3.6, -5.0, 5.4), (0, 0, 0.8), 3.2, 520, "#fff1dc")
    area((4.4, -3.6, 2.2), (0, 0, 0.8), 3.0, 260, "#c9d6ff" if kind != "lendario" else "#c79bff")
    area((2.8, 3.6, 4.4), (0, 0, 1.2), 1.6, 620, "#ffb04a")
    area((-3.4, 3.2, 3.0), (0, 0, 1.0), 1.6, 420, "#ffd9a0")
    camera((1.3, -13.0, 5.4), (0.02, 0.1, 1.2), 108)


def torus(radius, thick, material, y=0.0, depth=1.0):
    lathe([(radius + math.cos(i * math.pi / 5) * thick, y + math.sin(i * math.pi / 5) * thick * depth) for i in range(10)], material, rot=(90, 0, 0), segments=96, ring=True)


def around(count, radius, start=0.0):
    for i in range(count):
        a = 2 * math.pi * i / count + start
        yield i, a, math.sin(a) * radius, math.cos(a) * radius


def frame_explorador():
    brass, teal = mat("#d9a441", 0.25, 1), mat("#1f8f8a", 0.3, 0.6, coat=0.5)
    torus(1.12, 0.1, teal)
    torus(1.03, 0.035, brass, 0.06)
    torus(1.22, 0.035, brass, 0.06)
    for i, a, x, z in around(24, 1.12):
        if i % 6:
            box((x, -0.11, z), (0.03, 0.03, 0.1), brass, (0, math.degrees(a), 0), 0.008)
    for i, a, x, z in around(4, 1.2):
        long = 0.34 if i == 0 else 0.24
        plate([(0, long), (0.13, 0), (0, -0.16), (-0.13, 0)], 0.05, brass, (x, -0.12, z), (0, math.degrees(a), 0), 0.02)
        ball((x, -0.2, z), 0.06, mat("#e2552c" if i == 0 else "#eafff9", 0.1, coat=1, glow=0.6))


def frame_especialista():
    gold, amber = mat(GOLD, 0.2, 1), mat("#ff7a10", 0.08, coat=1, glow=0.35)
    torus(1.06, 0.06, gold)
    torus(1.24, 0.04, gold)
    for i, a, x, z in around(12, 1.15):
        if i % 2:
            box((x, 0, z), (0.05, 0.08, 0.18), gold, (0, math.degrees(a), 0), 0.015)
        else:
            tall = 0.3 if i == 0 else 0.2
            plate([(0, tall), (0.09, 0.02), (0, -0.12), (-0.09, 0.02)], 0.06, amber, (x * 1.03, -0.06, z * 1.03), (0, math.degrees(a), 0), 0.03)
            ball((x * 0.94, -0.08, z * 0.94), 0.05, gold)


def frame_conquistador():
    gold, red = mat("#efbd4e", 0.2, 1), mat("#c8281e", 0.08, coat=1, glow=0.8)
    torus(1.07, 0.075, mat("#7d1f1a", 0.3, coat=0.7))
    torus(1.0, 0.03, gold, 0.06)
    leaf = [(0, 0.25), (0.08, 0.1), (0.07, -0.06), (0, -0.14), (-0.07, -0.06), (-0.08, 0.1)]
    for side in (-1, 1):
        for k in range(10):
            a = side * (2.86 - k * 0.255)
            for r, tilt in ((1.13, 34), (1.25, 62)):
                plate(leaf, 0.025, gold, (math.sin(a) * r, -0.08, math.cos(a) * r), (0, math.degrees(a) - side * (90 - tilt), 0), 0.018)
    plate([(-0.36, -0.06), (0.36, -0.06), (0.44, 0.3), (0.2, 0.12), (0, 0.4), (-0.2, 0.12), (-0.44, 0.3)], 0.06, gold, (0, -0.14, 1.12), bevel=0.025)
    for x, z in ((0, 1.2), (-0.25, 1.14), (0.25, 1.14)):
        ball((x, -0.23, z), 0.065 if x else 0.09, red)
    ball((0, -0.12, -1.14), (0.14, 0.09, 0.14), red)


def frame_companheiro():
    colors = (mat("#2f7fd6", 0.25, 0.7, coat=0.5), mat("#f08a2c", 0.25, 0.7, coat=0.5))
    for k, color in enumerate(colors):
        points = []
        for i in range(145):
            t = 2 * math.pi * i / 144
            wave = t * 8 + k * math.pi
            r = 1.14 + 0.085 * math.cos(wave)
            points.append((math.sin(t) * r, 0.085 * math.sin(wave), math.cos(t) * r))
        tube(points, 0.062, color, caps=False, bezier=False)
    gold = mat(GOLD, 0.22, 1)
    for i, a, x, z in around(4, 1.14, math.pi / 4):
        ball((x, -0.06, z), 0.13, gold)
        ball((x, -0.17, z), 0.065, mat("#fff0cf", 0.1, coat=1, glow=1.4))
    heart = []
    for i in range(40):
        t = 2 * math.pi * i / 40
        heart.append((0.0165 * 16 * math.sin(t) ** 3, 0.0165 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    for _ in range(4):
        heart = [tuple((heart[i - 1][k] + 2 * heart[i][k] + heart[(i + 1) % 40][k]) / 4 for k in (0, 1)) for i in range(40)]
    plate(heart, 0.07, mat("#d8301a", 0.15, coat=1), (0, -0.16, 1.2), bevel=0.04)


def frame_guardiao():
    stone, gold = mat("#6a4bb8", 0.35, 0.3, coat=0.5), mat(GOLD, 0.22, 1)
    torus(1.08, 0.085, stone)
    torus(1.0, 0.03, gold, 0.06)
    for i, a, x, z in around(20, 1.2):
        if i not in (0, 1, 19):
            box((x, 0, z), (0.17, 0.14, 0.15), stone, (0, math.degrees(a), 0), 0.02)
    torus(1.12, 0.022, gold, 0.09)
    outline = [(-0.27, 0.24), (0, 0.33), (0.27, 0.24), (0.27, -0.02), (0.16, -0.24), (0, -0.35), (-0.16, -0.24), (-0.27, -0.02)]
    plate([(x * 1.18, z * 1.18) for x, z in outline], 0.05, gold, (0, -0.1, 1.17), bevel=0.02)
    plate(outline, 0.06, mat("#2a1b4d", 0.25, coat=0.8), (0, -0.14, 1.17), bevel=0.02)
    plate([(0, 0.16), (0.1, 0), (0, -0.18), (-0.1, 0)], 0.04, mat("#c78bff", 0.08, coat=1, glow=2.2), (0, -0.22, 1.18), bevel=0.02)


def frame_cabra():
    """Prêmio do Ano da Cabra (ADR-094)."""
    from adornos import goat_horn

    red, gold, wool = mat("#c8231c", 0.3, coat=0.8), mat(GOLD, 0.22, 1), mat("#f6efe0", 0.95)
    torus(1.1, 0.085, red)
    torus(1.0, 0.026, gold, -0.05)
    torus(1.2, 0.022, gold, -0.03)
    for i, a, x, z in around(12, 1.12, math.pi / 12):
        if z < 0.95:
            for dx, dz, r in ((-0.07, 0, 0.05), (0, 0.045, 0.065), (0.07, 0, 0.05)):
                ball((x + dx, -0.1, z + dz), (r, 0.04, r), gold)
    # cabeça da cabra no alto, chifres abraçando a moldura
    y = -0.16
    ball((0, y, 1.08), (0.17, 0.12, 0.2), wool)
    ball((0, y - 0.07, 0.94), (0.11, 0.1, 0.12), mat("#efdcc4", 0.8))
    ball((0, y - 0.16, 0.95), (0.035, 0.02, 0.024), mat("#3a2a24", 0.4))
    tube([(0, y - 0.04, 0.85), (0, y - 0.04, 0.7)], [0.05, 0.008], wool)
    for side in (-1, 1):
        ball((side * 0.075, y - 0.115, 1.1), (0.026, 0.02, 0.034), mat("#1d1512", 0.2, coat=1))
        tube([(side * 0.15, y, 1.12), (side * 0.3, y, 1.07), (side * 0.38, y, 0.97)], [0.05, 0.07, 0.015], wool)
        goat_horn((side * 0.06, y - 0.02, 1.24), side, 0.36, mat("#c79a5e", 0.4, coat=0.6))
    for i in range(7):
        a = i * 0.9
        ball((math.sin(a) * 0.09, y - 0.05, 1.25 + math.cos(a) * 0.05), 0.07, wool)
    for x, z in ((0, -1.13),):
        ball((x, -0.14, z), 0.13, gold)
        box((x, -0.265, z - 0.03), (0.14, 0.02, 0.028), mat("#3a2a24", 0.5), bevel=0.006)


def frame_eclipse():
    """A do baú lendário: o disco escuro, a coroa de fogo atrás dele e as teclas em órbita."""
    dark, gold = mat("#1a1420", 0.28, 0.4, coat=0.9), mat(GOLD, 0.2, 1)
    fire = (mat("#e8380a", 0.6, glow=0.55), mat("#ff7a10", 0.6, glow=0.6), mat("#ffb02e", 0.6, glow=0.65))
    torus(1.09, 0.1, dark)
    torus(1.0, 0.024, mat("#ffb63c", 0.4, glow=1.6), -0.05)
    torus(1.18, 0.03, fire[1], 0.04)
    for layer, (count, tall, wide) in enumerate(((22, 0.27, 0.15), (28, 0.19, 0.11), (36, 0.11, 0.07))):  # a coroa: línguas de fogo
        for i, a, x, z in around(count, 1.17, layer * 0.11):
            long = tall * (0.72 + 0.28 * math.sin(i * 2.4 + layer) + 0.12 * math.sin(i * 5.1))
            bend = wide * (0.9 + 0.5 * math.sin(i * 1.3))
            tongue = [(-wide, -0.04), (-wide * 0.72, long * 0.34), (-wide * 0.1 + bend * 0.3, long * 0.72), (bend, long)]
            tongue += [(wide * 0.5 + bend * 0.12, long * 0.6), (wide * 0.95, long * 0.26), (wide, -0.04)]
            plate(tongue, 0.02, fire[layer], (x, 0.2 - layer * 0.05, z), (0, math.degrees(a), 0), 0.008)
    face, mark = mat("#33261f", 0.35, coat=0.7), mat("#ffb63c", 0.3, glow=1.7)
    for i, a, x, z in around(6, 1.1, math.pi / 6):  # teclas com o direcional aceso
        turn = math.degrees(a)
        box((x, -0.13, z), (0.27, 0.14, 0.27), gold, (0, turn, 0), 0.05)
        box((x, -0.2, z), (0.2, 0.06, 0.2), face, (0, turn, 0), 0.03)
        for size in ((0.13, 0.042), (0.042, 0.13)):
            box((x, -0.235, z), (size[0], 0.03, size[1]), mark, (0, turn, 0), 0.008)
    for i, a, x, z in around(6, 1.1):  # rubis entre elas
        ball((x, -0.11, z), (0.08, 0.05, 0.08), gold)
        ball((x, -0.15, z), (0.055, 0.04, 0.055), mat("#e8240c", 0.06, coat=1, glow=0.7))
    # o anel de diamante: o primeiro raio de sol que escapa
    ball((0.76, -0.2, 0.86), 0.075, mat("#fff6dc", 0.3, glow=12))
    for turn, long in ((0, 0.4), (90, 0.4), (45, 0.2), (135, 0.2)):
        plate([(0, long), (0.022, 0), (0, -long), (-0.022, 0)], 0.01, mat("#ffe9b0", 0.4, glow=7), (0.76, -0.24, 0.86), (0, turn, 0), 0)


def corona(path):
    """A luz da coroa em volta da moldura, por trás dela."""
    from PIL import Image, ImageFilter

    art = Image.open(path).convert("RGBA")
    light = Image.new("RGBA", art.size, (0, 0, 0, 0))
    for blur, color, power in ((26, (255, 92, 16), 0.75), (10, (255, 158, 48), 0.6)):
        halo = Image.new("RGBA", art.size, color + (0,))
        halo.putalpha(art.getchannel("A").filter(ImageFilter.GaussianBlur(blur)).point(lambda v, power=power: round(v * power)))
        light.alpha_composite(halo)
    light.alpha_composite(art)
    light.save(path)


def frame_scene(name):
    FRAMES[name]()
    area((-3, -7, 5), (0, 0, 0), 4, 640, "#fff3df")
    area((5, -6, -1), (0, 0, 0), 4, 420, "#cfdcff")
    area((0, -9, 1), (0, 0, 0), 6, 190, "#ffffff")
    area((0, 4, 5), (0, 0, 0), 2, 500, "#ffb04a")
    camera((0, -30, 0), (0, 0, 0), 338)


FRAMES = {"explorador": frame_explorador, "especialista": frame_especialista, "conquistador": frame_conquistador, "companheiro": frame_companheiro, "guardiao": frame_guardiao, "cabra": frame_cabra, "eclipse": frame_eclipse}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    samples = int(sys.argv[2]) if len(sys.argv) > 2 else 48
    names = sys.argv[3:] or [*(f"bau-{k}" for k in CHESTS), *(f"moldura-{k}" for k in FRAMES)]
    for name in names:
        kind, _, rest = name.partition("-")
        if kind == "bau":
            only, _, frame = rest.partition("@")
            for index, angle in enumerate(ANGLES):
                if frame and int(frame) != index:
                    continue
                reset()
                chest_scene(only, angle)
                render(str(out / f"bau-{only}-{index}.png"), 560, 560, samples)
        elif kind == "moldura":
            reset()
            frame_scene(rest)
            # O fogo do Eclipse pede a cor cheia; as outras são metal e pedra.
            render(str(out / f"{name}.png"), 512, 512, samples, view="Standard" if rest == "eclipse" else "AgX")
            if rest == "eclipse":
                corona(out / f"{name}.png")
