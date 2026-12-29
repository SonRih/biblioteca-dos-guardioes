"""O corpo, a cabeça e os panos do estilo figura de anime (ADR-117).

O corpo é a malha CC0 (domínio público) do MakeHuman, já reduzida em `dados/corpo.npz`: pontos, faces,
esqueleto e pesos. Rosto, cabelo, roupas e acessórios são nossos, feitos por código.

As peças antigas foram desenhadas em volta de um boneco de duas cabeças de altura. `assenta` leva cada
uma para o corpo novo: o que era miúdo vai inteiro, e o que era grande se molda à superfície.
"""

import math
from pathlib import Path

import numpy as np

import base
from base import *  # noqa: F403
from base import _add, _smooth
from mathutils import noise

ALTURA = 1.76  # da malha, em metros, para a cena
SOLA = 0.035
DADOS = np.load(Path(__file__).parent / "dados/corpo.npz")
OSSOS = [str(b) for b in DADOS["bones"]]
OSSO = {b: i for i, b in enumerate(OSSOS)}
ORDEM = []  # cada osso depois do pai dele
while len(ORDEM) < len(OSSOS):
    ORDEM += [i for i, p in enumerate(DADOS["parent"]) if i not in ORDEM and (p < 0 or p in ORDEM)]
H = 0.268 * ALTURA  # do queixo ao alto da cabeça


# ---------------------------------------------------------------------------
# Corpo e poses
# ---------------------------------------------------------------------------


def turn_to(a, b):
    """A menor rotação que leva a direção `a` a `b`."""
    a, b = np.array(a, float), np.array(b, float)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -0.9999:
        return np.diag([-1.0, -1.0, 1.0])
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def turn_about(axis, degrees):
    return np.array(Matrix.Rotation(math.radians(degrees), 3, Vector(axis)))


def frame(forward, up):
    f = np.array(forward, float) / np.linalg.norm(forward)
    u = np.array(up, float) - f * (np.array(up, float) @ f)
    u /= np.linalg.norm(u)
    return np.stack([f, u, np.cross(f, u)], 1)


def two_bones(start, target, first, second, hint):
    """O cotovelo de um braço que alcança `target`, dobrado para o lado de `hint`."""
    start, target = np.array(start), np.array(target)
    way = target - start
    size = min(np.linalg.norm(way), (first + second) * 0.995)
    way = way / np.linalg.norm(way)
    along = (first**2 - second**2 + size**2) / (2 * size)
    out = math.sqrt(max(first**2 - along**2, 0))
    side = np.array(hint, float) - way * (np.array(hint, float) @ way)
    return start + way * along + side / np.linalg.norm(side) * out, start + way * size


