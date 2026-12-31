"""Os pedestais que se ganha em missão (ADR-124): a mesma pedra larga e o mesmo aro, cada um num mundo. Quem renderiza é `pedestal.py`."""

import math

import bpy

from base import Matrix, Vector, ball, box, lathe, mat, plate, rgb, tube
from celebracoes import leaf
from lendas import glow

TAU = 2 * math.pi

# corpo, tampo e borda
PRIZES = {
    "tronco": (("#5a3d28", 0.95), ("#c79a66", 0.8), ("#6fae4a", 0.9)),
    "tabuleiro": (("#3a2418", 0.35, 0, 0.8), ("#e8d9ba", 0.3, 0, 0.8), ("#d9a648", 0.2, 1)),
    "fliperama": (("#1c1436", 0.35, 0, 0.8), ("#0c0a18", 0.15, 0, 1), ("#ff3d9a", 0.3, 0, 0, 4)),
    "disco": (("#15161c", 0.3, 0, 0.9), ("#d8dbe6", 0.12, 1), ("#8a8fa3", 0.2, 1)),
    "gelo": (("#8cc6e6", 0.12, 0, 1), ("#cdeeff", 0.08, 0, 1), ("#ffffff", 0.4)),
    "engrenagens": (("#6a4422", 0.35, 0.9), ("#33363f", 0.4, 0.8), ("#e0a04a", 0.2, 1)),
    "lava": (("#1d1716", 0.9), ("#241c1a", 0.85), ("#ff6a1a", 0.5, 0, 0, 5)),
    "fossil": (("#8a6238", 0.95), ("#d9b883", 0.95), ("#f1e6cc", 0.7)),
    "drakkar": (("#6b4426", 0.75), ("#8a5c35", 0.7), ("#d9a648", 0.25, 1)),
    "tesouro": (("#7a1722", 0.6), ("#a3202c", 0.75), ("#ffcf5a", 0.15, 1)),
    "castelo": (("#8d8f96", 0.9), ("#a9abb2", 0.85), ("#6b6d75", 0.8)),
    "santuario": (("#5d6b6a", 0.9), ("#74837f", 0.85), ("#49e0c4", 0.3, 0, 0, 5)),
    # os dos presentes de 2026: a vila do Natal e a festa da Virada
    "vila": (("#dfe9f6", 0.85), ("#bfe0f4", 0.12, 0, 1), ("#ffcf7a", 0.3, 0, 0, 4)),
    "virada": (("#f4efe4", 0.25, 0, 0.8), ("#fbf7ee", 0.2, 0, 0.9), ("#f0bc4a", 0.18, 1)),
}


def around(a, r, z=0.0):
    return Vector((math.sin(a) * r, -math.cos(a) * r, z))


def nodes_on(material, build):
    """Troca a cor lisa do material por uma pintura feita de nós. `build(nodes, link, bsdf)`."""
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    build(tree.nodes, tree.links.new, bsdf)
    return material


def ramp(nodes, stops):
    node = nodes.new("ShaderNodeValToRGB")
    element = node.color_ramp.elements
    while len(element) < len(stops):
        element.new(0.5)
    for item, (at, color) in zip(element, stops):
        item.position, item.color = at, (*rgb(color), 1)
    return node


