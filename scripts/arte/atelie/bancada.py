"""Bancada do ateliê: o corpo, a malha, o pano simulado, as placas e os tubos com que toda peça é feita.

Medidas na escala do app (o corpo tem perto de 3 de altura), Z para cima, ele olha para -Y e a esquerda dele é +X.
"""

import math
import os
from pathlib import Path

import bpy  # antes do bmesh: é ele que traz os outros módulos
import bmesh  # noqa: I001
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import Delaunay, cKDTree
from shapely.geometry import Point, Polygon

ARTE = Path(os.environ.get("ATELIE", "/tmp/at"))


# ---------------------------------------------------------------- malha
def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    Corpo.objeto_ = None


def objeto(verts, faces, name="peca"):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return liso(obj)


def liso(obj):
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()
    return obj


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
    return obj


def triangulos(obj):
    obj.data.calc_loop_triangles()
    t = np.empty(len(obj.data.loop_triangles) * 3, int)
    obj.data.loop_triangles.foreach_get("vertices", t)
    return t.reshape(-1, 3)


def aplica(obj):
    """Os modificadores viram malha."""
    dep = bpy.context.evaluated_depsgraph_get()
    dep.update()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(dep))
    obj.modifiers.clear()
    velho, obj.data = obj.data, data
    bpy.data.meshes.remove(velho)
    return liso(obj)


def divide(obj, levels=1, simple=False):
    mod = obj.modifiers.new("s", "SUBSURF")
    mod.levels = mod.render_levels = levels
    mod.boundary_smooth = "PRESERVE_CORNERS"
    if simple:
        mod.subdivision_type = "SIMPLE"
    return aplica(obj)


def espessa(obj, size, offset=1.0, igual=False):
    mod = obj.modifiers.new("e", "SOLIDIFY")
    mod.thickness, mod.offset, mod.use_rim, mod.use_even_offset = size, offset, True, igual
    return aplica(obj)


def chanfra(obj, size, seg=2, angulo=35):
    mod = obj.modifiers.new("c", "BEVEL")
    mod.width, mod.segments, mod.limit_method, mod.angle_limit = size, seg, "ANGLE", math.radians(angulo)
    mod.harden_normals = False
    return aplica(obj)


def reduz(obj, alvo):
    n = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if n > alvo:
        mod = obj.modifiers.new("d", "DECIMATE")
        mod.ratio = alvo / n
        aplica(obj)
    return obj


def funde(obj, malha=0.014, alisa_=6, fator=0.5):
    """Volumes que se tocam viram um só, de superfície contínua: nuvem, bicho, músculo."""
    m = obj.modifiers.new("r", "REMESH")
    m.mode, m.voxel_size, m.use_smooth_shade = "VOXEL", malha, True
    aplica(obj)
    if alisa_:
        alisa(obj, alisa_, fator)
    return obj


def edita(obj, faz):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    faz(bm)
    bm.to_mesh(obj.data)
    bm.free()
    return liso(obj)


def junta(objs, name="peca"):
    verts, faces, at = [], [], 0
    for o in objs:
        verts.append(pontos(o))
        faces += [[v + at for v in p.vertices] for p in o.data.polygons]
        at += len(o.data.vertices)
        bpy.data.objects.remove(o)
    return objeto(np.concatenate(verts), faces, name)


def copia(obj):
    return objeto(pontos(obj), [tuple(p.vertices) for p in obj.data.polygons], obj.name)


def espelha(obj, extra=None):
    """A mesma peça do outro lado do corpo."""
    out = objeto(pontos(obj) * [-1, 1, 1], [tuple(p.vertices)[::-1] for p in obj.data.polygons], obj.name)
    for k in obj.keys():
        if isinstance(obj[k], (str, int, float)):
            out[k] = obj[k]
    for k, v in (extra or {}).items():
        out[k] = v
    return out


def tira(obj, cut):
    """Apaga as faces cujo meio passa em `cut(p)`."""
    return edita(obj, lambda bm: bmesh.ops.delete(bm, geom=[f for f in bm.faces if cut(f.calc_center_median())], context="FACES"))