class Pose:
    """O corpo numa pose: pontos, juntas e a superfície em volta de cada parte."""

    def __init__(self, name, fist=True, corpo=""):
        s, self.name = ALTURA, name  # `corpo`: "" é o neutro, onde as peças são modeladas; "_m" e "_f", os do app
        self.rest = DADOS["verts" + corpo].astype(float) * s
        head, tail = DADOS["head" + corpo].astype(float) * s, DADOS["tail" + corpo].astype(float) * s
        self.seated = name in ("esq", "dir")
        world = {}
        j = lambda b: head[OSSO[b]]  # noqa: E731
        d = lambda b: tail[OSSO[b]] - head[OSSO[b]]  # noqa: E731
        self.target = {}
        inner = 1 if name == "esq" else -1
        for tag, side in (("L", 1), ("R", -1)):
            shoulder = j(f"upperarm01.{tag}")
            upper = np.linalg.norm(j(f"lowerarm01.{tag}") - shoulder)
            lower = np.linalg.norm(j(f"wrist.{tag}") - j(f"lowerarm01.{tag}"))
            drop = np.array([-side * 0.012, 0, -0.03])
            if self.seated:
                goal, hint = ((side * 0.80, -0.44, 2.21), (side * 0.3, 0.1, -1)) if side == inner else ((side * 0.17, -0.60, 1.83), (side, 0.3, -0.5))
            elif side == -1:
                goal, hint = (-0.52, -0.48, 1.76), (-1, 0.55, -0.7)
            elif name == "vitoria":
                goal, hint = (0.72, -0.2, 2.92), (1, -0.1, -0.35)
            else:
                goal, hint = (0.46, -0.42, 1.66), (1, 0.6, -0.5)
            elbow, wrist = two_bones(shoulder + drop, goal, upper, lower, hint)
            world[f"upperarm01.{tag}"] = turn_to(j(f"lowerarm01.{tag}") - shoulder, elbow - shoulder - drop)
            world[f"lowerarm01.{tag}"] = turn_to(j(f"wrist.{tag}") - j(f"lowerarm01.{tag}"), wrist - elbow)
            # A mão: os dedos seguem o antebraço, e o polegar fica para cima, para segurar um cabo em pé.
            finger = j(f"finger3-1.{tag}") - j(f"wrist.{tag}")
            across = j(f"finger2-1.{tag}") - j(f"finger5-1.{tag}")
            fore = wrist - elbow
            reach = fore / np.linalg.norm(fore) + np.array([0, -0.55, 0.0]) + (np.array([-side * 0.25, 0, 0]) if not self.seated else 0)
            up = (0, 0.15, 1) if not (name == "vitoria" and side == 1) else (-side * 1.0, -0.2, 0.25)
            if name == "vitoria" and side == 1:
                reach = np.array([0.05, -0.25, 1.0])
            world[f"wrist.{tag}"] = frame(reach, up) @ frame(finger, across).T
            full = world[f"wrist.{tag}"] @ world[f"lowerarm01.{tag}"].T
            axis, angle = Matrix(full.tolist()).to_quaternion().to_axis_angle()
            world[f"lowerarm02.{tag}"] = np.array(Matrix.Rotation(angle * 0.5, 3, axis)) @ world[f"lowerarm01.{tag}"]
            if fist:
                knuckle = np.cross(across, finger)
                knuckle /= np.linalg.norm(knuckle)
                palm = knuckle if (j(f"finger1-3.{tag}") - j(f"wrist.{tag}")) @ knuckle > 0 else -knuckle
                bend = np.cross(finger, palm)
                for f in range(2, 6):
                    total = 0
                    for k, a in enumerate((72, 88, 58), 1):
                        total += a
                        world[f"finger{f}-{k}.{tag}"] = world[f"wrist.{tag}"] @ turn_about(bend, total)
                total = 0
                for k, a in enumerate((10, 34, 40), 1):
                    total += a
                    world[f"finger1-{k}.{tag}"] = world[f"wrist.{tag}"] @ turn_about(np.cross(d(f"finger1-1.{tag}"), palm * 0.9 - across / np.linalg.norm(across) * 0.75), total)
            hip, knee, foot = j(f"upperleg01.{tag}"), j(f"lowerleg01.{tag}"), j(f"foot.{tag}")
            if self.seated:
                world[f"upperleg01.{tag}"] = turn_to(knee - hip, (side * 0.16, -1, 0.0))
                world[f"lowerleg01.{tag}"] = turn_to(foot - knee, (side * 0.02, -0.16, -1))
                world[f"foot.{tag}"] = np.eye(3)
            else:
                lean = 0.062 if side == 1 else 0.012
                world[f"upperleg01.{tag}"] = turn_to(knee - hip, (side * lean, -0.05 if side == -1 else -0.02, -1))
                world[f"lowerleg01.{tag}"] = turn_to(foot - knee, (side * lean * 0.9, 0.05, -1))
                world[f"foot.{tag}"] = turn_about((0, 0, 1), side * 9)
        moved, spin = {}, {}
        for i in ORDEM:
            bone, p = OSSOS[i], DADOS["parent"][i]
            up_ = OSSOS[p] if p >= 0 else None
            spin[bone] = world.get(bone, spin[up_] if up_ else np.eye(3))
            moved[bone] = head[i] if up_ is None else moved[up_] + spin[up_] @ (head[i] - head[p])
        mats = np.array([np.c_[spin[b], moved[b] - spin[b] @ head[i]] for i, b in enumerate(OSSOS)])
        w, k = DADOS["ww"].astype(float), DADOS["wi"]
        blend = (mats[k] * w[..., None, None]).sum(1)
        self.verts = np.einsum("nij,nj->ni", blend[..., :3], self.rest) + blend[..., 3]
        self.lift = SOLA - self.verts[:, 2].min()
        self.verts[:, 2] += self.lift
        self.j = {b: moved[b] + [0, 0, self.lift] for b in OSSOS}
        self.end = {b: moved[b] + spin[b] @ d(b) + [0, 0, self.lift] for b in OSSOS}
        self.spin = spin
        share = lambda *names: (w * np.isin(k, [i for i, b in enumerate(OSSOS) if b.startswith(names)])).sum(1)  # noqa: E731
        self.arm = share("upperarm", "lowerarm", "wrist", "metacarpal", "finger")
        self.hand = share("wrist", "metacarpal", "finger")
        self.leg = share("upperleg", "lowerleg", "foot", "toe")
        self.shin = share("lowerleg", "foot", "toe")
        self.foot = share("foot", "toe")
        self.fore = share("lowerarm")
        self.neck = share("neck", "head")
        self.side = np.sign(self.rest[:, 0])
        self.trunk = self.arm < 0.5
        if self.seated:
            self.trunk &= self.leg < 0.6
        self.palm = {side: self.grip(tag) for tag, side in (("L", 1), ("R", -1))}
        self._hulls = {}
        c, h_ = self.j["neck03"], self.j["head"]
        self.chin = np.array([0, h_[1] + 0.045, c[2] - 0.085])

    def grip(self, tag):
        """O meio do cabo que a mão fechada segura."""
        knuckles = np.mean([self.j[f"finger{f}-2.{tag}"] for f in (2, 3, 4, 5)], 0)
        tips = np.mean([self.end[f"finger{f}-3.{tag}"] for f in (2, 3, 4, 5)], 0)
        return (knuckles + tips) / 2

    def hull(self, mask, z, band=0.035, n=120, center=(0, 0)):
        """Raio da silhueta, sem reentrâncias, em cada direção; 0 é a frente e cresce para a direita."""
        key = (mask, round(z, 3), band, center)
        if key in self._hulls:
            return self._hulls[key]
        chosen = {"tronco": self.trunk, "quadril": self.arm < 0.5, "pescoco": self.neck > 0.3, "perna1": (self.leg > 0.5) & (self.side > 0), "perna-1": (self.leg > 0.5) & (self.side < 0)}[mask]
        spots = self.verts[chosen]
        size = band
        near = spots[np.abs(spots[:, 2] - z) < size]
        while len(near) < 14 and size < 1.2:
            size *= 1.5
            near = spots[np.abs(spots[:, 2] - z) < size]
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        ways = np.c_[np.sin(a), -np.cos(a)]
        far = ((near[:, :2] - center) @ ways.T).max(0)
        c = np.cos(a[:, None] - a[None])
        r = np.where(c > 0.12, far[None] / np.maximum(c, 0.12), 99).min(1)
        for _ in range(2):
            r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
        self._hulls[key] = np.maximum(r, 0.01)
        return self._hulls[key]

    def radius(self, mask, z, angle, center=(0, 0)):
        """O mesmo raio, entre duas alturas vizinhas, para o pano não ter degraus."""
        low = math.floor(z / 0.04) * 0.04
        t = (z - low) / 0.04
        r = self.hull(mask, low, center=center) * (1 - t) + self.hull(mask, low + 0.04, center=center) * t
        turn = np.linspace(0, 2 * math.pi, len(r) + 1)
        return np.interp(np.mod(angle, 2 * math.pi), turn, np.r_[r, r[0]])


_POSES = {}
AGORA = "pe"


def pose(name=None):
    name = name or AGORA
    if name not in _POSES:
        _POSES[name] = Pose(name)
    return _POSES[name]


def nova(obj):
    """Já nasceu no corpo novo: não passa por `assenta`."""
    obj["novo"] = 1
    return obj


