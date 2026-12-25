"""Paisagens da Retrospectiva e emblemas do estilo de jogador.

Uso: python scripts/arte/horizonte.py <pasta> [largura] [amostras] [nomes…]
Um guardião de capa olha a cidadela dos livros: maquete em camadas, arte própria.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from amizade import trophy  # noqa: E402, F401
from base import *  # noqa: E402,F403

GOLD = "#e0a83c"
WIDE = False  # Faixa larga: os banners do perfil.


def flat(color, strength=1.0):
    """Cor chapada, sem depender de luz: as camadas distantes já trazem a névoa na cor."""
    material = bpy.data.materials.new("camada")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    glow = tree.nodes.new("ShaderNodeEmission")
    glow.inputs[0].default_value, glow.inputs[1].default_value = (*rgb(color), 1), strength
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(glow.outputs[0], out.inputs[0])
    return material


def fade(bottom, top, low, high, strength=1.0):
    """Degradê vertical em altura do mundo: a base de cada serra some na névoa."""
    material = flat(bottom, strength)
    tree = material.node_tree
    glow = next(n for n in tree.nodes if n.type == "EMISSION")
    place = tree.nodes.new("ShaderNodeNewGeometry")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    span = tree.nodes.new("ShaderNodeMapRange")
    span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = low, high
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    ramp.color_ramp.elements[0].color = (*rgb(bottom), 1)
    ramp.color_ramp.elements[1].color = (*rgb(top), 1)
    tree.links.new(place.outputs["Position"], split.inputs[0])
    tree.links.new(split.outputs[2], span.inputs["Value"])
    tree.links.new(span.outputs["Result"], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], glow.inputs[0])
    return material


def ridge(y, base, height, rough, seed, material, width):
    """Serra recortada: soma de ondas e picos, com a mesma forma a cada execução."""
    rnd = random.Random(seed)
    waves = [(rnd.uniform(0.6, 1.4) * 2 ** i, rnd.uniform(0, 6.28), 0.55 ** i) for i in range(6)]
    line = []
    for i in range(241):
        u = i / 240 * 2 - 1
        h = sum(a * (1 - abs(math.sin(u * 3.1 * f + p))) for f, p, a in waves) / 2.1
        line.append((u * width, base + height * h ** rough))
    plate([(-width, base - 12), *line, (width, base - 12)], 0.02, material, (0, y, 0), bevel=0)


def disc(x, y, z, radius, material):
    plate([(math.cos(a / 64 * 6.2832) * radius, math.sin(a / 64 * 6.2832) * radius) for a in range(64)], 0.02, material, (x, y, z), bevel=0)


def tower(x, y, z, width, height, stone, roof, window):
    box((x, y, z + height / 2), (width, width, height), stone, bevel=0.03)
    box((x, y, z + height), (width * 1.25, width * 1.25, width * 0.22), stone, bevel=0.03)
    lathe([(width * 0.82, 0), (width * 0.05, width * 2.1), (0.01, width * 2.3)], roof, (x, y, z + height + width * 0.1), subsurf=0, segments=6)
    for k in range(max(1, int(height / (width * 0.95)))):
        box((x, y - width / 2, z + width * 0.7 + k * width * 0.9), (width * 0.16, 0.06, width * 0.36), window, bevel=0.01)


def citadel(x, y, z, scale, stone, roof, window):
    """A cidadela: torres em volta de uma nave alta, como lombadas numa estante."""
    layout = [(-2.6, 1.5, 0.55), (-1.8, 2.7, 0.7), (-0.95, 2.0, 0.6), (0, 4.4, 1.0), (1.0, 2.5, 0.66), (1.8, 3.3, 0.6), (2.6, 1.8, 0.62)]
    for i, (dx, h, w) in enumerate(layout):
        tower(x + dx * scale, y + (i % 2) * scale, z, w * scale, h * scale, stone, roof, window)
    box((x, y + 0.5 * scale, z + 0.55 * scale), (5.6 * scale, 0.8 * scale, 1.3 * scale), stone, bevel=0.04)
    for i in range(12):
        box((x + (i - 5.5) * 0.48 * scale, y + 0.1 * scale, z + 1.28 * scale), (0.24 * scale, 0.1, 0.24 * scale), stone, bevel=0.01)


def guardian(x, y, z, cloth, size=1.0):
    """De costas para quem olha: capa ao vento, capuz e cajado com luz."""
    with Group("guardiao") as hero:
        body(mat("#3a3440", 0.7), "#1c1a22", "#141116")
        cape(cloth, 0.86, 1.66, 1.62, 0.36)
        for side in (-1, 1):
            tube([(side * 0.12, 0.34, 1.5), (side * 0.3, 0.5, 0.9), (side * 0.52, 0.62, 0.05)], [0.05, 0.09, 0.13], mat(cloth, 0.75))
        lathe([(0.02, -0.5), (0.4, -0.48), (0.47, -0.2), (0.45, 0.05), (0.33, 0.3), (0.16, 0.5), (0.03, 0.66)], mat(cloth, 0.75), (0, 0.04, 1.98), (-14, 0, 0))
        lathe([(0.2, 1.26), (0.66, 1.2), (0.6, 1.4), (0.42, 1.56), (0.3, 1.66)], mat(cloth, 0.75), squash=0.8)
        hand = arm(-1, (-0.7, -0.1, 1.05), (-0.86, -0.3, 1.2), mat("#3a3440", 0.7), mat("#5a3820", 0.6))
        tube([(hand.x, hand.y, 0.02), (hand.x, hand.y, 2.7)], 0.045, mat("#6b4526", 0.6))
        ball((hand.x, hand.y, 2.92), 0.17, mat("#ffd27a", 0.3, glow=9))
        lathe([(0.2, 0), (0.24, 0.05), (0.2, 0.1)], mat(GOLD, 0.25, 1), (hand.x, hand.y, 2.68))
        arm(1, (0.6, 0, 1.0), (0.62, -0.1, 0.72), mat("#3a3440", 0.7), mat("#5a3820", 0.6))
    hero.place((x, y, z), 174, size)


def cliff(x, z, material):
    rnd = random.Random(7)
    for i in range(46):
        a = rnd.uniform(0, 6.28)
        r = rnd.uniform(0, 1) ** 0.6 * 3.4
        s = rnd.uniform(0.35, 0.95)
        ball((x + math.cos(a) * r * 1.25, math.sin(a) * r * 0.55 + 0.4, z - 0.62 - r * 0.2 - s * 0.35), (s * 1.3, s, s * 0.8), material, (rnd.uniform(0, 40), rnd.uniform(0, 40), 0))
    lathe([(0.02, 0), (1.9, 0), (2.5, -0.35), (2.9, -1.3), (2.4, -4)], material, (x, 0.2, z), squash=0.6, segments=11, subsurf=0)


def birds(x, y, z, material, seed, count=7):
    rnd = random.Random(seed)
    for _ in range(count):
        bx, bz, s = x + rnd.uniform(-5, 5), z + rnd.uniform(-1.6, 1.6), rnd.uniform(0.18, 0.36)
        tube([(bx - s, y, bz + s * 0.35), (bx - s * 0.4, y, bz + s * 0.42), (bx, y, bz), (bx + s * 0.4, y, bz + s * 0.42), (bx + s, y, bz + s * 0.35)], s * 0.09, material)


def landscape(sky, sun, ranges, stone, roof, cloth, ground, night=False, marco=None, grupo=()):
    wide = WIDE
    plate([(-130, -40), (130, -40), (130, 60), (-130, 60)], 0.02, fade(sky[0], sky[1], 0, 34), (0, 100, 0), bevel=0)
    if night:
        rnd = random.Random(3)
        star = flat("#fff1cf", 2.2)
        for _ in range(420 if wide else 230):
            disc(rnd.uniform(-86, 86) if wide else rnd.uniform(-46, 46), 98, 9 + rnd.uniform(0, 1) ** 0.8 * 30, rnd.uniform(0.04, 0.15), star)
    sx, sz, radius = 13, 14.5, 6.2 if not night else 4.0
    for k, color in enumerate(sun[1:]):
        disc(sx, 97 - k * 0.2 + 1.2, sz, radius * (2.3 - k * 0.42), flat(color))
    disc(sx, 95.5, sz, radius, flat(sun[0], 1.7))
    widths = (96, 80, 62, 44) if wide else (62, 52, 42, 32)
    spec = [(80, 3.5, 11.5, 1.5, 11), (62, 1.6, 9.5, 1.4, 25), (44, -0.6, 7.0, 1.3, 8), (27, -2.2, 4.4, 1.2, 41)]
    for (y, base, height, rough, seed), (low, high), width in zip(spec, ranges, widths):
        ridge(y, base, height, rough, seed, fade(low, high, base - 1, base + height * 0.9), width)
    window = flat("#ffd27a", 5)
    (marco or citadel)(14.5, 52, 3.2, 1.75, flat(stone), flat(roof), window)
    ridge(47, 1.8, 5.2, 1.0, 77, fade(ranges[2][0], ranges[2][1], 1, 7), 66 if wide else 46)
    birds(3.5, 40, 11.5, flat(roof), 5)
    cliff(3.1, -0.2, mat(ground, 0.9))
    guardian(3.0, 0, -0.2, cloth, 0.92)
    for x, y, color, size in grupo:
        guardian(x, y, -0.2, color, size)
    area((9, 9, 7), (3, 0, 1), 3.0, 1500, sun[0])
    area((-6, -5, 4), (3, 0, 1), 4.0, 700, "#ffcf9a" if not night else "#8f9cff")
    camera((0, -13.0, 2.0), (0, 0, 2.35), 23.6 if wide else 42)


def amanhecer():
    landscape(
        ("#ffb547", "#5a2a1c"), ("#fff0c0", "#f3a03c", "#f7b04c", "#fbc465"),
        [("#f0a24a", "#c8672f"), ("#d97c38", "#9a4526"), ("#a94f29", "#6a2c1d"), ("#6e2f1e", "#3a1914")],
        "#7d3a22", "#4a1f16", "#b8361f", "#2b1712",
    )


def noite():
    landscape(
        ("#3b3f8f", "#0a0c22"), ("#fff3d6", "#2c3078", "#3d4290", "#5a60ab"),
        [("#4a4fa0", "#2b2f70"), ("#373c86", "#1f2358"), ("#262a66", "#151840"), ("#1a1d49", "#0d0f29")],
        "#1a1d4a", "#0e1030", "#e08a24", "#11122a", True,
    )


def brasa():
    landscape(
        ("#e2472a", "#1d0a10"), ("#ffd9a0", "#c23a22", "#d9502c", "#ee7a3c"),
        [("#b8331f", "#7a1d1a"), ("#8a2219", "#521316"), ("#5a1616", "#320c10"), ("#360d10", "#1a0608")],
        "#4a1114", "#26080c", "#f0a63a", "#1c0c0d",
    )


def ouro():
    landscape(
        ("#ffe08a", "#7a5312"), ("#fffbe6", "#f2c95a", "#f7d673", "#fbe394"),
        [("#e8bd54", "#b98a2c"), ("#c0922f", "#8a6420"), ("#8f6a22", "#5e4316"), ("#5a4016", "#2e200b")],
        "#6e4f18", "#3e2c0d", "#f4ead0", "#2a2010",
    )


def aurora():
    landscape(
        ("#2f8f7a", "#0a1024"), ("#eafff4", "#1f5c62", "#2f7d74", "#4aa287"),
        [("#3a8a80", "#1f4f5e"), ("#276a6c", "#163a4a"), ("#1a4a54", "#0e2838"), ("#123642", "#081a26")],
        "#103040", "#081a28", "#8a4fd0", "#0e1c24", True,
    )


def bussola():
    brass, dark = mat(GOLD, 0.25, 1), mat("#14343a", 0.35, coat=0.6)
    with Group("bussola") as g:
        lathe([(0.02, -0.16), (1.2, -0.16), (1.34, -0.08), (1.34, 0.1), (1.24, 0.17), (1.12, 0.13), (1.1, 0.02), (0.02, 0.02)], brass, rot=(90, 0, 0))
        lathe([(0.02, 0.02), (1.1, 0.02), (1.1, 0.05), (0.02, 0.05)], dark, rot=(90, 0, 0), subsurf=0)
        for i in range(24):
            a = i * math.pi / 12
            box((math.sin(a) * 0.98, -0.07, math.cos(a) * 0.98), (0.035, 0.03, 0.18 if i % 6 == 0 else 0.09), mat("#ffe2b0", 0.5), (0, math.degrees(a), 0), 0.008)
        star = [(math.sin(i * math.pi / 4) * (0.72 if i % 2 == 0 else 0.2), math.cos(i * math.pi / 4) * (0.72 if i % 2 == 0 else 0.2)) for i in range(8)]
        plate(star, 0.03, mat("#2c6c72", 0.4, coat=0.5), (0, -0.09, 0), bevel=0.01)
        plate([(0, 0.92), (0.15, 0), (-0.15, 0)], 0.05, mat("#e2552c", 0.3, coat=0.7), (0, -0.17, 0), (0, 32, 0), 0.02)
        plate([(0, -0.92), (0.15, 0), (-0.15, 0)], 0.05, mat("#efe9dc", 0.3, coat=0.7), (0, -0.17, 0), (0, 32, 0), 0.02)
        ball((0, -0.22, 0), 0.1, brass)
        lathe([(0.16, 0), (0.2, 0.06), (0.16, 0.12)], brass, (0, 0, 1.36))
        tube([(-0.22, 0, 1.6), (-0.2, 0, 1.86), (0, 0, 1.96), (0.2, 0, 1.86), (0.22, 0, 1.6), (0, 0, 1.5), (-0.22, 0, 1.6)], 0.05, brass)
    g.place((0, 0, 0.98), -14, 0.76)


def ampulheta():
    brass, wood = mat(GOLD, 0.25, 1), mat("#5a3820", 0.4, coat=0.4)
    sand = mat("#f0a63a", 0.7, glow=0.5)
    glass = mat("#d8eef2", 0.04, coat=1.0)
    node = next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    node.inputs["Transmission Weight"].default_value, node.inputs["IOR"].default_value = 1.0, 1.08
    for z in (0.12, 2.38):
        lathe([(0.02, -0.12), (0.92, -0.12), (0.98, -0.04), (0.98, 0.04), (0.92, 0.12), (0.02, 0.12)], wood, (0, 0, z))
        lathe([(0.95, -0.03), (1.01, -0.03), (1.01, 0.03), (0.95, 0.03)], brass, (0, 0, z), subsurf=0)
    lathe([(0.55, 0.26), (0.68, 0.42), (0.66, 0.74), (0.36, 1.06), (0.09, 1.25), (0.36, 1.44), (0.66, 1.76), (0.68, 2.08), (0.55, 2.24)], glass)
    lathe([(0.02, 0.27), (0.56, 0.27), (0.6, 0.42), (0.38, 0.66), (0.02, 0.92)], sand)
    lathe([(0.02, 1.32), (0.12, 1.34), (0.34, 1.54), (0.52, 1.74), (0.3, 1.78), (0.02, 1.72)], sand)
    tube([(0, 0, 0.8), (0, 0, 1.36)], 0.022, sand)
    for i in range(3):
        a = i * 2.094 + 0.5
        tube([(math.cos(a) * 0.84, math.sin(a) * 0.84, 0.2), (math.cos(a) * 0.84, math.sin(a) * 0.84, 2.3)], 0.055, brass)


def escudo():
    outline = [(-0.95, 1.05), (-0.45, 1.16), (0, 1.32), (0.45, 1.16), (0.95, 1.05), (0.95, 0.1), (0.78, -0.55), (0.42, -1.02), (0, -1.32), (-0.42, -1.02), (-0.78, -0.55), (-0.95, 0.1)]
    with Group("escudo") as g:
        plate([(x * 1.12, z * 1.1) for x, z in outline], 0.14, mat(GOLD, 0.25, 1), bevel=0.05)
        plate(outline, 0.2, mat("#241a14", 0.35, coat=0.6), (0, -0.07, 0), bevel=0.04)
        for x, color, h in ((-0.42, "#a8321f", 0.95), (-0.14, "#1d4f6e", 1.12), (0.14, "#d98f2b", 1.0), (0.42, "#2f6b3c", 1.12)):
            box((x, -0.26, -0.12 + (h - 1) / 2), (0.24, 0.14, h), mat(color, 0.35, coat=0.5), bevel=0.03)
            box((x, -0.335, 0.05), (0.2, 0.02, 0.07), mat(GOLD, 0.25, 1), bevel=0.008)
        box((0, -0.26, -0.7), (1.16, 0.2, 0.1), mat(GOLD, 0.25, 1), bevel=0.02)
    g.place((0, 0, 1.25), -12, 0.9)


PANORAMAS = {"amanhecer": amanhecer, "noite": noite, "brasa": brasa, "ouro": ouro, "aurora": aurora}
SCENES = {**PANORAMAS, "bussola": bussola, "ampulheta": ampulheta, "escudo": escudo}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 2400
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 48
    for name in sys.argv[4:] or [*SCENES, *(f"banner-{n}" for n in PANORAMAS)]:
        reset()
        WIDE = name.startswith("banner-")
        place = name.removeprefix("banner-")
        SCENES[place]()
        if place in PANORAMAS:
            ratio = 0.3125 if WIDE else 0.5625
            render(str(out / f"{name}.png"), width, round(width * ratio), samples, 0.35, False, "#2b2f66" if place in ("noite", "aurora") else "#6a4a48")
            continue
        area((-3.4, -4.6, 5.2), (0, 0, 1.0), 3.2, 480, "#fff1dc")
        area((4.2, -3.2, 2.4), (0, 0, 1.0), 3.5, 240, "#c9d6ff")
        area((2.6, 3.4, 4.2), (0, 0, 1.4), 1.6, 640, "#ffb04a")
        area((-3.2, 3.0, 2.6), (0, 0, 1.0), 1.6, 420, "#ffd9a0")
        camera((0.9, -13.0, 3.0), (0.0, 0, 1.25), 120)
        render(str(out / f"{name}.png"), min(width, 640), round(min(width, 640) * 0.8), samples * 2)