def corta(obj, ponto, normal):
    """Corte reto e limpo por um plano: fica o lado para onde a normal não aponta."""
    return edita(obj, lambda bm: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=ponto, plane_no=normal, clear_outer=True))


def vinca(obj, ponto, normal):
    """Só marca a linha do plano na malha, para um corte ou uma cor passar por ela."""
    return edita(obj, lambda bm: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=ponto, plane_no=normal))


def barra(obj, vezes=20):
    """A beira do pano sai lisa."""

    def faz(bm):
        ends = [(v, [e.other_vert(v) for e in v.link_edges if e.is_boundary]) for v in bm.verts if v.is_boundary]
        for _ in range(vezes):
            new = [(v, (v.co * 2 + n[0].co + n[1].co) / 4) for v, n in ends if len(n) == 2]
            for v, co in new:
                v.co = co

    return edita(obj, faz)


def alisa(obj, vezes=5, fator=0.5, beira=False):
    def faz(bm):
        vs = [v for v in bm.verts if beira or not v.is_boundary]
        for _ in range(vezes):
            bmesh.ops.smooth_vert(bm, verts=vs, factor=fator, use_axis_x=True, use_axis_y=True, use_axis_z=True)

    return edita(obj, faz)


def beiras(obj):
    """As linhas de beira do pano, cada uma em ordem."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    left, loops = {e for e in bm.edges if e.is_boundary}, []
    while left:
        e = left.pop()
        line = [e.verts[0], e.verts[1]]
        for _ in range(2):
            while True:
                nxt = next((x for x in line[-1].link_edges if x in left), None)
                if not nxt:
                    break
                left.discard(nxt)
                line.append(nxt.other_vert(line[-1]))
            line.reverse()
        loops.append(np.array([v.co[:] for v in line]))
    bm.free()
    return sorted(loops, key=len, reverse=True)


# ---------------------------------------------------------------- o corpo
class Corpo:
    objeto_ = None

    def __init__(self, path=None):
        d = np.load(path or ARTE / "corpo.npz")
        self.ossos = [str(b) for b in d["ossos"]]
        self.pais, self.juntas = d["pais"], d["juntas"]
        self.i = {b: k for k, b in enumerate(self.ossos)}
        self.j = {b: self.juntas[k] for b, k in self.i.items()}
        partes = [k[:-3] for k in d.files if k.endswith("_co") and k[:-3].startswith(("corpo", "rosto"))]
        co = np.concatenate([d[f"{p}_co"] for p in partes])
        W = np.concatenate([d[f"{p}_W"] for p in partes])
        soma = np.cumsum([0] + [len(d[f"{p}_co"]) for p in partes])
        tri = np.concatenate([d[f"{p}_tri"] + n for p, n in zip(partes, soma)])
        _, um, volta = np.unique(np.round(co, 3), axis=0, return_index=True, return_inverse=True)
        self.v, tri = co[um], volta.ravel()[tri]
        self.W = self.articula(self.v, W[um])
        tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
        self.tri = tri
        self.arvore = cKDTree(self.v)
        self.bvh = BVHTree.FromPolygons([tuple(p) for p in self.v], [tuple(map(int, t)) for t in tri])
        soma_ = lambda *b: self.W[:, [k for n, k in self.i.items() if n.startswith(b)]].sum(1)  # noqa: E731
        self.braco, self.mao, self.perna, self.pe = soma_("upperarm", "lowerarm"), soma_("wrist", "finger"), soma_("upperleg", "lowerleg"), soma_("foot")
        self.dedo, self.pescoco, self.cabeca = soma_("finger"), soma_("neck"), soma_("head")
        self.tb, self.tp = np.zeros(len(self.v)), np.zeros(len(self.v))
        for s, lado in (("L", self.v[:, 0] > 0), ("R", self.v[:, 0] <= 0)):
            self.tb[lado] = self.ao_longo(self.v[lado], [f"upperarm01.{s}", f"lowerarm01.{s}", f"wrist.{s}"])
            self.tp[lado] = self.ao_longo(self.v[lado], [f"upperleg01.{s}", f"lowerleg01.{s}", f"foot.{s}"])
        # só tronco e pernas: medir a cintura não pode esbarrar no braço
        sem = ((self.braco + self.mao < 0.5) & (self.cabeca < 0.2))[tri].all(1)
        self.miolo = BVHTree.FromPolygons([tuple(p) for p in self.v], [tuple(map(int, t)) for t in tri[sem]])
        self.alto = float(self.v[:, 2].max())
        self.quadril, self.peito, self.ombro = float(self.j["root"][2]), float(self.j["spine01"][2]), float(self.j["clavicle.L"][2])
        self.cintura = float(self.j["spine03"][2] * 0.5 + self.j["spine05"][2] * 0.5)

    def ao_longo(self, p, cadeia):
        """0 a 1 no primeiro osso, 1 a 2 no segundo."""
        a, b, c = (self.j[n] for n in cadeia)
        k = [np.clip(((p - x) @ (y - x)) / ((y - x) @ (y - x)), 0 if n else -1, 1 if not n else 2) for n, (x, y) in enumerate(((a, b), (b, c)))]
        perto = [np.linalg.norm(p - (x + np.clip(t, 0, 1)[:, None] * (y - x)), axis=1) for t, (x, y) in zip(k, ((a, b), (b, c)))]
        return np.where(perto[0] <= perto[1], k[0], 1 + k[1])

    def quads(self):
        """A malha do corpo em quadrados, para dividir bem."""
        if not hasattr(self, "faces_"):
            o = objeto(self.v, self.tri, "q")
            edita(o, lambda bm: bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=math.radians(60), angle_shape_threshold=math.radians(70)))
            self.faces_ = [tuple(p.vertices) for p in o.data.polygons]
            bpy.data.objects.remove(o)
        return self.faces_

    def objeto(self):
        """O corpo que segura o pano."""
        if Corpo.objeto_ is None:
            o = Corpo.objeto_ = objeto(self.v, self.tri, "corpo")
            o.modifiers.new("c", "COLLISION")
            o.collision.thickness_outer, o.collision.cloth_friction = 0.012, 12
        return Corpo.objeto_

    def raio(self, at, way, longe=3.0, miolo=False):
        hit = (self.miolo if miolo else self.bvh).ray_cast(Vector(at), Vector(way), longe)
        return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (None, None)

    def pesos(self, co, n=6, macio=0.02):
        """Cada ponto anda com a pele que está mais perto."""
        d, k = self.arvore.query(co, n)
        w = 1 / (d + macio) ** 2
        w /= w.sum(1, keepdims=True)
        return self.articula(co, (self.W[k] * w[..., None]).sum(1))

    def articula(self, co, W):
        """Joelho e cotovelo dobram numa faixa larga e por igual: sem isto o pano faz um degrau na junta."""
        W = W.copy()
        for alto, baixo, junta_, ponta, faixa in (("upperleg", "lowerleg", "lowerleg01", "foot", 0.095), ("upperarm", "lowerarm", "lowerarm01", "wrist", 0.070)):
            for s in "LR":
                a, b = ([self.i[f"{n}0{k}.{s}"] for k in (1, 2)] for n in (alto, baixo))
                total = W[:, a + b].sum(1)
                m = total > 1e-4
                if not m.any():
                    continue
                d1, d2 = self.j[junta_ + "." + s] - self.j[f"{alto}01.{s}"], self.j[f"{ponta}.{s}"] - self.j[junta_ + "." + s]
                d = d1 / np.linalg.norm(d1) + d2 / np.linalg.norm(d2)
                x = np.clip(((co[m] - self.j[junta_ + "." + s]) @ (d / np.linalg.norm(d)) + faixa) / (2 * faixa), 0, 1)
                x = x * x * (3 - 2 * x)
                for ids, parte in ((a, 1 - x), (b, x)):
                    tem = W[np.ix_(m, ids)]
                    soma = tem.sum(1, keepdims=True)
                    # quem não tinha nada deste lado passa a andar com o osso principal
                    fatia = np.where(soma > 1e-6, tem / np.maximum(soma, 1e-6), np.array([1.0, 0.0]))
                    W[np.ix_(m, ids)] = fatia * (parte * total[m])[:, None]
        return W


C = Corpo()
J = C.j


def rente(z):
    """De onde olhar para o tronco sem o braço na frente, conforme a altura."""
    return float(np.interp(z, (2.08, 2.22, 2.45), (0.46, 0.36, 0.30)))


# ---------------------------------------------------------------- pano
def casca(mask, folga=0.012, levels=1, liso_=0, de=None):
    """Uma folha afastada do corpo onde `mask` vale. `folga`: número ou função do ponto."""
    verts, faces = de or (C.v, C.quads())
    keep = [f for f in faces if all(mask[i] for i in f)]
    use = sorted({i for f in keep for i in f})
    at = {i: k for k, i in enumerate(use)}
    obj = objeto(verts[use], [[at[i] for i in f] for f in keep], "pano")
    if liso_:
        alisa(obj, liso_)
    if levels:
        divide(obj, levels)
    co, no = pontos(obj), normais(obj)
    f = np.array([folga(p) for p in co]) if callable(folga) else np.full(len(co), float(folga))
    return move(obj, co + no * f[:, None])


def simula(obj, sobra=0.08, preso=None, quadros=40, massa=0.25, dobra=0.35, estica=18, peso=1.0, auto=False, extras=(), vento=None):
    """
    O pano cai sobre o corpo. `sobra` é quanto tecido há além da medida (é ela que faz as dobras);
    `preso(p)` diz, de 0 a 1, onde ele está costurado no lugar.
    """
    C.objeto()
    for other in extras:
        if not any(m.type == "COLLISION" for m in other.modifiers):
            other.modifiers.new("c", "COLLISION")
            other.collision.thickness_outer = 0.010
    group = None
    if preso:
        group = obj.vertex_groups.new(name="preso")
        for i, p in enumerate(pontos(obj)):
            w = float(preso(p))
            if w > 0:
                group.add([i], min(w, 1), "REPLACE")
    mod = obj.modifiers.new("pano", "CLOTH")
    s, c = mod.settings, mod.collision_settings
    s.quality, s.mass, s.time_scale = 5, massa, 1
    s.tension_stiffness = s.compression_stiffness = estica
    s.shear_stiffness, s.bending_stiffness = estica * 0.5, dobra
    s.tension_damping = s.compression_damping = 12
    s.air_damping, s.shrink_min = 2, -sobra
    s.effector_weights.gravity = peso
    if group:
        s.vertex_group_mass, s.pin_stiffness = "preso", 1
    c.distance_min, c.collision_quality, c.use_self_collision, c.self_distance_min = 0.010, 2, auto, 0.008
    scene = bpy.context.scene
    mod.point_cache.frame_start, mod.point_cache.frame_end = 1, quadros
    scene.frame_start, scene.frame_end = 1, quadros
    for f in range(1, quadros + 1):
        scene.frame_set(f)
    aplica(obj)
    obj.vertex_groups.clear()
    for other in extras:
        other.modifiers.clear()
    return obj


def arvore_de(obj):
    return BVHTree.FromPolygons([tuple(p) for p in pontos(obj)], [tuple(p.vertices) for p in obj.data.polygons])


def afasta(obj, alvo=None, folga=0.012, longe=0.15):
    """Nenhum ponto fica dentro de `alvo` (o corpo, se não disser)."""
    tree = arvore_de(alvo) if alvo is not None else C.bvh
    co = pontos(obj)
    for i, p in enumerate(co):
        at, n, _, d = tree.find_nearest(Vector(p))
        if at is not None and d < longe and (Vector(p) - at).dot(n) < folga:
            co[i] = at + n * folga
    return move(obj, co)


# ---------------------------------------------------------------- tubos e curvas
def curva(points, n=40):
    """Uma linha suave pelos pontos (Catmull-Rom)."""
    p = np.asarray(points, float)
    if len(p) == 2:
        return p[0] + np.linspace(0, 1, n)[:, None] * (p[1] - p[0])
    p = np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]
    out = []
    for t in np.linspace(0, len(p) - 3 - 1e-9, n):
        i, f = int(t), t % 1
        a, b, c, d = p[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3))
    return np.array(out)


def refaz(p, n):
    """O mesmo caminho com `n` pontos igualmente espaçados."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n)
    return np.stack([np.interp(s, d, p[:, k]) for k in range(3)], 1)