def mesh(verts, faces, material, name="pano", sub=0, thick=0.0, offset=1.0, new=True, colors=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    data.update()
    _smooth(data)
    if colors is not None:
        layer = data.color_attributes.new("cor", "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", np.c_[np.asarray(colors, float), np.ones(len(colors))].astype(np.float32).ravel())
    obj = _add(data, material, name)
    if thick and not base.LIGHT:  # no app o pano é uma folha só, visível dos dois lados
        mod = obj.modifiers.new("e", "SOLIDIFY")
        mod.thickness, mod.offset = thick, offset
    if sub:
        mod = obj.modifiers.new("s", "SUBSURF")
        mod.levels = mod.render_levels = sub
    return nova(obj) if new else obj


def skin_of(mask, material, off=0.0, sub=None, thick=0.0, fold=None, flat=0, body=None, cut=None):
    """Casca da malha do corpo: pele, luva, meia, camisa. `off` afasta da pele; `fold` faz as dobras."""
    b = body or pose()
    faces = [[i for i in f if i >= 0] for f in DADOS["faces"]]
    keep = [f for f in faces if all(mask[i] for i in f)]
    if not keep:
        return None
    use = sorted({i for f in keep for i in f})
    at = {i: k for k, i in enumerate(use)}
    data = bpy.data.meshes.new("casca")
    data.from_pydata([tuple(b.verts[i]) for i in use], [], [[at[i] for i in f] for f in keep])
    bm = bmesh.new()
    bm.from_mesh(data)
    for _ in range(flat):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    ends = [(v, [e.other_vert(v) for e in v.link_edges if e.is_boundary]) for v in bm.verts if v.is_boundary]
    for _ in range(14):  # a barra sai lisa, e não no dente das faces
        moved = [(v, (v.co * 2 + near[0].co + near[1].co) / 4) for v, near in ends if len(near) == 2]
        for v, co in moved:
            v.co = co
    bm.to_mesh(data)
    bm.free()
    _smooth(data)
    obj = _add(data, material, "casca")
    levels = (1 if base.LIGHT else 2) if sub is None else sub
    if base.LIGHT:
        levels = min(levels, 0 if len(keep) > 500 else 1)
    if levels:
        mod = obj.modifiers.new("s", "SUBSURF")
        mod.levels = mod.render_levels = levels
        fine_ = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        obj.modifiers.clear()
        obj.data = data = fine_
        _smooth(data)
    n = len(data.vertices)
    co, no = np.empty(n * 3), np.empty(n * 3)
    data.vertices.foreach_get("co", co)
    data.vertices.foreach_get("normal", no)
    co, no = co.reshape(-1, 3), no.reshape(-1, 3)
    away = np.array([off(p) for p in co]) if callable(off) else np.full(n, float(off))
    if fold:
        away = away + np.array([fold(Vector(p)) for p in co])
    co = co + no * away[:, None]
    data.vertices.foreach_set("co", co.ravel())
    data.update()
    if cut:
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if cut(f.calc_center_median())], context="FACES")
        ends = [(v, [e.other_vert(v) for e in v.link_edges if e.is_boundary]) for v in bm.verts if v.is_boundary]
        for _ in range(12):
            moved = [(v, (v.co * 2 + near[0].co + near[1].co) / 4) for v, near in ends if len(near) == 2]
            for v, co_ in moved:
                v.co = co_
        bm.to_mesh(data)
        bm.free()
    if thick and not base.LIGHT:
        mod = obj.modifiers.new("e", "SOLIDIFY")
        mod.thickness, mod.offset = thick, 1
    return nova(obj)


def crease(across, along, amount, seed=0.0):
    """Dobra de pano: cristas de ruído, esticadas numa direção."""
    return lambda p: amount * (1 - 2 * abs(noise.noise(Vector((p.x * across + seed, p.y * across, p.z * along)))))


def wrap(levels, material, body=None, mask="quadril", opening=0.0, fold=0.0, count=9, seed=0.0, center=(0, 0), trim=None, trim_width=0.007, thick=0.01, hem=None, open_at=0.0, flat=0.82):
    """
    Pano que dá a volta no corpo. `levels` é [(altura, folga)…] de cima para baixo: a folga soma ao raio da
    silhueta naquela altura; se for `("raio", r)`, o raio é absoluto. As pregas crescem até a barra.
    """
    b = body or pose()
    top, low = levels[0][0], levels[-1][0]
    rows = max(3, min(fine(40, 14), int(abs(top - low) / fine(0.035, 0.09)) + 2))
    cols = fine(144, 60)
    zs, offs = [], []
    for i in range(rows):
        z = top + (low - top) * i / (rows - 1)
        zs.append(z)
        for (za, a), (zb, c) in zip(levels, levels[1:]):
            if min(za, zb) - 1e-6 <= z <= max(za, zb) + 1e-6:
                t = (z - za) / (zb - za) if zb != za else 0
                offs.append((a, c, t))
                break
    grid = np.empty((rows, cols + 1))
    angles = np.empty((rows, cols + 1))
    for i, (z, (a, c, t)) in enumerate(zip(zs, offs)):
        gap = opening(z) if callable(opening) else opening
        angles[i] = open_at + gap + (2 * math.pi - 2 * gap) * np.arange(cols + 1) / cols
        near = b.radius(mask, z, angles[i], center)

        def reach(v):
            if isinstance(v, tuple):
                return v[1] * np.sqrt(np.sin(angles[i]) ** 2 + (flat * np.cos(angles[i])) ** 2)
            return near + v

        grid[i] = reach(a) * (1 - t) + reach(c) * t
    for _ in range(3):
        grid = (np.r_[grid[:1], grid[:-1]] + 2 * grid + np.r_[grid[1:], grid[-1:]]) / 4
    verts = []
    for i, z in enumerate(zs):
        t = i / (rows - 1)
        a = angles[i]
        waves = 0.62 * np.sin(a * count + seed + 1.2 * np.sin(a * 2 + seed)) + 0.38 * np.sin(a * count * 1.7 + seed * 2)
        r = grid[i] + fold * t**1.4 * waves
        height = z + (np.array([hem(x) for x in a]) * t**3 if hem else 0)
        verts.append(np.c_[center[0] + np.sin(a) * r, center[1] - np.cos(a) * r, np.broadcast_to(height, a.shape)])
    flat_ = np.concatenate(verts)
    faces = [(i * (cols + 1) + k, (i + 1) * (cols + 1) + k, (i + 1) * (cols + 1) + k + 1, i * (cols + 1) + k + 1) for i in range(rows - 1) for k in range(cols)]
    obj = mesh(flat_, faces, material, sub=fine(1, 0), thick=thick, offset=0)
    if trim:
        bottom = verts[-1]
        if (opening(low) if callable(opening) else opening) > 0.001:
            path = [v[0] for v in verts] + list(bottom[1:-1]) + [v[-1] for v in verts[::-1]]
        else:
            path = list(bottom)
        cord(path, trim_width, trim)
    return obj