def paint_top(kind, slab):
    """A pintura do tampo: anéis da madeira, tabuleiro, arco-íris do disco, veios do gelo."""

    def rings(nodes, link, bsdf):
        at, noise, mix = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeVectorMath")
        noise.inputs["Scale"].default_value = 2.2
        mix.operation = "ADD"
        scale = nodes.new("ShaderNodeVectorMath")
        scale.operation, scale.inputs[3].default_value = "SCALE", 0.16
        link(at.outputs["Object"], noise.inputs["Vector"])
        link(noise.outputs["Color"], scale.inputs[0])
        link(at.outputs["Object"], mix.inputs[0])
        link(scale.outputs[0], mix.inputs[1])
        wave = nodes.new("ShaderNodeTexWave")
        wave.wave_type, wave.rings_direction = "RINGS", "Z"
        wave.inputs["Scale"].default_value, wave.inputs["Distortion"].default_value = 3.4, 0.8
        link(mix.outputs[0], wave.inputs["Vector"])
        tone = ramp(nodes, [(0.0, "#8a5c34"), (0.35, "#c89a64"), (1.0, "#e4bf8c")])
        link(wave.outputs["Fac"], tone.inputs["Fac"])
        link(tone.outputs["Color"], bsdf.inputs["Base Color"])

    def checker(nodes, link, bsdf):
        at, board = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexChecker")
        board.inputs["Scale"].default_value = 2.9
        board.inputs["Color1"].default_value, board.inputs["Color2"].default_value = (*rgb("#efe0c0"), 1), (*rgb("#2c1a12"), 1)
        turn = nodes.new("ShaderNodeMapping")
        turn.inputs["Rotation"].default_value = (0, 0, math.radians(45))
        turn.inputs["Location"].default_value = (0.001, 0.001, 0.13)
        turn.inputs["Scale"].default_value = (1, 1, 0)
        link(at.outputs["Object"], turn.inputs["Vector"])
        link(turn.outputs["Vector"], board.inputs["Vector"])
        link(board.outputs["Color"], bsdf.inputs["Base Color"])

    def rainbow(nodes, link, bsdf):
        at, parts = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ")
        angle, fold = nodes.new("ShaderNodeMath"), nodes.new("ShaderNodeMath")
        angle.operation = "ARCTAN2"
        fold.operation, fold.inputs[1].default_value = "MULTIPLY", 0.477
        ping = nodes.new("ShaderNodeMath")
        ping.operation, ping.inputs[1].default_value = "PINGPONG", 0.5
        link(at.outputs["Object"], parts.inputs[0])
        link(parts.outputs["Y"], angle.inputs[0])
        link(parts.outputs["X"], angle.inputs[1])
        link(angle.outputs[0], fold.inputs[0])
        link(fold.outputs[0], ping.inputs[0])
        tone = ramp(nodes, [(0.0, "#e8ecf6"), (0.18, "#ff8ab0"), (0.24, "#ffd27a"), (0.3, "#8af0a8"), (0.36, "#7ac4ff"), (0.42, "#b69aff"), (0.5, "#eef1fa")])
        link(ping.outputs[0], tone.inputs["Fac"])
        link(tone.outputs["Color"], bsdf.inputs["Base Color"])

    def veins(nodes, link, bsdf):
        at, cells = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexVoronoi")
        cells.feature = "DISTANCE_TO_EDGE"
        cells.inputs["Scale"].default_value = 1.7
        link(at.outputs["Object"], cells.inputs["Vector"])
        tone = ramp(nodes, [(0.0, "#ffffff"), (0.03, "#d9f3ff"), (0.08, "#7fc2e8"), (0.6, "#4a93c4")])
        link(cells.outputs["Distance"], tone.inputs["Fac"])
        link(tone.outputs["Color"], bsdf.inputs["Base Color"])

    def molten(nodes, link, bsdf):
        at, cells = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexVoronoi")
        cells.feature = "DISTANCE_TO_EDGE"
        cells.inputs["Scale"].default_value = 2.3
        link(at.outputs["Object"], cells.inputs["Vector"])
        tone = ramp(nodes, [(0.0, "#ff8a1e"), (0.03, "#ff4300"), (0.075, "#4a0c00"), (0.14, "#000000")])
        link(cells.outputs["Distance"], tone.inputs["Fac"])
        link(tone.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 3.4

    build = {"tronco": rings, "tabuleiro": checker, "disco": rainbow, "gelo": veins, "lava": molten}.get(kind)
    return nodes_on(slab, build) if build else slab


def gear(center, radius, teeth, thick, material, rot=(0, 0, 0)):
    outline = []
    for tooth in range(teeth):
        for part, out in ((0.0, 0.8), (0.18, 0.8), (0.3, 1.0), (0.66, 1.0), (0.78, 0.8)):
            a = (tooth + part) / teeth * TAU
            outline.append((math.cos(a) * radius * out, math.sin(a) * radius * out))
    plate(outline, thick, material, center, rot, 0.012)


def chess(kind, at, size, material):
    """As peças do jogo, torneadas; o cavalo é recortado."""
    foot = [(0.004, 0), (0.17, 0), (0.18, 0.03), (0.15, 0.07), (0.1, 0.1)]
    bodies = {
        "peao": [(0.06, 0.24), (0.09, 0.27), (0.06, 0.29), (0.11, 0.35), (0.115, 0.4), (0.08, 0.47), (0.004, 0.49)],
        "torre": [(0.085, 0.36), (0.12, 0.4), (0.13, 0.5), (0.085, 0.5), (0.085, 0.45), (0.004, 0.45)],
        "bispo": [(0.06, 0.32), (0.1, 0.36), (0.07, 0.38), (0.105, 0.47), (0.08, 0.57), (0.02, 0.63), (0.035, 0.66), (0.004, 0.69)],
        "rainha": [(0.065, 0.42), (0.11, 0.46), (0.07, 0.49), (0.13, 0.64), (0.09, 0.63), (0.04, 0.68), (0.045, 0.72), (0.004, 0.75)],
        "rei": [(0.07, 0.45), (0.115, 0.49), (0.075, 0.52), (0.13, 0.67), (0.1, 0.71), (0.004, 0.72)],
    }
    x, y, z = at
    if kind == "cavalo":
        lathe([(r * size, h * size) for r, h in [*foot, (0.09, 0.14), (0.004, 0.15)]], material, at, segments=32)
        head = [(-0.12, 0.12), (0.1, 0.12), (0.09, 0.24), (0.03, 0.3), (0.12, 0.31), (0.16, 0.37), (0.12, 0.44), (0.05, 0.52), (0.01, 0.6), (-0.03, 0.53), (-0.1, 0.46), (-0.14, 0.32)]
        plate([(a * size, b * size) for a, b in head], 0.1 * size, material, at, (0, 0, 25), 0.02 * size)
        return
    lathe([(r * size, h * size) for r, h in [*foot, *bodies[kind]]], material, at, segments=36)
    if kind == "rei":
        box((x, y, z + 0.8 * size), (0.03 * size, 0.03 * size, 0.16 * size), material, bevel=0.004)
        box((x, y, z + 0.82 * size), (0.1 * size, 0.03 * size, 0.03 * size), material, bevel=0.004)


def mushroom(at, size, cap="#d8362a"):
    lathe([(0.004, 0), (0.14 * size, 0), (0.1 * size, 0.3 * size), (0.11 * size, 0.46 * size), (0.004, 0.46 * size)], mat("#f3e6cf", 0.7), at, segments=24)
    lathe([(0.004, 0.42 * size), (0.3 * size, 0.42 * size), (0.34 * size, 0.5 * size), (0.24 * size, 0.66 * size), (0.1 * size, 0.74 * size), (0.004, 0.75 * size)], mat(cap, 0.35, coat=0.6), at, segments=32)
    for k in range(7):
        a = k * 2.4
        r = (0.0, 0.17, 0.2, 0.26, 0.24, 0.15, 0.27)[k] * size
        ball(Vector(at) + Vector((math.sin(a) * r, -math.cos(a) * r, (0.75 - (r / size) ** 2 * 2.1) * size)), 0.035 * size, mat("#fff6e6", 0.6))


def coin(at, rot, material, size=0.075):
    lathe([(0.004, -0.012), (size, -0.012), (size, 0.012), (size * 0.82, 0.012), (size * 0.8, 0.007), (0.004, 0.007)], material, at, rot, segments=24, subsurf=0)


def gem(at, size, color, rnd):
    lathe([(0.004, -0.6 * size), (0.55 * size, 0.0), (0.38 * size, 0.24 * size), (0.004, 0.25 * size)], mat(color, 0.04, coat=1, glow=0.5), at, (rnd.uniform(-35, 35), rnd.uniform(-35, 35), rnd.uniform(0, 90)), segments=8, subsurf=0)


def skull(at, size, turn):
    """Crânio de um caçador antigo: focinho comprido, dentes e a órbita vazia."""
    bone, dark = mat("#efe3c6", 0.7), mat("#2a1c12", 0.95)
    root = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(size, 4)
    before = set(bpy.data.objects)
    top = [(-0.5, 0.05), (-0.46, 0.34), (-0.2, 0.44), (0.12, 0.36), (0.5, 0.24), (0.62, 0.12), (0.58, 0.02), (0.1, 0.04), (-0.25, 0.0)]
    jaw = [(-0.42, 0.0), (-0.2, -0.08), (0.2, -0.05), (0.52, -0.04), (0.5, -0.13), (0.1, -0.17), (-0.3, -0.18), (-0.48, -0.1)]
    plate(top, 0.2, bone, (0, 0, 0), (0, 0, 0), 0.05)
    plate(jaw, 0.17, bone, (0, 0, 0), (0, 0, 0), 0.03)
    for x, z, r in ((-0.18, 0.22, 0.085), (0.42, 0.17, 0.035), (-0.36, 0.17, 0.05)):
        ball((x, -0.135, z), (r, 0.04, r), dark)
    for k in range(9):
        x = -0.02 + k * 0.068
        lathe([(0.004, -0.1), (0.022, 0.0), (0.004, 0.01)], mat("#fffbea", 0.4), (x, -0.13, 0.035 - 0.01 * (k % 2)), segments=8, subsurf=0)
    for o in set(bpy.data.objects) - before:
        o.matrix_world = root @ o.matrix_basis


def ornaments(kind, rnd):
    gold = mat("#e8b44a", 0.18, 1)
    if kind == "tronco":
        bark = [mat(c, 0.95) for c in ("#4a3020", "#5c3e29", "#6b4a32")]
        for i in range(96):
            a = i / 96 * TAU
            box(around(a, 1.68 + rnd.uniform(-0.015, 0.03), -0.25), (0.1, 0.07, rnd.uniform(0.19, 0.27)), bark[i % 3], (rnd.uniform(-4, 4), rnd.uniform(-5, 5), math.degrees(a)), 0.025)
        for i in range(34):
            a, s = rnd.uniform(0, TAU), rnd.uniform(0.07, 0.14)
            ball(around(a, rnd.uniform(1.52, 1.76), -0.15), (s, s, s * 0.5), mat(("#5f9a3c", "#4a8234", "#7ab44e")[i % 3], 0.95))
        for a, r, s in ((-0.98, 1.86, 0.62), (-0.8, 1.94, 0.42), (-1.16, 1.9, 0.36), (0.9, 1.9, 0.52), (1.08, 1.84, 0.7), (1.26, 1.9, 0.4), (0.2, 1.93, 0.3)):
            mushroom(around(a, r, -0.37), s, "#d8362a" if s > 0.45 else "#e08a3a")
        for i in range(22):
            a = i / 22 * TAU
            leaf(around(a, 1.88, -0.27), 0.17, mat(("#5f9a3c", "#86b84a", "#3f7a45")[i % 3], 0.7), (-60, rnd.uniform(-40, 40), math.degrees(a)))
    elif kind == "tabuleiro":
        light, dark = mat("#f0e0bd", 0.25, coat=1), mat("#26160f", 0.2, coat=1)
        order = ("torre", "cavalo", "bispo", "rainha", "peao", "peao", "peao")
        for i, piece in enumerate(order):
            a = 1.34 - i * 0.185
            chess(piece, around(a, 1.86, -0.37), 0.62 if piece != "peao" else 0.52, light)
        for i, piece in enumerate(("torre", "cavalo", "bispo", "rei", "peao", "peao", "peao")):
            a = -1.34 + i * 0.185
            chess(piece, around(a, 1.86, -0.37), 0.62 if piece != "peao" else 0.52, dark)
        for i in range(32):
            a = (i + 0.5) / 32 * TAU
            box(around(a, 1.695, -0.245), (0.3, 0.03, 0.12), light if i % 2 else dark, (0, 0, math.degrees(a)), 0.008)
    elif kind == "fliperama":
        tones = ("#ff3d5a", "#ffd23a", "#35b8ff", "#4ae07a", "#ffffff", "#c86bff")
        for i in range(28):
            a = (i + 0.5) / 28 * TAU
            if abs((a + math.pi) % TAU - math.pi) in (0,):
                continue
            tone = tones[i % 6]
            lathe([(0.004, 0), (0.115, 0), (0.12, 0.025), (0.1, 0.04), (0.004, 0.04)], mat("#0e0c18", 0.3, coat=1), around(a, 1.76, -0.19), (24 * -math.cos(a) * -1, 24 * math.sin(a), 0), segments=32)
            lathe([(0.004, 0.02), (0.085, 0.02), (0.088, 0.055), (0.07, 0.075), (0.004, 0.08)], mat(tone, 0.2, coat=1, glow=1.1), around(a, 1.76, -0.19), (24 * math.cos(a), 24 * math.sin(a), 0), segments=32)
        for a, tone in ((-0.98, "#ff2f4a"), (0.98, "#2f8cff")):
            at = around(a, 1.96, -0.34)
            lathe([(0.004, 0), (0.17, 0), (0.18, 0.05), (0.13, 0.09), (0.004, 0.1)], mat("#15121f", 0.35, coat=1), at, segments=36)
            tube([at + Vector((0, 0, 0.08)), at + Vector((0.03 * (1 if a > 0 else -1), 0, 0.36))], 0.026, mat("#d8dbe6", 0.15, 1), bezier=False)
            ball(at + Vector((0.035 * (1 if a > 0 else -1), 0, 0.42)), 0.105, mat(tone, 0.12, coat=1, glow=0.25))
        for r in (0.55, 0.95, 1.28):
            lathe([(r - 0.01, 0.0), (r + 0.01, 0.0), (r + 0.01, 0.006), (r - 0.01, 0.006)], glow("#35b8ff" if r != 0.95 else "#ff3d9a", 5), segments=128, ring=True)
        for i in range(16):
            a = i / 16 * TAU
            tube([around(a, 0.55, 0.004), around(a, 1.28, 0.004)], 0.008, glow("#7a4cff", 5), bezier=False)
    elif kind == "disco":
        for r in (0.5, 0.62, 0.9, 1.1, 1.28):
            lathe([(r - 0.004, 0.0), (r + 0.004, 0.0), (r + 0.004, 0.004), (r - 0.004, 0.004)], mat("#aeb4c6", 0.2, 1), segments=128, ring=True)
        lathe([(0.004, 0.0), (0.36, 0.0), (0.36, 0.008), (0.004, 0.008)], mat("#ff8a2a", 0.4), segments=64, subsurf=0)
        for i in range(17):
            a = i / 17 * TAU + 0.1
            tone = ("#5f6675", "#3f7ad8", "#d8433a", "#e0a02a", "#4aa86a", "#8a5cd8")[i % 6]
            turn = (12 * math.cos(a), 12 * math.sin(a), math.degrees(a) + rnd.uniform(-7, 7))
            box(around(a, 1.8, -0.22), (0.36, 0.09, 0.3), mat("#c9ccd6" if i % 2 else "#4a4e5c", 0.5), turn, 0.02)
            box(around(a, 1.856, -0.2), (0.27, 0.012, 0.17), mat(tone, 0.45, coat=0.5), turn, 0.004)
            box(around(a, 1.862, -0.17), (0.2, 0.012, 0.035), mat("#ffffff", 0.5), turn, 0.002)
    elif kind == "gelo":
        ice, snow = mat("#a9def6", 0.06, coat=1), mat("#f6fbff", 0.85)
        for i in range(26):
            a = i / 26 * TAU + rnd.uniform(-0.06, 0.06)
            s = rnd.uniform(0.2, 0.34)
            box(around(a, rnd.uniform(1.68, 1.8), -0.27), (s, s * 0.8, s * rnd.uniform(0.7, 1.2)), ice, (rnd.uniform(-22, 22), rnd.uniform(-22, 22), rnd.uniform(0, 90)), 0.035)
        for i in range(40):
            a, s = rnd.uniform(0, TAU), rnd.uniform(0.07, 0.15)
            ball(around(a, rnd.uniform(1.5, 1.9), -0.17 if i % 2 else -0.33), (s * 1.3, s, s * 0.55), snow)
        for i in range(34):
            a = i / 34 * TAU
            tall = rnd.uniform(0.1, 0.26)
            lathe([(0.004, -tall), (0.02, -tall * 0.5), (0.038, 0), (0.004, 0.01)], ice, around(a, 1.86, -0.24), segments=10, subsurf=0)
        for a, r, s in ((-1.05, 1.9, 0.5), (1.02, 1.92, 0.58), (1.2, 1.84, 0.4), (-0.86, 1.98, 0.34)):
            lathe([(0.004, 0), (0.16 * s, 0.02), (0.2 * s, 0.75 * s), (0.004, 1.15 * s)], ice, around(a, r, -0.38), (rnd.uniform(-12, 12), rnd.uniform(-14, 14), 0), segments=6, subsurf=0)
    elif kind == "engrenagens":
        brass, steel, copper = mat("#e6a94e", 0.42, 0.7), mat("#aab0c0", 0.42, 0.7), mat("#d0784a", 0.42, 0.7)
        for i in range(15):
            a = i / 15 * TAU
            big = (0.3, 0.2, 0.25)[i % 3]
            gear(around(a, 1.79, -0.24 + (0.03 if i % 2 else -0.02)), big, (12, 9, 10)[i % 3], 0.07, (brass, steel, copper)[i % 3], (12 * math.cos(a), 12 * math.sin(a), math.degrees(a)))
            ball(around(a, 1.85, -0.24 + (0.03 if i % 2 else -0.02)), big * 0.24, mat("#2a2620", 0.4, 0.8))
        for a, r in ((-1.02, 1.98), (1.02, 1.98)):
            gear(around(a, r, -0.2), 0.36, 14, 0.09, brass, (0, 0, math.degrees(a) * 0.5))
            gear(around(a, r + 0.05, -0.2), 0.19, 10, 0.08, copper, (0, 0, math.degrees(a) * 0.5))
        for i in range(36):
            ball(around(i / 36 * TAU, 1.3, 0.0), 0.024, brass)
        for r in (0.6, 1.0):
            lathe([(r - 0.014, -0.004), (r + 0.014, -0.004), (r + 0.014, 0.008), (r - 0.014, 0.008)], brass, segments=96, ring=True)
        tube([around(0.42, 1.92, -0.36), around(0.42, 1.98, -0.12), around(0.55, 1.98, -0.04), around(0.62, 1.94, -0.04)], 0.035, copper)
    elif kind == "lava":
        rock = [mat(c, 0.92) for c in ("#2a2220", "#1f1a19", "#362b28")]
        lathe([(1.6, -0.36), (1.76, -0.34), (1.76, -0.17), (1.6, -0.15)], glow("#ff3c00", 3), segments=128, ring=True)
        for i in range(38):
            a = i / 38 * TAU + rnd.uniform(-0.03, 0.03)
            box(around(a, 1.74, -0.25), (rnd.uniform(0.2, 0.27), 0.17, rnd.uniform(0.16, 0.26)), rock[i % 3], (rnd.uniform(-9, 9), rnd.uniform(-9, 9), math.degrees(a)), 0.03)
        for a, s in ((-1.02, 1.0), (1.02, 1.12), (0.72, 0.6), (-0.7, 0.55)):
            at = around(a, 1.98, -0.4)
            lathe([(0.3 * s, 0), (0.22 * s, 0.2 * s), (0.11 * s, 0.42 * s), (0.07 * s, 0.42 * s), (0.05 * s, 0.36 * s)], rock[1], at, segments=14, subsurf=0)
            ball(at + Vector((0, 0, 0.4 * s)), (0.075 * s, 0.075 * s, 0.03 * s), glow("#ff8a1e", 5))
            for k in range(3):
                b = (k - 1) * 0.8
                tube([at + Vector((math.sin(b) * 0.09 * s, -math.cos(b) * 0.09 * s, 0.42 * s)), at + Vector((math.sin(b) * 0.17 * s, -math.cos(b) * 0.17 * s, 0.3 * s)), at + Vector((math.sin(b + 0.15) * 0.25 * s, -math.cos(b + 0.15) * 0.25 * s, 0.14 * s))], [0.03 * s, 0.024 * s, 0.012 * s], glow("#ff4a00", 3.6))
    elif kind == "fossil":
        for z, tone, r in ((-0.33, "#6a4526", 1.73), (-0.28, "#8a6238", 1.76), (-0.23, "#a87c4a", 1.74), (-0.18, "#c79a62", 1.7)):
            lathe([(r - 0.1, z - 0.03), (r, z - 0.03), (r + 0.015, z), (r, z + 0.03), (r - 0.1, z + 0.03)], mat(tone, 0.98), segments=72, ring=True)
        bone = mat("#efe3c6", 0.65)
        for i in range(46):
            a, s = rnd.uniform(0, TAU), rnd.uniform(0.03, 0.08)
            ball(around(a, rnd.uniform(1.72, 1.92), -0.33), (s, s, s * 0.7), mat(("#a87c4a", "#8a6238", "#c79a62")[i % 3], 0.98))
        skull(around(0.98, 1.98, -0.24), 0.62, math.radians(-14))
        for k in range(6):  # costelas de quem dormia ali
            a = -1.28 + k * 0.105
            at = around(a, 1.86, -0.36)
            tall = 0.46 - abs(k - 2.5) * 0.06
            tube([at, at + Vector((-0.09, -0.05, tall * 0.6)), at + Vector((0.02, -0.02, tall)), at + Vector((0.12, 0, tall * 0.86))], [0.034, 0.03, 0.022, 0.008], bone)
        for a, s in ((0.1, 0.12), (-0.38, 0.09), (0.46, 0.08)):  # conchas em espiral
            at, turns = around(a, 1.8, -0.24), 30
            tube([at + Vector((math.cos(k * 0.5) * s * k / turns, -0.02, math.sin(k * 0.5) * s * k / turns)) for k in range(4, turns)], [0.006 + 0.026 * k / turns * s / 0.1 for k in range(4, turns)], mat("#d9c3a0", 0.6))
        for a in (-0.16, 0.3):
            at = around(a, 1.93, -0.35)
            tube([at + Vector((-0.12, 0, 0)), at + Vector((0.12, 0, 0.03))], 0.024, bone, bezier=False)
            for x in (-0.12, 0.12):
                for z in (-0.02, 0.025):
                    ball(at + Vector((x, 0, z + (0.03 if x > 0 else 0))), 0.033, bone)
    elif kind == "drakkar":
        wood = [mat(c, 0.75) for c in ("#6b4426", "#7d5230", "#5a3820")]
        for i in range(60):
            a = i / 60 * TAU
            box(around(a, 1.69, -0.25), (0.17, 0.05, 0.22), wood[i % 3], (0, 0, math.degrees(a)), 0.012)
        paints = (("#a82a22", "#efe0c0"), ("#2f5f9a", "#efe0c0"), ("#2a2320", "#d9a648"), ("#3f7a4a", "#efe0c0"))
        for i in range(17):
            a = i / 17 * TAU
            back, cross = paints[i % 4]
            tilt = (90 - 10, 0, math.degrees(a))
            at = around(a, 1.79, -0.24)
            lathe([(0.004, 0.0), (0.2, 0.0), (0.21, 0.02), (0.2, 0.035), (0.004, 0.05)], mat(back, 0.6), at, tilt, segments=36, subsurf=0)
            lathe([(0.185, 0.0), (0.215, 0.0), (0.215, 0.045), (0.185, 0.045)], mat("#b9bdc9", 0.3, 1), at, tilt, segments=36, ring=True)
            out = around(a, 1.84, -0.24)
            for turn in ((0, 45), (0, -45)):
                box(out, (0.36, 0.012, 0.045), mat(cross, 0.6), (0, turn[1], math.degrees(a)), 0.003)
            ball(around(a, 1.85, -0.24), 0.05, mat("#c9cdd8", 0.25, 1))
        prow = [(0, 0), (0.14, 0), (0.19, 0.13), (0.14, 0.27), (0.14, 0.36), (0.2, 0.4), (0.3, 0.36), (0.38, 0.38), (0.33, 0.42), (0.21, 0.47), (0.33, 0.54), (0.43, 0.59), (0.41, 0.65), (0.33, 0.62), (0.24, 0.64), (0.14, 0.66), (0.1, 0.74), (-0.02, 0.84), (-0.07, 0.83), (0.01, 0.7), (-0.04, 0.58), (-0.08, 0.42), (-0.08, 0.26), (-0.04, 0.12)]
        for side in (-1, 1):  # a cabeça que vai na proa, virada para fora
            at = around(side * 1.0, 1.86, -0.39)
            shape = [(x * side, z * 0.98) for x, z in prow]
            plate(shape if side > 0 else shape[::-1], 0.11, wood[1], at, bevel=0.018)
            ball(at + Vector((side * 0.16, -0.075, 0.57)), 0.024, glow("#ffb03a", 4))
            for k in range(4):  # a crista
                ball(at + Vector((side * (-0.055 - 0.008 * k), -0.02, 0.2 + 0.09 * k)), (0.028, 0.05, 0.028), gold)
            tube([at + Vector((side * 0.04, -0.075, 0.06)), at + Vector((side * 0.06, -0.075, 0.2)), at + Vector((side * 0.02, -0.075, 0.34)), at + Vector((side * 0.06, -0.075, 0.46))], 0.012, gold)
    elif kind == "tesouro":
        gems = ("#e0243a", "#2f8cff", "#2fcf6a", "#b04cff", "#ff9a2a", "#7af0ff")
        pile = [mat(c, 0.32, 0.72) for c in ("#ffcf4a", "#f0b430", "#ffdf7a")]
        lathe([(1.5, -0.16), (1.66, -0.17), (1.86, -0.27), (2.0, -0.39), (1.5, -0.4)], pile[1], segments=96, ring=True)
        for i in range(330):
            a, k = rnd.uniform(0, TAU), rnd.uniform(0, 1)
            slope = 34 * k
            flat = (-slope * math.cos(a) + rnd.uniform(-13, 13), -slope * math.sin(a) + rnd.uniform(-13, 13), 0)
            coin(around(a, 1.54 + 0.46 * k, -0.14 - 0.22 * k * k + rnd.uniform(-0.012, 0.02)), flat, pile[i % 3], 0.088)
        for i in range(34):
            a = rnd.uniform(0, TAU)
            gem(around(a, rnd.uniform(1.62, 1.92), -0.15), rnd.uniform(0.09, 0.16), gems[i % 6], rnd)
        at = around(-1.0, 1.9, -0.12)  # a coroa
        lathe([(0.17, 0), (0.2, 0), (0.21, 0.1), (0.18, 0.1)], gold, at, (0, -14, 0), segments=40, ring=True)
        for k in range(8):
            b = k / 8 * TAU
            lathe([(0.004, 0.2), (0.03, 0.1), (0.045, 0.02), (0.004, 0.02)], gold, at + Vector((math.sin(b) * 0.19, math.cos(b) * 0.19, 0.06)), (0, -14, 0), segments=10, subsurf=0)
            ball(at + Vector((math.sin(b) * 0.2 + 0.045, math.cos(b) * 0.2, 0.27)), 0.024, mat(gems[k % 6], 0.05, coat=1, glow=0.5))
        lathe([(0.004, 0), (0.12, 0), (0.12, 0.02), (0.03, 0.05), (0.03, 0.2), (0.07, 0.24), (0.15, 0.3), (0.17, 0.46), (0.15, 0.46), (0.12, 0.32), (0.004, 0.29)], gold, around(1.0, 1.9, -0.24), (0, 10, 0), segments=40)  # a taça
        for k in range(6):
            b = k / 6 * TAU
            ball(around(1.0, 1.9, 0.12) + Vector((math.sin(b) * 0.165 + 0.055, math.cos(b) * 0.165, 0)), 0.026, mat(gems[k], 0.05, coat=1, glow=0.5))
        lathe([(1.2, 0.0), (1.27, 0.0), (1.27, 0.01), (1.2, 0.01)], gold, segments=128, ring=True)
    elif kind == "castelo":
        stone = [mat(c, 0.92) for c in ("#8d8f96", "#7b7d85", "#9ea0a8")]
        for row in range(3):
            for i in range(46):
                a = (i + 0.5 * (row % 2)) / 46 * TAU
                box(around(a, 1.72, -0.335 + row * 0.075), (0.225, 0.09, 0.07), stone[(i * 7 + row) % 3], (0, 0, math.degrees(a)), 0.012)
        for i in range(34):
            a = i / 34 * TAU
            box(around(a, 1.72, -0.085), (0.18, 0.11, 0.12), stone[i % 3], (0, 0, math.degrees(a)), 0.012)
        for a, roof in ((-1.0, "#2f5fc0"), (1.0, "#2f5fc0"), (-0.42, "#a82a2a"), (0.42, "#a82a2a")):
            r, s = (1.96, 1.0) if abs(a) > 0.8 else (1.9, 0.72)
            at = around(a, r, -0.4)
            lathe([(0.17 * s, 0), (0.16 * s, 0.44 * s), (0.2 * s, 0.48 * s), (0.2 * s, 0.56 * s), (0.004, 0.56 * s)], stone[2], at, segments=20, subsurf=0)
            lathe([(0.23 * s, 0.55 * s), (0.12 * s, 0.76 * s), (0.004, 0.98 * s)], mat(roof, 0.5, coat=0.4), at, segments=24, subsurf=0)
            box(at + Vector((0, -0.165 * s, 0.32 * s)), (0.05 * s, 0.02, 0.1 * s), glow("#ffc86a", 3), (0, 0, 0), 0.008)
            tube([at + Vector((0, 0, 0.95 * s)), at + Vector((0, 0, 1.12 * s))], 0.007, gold, bezier=False)
            plate([(0, 0), (0.14 * s, 0.035 * s), (0, 0.08 * s)], 0.006, mat("#ffcf4a", 0.6), at + Vector((0.004, 0, 1.03 * s)), bevel=0.001)
        box(around(0, 1.81, -0.27), (0.42, 0.1, 0.24), stone[1], bevel=0.02)
        plate([(-0.12, -0.1), (0.12, -0.1), (0.12, 0.03), (0.07, 0.09), (0, 0.11), (-0.07, 0.09), (-0.12, 0.03)], 0.02, mat("#20130c", 0.9), around(0, 1.87, -0.285), bevel=0.002)
        for x in (-0.075, -0.025, 0.025, 0.075):
            box(Vector((x, -1.885, -0.29)), (0.013, 0.013, 0.2), mat("#a07a3a", 0.35, 1), bevel=0.003)
        for r in (0.42, 0.86, 1.28):
            lathe([(r - 0.008, -0.002), (r + 0.008, -0.002), (r + 0.008, 0.004), (r - 0.008, 0.004)], mat("#5f6169", 0.95), segments=96, ring=True)
        for ring_, count, turn in ((0.42, 8, 0.2), (0.86, 14, 0.0)):
            far = {0.42: 0.86, 0.86: 1.28}[ring_]
            for i in range(count):
                a = i / count * TAU + turn
                tube([around(a, ring_, 0.002), around(a, far, 0.002)], 0.007, mat("#5f6169", 0.95), bezier=False)
    elif kind == "santuario":
        shine = glow("#4af0d0", 6)
        stone = [mat(c, 0.92) for c in ("#66756f", "#58665f", "#7c8b84")]
        for i in range(30):
            a = i / 30 * TAU
            box(around(a, 1.72, -0.25), (0.33, 0.11, 0.2), stone[i % 3], (rnd.uniform(-3, 3), rnd.uniform(-3, 3), math.degrees(a)), 0.025)
            if i % 2:
                for x0, z0, x1, z1 in (((-0.04, -0.06, 0.04, 0.06), (0.04, -0.06, -0.04, 0.06)), ((0, -0.07, 0, 0.07), (0, 0.02, 0.05, 0.06)), ((-0.05, 0, 0.05, 0), (0, -0.06, 0, 0.06)))[i // 2 % 3]:
                    side = Vector((math.cos(a), math.sin(a), 0))
                    base = around(a, 1.785, -0.25)
                    tube([base + side * x0 + Vector((0, 0, z0)), base + side * x1 + Vector((0, 0, z1))], 0.011, shine, bezier=False)
        for a, s in ((-1.08, 1.1), (-0.72, 0.8), (0.72, 0.84), (1.08, 1.16), (2.3, 0.9), (-2.3, 0.9)):
            at = around(a, 1.97, -0.4)
            box(at + Vector((0, 0, 0.25 * s)), (0.2 * s, 0.13 * s, 0.52 * s), stone[2], (0, rnd.uniform(-5, 5), math.degrees(a) * 0.4), 0.04)
            tube([at + Vector((0, -0.075 * s, 0.14 * s)), at + Vector((0, -0.075 * s, 0.38 * s))], 0.012, shine, bezier=False)
            tube([at + Vector((-0.045 * s, -0.075 * s, 0.32 * s)), at + Vector((0, -0.075 * s, 0.25 * s)), at + Vector((0.045 * s, -0.075 * s, 0.32 * s))], 0.011, shine, bezier=False)
            lathe([(0.004, -0.06), (0.035, 0), (0.004, 0.08)], shine, at + Vector((0, 0, 0.62 * s)), segments=6, subsurf=0)
            for k in range(3):
                b = rnd.uniform(0.08, 0.13)
                ball(at + Vector((rnd.uniform(-0.12, 0.12), rnd.uniform(-0.08, 0.05), 0.02)), (b, b, b * 0.5), mat(("#4f7f42", "#6a9a4a")[k % 2], 0.95))
        for r in (0.5, 0.56, 1.02, 1.24):
            lathe([(r - 0.009, 0.0), (r + 0.009, 0.0), (r + 0.009, 0.006), (r - 0.009, 0.006)], shine, segments=128, ring=True)
        for i in range(8):
            a = i / 8 * TAU
            tube([around(a, 0.56, 0.004), around(a + 0.39, 1.02, 0.004), around(a + 0.785, 0.56, 0.004)], 0.01, shine, bezier=False)
    elif kind == "vila":
        snow = mat("#f2f7fd", 0.9)
        for i in range(64):  # neve fofa em volta
            a = i / 64 * TAU + rnd.uniform(-0.03, 0.03)
            r = rnd.uniform(0.13, 0.22)
            ball(around(a, rnd.uniform(1.62, 1.8), -0.33 + rnd.uniform(0, 0.05)), (r, r, r * 0.55), snow)
        lathe([(1.5, -0.12), (1.66, -0.13), (1.84, -0.25), (1.93, -0.4), (1.5, -0.4)], snow, segments=96, ring=True)
        wall, warm = [mat(c, 0.8) for c in ("#a8432f", "#c98b4a", "#7a4a34", "#b9593a")], glow("#ffc45a", 7)
        homes = ((-1.12, 1.18, 0), (-0.74, 0.92, 1), (0.76, 0.96, 2), (1.14, 1.22, 3), (2.2, 1.1, 1), (-2.2, 1.1, 2), (2.75, 1.0, 0), (-2.75, 1.0, 3))
        for a, s, w in homes:
            at, turn = around(a, 1.83, -0.27), math.degrees(a) * 0.55
            box(at + Vector((0, 0, 0.12 * s)), (0.24 * s, 0.17 * s, 0.24 * s), wall[w], (0, 0, turn), 0.008)
            roof = [(-0.17 * s, 0.22 * s), (0, 0.41 * s), (0.17 * s, 0.22 * s), (0.145 * s, 0.2 * s), (0, 0.355 * s), (-0.145 * s, 0.2 * s)]
            plate(roof, 0.24 * s, snow, at, (0, 0, turn), 0.018)
            plate([(-0.12 * s, 0.22 * s), (0, 0.35 * s), (0.12 * s, 0.22 * s)], 0.168 * s, wall[w], at, (0, 0, turn), 0.002)
            side = Vector((math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0))
            out = Vector((math.sin(math.radians(turn)), -math.cos(math.radians(turn)), 0)) * 0.088 * s
            for x, z in ((-0.06, 0.13), (0.06, 0.13)):
                box(at + side * x * s + out + Vector((0, 0, z * s)), (0.052 * s, 0.012, 0.066 * s), warm, (0, 0, turn), 0.003)
            box(at + out + Vector((0, 0, 0.05 * s)), (0.05 * s, 0.014, 0.1 * s), mat("#3a2417", 0.8), (0, 0, turn), 0.004)
            ball(at + out + Vector((0, 0, 0.255 * s)), 0.016 * s, warm)
            box(at + side * 0.075 * s + Vector((0, 0.02, 0.36 * s)), (0.045 * s, 0.045 * s, 0.13 * s), mat("#6a3a2c", 0.9), (0, 0, turn), 0.004)
            ball(at + side * 0.075 * s + Vector((0, 0.02, 0.43 * s)), (0.035 * s, 0.035 * s, 0.018 * s), snow)
        green = [mat(c, 0.9) for c in ("#1f5a3c", "#2a6e49")]
        for i, (a, s) in enumerate(((-1.36, 1.25), (-0.94, 0.82), (-0.52, 0.62), (0.55, 0.66), (0.95, 0.86), (1.36, 1.3), (1.75, 1.0), (-1.75, 1.0), (2.45, 1.1), (-2.45, 1.1), (3.1, 1.2))):
            at = around(a, 1.9 if abs(a) < 1.2 else 1.85, -0.36)
            tube([at, at + Vector((0, 0, 0.09 * s))], 0.022 * s, mat("#5a3a24", 0.9), bezier=False)
            for k in range(4):
                z, r = 0.06 + 0.105 * k, 0.155 - 0.032 * k
                lathe([(0.004, (z + 0.17) * s), (r * 0.45 * s, (z + 0.075) * s), (r * s, z * s), (0.004, (z + 0.02) * s)], green[i % 2], at, segments=16, subsurf=0)
                lathe([(0.004, (z + 0.176) * s), (r * 0.42 * s, (z + 0.088) * s), (r * 0.78 * s, (z + 0.036) * s), (0.004, (z + 0.06) * s)], snow, at, segments=16, subsurf=0)
            for k in range(9):
                b, h = k * 2.4, 0.09 + 0.045 * k
                ball(at + Vector((math.sin(b) * (0.15 - 0.013 * k) * s, math.cos(b) * (0.15 - 0.013 * k) * s, h * s)), 0.013 * s, glow(("#ffd45e", "#ff5a5a", "#6ad0ff")[k % 3], 6))
            ball(at + Vector((0, 0, 0.56 * s)), 0.024 * s, glow("#ffe08a", 9))
        for a in (-0.3, 0.3):  # postes de luz na frente
            at = around(a, 1.93, -0.38)
            tube([at, at + Vector((0, 0, 0.3))], 0.0095, mat("#20242e", 0.4, 1), bezier=False)
            ball(at + Vector((0, 0, 0.33)), 0.038, glow("#ffdf9a", 9))
            lathe([(0.05, 0.0), (0.03, 0.03), (0.004, 0.05)], mat("#20242e", 0.4, 1), at + Vector((0, 0, 0.36)), segments=12, subsurf=0)
        man = around(0.1, 1.95, -0.37)  # o boneco de neve
        for z, r in ((0.05, 0.075), (0.15, 0.056), (0.228, 0.04)):
            ball(man + Vector((0, 0, z)), r, snow)
        ball(man + Vector((0, -0.045, 0.228)), (0.007, 0.028, 0.007), mat("#ff8a2a", 0.6))
        for x in (-0.014, 0.014):
            ball(man + Vector((x, -0.037, 0.24)), 0.0055, mat("#101014", 0.4))
        lathe([(0.044, 0.0), (0.05, 0.012), (0.044, 0.024)], mat("#c4262c", 0.8), man + Vector((0, 0, 0.19)), segments=24, ring=True)
        lathe([(0.05, 0), (0.05, 0.008), (0.032, 0.01), (0.03, 0.06), (0.004, 0.06)], mat("#20242e", 0.7), man + Vector((0, 0, 0.262)), segments=24, subsurf=0)
        for k in range(5):  # riscos de patins no gelo
            a = k * 1.3
            tube([around(a, 0.3, 0.001), around(a + 0.7, 0.85, 0.001), around(a + 1.5, 0.7, 0.001), around(a + 2.1, 1.15, 0.001)], 0.0032, mat("#eaf6ff", 0.6))
    elif kind == "virada":
        shine, colors = glow("#ffd76a", 6), ("#ff5c9e", "#4cb6ff", "#62e08a", "#ffd76a", "#c08aff")
        for i in range(48):  # contas de ouro e pérola em volta
            a = i / 48 * TAU
            ball(around(a, 1.7, -0.13), 0.045 if i % 2 else 0.034, gold if i % 2 else mat("#fffaf0", 0.15, 0, coat=1))
        lathe([(1.68, -0.37), (1.86, -0.37), (1.88, -0.4), (1.68, -0.4)], gold, segments=128, ring=True)
        for i in range(24):  # o sol embutido no tampo
            a = i / 24 * TAU
            plate([(-0.03, 0.28), (0.03, 0.28), (0.004, 1.2 if i % 2 else 0.86), (-0.004, 1.2 if i % 2 else 0.86)], 0.006, gold, Vector((0, 0, 0.003)), (90, 0, math.degrees(a)), 0.001)
        lathe([(0.004, 0.0), (0.24, 0.0), (0.24, 0.008), (0.004, 0.008)], gold, segments=64)
        # a placa com o ano, em tubos acesos
        plate([(-0.44, -0.13), (0.44, -0.13), (0.47, 0.0), (0.44, 0.13), (-0.44, 0.13), (-0.47, 0.0)], 0.05, mat("#2a2036", 0.35, 0, coat=0.8), around(0, 1.86, -0.215), bevel=0.012)
        front = around(0, 1.905, -0.215)
        two = [(-0.055, 0.045), (-0.03, 0.078), (0.03, 0.078), (0.055, 0.04), (0.02, -0.01), (-0.055, -0.078), (0.06, -0.078)]
        zero = [(math.sin(k / 16 * TAU) * 0.052, math.cos(k / 16 * TAU) * 0.08) for k in range(17)]
        six = [(0.045, 0.078), (-0.01, 0.055), (-0.05, -0.01), (-0.045, -0.055), (0, -0.08), (0.048, -0.05), (0.045, -0.012), (0, 0.012), (-0.045, -0.02)]
        for x0, digit in ((-0.27, two), (-0.09, zero), (0.09, two), (0.27, six)):
            tube([front + Vector((x0 + x * 1.15, 0, z * 1.05)) for x, z in digit], 0.0125, shine)
        # fogos: rojões que sobem e estouram nos lados
        for a, s, k0 in ((-1.12, 1.15, 0), (1.12, 1.15, 1), (-0.72, 0.72, 2), (0.72, 0.72, 4), (2.5, 0.95, 3), (-2.5, 0.95, 2)):
            foot = around(a, 1.88, -0.38)
            top = foot + Vector((math.sin(a) * 0.10 * s, 0, 0.62 * s))
            tube([foot, foot + Vector((math.sin(a) * 0.02, 0, 0.3 * s)), top], [0.017, 0.011, 0.006], gold)
            tint = glow(colors[k0], 7)
            for i in range(26):
                f, t = math.acos(1 - 2 * (i + 0.5) / 26), math.pi * (1 + 5**0.5) * i
                d = Vector((math.cos(t) * math.sin(f), math.sin(t) * math.sin(f), math.cos(f)))
                far = (0.25 if i % 2 else 0.18) * s
                tube([top + d * 0.03 * s, top + d * far * 0.6, top + d * far - Vector((0, 0, 0.035 * s))], [0.003, 0.005, 0.003], shine if i % 3 else tint)
                ball(top + d * far - Vector((0, 0, 0.035 * s)), 0.0145 * s, tint if i % 2 else shine)
        for k in range(5):  # fitas enroladas caindo pela borda
            a = (-1.62, -0.98, 0.98, 1.62, 3.0)[k]
            strip = [around(a + math.sin(i * 0.9) * 0.045, 1.60 + 0.055 * i, -0.02 - 0.042 * i) for i in range(9)]
            tube(strip, 0.0125, mat(colors[k], 0.5, 0, coat=0.6))
        for i in range(40):  # confete
            a, r = rnd.uniform(0, TAU), rnd.uniform(1.5, 1.98)
            box(around(a, r, -0.045 if r < 1.62 else -0.385 + 0.0), (0.04, 0.024, 0.004), mat(colors[i % 5], 0.6), (rnd.uniform(-20, 20), rnd.uniform(-20, 20), rnd.uniform(0, 180)), 0.001)
