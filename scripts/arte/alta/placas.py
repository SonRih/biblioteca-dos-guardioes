"""Peças recortadas: um contorno desenhado em 2D, assentado sobre uma superfície, com espessura e borda."""

from scipy.spatial import Delaunay
from shapely.geometry import LineString, Point, Polygon

from oficina import *  # noqa: F403


class Alvo:
    """Uma superfície que recebe peças."""

    def __init__(self, obj):
        co = pontos(obj)
        self.tree = BVHTree.FromPolygons([tuple(p) for p in co], [tuple(p.vertices) for p in obj.data.polygons])

    def raio(self, at, way):
        hit = self.tree.ray_cast(Vector(at), Vector(way), 3)
        return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (None, None)


def liso_corpo(mask, off=0.0, alisa=30, levels=1):
    """O corpo sem músculo marcado: base das placas."""
    return casca(mask, off, "molde", levels, alisa=alisa)


def plano(x=0.0, z=0.0, frente=True):
    """Projeta de frente (ou de costas): u para a esquerda dela, v para cima."""
    s = -1 if frente else 1
    return lambda u, v: (np.array([x + u, s * 1.5, z + v]), np.array([0, -s, 0]))


def volta(a, b, giro=0.0, frente=(0, -1, 0), longe=0.9):
    """Projeta em volta do eixo a→b: u em radianos (0 é `frente`), v em medida a partir de `a`."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = (b - a) / np.linalg.norm(b - a)
    f = np.asarray(frente, float)
    f = f - t * (f @ t)
    f /= np.linalg.norm(f)
    s = np.cross(f, t)

    def cast(u, v):
        w = f * math.cos(u + giro) + s * math.sin(u + giro)
        c = a + t * v
        return c + w * longe, -w

    return cast


def arredonda(contorno, r):
    return Polygon(contorno).buffer(-r, join_style=1).buffer(2 * r, join_style=1).buffer(-r, join_style=1)


def placa(alvo, projeta, contorno, off=0.02, esp=0.012, bojo=0.0, crista=None, borda=0.0, passo=0.016, escala=(1, 1), alisa=6, fio=None):
    """
    `contorno`: polígono (u, v). `bojo` levanta o meio; `crista(u, v)` soma relevo. Devolve [placa, borda].
    `escala` corrige u e v quando a unidade não é medida (radianos).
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
    grid = [(x + (passo / 2 if j % 2 else 0), y) for j, y in enumerate(np.arange(y0, y1, passo * 0.87)) for x in np.arange(x0, x1, passo)]
    grid = np.array([g for g in grid if inner.contains(Point(g))] or [real.representative_point().coords[0]])
    spots = np.r_[edge, grid]
    tri = Delaunay(spots).simplices
    tri = [t for t in tri if real.buffer(1e-6).contains(Point(spots[t].mean(0)))]
    m = len(edge)
    co, no = np.zeros((len(spots), 3)), np.zeros((len(spots), 3))
    lost = []
    for i, (x, y) in enumerate(spots):
        at, way = projeta(x / escala[0], y / escala[1])
        p, q = alvo.raio(at, way)
        if p is None:
            lost.append(i)
        else:
            co[i], no[i] = p, q if q @ way < 0 else -q
    if lost:
        good = [i for i in range(len(spots)) if i not in set(lost)]
        tree = cKDTree(spots[good])
        for i in lost:
            k = good[tree.query(spots[i])[1]]
            co[i], no[i] = co[k], no[k]
    near = [set() for _ in spots]
    for a, b, c in tri:
        near[a] |= {b, c}
        near[b] |= {a, c}
        near[c] |= {a, b}
    for _ in range(alisa):
        co[m:] = [(co[i] + np.mean(co[list(near[i])], 0)) / 2 if near[i] else co[i] for i in range(m, len(co))]
        no = np.array([no[i] + np.mean(no[list(near[i])], 0) if near[i] else no[i] for i in range(len(no))])
        no /= np.linalg.norm(no, axis=1, keepdims=True)
    deep = np.array([ring.distance(Point(s)) for s in spots])
    big = max(deep.max(), 1e-6)
    away = off + bojo * np.sqrt(np.clip(1 - (1 - deep / big) ** 2, 0, 1))
    if crista:
        away = away + np.array([crista(x / escala[0], y / escala[1]) for x, y in spots])
    top = co + no * away[:, None]
    low = top - no * esp
    faces = []
    for t in tri:
        a, b, c = t
        if np.cross(top[b] - top[a], top[c] - top[a]) @ no[a] < 0:
            t = (a, c, b)
        faces += [tuple(t), tuple(k + len(top) for k in t[::-1])]
    sign = 1 if faces and _gira(faces[0], m) else -1
    k = len(top)
    for i in range(m):
        j = (i + 1) % m
        quad = (i, j, j + k, i + k)
        faces.append(quad if sign < 0 else quad[::-1])
    obj = objeto(np.r_[top, low], faces, "placa")
    _para_fora(obj)
    out = [obj]
    if borda:
        line = np.r_[top[:m] - no[:m] * esp * 0.35, [top[0] - no[0] * esp * 0.35]]
        out.append(tubo(line, borda, 8, "borda", cap=False))
    for path in fio or ():  # frisos dentro da placa
        path = curva(path, 24) if len(path) > 2 else np.linspace(path[0], path[1], 14)
        pts = cKDTree(spots).query(np.array(path) * escala, 3)
        w = 1 / (pts[0] + 1e-4)
        w /= w.sum(1, keepdims=True)
        at = (top[pts[1]] * w[..., None]).sum(1)
        out.append(tubo(at, np.sin(np.linspace(0.25, math.pi - 0.25, len(at))) * (borda or 0.006) * 0.8, 6, "friso"))
    return out