def cord(points, radius, material, closed=False):
    """Cordão ou galão já no corpo novo."""
    points = [Vector(p) for p in points]
    if len(points) > fine(400, 60):
        points = points[:: math.ceil(len(points) / fine(400, 60))]
    if closed:
        points.append(points[0])
    return nova(tube(points, radius, material, caps=False, bezier=len(points) < 12))


def on_body(z, x, out=0.0, back=False, mask="quadril"):
    """Ponto na frente (ou nas costas) do corpo novo, nesta altura."""
    b = pose()
    a = 0.0
    for _ in range(6):
        r = float(b.radius(mask, z, a if not back else math.pi - a))
        a = math.asin(max(-0.98, min(0.98, x / r)))
    r = float(b.radius(mask, z, a if not back else math.pi - a)) + out
    return Vector((math.sin(a) * r, (1 if back else -1) * math.cos(a) * r, z))


# ---------------------------------------------------------------------------
# Do boneco antigo para o corpo novo
# ---------------------------------------------------------------------------

_VELHO_RAIO = ((0.0, 0.40), (0.5, 0.42), (0.66, 0.43), (1.2, 0.43), (1.38, 0.38), (1.46, 0.26), (1.55, 0.22), (1.7, 0.22))


def _lerp(table, x):
    return np.interp(x, [a for a, _ in table], [b for _, b in table])


def torso_z(b):
    j = b.j
    hip, waist, chest, neck = j["upperleg01.L"][2], j["spine03"][2] + 0.03, j["spine01"][2] - 0.1, j["neck01"][2]
    if b.seated:
        return ((-0.1, hip - 0.5), (0.45, hip - 0.12), (0.62, hip + 0.02), (0.82, waist), (1.12, chest), (1.32, j["upperarm01.L"][2] + 0.03), (1.46, neck + 0.02), (1.6, neck + 0.09), (2.76, neck + 0.55), (3.6, neck + 1.2))
    return ((-0.1, -0.1), (0.0, 0.0), (0.38, j["lowerleg01.L"][2] - 0.1), (0.52, hip - 0.18), (0.64, hip + 0.02), (0.82, waist), (1.12, chest), (1.32, j["upperarm01.L"][2] + 0.03), (1.46, neck + 0.02), (1.6, neck + 0.09), (2.76, neck + 0.55), (3.6, neck + 1.2))


def height_(b, z):
    return float(_lerp(torso_z(b), z))


def _torso(p, b, k=0.62, flat=None):
    """`flat`: a altura do meio de uma faixa, que mantém a espessura em vez de esticar com a perna."""
    p = np.atleast_2d(p)
    z = _lerp(torso_z(b), p[:, 2]) if flat is None else height_(b, flat) + (p[:, 2] - flat) * 0.8
    a = np.arctan2(p[:, 0], -p[:, 1] / 0.8)
    rho = np.hypot(p[:, 0], p[:, 1] / 0.8)
    old = _lerp(_VELHO_RAIO, p[:, 2])
    out = []
    mask = "tronco" if b.seated else "quadril"
    for zi, ai, ri, oi in zip(z, a, rho, old):
        new = float(b.radius(mask, float(np.clip(zi, 0.12, b.j["neck01"][2] + 0.08)), ai))
        e = ri - oi
        r = new + 0.034 + max(e, -0.004) * k if e > -0.10 else (new + 0.004) * ri / max(oi - 0.10, 0.05)
        out.append((math.sin(ai) * r, -math.cos(ai) * r, zi))
    return np.array(out)


def _along(p, old, new, ro, rn, k=0.6):
    """Acompanha um membro: a mesma fração do caminho, virando junto com ele."""
    old, new = [np.array(o, float) for o in old], [np.array(n, float) for n in new]
    best, spot = 1e9, None
    for i, (a, c) in enumerate(zip(old, old[1:])):
        way = c - a
        t = float((p - a) @ way / (way @ way))
        t_ = min(max(t, 0 if i else -0.3), 1 if i < len(old) - 2 else 1.4)
        gap = p - (a + way * t_)
        if np.linalg.norm(gap) < best:
            best, spot = np.linalg.norm(gap), (i, t_, gap)
    i, t, gap = spot
    way, there = old[i + 1] - old[i], new[i + 1] - new[i]
    size = np.linalg.norm(gap)
    gap = turn_to(way, there) @ gap
    thin = rn[i] + (rn[i + 1] - rn[i]) * min(max(t, 0), 1)
    r = thin + 0.030 + (size - ro) * k if size > ro * 0.8 else thin * size / ro
    return new[i] + there * t + gap / max(size, 1e-6) * r


def old_hands(name):
    """(cotovelo, mão) do boneco antigo, de cada lado: é nessas posições que as peças foram desenhadas."""
    if name in ("pe", "vitoria"):
        right = ((0.86, -0.04, 1.36), (1.0, -0.3, 1.8)) if name == "vitoria" else ((0.8, 0.0, 1.06), (0.56, -0.3, 0.88))
        return {-1: ((-0.76, -0.06, 1.1), (-0.86, -0.35, 1.06)), 1: right}
    inner = 1 if name == "esq" else -1
    return {-inner: ((-inner * 0.66, -0.3, 1.0), (-inner * 0.3, -0.62, 0.98)), inner: ((inner * 0.64, -0.24, 1.12), (inner * 0.86, -0.4, 1.42))}


