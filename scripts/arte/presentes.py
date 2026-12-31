"""Os presentes da ADR-125: a chegada (o portão dos Guardiões e a caixa dela) e a praia da Virada, onde o baú do ano se abre.

Uso: python scripts/arte/presentes.py <pasta> [amostras] [portao] [faixa] [caixa] [praia]
Quem recebe a pessoa no portão são as fotos das skins do app, coladas no lugar delas com a luz da cena. Arte própria.
"""

import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403
from amizade import controller  # noqa: E402
from horizonte import disc, fade, flat, ridge  # noqa: E402
from natal import bow  # noqa: E402

GOLD, NAVY, AMBER, IVORY = "#e0a83c", "#182a52", "#f0a63a", "#f4ecd8"
FLOOR = -2.1
TAU = 2 * math.pi
SCALE = float(os.environ.get("ESCALA", 1))

SHIELD = [(0, 1.0)] + [(0.857, 0.714), (0.857, 0.07), (0.8, -0.25), (0.66, -0.52), (0.42, -0.79), (0, -1.0), (-0.42, -0.79), (-0.66, -0.52), (-0.8, -0.25), (-0.857, 0.07), (-0.857, 0.714)]
PAD = [(-0.40, 0.50), (0.40, 0.50), (0.52, 0.42), (0.60, 0.24), (0.68, -0.05), (0.66, -0.20), (0.55, -0.24), (0.44, -0.16), (0.32, -0.08), (-0.32, -0.08), (-0.44, -0.16), (-0.55, -0.24), (-0.66, -0.20), (-0.68, -0.05), (-0.60, 0.24), (-0.52, 0.42)]


def scaled(outline, r, dx=0.0, dz=0.0):
    return [(x * r + dx, z * r + dz) for x, z in outline]


def emblem(at, r, field=NAVY, mark=AMBER, rim=GOLD, glow=0.0, rot=(0, 0, 0)):
    """O emblema do site: escudo, controle e três teclas."""
    with Group("emblema") as group:
        plate(scaled(SHIELD, r), r * 0.10, mat(field, 0.35, 0.2, coat=0.6), (0, 0, 0), bevel=r * 0.03)
        edge = scaled(SHIELD, r)
        tube([(x, -r * 0.06, z) for x, z in edge + edge[:1]], r * 0.055, mat(rim, 0.22, 1, glow=glow * 0.3), caps=False, bezier=False)
        light = mat(mark, 0.3, 0.2, coat=0.6, glow=glow)
        plate(scaled(PAD, r * 0.92, 0, r * 0.06), r * 0.06, light, (0, -r * 0.09, 0), bevel=r * 0.02)
        for x in (-0.24, 0, 0.24):
            box((x * r, -r * 0.09, -r * 0.42), (r * 0.18, r * 0.07, r * 0.17), light, bevel=r * 0.03)
        dark = mat(field, 0.4)
        for size in ((0.20, 0.06), (0.06, 0.20)):
            box((-r * 0.26, -r * 0.14, r * 0.25), (r * size[0], r * 0.03, r * size[1]), dark, bevel=r * 0.01)
        for x, z in ((0.22, 0.31), (0.33, 0.20)):
            ball((x * r, -r * 0.14, z * r), (r * 0.05, r * 0.02, r * 0.05), dark)
    group.root.location, group.root.rotation_euler = at, [math.radians(v) for v in rot]
    return group


def soft(*args):
    """Luz de área que ilumina sem aparecer no reflexo do chão e da água."""
    light = area(*args)
    light.visible_glossy = False
    return light


def shot(path, size, samples, ambient=0.3, color="#5b6f9c", transparent=False):
    render(str(path), *[round(v * SCALE) for v in size], samples, ambient, transparent, color)


def adding(color, strength):
    """Material que só soma luz ao que está atrás. Devolve ele, os nós e onde ligar a força (0 a 1)."""
    material = bpy.data.materials.new("luz")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    new, link = tree.nodes.new, tree.links.new
    gain, glow, clear, both, out = new("ShaderNodeMath"), new("ShaderNodeEmission"), new("ShaderNodeBsdfTransparent"), new("ShaderNodeAddShader"), new("ShaderNodeOutputMaterial")
    gain.operation, gain.inputs[1].default_value = "MULTIPLY", strength
    glow.inputs[0].default_value = (*rgb(color), 1)
    link(gain.outputs[0], glow.inputs[1])
    link(clear.outputs[0], both.inputs[0])
    link(glow.outputs[0], both.inputs[1])
    link(both.outputs[0], out.inputs[0])
    return material, new, link, gain.inputs[0]


def only_seen(mesh, material):
    obj = bpy.data.objects.new("luz", mesh)
    mesh.materials.append(material)
    bpy.context.scene.collection.objects.link(obj)
    obj.visible_shadow = obj.visible_diffuse = obj.visible_glossy = False
    return obj


