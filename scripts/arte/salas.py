"""As cinco salas da amizade (ADR-126): o mesmo sofá, do mesmo ângulo, num lugar que cresce com a parceria.

Uso: python scripts/arte/salas.py <pasta> [amostras] [níveis…]  (ESCALA=0.35 para prévia)
1 garagem, 2 sala de jogos, 3 quartel, 4 fliperama, 5 Grande Salão.
Cada sala sai em camadas: o fundo, já com a sombra de quem senta; o que fica na frente dos pés; e o brilho das luzes, em dois turnos.
`-mini` é a sala vazia, pequena, para as listas.
A câmera, a parede e o chão são os das decorações de festa (`natal.py`, `festas.py`, `carnaval.py`, `cenarios.py`), que entram por
cima. Tudo aqui é desenho próprio; os quadros e o que se vê pelas janelas são artes do app.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403
import presentes as P  # noqa: E402
from amizade import bulbs, controller, trophy  # noqa: E402
from presentes import SCALE, emblem, plate, shine, soft, stamp, veil  # noqa: E402
from vazios import case, console, handheld  # noqa: E402

P.FLOOR = 0.0
ART = Path(__file__).parents[2] / "src/shared/arte"
WALL, SIZE = 2.3, (2400, 912)
GOLD, NAVY, CREAM, IRON = "#e0a83c", "#16264a", "#efe6d2", "#2a2c36"
#: O brilho que pulsa: (turno, x, y, z, raio na tela, cor).
GLOWS = []


def pulse(turn, x, y, z, r, color):
    GLOWS.append((turn, x, y, z, r, color))


# ------------------------------------------------------------------ materiais


def woven(color, scale=140, rough=0.92, depth=0.012, sheen=0.12):
    """Tecido: trama fina que pega luz de lado."""
    key = ("trama", color, scale)
    if key in woven.made:
        return woven.made[key]
    material = mat(color, rough, 0, 0, 0).copy()
    tree = material.node_tree
    node = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    node.inputs["Sheen Weight"].default_value = sheen
    spot, grain, bump = (tree.nodes.new(f"ShaderNode{k}") for k in ("TexCoord", "TexNoise", "Bump"))
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = scale, 3
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.6, depth
    tree.links.new(spot.outputs["Object"], grain.inputs["Vector"])
    tree.links.new(grain.outputs[0], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], node.inputs["Normal"])
    woven.made[key] = material
    return material


woven.made = {}


def picture(file, loc, size, crop=(0, 0, 1, 1), glow=0.0, rot=(0, 0, 0), coat=0.3):
    """Uma arte numa chapa. `crop`: esquerda, baixo, direita, alto, de 0 a 1. `glow`: acesa, para janela e tela."""
    w, h = size[0] / 2, size[1] / 2
    mesh = bpy.data.meshes.new("quadro")
    mesh.from_pydata([(-w, 0, -h), (w, 0, -h), (w, 0, h), (-w, 0, h)], [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    a, b, c, d = crop
    for loop, at in zip(mesh.polygons[0].loop_indices, ((a, b), (c, b), (c, d), (a, d))):
        uv.data[loop].uv = at
    material = mat("#ffffff", 0.45, 0, coat, 0).copy()
    tree = material.node_tree
    node = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    image = tree.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(file if isinstance(file, Path) else ART / f"{file}.webp"), check_existing=True)
    if glow:
        node.inputs["Base Color"].default_value = (0, 0, 0, 1)
        tree.links.new(image.outputs[0], node.inputs["Emission Color"])
        node.inputs["Emission Strength"].default_value = glow
    else:
        tree.links.new(image.outputs[0], node.inputs["Base Color"])
    mesh.materials.append(material)
    obj = bpy.data.objects.new("quadro", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location, obj.rotation_euler = loc, [math.radians(v) for v in rot]
    return obj


def painted(name, size, draw):
    """Uma arte desenhada aqui mesmo, em pontos grandes: tela de jogo, cartaz, cidade."""
    from PIL import Image, ImageDraw

    path = Path(sys.argv[1]) / f"_{name}.png"
    image = Image.new("RGB", size)
    draw(image, ImageDraw.Draw(image))
    image.save(path)
    return path


def framed(file, x, z, w, h, crop=(0, 0, 1, 1), tone="#2a1a10", tilt=0.0, light=True):
    y = WALL - 0.09
    wood, inner = mat(tone, 0.35, coat=0.5), mat(CREAM, 0.7)
    with Group("moldura") as group:
        box((0, 0.03, 0), (w + 0.2, 0.05, h + 0.2), wood, bevel=0.02)
        box((0, -0.005, 0), (w + 0.09, 0.03, h + 0.09), inner, bevel=0.004)
        art = picture(file, (0, -0.026, 0), (w, h), crop)
        art.parent = group.root
    group.root.location, group.root.rotation_euler = (x, y, z), (0, math.radians(tilt), 0)
    if light:
        soft((x, y - 1.2, z + h / 2 + 0.9), (x, y, z), 0.3, 16, "#ffe0ae")


# ------------------------------------------------------------------ paredes, chão e janelas


def backdrop(color, rough=0.9):
    box((0, WALL + 0.1, 3), (40, 0.2, 9), mat(color, rough), bevel=0)


def bricks(tones, mortar, low=0.0, high=5.4, left=-9.0, right=9.0, dent=0.05):
    rnd = random.Random(5)
    backdrop(mortar)
    kinds = [stamp(lambda c=c: box((0, 0, 0), (0.47, 0.12, 0.165), mat(c, 0.85), bevel=0.018)) for c in tones]
    row, z = 0, low + 0.1
    while z < high:
        x = left + (0.25 if row % 2 else 0)
        while x < right:
            rnd.choice(kinds)((x, WALL - rnd.uniform(0, dent), z))
            x += 0.5
        z += 0.19
        row += 1


def planks(tones, rough=0.4, coat=0.3, wide=0.46):
    rnd = random.Random(8)
    box((0, -2, -0.1), (40, 14, 0.12), mat("#120b08", 0.9), bevel=0)
    x = -9.2
    while x < 9.6:
        y = -7.0 + rnd.uniform(0, 1.5)
        while y < WALL:
            long = min(rnd.uniform(2.2, 4.4), WALL + 0.4 - y)
            box((x, y + long / 2, -0.03), (wide - 0.018, long - 0.018, 0.06), mat(rnd.choice(tones), rough + rnd.uniform(-0.04, 0.06), coat=coat), bevel=0.008)
            y += long
        x += wide


def tiles(first, second, side=1.1, rough=0.12, gap="#05060c"):
    box((0, -2, -0.08), (40, 14, 0.1), mat(gap, 0.4), bevel=0)
    for i in range(-9, 10):
        for j in range(-6, 3):
            x, y = i * side + 0.3, j * side
            if y < WALL + side / 2:
                box((x, y, -0.025), (side - 0.02, side - 0.02, 0.05), mat(first if (i + j) % 2 else second, rough, 0.1, coat=0.9), bevel=0.006)


def beams(color, z=4.55, count=7):
    wood = mat(color, 0.6, coat=0.1)
    for i in range(count):
        box((-6.6 + i * 2.2, -1.2, z), (0.3, 8, 0.34), wood, bevel=0.03)
    box((0, WALL - 0.12, z - 0.06), (18, 0.22, 0.22), wood, bevel=0.03)


def skirting(color, tall=0.22, z=0.0, thick=0.07):
    box((0, WALL - 0.04, z + tall / 2), (24, thick, tall), mat(color, 0.4, coat=0.4), bevel=0.015)


def panels(color, low, high, wide=1.28, raised=None, start=-9.0):
    """Painéis de madeira com almofada."""
    base, face = mat(color, 0.42, coat=0.35), mat(raised or color, 0.38, coat=0.45)
    x = start
    while x < 9.5:
        box((x, WALL - 0.03, (low + high) / 2), (wide - 0.02, 0.08, high - low), base, bevel=0.01)
        box((x, WALL - 0.085, (low + high) / 2), (wide - 0.34, 0.05, high - low - 0.34), face, bevel=0.035)
        x += wide


def city(size=(900, 700)):
    def draw(image, pen):
        rnd = random.Random(4)
        w, h = size
        for y in range(h):
            k = y / h
            pen.line([(0, y), (w, y)], fill=(int(16 + 62 * k), int(20 + 40 * k), int(58 + 62 * k)))
        for _ in range(130):
            x, y = rnd.randrange(w), rnd.randrange(int(h * 0.6))
            pen.point((x, y), fill=(230, 236, 255))
        pen.ellipse([w * 0.66, h * 0.1, w * 0.66 + 92, h * 0.1 + 92], fill=(255, 246, 214))
        for tone, count, low in (((34, 38, 78), 16, 0.5), ((17, 20, 46), 13, 0.62)):
            for i in range(count):
                left, wide = i * w / count - 12, w / count + rnd.randrange(-6, 18)
                top = h * (low + rnd.uniform(-0.17, 0.12))
                pen.rectangle([left, top, left + wide, h], fill=tone)
                for a in range(int(left) + 9, int(left + wide) - 10, 15):
                    for b in range(int(top) + 12, h, 20):
                        if rnd.random() < 0.42:
                            pen.rectangle([a, b, a + 6, b + 9], fill=rnd.choice(((255, 214, 130), (255, 190, 92), (150, 214, 255))))

    return painted("cidade", size, draw)


def window(x, z, w, h, view, crop=(0, 0, 1, 1), tone="#5a3a22", glow=1.1, bars=(1, 1), beam=None):
    """Janela de madeira com o que se vê por ela, peitoril e a luz que entra."""
    wood = mat(tone, 0.45, coat=0.3)
    picture(view, (x, WALL - 0.13, z), (w, h), crop, glow)
    y = WALL - 0.2
    for side in (-1, 1):
        box((x + side * (w / 2 + 0.06), y + 0.01, z), (0.16, 0.19, h + 0.1), wood, bevel=0.02)
        box((x, y, z + side * (h / 2 + 0.06)), (w + 0.28, 0.2, 0.16), wood, bevel=0.02)
    for i in range(bars[0]):
        box((x - w / 2 + w * (i + 1) / (bars[0] + 1), y + 0.02, z), (0.055, 0.1, h), wood, bevel=0.01)
    for i in range(bars[1]):
        box((x, y + 0.02, z - h / 2 + h * (i + 1) / (bars[1] + 1)), (w, 0.1, 0.055), wood, bevel=0.01)
    box((x, y - 0.14, z - h / 2 - 0.16), (w + 0.5, 0.42, 0.08), wood, bevel=0.02)
    if beam:
        color, force = beam
        soft((x, WALL - 0.3, z), (x * 0.35, -2.2, 0), max(w, h) * 0.8, force, color)
        veil([(x - w * 0.42, WALL - 0.2, z + h * 0.1), (x + w * 0.42, WALL - 0.2, z + h * 0.1), (x + w * 0.9 + 1.0, -1.6, 0.02), (x - w * 0.1 + 1.0, -1.6, 0.02)], color, 0.14)


def curtain(x, z, w, h, color):
    """Cortina presa de lado, em pregas."""
    cloth = woven(color, 90)
    for i in range(6):
        u = i / 5
        px = x + (u - 0.5) * w
        tube([(px, WALL - 0.4, z + h / 2), (px + 0.03 * math.sin(i * 2), WALL - 0.43, z), (px + (0.5 - u) * w * 0.35, WALL - 0.4, z - h / 2)], [0.05, 0.075, 0.09], cloth)


# ------------------------------------------------------------------ móveis


def pillow(loc, size, color, rot=(0, 0, 0)):
    obj = box(loc, size, woven(color), rot, 0.2)
    mod = obj.modifiers.new("s", "SUBSURF")
    mod.levels = mod.render_levels = 1


def sofa(style):
    """O sofá dos dois. Assento, encosto e braços ficam sempre no mesmo lugar; o estilo muda."""
    color, seam, feet = {
        2: ("#3f6f8c", "#2c4f66", "#c98a4a"),
        3: ("#1f4a3a", "#c79a58", "#2a1a10"),
        4: ("#4a35a4", "#5ad1f0", "#0c0c14"),
        5: ("#16286a", GOLD, GOLD),
    }[style]
    skin_ = mat(color, 0.38, coat=0.35) if style in (3, 4) else woven(color)
    trim = mat(seam, 0.25, 1) if style == 5 else mat(seam, 0.4, glow=5 if style == 4 else 0)
    box((0, 0.35, 0.36), (4.4, 1.5, 0.46), skin_, bevel=0.12)
    for x in (-1.02, 1.02):
        box((x, 0.1, 0.63), (1.98, 1.32, 0.34), skin_, bevel=0.15)
        box((x, 0.86, 1.25), (1.98, 0.46, 1.27), skin_, (-8, 0, 0), 0.19)
        if style in (3, 5):  # capitonê
            button = trim if style == 5 else mat("#123026", 0.4)
            for i in range(4):
                for j in range(3):
                    bx, bz = x - 0.72 + i * 0.48 + (0.24 if j % 2 else 0), 1.0 + j * 0.27
                    if abs(bx - x) < 0.9:
                        ball((bx, 0.615 + (bz - 1.25) * 0.14, bz), (0.035, 0.02, 0.035), button)
    for x in (-2.25, 2.25):
        if style in (3, 5):  # braço enrolado
            tube([(x, -0.52, 1.06), (x, 1.0, 1.06)], 0.27, skin_, bezier=False)
            box((x, 0.24, 0.62), (0.4, 1.5, 0.84), skin_, bevel=0.1)
            lathe([(0.02, 0), (0.17, 0), (0.17, 0.03), (0.02, 0.05)], trim, (x, -0.79, 1.06), (90, 0, 0))
        else:
            box((x, 0.25, 0.68), (0.5, 1.6, 1.0), skin_, bevel=0.17)
        for y in (-0.3, 1.0):
            tube([(x * 0.93, y, 0), (x * 0.93, y, 0.16)], 0.06, mat(feet, 0.3, 0.9 if style == 5 else 0.1))
    if style == 2:  # manta jogada no braço
        blanket = woven("#e8a13a", 60)
        for i in range(9):
            y = -0.35 + i * 0.12
            tube([(-1.92, y, 0.9), (-2.02, y, 1.2), (-2.3, y, 1.24), (-2.53, y, 1.14), (-2.56, y, 0.62 + 0.03 * (i % 2))], 0.062, blanket if i % 3 else woven("#f4e3c0", 60))
    if style == 4:  # luz por baixo e no contorno
        for z, x0 in ((0.1, 2.3), (1.86, 1.96)):
            tube([(-x0, -0.42 if z < 1 else 1.0, z), (x0, -0.42 if z < 1 else 1.0, z)], 0.022, trim, bezier=False)
        soft((0, -0.5, 0.12), (0, -2.4, 0), 2.6, 34, "#5ad1f0")
    if style == 5:  # moldura de ouro com o emblema no alto; por trás, a janela não aparece no vão das almofadas
        box((0, 1.02, 1.2), (4.0, 0.12, 1.3), skin_, (-8, 0, 0), 0.04)
        rail = [(-2.05, 1.86), (-1.5, 1.98), (-0.75, 1.94), (-0.34, 2.12), (0, 2.2), (0.34, 2.12), (0.75, 1.94), (1.5, 1.98), (2.05, 1.86)]
        tube([(x, 1.02, z) for x, z in rail], [0.05, 0.07, 0.06, 0.08, 0.1, 0.08, 0.06, 0.07, 0.05], trim)
        emblem((0, 0.9, 2.18), 0.27, NAVY, "#ffcf6a", GOLD, 0.8)
        tube([(-2.2, -0.42, 0.2), (2.2, -0.42, 0.2)], 0.045, trim, bezier=False)


def sitters(low):
    """Quem senta só dá a sombra: o personagem entra depois, no site."""
    shade = mat("#333333", 1)
    tree = shade.node_tree
    body, clear, half, out = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), tree.nodes.new("ShaderNodeBsdfTransparent"), tree.nodes.new("ShaderNodeMixShader"), next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    half.inputs[0].default_value = 0.42
    tree.links.new(clear.outputs[0], half.inputs[1])
    tree.links.new(body.outputs[0], half.inputs[2])
    tree.links.new(half.outputs[0], out.inputs[0])
    lift = -0.24 if low else 0.0
    for x in (-1.0, 1.0):
        parts = [
            tube([(x, -0.12, 1.02 + lift), (x, 0.0, 1.95 + lift)], [0.3, 0.3], shade),
            ball((x, -0.12, 2.62 + lift), (0.38, 0.38, 0.44), shade),
        ]
        for side in () if low else (-1, 1):
            parts.append(tube([(x + side * 0.19, -0.2, 1.02 + lift), (x + side * 0.26, -0.88, 1.0 + lift), (x + side * 0.26, -0.98, 0.14)], [0.15, 0.14, 0.11], shade))
        for obj in parts:
            obj.visible_camera = obj.visible_glossy = False
    for obj in bpy.data.objects:  # as pontas arredondadas dos tubos
        if obj.data and getattr(obj.data, "materials", None) and shade.name in obj.data.materials:
            obj.visible_camera = obj.visible_glossy = False


def beanbag(x, color):
    """Pufe: um saco só, mais alto atrás, com as costuras descendo do nó."""
    cloth, seam = woven(color, 70), mat(color, 0.55)
    profile = [(0.02, 0), (0.82, 0.0), (1.0, 0.16), (1.06, 0.38), (0.98, 0.62), (0.78, 0.84), (0.5, 1.0), (0.22, 1.1), (0.02, 1.12)]
    at, lean = (x, 0.42, -0.02), (-13, 0, 0)
    bag = lathe(profile, cloth, at, lean, 0.94, 48, 2)
    bag.scale = (0.98, 1.0, 1.04)
    turn = Euler([math.radians(v) for v in lean]).to_matrix()
    for k in range(8):
        a = math.pi / 4 * k + 0.39
        points = [turn @ Vector((math.cos(a) * r * 0.985, math.sin(a) * r * 0.94, z * 1.04)) + Vector(at) for r, z in profile[2:-1]]
        tube([tuple(p) for p in points], 0.016, seam, caps=False)
    ball(tuple(turn @ Vector((0, 0, 1.16)) + Vector(at)), (0.12, 0.11, 0.06), seam)
    # o vão de quem senta
    ball((x, -0.12, 0.52), (0.72, 0.62, 0.2), cloth, (8, 0, 0))


def rug(kind):
    top = 0.025
    if kind in ("trapo", "roda"):
        rings = {"trapo": ("#7a4a3a", "#b98a5a", "#5a6e72", "#c9a878", "#7a4a3a", "#4c5b60"), "roda": ("#e8dcc0", "#e2934a", "#e8dcc0", "#2f7f8c", "#e8dcc0", "#d3563a")}[kind]
        wide = 2.75 if kind == "trapo" else 3.0
        for i, color in enumerate(rings):
            r = wide * (1 - i / len(rings))
            lathe([(0.02, 0), (r, 0), (r + 0.02, 0.02), (r, 0.035 + i * 0.002), (0.02, 0.035 + i * 0.002)], woven(color, 60), (0, -1.15, 0), squash=0.6, subsurf=0, segments=96)
        return
    color, edge = {"real": ("#6e1418", GOLD), "neon": ("#101133", "#ff4fc8"), "salao": ("#14297a", GOLD)}[kind]
    box((0, -1.35, 0.012), (6.2, 3.0, top), woven(color, 70), bevel=0.01)
    line = mat(edge, 0.35, 0.7, glow=4 if kind == "neon" else 0)
    for inset in (0.12, 0.26):
        w, d = 6.2 - inset * 2, 3.0 - inset * 2
        for side in (-1, 1):
            box((0, -1.35 + side * d / 2, 0.03), (w, 0.035, 0.012), line, bevel=0)
            box((side * w / 2, -1.35, 0.03), (0.035, d, 0.012), line, bevel=0)
    if kind != "neon":  # franja
        for side in (-1, 1):
            for i in range(38):
                y = -2.8 + i * 0.078
                tube([(side * 3.1, y, 0.02), (side * 3.26, y + 0.01, 0.012)], 0.012, mat(CREAM, 0.8), caps=False)


def lamp(x, y, shade="#ffcf8a"):
    metal = mat("#3a2c20", 0.35, 0.85)
    lathe([(0.02, 0), (0.32, 0), (0.32, 0.05), (0.05, 0.1), (0.02, 0.1)], metal, (x, y, 0))
    tube([(x, y, 0), (x, y, 2.5)], 0.032, metal)
    lathe([(0.5, 0), (0.52, 0.01), (0.33, 0.6), (0.31, 0.6)], mat(shade, 0.8, glow=2.0), (x, y, 2.3))
    soft((x, y - 0.1, 2.25), (x * 0.5, -0.6, 0.4), 0.55, 130, "#ffbe6a")
    soft((x, y - 0.05, 2.95), (x, y + 0.3, 5), 0.5, 40, "#ffc27a")
    shine(x, y - 0.6, 2.6, 1.5, "#ffb861", 0.32)
    pulse(1, x, y - 0.5, 2.6, 0.075, "#ffb861")


def plant(x, y, s=1.0, pot="#c9683a"):
    """Costela-de-adão num vaso."""
    lathe([(0.02, 0), (0.24 * s, 0), (0.34 * s, 0.5 * s), (0.38 * s, 0.5 * s), (0.38 * s, 0.58 * s), (0.3 * s, 0.58 * s), (0.02, 0.5 * s)], mat(pot, 0.6), (x, y, 0))
    rnd = random.Random(int(x * 10) + 3)
    for i in range(19):
        a, tall, reach = i * 2.4, rnd.uniform(0.7, 1.8) * s, rnd.uniform(0.3, 0.9) * s
        tip = (x + math.cos(a) * reach, y + math.sin(a) * reach * 0.7, 0.5 * s + tall)
        tube([(x, y, 0.5 * s), (x + math.cos(a) * reach * 0.35, y + math.sin(a) * reach * 0.25, 0.5 * s + tall * 0.7), tip], 0.014 * s, mat("#3f7a4a", 0.6), caps=False)
        leaf = [(0, 0), (0.17, 0.1), (0.24, 0.24), (0.13, 0.27), (0.2, 0.4), (0.08, 0.42), (0, 0.58), (-0.08, 0.42), (-0.2, 0.4), (-0.13, 0.27), (-0.24, 0.24), (-0.17, 0.1)]
        plate([(u * 1.0 * s, v * 0.9 * s) for u, v in leaf], 0.012, mat(rnd.choice(("#2f8a55", "#37a064", "#237048")), 0.45, coat=0.4), tip, (rnd.uniform(15, 60), rnd.uniform(-70, 70) + math.cos(a) * 60, rnd.uniform(-40, 40)), 0.004)


def cans(items, z):
    for x, y, color in items:
        lathe([(0.02, 0), (0.085, 0), (0.095, 0.03), (0.095, 0.3), (0.075, 0.34), (0.02, 0.34)], mat(color, 0.22, 0.75), (x, y, z))


def popcorn(x, y, z, color="#c8321f"):
    lathe([(0.02, 0), (0.18, 0), (0.3, 0.2), (0.28, 0.2), (0.02, 0.05)], mat(color, 0.35, coat=0.6), (x, y, z))
    rnd = random.Random(4)
    for _ in range(60):
        a, r = rnd.random() * 6.28, rnd.random() ** 0.5 * 0.25
        ball((x + math.cos(a) * r, y + math.sin(a) * r, z + 0.2 + (0.25 - r) * 0.55 + rnd.random() * 0.03), rnd.uniform(0.038, 0.055), mat(rnd.choice(("#ffe9b0", "#fff4d2", "#ffd98a")), 0.75))


def library(x0, x1, rows, low=0.0, tall=0.86, y=WALL - 0.36, wood="#6a4022", dark="#2e1a0e", light="#ffd79a", seed=11, columns=1, glow=3.2, extras=True):
    """Estante de jogos: capas de frente, consoles, portáteis e controles, com a fita de luz debaixo de cada tábua."""
    rnd = random.Random(seed)
    if not hasattr(library, "kit") or library.kit[0] is not bpy.context.scene.world:
        colors = ("#d8433a", "#2f7fd6", "#f0a83a", "#3aa86a", "#8a5cd6", "#e8762c", "#2bb0a8", "#c23a78", "#24508e")
        marks, size = ("disco", "monte", "nave"), (0.44, 0.08, 0.6)
        covers = [stamp(lambda c=c, m=m: case((0, 0, 0), c, (0, 0, 0), size, m, False)) for k, c in enumerate(colors) for m in (marks[k % 3], marks[(k + 1) % 3])]
        pads = [stamp(lambda c=c: controller((0, 0, 0), c, (62, 0, 0))) for c in ("#e9e6df", "#2f7fd6", "#d8433a")]
        boxes = [stamp(lambda c=c: console(0, 0, 0, c)) for c in ("#e9e6df", "#3a3f52", "#8a5cd6")]
        pocket = [stamp(lambda c=c: handheld(0, 0, 0, c)) for c in ("#f0a83a", "#2bb0a8", "#c23a78")]
        library.kit = (bpy.context.scene.world, covers, pads, boxes, pocket)
    _, covers, pads, boxes, pocket = library.kit
    frame, back, strip = mat(wood, 0.42, coat=0.4), mat(dark, 0.7), mat(light, 0.5, glow=glow)
    w, height = x1 - x0, rows * tall
    box(((x0 + x1) / 2, y + 0.28, low + height / 2), (w, 0.06, height), back, bevel=0)
    for i in range(columns + 1):
        box((x0 + w * i / columns, y, low + height / 2 + 0.03), (0.09, 0.56, height + 0.1), frame, bevel=0.015)
    for row in range(rows + 1):
        z = low + row * tall
        box(((x0 + x1) / 2, y, z), (w + 0.08, 0.58, 0.08), frame, bevel=0.015)
        if row == rows:
            break
        box(((x0 + x1) / 2, y - 0.2, z + tall - 0.055), (w - 0.1, 0.03, 0.02), strip, bevel=0)
        for col in range(columns):
            start, room = x0 + w * col / columns + 0.05, w / columns - 0.1
            n = max(1, int(room / 0.5))
            kind = (row * 2 + col + seed) % 4 if extras else 0
            for k in range(n):
                x = start + room * (k + 0.5) / n
                middle = k == n // 2
                if kind == 1 and middle:
                    rnd.choice(boxes)((x, y - 0.02, z + 0.04), 0, 0, 0.62)
                elif kind == 2 and middle:
                    rnd.choice(pads)((x, y - 0.06, z + 0.22), 0, 0, 1.05)
                elif kind == 3 and k in (0, n - 1):
                    rnd.choice(pocket)((x, y - 0.05, z + 0.04), rnd.uniform(-8, 8), 0, 0.7)
                else:
                    rnd.choice(covers)((x, y - 0.04 + 0.05 * (k % 2), z + 0.345), rnd.uniform(-6, 6), -6)


# ------------------------------------------------------------------ 1: a garagem


def garage():
    bricks(("#8a4a34", "#7a4230", "#96553b", "#6c3a2b", "#a06247"), "#2b1d18")
    planks(("#4a3222", "#3f2a1c", "#553a27", "#46301f"), 0.55, 0.15)
    beams("#3a2618")
    window(-3.95, 2.72, 1.75, 1.5, "noite", (0.42, 0.42, 0.94, 0.98), "#4a3020", 1.5, beam=("#7f9cff", 260))
    # o portão de enrolar, com a noite passando por baixo
    slat = [mat(c, 0.45, 0.55) for c in ("#5f7f86", "#58777e")]
    for i in range(23):
        z = 0.34 + i * 0.185
        box((5.35, WALL - 0.12, z), (3.1, 0.1, 0.17), slat[i % 2], bevel=0.05)
    for side in (-1, 1):
        box((5.35 + side * 1.62, WALL - 0.12, 2.3), (0.16, 0.22, 4.6), mat("#3b3f45", 0.4, 0.7), bevel=0.02)
    box((5.35, WALL - 0.13, 0.13), (3.0, 0.02, 0.24), mat("#8fb0ff", 0.5, glow=2.2), bevel=0)
    soft((5.2, -1.6, 4.2), (5.4, WALL, 1.8), 1.2, 90, "#9fb4ff")
    soft((5.35, WALL - 0.35, 0.18), (4.6, -2, 0), 1.6, 40, "#8fb0ff")
    # a TV antiga em cima do caixote, ligada
    crate(-3.95, 0.75, 0.0, 1.05)
    tube_tv(-3.95, 0.7, 0.92)
    # caixas de mudança, com o que um dia vai para a estante
    for x, y, z, s, turn in ((3.55, 1.45, 0, 0.86, 6), (3.7, 1.5, 0.86, 0.62, -10), (4.5, 1.15, 0, 0.68, -14)):
        moving(x, y, z, s, turn)
    case((3.36, 1.02, 1.72), "#d8433a", (-10, 14, 0), (0.36, 0.08, 0.5), "nave", False)
    # prateleira de tábua com o começo da coleção
    box((0.2, WALL - 0.24, 2.82), (2.7, 0.36, 0.07), mat("#6a4526", 0.5), bevel=0.015)
    for x in (-0.95, 1.35):
        tube([(x, WALL - 0.02, 2.5), (x, WALL - 0.3, 2.78)], 0.02, mat(IRON, 0.4, 0.8), bezier=False)
    console(-0.55, WALL - 0.26, 2.855, "#e9e6df", 0.72)
    for x, c, m in ((0.22, "#2f7fd6", "disco"), (0.62, "#f0a83a", "monte")):
        case((x, WALL - 0.24, 3.12), c, (-6, 0, 0), (0.34, 0.07, 0.48), m, False)
    trophy(1.18, WALL - 0.26, 2.855, 0.72, "#e8a070")
    # cartaz preso com fita
    picture("amanhecer", (-1.75, WALL - 0.14, 2.85), (0.96, 1.28), (0.42, 0.0, 0.94, 1.0), 0, (0, -3, 0))
    for x, z in ((-2.18, 3.44), (-1.3, 3.5)):
        box((x, WALL - 0.15, z), (0.24, 0.006, 0.09), mat("#e9dcb0", 0.6), (0, 38 if x < -2 else -40, 0), 0)
    # o skate encostado
    deck = [(math.sin(t) * 0.2, math.cos(t) * 0.2 + (0.58 if math.cos(t) > 0 else -0.58)) for t in [i * math.pi / 12 for i in range(24)]]
    plate(deck, 0.04, mat("#d9703a", 0.4, coat=0.5), (2.72, 1.9, 0.8), (-14, 7, 0), 0.015)
    for z in (0.36, 1.2):
        for dx in (-0.13, 0.13):
            ball((2.72 + dx + (z - 0.8) * 0.12, 1.75 + (z - 0.8) * 0.25, z), (0.055, 0.07, 0.07), mat(CREAM, 0.4))
    rug("trapo")
    beanbag(-1.02, "#d2562c")
    beanbag(1.02, "#1f7f93")
    # a lâmpada pendurada no fio
    tube([(0.1, 0.4, 4.7), (0.12, 0.4, 3.98)], 0.014, mat("#111111", 0.6), caps=False)
    lathe([(0.02, 0), (0.05, 0), (0.05, 0.1), (0.02, 0.12)], mat(IRON, 0.35, 0.8), (0.12, 0.4, 3.9))
    ball((0.12, 0.4, 3.8), (0.1, 0.1, 0.125), mat("#ffd890", 0.3, glow=22))
    shine(0.12, 0.0, 3.8, 1.9, "#ffb95e", 0.5)
    pulse(2, 0.12, 0.2, 3.8, 0.1, "#ffc06a")
    soft((0.12, 0.2, 3.72), (0, -0.4, 0), 0.5, 330, "#ffc27a")
    soft((-3.4, -5.5, 4.2), (0, 0, 1.2), 3, 210, "#ffd9b0")


def crate(x, y, z, s):
    wood, rim = mat("#8a5f36", 0.6), mat("#6b4526", 0.6)
    for i in range(4):
        box((x, y - s * 0.42, z + s * (0.13 + i * 0.22)), (s * 1.2, 0.05, s * 0.18), wood, bevel=0.012)
    box((x, y, z + s * 0.45), (s * 1.14, s * 0.78, s * 0.84), mat("#2a1a10", 0.9), bevel=0)
    for side in (-1, 1):
        box((x + side * s * 0.56, y - s * 0.46, z + s * 0.45), (0.1, 0.05, s * 0.9), rim, bevel=0.012)
    box((x, y, z + s * 0.89), (s * 1.26, s * 0.95, 0.05), wood, bevel=0.012)


def moving(x, y, z, s, turn):
    card, tape = mat("#b98650", 0.8), mat("#e0c290", 0.5)
    with Group("caixa") as group:
        box((0, 0, s / 2), (s * 1.1, s, s), card, bevel=0.015)
        box((0, -s / 2 - 0.003, s / 2), (0.1, 0.01, s), tape, bevel=0)
        box((0, 0, s + 0.003), (0.1, s, 0.01), tape, bevel=0)
        P.plate(P.scaled(P.PAD, s * 0.3), 0.01, mat("#5a3416", 0.8), (s * 0.27, -s / 2 - 0.008, s * 0.34), bevel=0)
    group.root.location, group.root.rotation_euler = (x, y, z), (0, 0, math.radians(turn))


def tube_tv(x, y, z):
    def ship(image, pen):
        rnd = random.Random(2)
        pen.rectangle([0, 0, 160, 120], fill=(8, 14, 44))
        for _ in range(46):
            pen.point((rnd.randrange(160), rnd.randrange(120)), fill=(190, 214, 255))
        for px, py in ((24, 22), (58, 14), (92, 26), (126, 16)):
            pen.polygon([(px, py), (px + 14, py), (px + 11, py + 8), (px + 3, py + 8)], fill=(255, 122, 92))
            pen.rectangle([px + 5, py - 3, px + 9, py], fill=(255, 214, 120))
        pen.polygon([(80, 84), (88, 104), (80, 99), (72, 104)], fill=(122, 240, 214))
        for k in range(3):
            pen.rectangle([79, 70 - k * 16, 81, 76 - k * 16], fill=(255, 244, 170))
        for k in range(5):
            pen.rectangle([8 + k * 8, 110, 12 + k * 8, 114], fill=(255, 92, 122))

    shellm = mat("#8a5a34", 0.45, coat=0.3)
    with Group("tv") as group:
        box((0, 0.1, 0.52), (1.3, 0.72, 1.0), shellm, bevel=0.07)
        box((-0.13, -0.27, 0.53), (0.96, 0.05, 0.8), mat("#15110f", 0.4), bevel=0.05)
        screen = picture(painted("nave", (160, 120), ship), (-0.13, -0.302, 0.53), (0.84, 0.66), glow=2.4)
        screen.parent = group.root
        for k in range(2):
            lathe([(0.02, 0), (0.06, 0), (0.05, 0.05), (0.02, 0.05)], mat("#d8cfbd", 0.4), (0.49, -0.3, 0.76 - k * 0.2), (90, 0, 0))
        for k in range(5):
            box((0.49, -0.27, 0.36 - k * 0.045), (0.16, 0.02, 0.015), mat("#2a1a10", 0.6), bevel=0)
        for side in (-1, 1):
            tube([(0, 0.1, 1.02), (side * 0.36, 0.14, 1.62)], 0.012, mat("#c9ccd3", 0.2, 1), bezier=False)
    group.root.location, group.root.rotation_euler = (x, y, z), (0, 0, math.radians(17))
    soft((x + 0.35, y - 0.75, z + 0.5), (-0.6, -1.0, 0.9), 0.8, 90, "#7fd0ff")
    shine(x - 0.05, y - 0.8, z + 0.5, 1.2, "#6fc4ff", 0.3)
    pulse(1, x - 0.05, y - 0.5, z + 0.5, 0.09, "#6fc4ff")


# ------------------------------------------------------------------ 2: a sala de jogos


def den():
    backdrop("#2f5a66")
    panels("#7a5032", 0.0, 1.5, 1.3, "#8a5c3a")
    skirting("#6a4328", 0.12, 1.5, 0.16)
    skirting("#5a3822", 0.24)
    planks(("#a06a3c", "#946037", "#ab7444", "#8a5832"), 0.32, 0.4)
    window(-4.1, 2.95, 1.6, 1.5, city(), (0, 0.05, 1, 1), CREAM, 1.35, beam=("#8fa8ff", 90))
    rod = mat("#c98a4a", 0.3, 0.8)
    tube([(-5.45, WALL - 0.4, 3.86), (-2.75, WALL - 0.4, 3.86)], 0.03, rod, bezier=False)
    curtain(-5.08, 2.72, 0.5, 2.2, "#d8643a")
    curtain(-3.12, 2.72, 0.5, 2.2, "#d8643a")
    for file, x, w, h, crop, tone in (("fundo-explorador", -1.35, 0.95, 1.2, (0.52, 0.2, 1, 1), "#2a1a10"), ("fundo-constelacao", 0.12, 1.25, 1.2, (0.36, 0.12, 1, 1), "#c98a4a"), ("fundo-guardiao", 1.6, 0.95, 1.2, (0.42, 0.12, 0.9, 1), "#2a1a10")):
        framed(file, x, 3.05, w, h, crop, tone)
    library(3.15, 5.05, 4, 0.08, seed=9)
    plant(5.8, 1.35, 1.1)
    trophy(3.55, WALL - 0.36, 3.56, 0.95, "#c9ccd3")
    controller((4.5, WALL - 0.5, 3.72), "#d8433a", (62, 0, 14))
    lamp(2.78, 1.2)
    bulbs(WALL - 0.2, 4.2, -6.6, 6.8, ["#ffc46b"])
    for i in range(15):
        pulse(1 + i % 2, -6.2 + i * 0.93, WALL - 0.3, 4.0 + 0.1 * math.sin(i * 2), 0.024, "#ffc46b")
    # violão encostado na parede
    guitar(-5.75, 1.72)
    rug("roda")
    sofa(2)
    pillow((1.98, 0.36, 1.06), (0.66, 0.26, 0.64), "#e8a13a", (-14, 16, 10))
    pillow((-1.62, 0.4, 1.08), (0.6, 0.24, 0.6), "#f2e4c8", (-14, -14, -8))
    soft((-4.2, -5.2, 5.0), (0, 0, 1.2), 3, 420, "#ffe2bd")
    soft((3.8, -3.6, 3.8), (4, 2, 1.8), 1.6, 120, "#ffd9a0")
    soft((0, 1.0, 4.4), (0, 2.2, 2.6), 2.2, 90, "#ffc27a")


def guitar(x, y):
    body, dark = mat("#c9803a", 0.3, coat=0.8), mat("#3a2114", 0.4, coat=0.4)
    with Group("violao") as group:
        half = ((0.02, -0.47), (0.14, -0.44), (0.25, -0.34), (0.3, -0.18), (0.26, -0.02), (0.19, 0.08), (0.18, 0.15), (0.215, 0.25), (0.2, 0.36), (0.12, 0.43), (0.02, 0.45))
        outline = [*half, *((-u, v) for u, v in reversed(half))]
        plate(outline, 0.14, body, (0, 0, 0.48), bevel=0.03)
        lathe([(0.02, 0), (0.09, 0), (0.09, 0.01), (0.02, 0.01)], dark, (0, -0.1, 0.56), (90, 0, 0))
        box((0, -0.095, 1.18), (0.075, 0.05, 0.9), dark, bevel=0.01)
        box((0, -0.09, 1.7), (0.13, 0.05, 0.2), dark, bevel=0.015)
        box((0, -0.11, 0.3), (0.2, 0.03, 0.04), dark, bevel=0.006)
        for k in range(4):
            tube([(-0.024 + k * 0.016, -0.128, 0.3), (-0.024 + k * 0.016, -0.128, 1.66)], 0.0025, mat("#f4efe2", 0.3, 0.6), caps=False, bezier=False)
    group.root.location, group.root.rotation_euler = (x, y, 0.02), (math.radians(-11), math.radians(5), 0)


# ------------------------------------------------------------------ 3: o quartel


def headquarters():
    backdrop("#2a1712")
    panels("#4c2a1c", 0.0, 4.6, 1.42, "#5c3422", -9.2)
    skirting("#35190f", 0.3)
    planks(("#5a3420", "#4e2d1b", "#633b25", "#472818"), 0.28, 0.5)
    beams("#2e180f")
    for x in (-2.95, 2.95):  # pilares de pedra
        rnd = random.Random(int(x * 10))
        for k in range(12):
            z = 0.2 + k * 0.39
            for i in range(2):
                off = 0.0 if k % 2 else 0.12
                box((x - 0.2 + i * 0.42 - off + 0.06, WALL - 0.24, z), (0.4 + (0.1 if i ^ (k % 2) else 0), 0.42, 0.37), mat(rnd.choice(("#6a6470", "#5d5863", "#77707c")), 0.8), bevel=0.05)
        torch(x, 3.05)
    # o brasão da dupla, com as espadas cruzadas
    steel, grip = mat("#d2d8e2", 0.16, 1), mat(GOLD, 0.25, 1)
    for side in (-1, 1):
        blade = [(-0.062, 0), (0.062, 0), (0.062, 1.72), (0, 1.94), (-0.062, 1.72)]
        plate(blade, 0.035, steel, (side * -0.86, WALL - 0.2, 2.3), (0, side * 43, 0), 0.014)
        box((side * -0.8, WALL - 0.24, 2.37), (0.46, 0.08, 0.085), grip, (0, side * 43, 0), 0.025)
        tube([(side * -0.88, WALL - 0.22, 2.28), (side * -1.05, WALL - 0.22, 2.1)], 0.042, mat("#3a1d12", 0.6), bezier=False)
        ball((side * -1.09, WALL - 0.22, 2.06), 0.065, grip)
    emblem((0, WALL - 0.32, 3.1), 0.68, "#7d1f22", "#ffcf6a", GOLD, 0.35)
    soft((0, WALL - 1.6, 4.2), (0, WALL, 3.0), 0.6, 70, "#ffd9a0")
    # o armário de troféus
    trophies(-5.2, -3.5)
    armor(4.15, 1.45)
    P.hanging(5.55, WALL - 0.2, 4.35, 1.15, 2.5)
    quest_board(-1.93, 2.95)
    quest_board(1.95, 2.95, 5)
    rug("real")
    sofa(3)
    pillow((1.95, 0.36, 1.08), (0.62, 0.25, 0.62), GOLD, (-14, 16, 10))
    pillow((-1.95, 0.36, 1.08), (0.62, 0.25, 0.62), "#7d1f22", (-14, -16, -10))
    soft((-4.4, -5.2, 5.0), (0, 0, 1.2), 3, 400, "#ffdcb0")
    soft((4.6, -4.0, 3.6), (3.6, 1.5, 1.4), 1.8, 150, "#ffd0a0")
    soft((0, 1.2, 4.2), (0, 0, 1.8), 1.6, 120, "#ffb04a")


def torch(x, z):
    iron = mat("#1b1c24", 0.35, 0.9)
    y = WALL - 0.62
    tube([(x, WALL - 0.44, z - 0.3), (x, y, z - 0.34), (x, y, z)], 0.035, iron)
    lathe([(0.02, 0), (0.07, 0), (0.15, 0.2), (0.16, 0.24), (0.13, 0.24), (0.02, 0.12)], iron, (x, y, z - 0.08))
    P.flame(x, y, z + 0.08, 0.62, 70)
    pulse(1 if x < 0 else 2, x, y, z + 0.38, 0.07, "#ff9a3c")


def trophies(x0, x1):
    y, wood, glass = WALL - 0.4, mat("#35190f", 0.4, coat=0.5), mat("#ffd79a", 0.5, glow=3.4)
    w = x1 - x0
    box(((x0 + x1) / 2, y + 0.28, 1.9), (w, 0.06, 3.7), mat("#5c2a1c", 0.6), bevel=0)
    for x in (x0, x1):
        box((x, y, 1.92), (0.1, 0.6, 3.8), wood, bevel=0.02)
    for k, z in enumerate((0.06, 1.0, 1.96, 2.92, 3.84)):
        box(((x0 + x1) / 2, y, z), (w + 0.12, 0.64, 0.1), wood, bevel=0.02)
        if k:
            box(((x0 + x1) / 2, y - 0.2, z - 0.065), (w - 0.14, 0.03, 0.02), glass, bevel=0)
    gold, silver, bronze = GOLD, "#d6dbe4", "#c58a5c"
    for z, row in ((1.05, ((0.24, bronze, 0.8), (0.76, silver, 0.8))), (2.01, ((0.2, silver, 0.72), (0.5, gold, 1.02), (0.8, silver, 0.72))), (2.97, ((0.5, gold, 1.08),))):
        for u, color, s in row:
            trophy(x0 + w * u, y - 0.04, z, s, color)
    for z, u, c, m in ((0.4, 0.2, "#24508e", "nave"), (0.4, 0.5, "#d8433a", "disco"), (0.4, 0.8, "#3aa86a", "monte"), (3.26, 0.16, "#8a5cd6", "nave"), (3.26, 0.84, "#f0a83a", "monte")):
        case((x0 + w * u, y - 0.05, z), c, (-6, 0, 0), (0.36, 0.07, 0.5), m, False)
    for z in (1.4, 2.4, 3.3):
        pulse(1, (x0 + x1) / 2, y - 0.3, z, 0.05, "#ffcf8a")


def armor(x, y):
    """A armadura vazia, de guarda."""
    steel, dark, gold = mat("#aab4c4", 0.2, 1), mat("#2a2c36", 0.5, 0.6), mat(GOLD, 0.25, 1)
    lathe([(0.02, 0), (0.6, 0), (0.6, 0.1), (0.5, 0.18), (0.02, 0.18)], mat("#35190f", 0.4, coat=0.4), (x, y, 0))
    for side in (-1, 1):
        lathe([(0.02, 0), (0.12, 0), (0.1, 0.3), (0.13, 0.42), (0.12, 0.74), (0.17, 0.86), (0.02, 0.86)], steel, (x + side * 0.19, y, 0.24))
        ball((x + side * 0.19, y - 0.07, 0.24), (0.12, 0.2, 0.09), steel)
        ball((x + side * 0.19, y - 0.1, 0.7), (0.1, 0.07, 0.11), gold)
        ball((x + side * 0.44, y, 1.96), (0.25, 0.22, 0.2), steel)
        lathe([(0.16, 0), (0.18, 0.02), (0.16, 0.04)], gold, (x + side * 0.47, y, 1.85), (0, side * 24, 0), ring=True, subsurf=0)
        tube([(x + side * 0.5, y, 1.84), (x + side * 0.55, y - 0.06, 1.5), (x + side * 0.24, y - 0.32, 1.32)], [0.1, 0.095, 0.085], steel)
        ball((x + side * 0.1, y - 0.37, 1.3), (0.1, 0.09, 0.09), dark)
    lathe([(0.02, 0), (0.33, 0), (0.27, 0.22), (0.26, 0.36), (0.36, 0.62), (0.37, 0.84), (0.24, 0.98), (0.02, 1.0)], steel, (x, y, 1.08), squash=0.74)
    lathe([(0.28, 0), (0.31, 0.03), (0.28, 0.07)], gold, (x, y, 1.36), squash=0.76, ring=True, subsurf=0)
    lathe([(0.02, 0), (0.17, 0), (0.22, 0.14), (0.235, 0.3), (0.17, 0.46), (0.05, 0.54), (0.02, 0.55)], steel, (x, y, 2.12))
    box((x, y - 0.215, 2.36), (0.3, 0.05, 0.045), mat("#06070a", 0.6), bevel=0.01)
    box((x, y - 0.235, 2.28), (0.04, 0.05, 0.24), gold, bevel=0.01)
    for i in range(7):  # penacho
        t = i / 6
        tube([(x, y + 0.02 + 0.05 * i, 2.64 - 0.03 * i), (x, y + 0.12 + 0.07 * i, 2.95 - 0.07 * i)], [0.05, 0.008], mat("#c8231c", 0.8), caps=False)
    blade = [(-0.07, 0), (0.07, 0), (0.07, 1.1), (0, 1.24), (-0.07, 1.1)]
    plate([(u, -v) for u, v in blade], 0.03, steel, (x, y - 0.42, 1.36), bevel=0.012)
    box((x, y - 0.42, 1.38), (0.5, 0.08, 0.08), gold, bevel=0.02)
    tube([(x, y - 0.42, 1.4), (x, y - 0.42, 1.68)], 0.035, mat("#3a1d12", 0.6), bezier=False)
    ball((x, y - 0.42, 1.73), 0.055, gold)


def quest_board(x, z, seed=1):
    """Quadro de missões: papéis presos, com o que falta fazer."""
    rnd = random.Random(seed)
    box((x, WALL - 0.13, z), (1.0, 0.07, 1.3), mat("#2a130b", 0.4, coat=0.4), bevel=0.02)
    box((x, WALL - 0.17, z), (0.88, 0.02, 1.18), mat("#a06a3a", 0.95), bevel=0)
    for i, (dx, dz, w, h) in enumerate(((-0.22, 0.3, 0.36, 0.44), (0.21, 0.34, 0.34, 0.34), (-0.2, -0.24, 0.38, 0.46), (0.22, -0.14, 0.34, 0.5))):
        turn = rnd.uniform(-7, 7)
        box((x + dx, WALL - 0.185, z + dz), (w, 0.008, h), mat(rnd.choice(("#f0e2bc", "#e8d6a8", "#f6ecd0")), 0.85), (0, turn, 0), 0)
        for k in range(4):
            box((x + dx, WALL - 0.191, z + dz + h * (0.18 - k * 0.15)), (w * rnd.uniform(0.45, 0.75), 0.004, 0.018), mat("#6a5236", 0.9), (0, turn, 0), 0)
        ball((x + dx, WALL - 0.2, z + dz + h * 0.42), 0.028, mat(("#c8231c", GOLD, "#2f7fd6", "#3aa86a")[i], 0.25, coat=0.8))


# ------------------------------------------------------------------ 4: o fliperama


def neon(points, color, r=0.028, y=WALL - 0.2, closed=True, power=11):
    path = [(x, y, z) for x, z in points]
    tube(path + path[:1] if closed else path, r, mat(color, 0.3, glow=power), caps=False, bezier=False)


def arcade_hall():
    box((0, WALL + 0.1, 3), (40, 0.2, 9), mat("#0e1130", 0.6), bevel=0)
    panels("#13173f", 0.0, 4.6, 1.5, "#171c4c", -9.0)
    tiles("#1a1c42", "#0b0c1e")
    pink, cyan, amber, violet = "#ff3fae", "#36d6ff", "#ffb02e", "#9a5cff"
    # faixas de luz que correm a parede
    for z, color in ((0.34, cyan), (4.28, pink)):
        neon([(-9, z), (9, z)], color, 0.022, WALL - 0.12, False)
    for x, color in ((-3.0, violet), (3.0, violet)):
        neon([(x, 0.34), (x, 1.5), (x + (0.5 if x < 0 else -0.5), 2.0), (x + (0.5 if x < 0 else -0.5), 3.4), (x, 3.9), (x, 4.28)], color, 0.018, WALL - 0.12, False)
    # o letreiro: o controle do emblema
    neon(P.scaled(P.PAD, 1.32, 0.0, 3.02), pink, 0.036)
    a, b = 0.065, 0.2
    cross = [(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)]
    neon([(u - 0.42, v + 3.25) for u, v in cross], cyan, 0.022)
    for dx, dz, color in ((0.36, 0.36, amber), (0.5, 0.22, pink), (0.36, 0.08, cyan), (0.22, 0.22, "#7dff9a")):
        neon([(dx + math.cos(t) * 0.065, 3.03 + dz + math.sin(t) * 0.065) for t in [i * math.pi / 8 for i in range(16)]], color, 0.018)
    shine(0, WALL - 0.7, 3.1, 2.5, pink, 0.34)
    pulse(1, 0, WALL - 0.3, 3.1, 0.13, pink)
    soft((0, WALL - 0.7, 3.0), (0, -1, 0.6), 1.6, 130, pink)
    # coração, estrela e raio, em pontos
    pixels(-2.05, 3.1, ("0110110", "1111111", "1111111", "0111110", "0011100", "0001000"), "#ff5a78", 2)
    pixels(2.0, 3.1, ("0001111", "0011110", "0111100", "1111111", "0001110", "0011000", "0110000"), amber, 2)
    cabinet(3.72, 1.05, "#c8245c", cyan, -20, "nave")
    cabinet(4.86, 1.25, "#1f58c8", amber, -14, "labirinto")
    cabinet(6.0, 1.4, "#5a2bb0", "#7dff9a", -8, "nave")
    pinball(-3.72, 0.95)
    prizes(-5.35, 1.45)
    rug("neon")
    sofa(4)
    pillow((1.95, 0.36, 1.08), (0.62, 0.25, 0.62), pink, (-14, 16, 10))
    pillow((-1.95, 0.36, 1.08), (0.62, 0.25, 0.62), cyan, (-14, -16, -10))
    soft((-4.4, -5.4, 4.8), (0, 0, 1.2), 3, 250, "#c8b4ff")
    soft((4.6, -4.4, 3.8), (2.6, 1.2, 1.4), 2, 130, "#9adfff")
    soft((-5.5, 0.2, 0.7), (-2, -1.6, 0), 1.2, 60, cyan)
    soft((5.6, 0.0, 0.7), (2, -1.6, 0), 1.2, 60, violet)


def pixels(x, z, rows, color, turn):
    s, light = 0.085, mat(color, 0.3, glow=2.4)
    for j, row in enumerate(rows):
        for i, on in enumerate(row):
            if on == "1":
                box((x + (i - len(row) / 2 + 0.5) * s, WALL - 0.16, z + (len(rows) / 2 - j) * s), (s * 0.84, 0.05, s * 0.84), light, bevel=0.01)
    shine(x, WALL - 0.6, z, 0.95, color, 0.26)
    pulse(turn, x, WALL - 0.3, z, 0.06, color)


def cabinet(x, y, color, trim, turn, game):
    """Máquina de fliperama, com o jogo rodando."""

    def play(image, pen):
        rnd = random.Random(int(x * 10))
        w, h = image.size
        pen.rectangle([0, 0, w, h], fill=(10, 10, 34))
        if game == "labirinto":
            for a in range(0, w, 16):
                for b in range(0, h, 16):
                    if (a // 16 + b // 16) % 2:
                        pen.rectangle([a + 2, b + 2, a + 13, b + 13], fill=(38, 74, 190))
                    else:
                        pen.rectangle([a + 6, b + 6, a + 9, b + 9], fill=(255, 226, 150))
            pen.ellipse([66, 82, 78, 94], fill=(122, 255, 154))
        else:
            for _ in range(60):
                pen.point((rnd.randrange(w), rnd.randrange(h)), fill=(200, 214, 255))
            for a in range(5):
                for b in range(3):
                    if rnd.random() < 0.8:
                        pen.rectangle([14 + a * 24, 14 + b * 18, 28 + a * 24, 23 + b * 18], fill=rnd.choice(((255, 90, 120), (255, 190, 70), (110, 220, 255))))
            pen.polygon([(w // 2, h - 34), (w // 2 + 10, h - 12), (w // 2 - 10, h - 12)], fill=(140, 255, 214))

    dark, edge, glowing = mat(color, 0.32, coat=0.7), mat(trim, 0.35, glow=4.5), mat("#12131f", 0.4)
    with Group("maquina") as group:
        side = [(-0.6, 0), (0.5, 0), (0.5, 2.95), (-0.36, 2.95), (-0.6, 2.72), (-0.46, 2.3), (-0.22, 1.5), (-0.74, 1.24), (-0.74, 1.04), (-0.6, 0.92)]
        for s in (-1, 1):
            plate(side, 0.07, dark, (s * 0.5, 0, 0), (0, 0, 90), 0.02)
            path = [(s * 0.542, u, v) for u, v in side]
            tube(path + path[:1], 0.014, edge, caps=False, bezier=False)
        box((0, 0.1, 1.45), (0.94, 0.78, 2.85), glowing, bevel=0.02)
        screen = picture(painted(f"jogo{int(x * 10)}", (140, 130), play), (0, -0.335, 1.9), (0.84, 0.72), glow=2.6, rot=(-14, 0, 0))
        marquee = picture("nivel-constelacao" if trim == GOLD else "banner-explorador" if game == "labirinto" else "nivel-eclipse", (0, -0.5, 2.62), (0.9, 0.3), (0.35, 0.3, 0.95, 0.9), 1.8, (10, 0, 0))
        for item in (screen, marquee):
            item.parent = group.root
        box((0, -0.47, 1.15), (0.94, 0.5, 0.09), mat("#23263f", 0.4), (10, 0, 0), 0.03)
        for u, c in ((-0.26, "#ff4a4a"), (0.2, "#4ad0ff")):
            tube([(u, -0.52, 1.17), (u, -0.55, 1.35)], 0.022, mat("#c9ccd3", 0.25, 1))
            ball((u, -0.55, 1.39), 0.06, mat(c, 0.2, coat=1, glow=0.4))
        for i, c in enumerate(("#ff4a4a", "#ffc23a", "#5affa0")):
            ball((-0.06 + i * 0.1, -0.56, 1.22), (0.04, 0.04, 0.025), mat(c, 0.3, glow=2.4))
        for u in (-0.18, 0.18):
            box((u, -0.31, 0.55), (0.2, 0.03, 0.3), mat("#2a2d4a", 0.4, 0.4), bevel=0.02)
            box((u, -0.33, 0.6), (0.03, 0.02, 0.1), mat("#ffb02e", 0.3, glow=3), bevel=0)
    group.root.location, group.root.rotation_euler = (x, y, 0), (0, 0, math.radians(turn))
    soft((x - 0.1, y - 0.95, 1.9), (x - 0.4, -2.2, 0.2), 0.6, 26, trim)
    shine(x, y - 0.8, 2.05, 0.95, trim, 0.16)
    pulse(1 + int(x) % 2, x, y - 0.5, 1.95, 0.055, trim)


def pinball(x, y):
    """Mesa de bolinha vista de frente, com o painel aceso."""
    body, metal = mat("#7a1fa0", 0.3, coat=0.7), mat("#d2d8e2", 0.2, 1)
    with Group("mesa") as group:
        box((0, 0, 1.02), (0.92, 1.7, 0.34), body, (7, 0, 0), 0.03)
        top = picture("fundo-constelacao", (0, -0.02, 1.215), (0.8, 1.5), (0.45, 0.0, 0.92, 1.0), 1.2, (-83, 0, 0))
        top.parent = group.root
        for side in (-1, 1):
            box((side * 0.44, 0, 1.2), (0.05, 1.72, 0.08), metal, (7, 0, 0), 0.015)
            for v in (-0.72, 0.72):
                tube([(side * 0.38, v, 0), (side * 0.38, v, 0.95)], 0.032, metal, bezier=False)
        box((0, 0.84, 1.78), (1.02, 0.24, 1.0), body, bevel=0.04)
        back = picture("nivel-eclipse", (0, 0.71, 1.8), (0.88, 0.84), (0.5, 0.0, 0.76, 1.0), 2.0)
        back.parent = group.root
        for u, c in ((-0.26, "#ff5a78"), (0, "#ffc23a"), (0.26, "#5ad1f0")):
            ball((u * 0.8, 0.2 + abs(u) * 0.6, 1.3), (0.075, 0.075, 0.05), mat(c, 0.3, glow=5))
    group.root.location, group.root.rotation_euler = (x, y, 0), (0, 0, math.radians(20))
    soft((x + 0.3, y - 0.9, 1.7), (x + 0.6, -2.2, 0), 0.7, 34, "#ff8a4a")
    pulse(2, x - 0.1, y, 1.85, 0.06, "#ff9a4a")


def prizes(x, y):
    """Máquina de pegar prêmio."""
    frame, inside = mat("#ff3fae", 0.3, coat=0.6), mat("#ffd9f0", 0.5, glow=0.7)
    box((x, y, 0.5), (1.15, 1.0, 1.0), frame, bevel=0.05)
    box((x, y + 0.42, 1.75), (1.05, 0.05, 1.5), inside, bevel=0)
    for u in (-1, 1):
        for v in (-1, 1):
            box((x + u * 0.54, y + v * 0.46, 1.75), (0.07, 0.07, 1.5), frame, bevel=0.015)
    box((x, y, 2.66), (1.15, 1.0, 0.34), frame, bevel=0.05)
    box((x, y - 0.51, 2.66), (0.9, 0.02, 0.2), mat("#fff0a8", 0.4, glow=4), bevel=0.02)
    rnd = random.Random(6)
    for _ in range(38):
        c = rnd.choice(("#ffcf3a", "#5ad1f0", "#7dff9a", "#ff7a5a", "#b48aff", "#f4efe2"))
        ball((x + rnd.uniform(-0.42, 0.42), y + rnd.uniform(-0.36, 0.3), 1.08 + rnd.uniform(0, 0.36)), rnd.uniform(0.09, 0.14), mat(c, 0.7))
    tube([(x + 0.1, y, 2.5), (x + 0.1, y, 2.08)], 0.015, mat("#c9ccd3", 0.2, 1))
    for a in range(3):
        t = a * 2.09
        tube([(x + 0.1, y, 2.08), (x + 0.1 + math.cos(t) * 0.13, y + math.sin(t) * 0.13, 1.98), (x + 0.1 + math.cos(t) * 0.05, y + math.sin(t) * 0.05, 1.84)], 0.014, mat("#c9ccd3", 0.2, 1))
    soft((x, y - 0.1, 2.45), (x, y, 1), 0.7, 34, "#ffd0f0")
    pulse(1, x, y - 0.4, 1.9, 0.05, "#ff8ad0")


# ------------------------------------------------------------------ 5: o Salão dos Guardiões


def great_hall():
    stone, pale, gold = mat("#2f3b66", 0.6), mat("#55659c", 0.5), mat(GOLD, 0.22, 1)
    half, spring = 2.55, 2.15
    hole = P.arch(half, spring, 30)
    wall = [(-20, -1), (-20, 9), (20, 9), (20, -1)] + hole[::-1]
    plate(wall, 0.5, stone, (0, WALL + 0.2, 0), bevel=0.03)
    # o que se vê: a aurora sobre as montanhas de cristal
    picture(vista(), (0, WALL + 1.2, 2.5), (6.4, 5.2), glow=1.25)
    n = 17
    for i in range(n):  # aduelas
        a = math.pi * (i + 0.5) / n
        r = half + 0.24
        box((-math.cos(a) * r, WALL - 0.12, spring + math.sin(a) * r), (0.42, 0.34, 0.5), pale, (0, math.degrees(a) - 90, 0), 0.04)
    tube([(x, WALL - 0.26, z) for x, z in hole], 0.055, gold, bezier=False)
    for x in (-1.28, 0, 1.28):  # a grade fina da janela
        top = spring + math.sqrt(max(half * half - x * x, 0))
        tube([(x, WALL + 0.1, 0), (x, WALL + 0.1, top)], 0.032, gold, bezier=False)
    for z in (1.1, 2.15):
        tube([(-half, WALL + 0.1, z), (half, WALL + 0.1, z)], 0.028, gold, bezier=False)
    tube([(math.cos(math.pi * i / 20) * 1.3, WALL + 0.1, spring + math.sin(math.pi * i / 20) * 1.3) for i in range(21)], 0.028, gold)
    tiles("#22306a", "#1a2454", 1.35, 0.1, "#c89a3c")
    for x in (-3.35, 3.35):
        P.column(x, WALL - 0.62, 5.6, 0.34)
    # a biblioteca de jogos dos dois lados, do chão ao teto
    library(-7.3, -3.95, 5, 0.06, 0.88, wood="#7a4a22", dark="#2a170c", light="#ffd08a", seed=5, columns=2)
    library(3.95, 7.3, 5, 0.06, 0.88, wood="#7a4a22", dark="#2a170c", light="#ffd08a", seed=8, columns=2)
    for x in (-5.6, 5.6):
        soft((x, -0.6, 3.6), (x, WALL, 1.6), 1.6, 130, "#ffd39a")
    statue(-3.35, 0.55)
    statue(3.35, 0.55)
    lanterns()
    rug("salao")
    sofa(5)
    pillow((1.95, 0.36, 1.08), (0.62, 0.25, 0.62), GOLD, (-14, 16, 10))
    pillow((-1.95, 0.36, 1.08), (0.62, 0.25, 0.62), GOLD, (-14, -16, -10))
    soft((0, WALL + 0.9, 3.4), (0, -2.5, 0.3), 3.6, 420, "#7df0d0")
    veil([(-half * 0.8, WALL - 0.3, 3.4), (half * 0.8, WALL - 0.3, 3.4), (3.4, -2.2, 0.03), (-3.4, -2.2, 0.03)], "#7df0d0", 0.16)
    pulse(1, -0.9, WALL, 3.3, 0.13, "#58e8c0")
    pulse(2, 1.1, WALL, 3.7, 0.13, "#7fe0ff")
    soft((-4.4, -5.4, 5.0), (0, 0, 1.2), 3, 380, "#ffe6c4")
    soft((4.6, -4.6, 4.2), (1.4, 0.4, 1.2), 2.4, 210, "#cfe0ff")
    from banners import sparks

    sparks(60, (0, -0.4, 1.4), (5.4, 2.6), "#ffcf7a", 9, 0.0075)


def vista():
    """O que se vê do alto: a aurora, as montanhas, o castelo aceso e o mar de nuvens."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    path, (w, h) = Path(sys.argv[1]) / "_vista.png", (1600, 1300)
    rnd = np.random.default_rng(7)
    yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w]).reshape(2, 1, 1)
    low, high = np.array([0.16, 0.30, 0.52]), np.array([0.02, 0.04, 0.16])
    sky = high + (low - high) * np.clip(yy / 0.62, 0, 1)[..., None] ** 1.5

    def smooth(count, seed):
        r = np.random.default_rng(seed)
        return np.interp(np.linspace(0, count, w), np.arange(count + 1), r.random(count + 1))

    stars = (rnd.random((h, w)) > 0.9991) * rnd.random((h, w)) * (yy < 0.6)
    sky += np.asarray(Image.fromarray((stars * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.9))).astype(float)[..., None] / 255 * 3.2
    for base, tall, seed, foot, tip, power in ((0.40, 0.34, 3, (0.24, 1.0, 0.62), (0.30, 0.42, 1.0), 0.95), (0.30, 0.28, 8, (0.30, 0.95, 0.82), (0.66, 0.34, 0.95), 0.7), (0.47, 0.22, 21, (0.42, 1.0, 0.55), (0.2, 0.7, 0.9), 0.5)):
        x = np.linspace(0, 1, w)
        edge = base + 0.07 * np.sin(x * 7.2 + seed) + 0.03 * np.sin(x * 17 + seed * 2)
        fold = 0.35 + 0.65 * smooth(34, seed) * (0.45 + 0.55 * smooth(110, seed + 1))
        up = (edge[None, :] - yy) / tall
        glow = np.where(up > 0, np.exp(-up * 2.3) * np.clip(up * 14, 0, 1), np.exp(up * 26)) * fold[None, :] * power
        tone = np.array(foot) + (np.array(tip) - np.array(foot)) * np.clip(up, 0, 1)[..., None]
        sky += glow[..., None] * tone
    image = Image.fromarray((np.clip(sky, 0, 1) * 255).astype("uint8"))
    pen = ImageDraw.Draw(image, "RGBA")
    for r, a in ((96, 26), (74, 44), (56, 255)):  # a lua
        pen.ellipse([w * 0.615 - r, h * 0.16 - r, w * 0.615 + r, h * 0.16 + r], fill=(255, 246, 220, a))
    for level, (base, tall, color) in enumerate(((0.62, 0.20, (58, 92, 140)), (0.70, 0.17, (38, 62, 108)), (0.80, 0.13, (22, 36, 74)))):
        r = np.random.default_rng(40 + level)
        line = [(0, h)]
        peaks = np.interp(np.linspace(0, 1, 90), np.linspace(0, 1, 13), r.random(13)) + 0.16 * r.random(90)
        line += [(i / 89 * w, h * (base - tall * p)) for i, p in enumerate(peaks)] + [(w, h)]
        pen.polygon(line, fill=(*color, 255))
        if level == 1:  # o castelo no alto da serra
            cx, cy = w * 0.27, h * 0.60
            dark, lit = (20, 30, 66, 255), (255, 208, 122, 255)
            for dx, wide, high_, roof in ((-92, 40, 120, 58), (-40, 52, 176, 76), (18, 60, 232, 96), (78, 46, 150, 66), (124, 34, 96, 50)):
                pen.rectangle([cx + dx, cy - high_, cx + dx + wide, cy + 90], fill=dark)
                pen.polygon([(cx + dx - 8, cy - high_), (cx + dx + wide / 2, cy - high_ - roof), (cx + dx + wide + 8, cy - high_)], fill=dark)
                for k in range(3):
                    pen.rectangle([cx + dx + wide / 2 - 4, cy - high_ + 22 + k * 40, cx + dx + wide / 2 + 4, cy - high_ + 38 + k * 40], fill=lit)
            pen.rectangle([cx - 110, cy - 40, cx + 170, cy + 90], fill=dark)
    clouds = np.zeros((h, w))
    for k in range(150):  # o mar de nuvens
        cx, cy, r = rnd.uniform(-0.05, 1.05), rnd.uniform(0.80, 1.02), rnd.uniform(0.03, 0.085)
        clouds = np.maximum(clouds, np.clip(1 - np.sqrt(((xx - cx) * w / h) ** 2 + ((yy - cy) * 1.7) ** 2) / r, 0, 1) ** 0.6 * (0.55 + 0.45 * rnd.random()))
    mist = Image.fromarray((np.clip(clouds, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(7))
    image.paste(Image.new("RGB", (w, h), (150, 206, 220)), (0, 0), mist.point(lambda v: round(v * 0.72)))
    image.save(path)
    return path


def statue(x, y):
    """O controle de ouro no pedestal: o prêmio de quem chegou até aqui."""
    gold, base = mat("#ffd070", 0.2, 1), mat("#1a2454", 0.3, coat=0.7)
    box((x, y, 0.4), (0.86, 0.72, 0.8), base, bevel=0.03)
    for z in (0.05, 0.8):
        box((x, y, z), (0.98, 0.84, 0.1), gold, bevel=0.02)
    lathe([(0.02, 0), (0.24, 0), (0.1, 0.14), (0.07, 0.32), (0.16, 0.44), (0.02, 0.46)], gold, (x, y, 0.85))
    P.plate(P.scaled(P.PAD, 0.72), 0.16, gold, (x, y - 0.02, 1.58), bevel=0.05)
    for dx, dz in ((0.21, 0.32), (0.31, 0.22), (0.21, 0.12), (0.11, 0.22)):
        ball((x + dx, y - 0.13, 1.56 + dz), (0.038, 0.03, 0.038), mat("#ff5a3a", 0.1, coat=1, glow=1.2))
    for size in ((0.17, 0.055), (0.055, 0.17)):
        box((x - 0.21, y - 0.12, 1.78), (size[0], 0.05, size[1]), base, bevel=0.012)
    soft((x, y - 1.5, 3.4), (x, y, 1.5), 0.5, 60, "#ffe2a8")
    shine(x, y - 0.6, 1.65, 1.0, "#ffcf6a", 0.2)
    pulse(1 if x < 0 else 2, x, y - 0.3, 1.65, 0.05, "#ffcf6a")


def lanterns():
    gold = mat(GOLD, 0.25, 1)
    for i, (x, y, z, s) in enumerate(((-2.4, 0.4, 3.35, 1.0), (-1.45, 1.0, 3.72, 0.78), (1.6, 0.9, 3.66, 0.8), (2.5, 0.3, 3.3, 1.0), (-4.7, -0.6, 3.3, 1.05), (4.9, -0.6, 3.26, 1.05))):
        lathe([(0.02, 0), (0.12 * s, 0), (0.17 * s, 0.16 * s), (0.12 * s, 0.34 * s), (0.02, 0.36 * s)], mat("#ffd486", 0.5, glow=5), (x, y, z))
        for dz in (0, 0.34 * s):
            lathe([(0.02, 0), (0.13 * s, 0), (0.13 * s, 0.03 * s), (0.02, 0.04 * s)], gold, (x, y, z + dz))
        tube([(x, y, z + 0.38 * s), (x, y, z + 0.52 * s)], 0.012, gold)
        ball((x, y, z - 0.05 * s), 0.03 * s, gold)
        shine(x, y - 0.4, z + 0.17 * s, 0.75 * s, "#ffc36a", 0.42)
        pulse(1 + i % 2, x, y - 0.2, z + 0.17 * s, 0.038, "#ffc87a")
        soft((x, y, z - 0.1), (x * 0.6, -1, 0), 0.3, 22, "#ffc87a")


# ------------------------------------------------------------------ o que fica na frente dos pés


def table(level):
    y = -2.15
    if level == 1:
        crate(0, y + 0.12, -0.42, 0.86)
        box((0, y, 0.37), (1.25, 0.8, 0.05), mat("#8a5f36", 0.6), bevel=0.012)
        box((-0.22, y, 0.43), (0.6, 0.56, 0.05), mat("#d8433a", 0.7), (0, 0, 8), 0.01)
        lathe([(0.02, 0), (0.23, 0), (0.24, 0.02), (0.02, 0.025)], mat("#f0b04a", 0.6), (-0.22, y, 0.458))
        for a, r in ((0.4, 0.12), (2.2, 0.13), (4.0, 0.11), (5.3, 0.15)):
            ball((-0.22 + math.cos(a) * r, y + math.sin(a) * r, 0.485), (0.035, 0.035, 0.008), mat("#c8231c", 0.5))
        cans(((0.32, y - 0.05, "#2f7fd6"), (0.5, y + 0.12, "#3aa86a")), 0.4)
    elif level in (2, 4):
        neon_ = level == 4
        wood = mat("#1a1c42", 0.12, 0.2, coat=1) if neon_ else mat("#8a5530", 0.35, coat=0.5)
        box((0, y, 0.34), (1.95, 0.76, 0.08), wood, bevel=0.035)
        if neon_:
            edge = [(-0.95, y - 0.37), (0.95, y - 0.37), (0.95, y + 0.37), (-0.95, y + 0.37)]
            tube([(a, b, 0.34) for a, b in edge + edge[:1]], 0.018, mat("#ff3fae", 0.3, glow=8), caps=False, bezier=False)
        for x in (-0.8, 0.8):
            tube([(x, y, 0), (x, y, 0.32)], 0.045, mat("#c9ccd3", 0.2, 1) if neon_ else wood)
        popcorn(-0.18, y, 0.38, "#ff3fae" if neon_ else "#d3442a")
        cans(((0.36, y + 0.05, "#2bb0a8"), (0.58, y - 0.06, "#f0a83a")), 0.38)
        controller((-0.68, y - 0.04, 0.42), "#e9e6df" if not neon_ else "#36d6ff", (0, 0, 18))
    elif level == 3:
        wood, metal = mat("#5a3018", 0.4, coat=0.4), mat(GOLD, 0.28, 1)
        box((0, y, 0.16), (1.56, 0.74, 0.32), wood, bevel=0.03)
        box((0, y, 0.4), (1.62, 0.8, 0.17), wood, bevel=0.07)
        for x in (-0.68, -0.3, 0.3, 0.68):
            box((x, y - 0.375, 0.16), (0.1, 0.025, 0.32), metal, bevel=0.008)
            box((x, y, 0.402), (0.11, 0.83, 0.19), metal, bevel=0.075)
        box((0, y - 0.41, 0.33), (0.22, 0.05, 0.22), metal, bevel=0.03)
        lathe([(0.02, 0), (0.045, 0), (0.045, 0.02), (0.02, 0.02)], mat("#1a0f08", 0.6), (0, y - 0.435, 0.34), (90, 0, 0))
        for x, c in ((-0.36, "#c8a24a"), (0.38, "#c8a24a")):  # canecas
            lathe([(0.02, 0), (0.1, 0), (0.115, 0.04), (0.1, 0.24), (0.02, 0.24)], mat("#8a5a30", 0.5), (x, y - 0.02, 0.49))
            lathe([(0.1, 0), (0.118, 0.02), (0.1, 0.04)], mat(c, 0.25, 1), (x, y - 0.02, 0.55), ring=True, subsurf=0)
            for k in range(5):
                ball((x + math.cos(k * 1.3) * 0.055, y - 0.02 + math.sin(k * 1.3) * 0.055, 0.74), 0.05, mat("#fff6e0", 0.8))
    else:
        marble, metal = mat("#1a2454", 0.12, coat=1), mat("#f0bb4e", 0.18, 1)
        box((0, y, 0.36), (1.9, 0.76, 0.09), marble, bevel=0.03)
        box((0, y, 0.33), (1.96, 0.82, 0.05), metal, bevel=0.015)
        for x in (-0.76, 0.76):
            tube([(x, y, 0.3), (x * 1.08, y - 0.12, 0.16), (x * 0.98, y - 0.2, 0.0)], [0.05, 0.06, 0.04], metal)
        for x in (-0.6, 0.6):  # cálices
            lathe([(0.02, 0), (0.1, 0), (0.025, 0.04), (0.022, 0.14), (0.09, 0.2), (0.11, 0.33), (0.09, 0.33), (0.02, 0.22)], metal, (x, y, 0.4))
        crystal = mat("#3fc8f0", 0.06, coat=1, glow=0.5)
        for dx, tall, r, lean in ((0, 0.52, 0.1, 0), (-0.13, 0.34, 0.075, -14), (0.13, 0.38, 0.08, 13), (0.03, 0.26, 0.07, 6)):
            lathe([(0.02, 0), (r, 0.02), (r, tall * 0.7), (0.01, tall)], crystal, (dx, y - (0.08 if tall < 0.3 else 0), 0.4), (0, lean, 0), segments=6, subsurf=0)
        soft((0, y - 0.3, 0.75), (0, y + 1.4, 1.0), 0.4, 16, "#7fe8ff")


ROOMS = {1: garage, 2: den, 3: headquarters, 4: arcade_hall, 5: great_hall}
#: Luz da TV, na frente deles, e a do ambiente: (força, cor, ambiente, cor do ambiente).
MOOD = {
    1: (150, "#a9c4ff", 0.24, "#5a5470"),
    2: (170, "#b9ccff", 0.34, "#7d80a0"),
    3: (170, "#b4c4ff", 0.36, "#8a7a78"),
    4: (170, "#b0a8ff", 0.24, "#4a4a9a"),
    5: (190, "#c4d4ff", 0.34, "#6a7ab8"),
}


def bloom(path, amount):
    """O que brilha vaza um pouco para os lados, como numa foto."""
    import numpy as np
    from PIL import Image, ImageFilter

    image = Image.open(path).convert("RGB")
    raw = np.asarray(image).astype(float) / 255
    hot = np.clip((raw.max(axis=2, keepdims=True) - 0.7) / 0.3, 0, 1) ** 1.5 * raw
    source = Image.fromarray((hot * 255).astype("uint8"))
    out = raw
    for share, r in ((0.55, 0.004), (0.4, 0.014), (0.3, 0.04)):
        halo = np.asarray(source.filter(ImageFilter.GaussianBlur(image.width * r))).astype(float) / 255
        out = 1 - (1 - out) * (1 - halo * share * amount)
    h, w = raw.shape[:2]  # e as bordas escurecem de leve
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.clip(((xx / w - 0.5) / 0.62) ** 2 + ((yy / h - 0.5) / 0.86) ** 2, 0, 1)[..., None]
    out = out * (1 - 0.28 * edge)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype("uint8"))


def glows(out, level):
    """O brilho que pulsa, em dois turnos: só luz, para somar por cima do fundo."""
    import numpy as np
    from bpy_extras.object_utils import world_to_camera_view
    from PIL import Image

    scene = bpy.context.scene
    w, h = 1000, 380
    yy, xx = np.mgrid[0:h, 0:w]
    for turn in (1, 2):
        light = np.zeros((h, w, 3))
        for when, x, y, z, r, color in GLOWS:
            if when != turn:
                continue
            at = world_to_camera_view(scene, scene.camera, Vector((x, y, z)))
            far = np.sqrt((xx - at.x * w) ** 2 + (yy - (1 - at.y) * h) ** 2) / (r * w)
            tone = np.array([int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)])
            light += (np.clip(1 - far, 0, 1) ** 2.2)[..., None] * tone * 0.5
        Image.fromarray((np.clip(light, 0, 1) * 255).astype("uint8")).save(out / f"sala-{level}-luz-{turn}.webp", quality=60, method=6)