def _arm(p, b, side):
    tag = "L" if side > 0 else "R"
    elbow, hand = old_hands(b.name)[side]
    old = [(side * 0.38, 0, 1.3), elbow, hand]
    new = [b.j[f"upperarm01.{tag}"], b.j[f"lowerarm01.{tag}"], b.j[f"wrist.{tag}"] * 0.8 + b.palm[side] * 0.2]
    return _along(p, old, new, 0.14, (0.105, 0.082, 0.062))


def _leg(p, b, side):
    tag = "L" if side > 0 else "R"
    old = [(side * 0.2, -0.1, 0.62), (side * 0.27, -0.72, 0.66), (side * 0.28, -0.84, 0.18)] if b.seated else [(side * 0.19, 0, 0.68), (side * 0.24, 0, 0.38), (side * 0.25, 0.0, 0.1)]
    new = [b.j[f"upperleg01.{tag}"], b.j[f"lowerleg01.{tag}"], b.j[f"foot.{tag}"]]
    return _along(p, old, new, 0.18, (0.15, 0.115, 0.095))


def _held(p, b, side):
    hand = np.array(old_hands(b.name)[side][1])
    return b.palm[side] + (p - hand) * 0.8


HEAD_AT = 0.62  # o meio da cabeça antiga, em fração da nova
HEAD_BY = (0.60 * H, 0.70 * H, 0.60 * H)  # chapéus: já com a folga do cabelo


def _head(p, b, wrap_=False):
    d = np.asarray(p, float) - np.array(HEAD)
    c = b.chin
    if wrap_ and d[1] < 0.15:
        a, e, f = HEAD_SIZE
        out = math.sqrt((d[0] / a) ** 2 + (d[1] / e) ** 2 + (d[2] / f) ** 2) - 1
        if out < 0.5:
            near = d / (1 + out)
            x = near[0] * 0.62 * H * (1 - 0.18 * max(0, -near[2] - 0.1) / 0.5)
            t = face_t(near[2])
            y = face_y(x / H, t) * H
            n = np.array([near[0] / a**2, near[1] / e**2, near[2] / f**2])
            n /= np.linalg.norm(n)
            return c + np.array([x, y, t * H]) + n * (0.004 + out * 0.68 * 0.36)
    return c + np.array([d[0] * HEAD_BY[0], d[1] * HEAD_BY[1], HEAD_AT * H + d[2] * HEAD_BY[2]])


def face_t(z):
    """Altura no rosto antigo (do centro da cabeça) para a do novo, em fração: olhos com olhos, boca com boca."""
    return float(np.interp(z, (-0.68, -0.42, -0.3, -0.13, -0.03, 0.2, 0.68), (-0.02, 0.07, 0.133, 0.235, 0.385, 0.54, 1.0)))


FACE = ("olhos", "sobrancelha", "boca", "barba", "marca", "oculos", "mascara", "brinco")


def assenta(objs, slot):
    """Leva para o corpo novo o que foi desenhado em volta do boneco antigo."""
    b = pose()
    todo = [o for o in objs if not o.get("novo") and o.type in ("MESH", "CURVE")]
    if not todo or slot == "mascote":
        return
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    ready = []
    for o in todo:
        data = bpy.data.meshes.new_from_object(o.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
        world = o.matrix_world.copy()
        if world.determinant() < 0:
            data.flip_normals()
        densify(data, world)
        n = len(data.vertices)
        if not n:
            continue
        co = np.empty(n * 3)
        data.vertices.foreach_get("co", co)
        m = np.array(world)
        ready.append((o, data, co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]))
    for o, data, co in ready:
        low, high = co.min(0), co.max(0)
        mid, size = (low + high) / 2, (high - low).max()
        move, k = part_of(slot, mid, low, high, b)
        rho = np.hypot(co[:, 0], co[:, 1] / 0.8) - _lerp(_VELHO_RAIO, co[:, 2])
        if move is torso_move and high[0] - low[0] > 0.9 and rho.min() > 0.06 and o.type == "CURVE":
            move = around_all  # fita ou anel solto em volta do corpo: não estica
        small = 0.1 if slot in FACE else 0.40 if move is torso_move and o.data.name.startswith("bola") and (high - low).min() > 0.12 else 0.2
        if size < small and slot not in ("esquerda", "direita", "controle"):
            co = move(mid) + (co - mid) * k
        elif move is torso_move:
            tall, wide = high[2] - low[2], np.hypot(co[:, 0], co[:, 1] / 0.8).max()
            skirt = o.data.name.startswith("torno") and 0.14 < tall and wide > 0.44 and low[2] < 0.7 and cloth_like(data)
            around_, fall = np.arctan2(co[:, 0], -co[:, 1]), np.clip((min(high[2], 0.84) - co[:, 2]) / max(tall, 0.1), 0, 1)
            co = _torso(co, b, flat=mid[2] if tall < 0.24 and wide > 0.4 else None)
            if skirt:  # saia de pano ganha pregas
                waves = 0.62 * np.sin(around_ * 11 + 0.7) + 0.38 * np.sin(around_ * 18 + 2)
                co[:, :2] *= (1 + 0.075 * fall * waves)[:, None]
        else:
            co = np.array([move(p) for p in co])
        if o.type == "CURVE":
            new = bpy.data.objects.new(o.name, data)
            for link in o.users_collection:
                link.objects.link(new)
            new.parent = o.parent
            for key in o.keys():
                new[key] = o[key]
            objs[objs.index(o)] = new
            bpy.data.objects.remove(o)
            o = new
        else:
            o.modifiers.clear()
            o.data = data
        o.parent = Group.current.root if Group.current else None  # as medidas já são da cena
        o.location, o.rotation_euler, o.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
        data.vertices.foreach_set("co", co.ravel())
        data.update()
        nova(o)


def densify(data, world):
    """Divide as faces compridas, para a peça poder se curvar."""
    limit = fine(0.075, 0.15)
    scale = max(world.to_scale())
    bm = bmesh.new()
    bm.from_mesh(data)
    if bm.edges and max(e.calc_length() for e in bm.edges) * scale > limit * 1.4 and len(bm.verts) < 20000:
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        for _ in range(4):
            long = [e for e in bm.edges if e.calc_length() * scale > limit]
            if not long:
                break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.to_mesh(data)
        data.update()
    bm.free()