def suaviza(p, vezes=5, fechado=False):
    p = np.array(p, float)
    for _ in range(vezes):
        if fechado:
            p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
        else:
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    return p


def tubo(path, radii, n=10, fecha=True, perfil=None, volta=False):
    """
    Um cano pelos pontos. `radii`: um número, um por ponto. `perfil`: contorno 2D (lado, fora) no lugar do círculo;
    `volta`: o caminho é um anel.
    """
    path = np.asarray(path, float)
    radii = np.broadcast_to(np.asarray(radii, float), (len(path),))
    tang = np.gradient(np.r_[path[-1:], path, path[:1]], axis=0)[1:-1] if volta else np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    perfil = np.c_[np.cos(a), np.sin(a)] if perfil is None else np.asarray(perfil, float)
    n = len(perfil)
    up = np.array([0, 0, 1.0]) if abs(tang[0][2]) < 0.9 else np.array([0, 1.0, 0])
    verts, faces, u = [], [], np.cross(tang[0], up)
    for p, t, r in zip(path, tang, radii):
        u = u - t * (u @ t)
        u /= np.linalg.norm(u) + 1e-9
        w = np.cross(t, u)
        verts += list(p + r * (perfil[:, :1] * u + perfil[:, 1:] * w))
    m = len(path)
    for i in range(m if volta else m - 1):
        i1 = (i + 1) % m
        for k in range(n):
            faces.append((i * n + k, i * n + (k + 1) % n, i1 * n + (k + 1) % n, i1 * n + k))
    if fecha and not volta:
        faces += [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))]
    return para_fora(objeto(verts, faces, "tubo"))


