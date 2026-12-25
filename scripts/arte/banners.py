"""Banners do perfil por nível e o Eclipse 2026 (ADR-054 e ADR-087): cada um é um lugar próprio.

Uso: python scripts/arte/banners.py <pasta> [largura] [amostras] [nomes…]
Formato 4:1, com o assunto perto de 2/3 da largura e a esquerda calma, para o nome por cima. O
cabeçalho do perfil corta em cima e embaixo: o que importa fica na faixa do meio. Arte própria.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from amizade import controller, trophy  # noqa: E402
from base import *  # noqa: E402,F403
from bau import chest  # noqa: E402
from horizonte import disc, fade, flat, ridge  # noqa: E402

GOLD = "#e0a83c"
FOCUS = 2.7  # x do assunto


def again(source, loc, rot=(0, 0, 0), scale=1.0):
    """Cópia leve: mesma malha, outro lugar."""
    obj = source.copy()
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    turn = Euler([math.radians(a) for a in rot]).to_matrix() @ source.rotation_euler.to_matrix()
    obj.rotation_euler = turn.to_euler()
    factor = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    obj.scale = tuple(a * b for a, b in zip(source.scale, factor))
    return obj


def halo(x, y, z, radius, color, strength=1.0, hole=0.0, power=2.0):
    """Clarão redondo que some na borda, virado para a câmera."""
    material = bpy.data.materials.new("halo")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    new, link = tree.nodes.new, tree.links.new
    coord, length = new("ShaderNodeTexCoord"), new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    link(coord.outputs["Object"], length.inputs[0])
    span = new("ShaderNodeMapRange")
    span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = hole * radius, radius
    span.inputs["To Min"].default_value, span.inputs["To Max"].default_value = 1, 0
    link(length.outputs["Value"], span.inputs["Value"])
    curve = new("ShaderNodeMath")
    curve.operation, curve.inputs[1].default_value = "POWER", power
    link(span.outputs["Result"], curve.inputs[0])
    glow, clear, mix, out = new("ShaderNodeEmission"), new("ShaderNodeBsdfTransparent"), new("ShaderNodeMixShader"), new("ShaderNodeOutputMaterial")
    glow.inputs[0].default_value, glow.inputs[1].default_value = (*rgb(color), 1), strength
    link(curve.outputs[0], mix.inputs[0])
    link(clear.outputs[0], mix.inputs[1])
    link(glow.outputs[0], mix.inputs[2])
    link(mix.outputs[0], out.inputs[0])
    disc(x, y, z, radius, material)


def nebula(low, high, scale, y=60, strength=1.0, seed=0.0):
    """Fundo de nuvem de gás: ruído entre duas cores."""
    material = flat(low, strength)
    tree = material.node_tree
    glow = next(n for n in tree.nodes if n.type == "EMISSION")
    coord, noise, ramp = tree.nodes.new("ShaderNodeNewGeometry"), tree.nodes.new("ShaderNodeTexNoise"), tree.nodes.new("ShaderNodeValToRGB")
    noise.noise_dimensions = "4D"
    noise.inputs["W"].default_value = seed
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Distortion"].default_value = scale, 7, 0.6
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.4, (*rgb(low), 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.72, (*rgb(high), 1)
    tree.links.new(coord.outputs["Position"], noise.inputs["Vector"])
    tree.links.new(noise.outputs["Fac"], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], glow.inputs[0])
    plate([(-70, -30), (70, -30), (70, 30), (-70, 30)], 0.02, material, (0, y, 0), bevel=0)


def stars(count, y, seed, color="#fff1cf", spread=(36, 12), size=(0.02, 0.09)):
    rnd = random.Random(seed)
    star = flat(color, 3)
    for _ in range(count):
        disc(rnd.uniform(-spread[0], spread[0]), y, rnd.uniform(-spread[1], spread[1]), rnd.uniform(*size) * rnd.uniform(0.4, 1), star)


def sparks(count, center, reach, color, seed, size=0.016):
    rnd = random.Random(seed)
    base = ball((0, -400, 0), size, mat(color, 0.5, glow=2.6))
    for _ in range(count):
        a, r = rnd.uniform(-0.3, 3.44), rnd.uniform(0.1, 1) ** 0.7
        s = rnd.uniform(0.4, 1.3)
        again(base, (center[0] + math.cos(a) * reach[0] * r, center[1] + rnd.uniform(-1.2, 0.8), center[2] + math.sin(a) * reach[1] * r), (0, rnd.uniform(-40, 40), 0), (s, s, s * rnd.uniform(1, 2.4)))


def torus_xz(x, y, z, radius, thick, material, tilt=(0, 0, 0)):
    ring = lathe([(radius + math.cos(i * math.pi / 5) * thick, math.sin(i * math.pi / 5) * thick) for i in range(10)], material, (x, y, z), tilt, segments=96, ring=True)
    return ring


# ---------------------------------------------------------------------------


def grafite():
    """Nível 4: parede de colunas de grafite com brasa por trás e o escudo do Guardião."""
    rnd = random.Random(4)
    tones = [mat(c, r, 0.75) for c, r in (("#4a4c55", 0.42), ("#62646f", 0.34), ("#35363d", 0.5))]
    hexa = [(math.sin(i * math.pi / 3) * 0.288, math.cos(i * math.pi / 3) * 0.288) for i in range(6)]
    cells = [plate(hexa, 1.6, t, (0, -400, 0), bevel=0.035) for t in tones]
    ember = plate(hexa, 1.6, mat("#ff9018", 0.4, glow=1.0), (0, -400, 0), bevel=0.035)
    plate([(-14, -5), (14, -5), (14, 5), (-14, 5)], 0.02, flat("#ff7a14", 2.6), (0, 1.1, 0), bevel=0)
    for row in range(-6, 7):
        for col in range(-20, 21):
            x, z = (col + (row % 2) * 0.5) * 0.545, row * 0.472
            far = math.hypot(x - FOCUS, z)
            wave = math.sin(x * 0.9 + z * 1.7) * 0.22 + rnd.uniform(-0.2, 0.2)
            depth = wave + (0.55 if far < 1.25 else -0.55 * math.exp(-((far - 1.8) ** 2) / 0.5))
            hot = far > 1.9 and rnd.random() < 0.035
            again(ember if hot else rnd.choice(cells), (x, depth + (0.25 if hot else 0), z))
    outline = [(-0.95, 1.05), (-0.45, 1.16), (0, 1.32), (0.45, 1.16), (0.95, 1.05), (0.95, 0.1), (0.78, -0.55), (0.42, -1.02), (0, -1.32), (-0.42, -1.02), (-0.78, -0.55), (-0.95, 0.1)]
    plate([(x * 0.94, z * 0.93) for x, z in outline], 0.2, mat(GOLD, 0.24, 1), (FOCUS, -1.5, 0), bevel=0.05)
    plate([(x * 0.84, z * 0.84) for x, z in outline], 0.24, mat("#26262c", 0.3, 0.6, coat=0.6), (FOCUS, -1.6, 0), bevel=0.05)
    with Group("emblema") as emblem:
        controller((0, 0, 0), "#e2902c", (70, 0, 0))
    emblem.root.location, emblem.root.scale = (FOCUS, -1.9, 0.12), (2.7,) * 3
    area((8, -5, 5), (1, 0, 0), 2.4, 1500, "#ffd9a8")
    area((-8, -4, 3), (-3, 0, 0), 2.5, 800, "#8fa6d8")
    area((FOCUS - 1.5, -6, 2.5), (FOCUS, -0.8, 0), 1.6, 240, "#fff0d8")
    camera((0, -14, 0), (0, 0, 0), 38)


def brasa():
    """Nível 8: a forja, com a espada em brasa na bigorna."""
    rnd = random.Random(8)
    stones = [mat(c, 0.85) for c in ("#4a3a36", "#3d302e", "#57443c", "#352a2a")]
    bricks = [box((0, -400, 0), (1.0, 0.5, 0.42), s, bevel=0.05) for s in stones]
    fx, fz = FOCUS + 1.7, 0.35
    for row in range(-4, 8):
        for col in range(-11, 12):
            x, z = (col + (row % 2) * 0.5) * 1.06, row * 0.46
            if math.hypot((x - fx) / 1.7, max(0, z - fz) / 1.35) < 1 and z > -1.0:
                continue
            again(rnd.choice(bricks), (x, 3 + rnd.uniform(-0.07, 0.07), z))
    for i in range(11):  # arco da fornalha
        a = math.pi * i / 10
        box((fx + math.cos(a) * 1.72, 2.6, fz + math.sin(a) * 1.4), (0.36, 0.6, 0.5), stones[2], (0, 90 - math.degrees(a), 0), 0.06)
    halo(fx, 4.4, 0.2, 3.0, "#ff8412", 1.5, power=1.0)
    coal, hot = ball((0, -400, 0), 0.2, mat("#1c1210", 0.9)), ball((0, -400, 0), 0.19, mat("#ff6a08", 0.6, glow=1.4))
    for _ in range(90):
        again(hot if rnd.random() < 0.6 else coal, (fx + rnd.uniform(-1.5, 1.5), 3.2 + rnd.uniform(-0.6, 0.6), -0.95 + rnd.uniform(0, 0.4)), (rnd.uniform(0, 90), 0, 0), rnd.uniform(0.6, 1.3))
    for x, h, lean in ((-0.7, 1.4, 8), (-0.2, 2.0, -4), (0.35, 1.7, 5), (0.85, 1.2, -9)):
        lathe([(0.02, 0), (0.32, 0.25), (0.2, h * 0.55), (0.01, h)], mat("#ffa020", 0.5, glow=1.8), (fx + x, 3.5, -0.75), (0, lean, 0))
    box((0, 1, -2.2), (26, 7, 0.4), mat("#2a2022", 0.55), bevel=0)
    steel, wood = mat("#6b6f7a", 0.28, 1), mat("#5a3822", 0.7)
    ax = FOCUS - 0.7
    lathe([(0.02, 0), (0.75, 0), (0.7, 0.95), (0.02, 0.95)], wood, (ax, -0.6, -2.0), segments=20)
    for z in (-1.8, -1.25):
        lathe([(0.74, 0), (0.79, 0), (0.77, 0.12), (0.72, 0.12)], steel, (ax, -0.6, z), subsurf=0)
    anvil = [(-1.75, 0.5), (-1.15, 0.36), (-0.75, 0.12), (-0.4, 0.0), (-0.36, -0.28), (-0.62, -0.55), (0.62, -0.55), (0.36, -0.28), (0.4, 0.0), (0.85, 0.1), (0.95, 0.5)]
    plate(anvil, 0.72, steel, (ax, -0.6, -0.5), bevel=0.05)
    blade = [(-0.7, 0.1), (2.3, 0.085), (2.62, 0), (2.3, -0.085), (-0.7, -0.1)]
    plate(blade, 0.05, mat("#ff9418", 0.4, glow=2.4), (ax - 0.7, -0.85, 0.13), (0, -7, 0), 0.02)
    box((ax - 1.42, -0.85, 0.04), (0.12, 0.2, 0.62), mat(GOLD, 0.25, 1), (0, -7, 0))
    tube([(ax - 1.45, -0.85, 0.035), (ax - 2.05, -0.85, -0.04)], 0.075, wood)
    ball((ax - 2.12, -0.85, -0.05), 0.12, mat(GOLD, 0.25, 1))
    tube([(ax + 0.35, -1.0, 0.4), (ax + 1.75, -1.1, 1.45)], 0.06, wood)
    box((ax + 0.3, -1.0, 0.42), (0.36, 0.36, 0.72), steel, (0, 53, 0), 0.05)
    for i, x in enumerate((-6.6, -5.4, -4.2, -3.0)):  # espadas prontas na parede
        size = (1, 0.8, 1.1, 0.85)[i]
        plate([(-0.1, 0.9 * size), (-0.1, -0.9 * size), (0, -1.15 * size), (0.1, -0.9 * size), (0.1, 0.9 * size)], 0.05, steel, (x, 2.5, 0.35), bevel=0.02)
        box((x, 2.5, 0.35 + 0.95 * size), (0.5, 0.14, 0.09), mat("#9a6a2c", 0.3, 1))
        tube([(x, 2.5, 0.35 + size), (x, 2.5, 0.7 + size)], 0.05, wood)
    sparks(150, (ax + 0.5, -1.0, 0.15), (3.6, 2.0), "#ffb040", 3)
    area((fx, 2.2, 0.4), (ax, -0.6, 0), 1.8, 620, "#ff7a28")
    area((ax + 0.4, -1.6, 0.9), (ax, 0, -1), 0.8, 60, "#ff9a3c")
    area((-6, -4, 5), (-4, 3, 0), 3, 620, "#ffa562")
    area((0, -9, 4), (ax, 0, 0), 3, 560, "#ffd2a8")
    camera((0, -13.5, 0.5), (0, 0, 0.12), 38)


def biblioteca():
    """Nível 15: o salão da biblioteca, com o vitral e livros que voam."""
    rnd = random.Random(15)
    wood, dark, gold = mat("#6a3f22", 0.4, coat=0.4), mat("#3a2114", 0.5, coat=0.3), mat(GOLD, 0.25, 1)
    hues = ("#a8321f", "#1d4f6e", "#d98f2b", "#2f6b3c", "#6a3b86", "#c9b48a", "#8a2a3a", "#28405e", "#b0602a")
    books = [box((0, -400, 0), (1, 0.5, 1), mat(h, 0.45, coat=0.3), bevel=0.02) for h in hues]
    trim = box((0, -400, 0), (1, 0.52, 0.06), gold, bevel=0)

    def shelf(x0, x1, y, floors, step):
        box(((x0 + x1) / 2, y + 0.45, 0.4), (x1 - x0, 0.1, 6), dark, bevel=0)
        for f in range(floors + 1):
            z = -2 + f * step
            box(((x0 + x1) / 2, y, z), (x1 - x0 + 0.1, 0.9, 0.1), wood, bevel=0.02)
            if f == floors:
                break
            x = x0 + 0.12
            while x < x1 - 0.2:
                w, h = rnd.uniform(0.09, 0.19), step * rnd.uniform(0.6, 0.88)
                lean = rnd.uniform(5, 10) if rnd.random() < 0.05 else 0
                again(rnd.choice(books), (x + w / 2, y - 0.05, z + 0.05 + h / 2), (0, lean, 0), (w, 1, h))
                if rnd.random() < 0.4:
                    again(trim, (x + w / 2, y - 0.055, z + h * 0.8), (0, lean, 0), (w * 1.02, 1, 1))
                x += w + (0.05 if lean else 0.012) + (0.25 if rnd.random() < 0.03 else 0)
        for x in (x0, x1):
            box((x, y - 0.1, 0.5), (0.2, 1.1, 6), wood, bevel=0.03)
            for z in (-0.6, 1.0):
                box((x, y - 0.68, z), (0.1, 0.05, 0.9), gold, bevel=0.02)

    for x0, x1 in ((-10.2, -7.3), (-7.1, -4.2), (-4.0, -1.1), (6.5, 9.4)):
        shelf(x0, x1, 2.2, 6, 0.78)
    # Vitral
    halo(FOCUS, 7, 0.6, 5.5, "#ff9a3c", 0.55, power=1.6)
    disc(FOCUS, 6, 0.65, 1.95, flat("#ffcf80", 0.9))
    for i in range(12):
        a = i * math.pi / 6
        petal = [(0, 0.62), (0.2, 0.95), (0.17, 1.2), (0, 1.36), (-0.17, 1.2), (-0.2, 0.95)]
        plate(petal, 0.04, flat(("#ff8a1c", "#e2a02c")[i % 2], 0.8), (FOCUS, 5.8, 0.65), (0, math.degrees(a), 0), 0)
        px, pz = FOCUS + math.sin(a) * 1.66, 0.65 + math.cos(a) * 1.66
        disc(px, 5.75, pz, 0.24, flat(("#1f7fa8", "#c23a26", "#2f8a5a")[i % 3], 0.8))
        torus_xz(px, 5.7, pz, 0.26, 0.035, dark, (90, 0, 0))
        tube([(FOCUS + math.sin(a + 0.26) * 0.5, 5.7, 0.65 + math.cos(a + 0.26) * 0.5), (FOCUS + math.sin(a + 0.26) * 2.0, 5.7, 0.65 + math.cos(a + 0.26) * 2.0)], 0.045, dark)
    for r in (0.5, 1.42, 2.0):
        torus_xz(FOCUS, 5.7, 0.65, r, 0.07, gold, (90, 0, 0))
    for side in (-1, 1):  # colunas e arco
        lathe([(0.5, -2.2), (0.5, -1.9), (0.34, -1.7), (0.3, 1.2), (0.46, 1.5), (0.5, 1.6)], mat("#8a5a34", 0.45, coat=0.3), (FOCUS + side * 2.95, 3.4, 0))
    arc = [(math.cos(math.pi * i / 24) * 3.3, math.sin(math.pi * i / 24) * 2.2) for i in range(25)]
    arc += [(math.cos(math.pi * i / 24) * 2.65, math.sin(math.pi * i / 24) * 1.6) for i in range(24, -1, -1)]
    plate(arc, 0.7, wood, (FOCUS, 3.4, 1.3), bevel=0.04)
    plate([(-13, -3), (13, -3), (13, 5), (-13, 5)], 0.05, mat("#2a1810", 0.8), (0, 8, 0), bevel=0)
    box((0, 0, -2.25), (28, 16, 0.4), mat("#4a2a18", 0.16, coat=0.9), bevel=0)
    # Escada de rodinhas
    for dx in (-0.28, 0.28):
        tube([(-2.6 + dx, 0.9, -2.0), (-2.2 + dx, 1.7, 3)], 0.05, gold)
    for k in range(10):
        t = k / 10
        tube([(-2.88 + 0.4 * t, 0.9 + 0.8 * t, -1.8 + 5 * t), (-2.32 + 0.4 * t, 0.9 + 0.8 * t, -1.8 + 5 * t)], 0.035, wood)
    # Pedestal com o livro aberto e os livros que saem dele
    lathe([(0.02, -2), (0.62, -2), (0.55, -1.8), (0.22, -1.6), (0.2, -1.0), (0.5, -0.8), (0.55, -0.7), (0.02, -0.7)], gold, (FOCUS, 0.2, 0))
    for side in (-1, 1):
        box((FOCUS + side * 0.42, 0.1, -0.5), (0.84, 0.75, 0.12), mat("#ffe6b0", 0.6, glow=0.7), (24, -side * 14, 0), 0.04)
    for i, (dx, z, s, r) in enumerate(((-1.5, 0.3, 0.62, 24), (1.45, 0.75, 0.66, -30), (-0.75, 1.35, 0.5, -18), (0.85, 1.75, 0.46, 30), (-2.3, 1.45, 0.42, 40), (2.3, -0.35, 0.5, 18), (-3.4, 0.6, 0.34, -30))):
        with Group("voa") as g:
            for side in (-1, 1):
                box((side * 0.36, 0, 0), (0.74, 0.95, 0.06), mat(hues[i % 6], 0.4, coat=0.4), (0, -side * 28, 0), 0.02)
                box((side * 0.34, 0, 0.06), (0.66, 0.86, 0.08), mat("#f3e4c0", 0.7, glow=0.22), (0, -side * 28, 0), 0.02)
        g.root.rotation_euler = (math.radians(48), math.radians(r), 0)
        g.root.location, g.root.scale = (FOCUS + dx, -0.2, z), (s,) * 3
    for x, z in ((-8.6, 1.5), (-5.6, 1.5), (-2.55, 1.6), (6.0, 1.5)):
        tube([(x, 0.6, z + 0.2), (x, 0.6, 6)], 0.02, gold)
        ball((x, 0.6, z), 0.17, mat("#ffc870", 0.3, glow=3))
        area((x, 0.3, z - 0.1), (x, 2.2, -0.4), 0.5, 46, "#ffc27a")
    sparks(90, (FOCUS, 0, -0.4), (2.6, 2.4), "#ffe0a0", 5, 0.016)
    area((FOCUS, 5, 1), (FOCUS - 1, -4, -2), 3, 420, "#ffbf70")
    area((-2, -9, 5), (-3, 2, 0), 5, 420, "#ffdcae")
    area((FOCUS - 1, -6, 1.5), (FOCUS, 0, 0.6), 2, 160, "#ffe2b8")
    camera((0, -13.5, 0.4), (0, 0, 0.18), 38)


def constelacao():
    """Nível 25: o planetário de latão no meio do espaço, e o controle desenhado em estrelas."""
    nebula("#0a0d2a", "#4b3a9a", 0.055, 60, 0.9, 2.0)
    halo(12, 58, 3, 34, "#2f7fb8", 0.5, power=2.4)
    halo(-22, 57, -3, 30, "#a03a86", 0.45, power=2.4)
    stars(520, 55, 25)
    stars(60, 54, 26, "#bfe0ff", size=(0.09, 0.16))
    brass = mat("#d9a441", 0.22, 1)
    x, z = FOCUS + 0.1, 0.1
    ball((x, 0, z), 0.62, mat("#ffa020", 0.4, glow=1.9))
    halo(x, 0.8, z, 2.8, "#ff8a1c", 0.7, power=2.6)
    planets = ((1.25, 14, 40, 0.17, "#4fb7d8"), (1.8, 20, 165, 0.25, "#e2552c"), (2.45, 11, 285, 0.36, "#3f8f6a"), (3.25, 17, 338, 0.3, "#8a5ad0"), (3.25, 17, 205, 0.42, "#e8b060"))
    for radius, tilt, angle, size, color in planets:
        torus_xz(x, 0, z, radius, 0.026, brass, (tilt, 9, 0))
        a = math.radians(angle)
        p = Vector((math.cos(a) * radius, math.sin(a) * radius, 0))
        p.rotate(Euler((math.radians(tilt), math.radians(9), 0)))
        ball((x + p.x, p.y, z + p.z), size, mat(color, 0.4, coat=0.6))
        if size > 0.4:
            for r in (1.5, 1.8):
                torus_xz(x + p.x, p.y, z + p.z, size * r, 0.03, mat("#f3dcae", 0.4), (62, 18, 0)).scale = (1, 1, 0.4)
    torus_xz(x, 0, z, 1.0, 0.045, brass, (90, 0, 24))
    torus_xz(x, 0, z, 1.06, 0.035, brass, (90, 0, -48))
    tube([(x, 0, z - 0.95), (x, 0, -2.6)], 0.08, brass)
    # O controle, em constelação
    dots = [(-1.5, 0.45), (-0.85, 0.72), (0.0, 0.6), (0.85, 0.72), (1.5, 0.45), (1.85, -0.35), (1.55, -0.95), (0.85, -0.35), (-0.85, -0.35), (-1.55, -0.95), (-1.85, -0.35)]
    cx, cz, k = -4.3, 0.55, 0.92
    star, line = flat("#fff3d0", 5), flat("#8fb0ff", 0.55)
    for i, (a, b) in enumerate(dots):
        c, d = dots[(i + 1) % len(dots)]
        tube([(cx + a * k, 2, cz + b * k), (cx + c * k, 2, cz + d * k)], 0.011, line)
        disc(cx + a * k, 1.9, cz + b * k, 0.055, star)
        halo(cx + a * k, 1.95, cz + b * k, 0.2, "#bcd0ff", 1.4)
    for a, b in ((-0.95, 0.35), (-0.95, -0.02), (-1.13, 0.16), (-0.77, 0.16), (0.95, 0.35), (0.95, -0.02), (1.13, 0.16), (0.77, 0.16)):
        disc(cx + a * k, 1.9, cz + b * k, 0.03, star)
    area((x, -1.4, z + 0.3), (x, 1, z), 1.0, 90, "#ffc27a")
    area((-3, -7, 5), (x, 0, z), 3, 420, "#ffe2b8")
    area((9, -3, -2), (x, 0, z), 3, 300, "#7fa8ff")
    camera((0, -14, 0.2), (0, 0, 0), 38)


def ouro():
    """Nível 40: a câmara do tesouro."""
    rnd = random.Random(40)
    gold, old = mat("#efb743", 0.2, 1), mat("#b87a24", 0.3, 1)
    stone, dim = mat("#6e5a3e", 0.8), mat("#4a3c2a", 0.9)
    plate([(-15, -4), (15, -4), (15, 6), (-15, 6)], 0.05, dim, (0, 7, 0), bevel=0)
    for x in (-9.2, -6.0, -2.8, 0.4, 5.2, 8.6):
        lathe([(0.02, -3), (0.72, -3), (0.72, -2.2), (0.5, -2.0), (0.44, 1.9), (0.66, 2.3), (0.72, 2.7), (0.02, 2.7)], stone, (x, 4.2, 0), segments=16)
        for a in range(8):
            t = a * math.pi / 4
            tube([(x + math.cos(t) * 0.47, 4.2 + math.sin(t) * 0.47, -1.9), (x + math.cos(t) * 0.45, 4.2 + math.sin(t) * 0.45, 1.8)], 0.05, dim)
        torus_xz(x, 4.2, -1.9, 0.52, 0.06, old)
    halo(FOCUS, 6.6, 0.6, 5, "#ffa030", 0.6, power=1.6)

    def height(x, y):
        return -1.75 + 1.55 * math.exp(-((x - FOCUS) ** 2) / 4.6 - (y - 0.6) ** 2 / 5) + 0.6 * math.exp(-((x + 4.6) ** 2) / 5) + 0.85 * math.exp(-((x - 7.8) ** 2) / 3) + 0.08 * math.sin(x * 3.1 + y * 2)

    grid = [(i, j) for i in range(61) for j in range(17)]
    mesh = bpy.data.meshes.new("monte")
    points = [(-10 + i / 3, -2.6 + j * 0.42) for i, j in grid]
    mesh.from_pydata([(x, y, height(x, y) - 0.05) for x, y in points], [], [(i * 17 + j, i * 17 + 17 + j, i * 17 + 18 + j, i * 17 + 1 + j) for i in range(60) for j in range(16)])
    mesh.materials.append(old)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("monte", mesh))
    coin = lathe([(0.02, -0.02), (0.15, -0.02), (0.17, 0), (0.15, 0.02), (0.125, 0.012), (0.02, 0.012)], gold, (0, -400, 0), subsurf=0, segments=20)
    coin2 = lathe([(0.02, -0.02), (0.13, -0.02), (0.15, 0), (0.13, 0.02), (0.02, 0.02)], old, (0, -400, 0), subsurf=0, segments=20)
    gems = [ball((0, -400, 0), 0.12, mat(c, 0.06, coat=1, glow=0.5)) for c in ("#d42a2a", "#2f8fe0", "#2fae62", "#a04ad8")]
    for _ in range(3600):
        x, y = rnd.uniform(-9.5, 9.5), rnd.uniform(-2.5, 3.6)
        again(coin if rnd.random() < 0.8 else coin2, (x, y, height(x, y) + rnd.uniform(0, 0.07)), (rnd.gauss(0, 26), rnd.gauss(0, 26), 0), rnd.uniform(0.8, 1.15))
    for _ in range(46):
        x, y = rnd.uniform(-8, 9), rnd.uniform(-2.3, 1.5)
        again(rnd.choice(gems), (x, y, height(x, y) + 0.08), (0, 0, 0), (1, 1, 0.7))
    with Group("bau") as box_group:
        chest("ouro", 100)
    for obj in bpy.data.objects:
        if obj.name.startswith("tampa"):
            obj.parent = box_group.root
    box_group.root.location, box_group.root.scale = (FOCUS + 0.1, 0.9, -0.62), (0.78,) * 3
    box_group.root.rotation_euler = (math.radians(-5), 0, math.radians(-9))
    with Group("coroa") as crown:
        lathe([(0.52, 0), (0.56, 0), (0.6, 0.3), (0.56, 0.3)], gold, subsurf=0, ring=True)
        for i in range(8):
            a = i * math.pi / 4
            plate([(-0.17, 0), (0.17, 0), (0, 0.42)], 0.05, gold, (math.cos(a) * 0.58, math.sin(a) * 0.58, 0.26), (0, 0, math.degrees(a) + 90), 0.01)
            ball((math.cos(a) * 0.6, math.sin(a) * 0.6, 0.72), 0.065, gems[i % 4].data.materials[0])
            ball((math.cos(a) * 0.6, math.sin(a) * 0.6, 0.14), 0.05, gems[0].data.materials[0])
    crown.root.location, crown.root.rotation_euler = (FOCUS - 2.2, -1.2, height(FOCUS - 2.2, -1.2) + 0.42), (math.radians(12), math.radians(-12), 0)
    crown.root.scale = (1.2,) * 3
    trophy(FOCUS + 2.5, -0.6, height(FOCUS + 2.5, -0.6) + 0.02, 2.0)
    trophy(-5.0, 0.4, height(-5.0, 0.4), 1.7)
    for x, y, r in ((-2.2, -0.8, 60), (6.6, -0.6, -52)):
        lathe([(0.02, 0), (0.24, 0), (0.07, 0.1), (0.07, 0.34), (0.26, 0.5), (0.3, 0.82), (0.26, 0.82), (0.2, 0.52), (0.02, 0.48)], gold, (x, y, height(x, y) + 0.3), (0, r, 0)).scale = (1.3,) * 3
    for x, power in ((FOCUS - 0.6, 1300), (-5, 900)):
        area((x, 0, 6.5), (x, 0.4, 0), 1.6, power, "#ffe0a4")
    area((-5, -8, 4), (0, 0, -0.6), 3, 520, "#ffd9a0")
    area((9, -5, 3), (4, 0, -0.5), 3, 420, "#ffbe6a")
    sparks(60, (FOCUS, -1, 0), (3.6, 2.0), "#ffe9b0", 9, 0.014)
    camera((0, -13.5, 1.5), (0, 0, 0.02), 38)


def aurora_ribbon(points, low, high, tall, strength):
    """Cortina de luz: faixa ondulada que some no alto."""
    mesh = bpy.data.meshes.new("cortina")
    verts, faces = [], []
    n = 160
    for i in range(n + 1):
        t = i / n
        x = points[0] + (points[1] - points[0]) * t
        y = points[2] + math.sin(t * 9 + points[3]) * 2.2 + math.sin(t * 23 + points[3]) * 0.5
        z = points[4] + math.sin(t * 5 + points[3]) * 0.8
        verts += [(x, y, z), (x + 0.6, y, z + tall * (0.75 + 0.25 * math.sin(t * 31 + points[3])))]
    faces = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new()
    for poly in mesh.polygons:
        for loop in poly.loop_indices:
            v = mesh.loops[loop].vertex_index
            uv.data[loop].uv = (v // 2 / n, v % 2)
    material = bpy.data.materials.new("aurora")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    new, link = tree.nodes.new, tree.links.new
    coord, split = new("ShaderNodeTexCoord"), new("ShaderNodeSeparateXYZ")
    link(coord.outputs["UV"], split.inputs[0])
    ramp = new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*rgb(low), 1), (*rgb(high), 1)
    link(split.outputs[1], ramp.inputs[0])
    veil = new("ShaderNodeValToRGB")
    e = veil.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.0, (0, 0, 0, 1), 1.0, (0, 0, 0, 1)
    mid = e.new(0.12)
    mid.color = (1, 1, 1, 1)
    soft = e.new(0.45)
    soft.color = (0.3, 0.3, 0.3, 1)
    link(split.outputs[1], veil.inputs[0])
    glow, clear, add, mix, out = new("ShaderNodeEmission"), new("ShaderNodeBsdfTransparent"), new("ShaderNodeAddShader"), new("ShaderNodeMixShader"), new("ShaderNodeOutputMaterial")
    glow.inputs[1].default_value = strength
    link(ramp.outputs[0], glow.inputs[0])
    link(glow.outputs[0], add.inputs[0])
    link(clear.outputs[0], add.inputs[1])
    link(veil.outputs[0], mix.inputs[0])
    link(clear.outputs[0], mix.inputs[1])
    link(add.outputs[0], mix.inputs[2])
    link(mix.outputs[0], out.inputs[0])
    mesh.materials.append(material)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("cortina", mesh))


def aurora():
    """Nível 60: o santuário de cristal sob a aurora, refletido no lago."""
    rnd = random.Random(60)
    plate([(-90, -30), (90, -30), (90, 40), (-90, 40)], 0.02, fade("#12404e", "#050818", -2, 14), (0, 70, 0), bevel=0)
    stars(320, 66, 60, spread=(44, 18))
    aurora_ribbon((-34, 34, 44, 0.4, 1.0), "#3dffb0", "#7a4dff", 11, 0.75)
    aurora_ribbon((-30, 36, 38, 2.6, 2.6), "#46f0d0", "#d04dff", 9, 0.5)
    aurora_ribbon((-36, 26, 34, 4.4, 0.2), "#8affc0", "#3a7dff", 8, 0.4)
    ridge(30, -1.2, 5.0, 1.3, 11, fade("#2a7a86", "#9ad8e6", -1, 3.6), 30)
    ridge(20, -1.6, 3.0, 1.2, 25, fade("#17506a", "#9adcec", -1.5, 1.4), 22)
    box((0, 10, -1.75), (90, 60, 0.1), mat("#16465a", 0.045, 0.85), bevel=0)
    colors = [mat(c, 0.08, 0.1, coat=1, glow=g) for c, g in (("#18a89c", 0.16), ("#4a38d8", 0.22), ("#4fb8d0", 0.12), ("#8a2ed0", 0.2))]
    shards = [lathe([(0.02, 0), (0.24, 0.0), (0.3, 0.55), (0.24, 0.8), (0.01, 1.0)], c, (0, -400, 0), subsurf=0, segments=6) for c in colors]
    for shard in shards:
        for poly in shard.data.polygons:
            poly.use_smooth = False

    def cluster(x, y, count, tall, spread):
        for i in range(count):
            u = (i / max(1, count - 1)) * 2 - 1
            h = tall * (1 - 0.72 * abs(u)) * rnd.uniform(0.75, 1.1)
            again(rnd.choice(shards), (x + u * spread, y + rnd.uniform(-0.5, 0.5), -1.8), (rnd.uniform(-8, 8), u * 30 + rnd.uniform(-5, 5), rnd.uniform(0, 60)), (h * 0.62, h * 0.62, h))

    cluster(FOCUS, 1.2, 15, 3.5, 1.9)
    cluster(-6.4, 4, 9, 2.1, 1.3)
    cluster(-2.0, 6, 7, 1.7, 0.9)
    cluster(8.3, 3, 9, 2.5, 1.3)
    halo(FOCUS, 2.6, 0.3, 4.6, "#2affc8", 0.35, power=2.2)
    ball((FOCUS, -0.9, 0.35), 0.3, mat("#c8fff0", 0.2, glow=3))
    halo(FOCUS, -0.8, 0.35, 1.0, "#7affdc", 0.9, power=2.4)
    for r, tilt in ((0.62, 70), (0.82, 104)):
        torus_xz(FOCUS, -0.9, 0.35, r, 0.03, mat(GOLD, 0.2, 1, glow=0.3), (tilt, 20, 0))
    for k in range(7):  # pedras que levam ao santuário
        lathe([(0.02, 0), (0.42, 0), (0.46, 0.08), (0.38, 0.14), (0.02, 0.14)], mat("#bfe6ee", 0.4), (FOCUS - 0.6 - k * 0.95, -1.4 - 0.12 * k, -1.72), subsurf=0, segments=8)
    sparks(110, (FOCUS, -0.6, -0.4), (4.6, 2.6), "#c8fff0", 6, 0.015)
    area((FOCUS, -3, 3), (FOCUS, 1, 0), 2, 150, "#a8fff0")
    area((-7, -3, 4), (-4, 4, 0), 3, 360, "#8fb0ff")
    area((10, 4, 5), (5, 0, 0), 3, 420, "#c06aff")
    camera((0, -13.5, 0.35), (0, 0, 0.12), 38)


def eclipse():
    """Presente de 2026: o eclipse dentro do portal de pedra partido."""
    rnd = random.Random(2026)
    nebula("#08070d", "#5a2410", 0.06, 60, 0.9, 7.0)
    stars(260, 55, 12)
    x, z = FOCUS + 0.2, 0.15
    behind = lambda y: (x * (y + 13.5) / 14.1, y, 0.1 + (z - 0.1) * (y + 13.5) / 14.1)  # alinhado ao portal, visto da câmera
    halo(*behind(30), 15, "#ff6a10", 0.6, 0.1, 2.2)
    halo(*behind(6), 2.9, "#ff9a28", 1.4, 0.3, 2.0)
    halo(*behind(5.9), 1.45, "#ffd890", 3, 0.68, 1.4)
    disc(*behind(5.0), 1.0, flat("#060508"))
    for i in range(16):  # raios da coroa
        a = i * math.pi / 8 + 0.1
        r = rnd.uniform(1.6, 2.3)
        plate([(-0.03, 1.0), (0.03, 1.0), (0, r)], 0.01, flat("#ffa840", 1.1), behind(5.8), (0, math.degrees(a), 0), 0)
    stone, rune = mat("#5a4c46", 0.85), mat("#ff9420", 0.4, glow=2.2)
    for i in range(18):
        if i in (3, 4, 13):
            continue
        a = i * math.pi / 9
        drift = 0.16 if i in (2, 5, 12, 14) else 0
        r = 1.3 + drift
        turn = math.degrees(a) + rnd.uniform(-3, 3) + drift * 30
        px, pz = x + math.sin(a) * r, z + math.cos(a) * r
        box((px, 0.6, pz), (0.41, 0.5, 0.36), stone, (0, turn, 0), 0.06)
        if i % 2 == 0:
            box((px, 0.34, pz), (0.16, 0.04, 0.045), rune, (0, turn, 0), 0.01)
            box((px, 0.34, pz), (0.04, 0.04, 0.18), rune, (0, turn, 0), 0.01)
    rocks = [ball((0, -400, 0), 0.5, mat(c, 0.95)) for c in ("#3d3230", "#4f423c")]
    for rock in rocks:
        for v in rock.data.vertices:
            v.co *= rnd.uniform(0.94, 1.05)
    for _ in range(70):
        px = rnd.uniform(-10, 10)
        far = abs(px - x)
        pz = rnd.uniform(-2.4, 2.6)
        if far < 2.0 and pz > -1.7:
            continue
        s = rnd.uniform(0.12, 0.6)
        again(rnd.choice(rocks), (px, rnd.uniform(0, 9), pz), (rnd.uniform(0, 180), rnd.uniform(0, 180), 0), (s * 1.4, s, s * rnd.uniform(0.6, 1)))
    for _ in range(60):
        px = rnd.uniform(-10, 10)
        s = rnd.uniform(0.7, 1.6)
        again(rnd.choice(rocks), (px, rnd.uniform(-0.6, 3), -2.55 + 0.5 * math.exp(-((px - x) ** 2) / 6)), (rnd.uniform(0, 40), rnd.uniform(0, 40), 0), (s * 1.6, s, s * 0.7))
    sparks(120, (x, -0.5, -0.6), (5, 2.8), "#ffb850", 4, 0.017)
    area((x, 4.2, z), (x, -4, z), 2.4, 900, "#ff9a3c")
    area((-6, -6, 4), (0, 1, 0), 3, 420, "#8a7dd8")
    area((x + 4, -5, 3), (x, 0.6, z), 2, 560, "#ffc890")
    camera((0, -13.5, 0.1), (0, 0, 0.1), 38)


SCENES = {"grafite": grafite, "forja": brasa, "biblioteca": biblioteca, "constelacao": constelacao, "tesouro": ouro, "cristal": aurora, "eclipse": eclipse}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 2400
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 64
    for name in sys.argv[4:] or SCENES:
        reset()
        SCENES[name]()
        render(str(out / f"nivel-{name}.png"), width, width // 4, samples, 0.22, False, "#5a5668")