def cloth_like(data):
    material = next((m for m in data.materials if m), None)
    if material is None or not material.node_tree:
        return False
    node = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    return bool(node) and node.inputs["Metallic"].default_value < 0.5 and node.inputs["Roughness"].default_value > 0.45


def around_all(p):
    return np.array([p[0] * 0.86, p[1] * 0.86, p[2] * 1.09])


def torso_move(p):
    return _torso(p, pose())[0]


def part_of(slot, mid, low, high, b):
    """Que parte do corpo esta peça acompanha, e quanto ela encolhe quando é miúda."""
    side = 1 if mid[0] > 0 else -1
    if slot == "brinco" and abs(mid[0]) > 0.62:  # do lóbulo antigo para o novo
        old, new = np.array([side * 0.79, -0.06, HEAD.z - 0.2]), at_head((side * 0.392, 0.0, 0.285))
        return (lambda p: new + (p - old) * 0.27), 0.27
    if slot in FACE:
        return (lambda p: _head(p, b, True)), 0.36
    if slot in ("chapeu", "noite"):
        return (lambda p: _head(p, b)), 0.6 * H
    if slot == "controle":  # na mão de fora; a de dentro dá o soquinho
        outer = side if b.name == "pe" else -1 if b.name == "esq" else 1
        return (lambda p: _held(p, b, outer)), 0.8
    if slot in ("esquerda", "direita", "frente"):
        side = 1 if slot == "direita" else -1 if slot == "esquerda" else side
        return (lambda p: _held(p, b, side)), 0.8
    if slot == "solto" or slot == "fase3":
        return (lambda p: np.array([p[0] * 0.95, p[1], p[2] * 1.09])), 0.95
    if (low[1] > 0.22 and (mid[2] > 0.75 or high[2] - low[2] > 0.8)) or (slot == "costas" and mid[1] > 0.3):  # o que vai nas costas não se deforma
        back = float(b.radius("quadril", height_(b, 1.2), math.pi))
        return (lambda p: np.array([p[0] * 0.8, back + (p[1] - 0.34) * 0.8, height_(b, 1.2) + (p[2] - 1.2) * 0.88])), 0.8
    if mid[2] > 1.72:
        return (lambda p: _head(p, b)), 0.6 * H
    elbow, hand = (np.array(v) for v in old_hands(b.name)[side])
    shoulder = np.array([side * 0.38, 0, 1.3])

    def gap(p, a, c):
        t = min(max(float((p - a) @ (c - a) / ((c - a) @ (c - a))), 0), 1)
        return np.linalg.norm(p - a - (c - a) * t)

    to_arm = min(gap(mid, shoulder, elbow), gap(mid, elbow, hand)) - 0.14
    to_trunk = math.hypot(mid[0], mid[1] / 0.8) - float(_lerp(_VELHO_RAIO, mid[2]))
    if slot == "pulso" or (abs(mid[0]) > 0.4 and to_arm < to_trunk - 0.01 and (high[0] - low[0]) < 0.62):
        return (lambda p: _arm(p, b, side)), 0.62
    one_leg = low[0] * high[0] > 0 and (high[0] - low[0]) < 0.5
    if one_leg and (mid[2] < 0.5 or (b.seated and mid[1] < -0.45 and mid[2] < 0.8)):
        return (lambda p: _leg(p, b, side)), 0.62
    return torso_move, 0.62


# ---------------------------------------------------------------------------
# Cabeça
# ---------------------------------------------------------------------------

_T = (0, 0.015, 0.04, 0.08, 0.13, 0.19, 0.26, 0.34, 0.43, 0.53, 0.63, 0.73, 0.82, 0.89, 0.95, 0.985, 1.0)
_W = (0.012, 0.046, 0.086, 0.138, 0.197, 0.250, 0.290, 0.322, 0.350, 0.369, 0.376, 0.364, 0.326, 0.269, 0.190, 0.105, 0.0)
_F = (-0.375, -0.402, -0.417, -0.424, -0.426, -0.427, -0.428, -0.427, -0.421, -0.424, -0.420, -0.398, -0.350, -0.285, -0.195, -0.10, 0.02)
_B = (-0.33, -0.27, -0.19, -0.08, 0.06, 0.20, 0.30, 0.365, 0.41, 0.435, 0.440, 0.425, 0.385, 0.325, 0.235, 0.14, 0.02)


def _soft(table):
    from scipy.interpolate import PchipInterpolator

    return PchipInterpolator(_T, table)


_LINES = {}


def outline(t):
    """Meia largura, frente e costas da cabeça nesta altura (0 no queixo, 1 no alto)."""
    if not _LINES:
        grid = np.linspace(0, 1, 401)
        for name, table in (("w", _W), ("f", _F), ("b", _B)):
            _LINES[name] = _soft(table)(grid)
        _LINES["t"] = grid
    return tuple(np.interp(np.clip(t, 0, 1), _LINES["t"], _LINES[n]) for n in "wfb")


def _relief(x, t):
    bump = lambda a, b, s, r: np.exp(-(((x - a) / s) ** 2 + ((t - b) / r) ** 2))  # noqa: E731
    k = np.interp(t, (0.20, 0.232, 0.262, 0.33, 0.45, 0.50), (0, 1, 0.5, 0.18, 0.05, 0))
    out = 0.044 * k * np.exp(-((x / (0.03 + 0.012 * np.clip((0.26 - t) / 0.05, 0, 1))) ** 2))
    out = out + 0.010 * bump(0, 0.150, 0.05, 0.012) + 0.011 * bump(0, 0.117, 0.032, 0.011) - 0.010 * bump(0, 0.134, 0.045, 0.0065) - 0.006 * bump(0, 0.093, 0.05, 0.012)
    for s in (-1, 1):
        out = out - 0.022 * bump(s * 0.158, 0.395, 0.085, 0.055) + 0.012 * bump(s * 0.225, 0.27, 0.08, 0.06) + 0.007 * bump(s * 0.16, 0.50, 0.10, 0.035)
    return out


