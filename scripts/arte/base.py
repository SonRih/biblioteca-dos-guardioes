"""Peças comuns das artes 3D do Salão dos Heróis (Blender como módulo Python: `pip install bpy`).

Tudo é modelado aqui, com formas simples: arte própria, sem modelos nem marcas de terceiros.
Eixos: x para a direita de quem olha, -y para a câmera, z para cima.
"""

import math

import bpy  # antes do bmesh e do mathutils, que vêm com ele
import bmesh
from mathutils import Euler, Matrix, Vector

# Ligado por `modelo.py`: menos divisões nas malhas, para o 3D que roda no app.
LIGHT = False


def fine(full, light):
    return light if LIGHT else full


SKINS = {"clara": "#f0b898", "media": "#d59a6c", "escura": "#8a5636", "rosada": "#eeb09a"}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def rgb(value):
    value = value.lstrip("#")
    channels = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]


_MATS = {}


def mat(color, rough=0.45, metal=0.0, coat=0.0, glow=0.0, skin=False):
    key = (color, rough, metal, coat, glow, skin)
    if key in _MATS:
        return _MATS[key]
    material = bpy.data.materials.new(str(key))
    material.use_nodes = True
    node = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    base = (*rgb(color), 1)
    node.inputs["Base Color"].default_value = base
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = metal
    node.inputs["Coat Weight"].default_value = coat
    if glow:
        node.inputs["Emission Color"].default_value = base
        node.inputs["Emission Strength"].default_value = glow
    if skin:
        node.inputs["Subsurface Weight"].default_value = 0.25
        node.inputs["Subsurface Radius"].default_value = (0.12, 0.05, 0.03)
        node.inputs["Subsurface Scale"].default_value = 0.4
    _MATS[key] = material
    return material


def skin(tone):
    return mat(SKINS[tone], 0.5, skin=True)


class Group:
    """Junta as peças de um boneco para mover tudo de uma vez."""

    current = None

    def __init__(self, name):
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)

    def __enter__(self):
        self.before, Group.current = Group.current, self
        return self

    def __exit__(self, *_):
        Group.current = self.before

    def place(self, loc=(0, 0, 0), turn=0.0, scale=1.0, lean=0.0):
        self.root.location = loc
        self.root.rotation_euler = (0, math.radians(lean), math.radians(turn))
        self.root.scale = (scale,) * 3


def _add(data, material, name="peca"):
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    if material:
        data.materials.append(material)
    if Group.current:
        obj.parent = Group.current.root
    return obj


def _smooth(mesh):
    for polygon in mesh.polygons:
        polygon.use_smooth = True


def _euler(rot):
    return Euler([math.radians(v) for v in rot])


def ball(loc, size, material, rot=(0, 0, 0)):
    size = (size,) * 3 if isinstance(size, (int, float)) else size
    mesh = bpy.data.meshes.new("bola")
    bm = bmesh.new()
    big = max(size)
    u, v = fine((40, 24), (8, 5) if big < 0.05 else (12, 8) if big < 0.16 else (18, 12) if big < 0.4 else (32, 20))
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = _add(mesh, material)
    obj.location, obj.scale = loc, size
    obj.rotation_euler = rot if isinstance(rot, Euler) else _euler(rot)
    return obj


def box(loc, size, material, rot=(0, 0, 0), bevel=0.04):
    mesh = bpy.data.meshes.new("caixa")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = _add(mesh, material)
    obj.location, obj.rotation_euler = loc, _euler(rot)
    mod = obj.modifiers.new("b", "BEVEL")
    mod.width, mod.segments = min(bevel, min(size) * 0.49), fine(5, 2)
    mod.harden_normals = True
    return obj


