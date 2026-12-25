"""Banners do perfil por nível, o Eclipse 2026 e os do baú do ano (ADR-054, ADR-087 e ADR-091): cada um é um lugar próprio.

Uso: python scripts/arte/banners.py <pasta> [largura] [amostras] [nomes…]
Formato 4:1, com o assunto perto de 2/3 da largura e a esquerda calma, para o nome por cima. O
cabeçalho do perfil corta em cima e embaixo: o que importa fica na faixa do meio. Arte própria.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import herois  # noqa: E402
from amizade import arcade, controller, trophy  # noqa: E402
from base import *  # noqa: E402,F403
from bau import chest  # noqa: E402
from horizonte import disc, fade, flat, ridge  # noqa: E402
from vazios import case, console, handheld  # noqa: E402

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
    """Nível 15: o salão da biblioteca de GAMES: estantes de caixas, consoles, fliperamas e o letreiro."""
    rnd = random.Random(15)
    wood, dark, gold = mat("#6a3f22", 0.4, coat=0.4), mat("#2a1a1c", 0.5, coat=0.3), mat(GOLD, 0.25, 1)
    hues = ("#c8321f", "#1d6fae", "#e0952b", "#2f8b4c", "#6a3bb6", "#e8e2d4", "#0f8b85", "#c83a7a")
    shell = box((0, -400, 0), (0.13, 0.5, 0.6), mat("#1b1d25", 0.3, coat=0.7), bevel=0.015)
    art = [box((0, -400, 0), (0.108, 0.02, 0.47), mat(h, 0.35, coat=0.6), bevel=0) for h in hues]
    band = [box((0, -400, 0), (0.108, 0.022, 0.07), mat(c, 0.4, glow=0.15), bevel=0) for c in ("#f4efe2", "#3f8fe0", "#5ac05a", "#e23a2a")]
    label = box((0, -400, 0), (0.034, 0.012, 0.24), mat("#fff3d6", 0.5), bevel=0)

    def row(x0, x1, y, z):
        x = x0
        while x < x1 - 0.12:
            kind, run = rnd.randrange(4), rnd.randint(4, 9)  # blocos por plataforma, todos da mesma altura
            for _ in range(run):
                if x > x1 - 0.12:
                    return
                cx = x + 0.07
                again(shell, (cx, y, z + 0.3))
                again(rnd.choice(art), (cx, y - 0.25, z + 0.255))
                again(band[kind], (cx, y - 0.25, z + 0.545))
                again(label, (cx, y - 0.262, z + 0.27))
                x += 0.142
            x += 0.05

    def shelf(x0, x1, y, floors, step):
        box(((x0 + x1) / 2, y + 0.45, 0.4), (x1 - x0, 0.1, 6), dark, bevel=0)
        led = mat("#ffb65a", 0.4, glow=2.6)
        for f in range(floors + 1):
            z = -2 + f * step
            box(((x0 + x1) / 2, y, z), (x1 - x0 + 0.1, 0.9, 0.1), wood, bevel=0.02)
            box(((x0 + x1) / 2, y - 0.42, z - 0.065), (x1 - x0 - 0.2, 0.03, 0.02), led, bevel=0)
            if f == floors:
                break
            base, mid = z + 0.05, (x0 + x1) / 2
            show = (f + int(x0 * 10)) % 3
            if show == 0:  # um console no meio da prateleira
                row(x0 + 0.12, mid - 0.62, y, base)
                console(mid, y - 0.12, base, rnd.choice(("#e9e6df", "#8a8f9c", "#3a3f58")), 1.15)
                row(mid + 0.62, x1 - 0.12, y, base)
            elif show == 1:  # caixas de frente
                row(x0 + 0.12, mid + 0.1, y, base)
                for k, m in enumerate(("disco", "monte", "losango")):
                    case((mid + 0.42 + k * 0.42, y - 0.2, base + 0.31), hues[(f * 3 + k) % 8], (-6, 0, 0), (0.4, 0.09, 0.56), m, peek=False)
            else:  # portátil e controle
                row(x0 + 0.12, mid - 0.55, y, base)
                handheld(mid - 0.26, y - 0.2, base, rnd.choice(hues[:5]), 0.72)
                with Group("pad") as pad_group:
                    controller((0, 0, 0), rnd.choice(("#e9e6df", "#e2902c", "#3f8fe0")), (55, 0, 0))
                pad_group.root.location, pad_group.root.scale = (mid + 0.28, y - 0.25, base + 0.2), (0.95,) * 3
                row(mid + 0.58, x1 - 0.12, y, base)
        for x in (x0, x1):
            box((x, y - 0.1, 0.5), (0.2, 1.1, 6), wood, bevel=0.03)

    for x0, x1 in ((-10.2, -7.3), (-7.1, -4.2), (-4.0, -1.1), (6.6, 9.5)):
        shelf(x0, x1, 2.2, 5, 0.86)
    plate([(-14, -4), (14, -4), (14, 6), (-14, 6)], 0.05, mat("#2b1a3a", 0.8), (0, 7, 0), bevel=0)
    # Letreiro de neon: um controle gigante
    halo(FOCUS, 6.6, 0.75, 4.8, "#ff7a2a", 0.55, power=1.6)
    amber, cyan = mat("#ff9a1c", 0.4, glow=1.7), mat("#1fb8ff", 0.4, glow=1.5)
    k = 1.95
    pad = [(-0.42, 0.42), (0.42, 0.42), (0.78, 0.36), (0.98, 0.08), (1.1, -0.42), (0.98, -0.66), (0.76, -0.6), (0.5, -0.22), (-0.5, -0.22), (-0.76, -0.6), (-0.98, -0.66), (-1.1, -0.42), (-0.98, 0.08), (-0.78, 0.36)]
    plate([(x * k * 1.0, z * k) for x, z in pad], 0.12, mat("#1c1428", 0.4, coat=0.6), (FOCUS, 5.6, 0.85), bevel=0.05)
    tube([(FOCUS + x * k, 5.4, 0.85 + z * k) for x, z in [*pad, pad[0]]], 0.045, amber, caps=False)
    a, b = 0.075 * k, 0.21 * k
    cross = [(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)]
    tube([(FOCUS - 0.62 * k + x, 5.4, 0.93 + z) for x, z in [*cross, cross[0]]], 0.035, cyan, caps=False, bezier=False)
    for dx, dz, c in ((0, 0.15, "#ffd23a"), (0.15, 0, "#ff4a2a"), (0, -0.15, "#4aff9a"), (-0.15, 0, "#ff5ad0")):
        torus_xz(FOCUS + (0.62 + dx) * k, 5.4, 0.93 + dz * k, 0.12, 0.034, mat(c, 0.4, glow=1.5), (90, 0, 0))
    box((0, 0, -2.25), (28, 16, 0.4), mat("#3a2230", 0.14, coat=0.9), bevel=0)
    # Fliperamas e o pedestal com o controle dourado
    for x, y, turn in ((FOCUS - 2.35, 1.7, 14), (FOCUS + 2.35, 1.7, -14)):
        cab = gather(lambda: arcade(0, 0), (x, y, -2.05), turn, 0.95)
        cab.rotation_euler = (0, 0, math.radians(turn + 16))
    lathe([(0.02, -2.05), (0.66, -2.05), (0.6, -1.85), (0.28, -1.7), (0.25, -1.05), (0.55, -0.86), (0.6, -0.76), (0.02, -0.76)], gold, (FOCUS, -0.2, 0))
    torus_xz(FOCUS, -0.2, -0.78, 0.56, 0.03, cyan)
    with Group("premio") as prize:
        controller((0, 0, 0), "#e9a53a", (62, 0, 0))
    prize.root.location, prize.root.scale = (FOCUS, -0.35, -0.16), (2.5,) * 3
    halo(FOCUS, 0.4, -0.15, 1.5, "#ffc060", 0.8, power=2)
    # Jogos que voam: caixas, cartuchos e um portátil
    for i, (dx, z, s, r, m) in enumerate(((-2.05, 1.25, 0.8, 18, "disco"), (1.5, 0.95, 0.9, -20, "monte"), (-2.75, -0.1, 0.62, -14, "losango"), (0.55, 1.45, 0.6, 10, "losango"), (-3.7, 0.95, 0.52, 24, "monte"))):
        group = case((0, 0, 0), hues[(i * 3 + 1) % 8], mark=m)
        group.root.location, group.root.scale = (FOCUS + dx, -0.6, z), (s,) * 3
        group.root.rotation_euler = (math.radians(-8), math.radians(r), math.radians(-r * 0.8))
    handheld(FOCUS + 2.55, -0.6, -0.55, "#e2552c", 0.85, (-10, 14, -16))
    for x, z in ((-8.6, 1.62), (-5.6, 1.62), (-2.55, 1.62), (8.0, 1.62)):
        tube([(x, 0.6, z + 0.2), (x, 0.6, 6)], 0.02, gold)
        ball((x, 0.6, z), 0.17, mat("#ffc870", 0.3, glow=3))
        area((x, 0.3, z - 0.1), (x, 2.2, -0.4), 0.5, 60, "#ffc27a")
    sparks(80, (FOCUS, 0, -0.3), (2.8, 2.2), "#ffe0a0", 5, 0.015)
    area((FOCUS, -2.5, 1.5), (FOCUS, -0.2, -0.3), 1.4, 110, "#ffd9a0")
    area((-2, -9, 5), (-3, 2, 0), 5, 560, "#ffdcae")
    area((FOCUS - 1, -6, 1.5), (FOCUS, 0, 0.6), 2, 170, "#ffe2b8")
    area((8, -4, 3), (4, 2, 0), 3, 300, "#9a8aff")
    camera((0, -13.5, 0.4), (0, 0, 0.08), 38)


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


# ---------------------------------------------------------------------------
# Baú do ano (ADR-091): um lugar por estilo de jogador
# ---------------------------------------------------------------------------


def gather(make, loc, turn=0.0, size=1.0):
    """Roda uma peça pronta e a leva inteira para outro lugar."""
    before = set(bpy.data.objects)
    make()
    root = bpy.data.objects.new("lugar", None)
    bpy.context.scene.collection.objects.link(root)
    for obj in set(bpy.data.objects) - before - {root}:
        if obj.parent is None and obj.type not in ("LIGHT", "CAMERA"):
            obj.parent = root
    root.location, root.scale, root.rotation_euler = loc, (size,) * 3, (0, 0, math.radians(turn))
    return root


def clouds(count, seed, low, high, depth, color, size=(0.5, 1.4), keep=None):
    rnd = random.Random(seed)
    puff = ball((0, -400, 0), 1.0, mat(color, 0.95, glow=0.3))
    for _ in range(count):
        x, y, z = rnd.uniform(-11, 11), rnd.uniform(*depth), rnd.uniform(low, high)
        x *= 1 + max(0, y) / 16
        if keep and keep(x, y, z):
            continue
        s = rnd.uniform(*size)
        for k in range(5):
            again(puff, (x + (k - 2) * s * 0.62, y + rnd.uniform(-0.3, 0.3), z + rnd.uniform(0, 0.22) * s), (0, 0, 0), s * (0.62 - abs(k - 2) * 0.13))


def explorador():
    """Balão e ilhas flutuantes sobre um mar de nuvens."""
    rnd = random.Random(31)
    plate([(-90, -40), (90, -40), (90, 50), (-90, 50)], 0.02, fade("#f0b860", "#0f6f94", -7, 10), (0, 70, 0), bevel=0)
    halo(16, 66, 5, 20, "#fff0b8", 0.9, power=1.8)
    disc(16, 65, 5, 3.2, flat("#fff6d8", 1.4))
    rock, moss, trunk, leaf = mat("#7a5a44", 0.9), mat("#4f9a4a", 0.85), mat("#6a4428", 0.8), mat("#2f7f52", 0.8)

    def island(x, y, z, s, seed):
        r = random.Random(seed)
        lathe([(0.02, -1.5), (0.22, -1.25), (0.5, -0.75), (0.72, -0.35), (1.0, -0.08), (0.98, 0.04), (0.02, 0.06)], rock, (x, y, z), segments=13, subsurf=0).scale = (s, s * 0.8, s)
        ball((x, y, z + 0.02 * s), (1.04 * s, 0.84 * s, 0.17 * s), moss)
        for _ in range(9):
            a, d = r.uniform(0, 6.28), r.uniform(0.2, 0.85)
            tx, ty, h = x + math.cos(a) * d * s, y + math.sin(a) * d * s * 0.7, r.uniform(0.35, 0.62) * s
            tube([(tx, ty, z + 0.1 * s), (tx, ty, z + 0.1 * s + h * 0.5)], 0.03 * s, trunk)
            for k in range(3):
                lathe([(0.02, 0), (h * (0.36 - k * 0.09), 0.01), (0.01, h * 0.5)], leaf, (tx, ty, z + 0.14 * s + h * (0.22 + k * 0.24)), subsurf=0, segments=9)

    island(FOCUS + 3.3, 3.4, -0.35, 1.75, 1)
    island(-1.0, 7.5, 0.7, 1.35, 2)
    island(-7.5, 10, 0.3, 1.6, 3)
    island(FOCUS + 0.6, 13, 2.3, 1.3, 4)
    white = mat("#f4efe2", 0.6)  # farol na ilha da frente
    lathe([(0.02, 0), (0.24, 0), (0.17, 1.15), (0.02, 1.15)], white, (FOCUS + 3.1, 2.9, -0.2), subsurf=0)
    for z in (0.25, 0.7):
        lathe([(0.215 - z * 0.05, 0), (0.205 - z * 0.05, 0.2)], mat("#c23a26", 0.5), (FOCUS + 3.1, 2.88, -0.2 + z), subsurf=0).scale = (1.05, 1.05, 1)
    lathe([(0.02, 0), (0.2, 0), (0.2, 0.05), (0.13, 0.06), (0.13, 0.26), (0.24, 0.28), (0.02, 0.5)], mat("#c23a26", 0.5), (FOCUS + 3.1, 2.9, 0.95), subsurf=0)
    ball((FOCUS + 3.1, 2.8, 1.12), 0.13, mat("#ffe9a0", 0.3, glow=6))
    bx, bz = FOCUS - 0.35, 0.55  # o balão
    colors = ("#e2552c", "#f4e3b8", "#e0a02c", "#f4e3b8")
    for i in range(16):
        a0, a1 = i * math.pi / 8, (i + 1) * math.pi / 8
        mesh = bpy.data.meshes.new("gomo")
        profile = [(0.17, -1.0), (0.34, -0.78), (0.72, -0.3), (0.94, 0.12), (0.92, 0.46), (0.7, 0.78), (0.36, 0.97), (0.02, 1.03)]
        verts, faces = [], []
        for r, z in profile:
            for k in range(5):
                a = a0 + (a1 - a0) * k / 4
                bulge = 1 + 0.035 * math.sin(math.pi * k / 4)
                verts.append((math.cos(a) * r * bulge, math.sin(a) * r * bulge, z))
        for row in range(len(profile) - 1):
            for k in range(4):
                faces.append((row * 5 + k, row * 5 + k + 1, row * 5 + k + 6, row * 5 + k + 5))
        mesh.from_pydata(verts, [], faces)
        for poly in mesh.polygons:
            poly.use_smooth = True
        mesh.materials.append(mat(colors[i % 4], 0.55, coat=0.2))
        gore = bpy.data.objects.new("gomo", mesh)
        bpy.context.scene.collection.objects.link(gore)
        sub = gore.modifiers.new("s", "SUBSURF")
        sub.levels = sub.render_levels = 2
        gore.location = (bx, 0, bz)
    basket = mat("#a8713a", 0.75)
    lathe([(0.02, 0), (0.17, 0), (0.21, 0.24), (0.18, 0.24), (0.15, 0.04), (0.02, 0.04)], basket, (bx, 0, bz - 1.62), subsurf=0, segments=16)
    for a in range(4):
        t = a * math.pi / 2 + 0.78
        tube([(bx + math.cos(t) * 0.18, math.sin(t) * 0.18, bz - 1.4), (bx + math.cos(t) * 0.19, math.sin(t) * 0.19, bz - 0.95)], 0.012, trunk)
    ball((bx, 0, bz - 1.12), (0.07, 0.07, 0.12), mat("#ffb030", 0.4, glow=6))
    clouds(120, 5, -3.2, -2.1, (-1, 22), "#ffe9cc", (0.7, 1.7))
    clouds(12, 9, 0.6, 2.4, (14, 24), "#ffeeda", (0.5, 1.0))
    coin = lathe([(0.02, -0.03), (0.15, -0.03), (0.17, 0), (0.15, 0.03), (0.02, 0.03)], mat("#ffc23a", 0.2, 0.9, glow=0.5), (0, -400, 0), (90, 0, 0), subsurf=0)
    for k in range(9):  # moedas de fase, em arco entre as ilhas
        t = k / 8
        again(coin, (-0.1 - 5.4 * t, 3.5, 0.75 + math.sin(math.pi * t) * 0.65), (0, 0, 22 * math.sin(k)), 1.0)
    dark = mat("#22323a", 0.8)
    for _ in range(12):
        x, z, s = rnd.uniform(-7, 1), rnd.uniform(0.2, 1.5), rnd.uniform(0.07, 0.13)
        tube([(x - s, 3, z + s * 0.4), (x, 3, z), (x + s, 3, z + s * 0.4)], s * 0.12, dark)
    area((-5, -7, 6), (0, 0, 0), 4, 1100, "#fff0d0")
    area((9, 6, 6), (2, 2, 0), 4, 1600, "#ffd08a")
    area((0, -6, -3), (0, 2, 0), 5, 320, "#8fd8e6")
    camera((0, -13.5, 0.4), (0, 0, 0.1), 38)


def gear(x, y, z, radius, teeth, material, turn=0.0, thick=0.22):
    points = []
    for i in range(teeth * 4):
        a = 2 * math.pi * i / (teeth * 4) + turn
        r = radius if i % 4 in (0, 1) else radius * (1 - 1.5 / teeth)
        points.append((math.sin(a) * r, math.cos(a) * r))
    plate(points, thick, material, (x, y, z), bevel=0.02)
    lathe([(radius * 0.62, 0), (radius * 0.7, 0), (radius * 0.7, 0.05), (radius * 0.62, 0.05)], material, (x, y - thick / 2, z), (90, 0, 0), subsurf=0, ring=True)
    a, b = radius * 0.12, radius * 0.36  # o eixo é um direcional de controle
    plate([(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)], 0.1, mat(GOLD, 0.22, 1), (x, y - thick / 2 - 0.02, z), (0, math.degrees(turn), 0), 0.02)


def especialista():
    """Dentro do grande relógio: engrenagens e a ampulheta gigante."""
    metals = [mat(c, r, 1) for c, r in (("#c98a3a", 0.3), ("#3f8f92", 0.36), ("#d9a441", 0.24), ("#7a5aa8", 0.4))]
    plate([(-14, -5), (14, -5), (14, 5), (-14, 5)], 0.05, mat("#1d2440", 0.8), (0, 5.5, 0), bevel=0)
    for i, (x, y, z, r, t) in enumerate(((-6.6, 3.2, 0.5, 1.75, 22), (-4.1, 3.6, -0.75, 1.15, 16), (-3.3, 3.1, 1.25, 0.95, 14), (-1.35, 3.7, 0.15, 1.45, 20), (0.35, 3.3, -1.3, 0.85, 12), (6.2, 3.3, 0.7, 1.6, 22), (7.4, 3.7, -1.35, 1.1, 16), (4.9, 3.8, -1.1, 0.9, 14), (-8.8, 3.8, -1.2, 1.2, 16), (9.0, 3.5, 1.4, 1.2, 16), (0.7, 3.9, 1.7, 0.95, 14))):
        gear(x, y, z, r, t, metals[i % 4], i * 0.37)
    halo(FOCUS, 4.6, 0, 3.6, "#ff9a3c", 0.5, power=2.2)
    x, k = FOCUS, 1.28
    brass, wood = metals[2], mat("#5a2a22", 0.35, coat=0.7)
    for side in (-1, 1):
        lathe([(0.02, -0.12), (1.02, -0.12), (1.1, -0.05), (1.1, 0.05), (1.02, 0.12), (0.02, 0.12)], wood, (x, 0, side * 1.2 * k + 0.02))
        torus_xz(x, 0, side * 1.2 * k + 0.02, 1.1, 0.045, brass)
        torus_xz(x, 0, side * 1.08 * k, 0.8, 0.04, brass)
    glass = mat("#ffe9d0", 0.03, coat=1)
    node = next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    node.inputs["Transmission Weight"].default_value, node.inputs["IOR"].default_value = 1.0, 1.06
    outline = [(0.62, -1.08), (0.76, -0.86), (0.74, -0.52), (0.42, -0.2), (0.075, 0), (0.42, 0.2), (0.74, 0.52), (0.76, 0.86), (0.62, 1.08)]
    lathe([(r * k, z * k) for r, z in outline], glass, (x, 0, 0))
    sand = mat("#ff9a20", 0.6, glow=0.9)
    lathe([(0.02, -1.06), (0.64, -1.06), (0.7, -0.88), (0.5, -0.7), (0.02, -0.4)], sand, (x, 0, 0)).scale = (k, k, k)
    lathe([(0.02, 0.05), (0.09, 0.07), (0.38, 0.23), (0.62, 0.48), (0.3, 0.44), (0.02, 0.34)], sand, (x, 0, 0)).scale = (k, k, k)
    tube([(x, 0, 0.1), (x, 0, -0.62)], 0.022, mat("#ffc24a", 0.4, glow=3))
    for i in range(4):
        a = i * math.pi / 2 + 0.6
        lathe([(0.07, -1.45), (0.09, -1.0), (0.05, -0.2), (0.08, 0), (0.05, 0.2), (0.09, 1.0), (0.07, 1.45)], brass, (x + math.cos(a) * 0.98, math.sin(a) * 0.98, 0), segments=16)
    for cx, cz, r in ((-6.0, -1.25, 0.62), (6.3, -0.3, 0.8)):  # mostradores
        lathe([(0.02, 0), (r, 0), (r, 0.1), (0.02, 0.1)], mat("#f6e7c4", 0.5, glow=0.35), (cx, 1.9, cz), (90, 0, 0), subsurf=0)
        torus_xz(cx, 1.82, cz, r, 0.07, brass, (90, 0, 0))
        for h in range(12):
            a = h * math.pi / 6
            box((cx + math.sin(a) * r * 0.8, 1.76, cz + math.cos(a) * r * 0.8), (0.035, 0.03, 0.12 if h % 3 else 0.2), wood, (0, math.degrees(a), 0), 0.005)
        for angle, size in ((-52, 0.6), (38, 0.42)):
            a = math.radians(angle)
            tube([(cx, 1.74, cz), (cx + math.sin(a) * r * size, 1.74, cz + math.cos(a) * r * size)], 0.03, wood)
    sparks(110, (FOCUS, -0.7, -0.3), (3.4, 2.0), "#ffc860", 3, 0.016)
    area((x, -1.6, -0.6), (x, 0, -1), 1.0, 60, "#ffae50")
    area((-6, -7, 5), (-3, 3, 0), 3, 950, "#ffe0c0")
    area((8, -5, 3), (4, 2, 0), 3, 620, "#ffd0b0")
    area((0, -8, -2), (0, 3, 0), 4, 260, "#a07ad8")
    camera((0, -13.5, 0.2), (0, 0, 0.0), 38)


def conquistador():
    """O pódio no alto da montanha, ao pôr do sol, com o grande troféu."""
    rnd = random.Random(12)
    plate([(-90, -40), (90, -40), (90, 50), (-90, 50)], 0.02, fade("#f08a2a", "#4a1030", -6, 9), (0, 70, 0), bevel=0)
    halo(FOCUS * 5.6, 66, 3, 16, "#ffb84a", 0.7, power=2)
    ridge(34, -3.0, 5.0, 1.3, 11, fade("#d8622c", "#7a2226", -3, 2.4), 34)
    ridge(24, -3.4, 4.0, 1.2, 25, fade("#a83a24", "#4c1520", -3.4, 0.6), 26)
    clouds(60, 4, -3.0, -2.0, (4, 20), "#ffb482", (0.8, 1.7))
    stone, light, gold = mat("#6a4438", 0.85), mat("#a87a58", 0.7), mat("#efb743", 0.18, 1)
    lump = ball((0, -400, 0), 1.0, stone)
    for _ in range(80):
        x = rnd.uniform(-10, 10)
        s = rnd.uniform(0.35, 0.95)
        again(lump, (x, rnd.uniform(-0.8, 3), -2.35 + 0.5 * math.exp(-((x - FOCUS) ** 2) / 9)), (rnd.uniform(0, 60), rnd.uniform(0, 60), 0), (s * 1.4, s, s * 0.6))
    for dx, h, number in ((0, 0.95, 1), (-1.35, 0.62, 2), (1.35, 0.4, 3)):
        lathe([(0.02, 0), (0.78, 0), (0.78, h), (0.7, h + 0.06), (0.02, h + 0.06)], light, (FOCUS + dx, 0.3, -1.95), segments=8, subsurf=0)
        lathe([(0.8, h - 0.1), (0.83, h - 0.1), (0.83, h - 0.02), (0.8, h - 0.02)], gold, (FOCUS + dx, 0.3, -1.95), segments=8, subsurf=0, ring=True)
        for k in range(number):
            box((FOCUS + dx + (k - (number - 1) / 2) * 0.16, -0.46, -1.95 + h * 0.45), (0.07, 0.06, 0.28), gold, bevel=0.01)
    trophy(FOCUS, 0.2, -0.95, 3.3)
    ball((FOCUS, -0.25, 0.62), (0.17, 0.08, 0.17), mat("#d42a1c", 0.08, coat=1, glow=0.5))
    trophy(FOCUS - 1.35, 0.2, -1.27, 1.5, "#cfd6de")
    trophy(FOCUS + 1.35, 0.2, -1.49, 1.4, "#c07a44")
    leaf = [(0, 0.2), (0.075, 0.06), (0.05, -0.1), (0, -0.14), (-0.05, -0.1), (-0.075, 0.06)]
    for side in (-1, 1):  # louros atrás do troféu
        for k in range(12):
            a = side * (2.75 - k * 0.2)
            for r, tilt in ((1.42, 30), (1.6, 62)):
                plate(leaf, 0.03, gold, (FOCUS + math.sin(a) * r, 0.95, 0.12 + math.cos(a) * r), (0, math.degrees(a) - side * (90 - tilt), 0), 0.015)
    red = [mat(c, 0.7) for c in ("#c8281e", "#e0852c")]
    pole = mat("#4a2a1e", 0.5)
    for i, x in enumerate((-8.4, -6.1, -3.9, -1.7, FOCUS + 3.5, FOCUS + 5.6)):
        top = (1.5, 1.15, 1.45, 1.05, 1.35, 1.1)[i]
        y = 1.6 + (i % 2) * 0.8
        tube([(x, y, -2.6), (x, y, top + 0.15)], 0.045, pole)
        ball((x, y, top + 0.2), 0.08, gold)
        rows, cols = 6, 14
        mesh = bpy.data.meshes.new("bandeira")
        verts = [(x + c / cols * 1.25, y + math.sin(c * 0.75 + i) * 0.13 * c / cols, top - r / rows * 0.72 + math.sin(c * 0.6 + i) * 0.05) for r in range(rows + 1) for c in range(cols + 1)]
        mesh.from_pydata(verts, [], [(r * 15 + c, r * 15 + c + 1, (r + 1) * 15 + c + 1, (r + 1) * 15 + c) for r in range(rows) for c in range(cols)])
        mesh.materials.append(red[i % 2])
        for poly in mesh.polygons:
            poly.use_smooth = True
        flag = bpy.data.objects.new("bandeira", mesh)
        bpy.context.scene.collection.objects.link(flag)
        flag.modifiers.new("g", "SOLIDIFY").thickness = 0.02
    papers = [box((0, -400, 0), (0.09, 0.015, 0.05), mat(c, 0.5, glow=0.25), bevel=0) for c in ("#ffd24a", "#e2552c", "#ffffff", "#ff9a3c")]
    for _ in range(170):
        again(rnd.choice(papers), (rnd.gauss(FOCUS, 3), rnd.uniform(-2, 2), rnd.uniform(-1.4, 1.9)), (rnd.uniform(0, 180), rnd.uniform(0, 180), rnd.uniform(0, 180)), rnd.uniform(0.6, 1.2))
    area((FOCUS + 3, 5, 4), (FOCUS, 0, 0), 2, 1300, "#ffb040")
    area((FOCUS - 3, -6, 4), (FOCUS, 0, 0), 2.5, 1500, "#fff0d0")
    area((-7, -5, 4), (-4, 2, 0), 3, 620, "#ffb088")
    camera((0, -13.5, 0.3), (0, 0, 0.05), 38)


def companheiro():
    """A squad inteira em volta da fogueira."""
    rnd = random.Random(44)
    plate([(-90, -40), (90, -40), (90, 50), (-90, 50)], 0.02, fade("#2f7a9a", "#060d26", -3, 14), (0, 70, 0), bevel=0)
    stars(420, 66, 44, spread=(48, 20), size=(0.04, 0.16))
    halo(-20, 64, 9, 9, "#cfe6ff", 0.5, power=2)
    disc(-20, 63, 9, 2.3, flat("#f4f8ff", 1.3))
    ridge(34, -3.0, 5.0, 1.3, 25, fade("#1f5a7a", "#0f2f4c", -3, 2.6), 34)
    pine, trunk = [mat(c, 0.9) for c in ("#123c3a", "#0f3034", "#1a4a40")], mat("#3a2418", 0.9)
    for i in range(46):
        x, y = rnd.uniform(-13, 13), rnd.uniform(4, 11)
        h = rnd.uniform(1.7, 3.2)
        tube([(x, y, -2.2), (x, y, -1.4)], 0.08, trunk)
        for k in range(4):
            lathe([(0.02, 0), (h * (0.27 - k * 0.055), 0.02), (0.01, h * 0.42)], pine[i % 3], (x, y, -1.7 + h * k * 0.2), subsurf=0, segments=10)
    box((0, 3, -2.2), (40, 14, 0.5), mat("#2a3a34", 0.95), bevel=0)
    fx, fz = FOCUS, -1.9
    for k in range(9):
        a = k * 0.7
        ball((fx + math.cos(a) * 0.52, -0.5 + math.sin(a) * 0.4, fz + 0.02), (0.15, 0.13, 0.11), mat("#5a5660", 0.9))
    for a in (-35, 30, 85):
        t = math.radians(a)
        tube([(fx - math.cos(t) * 0.42, -0.5 - math.sin(t) * 0.34, fz + 0.08), (fx + math.cos(t) * 0.42, -0.5 + math.sin(t) * 0.34, fz + 0.16)], 0.075, trunk)
    for dx, h, w, color, g in ((-0.13, 0.75, 0.2, "#ff6a08", 1.4), (0.14, 0.86, 0.2, "#ff8a10", 1.5), (0.0, 1.15, 0.26, "#ffa81c", 1.7), (0.02, 0.62, 0.15, "#ffe27a", 2.4)):
        lathe([(0.02, 0), (w, h * 0.2), (w * 0.72, h * 0.5), (0.01, h)], mat(color, 0.5, glow=g), (fx + dx, -0.55, fz + 0.12))
    halo(fx, 1.2, fz + 0.75, 3.0, "#ff8a2a", 0.75, power=2)
    squad = ((herois.cavaleiro, -2.55, 0.1, 42), (herois.arqueira, -1.3, 0.75, 20), (herois.mago, 1.3, 0.75, -20), (herois.samurai, 2.55, 0.1, -42))
    for make, dx, y, turn in squad:
        gather(make, (fx + dx, y, fz - 0.05), turn, 0.74)
    for x, y, color, s in ((-3.7, 2.2, "#d8622c", 1.0), (-7.4, 3.2, "#2f7a8a", 1.05)):  # barracas
        cloth = mat(color, 0.8)
        plate([(-1.15, 0), (1.15, 0), (0, 1.75)], 1.9, cloth, (x, y, -1.98), bevel=0.03)
        plate([(-0.5, 0), (0.5, 0), (0, 1.25)], 0.05, mat("#ffc468", 0.7, glow=1.5), (x, y - 0.98, -1.97), bevel=0)
        area((x, y - 1.4, -1.3), (x, y - 4, -2), 0.6, 30, "#ffb860")
    sparks(120, (fx, -0.4, fz + 0.9), (1.7, 2.4), "#ffb040", 3, 0.016)
    area((fx, -0.6, fz + 0.8), (fx, 0.7, fz + 1.3), 0.9, 210, "#ff9a40")
    area((fx, -3.2, fz + 0.9), (fx, 1, fz + 0.9), 1.6, 150, "#ffb468")
    area((-8, -5, 6), (0, 2, -1), 4, 560, "#7fa8ff")
    area((8, 5, 5), (2, 0, -1), 3, 520, "#6fd0e0")
    camera((0, -13.5, -0.1), (0, 0, -0.35), 38)


def lanternas():
    """Noite das Lanternas (Ano Novo Chinês, ADR-094): o dragão da festa passa pelo portal."""
    from skins import lantern

    rnd = random.Random(2027)
    plate([(-90, -40), (90, -40), (90, 50), (-90, 50)], 0.02, fade("#b8402e", "#1a0c33", -4, 13), (0, 70, 0), bevel=0)
    stars(260, 66, 27, spread=(48, 20), size=(0.04, 0.13))
    halo(-14, 64, 5.5, 11, "#ffd9a0", 0.6, power=2)
    disc(-14, 63, 5.5, 2.6, flat("#ffe9c4", 1.2))
    ridge(34, -3.2, 4.2, 1.2, 12, fade("#7a2a3e", "#3a1640", -3, 3), 34)
    red, dark, gold = mat("#b8231c", 0.35, coat=0.6), mat("#2a1220", 0.6), mat(GOLD, 0.22, 1)
    box((0, 2, -2.3), (40, 12, 0.4), mat("#4a2432", 0.5, coat=0.5), bevel=0)

    def roof(x, y, z, width, tall):
        curve = [(-1, 0.22), (-0.8, 0.02), (-0.5, 0.06), (-0.2, 0.5), (0.2, 0.5), (0.5, 0.06), (0.8, 0.02), (1, 0.22), (0.78, -0.08), (-0.78, -0.08)]
        plate([(a * width, b * tall) for a, b in curve][::-1], 0.7, mat("#1f5a5a", 0.4, coat=0.5), (x, y, z), bevel=0.03)
        tube([(x + a * width, y - 0.38, z + b * tall) for a, b in ((-1, 0.24), (-0.8, 0.04), (-0.5, 0.08), (-0.2, 0.52))], 0.045, gold)
        tube([(x + a * width, y - 0.38, z + b * tall) for a, b in ((1, 0.24), (0.8, 0.04), (0.5, 0.08), (0.2, 0.52))], 0.045, gold)

    for side in (-1, 1):  # portal
        for dx in (1.05, 2.15):
            tube([(FOCUS + side * dx, 1.2, -2.2), (FOCUS + side * dx, 1.2, 0.75 if dx < 2 else 0.35)], 0.15, red)
            lathe([(0.02, 0), (0.26, 0), (0.2, 0.22), (0.02, 0.22)], gold, (FOCUS + side * dx, 1.2, -2.15), subsurf=0)
        roof(FOCUS + side * 1.6, 1.2, 0.42, 1.0, 0.62)
    box((FOCUS, 1.2, 0.62), (2.5, 0.2, 0.24), red, bevel=0.03)
    box((FOCUS, 1.05, 0.62), (0.9, 0.12, 0.34), gold, bevel=0.03)
    d = plate([(0, 0.13), (0.13, 0), (0, -0.13), (-0.13, 0)], 0.06, mat("#5fd6a0", 0.1, coat=1, glow=1), (FOCUS, 0.96, 0.62), bevel=0.02)
    del d
    roof(FOCUS, 1.2, 0.86, 1.75, 0.85)
    for x, y, h in ((-9.4, 7, 1.5), (-6.4, 9, 2.0), (-1.6, 9, 1.6), (7.6, 7, 2.0)):  # casas
        box((x, y, -2.2 + h / 2), (1.7, 1.2, h), dark, bevel=0.03)
        for k in (-0.4, 0.4):
            box((x + k, y - 0.62, -2.2 + h * 0.55), (0.34, 0.05, 0.42), mat("#ffc05a", 0.4, glow=2.4), bevel=0.02)
        roof(x, y, -2.2 + h, 1.25, 0.6)
    # dragão da festa: corpo em onda, escamas e crina
    scale, belly = mat("#e2401f", 0.3, coat=0.7), mat("#ffc648", 0.25, 0.7)
    body = []
    for i in range(90):
        t = i / 89
        body.append(Vector((FOCUS + 2.9 - 6.6 * t, -0.9 + 0.5 * math.sin(t * 9), -1.05 + 0.55 * math.sin(t * 13 + 0.6) * (0.5 + t / 2) + t * 0.35)))
    deep, teal, cream = mat("#a81f18", 0.35, coat=0.6), mat("#1f8f86", 0.4, coat=0.5), mat("#fff1d0", 0.4, coat=0.4)
    for i in range(0, 90, 2):  # corpo de pano, em gomos, como na dança
        grow = 0.1 + 0.23 * min(1, i / 24)
        ahead = body[min(89, i + 1)] - body[max(0, i - 1)]
        tilt = -math.degrees(math.atan2(ahead.z, -ahead.x))
        ball(body[i], (0.1, grow, grow), scale if i % 4 else deep, (0, -tilt, 0))
        up = Vector((ahead.z, 0, -ahead.x)).normalized() if ahead.x < 0 else Vector((0, 0, 1))
        lathe([(0.02, 0), (0.09, 0), (0.05, 0.12), (0.004, 0.26)], teal, body[i] + up * (grow - 0.03), (0, math.degrees(math.atan2(up.x, up.z)) + 24, 0), subsurf=0)
        ball(body[i] - up * (grow * 0.72) + Vector((0, -grow * 0.55, 0)), (0.07, 0.05, 0.07), belly)
        if i % 4 == 0:
            ball(body[i] + Vector((0, -grow * 0.93, 0.03)), (0.075, 0.04, 0.075), belly)
    head = body[-1] + Vector((-0.34, -0.12, 0.2))
    for i in range(15):  # crina em labaredas
        a = math.radians(-35 + i * 15)
        tip = Vector((math.sin(a) * 0.95, -0.02 + 0.1 * (i % 3), math.cos(a) * 0.8))
        tube([head + tip * 0.35, head + tip * 0.72 + Vector((0.1, 0, 0)), head + tip * (1.0 if i % 2 else 0.82) + Vector((0.3, 0, 0.05))], [0.15, 0.11, 0.008], belly if i % 2 else teal)
    ball(head, (0.42, 0.4, 0.36), scale)
    tube([head + Vector((-0.1, 0, 0.05)), head + Vector((-0.5, 0, 0.04)), head + Vector((-0.86, 0, 0.1))], [0.32, 0.25, 0.17], scale)  # focinho
    tube([head + Vector((0.0, 0, -0.24)), head + Vector((-0.4, 0, -0.42)), head + Vector((-0.74, 0, -0.4))], [0.2, 0.15, 0.1], deep)  # queixo
    tube([head + Vector((-0.1, -0.02, -0.17)), head + Vector((-0.5, -0.02, -0.27)), head + Vector((-0.74, -0.02, -0.25))], [0.12, 0.08, 0.03], mat("#ff8a8a", 0.4))
    ball(head + Vector((-0.94, 0, 0.17)), (0.13, 0.17, 0.12), belly)
    for y in (-0.22, 0.22):
        for k in range(4):
            lathe([(0.045, 0), (0.004, -0.14)], cream, head + Vector((-0.42 - k * 0.12, y * (0.95 - k * 0.12), -0.1 + k * 0.03)), subsurf=0)
        ball(head + Vector((-0.24, y * 1.25, 0.24)), (0.15, 0.09, 0.14), cream)
        ball(head + Vector((-0.29, y * 1.58, 0.24)), (0.07, 0.04, 0.085), dark)
        ball(head + Vector((-0.31, y * 1.74, 0.28)), 0.024, mat("#ffffff", 0.2, glow=2))
        tube([head + Vector((-0.44, y * 1.3, 0.34)), head + Vector((-0.25, y * 1.4, 0.43)), head + Vector((-0.02, y * 1.3, 0.38))], [0.03, 0.07, 0.03], belly)
        tube([head + Vector((0.0, y * 0.7, 0.3)), head + Vector((0.16, y, 0.66)), head + Vector((0.46, y * 1.2, 0.86)), head + Vector((0.72, y * 1.2, 0.82))], [0.085, 0.07, 0.045, 0.008], cream)
        tube([head + Vector((-0.92, y * 0.6, 0.14)), head + Vector((-1.2, y, 0.34)), head + Vector((-1.45, y, 0.2)), head + Vector((-1.62, y, 0.34))], [0.035, 0.03, 0.022, 0.006], belly)
    for x0, x1, y, top in ((-9.5, -1.2, 2.2, 2.0), (-2.0, 3.8, -0.2, 2.15), (3.4, 9.5, 1.4, 2.05)):  # cordões
        n = 7
        tube([(x0 + (x1 - x0) * i / 20, y, top - 0.5 * math.sin(math.pi * i / 20)) for i in range(21)], 0.014, dark, bezier=False)
        for i in range(n):
            t = (i + 0.5) / n
            lantern((x0 + (x1 - x0) * t, y, top - 0.5 * math.sin(math.pi * t) - 0.3), 0.2 if i % 2 else 0.26, rnd.choice(("#ff3a22", "#ff8a2a", "#ff3a22")), 1.5)
    for i in range(16):  # lanternas no céu
        x, y, z = rnd.uniform(-22, 20), rnd.uniform(24, 34), rnd.uniform(0.5, 7)
        ball((x, y, z), (0.28, 0.28, 0.36), mat("#ffb050", 0.5, glow=2.5))
        halo(x, y + 0.4, z, 1.0, "#ff9a3a", 0.5)
    sparks(110, (FOCUS, -0.8, 0.2), (3.5, 2.2), "#ffc870", 8, 0.014)
    area((-6, -6, 5), (-1, 0, -0.5), 3.5, 700, "#ffc9a0")
    area((FOCUS + 4, -5, 4), (FOCUS, 0, 0), 3, 620, "#ff9a70")
    area((FOCUS - 3, -6, 1), (FOCUS - 2, 0, -1), 2, 320, "#fff0dc")
    camera((0, -13.5, -0.1), (0, 0, -0.3), 38)


def guardiao():
    """O portão da cidadela, com o cavaleiro de guarda."""
    rnd = random.Random(90)
    plate([(-90, -40), (90, -40), (90, 50), (-90, 50)], 0.02, fade("#f08ab0", "#241850", -3, 14), (0, 70, 0), bevel=0)
    halo(-18, 66, 5, 18, "#ffd0c0", 0.6, power=1.8)
    ridge(34, -3.0, 5.5, 1.3, 8, fade("#8a4a90", "#4a2c78", -3, 3), 34)
    stones = [mat(c, 0.85) for c in ("#7a62a8", "#6c5698", "#8a72b8")]
    block = [box((0, -400, 0), (1.0, 0.6, 0.4), m, bevel=0.05) for m in stones]
    gold, roof = mat(GOLD, 0.22, 1), mat("#3a2470", 0.5, coat=0.4)

    def wall(x0, x1, y, top):
        z = -2.4
        row = 0
        while z < top:
            x = x0 + (row % 2) * 0.5
            while x < x1:
                if not (abs(x - FOCUS) < 1.05 and z < 0.55 - max(0, abs(x - FOCUS) - 0.55) * 1.2):
                    again(rnd.choice(block), (x, y + rnd.uniform(-0.05, 0.05), z))
                x += 1.03
            z += 0.43
            row += 1
        x = x0
        while x < x1:
            box((x, y, top + 0.22), (0.5, 0.66, 0.46), rnd.choice(stones), bevel=0.05)
            x += 0.92

    wall(-10.5, 10.5, 3.2, 0.55)
    wall(FOCUS - 2.2, FOCUS + 2.2, 2.3, 1.15)
    window = mat("#ffc860", 0.4, glow=3)
    for x, y, h, r in ((FOCUS - 2.75, 2.0, 3.6, 0.62), (FOCUS + 2.75, 2.0, 3.6, 0.62), (-6.4, 3.6, 3.1, 0.7), (-2.6, 5.5, 4.3, 0.75), (FOCUS + 5.6, 4.5, 4.4, 0.8), (FOCUS, 6.5, 5.6, 1.0)):
        lathe([(0.02, 0), (r * 1.12, 0), (r, 0.5), (r * 0.96, h), (r * 1.2, h + 0.12), (r * 1.2, h + 0.36), (0.02, h + 0.36)], stones[0], (x, y, -2.4), segments=18, subsurf=0)
        lathe([(r * 1.3, 0), (r * 0.5, r * 1.3), (0.01, r * 2.6)], roof, (x, y, -2.05 + h), segments=18, subsurf=0)
        for z in (0.45, 0.72):
            box((x, y - r - 0.01, -2.4 + h * z), (0.16, 0.12, 0.36), window, bevel=0.03)
    halo(FOCUS, 3.0, -0.7, 1.7, "#ffb84a", 1.5, power=1.1)  # luz do portão
    arch = [(math.cos(math.pi * i / 16) * 1.12, math.sin(math.pi * i / 16) * 1.05) for i in range(17)]
    arch += [(math.cos(math.pi * i / 16) * 0.9, math.sin(math.pi * i / 16) * 0.84) for i in range(16, -1, -1)]
    plate(arch, 0.5, gold, (FOCUS, 1.95, -0.62), bevel=0.03)
    for side in (-1, 1):
        box((FOCUS + side * 1.01, 1.95, -1.5), (0.23, 0.5, 1.8), gold, bevel=0.03)
    iron = mat("#2a2238", 0.4, 0.8)
    for k in range(-3, 4):
        tube([(FOCUS + k * 0.26, 2.15, 0.6), (FOCUS + k * 0.26, 2.15, -0.35)], 0.035, iron)
    for z in (0.1, -0.2):
        tube([(FOCUS - 0.95, 2.15, z), (FOCUS + 0.95, 2.15, z)], 0.035, iron)
    outline = [(-0.95, 1.05), (-0.45, 1.16), (0, 1.32), (0.45, 1.16), (0.95, 1.05), (0.95, 0.1), (0.78, -0.55), (0.42, -1.02), (0, -1.32), (-0.42, -1.02), (-0.78, -0.55), (-0.95, 0.1)]
    plate([(x * 0.42, z * 0.42) for x, z in outline], 0.12, gold, (FOCUS, 1.72, 0.92), bevel=0.02)
    plate([(x * 0.35, z * 0.35) for x, z in outline], 0.16, mat("#5a2ec0", 0.12, coat=1, glow=0.5), (FOCUS, 1.68, 0.92), bevel=0.02)
    for x, y in ((FOCUS - 1.75, 1.7), (FOCUS + 1.75, 1.7), (-4.5, 2.7), (-8.3, 2.7), (FOCUS + 4.2, 2.7)):  # estandartes
        tube([(x - 0.36, y, 0.62), (x + 0.36, y, 0.62)], 0.035, gold)
        plate([(-0.3, 0.6), (0.3, 0.6), (0.3, -0.62), (0, -0.42), (-0.3, -0.62)], 0.03, mat("#6a2ec8", 0.7), (x, y, 0), bevel=0)
        plate([(0, 0.24), (0.13, 0), (0, -0.24), (-0.13, 0)], 0.05, gold, (x, y - 0.03, 0.12), bevel=0.01)
    box((0, 0, -2.35), (30, 9, 0.4), mat("#5a4a78", 0.7), bevel=0)
    for i in range(7):
        box((FOCUS, 1.4 - i * 0.62, -2.13), (2.3 - (i % 2) * 0.14, 0.54, 0.06), mat("#a08ac0", 0.7), bevel=0.03)
    for side in (-1, 1):  # braseiros
        x = FOCUS + side * 1.5
        lathe([(0.02, 0), (0.2, 0), (0.06, 0.12), (0.05, 0.62), (0.24, 0.8), (0.28, 0.95), (0.02, 0.9)], iron, (x, -0.3, -2.12), subsurf=0)
        lathe([(0.02, 0), (0.19, 0.12), (0.1, 0.36), (0.01, 0.62)], mat("#ff9a2a", 0.5, glow=3), (x, -0.3, -1.22))
        halo(x, -0.2, -1.0, 0.85, "#ff9a3a", 0.8, power=2)
        area((x, -0.6, -0.9), (FOCUS, 1.5, -0.8), 0.5, 60, "#ffa04a")
    gather(herois.cavaleiro, (FOCUS, -0.5, -2.12), 0, 0.8)
    sparks(80, (FOCUS, -0.5, -0.9), (3.0, 2.2), "#ffc870", 5, 0.015)
    area((-7, -6, 5), (-2, 3, 0), 3.5, 1000, "#ffc0b0")
    area((FOCUS + 5, -5, 4), (FOCUS, 1, 0), 3, 620, "#c0a0ff")
    area((FOCUS - 1, -6, 1.5), (FOCUS, 0, -1), 2, 280, "#fff0dc")
    camera((0, -13.5, -0.1), (0, 0, -0.3), 38)


SCENES = {"grafite": grafite, "forja": brasa, "biblioteca": biblioteca, "constelacao": constelacao, "tesouro": ouro, "cristal": aurora, "eclipse": eclipse}
YEAR = {"explorador": explorador, "especialista": especialista, "conquistador": conquistador, "companheiro": companheiro, "guardiao": guardiao, "lanternas": lanternas}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 2400
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 64
    for name in sys.argv[4:] or [*SCENES, *YEAR]:
        reset()
        {**SCENES, **YEAR}[name]()
        render(str(out / f"{'banner' if name in YEAR else 'nivel'}-{name}.png"), width, width // 4, samples, 0.22, False, "#5a5668")