def fita(path, normal, larg, grossa=0.008, arco=0.0, volta=False):
    """Uma tira chata que segue o caminho, deitada na superfície (`normal` por ponto): cinto, alça, debrum."""
    path, normal = np.asarray(path, float), np.asarray(normal, float)
    larg = np.broadcast_to(np.asarray(larg, float), (len(path),))
    tang = np.gradient(np.r_[path[-1:], path, path[:1]], axis=0)[1:-1] if volta else np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    fora = normal - tang * (normal * tang).sum(1, keepdims=True)
    fora /= np.linalg.norm(fora, axis=1, keepdims=True) + 1e-9
    lado = np.cross(tang, fora)
    c = min(0.25, 1)
    perfil = [(-1, 0), (-1, 1 - c), (-1 + 0.12, 1), (0, 1 + arco), (1 - 0.12, 1), (1, 1 - c), (1, 0)]
    verts, faces, m, n = [], [], len(path), len(perfil)
    for p, l, f, w in zip(path, lado, fora, larg):
        verts += [p + l * a * w / 2 + f * b * grossa for a, b in perfil]
    for i in range(m if volta else m - 1):
        i1 = (i + 1) % m
        for k in range(n):
            faces.append((i * n + k, i * n + (k + 1) % n, i1 * n + (k + 1) % n, i1 * n + k))
    if not volta:
        faces += [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))]
    return para_fora(objeto(verts, faces, "fita"))