def room(out, level, samples):
    reset()
    GLOWS.clear()
    woven.made.clear()
    library.__dict__.pop("kit", None)
    ROOMS[level]()
    sitters(level == 1)
    power, color, ambient, tint = MOOD[level]
    soft((0, -6.4, 1.6), (0, 0, 1.3), 2.8, power, color)
    before = set(bpy.data.objects)
    table(level)
    front = set(bpy.data.objects) - before
    camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
    size = [round(v * SCALE) for v in SIZE]
    shown = {obj: obj.visible_camera for obj in bpy.data.objects}
    for obj in front:
        obj.visible_camera = False
    raw = out / f"_sala-{level}.png"
    render(str(raw), *size, samples, ambient, False, tint, shine=1.5)
    done = bloom(raw, 1.0)
    done.save(out / f"sala-{level}.webp", quality=84, method=6)
    for obj in shown:
        obj.visible_camera = obj in front
    edge = out / f"_sala-{level}-frente.png"
    render(str(edge), *size, max(samples // 2, 8), ambient, True, tint, shine=1.5)
    from PIL import Image

    layer = Image.open(edge).convert("RGBA")
    layer.save(out / f"sala-{level}-frente.webp", quality=84, method=6)
    whole = Image.alpha_composite(done.convert("RGBA"), layer).convert("RGB")
    whole.resize((640, 243), Image.LANCZOS).save(out / f"sala-{level}-mini.webp", quality=80, method=6)
    glows(out, level)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 64
    for number in [int(v) for v in sys.argv[3:]] or list(ROOMS):
        room(folder, number, quality)