def face_y(x, t):
    """A frente do rosto neste ponto, com os relevos, em alturas de cabeça."""
    w, f, b = outline(t)
    mid = f * 0.42 + b * 0.58
    u = np.minimum(np.abs(x) / np.maximum(w, 1e-4), 0.995)
    front = np.power(1 - np.power(u, 2.25), 1 / 2.25)
    return mid - front * (mid - f) - _relief(x, t) * np.sqrt(front)


def around(angle, t, out=0.0):
    """Ponto em volta da cabeça: 0 é a frente, 90 a direita de quem olha. Em alturas de cabeça."""
    w, f, b = (float(v) for v in outline(t))
    a, mid = math.radians(angle), f * 0.42 + b * 0.58
    s, c = math.sin(a), math.cos(a)
    r = (abs(s) ** 2.25 + abs(c) ** 2.25) ** (-1 / 2.25)
    return np.array([s * (r * w + out), mid - c * (r * (mid - f if c > 0 else b - mid) + out), t])


def veil(material, top, low, reach=100, out=0.02, fold=0.0, thick=0.012):
    """Pano ou placa que veste o rosto: de `low(a)` a `top(a)` em alturas de cabeça, até `reach` graus de cada lado."""
    rows, cols = fine(26, 9), fine(90, 32)
    turns = np.linspace(-reach, reach, cols + 1)
    verts = []
    for i in range(rows + 1):
        for a in turns:
            k = i / rows
            t = low(a) + (top(a) - low(a)) * k
            wave = fold * math.sin(k * 15 + abs(a) / 30) * math.cos(math.radians(a)) ** 2 if abs(a) < 90 else 0
            nose = 0.02 * math.exp(-((a / 13) ** 2) - ((t - 0.235) / 0.05) ** 2)
            p = around(a, max(t, 0.07), out + wave + nose)
            verts.append((p[0], p[1], t))
    faces = [(i * (cols + 1) + k, i * (cols + 1) + k + 1, (i + 1) * (cols + 1) + k + 1, (i + 1) * (cols + 1) + k) for i in range(rows) for k in range(cols)]
    return mesh(at_head(np.array(verts)), faces, material, "mascara", sub=fine(1, 0), thick=thick * H, offset=0)


def strap(points, radius, material, out=0.012):
    """Cordão rente à cabeça, por pontos (ângulo, altura)."""
    return nova(tube([tuple(at_head(around(a, t, out))) for a, t in points], radius, material, caps=False))


def at_head(p):
    """De alturas de cabeça para a cena."""
    return pose().chin + np.asarray(p, float) * H


def blush(x, t):
    """Quanto a pele aquece: bochechas, nariz, queixo e orelhas."""
    bump = lambda a, b, s, r: np.exp(-(((x - a) / s) ** 2 + ((t - b) / r) ** 2))  # noqa: E731
    return 0.62 * (bump(0.205, 0.265, 0.085, 0.05) + bump(-0.205, 0.265, 0.085, 0.05)) + 0.3 * bump(0, 0.232, 0.03, 0.025) + 0.22 * bump(0, 0.03, 0.09, 0.03)


def skull(material):
    rows, cols = fine(200, 54), fine(200, 56)
    cut = int(rows * 0.68)
    t = np.r_[np.linspace(0, 0.6, cut), np.linspace(0.6, 1, rows - cut + 1)[1:]]
    a = np.linspace(0, 2 * math.pi, cols, endpoint=False)
    verts, colors = [], []
    for h in t:
        w, f, b = outline(h)
        s, c, mid = np.sin(a), np.cos(a), f * 0.42 + b * 0.58
        r = (np.abs(s) ** 2.25 + np.abs(c) ** 2.25) ** (-1 / 2.25)
        x = w * s * r
        y = mid - c * r * np.where(c > 0, mid - f, b - mid) - _relief(x, h) * np.sqrt(np.clip(c, 0, 1))
        verts.append(np.c_[x, y, np.full(cols, h)])
        warm = np.where(c > 0, blush(x, h), 0)[:, None]
        colors.append(1 - warm * np.array([0.05, 0.34, 0.36]))
    faces = [(i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k) for i in range(len(t) - 1) for k in range(cols)]
    faces.append(tuple(range(cols - 1, -1, -1)))
    return mesh(at_head(np.concatenate(verts)), faces, material, "cabeca", colors=np.concatenate(colors))


def decal(shape, material, order, color=None, step=None):
    """
    Pintura do rosto: um contorno fechado, em alturas de cabeça, colado na pele. `order` empilha as camadas, e
    `color(x, t)` devolve um tom por ponto, para os degradês.
    """
    from scipy.spatial import Delaunay
    from shapely import contains_xy
    from shapely.geometry import MultiPolygon, Polygon

    area = shape if hasattr(shape, "geoms") or hasattr(shape, "exterior") else Polygon(shape).buffer(0)
    step = step or fine(0.0045, 0.013)
    for part in area.geoms if isinstance(area, MultiPolygon) else [area]:
        if part.is_empty or part.area < 1e-6:
            continue
        ring = part.exterior
        count = max(8, int(ring.length / (step * fine(0.6, 0.8))))
        edge = np.array([ring.interpolate(i / count, normalized=True).coords[0] for i in range(count)])
        x0, y0, x1, y1 = part.bounds
        gx, gy = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step))
        inside = np.c_[gx.ravel(), gy.ravel()]
        core = part.buffer(-step * 0.45)
        if not core.is_empty:
            inside = inside[contains_xy(core, inside[:, 0], inside[:, 1])]
            points = np.r_[edge, inside]
        else:
            points = edge
        points = points + np.random.default_rng(1).uniform(-1e-6, 1e-6, points.shape)
        tri = Delaunay(points).simplices
        middle = points[tri].mean(1)
        tri = tri[contains_xy(part.buffer(1e-5), middle[:, 0], middle[:, 1])]
        x, t = points[:, 0], points[:, 1]
        spots = np.c_[x, face_y(x, t) - 0.0022 - 0.0011 * order, t]
        p = spots[tri]
        away = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])[:, 1] > 0  # tem de olhar para a frente
        tri[away] = tri[away][:, ::-1]
        mesh(at_head(spots), tri, material, "pintura", colors=None if color is None else color(x, t))