def para_fora(obj):
    return edita(obj, lambda bm: bmesh.ops.recalc_face_normals(bm, faces=bm.faces))


def caixa(centro, medida, giro=None, chanfro=0.004, seg=2):
    s = np.array(medida) / 2
    v = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * s
    o = objeto(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], "caixa")
    if chanfro:
        chanfra(o, chanfro, seg)
    co = pontos(o)
    return move(o, (co @ np.asarray(giro).T if giro is not None else co) + centro)


def esfera(centro, raio, seg=16, aneis=10, giro=None):
    raio = np.broadcast_to(np.asarray(raio, float), (3,))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=aneis, radius=1)
    v = np.array([p.co[:] for p in bm.verts]) * raio
    f = [[p.index for p in q.verts] for q in bm.faces]
    bm.free()
    return objeto((v @ np.asarray(giro).T if giro is not None else v) + centro, f, "esfera")


def torno(perfil, seg=24, centro=(0, 0, 0), eixo=None, abre=False):
    """Um perfil (raio, altura) girado: copo, botão, elmo, pedestal."""
    perfil = np.asarray(perfil, float)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    v = np.array([(r * math.sin(t), -r * math.cos(t), z) for r, z in perfil for t in a])
    f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(perfil) - 1) for k in range(seg)]
    if not abre:
        f += [tuple(range(seg))[::-1], tuple(range((len(perfil) - 1) * seg, len(perfil) * seg))]
    if eixo is not None:
        v = v @ para(eixo).T
    o = objeto(v + centro, f, "torno")
    edita(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5))
    return para_fora(o)