def veil(points, color, strength):
    """Um facho: quadrilátero que some do primeiro par de pontos para o segundo, e nas laterais."""
    mesh = bpy.data.meshes.new("facho")
    mesh.from_pydata([Vector(p) for p in points], [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    for loop, at in zip(mesh.polygons[0].loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[loop].uv = at
    material, new, link, force = adding(color, strength)
    at, parts = new("ShaderNodeUVMap"), new("ShaderNodeSeparateXYZ")
    link(at.outputs[0], parts.inputs[0])

    def math_(kind, a, b):
        node = new("ShaderNodeMath")
        node.operation = kind
        for slot, value in zip(node.inputs, (a, b)):
            if isinstance(value, (int, float)):
                slot.default_value = value
            else:
                link(value, slot)
        return node.outputs[0]

    u, v = parts.outputs["X"], parts.outputs["Y"]
    link(math_("MULTIPLY", math_("SUBTRACT", 1.0, v), math_("MULTIPLY", math_("MULTIPLY", u, math_("SUBTRACT", 1.0, u)), 4.0)), force)
    return only_seen(mesh, material)


def shine(x, y, z, r, color, strength, power=2.0):
    """Clarão redondo, virado para a câmera."""
    mesh = bpy.data.meshes.new("clarao")
    mesh.from_pydata([(-r, 0, -r), (r, 0, -r), (r, 0, r), (-r, 0, r)], [], [(0, 1, 2, 3)])
    material, new, link, force = adding(color, strength)
    at, length, span, curve = new("ShaderNodeTexCoord"), new("ShaderNodeVectorMath"), new("ShaderNodeMapRange"), new("ShaderNodeMath")
    length.operation = "LENGTH"
    link(at.outputs["Object"], length.inputs[0])
    span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = 0, r
    span.inputs["To Min"].default_value, span.inputs["To Max"].default_value = 1, 0
    link(length.outputs["Value"], span.inputs["Value"])
    curve.operation, curve.inputs[1].default_value = "POWER", power
    link(span.outputs["Result"], curve.inputs[0])
    link(curve.outputs[0], force)
    obj = only_seen(mesh, material)
    obj.location = (x, y, z)
    return obj


# ------------------------------------------------------------------ o portão


def arch(half, spring, n=26):
    """O vão: sobe reto até `spring` e fecha em arco."""
    return [(-half, 0)] + [(-math.cos(i * math.pi / n) * half, spring + math.sin(i * math.pi / n) * half) for i in range(n + 1)] + [(half, 0)]


def column(x, y, tall, r):
    stone, trim = mat("#39466e", 0.55), mat(GOLD, 0.3, 0.9)
    lathe([(0.02, 0), (r * 1.6, 0), (r * 1.6, 0.26), (r * 1.3, 0.4), (r * 1.34, 0.52), (r * 1.02, 0.66), (0.02, 0.66)], stone, (x, y, FLOOR), subsurf=0)
    n, points = 20, []
    for i in range(n * 4):  # caneluras
        a = TAU * i / (n * 4)
        points.append((a, r * (0.93 + 0.07 * abs(math.sin(a * n / 2)))))
    mesh = bpy.data.meshes.new("fuste")
    verts, faces, rings = [], [], 6
    for k in range(rings):
        z, wide = 0.66 + (tall - 1.3) * k / (rings - 1), 1 - 0.12 * k / (rings - 1)
        verts += [(math.cos(a) * s * wide, math.sin(a) * s * wide, z) for a, s in points]
    m = len(points)
    faces = [(k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i) for k in range(rings - 1) for i in range(m)]
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new("fuste", mesh)
    mesh.materials.append(stone)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (x, y, FLOOR)
    lathe([(r * 0.86, 0), (r * 1.02, 0.05), (r * 1.02, 0.13), (r * 0.86, 0.18)], trim, (x, y, FLOOR + 0.7), ring=True, subsurf=0)
    lathe([(0.02, 0), (r * 0.9, 0), (r * 1.1, 0.12), (r * 1.7, 0.5), (r * 1.7, 0.68), (0.02, 0.68)], stone, (x, y, FLOOR + tall - 0.66), subsurf=0)
    lathe([(r * 0.88, 0), (r * 1.06, 0.05), (r * 1.06, 0.12), (r * 0.88, 0.17)], trim, (x, y, FLOOR + tall - 0.72), ring=True, subsurf=0)


def flame(x, y, z, s, light=150):
    """Fogo: línguas que sobem torcendo, claras embaixo e vermelhas na ponta, com o clarão em volta."""
    rnd = random.Random(int(x * 100) + 7)
    for i in range(11):
        a, near = TAU * i / 11 + rnd.uniform(-0.3, 0.3), rnd.uniform(0.02, 0.26)
        tall = (1.12 - near * 2.1) * rnd.uniform(0.82, 1.1) * s
        bx, by, sway = x + math.cos(a) * near * s, y + math.sin(a) * near * s, rnd.uniform(-0.11, 0.11) * s
        spine = [(bx, by, z), (bx + sway * 0.6, by, z + tall * 0.24), (bx - math.cos(a) * near * 0.5 * s - sway * 0.7, by, z + tall * 0.52), (bx - math.cos(a) * near * 0.8 * s + sway, by, z + tall * 0.78), (bx - math.cos(a) * near * s + sway * 0.2, by, z + tall)]
        tube(spine, [r * s for r in (0.075, 0.125, 0.095, 0.045, 0.004)], fade("#ffc04a", "#ff2f06", z + 0.06 * s, z + 0.86 * s, 1.1 + 0.8 * (near < 0.12)), caps=False)
    shine(x, y - 0.4, z + 0.4 * s, 1.5 * s, "#ff8a2a", 0.55)
    soft((x, y - 0.5 * s, z + 0.6 * s), (x * 0.6, y - 4, FLOOR), 0.5, light, "#ff9a3c")


def brazier(x, y, s=1.0):
    iron = mat("#1b2036", 0.35, 0.85)
    for a in range(3):
        t = TAU * a / 3 + 0.4
        tube([(x + math.cos(t) * 0.46 * s, y + math.sin(t) * 0.46 * s, FLOOR), (x + math.cos(t) * 0.12 * s, y + math.sin(t) * 0.12 * s, FLOOR + 0.85 * s), (x + math.cos(t) * 0.36 * s, y + math.sin(t) * 0.36 * s, FLOOR + 1.28 * s)], 0.035 * s, iron)
    lathe([(0.02, 0), (0.3 * s, 0.03 * s), (0.52 * s, 0.26 * s), (0.56 * s, 0.4 * s), (0.5 * s, 0.4 * s), (0.02, 0.2 * s)], iron, (x, y, FLOOR + 1.02 * s))
    lathe([(0.5 * s, 0), (0.58 * s, 0.03 * s), (0.58 * s, 0.09 * s), (0.5 * s, 0.12 * s)], mat(GOLD, 0.25, 1), (x, y, FLOOR + 1.36 * s), ring=True)
    flame(x, y, FLOOR + 1.3 * s, 1.15 * s)


def hanging(x, y, top, wide, tall):
    """Estandarte: pano azul com franja de âmbar e o emblema."""
    n, mesh = 28, bpy.data.meshes.new("pano")
    verts, faces = [], []
    for k in range(n + 1):
        t = k / n
        for i in range(13):
            u = i / 12 * 2 - 1
            low = tall * (1 + 0.16 * (1 - abs(u)))
            verts.append((x + u * wide / 2, y - 0.05 * math.sin(u * 5.2 + t * 2.2) * (0.4 + t), top - low * t))
    faces = [(k * 13 + i, k * 13 + i + 1, (k + 1) * 13 + i + 1, (k + 1) * 13 + i) for k in range(n) for i in range(12)]
    mesh.from_pydata(verts, [], faces)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    obj = bpy.data.objects.new("pano", mesh)
    mesh.materials.append(mat("#1f3a7a", 0.75, coat=0.1))
    bpy.context.scene.collection.objects.link(obj)
    gold = mat(GOLD, 0.35, 0.8)
    for side in (-1, 1):
        tube([(x + side * wide / 2, y - 0.06, top - tall * t) for t in (0, 0.25, 0.5, 0.75, 1)], 0.045, gold)
        tube([(x + side * wide / 2, y - 0.06, top - tall), (x, y - 0.08, top - tall * 1.16)], 0.045, gold, bezier=False)
    tube([(x - wide * 0.62, y, top + 0.02), (x + wide * 0.62, y, top + 0.02)], 0.06, gold, bezier=False)
    for side in (-1, 1):
        ball((x + side * wide * 0.64, y, top + 0.02), 0.1, gold)
    emblem((x, y - 0.16, top - tall * 0.44), wide * 0.36, "#16264a", AMBER, GOLD, 0.7)


def stamp(make):
    """Desenha uma peça uma vez, fora de cena, na origem, e devolve quem a repete quantas vezes precisar."""
    before = set(bpy.data.objects)
    make()
    kept = bpy.data.collections.new("molde")
    for obj in set(bpy.data.objects) - before:
        for owner in list(obj.users_collection):
            owner.objects.unlink(obj)
        kept.objects.link(obj)

    def put(loc, turn=0.0, lean=0.0, size=1.0):
        copy = bpy.data.objects.new("copia", None)
        copy.instance_type, copy.instance_collection = "COLLECTION", kept
        copy.location, copy.scale = loc, (size,) * 3
        copy.rotation_euler = (math.radians(lean), 0, math.radians(turn))
        bpy.context.scene.collection.objects.link(copy)

    return put


def shelves(y, far):
    """O que se vê pelo portão: uma parede de jogos, com as capas de frente, consoles, portáteis e controles."""
    from vazios import case, console, handheld

    rnd = random.Random(11)
    wood, dark = mat("#7a4a22", 0.45, coat=0.4), mat("#3a2110", 0.6)
    colors = ("#d8433a", "#2f7fd6", "#f0a83a", "#3aa86a", "#8a5cd6", "#e8762c", "#2bb0a8", "#c23a78", "#24508e")
    marks = ("disco", "monte", "nave")
    size = (0.5, 0.09, 0.68)
    covers = [stamp(lambda c=c, m=m: case((0, 0, 0), c, (0, 0, 0), size, m, False)) for k, c in enumerate(colors) for m in (marks[k % 3], marks[(k + 1) % 3])]
    pads = [stamp(lambda c=c: controller((0, 0, 0), c, (62, 0, 0))) for c in ("#e9e6df", "#2f7fd6", "#d8433a")]
    boxes = [stamp(lambda c=c: console(0, 0, 0, c)) for c in ("#e9e6df", "#3a3f52", "#8a5cd6")]
    pocket = [stamp(lambda c=c: handheld(0, 0, 0, c)) for c in ("#f0a83a", "#2bb0a8", "#c23a78")]
    back, tall, wide = y + far, 0.92, 0.6
    box((0, back + 0.34, 3.2), (9, 0.1, 12), dark, bevel=0)
    glow = mat("#ffd79a", 0.5, glow=3.2)
    for row in range(9):
        z = FLOOR + 0.82 + row * tall
        box((0, back + 0.06, z - 0.045), (9, 0.62, 0.09), wood, bevel=0.015)
        box((0, back - 0.22, z + tall - 0.11), (8.8, 0.03, 0.025), glow, bevel=0)  # a fita de luz debaixo da tábua
        for bay in (-3, -1, 1, 3):  # quatro vãos, com três lugares em cada um
            show = (row * 2 + (bay + 3) // 2) % 5
            for k in range(3):
                x = bay * 1.075 + (k - 1) * wide
                if show == 1 and k == 1:
                    rnd.choice(boxes)((x, back - 0.02, z), 0, 0, 0.82)
                elif show == 3 and k != 1:
                    rnd.choice(pocket)((x, back - 0.04, z), rnd.uniform(-8, 8), 0, 0.78)
                elif show in (3, 4) and k == 1:
                    rnd.choice(pads)((x, back - 0.04, z + 0.2), 0, 0, 1.25)
                else:
                    rnd.choice(covers)((x, back - 0.02 + 0.05 * (k % 2), z + 0.345), rnd.uniform(-5, 5), -6)
    for x in (-4.3, -2.15, 0, 2.15, 4.3):
        box((x, back - 0.06, 3.2), (0.13, 0.72, 12), wood, bevel=0.02)
    for side in (-1, 1):  # as estantes que levam até lá, de lado
        x = side * 2.95
        box((x + side * 0.24, y + 1 + far / 2, 3.2), (0.08, far - 1, 12), dark, bevel=0)
        for row in range(9):
            z = FLOOR + 0.82 + row * tall
            box((x, y + 1 + far / 2, z - 0.045), (0.56, far - 1, 0.09), wood, bevel=0.015)
            for k in range(8):
                rnd.choice(covers)((x - side * 0.04, y + 1.6 + k * 0.62, z + 0.345), side * 40, 0)
    box((0, y + far / 2, FLOOR + 0.78), (7, far + 1, 0.04), mat("#8a5426", 0.22, coat=0.8), bevel=0)


def gate():
    from banners import sparks

    y = 11.0
    half, spring, rise = 2.6, 2.75, 0.8
    stone, pale, gold = mat("#2b3558", 0.7), mat("#4a588a", 0.6), mat(GOLD, 0.25, 1)
    hole = [(x, z + FLOOR + rise) for x, z in arch(half, spring)]
    wall = [(-30, FLOOR - 1), (-30, 16), (30, 16), (30, FLOOR - 1)] + hole[::-1]
    plate(wall, 1.0, stone, (0, y, 0), bevel=0.04)
    rnd = random.Random(3)
    for row in range(16):  # as pedras da parede
        z = FLOOR + 0.45 + row * 0.82
        for i in range(-9, 10):
            x = i * 1.5 + (0.75 if row % 2 else 0)
            if abs(x) > half + 1.5 or z > spring + half + FLOOR + rise + 1.0:
                box((x, y - 0.5, z), (1.44, 0.1 + rnd.uniform(0, 0.07), 0.76), rnd.choice((stone, mat("#313c62", 0.72), mat("#27304f", 0.72))), bevel=0.05)
    n = 15  # aduelas do arco
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        r = half + 0.36
        box((-math.cos(a) * r, y - 0.66, FLOOR + rise + spring + math.sin(a) * r), (0.62, 0.5, 0.7), pale, (0, math.degrees(a) - 90, 0), bevel=0.05)
    for side in (-1, 1):
        for k in range(5):
            box((side * (half + 0.36), y - 0.66, FLOOR + rise + 0.33 + k * 0.67), (0.72, 0.5, 0.63), pale, bevel=0.05)
    tube([(x, y - 0.95, z) for x, z in hole], 0.07, gold)
    top = FLOOR + rise + spring + half
    emblem((0, y - 1.15, top + 0.34), 0.86, "#16264a", AMBER, GOLD, 1.2)
    # as portas abertas, de madeira com ferragem de ouro
    for side in (-1, 1):
        with Group("porta") as door:
            box((-side * half / 2, 0, (spring + 0.6) / 2), (half, 0.2, spring + 0.6), mat("#4a2a14", 0.5, coat=0.3), bevel=0.03)
            for z in (0.5, 1.75, 3.0):
                box((-side * half / 2, -0.12, z), (half * 0.96, 0.05, 0.16), gold, bevel=0.02)
                for k in range(5):
                    ball((-side * half * (0.12 + 0.19 * k), -0.16, z), 0.045, gold)
        seal = emblem((-side * half * 0.5, -0.18, 2.38), 0.42, "#16264a", AMBER, GOLD, 0.3)
        seal.root.parent = door.root
        door.root.location, door.root.rotation_euler = (side * half, y - 0.85, FLOOR + rise), (0, 0, math.radians(side * 62))
    shelves(y, 6.5)
    # o chão polido, a escada e o tapete
    floor = mat("#1a2342", 0.16, 0.1, coat=0.8)
    box((0, 0, FLOOR - 0.1), (60, 40, 0.2), floor, bevel=0)
    line = mat("#0f1630", 0.5)
    for i in range(-14, 15):
        box((i * 1.9, 0, FLOOR + 0.001), (0.035, 40, 0.01), line, bevel=0)
    for i in range(-8, 9):
        box((0, i * 1.9, FLOOR + 0.001), (60, 0.035, 0.01), line, bevel=0)
    carpet, edge = mat("#274a9a", 0.9), mat("#f0b84a", 0.45, 0.6)
    steps = 5
    for k in range(steps):
        z, at = FLOOR + rise * (k + 1) / steps, y - 3.6 + k * 0.52
        box((0, at + 3, z - 0.1), (half * 2.5 - k * 0.12, 6, 0.2), pale, bevel=0.03)
        box((0, at - 0.0 + 3, z + 0.012 - 0.1), (2.5, 6.02, 0.2), carpet, bevel=0.03)
        for side in (-1, 1):
            box((side * 1.2, at + 3, z + 0.02 - 0.1), (0.13, 6.03, 0.2), edge, bevel=0.03)
    box((0, -4.0, FLOOR + 0.012), (2.5, 23, 0.03), carpet, bevel=0.01)
    for side in (-1, 1):
        box((side * 1.2, -4.0, FLOOR + 0.02), (0.13, 23, 0.034), edge, bevel=0.01)
    for x, at in ((5.6, 8.6), (6.3, 4.4), (7.3, 0.2)):
        for side in (-1, 1):
            column(side * x, at, 11.5, 0.56)
    for x, at in ((4.45, 9.9), (8.2, 6.6), (9.6, 2.4)):
        for side in (-1, 1):
            hanging(side * x, at, 4.6, 1.5 if x > 5 else 1.25, 3.5 if x > 5 else 3.1)
    for x, at, s in ((3.93, 8.6, 0.95), (6.15, 3.0, 1.05)):
        for side in (-1, 1):
            brazier(side * x, at, s)
    # a luz que sai do portão
    shine(0, y + 1.0, 0.6, 3.6, "#ffb54e", 0.24, power=1.6)
    shine(0, y - 1.3, 0.4, 7.6, "#ff9f3c", 0.34, power=2.2)
    top_z = FLOOR + rise + spring + half * 0.8
    veil([(-half * 0.9, y - 1.2, FLOOR + rise), (half * 0.9, y - 1.2, FLOOR + rise), (5.0, -3, FLOOR + 0.05), (-5.0, -3, FLOOR + 0.05)], "#ffc774", 0.5)
    veil([(-half * 0.8, y - 1.1, top_z), (half * 0.8, y - 1.1, top_z), (3.8, 0.5, FLOOR + 2.5), (-3.8, 0.5, FLOOR + 2.5)], "#ffd592", 0.16)
    soft((0, y + 0.6, 2.0), (0, -6, FLOOR), 4.4, 5200, "#ffc06a")
    for side in (-1, 1):  # as estantes, iluminadas por dentro
        soft((side * 0.8, y + 2.2, 4.4), (side * 0.6, y + 6.5, 0.6), 2.4, 270, "#ffd9a0")
    soft((0, y - 2.8, 6), (0, y, 3), 3, 260, "#ffdca0")
    sparks(150, (0, 3.2, 0.4), (5.0, 3.0), "#ffd890", 9, 0.013)
    soft((-10, -9, 9), (0, 3, -1), 6, 2700, "#6f8ce8")
    soft((10, -9, 9), (0, 3, -1), 6, 2400, "#7a7ee8")
    soft((0, -12, 2.5), (0, 4, 0), 6, 260, "#c8d2ff")


# ------------------------------------------------------------------ a caixa


def package(out, samples, part):
    """A caixa das boas-vindas: azul do site, cantos de latão e o emblema no lacre."""
    paper, ribbon, gold = mat("#1d3a78", 0.32, coat=0.8), mat(AMBER, 0.28, 0.2, coat=0.8), mat("#f0bc4e", 0.2, 1, coat=0.4)
    w, d, h = 2.3, 1.75, 1.5
    if part == "corpo":
        for y in (-d / 2, d / 2):
            box((0, y, h / 2), (w, 0.08, h), paper, bevel=0.03)
        for x in (-w / 2, w / 2):
            box((x, 0, h / 2), (0.08, d, h), paper, bevel=0.03)
        box((0, 0, h * 0.5), (w - 0.1, d - 0.1, 0.05), mat("#ffd98a", 0.4, glow=7), bevel=0)
        box((0, -d / 2 - 0.045, h / 2), (0.42, 0.03, h), ribbon, bevel=0.01)
        box((w / 2 + 0.045, 0, h / 2), (0.03, 0.38, h), ribbon, bevel=0.01)
        for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2)):  # cantoneiras
            sx, sy = math.copysign(1, x), math.copysign(1, y)
            for z in (0.16, h - 0.2):
                box((x - sx * 0.15, y + sy * 0.03, z), (0.34, 0.05, 0.3), gold, bevel=0.02)
                box((x + sx * 0.03, y - sy * 0.15, z), (0.05, 0.34, 0.3), gold, bevel=0.02)
            box((x, y, h / 2), (0.1, 0.1, h), gold, bevel=0.03)
        for x in (-0.68, 0.68):  # rebites entre as cantoneiras
            for z in (0.42, 0.78, 1.14):
                ball((x, -d / 2 - 0.05, z), (0.05, 0.03, 0.05), gold)
        emblem((0, -d / 2 - 0.12, h * 0.52), 0.44, "#14244a", AMBER, "#f0bc4e", 0.5)
        area((0, 0, h * 0.7), (0, 0, 4), 1.2, 160, "#ffd27a")
    else:
        box((0, 0, h + 0.08), (w + 0.2, d + 0.2, 0.36), paper, bevel=0.05)
        box((0, 0, h + 0.09), (0.44, d + 0.24, 0.37), ribbon, bevel=0.012)
        box((0, 0, h + 0.09), (w + 0.24, 0.4, 0.37), ribbon, bevel=0.012)
        for x in (-w / 2 - 0.07, w / 2 + 0.07):
            for y in (-d / 2 - 0.07, d / 2 + 0.07):
                box((x, y, h + 0.08), (0.2, 0.2, 0.4), gold, bevel=0.05)
        bow(0, -0.1, h + 0.34, 0.92, ribbon, tails=False)
        emblem((0, -0.36, h + 0.42), 0.26, "#14244a", AMBER, "#f0bc4e", 0.6)
    area((-3.6, -5.0, 5.4), (0, 0, 0.8), 3.2, 560, "#fff1dc")
    area((4.4, -3.6, 2.2), (0, 0, 0.8), 3.0, 330, "#a9c6ff")
    area((2.8, 3.6, 4.4), (0, 0, 1.2), 1.6, 620, "#ffd08a")
    area((-3.4, 3.2, 3.0), (0, 0, 1.0), 1.6, 460, "#8fb8ff")
    camera((1.1, -13.0, 4.6), (0.02, 0.1, 1.3), 104)
    render(str(out / f"caixa-chegada-{part}.png"), 800, 800, samples)


# ------------------------------------------------------------------ a praia


def firework(x, y, z, r, color, seed, kind="flor"):
    """Um fogo aberto no céu: riscos finos com um ponto aceso no fim. O salgueiro cai comprido."""
    rnd = random.Random(seed)
    fall, rays, begin = {"flor": (0.30, 96, 0.14), "salgueiro": (0.95, 84, 0.05)}[kind]
    size = (r / 2.4) ** 0.5
    curve, tips = bpy.data.curves.new("fogo", "CURVE"), []
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", 0.022 * size, 1
    for i in range(rays):
        u, a = rnd.uniform(-1, 1), rnd.uniform(0, TAU)
        s = math.sqrt(1 - u * u)
        direction, reach = Vector((math.cos(a) * s, math.sin(a) * s * 0.4, u)), r * rnd.uniform(0.62, 1.04)
        spline = curve.splines.new("POLY")
        count = 10
        spline.points.add(count - 1)
        for k, item in enumerate(spline.points):
            t = begin + (1 - begin) * k / (count - 1)
            p = direction * reach * t + Vector((0, 0, -fall * r * t ** 2.4))
            item.co = (*p, 1)
            item.radius = 0.12 + 0.95 * (k / (count - 1)) ** 1.7
        tips.append(p + Vector((x, y, z)))
    obj = bpy.data.objects.new("fogo", curve)
    curve.materials.append(mat(color, 0.5, glow=8.0))
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (x, y, z)
    for at in tips:
        ball(at, 0.03 * size * rnd.uniform(0.7, 1.5), mat("#fffaf0", 0.5, glow=14))
    if kind == "flor":  # o miolo, de outra cor
        for i in range(46):
            u, a = rnd.uniform(-1, 1), rnd.uniform(0, TAU)
            s, d = math.sqrt(1 - u * u), r * rnd.uniform(0.18, 0.34)
            ball((x + math.cos(a) * s * d, y, z + u * d - 0.03 * r), 0.03 * size, mat("#fff0c0", 0.5, glow=12))
    shine(x, y + 0.4, z - fall * r * 0.2, r * 1.5, color, 0.32, power=2.2)


def palm(x, y, tall, lean, seed):
    rnd = random.Random(seed)
    trunk, leaf_ = mat("#2c2230", 0.85), mat("#16342f", 0.6, coat=0.2)
    pts = [(x + lean * (t ** 1.6), y, FLOOR + tall * t) for t in (0, 0.25, 0.5, 0.75, 1)]
    tube(pts, [0.17, 0.14, 0.12, 0.105, 0.1], trunk)
    for i in range(18):
        a = i / 18
        px = x + lean * (a ** 1.6)
        lathe([(0.10, 0), (0.155 - 0.05 * a, 0.03), (0.10, 0.07)], trunk, (px, y, FLOOR + tall * a), ring=True, subsurf=0, segments=14)
    top = Vector(pts[-1])
    for i in range(13):
        a = TAU * i / 13 + rnd.uniform(-0.15, 0.15)
        long, up = rnd.uniform(1.7, 2.4), rnd.uniform(0.25, 0.8)
        spine = [top + Vector((math.cos(a) * long * t, math.sin(a) * long * t * 0.7, up * math.sin(t * 2.2) - 1.3 * t * t)) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)]
        mesh = bpy.data.meshes.new("folha")
        verts, faces = [], []
        for k in range(24):
            t = k / 23
            j = min(int(t * 5), 4)
            p = spine[j].lerp(spine[j + 1], t * 5 - j)
            ahead = (spine[j + 1] - spine[j]).normalized()
            across = ahead.cross(Vector((0, 0, 1))).normalized()
            size = 0.46 * math.sin(math.pi * min(1, t * 0.9 + 0.1)) ** 0.6
            for side in (-1, 1):
                b = len(verts)
                verts += [p, p + ahead * 0.07, p + across * side * size + ahead * 0.22 - Vector((0, 0, size * 0.55))]
                faces.append((b, b + 1, b + 2))
        mesh.from_pydata(verts, [], faces)
        obj = bpy.data.objects.new("folha", mesh)
        mesh.materials.append(leaf_)
        bpy.context.scene.collection.objects.link(obj)
        tube(spine, 0.025, leaf_, caps=False)
    return top


def rough(material, scale, strength, detail=6.0, stretch=(1, 1, 1), distance=0.4):
    """Relevo por ruído: areia e mar."""
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    new, link = tree.nodes.new, tree.links.new
    at, turn, noise, bump = new("ShaderNodeNewGeometry"), new("ShaderNodeMapping"), new("ShaderNodeTexNoise"), new("ShaderNodeBump")
    turn.inputs["Scale"].default_value = stretch
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = scale, detail
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = strength, distance
    link(at.outputs["Position"], turn.inputs["Vector"])
    link(turn.outputs["Vector"], noise.inputs["Vector"])
    link(noise.outputs[0], bump.inputs["Height"])
    link(bump.outputs[0], bsdf.inputs["Normal"])
    return material


def candle(x, y, s=1.0, color="#ffd08a"):
    """Vela em copo de vidro, na areia."""
    lathe([(0.02, 0), (0.12 * s, 0), (0.13 * s, 0.3 * s), (0.02, 0.3 * s)], mat(color, 0.35, coat=0.8, glow=1.7), (x, y, FLOOR + 0.02), subsurf=0, segments=20)
    lathe([(0.004, 0), (0.028 * s, 0.05 * s), (0.004, 0.17 * s)], mat("#fff0b0", 0.4, glow=14), (x, y, FLOOR + 0.31 * s), segments=10, subsurf=0)
    soft((x, y - 0.2, FLOOR + 0.7 * s), (x, y - 0.4, FLOOR), 0.2, 7 * s, "#ffb45a")


def flower(x, y, z, s, seed):
    rnd = random.Random(seed)
    petal, heart = mat("#fdf8f0", 0.6, coat=0.2), mat("#f2c14a", 0.6)
    for i in range(6):
        a = TAU * i / 6 + rnd.uniform(0, 0.3)
        ball((x + math.cos(a) * s * 0.55, y + math.sin(a) * s * 0.55, z + s * 0.12), (s * 0.5, s * 0.3, s * 0.12), petal, (0, -18, math.degrees(a)))
    ball((x, y, z + s * 0.2), s * 0.2, heart)


def beach():
    from banners import stars

    rnd = random.Random(31)
    plate([(-120, -30), (120, -30), (120, 80), (-120, 80)], 0.02, fade("#43286e", "#060820", -3, 22), (0, 90, 0), bevel=0)
    stars(420, 86, 3, "#eaf0ff", (62, 34), (0.05, 0.19))
    shine(0, 84, -6, 46, "#b0408a", 0.26, power=1.8)
    # morros e a cidade acesa do outro lado da água
    ridge(74, -3.2, 11.0, 1.5, 5, fade("#2c2150", "#1a1740", -3, 9), 90)
    ridge(62, -3.2, 6.4, 1.3, 12, fade("#1f1a40", "#141334", -3, 5), 80)
    lit = [flat(c, 2.4) for c in ("#ffd58a", "#ffb35a", "#bfe0ff", "#ffe9c0")]
    dark = mat("#12122a", 0.8)
    x = -46.0
    while x < 46:
        w, h = rnd.uniform(1.0, 2.2), rnd.uniform(1.4, 6.2) * (0.55 + 0.45 * math.cos(x / 30))
        box((x, 58, -2.4 + h / 2), (w, 1.5, h), dark, bevel=0.02)
        across, tone = max(3, round(w / 0.24)), rnd.choice(lit)
        for i in range(across):  # janelas em grade, umas acesas e outras não
            for k in range(int(h / 0.3)):
                if rnd.random() < 0.5:
                    box((x + ((i + 0.5) / across - 0.5) * w * 0.86, 57.2, -2.15 + k * 0.3), (0.11, 0.02, 0.13), tone if rnd.random() < 0.75 else rnd.choice(lit), bevel=0)
        if h > 4.5:
            ball((x, 57.6, -2.3 + h), 0.09, flat("#ff5a4a", 6))
        x += w + rnd.uniform(0.05, 0.9)
    for fx, fy, fz, r, color, seed, kind in (
        (-13.5, 44, 11.8, 5.6, "#ffb93a", 1, "salgueiro"), (11.4, 50, 15.4, 5.4, "#ffcf5a", 2, "flor"), (-25.5, 52, 15.6, 5.6, "#ff4a86", 3, "flor"),
        (24.0, 48, 12.0, 5.8, "#35b8ff", 4, "flor"), (-2.6, 60, 20.0, 4.6, "#f4f0ff", 5, "flor"), (16.2, 56, 6.8, 2.7, "#a070ff", 6, "flor"),
        (-34, 50, 7.6, 3.0, "#a070ff", 7, "flor"), (-6.6, 56, 6.2, 2.4, "#4af08a", 8, "flor"), (5.4, 58, 9.2, 2.2, "#ff8a4a", 9, "flor"),
        (33.5, 54, 5.6, 2.6, "#ffb93a", 10, "salgueiro"), (-20.4, 58, 5.0, 1.8, "#ff6a5a", 11, "flor"),
    ):
        firework(fx, fy, fz, r, color, seed, kind)
    # o mar, a espuma e a areia
    sea = rough(mat("#0a1836", 0.09, 0.0, coat=0.5), 0.8, 1.0, 5, (0.32, 1.5, 1), 1.7)
    box((0, 36, FLOOR - 0.32), (150, 62, 0.4), sea, bevel=0)
    sand = rough(mat("#7d6458", 0.94), 2.2, 1.0, 9, (1, 1, 1), 0.3)
    wet = rough(mat("#4a3a44", 0.16, coat=0.7), 0.9, 0.18, 4)
    n, mesh = 90, bpy.data.meshes.new("areia")
    verts, faces, rows = [], [], 46
    for k in range(rows + 1):
        y = -12 + 18.6 * k / rows
        for i in range(n + 1):
            x = -24 + 48 * i / n
            fall = max(0.0, (y - 1.6 - 0.35 * math.sin(x * 0.35)) / 5) ** 1.5
            dune = 0.10 * math.sin(x * 0.7 + y * 0.5) * math.cos(y * 0.9 - x * 0.2) + 0.5 * max(0, abs(x) - 6.4) ** 1.2 * 0.12
            calm = min(1, max(0, (math.hypot(x, y * 0.8) - 1.6) / 2.4))
            verts.append((x, y, FLOOR + dune * calm * max(0, 1 - fall) - fall * 0.52))
    faces = [(k * (n + 1) + i, k * (n + 1) + i + 1, (k + 1) * (n + 1) + i + 1, (k + 1) * (n + 1) + i) for k in range(rows) for i in range(n)]
    mesh.from_pydata(verts, [], faces)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
        polygon.material_index = 1 if polygon.center.y > 3.5 else 0
    obj = bpy.data.objects.new("areia", mesh)
    mesh.materials.append(sand)
    mesh.materials.append(wet)
    bpy.context.scene.collection.objects.link(obj)
    foam = mat("#dfe6f6", 0.9)
    for off, thick in ((0, 0.055), (0.75, 0.04), (2.0, 0.035)):
        tube([(x, 6.1 + off + 0.35 * math.sin(x * 0.55 + off) + 0.12 * math.sin(x * 1.7), FLOOR - 0.24) for x in [-24 + 48 * i / 90 for i in range(91)]], thick, foam, caps=False)
    # palmeiras com varal de luz, velas, flores e o que cada um trouxe
    tops = [palm(-7.4, 2.6, 5.6, 1.5, 1), palm(7.6, 3.0, 5.2, -1.4, 2), palm(-10.6, 5.0, 4.6, 0.8, 3), palm(11.0, 4.6, 4.8, -0.9, 4)]
    bulbs = [mat(c, 0.3, glow=9) for c in ("#ffe2a0", "#ffd070")]
    for (a, b, sag) in ((tops[0], tops[2], 0.5), (tops[1], tops[3], 0.5)):
        line = [a.lerp(b, t) - Vector((0, 0, 1.0 + sag * 4 * t * (1 - t))) for t in [i / 12 for i in range(13)]]
        tube(line, 0.012, mat("#1a1622", 0.7), caps=False)
        for i, p in enumerate(line):
            ball(p - Vector((0, 0, 0.09)), (0.055, 0.055, 0.08), bulbs[i % 2])
    for side in (-1, 1):
        for i, (dx, dy, s) in enumerate(((2.5, -0.6, 1.1), (2.95, 0.3, 0.8), (3.5, -1.3, 1.3), (4.1, 0.0, 1.0), (4.9, -1.9, 1.35), (3.3, 1.5, 0.7), (5.4, 1.0, 1.0), (4.6, 2.2, 0.8))):
            candle(side * dx, dy, s)
        for i in range(26):
            flower(side * rnd.uniform(2.3, 5.8), rnd.uniform(-2.6, 2.2), FLOOR + 0.06, rnd.uniform(0.09, 0.17), i + 50 * side)
    cloth = mat("#f2ecdf", 0.85)
    box((-5.6, -0.7, FLOOR + 0.1), (2.3, 1.5, 0.05), cloth, (0, 3, 12), bevel=0.02)
    with Group("controle") as toy:
        controller((0, 0, 0), "#e9e6df", (12, 0, 24))
    toy.root.location, toy.root.scale = (-5.4, -1.0, FLOOR + 0.3), (1.0,) * 3
    with Group("controle") as toy:
        controller((0, 0, 0), "#ffb43a", (10, 0, -30))
    toy.root.location, toy.root.scale = (-6.0, -0.5, FLOOR + 0.3), (1.0,) * 3
    # a luz dos fogos na praia
    soft((-9, 9, 11), (0, 0, -2), 6, 1500, "#ffb06a")
    soft((10, 10, 10), (1, 0, -2), 6, 1400, "#8ab4ff")
    soft((0, -10, 8), (0, 1, -2), 7, 420, "#c8c0ff")
    soft((0, -6, 1.2), (0, 0, -1.6), 3, 120, "#ffd9a8")


# ------------------------------------------------------------------ quem recebe

PHOTOS = Path(__file__).parents[2] / "src/features/characters/fotos/skins"
# de cada lado do tapete, do portão para cá: a skin e o lugar
WELCOME = (("cartografo", -2.95, 6.4), ("solar", 2.95, 6.4), ("relojoeira", -3.55, 3.7), ("jarl", 3.6, 3.7), ("valquiria", -4.35, 1.0), ("estelar", 4.35, 1.0), ("corsario", -5.35, -1.7), ("alvorada", 5.35, -1.7))


def crowd(empty, out, size):
    """Cola as skins no chão da cena: tamanho pela câmera, luz do portão do lado de dentro, sombra e reflexo no piso."""
    import numpy as np
    from bpy_extras.object_utils import world_to_camera_view
    from PIL import Image, ImageFilter
    from cenas import ilumina, recorta

    scene = bpy.context.scene
    w, h = Image.open(empty).size
    scene.render.resolution_x, scene.render.resolution_y = size
    bpy.context.view_layer.update()

    def at(x, y, z):
        p = world_to_camera_view(scene, scene.camera, Vector((x, y, z)))
        return p.x * w, (1 - p.y) * h

    canvas = Image.open(empty).convert("RGBA")
    for name, x, y in WELCOME:
        photo = recorta(PHOTOS / f"{name}-pe.webp")
        (fx, fy), (_, top) = at(x, y, FLOOR), at(x, y, FLOOR + 2.72)
        tall = round(fy - top)
        photo = photo.resize((round(photo.width * tall / photo.height), tall), Image.LANCZOS)
        far = min(1.0, max(0.0, (y + 2) / 9))
        photo = ilumina(photo, -1 if x > 0 else 1, (0.92 - 0.12 * far, 0.94 - 0.12 * far, 1.20 - 0.10 * far), (1.34, 0.88, 0.46), 0.50 + 0.35 * far)
        left = round(fx - photo.width / 2)
        # o reflexo no piso polido
        mirror = np.asarray(photo.transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(tall * 0.008))).astype(float)
        mirror[..., 3] *= np.clip(0.34 - np.linspace(0, 1, tall) * 0.62, 0, 1)[:, None]
        canvas.alpha_composite(Image.fromarray(mirror.astype(np.uint8), "RGBA").crop((0, 0, photo.width, max(1, min(tall, h - round(fy))))), (left, min(h - 1, round(fy)))) if left >= 0 and left + photo.width <= w and round(fy) < h else None
        shade = Image.new("L", (round(tall * 0.7), round(tall * 0.16)), 0)
        shade.paste(190, (round(shade.width * 0.2), round(shade.height * 0.32), round(shade.width * 0.8), round(shade.height * 0.68)))
        dark = Image.new("RGBA", shade.size, (0, 0, 0, 0))
        dark.putalpha(shade.filter(ImageFilter.GaussianBlur(tall * 0.03)))
        layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        layer.paste(dark, (round(fx - shade.width / 2), round(fy - shade.height * 0.56)))
        layer.alpha_composite(photo, (max(0, left), round(fy - tall)), (max(0, -left), 0)) if left < w else None
        canvas.alpha_composite(layer)
    canvas.convert("RGB").save(out, quality=84, method=6)


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    samples = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    for name in sys.argv[3:] or ["portao", "faixa", "caixa", "praia"]:
        if name == "caixa":
            for part in ("corpo", "tampa"):
                reset()
                package(out, samples, part)
            continue
        reset()
        if name == "praia":
            beach()
            camera((0, -13.5, 0.55), (0, 0, 0.1), 37)
            shot(out / "cena-virada.png", (2400, 1350), samples, 0.2, "#4a4a86")
            continue
        gate()
        if name == "portao":
            camera((0, -13.5, 0.55), (0, 0, -0.05), 37)
            part, size = "cena-chegada", (2400, 1350)
        else:
            camera((-4.9, -13.5, 0.35), (-4.9, 0, 0.42), 40)
            part, size = "banner-chegada", (2400, 600)
        empty = out / f"{part}-vazia.png"
        if not empty.exists():  # o cenário pronto é reaproveitado
            shot(empty, size, samples, 0.22, "#4a5a96")
        crowd(empty, out / f"{part}.webp", size)