def bow(points, n=40):
    p, t = np.array(points, float), np.linspace(0, 1, n)[:, None]
    if len(p) == 4:
        return (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t**3 * p[3]
    return (1 - t) ** 2 * p[0] + 2 * (1 - t) * t * p[1] + t * t * p[2]


def ink(points, widths):
    """Contorno de um traço de espessura variável."""
    p = np.array(points, float)
    d = np.gradient(p, axis=0)
    n = np.c_[-d[:, 1], d[:, 0]]
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    w = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(widths)), widths)[:, None]
    return np.r_[p + n * w, (p - n * w)[::-1]]


def painted(P, dye=True, fixed=None):
    """Tinta com degradê: a cor (escolhida, fixa ou branca) vezes o tom de cada ponto."""
    name = f"tinta {'escolhida' if dye and not fixed else fixed or 'branca'}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    node = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = (*rgb(fixed or (P.NEUTRAL if dye else "#fbf8f6")), 1)
    node.inputs["Base Color"].default_value = color
    node.inputs["Roughness"].default_value = 0.35
    if dye and not fixed:
        material["tinge"] = 1
    material["tons"] = 1
    layer, mix = tree.nodes.new("ShaderNodeVertexColor"), tree.nodes.new("ShaderNodeMix")
    layer.layer_name = "cor"
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.clamp_result = False
    slots = [i for i in mix.inputs if i.type == "RGBA"]
    mix.inputs[0].default_value = 1
    slots[0].default_value = color
    tree.links.new(layer.outputs[0], slots[1])
    tree.links.new(next(o for o in mix.outputs if o.type == "RGBA"), node.inputs["Base Color"])
    return material


def oval(cx, cy, rx, ry, tilt=0.0):
    a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    x, y, c, s = np.cos(a) * rx, np.sin(a) * ry, math.cos(tilt), math.sin(tilt)
    return np.c_[cx + x * c - y * s, cy + x * s + y * c]


# ---------------------------------------------------------------------------
# Cabelo
# ---------------------------------------------------------------------------


def lock(points, width, material, thick=0.34, ridges=3, twist=0.0, tip=1.6, seed=0.0, root=0.12):
    """
    Uma mecha, em alturas de cabeça: nasce fina no couro, engrossa e afina até a ponta, com os sulcos dos fios.
    """
    rows, cols = fine(34, 12), fine(18, 8)
    p = np.array(points, float)
    n = len(p)
    k = np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]
    t = np.linspace(0, 1, rows) * (n - 1)
    i = np.minimum(t.astype(int), n - 2)
    u = (t - i)[:, None]
    a, b, c, d = k[i], k[i + 1], k[i + 2], k[i + 3]
    path = 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u**3)
    way = np.gradient(path, axis=0)
    way /= np.linalg.norm(way, axis=1)[:, None] + 1e-9
    out = path - np.array([0, 0.02, 0.5])
    out /= np.linalg.norm(out, axis=1)[:, None] + 1e-9
    verts, uv, last = [], [], None
    q = 2 * math.pi * np.arange(cols) / cols
    x, y = np.cos(q), np.sin(q)
    for r in range(rows):
        s = r / (rows - 1)
        o = out[r] - way[r] * (out[r] @ way[r])
        if last is not None:
            o = o / max(np.linalg.norm(o), 1e-6) * 0.35 + last * 0.65
            o -= way[r] * (o @ way[r])
        o /= np.linalg.norm(o) + 1e-9
        last = o
        side = np.cross(way[r], o)
        turn = twist * s
        o, side = o * math.cos(turn) + side * math.sin(turn), side * math.cos(turn) - o * math.sin(turn)
        w = width * (root + (1 - root) * math.sin(min(1, s / 0.22) * math.pi / 2) ** 0.8) * (1 - max(0, (s - 0.3) / 0.7) ** tip) + 0.0012
        groove = 1 + 0.2 * np.cos(x * math.pi * ridges + seed) * np.where(y > 0, 1, 0.5)
        verts.append(path[r] + side * (x * w)[:, None] + o * (y * w * thick * groove * (1 - 0.25 * x * x))[:, None])
        uv += [(v * width * 9 + seed, s) for v in x]
    faces = [(r * cols + k_, r * cols + (k_ + 1) % cols, (r + 1) * cols + (k_ + 1) % cols, (r + 1) * cols + k_) for r in range(rows - 1) for k_ in range(cols)]
    faces += [tuple(range(cols - 1, -1, -1)), tuple((rows - 1) * cols + k_ for k_ in range(cols))]
    obj = mesh(at_head(np.concatenate(verts)), faces, material, "mecha", sub=fine(1, 0))
    layer = obj.data.uv_layers.new(name="fio")
    for loop in obj.data.loops:
        layer.data[loop.index].uv = uv[loop.vertex_index]
    return obj


def cap(material, out=0.028, front=0.70, back=0.12, side=0.34, temple=62):
    """O couro cabeludo: a base lisa por baixo das mechas."""
    rows, cols = fine(26, 14), fine(80, 36)
    verts = []
    for i in range(rows):
        s = i / (rows - 1)
        for k in range(cols):
            az = 360 * k / cols
            off = abs((az + 180) % 360 - 180)
            low = front if off < temple - 8 else side if off < 110 else back + (side - back) * max(0, (130 - off) / 20)
            if temple - 8 <= off < temple + 8:
                low = front + (side - front) * (off - temple + 8) / 16
            t = low + (0.99995 - low) * math.sin(s * math.pi / 2)
            rim = out * (0.45 + 0.55 * min(1, s * 2.6))  # a borda encosta na pele
            p = around(az, t, rim)
            p[2] += out * max(0, t - 0.8) / 0.2
            verts.append(p)
    faces = [(i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k) for i in range(rows - 1) for k in range(cols)]
    faces.append(tuple((rows - 1) * cols + k for k in range(cols)))
    obj = mesh(at_head(verts), faces, material, "couro", sub=fine(1, 0))
    obj.data.uv_layers.new(name="fio")
    return obj