def para(z, y=(0, 0, 1)):
    """Base que leva o eixo Z local para `z`."""
    z = np.asarray(z, float) / np.linalg.norm(z)
    y = np.asarray(y, float)
    if abs(z @ y) > 0.95 * np.linalg.norm(y):
        y = np.array([0, 1.0, 0])
    x = np.cross(y, z)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z], 1)


def gira(eixo, graus):
    return np.array(Matrix.Rotation(math.radians(graus), 3, Vector(eixo)))


# ---------------------------------------------------------------- placas: um contorno 2D assentado numa superfície
class Alvo:
    """Uma superfície que recebe peças. Aceita vários objetos: vale o que estiver mais por fora."""

    def __init__(self, *objs):
        self.arvores = [arvore_de(o) for o in objs] or [C.miolo]

    def raio(self, at, way, longe=3.0):
        hits = [t.ray_cast(Vector(at), Vector(way), longe) for t in self.arvores]
        hits = [h for h in hits if h[0]]
        if not hits:
            return None, None
        h = min(hits, key=lambda h: h[3])
        return np.array(h[0]), np.array(h[1])

    def perto(self, p):
        hits = [t.find_nearest(Vector(p)) for t in self.arvores]
        h = min((h for h in hits if h[0]), key=lambda h: h[3])
        return np.array(h[0]), np.array(h[1])


def plano(x=0.0, z=0.0, frente=True):
    """Projeta de frente (ou de costas): u para a esquerda dele, v para cima."""
    s = -1 if frente else 1
    return lambda u, v: (np.array([x + u, s * 1.5, z + v]), np.array([0, -s, 0]))


def lateral(y=0.0, z=0.0, lado=1):
    """Projeta de lado: u para trás, v para cima."""
    return lambda u, v: (np.array([lado * 1.5, y + u, z + v]), np.array([-lado, 0, 0]))