def tube(points, radius, material, caps=True, bezier=True):
    """Tubo por pontos; o raio pode variar em cada ponto."""
    radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(points)
    curve = bpy.data.curves.new("tubo", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth, curve.bevel_resolution = 1, fine(8, 1 if max(radii) < 0.03 else 2 if max(radii) < 0.1 else 3)
    curve.resolution_u = fine(14, 4 if len(points) > 5 else 6)
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER" if bezier else "POLY")
    target = spline.bezier_points if bezier else spline.points
    target.add(len(points) - 1)
    for item, point, r in zip(target, points, radii):
        item.radius = r
        if bezier:
            item.co = point
            item.handle_left_type = item.handle_right_type = "AUTO"
        else:
            item.co = (*point, 1)
    obj = _add(curve, material)
    if caps:
        for point, r in ((points[0], radii[0]), (points[-1], radii[-1])):
            if r > 0.012:
                ball(point, r, material)
    return obj


def lathe(profile, material, loc=(0, 0, 0), rot=(0, 0, 0), squash=1.0, segments=56, subsurf=1, ring=False):
    """Gira um perfil [(raio, z)…] em volta do eixo z. Com `ring`, o perfil fecha em anel, sem tampas."""
    if LIGHT:
        wide = max(r for r, _ in profile)
        segments = min(segments, 12 if wide < 0.08 else 18 if wide < 0.25 else 32)
    mesh = bpy.data.meshes.new("torno")
    verts, faces = [], []
    for r, z in profile:
        for s in range(segments):
            a = 2 * math.pi * s / segments
            verts.append((math.cos(a) * r, math.sin(a) * r * squash, z))
    count = len(profile)
    for level in range(count if ring else count - 1):
        low, high = level * segments, (level + 1) % count * segments
        for s in range(segments):
            n = (s + 1) % segments
            faces.append((low + s, low + n, high + n, high + s))
    if not ring:
        faces.append(tuple(range(segments - 1, -1, -1)))
        faces.append(tuple((count - 1) * segments + s for s in range(segments)))
    mesh.from_pydata(verts, [], faces)
    _smooth(mesh)
    obj = _add(mesh, material)
    obj.location, obj.rotation_euler = loc, _euler(rot)
    if subsurf:
        mod = obj.modifiers.new("s", "SUBSURF")
        mod.levels = mod.render_levels = subsurf
    return obj


def shell(center, radius, keep, material, thick=0.05, scale=(1, 1, 1)):
    """Casca de esfera (cabelo, capuz, elmo): fica só onde `keep(x, y, z)` for maior que zero."""
    mesh = bpy.data.meshes.new("casca")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=fine(96, 48), v_segments=fine(64, 32), radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if keep(*v.co) <= 0], context="VERTS")
    # Alisa a borda recortada.
    for _ in range(6):
        edge = [v for v in bm.verts if v.is_boundary]
        moves = {}
        for v in edge:
            near = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
            if len(near) == 2:
                moves[v] = (v.co * 2 + near[0] + near[1]) / 4
        for v, co in moves.items():
            v.co = co.normalized()
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = _add(mesh, material)
    obj.location = center
    obj.scale = [radius * s for s in scale]
    mod = obj.modifiers.new("e", "SOLIDIFY")
    mod.thickness, mod.offset = thick / radius, 1
    bevel = obj.modifiers.new("b", "BEVEL")
    bevel.width, bevel.segments, bevel.limit_method = thick / radius * 0.45, fine(3, 1), "ANGLE"
    return obj