def _gira(face, m):
    return True


def _para_fora(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    quina(obj)


def quina(obj, graus=38):
    """Lisa nas curvas e viva nas dobras."""
    liso(obj)
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(graus))
    if obj.modifiers:
        aplica_quina(obj)


def aplica_quina(obj):
    dep = bpy.context.evaluated_depsgraph_get()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(dep))
    obj.modifiers.clear()
    obj.data = data


def caixa(at, size, giro=np.eye(3), chanfro=0.006, name="caixa"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector(np.asarray(at) + giro @ (np.array(v.co[:]) * size))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=chanfro, segments=2, affect="EDGES")
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    quina(obj)
    return obj


def punho(loop, way, alto=0.07, aperta=0.90, esp=0.020, gomos=46):
    """Punho de malha canelada, a partir da beira do pano."""
    loop = loop[:-1] if np.linalg.norm(loop[0] - loop[-1]) < 1e-6 else loop
    c = loop.mean(0)
    way = np.asarray(way, float) / np.linalg.norm(way)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[loop, loop[:1]], axis=0), axis=1))]
    n = gomos * 4
    at = np.linspace(0, d[-1], n, endpoint=False)
    ring = np.c_[[np.interp(at, d, np.r_[loop, loop[:1]][:, k]) for k in range(3)]].T
    for _ in range(12):
        ring = (np.roll(ring, 1, 0) + 2 * ring + np.roll(ring, -1, 0)) / 4
    ring -= way * ((ring - c) @ way)[:, None] * 0.7
    prof = [(-0.10, 0.99, 0.0), (0.06, 0.985, 0.8), (0.3, 0.94, 1.0), (0.7, 0.92, 1.0), (0.94, 0.93, 0.8), (1.0, 0.915, 0.2), (0.96, 0.86, 0.0)]
    verts, faces = [], []
    rib = np.cos(np.arange(n) * math.pi / 2)
    for t, k, fat in prof:
        k = 1 - (1 - k) * (1 - aperta) / 0.10
        out = ring - c
        out /= np.linalg.norm(out, axis=1, keepdims=True)
        verts += list(c + (ring - c) * k + out * (esp * 0.5 * fat + rib[:, None] * 0.0035 * fat) + way * alto * t)
    for i in range(len(prof) - 1):
        for q in range(n):
            faces.append((i * n + q, i * n + (q + 1) % n, (i + 1) * n + (q + 1) % n, (i + 1) * n + q))
    obj = objeto(verts, faces, "punho")
    uv_grade(obj, n, [alto * i / 6 for i in range(len(prof))], d[-1])
    _para_fora(obj)
    return obj


