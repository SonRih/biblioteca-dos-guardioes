"""Oficina de alto acabamento (piloto): malhas densas, pano simulado e placas com borda.

Tudo nasce em volta do corpo masculino do app (`figura.Pose("pe", corpo="_m")`), na mesma medida.
"""

import math
import os
import sys
from pathlib import Path

import bpy  # antes do bmesh: é ele que traz os outros módulos
import bmesh  # noqa: I001
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import figura as F  # noqa: E402

PESSOA = os.environ.get("PESSOA", "")
GENTE = Path(os.environ.get("GENTE", Path(__file__).resolve().parent / "gente"))
EU = {}
K = 1.0  # altura em relação ao corpo do app
if PESSOA:
    EU = {k: v for k, v in np.load(GENTE / f"{PESSOA}.npz").items()}
    F.DADOS = dict(F.DADOS) | {f"{k}_{PESSOA}": EU[k] for k in ("verts", "head", "tail")}
    _i = F.OSSO["neck03"]
    K = float(EU["head"][_i][2] / F.DADOS["head_m"][_i][2])
    _alcanca = F.two_bones
    F.two_bones = lambda a, b, *r: _alcanca(a, np.array(b) * K, *r)  # as mãos vão na altura de cada um
B = F.Pose("pe", corpo=f"_{PESSOA}" if PESSOA else "_m")
FACES = [[i for i in f if i >= 0] for f in F.DADOS["faces"]]
J = B.j


def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def objeto(verts, faces, name="peca"):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    liso(obj)
    return obj


def liso(obj):
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()


def pontos(obj):
    co = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def normais(obj):
    no = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("normal", no)
    return no.reshape(-1, 3)


def move(obj, co):
    obj.data.vertices.foreach_set("co", np.asarray(co, float).ravel())
    obj.data.update()


def aplica(obj):
    """Os modificadores viram malha."""
    dep = bpy.context.evaluated_depsgraph_get()
    dep.update()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(dep))
    obj.modifiers.clear()
    obj.data = data
    liso(obj)
    return obj


def divide(obj, levels=1, simple=False):
    mod = obj.modifiers.new("s", "SUBSURF")
    mod.levels = mod.render_levels = levels
    if simple:
        mod.subdivision_type = "SIMPLE"
    return aplica(obj)


def espessa(obj, size, offset=1.0, rim=True, igual=False):
    mod = obj.modifiers.new("e", "SOLIDIFY")
    mod.thickness, mod.offset, mod.use_rim = size, offset, rim
    mod.use_even_offset = igual
    return aplica(obj)