def plate(outline, depth, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02):
    """Placa com contorno 2D (x, z) e espessura em y: lâminas, escudos, emblemas."""
    curve = bpy.data.curves.new("placa", "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = depth / 2, bevel, fine(3, 1)
    spline = curve.splines.new("POLY")
    spline.points.add(len(outline) - 1)
    for item, (x, z) in zip(spline.points, outline):
        item.co = (x, z, 0, 1)
    spline.use_cyclic_u = True
    obj = _add(curve, material)
    obj.location = loc
    obj.rotation_euler = (_euler(rot).to_matrix() @ Matrix.Rotation(math.radians(90), 3, "X")).to_euler()
    return obj


HEAD = Vector((0, 0, 2.08))
HEAD_SIZE = (0.74, 0.68, 0.68)


def on_face(x, z, out=0.0):
    """Ponto na superfície do rosto (x, z relativos ao centro da cabeça) e a rotação para fora."""
    a, b, c = HEAD_SIZE
    y = -b * math.sqrt(max(0.0, 1 - (x / a) ** 2 - (z / c) ** 2))
    normal = Vector((x / a**2, y / b**2, z / c**2)).normalized()
    turn = normal.to_track_quat("-Y", "Z").to_euler()
    return HEAD + Vector((x, y, z)) + normal * out, turn


def face(tone, brow="#3a2417", smile=1.0, eyes="#17100c", patch=False, lashes=False, open_mouth=False):
    tone_mat = skin(tone)
    ball(HEAD, HEAD_SIZE, tone_mat)
    for side in (-1, 1):
        ball(HEAD + Vector((side * 0.735, 0.02, -0.06)), (0.09, 0.12, 0.15), tone_mat)
        if not (patch and side == 1):
            spot, turn = on_face(side * 0.255, -0.03, -0.012)
            ball(spot, (0.092, 0.045, 0.128), mat(eyes, 0.08, coat=1), turn)
            light, turn = on_face(side * 0.255 + 0.032, 0.025, 0.03)
            ball(light, (0.03, 0.012, 0.036), mat("#ffffff", 0.3, glow=1.2), turn)
            light, turn = on_face(side * 0.255 - 0.03, -0.085, 0.028)
            ball(light, (0.014, 0.008, 0.016), mat("#ffffff", 0.3, glow=0.8), turn)
            if lashes:
                a, _ = on_face(side * 0.33, 0.04, 0.02)
                b, _ = on_face(side * 0.40, 0.10, 0.03)
                tube([a, b], [0.018, 0.006], mat(eyes, 0.4))
        points = [on_face(side * x, z, 0.018)[0] for x, z in ((0.14, 0.185), (0.26, 0.225), (0.38, 0.185))]
        tube(points, [0.022, 0.032, 0.018], mat(brow, 0.6))
        spot, turn = on_face(side * 0.42, -0.2, -0.012)
        ball(spot, (0.1, 0.022, 0.06), mat("#e8765e", 0.6), turn)
    spot, _ = on_face(0, -0.13, 0.015)
    ball(spot, (0.052, 0.05, 0.042), tone_mat)
    if open_mouth:
        spot, turn = on_face(0, -0.3, -0.02)
        ball(spot, (0.12, 0.035, 0.085), mat("#5c1a17", 0.5), turn)
        spot, turn = on_face(0, -0.255, 0.004)
        ball(spot, (0.085, 0.02, 0.026), mat("#ffffff", 0.3), turn)
    else:
        points = [
            on_face(x, -0.27 - (0.055 * smile) * (1 - (x / 0.13) ** 2), 0.004)[0]
            for x in (-0.13, -0.065, 0, 0.065, 0.13)
        ]
        tube(points, [0.012, 0.018, 0.019, 0.018, 0.012], mat("#6b2a20", 0.5))


def hair_cap(color, front=0.34, back=-0.45, radius=0.735, thick=0.06):
    def keep(_x, y, z):
        t = (y + 1) / 2
        t = t * t * (3 - 2 * t)
        return z - (front + (back - front) * t)

    return shell(HEAD, radius, keep, mat(color, 0.42), thick, (1.0, 0.94, 0.95))


def locks(color, items):
    """Mechas: cada uma é uma lista de (x, z, fora) no rosto ou pontos 3D, com raio que afina."""
    for points, radius in items:
        real = [on_face(p[0], p[1], p[2])[0] if len(p) == 3 and p[2] < 0.5 else Vector(p) for p in points]
        n = len(real)
        tube(real, [radius * (1 - 0.8 * (i / (n - 1)) ** 1.6) for i in range(n)], mat(color, 0.42))


def body(main, legs="#2b2b33", boots="#241a14", arms=None, stance=0.24):
    """Tronco, pernas e botas em pé."""
    lathe(
        [(0.02, 0.56), (0.3, 0.56), (0.4, 0.64), (0.42, 0.8), (0.4, 1.0), (0.42, 1.2), (0.38, 1.36), (0.24, 1.46), (0.14, 1.52), (0.02, 1.52)],
        main,
        squash=0.78,
    )
    leg, boot = mat(legs, 0.7), mat(boots, 0.45, coat=0.2)
    for side in (-1, 1):
        tube([(side * stance * 0.8, 0, 0.68), (side * stance, 0, 0.42), (side * stance * 1.05, 0, 0.22)], [0.2, 0.17, 0.16], leg)
        lathe([(0.02, 0.0), (0.18, 0.0), (0.2, 0.05), (0.18, 0.18), (0.2, 0.34), (0.2, 0.38), (0.02, 0.38)], boot, (side * stance * 1.05, 0.02, 0))
        ball((side * stance * 1.1, -0.13, 0.1), (0.18, 0.25, 0.13), boot)


def arm(side, elbow, hand, sleeve, glove, radius=0.135):
    """Braço do ombro até a mão."""
    tube([(side * 0.38, 0, 1.3), elbow, hand], [radius, radius * 0.95, radius * 0.88], sleeve)
    ball(hand, 0.135, glove)
    return Vector(hand)


def belt(color="#5a3820", buckle="#e9c46a", z=0.78):
    lathe([(0.35, z - 0.06), (0.445, z - 0.05), (0.445, z + 0.05), (0.35, z + 0.06)], mat(color, 0.5), squash=0.8)
    box((0, -0.36, z), (0.17, 0.05, 0.15), mat(buckle, 0.25, 1), bevel=0.02)


def cape(color, width=0.62, length=1.25, top=1.42, flare=0.35):
    """Capa atrás do corpo, com ondas."""
    mesh = bpy.data.meshes.new("capa")
    cols, rows = 28, 18
    verts, faces = [], []
    for r in range(rows + 1):
        v = r / rows
        for c in range(cols + 1):
            u = c / cols * 2 - 1
            half = width * (0.62 + flare * 1.6 * v)
            verts.append((u * half, 0.3 + 0.24 * v + 0.05 * math.sin(u * 9) * v - 0.16 * u * u * (1 - v * 0.5), top - length * v))
    for r in range(rows):
        for c in range(cols):
            a = r * (cols + 1) + c
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    mesh.from_pydata(verts, [], faces)
    _smooth(mesh)
    obj = _add(mesh, mat(color, 0.75))
    obj.modifiers.new("e", "SOLIDIFY").thickness = 0.035
    sub = obj.modifiers.new("s", "SUBSURF")
    sub.levels = sub.render_levels = 1


def area(loc, target, size, power, color="#ffffff"):
    light = bpy.data.lights.new("luz", "AREA")
    light.energy, light.size, light.color = power, size, rgb(color)
    obj = bpy.data.objects.new("luz", light)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return obj


def camera(loc, target, lens):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    obj = bpy.data.objects.new("camera", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = obj


def finish(view):
    """Acabamento de figura: trama no pano fosco, e brilho próprio que não estoura para o branco."""
    if view != "Standard":
        return
    for material in bpy.data.materials:
        if material.get("pronto") or not material.node_tree:
            continue
        material["pronto"] = 1
        tree = material.node_tree
        node = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not node:
            continue
        power = node.inputs["Emission Strength"]
        if power.default_value > 0.3:
            power.default_value = 0.35 + 0.22 * min(power.default_value, 4)
        rough = node.inputs["Roughness"].default_value
        plain = not node.inputs["Normal"].is_linked and node.inputs["Subsurface Weight"].default_value == 0
        if rough >= 0.58 and node.inputs["Metallic"].default_value < 0.3 and plain and not material.get("tons"):
            node.inputs["Sheen Weight"].default_value = 0.15
            spot, scale, grain, bump = (tree.nodes.new(f"ShaderNode{k}") for k in ("TexCoord", "Mapping", "TexNoise", "Bump"))
            scale.inputs["Scale"].default_value = (110, 110, 110)
            bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.18, 0.006
            tree.links.new(spot.outputs["Object"], scale.inputs[0])
            tree.links.new(scale.outputs[0], grain.inputs["Vector"])
            tree.links.new(grain.outputs[0], bump.inputs["Height"])
            tree.links.new(bump.outputs[0], node.inputs["Normal"])


def studio(tree, plain, strength):
    """O que os metais refletem: um céu claro em cima e à esquerda, que só o reflexo vê. O resto da cena continua com a luz dela."""
    new, link = tree.nodes.new, tree.links.new
    ray, sky, ramp, spot, split, mix = (new(f"ShaderNode{k}") for k in ("LightPath", "Background", "ValToRGB", "TexCoord", "SeparateXYZ", "MixShader"))
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.42, 0.95
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.05, 0.05, 0.08, 1), (1.0, 0.9, 0.74, 1)
    out = next(n for n in tree.nodes if n.type == "OUTPUT_WORLD")
    link(spot.outputs["Generated"], split.inputs[0])
    link(split.outputs[2], ramp.inputs[0])
    link(ramp.outputs[0], sky.inputs[0])
    sky.inputs[1].default_value = strength
    link(ray.outputs["Is Glossy Ray"], mix.inputs[0])
    link(plain.outputs[0], mix.inputs[1])
    link(sky.outputs[0], mix.inputs[2])
    link(mix.outputs[0], out.inputs[0])


def render(path, width, height, samples, ambient=0.25, transparent=True, ambient_color="#8f98b8", view="AgX", shine=0.0):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
    scene.render.film_transparent = transparent
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.view_settings.view_transform = view
    scene.view_settings.look = "AgX - Medium High Contrast" if view == "AgX" else "None"
    world = bpy.data.worlds.new("mundo")
    world.use_nodes = True
    node = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    node.inputs[0].default_value = (*rgb(ambient_color), 1)
    node.inputs[1].default_value = ambient
    if shine:
        studio(world.node_tree, node, shine)
    scene.world = world
    scene.render.filepath = path
    finish(view)
    bpy.ops.render.render(write_still=True)