def volta_de(a, b, frente=(0, -1, 0), longe=0.9):
    """Projeta em volta do eixo a→b: u em radianos (0 é `frente`, cresce para a esquerda dele), v em medida desde `a`."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = (b - a) / np.linalg.norm(b - a)
    f = np.asarray(frente, float)
    f = f - t * (f @ t)
    f /= np.linalg.norm(f)
    s = np.cross(f, t)
    if s[0] < 0 and abs(s[0]) > 0.3:
        s = -s

    def cast(u, v):
        w = f * math.cos(u) + s * math.sin(u)
        return a + t * v + w * longe, -w

    return cast


def arredonda(contorno, r):
    return Polygon(contorno).buffer(-r, join_style=1).buffer(2 * r, join_style=1).buffer(-r, join_style=1)


def espelho(pontos_):
    """Completa um contorno simétrico dado só de um lado (u ≥ 0), de cima para baixo."""
    p = [tuple(q) for q in pontos_]
    return p + [(-u, v) for u, v in reversed(p) if abs(u) > 1e-6]


def placa(alvo, projeta, contorno, off=0.02, esp=0.014, bojo=0.0, crista=None, borda=0.0, passo=0.016, escala=(1, 1), alisa_=6, quina=0.3):
    """
    Placa com espessura sobre uma superfície. `contorno`: polígono (u, v). `bojo` levanta o meio; `crista(u, v)` soma
    relevo; `borda` faz um rolo na beira. `escala` corrige u e v quando a unidade não é medida (radianos).
    Devolve [placa] ou [placa, borda].
    """
    poly = contorno if isinstance(contorno, Polygon) else Polygon(contorno).buffer(0)
    real = Polygon([(x * escala[0], y * escala[1]) for x, y in poly.exterior.coords])
    ring = real.exterior
    n = max(int(ring.length / passo), 12)
    corners = [ring.project(Point(c)) for c in ring.coords[:-1]]
    ds = sorted(set(np.round(np.r_[np.linspace(0, ring.length, n, endpoint=False), corners], 5)))
    ds = [d for i, d in enumerate(ds) if i == 0 or d - ds[i - 1] > passo * 0.25]
    edge = np.array([ring.interpolate(d).coords[0] for d in ds])
    x0, y0, x1, y1 = real.bounds
    inner = real.buffer(-passo * 0.55)
    chan = np.array([p for p in (real.buffer(-passo * quina).exterior.interpolate(k, normalized=True).coords[0] for k in np.linspace(0, 1, n, endpoint=False))]) if quina and not real.buffer(-passo * quina).is_empty and real.buffer(-passo * quina).geom_type == "Polygon" else np.zeros((0, 2))
    grid = [(x + (passo / 2 if j % 2 else 0), y) for j, y in enumerate(np.arange(y0, y1, passo * 0.87)) for x in np.arange(x0, x1, passo)]
    grid = np.array([g for g in grid if inner.contains(Point(g))] or [real.representative_point().coords[0]])
    spots = np.r_[edge, chan, grid]
    tri = [t for t in Delaunay(spots).simplices if real.buffer(1e-6).contains(Point(spots[t].mean(0)))]
    m = len(edge)
    co, no, lost = np.zeros((len(spots), 3)), np.zeros((len(spots), 3)), []
    for i, (x, y) in enumerate(spots):
        at, way = projeta(x / escala[0], y / escala[1])
        p, q = alvo.raio(at, way)
        if p is None:
            lost.append(i)
        else:
            co[i], no[i] = p, q if q @ way < 0 else -q
    if lost:
        good = np.setdiff1d(np.arange(len(spots)), lost)
        if not len(good):
            return []
        k = good[cKDTree(spots[good]).query(spots[lost])[1]]
        co[lost], no[lost] = co[k], no[k]
    I = np.concatenate([[(a, b), (b, a), (b, c), (c, b), (a, c), (c, a)] for a, b, c in tri])
    conta = np.bincount(I[:, 0], minlength=len(spots))[:, None]

    def media(x):
        out = np.zeros_like(x)
        np.add.at(out, I[:, 0], x[I[:, 1]])
        return out / np.maximum(conta, 1)

    for _ in range(alisa_):
        co[m:] = ((co + media(co)) / 2)[m:]
        no = no + media(no)
        no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-9
    deep = np.array([ring.distance(Point(s)) for s in spots])
    away = off + bojo * np.sqrt(np.clip(1 - (1 - deep / max(deep.max(), 1e-6)) ** 2, 0, 1))
    if quina:  # a beira cai um pouco: a luz pega a quina
        away -= esp * 0.45 * np.clip(1 - deep / (passo * quina + 1e-9), 0, 1)
    if crista:
        away = away + np.array([crista(x / escala[0], y / escala[1]) for x, y in spots])
    top = co + no * away[:, None]
    low = co + no * (off - esp)
    k = len(top)
    faces = []
    for a, b, c in tri:
        t = (a, c, b) if np.cross(top[b] - top[a], top[c] - top[a]) @ no[a] < 0 else (a, b, c)
        faces.append(t)
    # só a frente e a beira: o avesso não aparece
    faces += [(i, (i + 1) % m, (i + 1) % m + k, i + k) for i in range(m)]
    obj = objeto(np.r_[top, low[:m]], faces, "placa")
    edita(obj, lambda bm: bmesh.ops.recalc_face_normals(bm, faces=bm.faces))
    meio = normais(obj)[m:k] if k > m else normais(obj)[:m]
    if (meio * (no[m:k] if k > m else no[:m])).sum() < 0:
        edita(obj, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    out = [obj]
    if borda:
        out.append(tubo(top[:m] - no[:m] * esp * 0.2, borda, 8, volta=True))
    return out


# ---------------------------------------------------------------- cortes de costureira
def marca(obj, f, perto=0.004):
    """Faz a malha passar exatamente pela linha onde `f(p)` = 0. `f` recebe (n, 3) e devolve (n,)."""

    def faz(bm):
        bm.verts.ensure_lookup_table()
        co = np.array([v.co[:] for v in bm.verts])
        val = np.asarray(f(co), float)
        zero = []
        for v, x in zip(bm.verts, val):
            if abs(x) < perto * 0.2:
                val[v.index] = 0
                zero.append(v)
        for e in bm.edges[:]:
            a, b = e.verts
            va, vb = val[a.index], val[b.index]
            if va * vb < 0:
                _, nv = bmesh.utils.edge_split(e, a, float(va / (va - vb)))
                zero.append(nv)
        if zero:
            bmesh.ops.connect_verts(bm, verts=list(set(zero)), check_degenerate=False)

    return edita(obj, faz)


def recorta(obj, f, avesso=False):
    """Tira tudo onde `f(p)` > 0, com corte liso na linha exata."""
    marca(obj, f)

    def faz(bm):
        meio = np.array([q.calc_center_median()[:] for q in bm.faces])
        val = np.asarray(f(meio), float) * (-1 if avesso else 1)
        bmesh.ops.delete(bm, geom=[q for q, x in zip(bm.faces, val) if x > 0], context="FACES")

    return edita(obj, faz)


def reparte(obj, f):
    """Dois objetos: onde `f` ≤ 0 e onde `f` > 0, com a emenda na linha exata."""
    marca(obj, f)
    outro = copia(obj)
    for o, s in ((obj, 1), (outro, -1)):

        def faz(bm, s=s):
            meio = np.array([q.calc_center_median()[:] for q in bm.faces])
            val = np.asarray(f(meio), float) * s
            bmesh.ops.delete(bm, geom=[q for q, x in zip(bm.faces, val) if x > 0], context="FACES")

        edita(o, faz)
    return obj, outro


def aneis(linhas, fecha=False):
    """Superfície que liga anéis de mesmo número de pontos, de um para o outro."""
    n, m = len(linhas[0]), len(linhas)
    faces = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(m - 1) for k in range(n)]
    if fecha:
        faces.append(tuple(range((m - 1) * n, m * n)))
    return objeto(np.concatenate(linhas), faces, "aneis")


def na_grade(Q, val):
    """Leva um valor dos pontos de uma grade para qualquer ponto do pano, sem degrau."""
    t, val = cKDTree(np.asarray(Q).reshape(-1, 3)), np.asarray(val, float).ravel()

    def f(p):
        d, k = t.query(p, 4)
        w = 1 / (d + 1e-5) ** 2
        return (val[k] * w).sum(1) / w.sum(1)

    return f


def folha_de(linhas):
    """Superfície aberta que liga linhas de mesmo número de pontos."""
    n, m = len(linhas[0]), len(linhas)
    return objeto(np.concatenate(linhas), [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for i in range(m - 1) for k in range(n - 1)], "folha")


def virada(obj, para_fora_de=None):
    """Garante que a face olha para fora do ponto (ou do eixo do corpo)."""
    c = np.array([0, 0.02, 0]) if para_fora_de is None else np.asarray(para_fora_de, float)
    co, no = pontos(obj), normais(obj)
    d = co - c
    if para_fora_de is None:
        d[:, 2] = 0
    if (d * no).sum() < 0:
        edita(obj, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    return obj


def anel(linha, n=64, fase=(0, -1, 0)):
    """O anel com `n` pontos iguais, começando pela frente e indo para a esquerda dele."""
    p = np.asarray(linha, float)
    if np.linalg.norm(p[0] - p[-1]) < 1e-6:
        p = p[:-1]
    p = refaz(np.r_[p, p[:1]], n + 1)[:-1]
    c = p.mean(0)
    k = int(np.argmax((p - c) @ np.asarray(fase, float)))
    p = np.roll(p, -k, 0)
    if p[n // 4][0] < p[3 * n // 4][0]:
        p = np.r_[p[:1], p[1:][::-1]]
    return p