def uv_grade(obj, cols, comprido, volta):
    """Abre como uma folha quem nasceu de uma grade (tubo, punho, mecha): cada volta tem `cols` pontos."""
    layer = obj.data.uv_layers.new(name="uv")
    uv = []
    for p in obj.data.polygons:
        vs = list(p.vertices)
        if len(vs) == 4 and max(v // cols for v in vs) - min(v // cols for v in vs) == 1:
            ks = [v % cols for v in vs]
            wrap = max(ks) - min(ks) > cols / 2
            for v, k in zip(vs, ks):
                uv += [(k + cols if wrap and k == 0 else k) / cols * volta, comprido[v // cols]]
        else:
            for v in vs:
                a = 2 * math.pi * (v % cols) / cols
                uv += [math.cos(a) * volta / 6 - volta, math.sin(a) * volta / 6 + comprido[v // cols]]
    layer.data.foreach_set("uv", np.array(uv, np.float32))
    obj["uv"] = 1


def _uv(obj):
    a = np.empty(len(obj.data.loops) * 2, np.float32)
    obj.data.uv_layers.active.data.foreach_get("uv", a)
    return a


def junta(objs, name="peca"):
    verts, faces, at = [], [], 0
    uv = np.concatenate([_uv(o) for o in objs]) if all(o.get("uv") for o in objs) else None
    for o in objs:
        verts.append(pontos(o))
        faces += [[v + at for v in p.vertices] for p in o.data.polygons]
        at += len(o.data.vertices)
        bpy.data.objects.remove(o)
    out = objeto(np.concatenate(verts), faces, name)
    if uv is not None:
        out.data.uv_layers.new(name="uv").data.foreach_set("uv", uv)
        out["uv"] = 1
    return out


def casca(mask, off, name="pano", levels=1, cut=None, alisa=0, de=None):
    """Uma folha afastada do corpo (ou da malha `de`), onde `mask` vale; `cut(p)` abre buracos."""
    verts, faces = de or (B.verts, FACES)
    keep = [f for f in faces if all(mask[i] for i in f)]
    use = sorted({i for f in keep for i in f})
    at = {i: k for k, i in enumerate(use)}
    obj = objeto(verts[use], [[at[i] for i in f] for f in keep], name)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for _ in range(alisa):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(obj.data)
    bm.free()
    if levels:
        divide(obj, levels)
    co, no = pontos(obj), normais(obj)
    away = np.array([off(p) for p in co]) if callable(off) else np.full(len(co), float(off))
    move(obj, co + no * away[:, None])
    if cut:
        tira(obj, cut)
    barra(obj)
    return obj


def tira(obj, cut):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if cut(f.calc_center_median())], context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    liso(obj)


def barra(obj, times=20):
    """A beira do pano sai lisa."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    ends = [(v, [e.other_vert(v) for e in v.link_edges if e.is_boundary]) for v in bm.verts if v.is_boundary]
    for _ in range(times):
        new = [(v, (v.co * 2 + n[0].co + n[1].co) / 4) for v, n in ends if len(n) == 2]
        for v, co in new:
            v.co = co
    bm.to_mesh(obj.data)
    bm.free()
    liso(obj)


_corpo = None


def corpo():
    """O corpo que segura o pano."""
    global _corpo
    try:
        _corpo.name
    except (AttributeError, ReferenceError):
        _corpo = objeto(B.verts, FACES, "corpo")
        _corpo.modifiers.new("c", "COLLISION")
        _corpo.collision.thickness_outer = 0.012
        _corpo.collision.cloth_friction = 12
    return _corpo


def simula(obj, sobra=0.08, preso=None, quadros=45, massa=0.25, dobra=0.35, estica=18, peso=1.0, auto=True, extras=()):
    """
    O pano cai sobre o corpo. `sobra` é quanto tecido há além da medida (é ela que faz as dobras);
    `preso(p)` diz, de 0 a 1, onde ele está costurado no lugar.
    """
    corpo()
    for other in extras:
        if not any(m.type == "COLLISION" for m in other.modifiers):
            other.modifiers.new("c", "COLLISION")
            other.collision.thickness_outer = 0.012
    co = pontos(obj)
    group = None
    if preso:
        group = obj.vertex_groups.new(name="preso")
        for i, p in enumerate(co):
            w = float(preso(p))
            if w > 0:
                group.add([i], min(w, 1), "REPLACE")
    mod = obj.modifiers.new("pano", "CLOTH")
    s, c = mod.settings, mod.collision_settings
    s.quality, s.mass, s.time_scale = 5, massa, 1
    s.tension_stiffness = s.compression_stiffness = estica
    s.shear_stiffness = estica * 0.5
    s.bending_stiffness = dobra
    s.tension_damping = s.compression_damping = 12
    s.air_damping = 2
    s.shrink_min = -sobra
    s.effector_weights.gravity = peso
    if group:
        s.vertex_group_mass = "preso"
        s.pin_stiffness = 1
    c.distance_min, c.collision_quality = 0.010, 2
    c.use_self_collision = auto
    c.self_distance_min = 0.008
    scene = bpy.context.scene
    mod.point_cache.frame_start, mod.point_cache.frame_end = 1, quadros
    scene.frame_start, scene.frame_end = 1, quadros
    for f in range(1, quadros + 1):
        scene.frame_set(f)
    aplica(obj)
    obj.vertex_groups.clear()
    return obj


def afasta(obj, alvo, folga):
    """Nenhum ponto fica dentro de `alvo`."""
    tree = BVHTree.FromPolygons([tuple(p) for p in pontos(alvo)], [tuple(p.vertices) for p in alvo.data.polygons])
    co = pontos(obj)
    for i, p in enumerate(co):
        at, n, _, _ = tree.find_nearest(Vector(p))
        gap = (Vector(p) - at).dot(n)
        if gap < folga and (Vector(p) - at).length < 0.15:
            co[i] = at + n * folga
    move(obj, co)


def tubo(path, radii, n=12, name="tubo", cap=True):
    """Um cano pelos pontos, com o raio de cada um."""
    path = np.asarray(path, float)
    radii = np.broadcast_to(np.asarray(radii, float), (len(path),)) if np.ndim(radii) < 2 else np.asarray(radii)
    tang = np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 0, 1.0]) if abs(tang[0][2]) < 0.9 else np.array([0, 1.0, 0])
    verts, faces = [], []
    u = np.cross(tang[0], up)
    for p, t, r in zip(path, tang, radii):
        u = u - t * (u @ t)
        u /= np.linalg.norm(u)
        w = np.cross(t, u)
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        verts += list(p + r * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    for i in range(len(path) - 1):
        for k in range(n):
            faces.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    if cap:
        faces += [tuple(range(n))[::-1], tuple(range((len(path) - 1) * n, len(path) * n))]
    obj = objeto(verts, faces, name)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    uv_grade(obj, n, d, 6.28 * float(np.mean(radii)))
    return obj


def curva(points, n=40):
    """Uma linha suave pelos pontos (Catmull-Rom)."""
    p = np.asarray(points, float)
    p = np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]
    out = []
    for t in np.linspace(0, len(p) - 3 - 1e-9, n):
        i, f = int(t), t % 1
        a, b, c, d = p[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3))
    return np.array(out)


def beiras(obj):
    """As linhas de beira do pano, cada uma em ordem."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    left = {e for e in bm.edges if e.is_boundary}
    loops = []
    while left:
        e = left.pop()
        line = [e.verts[0], e.verts[1]]
        while True:
            nxt = next((x for x in line[-1].link_edges if x in left), None)
            if not nxt:
                break
            left.discard(nxt)
            line.append(nxt.other_vert(line[-1]))
        loops.append(np.array([v.co[:] for v in line]))
    bm.free()
    return loops


def previa(path, objs, cores, alvo=(0, 0, 1.6), longe=7.0, lado=0.0, alt=0.25, res=(620, 900), lente=70):
    """Uma foto rápida em argila colorida, para conferir a forma."""
    scene = bpy.context.scene
    for o in list(scene.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o)
        else:
            o.hide_render = o not in objs
    for o, c in zip(objs, cores):
        m = bpy.data.materials.new("p")
        m.use_nodes = True
        bsdf = m.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*c, 1)
        bsdf.inputs["Roughness"].default_value = 0.6
        o.data.materials.clear()
        o.data.materials.append(m)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    cam.data.lens = lente
    a = math.radians(lado)
    cam.location = Vector(alvo) + Vector((math.sin(a), -math.cos(a), alt)).normalized() * longe
    cam.rotation_euler = (Vector(alvo) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    for at, e, s in (((-3, -4, 5), 420, 1.2), ((4, -2, 2.5), 90, 2), ((1.5, 4, 4), 260, 1)):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
        l.data.energy, l.data.size = e, s
        l.location = at
        l.rotation_euler = (Vector(alvo) - l.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(l)
    scene.world = scene.world or bpy.data.worlds.new("w")
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = 12, True
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