def costura(line, passo=0.020, r=0.0022):
    """Pontos de linha ao longo de um caminho."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    out = []
    for a in np.arange(0, d[-1] - passo, passo):
        p = np.array([[np.interp(a + passo * f, d, line[:, k]) for k in range(3)] for f in (0, 0.3, 0.6)])
        out.append(tubo(p, [r * 0.6, r, r * 0.6], 5, "ponto"))
    return junta(out, "costura") if out else None


# ---------------------------------------------------------------------------
# Calçado
# ---------------------------------------------------------------------------

_S = (0, 0.02, 0.05, 0.16, 0.34, 0.55, 0.74, 0.88, 0.96, 1.0)
_FORA = (0.06, 0.40, 0.62, 0.80, 0.82, 0.96, 1.04, 0.90, 0.62, 0.20)
_DENTRO = (0.06, 0.38, 0.60, 0.74, 0.66, 0.74, 0.92, 0.86, 0.62, 0.20)


class Pe:
    """Um pé calçado: `s` vai do calcanhar (0) ao bico (1)."""

    def __init__(self, lado, folga=0.035, largura=0.118):
        self.lado = lado
        spots = B.verts[(B.foot > 0.6) & (B.side == lado)]
        a = math.radians(9) * lado
        self.frente = np.array([math.sin(a), -math.cos(a), 0])
        self.fora = np.array([math.cos(a), math.sin(a), 0]) * lado
        self.meio = np.r_[spots[:, :2].mean(0), 0]
        k = (spots - self.meio) @ self.frente
        self.a, self.b = k.min() - folga, k.max() + folga
        self.l = largura
        c = (spots - self.meio) @ self.fora
        self.c = (c.min() + c.max()) / 2

    def planta(self, s, w):
        """`w` de -1 (dentro) a 1 (fora), no chão."""
        h = np.interp(s, _S, _FORA if w > 0 else _DENTRO) * self.l
        return self.meio + self.frente * (self.a + (self.b - self.a) * s) + self.fora * (self.c + w * h)

    def forma(self, topo, base=0.05, cheio=0.62, rows=44, cols=33, s0=0.0, s1=1.0, t0=0.0, t1=1.0, off=0.0):
        """O cabedal; `topo` é [(s, altura)…]. Recortes por `s` e por volta `t` (0 dentro, 0.5 em cima, 1 fora)."""
        verts, faces = [], []
        for i in range(rows):
            s = s0 + (s1 - s0) * (0.5 - 0.5 * math.cos(math.pi * i / (rows - 1)))
            e = 1 - (1 - np.clip(s, 0, 1)) ** 1.0
            high = np.interp(s, [a for a, _ in topo], [b for _, b in topo])
            for k in range(cols):
                a = math.pi * (1 - (t0 + (t1 - t0) * k / (cols - 1)))
                c, q = math.cos(a), math.sin(a)
                w = -math.copysign(abs(c) ** cheio, c) * -1
                p = self.planta(e, w) if abs(w) > 1e-6 else self.planta(e, 1e-6)
                verts.append(p + [0, 0, base + (high - base) * abs(q) ** cheio])
        for i in range(rows - 1):
            for k in range(cols - 1):
                faces.append((i * cols + k, i * cols + k + 1, (i + 1) * cols + k + 1, (i + 1) * cols + k))
        for i, turn in ((0, 1), (rows - 1, -1)):  # fecha calcanhar e bico
            faces.append(tuple(range(i * cols, (i + 1) * cols))[::turn])
        obj = objeto(verts, faces if t0 == 0 and t1 == 1 and s0 == 0 and s1 == 1 else faces[:-2] + faces[-1:] if s1 >= 1 else faces[:-2], "cabedal")
        if off:
            _para_fora(obj)
            no = normais(obj)
            out = np.mean(no[:, 2]) > 0 or np.mean((no * (pontos(obj) - pontos(obj).mean(0))).sum(1)) > 0
            move(obj, pontos(obj) + no * off * (1 if out else -1))
        return obj

    def sola(self, z0, z1, sobra=1.0, bico=0.0, chanfro=0.007, dentes=0):
        """Uma camada de sola entre duas alturas; `bico` levanta a ponta."""
        ss = 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, 34))
        out = [self.planta(s, 1) for s in ss] + [self.planta(s, -1) for s in ss[::-1][1:-1]]
        out = np.array(out)
        c = out.mean(0)
        way = out - c
        ring = out + way / np.linalg.norm(way, axis=1, keepdims=True) * (sobra - 1) * self.l
        up = lambda p: bico * np.clip(((p - self.meio) @ self.frente - self.a) / (self.b - self.a) * 3.2 - 2.2, 0, 1) ** 2  # noqa: E731
        lift = np.array([up(p) for p in ring])
        zig = 0.004 * np.sign(np.sin(np.arange(len(ring)) * math.pi / 1.5)) if dentes else np.zeros(len(ring))
        layers = [(z0, chanfro), (z0 + chanfro, 0), (z1 - chanfro, 0), (z1, chanfro)]
        verts, faces, n = [], [], len(ring)
        for i, (z, cut) in enumerate(layers):
            k = way / np.linalg.norm(way, axis=1, keepdims=True) * (np.full(n, -cut) + (zig if i < 2 else 0))[:, None]
            r = ring + k
            verts += list(np.c_[r[:, :2], z + lift])
        for i in range(len(layers) - 1):
            for q in range(n):
                faces.append((i * n + q, i * n + (q + 1) % n, (i + 1) * n + (q + 1) % n, (i + 1) * n + q))
        faces += [tuple(range(n))[::-1], tuple(range(3 * n, 4 * n))]
        obj = objeto(verts, faces, "sola")
        _para_fora(obj)
        return obj
