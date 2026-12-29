"""As peças do personagem presas a um esqueleto único (ADR-118), nos dois corpos.

Uso: python scripts/arte/esqueleto.py <pasta> [base|doll|pecas|skins] [nomes…]
Sai `esqueleto.json` (os ossos dos corpos `m` e `f`) e um `.glb` por peça: uma malha só, no corpo masculino, com cor,
acabamento e sombra de contato por ponto (`COLOR_0`, `_ACABAMENTO`), até quatro ossos (`JOINTS_0`, `WEIGHTS_0`) e o
caminho até o corpo feminino (`_FEM`). As lâmpadas que piscam vão à parte (`luz1`, `luz2`).
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent))
import base  # noqa: E402

base.LIGHT = True
import figura  # noqa: E402
import rosto  # noqa: E402
import modelo  # noqa: E402
import personagem as P  # noqa: E402
from base import *  # noqa: E402,F403
from mathutils.bvhtree import BVHTree  # noqa: E402

CORDAS = {"capa": (2.42, 0.62, 5), "cabelo": (2.86, 1.75, 4)}  # de onde até onde a corda de ossos desce, e em quantos


def zup(a):
    return np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)


def merge(name):
    """Ossos que o app não mexe somam no vizinho."""
    if name.startswith("breast"):
        return "spine02"
    if name.startswith("toe"):
        return "foot." + name[-1]
    if name.startswith("metacarpal"):
        return "wrist." + name[-1]
    return name


def skeleton(b):
    keep = [n for n in figura.OSSOS if merge(n) == n]
    keep = sorted(keep, key=lambda n: depth(n))
    out = []
    for n in keep:
        p = figura.DADOS["parent"][figura.OSSO[n]]
        up = merge(figura.OSSOS[p]) if p >= 0 else None
        out.append({"n": n, "p": keep.index(up) if up else -1, "at": zup(b.j[n]).round(5).tolist(), "fim": zup(b.end[n]).round(5).tolist()})
    turn = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
    for item in out:  # mão aberta: quanto cada dedo gira, em relação ao pulso, para desfazer o punho
        n = item["n"]
        if n.startswith("finger"):
            m = turn @ b.spin[f"wrist.{n[-1]}"] @ b.spin[n].T @ turn.T
            q = Matrix(m.tolist()).to_quaternion()
            item["abre"] = [round(v, 5) for v in (q.x, q.y, q.z, q.w)]
    for tag, (top, low, count) in CORDAS.items():
        up = keep.index("head" if tag == "cabelo" else "spine01")
        back = 0.16 if tag == "capa" else 0.2
        for k in range(count):
            z = top + (low - top) * k / count
            out.append({"n": f"{tag}{k}", "p": up, "at": [0, round(z, 4), round(-back, 4)], "fim": [0, round(top + (low - top) * (k + 1) / count, 4), round(-back, 4)]})
            up = len(out) - 1
    return out


def depth(n):
    d, i = 0, figura.OSSO[n]
    while figura.DADOS["parent"][i] >= 0:
        i, d = figura.DADOS["parent"][i], d + 1
    return d


class Pesos:
    def __init__(self, b, bones):
        self.names = [o["n"] for o in bones]
        at = {n: i for i, n in enumerate(self.names)}
        self.at, self.tree = at, cKDTree(b.verts)
        remap = np.array([at[merge(n)] for n in figura.OSSOS])
        n = len(b.verts)
        self.full = np.zeros((n, len(bones)), np.float32)
        for k in range(4):
            np.add.at(self.full, (np.arange(n), remap[figura.DADOS["wi"][:, k]]), figura.DADOS["ww"][:, k])
        self.full /= self.full.sum(1, keepdims=True)
        self.chin = b.chin[2]
        self.b = {k: figura.Pose("pe", corpo=k) for k in ("_m", "_f")}
        self.move = {k: self.b[k].verts - b.verts for k in self.b}
        name = lambda n: n if n in b.j else "head" if n.startswith("cabelo") else "spine01"  # noqa: E731
        self.joint = {k: np.array([self.b[k].j[name(n)] - b.j[name(n)] for n in self.names]) for k in self.b}
        self.shoulder, self.top = b.j["upperarm01.L"][0], b.j["upperarm01.L"][2]

    def near(self, spots, k=48):
        """Rente à pele, o ponto copia os vizinhos; longe dela, faz a média de uma área maior, e o pano não rasga."""
        far, i = self.tree.query(spots, k)
        w = 1 / (far + 0.003 + far[:, :1] * 0.8) ** 3
        w /= w.sum(1, keepdims=True)
        return (self.full[i] * w[..., None]).sum(1)

    def sleeve(self, spots, low):
        """A peça passa também pelo lado de fora do antebraço?"""
        if not len(spots):
            return False
        arm = np.asarray(self.tree.data)[self.full[:, low].sum(1) > 0.5]
        axis = np.abs(arm[cKDTree(arm).query(spots, 160)[1]][..., 0]).mean(1)
        return (np.abs(spots[:, 0]) > axis + 0.01).mean() > 0.12

    def shapes(self, layer, spots, weights):
        """Onde o ponto fica no corpo masculino e no feminino."""
        slot = layer.split("-")[0]
        joints = lambda k: weights @ self.joint[k]  # noqa: E731
        if slot in ("solto", "fase3", "mascote"):
            return spots, spots
        head = slot in (*figura.FACE, "cabelo", "chapeu", "noite")
        if head or slot in ("esquerda", "direita", "controle"):
            m, f = spots + joints("_m"), spots + joints("_f")
            return m, (feminine_face(slot, f, self.b["_f"].chin) if slot in figura.FACE else f)
        far, i = self.tree.query(spots, 32)
        w = 1 / (far + 0.012 + far[:, :1] * 0.8) ** 2
        w = (w / w.sum(1, keepdims=True))[..., None]
        out = []
        for k in ("_m", "_f"):
            move = (self.move[k][i] * w).sum(1)
            if np.ptp(weights, 0).max() < 1e-6:  # placa rígida: anda inteira
                move = np.repeat(move.mean(0)[None], len(spots), 0)
            out.append(spots + move)
        if slot == "pele":
            up = spots[:, 2] > self.chin - 0.02
            out[0][up], out[1][up] = (spots + joints("_m"))[up], feminine_face("pele", (spots + joints("_f"))[up], self.b["_f"].chin)
        return out

    def one(self, n, bone):
        w = np.zeros((n, len(self.names)), np.float32)
        w[:, self.at[bone]] = 1
        return w

    def rope(self, spots, tag):
        top, low, count = CORDAS[tag]
        t = np.clip((top - spots[:, 2]) / (top - low) * count - 0.5, 0, count - 1 - 1e-6)
        i, f = t.astype(int), (t % 1).astype(np.float32)
        w = np.zeros((len(spots), len(self.names)), np.float32)
        r = np.arange(len(spots))
        w[r, self.at[f"{tag}0"] + i] += 1 - f
        w[r, self.at[f"{tag}0"] + i + 1] += f
        hold = np.clip((spots[:, 2] - (top - 0.12)) / 0.24, 0, 1)[:, None]
        root = self.near(spots) if tag == "capa" else self.one(len(spots), "head")
        return w * (1 - hold) + root * hold

    def of(self, layer, spots, metal):
        slot = layer.split("-")[0]
        if slot in ("solto", "fase3", "mascote"):
            return self.one(len(spots), "root")
        if layer.startswith("cabelo") and layer.endswith("-tras"):
            return self.rope(spots, "cabelo")
        if slot == "capa":
            return self.rope(spots, "capa")
        if slot in (*figura.FACE, "cabelo", "chapeu", "noite"):
            return self.one(len(spots), "head")
        if slot in ("esquerda", "direita", "controle"):
            return self.one(len(spots), "wrist.R" if slot == "esquerda" or layer == "controle-esq" else "wrist.L")
        if slot == "frente" and self.tree.query(spots)[0].mean() > 0.035:  # o que a mão segura não dobra
            return self.one(len(spots), "wrist.L" if spots[:, 0].mean() > 0 else "wrist.R")
        w = self.near(spots, 4 if slot in ("pele", "luva", "frente") else 48)  # dedo fechado encosta no vizinho: ali só o ponto mais perto vale
        if slot in ("luva", "frente"):
            return w
        if slot == "pele":
            w[spots[:, 2] > self.chin - 0.02] = self.one(1, "head")
            return w
        if slot == "pescoco":
            return w
        # Gola e capuz não sobem com o braço.
        arms = [i for i, n in enumerate(self.names) if n.startswith(("upperarm", "lowerarm", "wrist", "finger"))]
        keep = np.clip((np.abs(spots[:, 0]) / self.shoulder - 0.78) / 0.42, 0, 1)
        keep = np.where(spots[:, 2] > self.top - 0.30, keep, 1.0)[:, None]
        w[:, arms] *= keep
        w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
        # Alça, colete e asa passam rente ao antebraço parado, mas não são dele. Manga é a peça que dá a volta nele.
        low = [i for i in arms if not self.names[i].startswith("upperarm")]
        pull = w[:, low].sum(1)
        if pull.max() > 0.02 and not (slot not in ("costas", "alca") and self.sleeve(spots[pull > 0.3], low)):
            w[:, low] = 0
            w[w.sum(1) < 1e-6, self.at["root"]] = 1
            w /= w.sum(1, keepdims=True)
        size = np.ptp(spots, 0)
        far = self.tree.query(spots)[0]
        if size.max() < 0.6 and far.mean() > 0.045 and spots[:, 2].mean() < self.top - 0.35 and np.abs(spots[:, 0]).mean() < self.shoulder * 2.6:
            legs = [i for i, n in enumerate(self.names) if n.startswith(("upperleg", "lowerleg", "foot", "upperarm", "lowerarm", "wrist", "finger"))]
            mean = w.mean(0)
            if mean[legs].sum() < 0.9:  # bolsa, frasco e fivela pendem do quadril: não dobram com a perna
                mean[legs] = 0
                w[:] = 0
                w[:, int(mean.argmax()) if mean.max() > 0 else self.at["root"]] = 1
                return w
        if metal and size.max() < 0.62:  # placa não dobra: segue o osso em que está
            mean = w.mean(0)
            groups = {}
            for i, v in enumerate(mean):
                groups[i] = v
            w[:] = 0
            w[:, max(groups, key=groups.get)] = 1
            return w
        # Saia e aba: a parte longe das pernas acompanha as duas, e não rasga no meio.
        legs = [i for i, n in enumerate(self.names) if n.startswith(("upperleg", "lowerleg", "foot"))]
        L = [i for i in legs if self.names[i].endswith("L")]
        R = [i for i in legs if self.names[i].endswith("R")]
        far = self.tree.query(spots)[0]
        loose = np.clip((far - 0.05) / 0.08, 0, 1)[:, None]
        if loose.max() > 0 and spots[:, 2].min() < 1.6:
            soft = w.copy()
            t = np.clip(spots[:, 0] / 0.5 + 0.5, 0, 1)
            both = soft[:, L] + soft[:, R]
            soft[:, L], soft[:, R] = both * t[:, None], both * (1 - t)[:, None]
            w = w * (1 - loose) + soft * loose
        return w


def finish(material):
    node = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    get = lambda k: node.inputs[k].default_value  # noqa: E731
    return np.array(get("Base Color"))[:3], get("Roughness"), get("Metallic"), get("Coat Weight"), get("Emission Strength"), get("Alpha"), 1.0 if material.get("tinge") else 0.0


def shade(spots, normals, solid, reach=0.42, rays=40):
    """Sombra de contato por ponto: que parte do céu em volta está coberta."""
    rnd = np.random.default_rng(3)
    u = rnd.uniform(size=(rays, 2))
    r, a = np.sqrt(u[:, 0]), u[:, 1] * 2 * np.pi
    hemi = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - u[:, 0])]
    out = np.ones(len(spots))
    cast = solid.ray_cast
    for i, (p, n) in enumerate(zip(spots, normals)):
        t = np.cross(n, (0, 0, 1) if abs(n[2]) < 0.9 else (1, 0, 0))
        t /= np.linalg.norm(t)
        ways = hemi @ np.array([t, np.cross(n, t), n])
        start = Vector(p + n * 0.012)
        hit = 0.0
        for w in ways:
            d = cast(start, Vector(w), reach)[3]
            if d is not None:
                hit += 1 - d / reach
        out[i] = 1 - hit / rays
    return out


FEM_X = ((0.0, 0.90), (0.20, 0.915), (0.35, 0.95), (0.55, 1.0), (1.0, 1.0))


def feminine_face(slot, spots, chin):
    """O rosto feminino: queixo e maxilar mais finos, olhos maiores e mais altos, boca menor."""
    h = figura.H
    x, t = (spots[:, 0] - chin[0]) / h, (spots[:, 2] - chin[2]) / h
    y = spots[:, 1].copy()
    nx, nt = x * np.interp(t, [a for a, _ in FEM_X], [b for _, b in FEM_X]), t.copy()
    if slot == "olhos":
        side = np.sign(x)
        nx = side * (rosto.EX * 0.985 + (np.abs(x) - rosto.EX) * 1.07)
        nt = rosto.EY - 0.004 + (t - rosto.EY) * 1.24
    elif slot == "sobrancelha":
        nt = t + 0.016
        nx = x * 0.985
    elif slot == "boca":
        nx, nt = x * 0.84, 0.134 + (t - 0.134) * 0.98
    if slot in ("olhos", "sobrancelha", "boca", "marca"):  # pintura: continua colada na pele, na altura nova
        old = np.array([float(figura.face_y(a, b)) for a, b in zip(x, t)])
        ratio = np.interp(nt, [a for a, _ in FEM_X], [b for _, b in FEM_X])
        new = np.array([float(figura.face_y(a / r, b)) for a, b, r in zip(nx, nt, ratio)])
        y = y + (new - old) * h
    return np.c_[chin[0] + nx * h, y, chin[2] + nt * h]


def write(path, chunks):
    """`chunks`: posição, normal, cor (rgb+tinge), acabamento (aspereza, metal, brilho, sombra), pesos, tipo e a posição no corpo feminino."""
    every = np.concatenate([zup(c[0]) for c in chunks])
    low, high = every.min(0), every.max(0)
    center, scale = (low + high) / 2, float(max((high - low).max() / 2, 1e-6))
    blob, views, accessors, prims, mats, tris = b"", [], [], [], [], 0

    def add(a, target, kind, code, norm=False, **more):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        if target == 34962:
            views[-1]["byteStride"] = a.strides[0]
        blob += a.tobytes()
        accessors.append({"bufferView": len(views) - 1, "componentType": code, "normalized": norm, "count": a.shape[0], "type": kind, **more})
        return len(accessors) - 1

    for kind in ("peca", "vidro", "luz1", "luz2"):
        some = [c for c in chunks if c[5] == kind]
        if not some:
            continue
        p = np.round((zup(np.concatenate([c[0] for c in some])) - center) / scale * 32767).astype(np.int16)
        n = np.round(zup(np.concatenate([c[1] for c in some])) * 127).astype(np.int8)
        c8 = np.round(np.clip(np.concatenate([c[2] for c in some]), 0, 1) * 255).astype(np.uint8)
        m8 = np.round(np.clip(np.concatenate([c[3] for c in some]), 0, 1) * 255).astype(np.uint8)
        w = np.concatenate([c[4] for c in some])
        top = np.argsort(-w, 1)[:, :4]
        k = np.take_along_axis(w, top, 1)
        k = np.round(k / k.sum(1, keepdims=True) * 255).astype(int)
        k[:, 0] += 255 - k.sum(1)
        top = np.where(k > 0, top, 0)
        d = np.round(zup(np.concatenate([c[6] - c[0] for c in some])) / 0.5 * 32767).clip(-32767, 32767).astype(int)
        nf = np.round(zup(np.concatenate([c[7] for c in some])) * 127).astype(int)
        row = np.concatenate([p, n, c8, m8, top, k, d, nf], 1).astype(np.int32)
        unique, index = np.unique(row, axis=0, return_inverse=True)
        index = index.reshape(-1, 3)
        index = index[(index[:, 0] != index[:, 1]) & (index[:, 1] != index[:, 2]) & (index[:, 0] != index[:, 2])]
        tris += len(index)
        size = len(unique)
        pad = lambda a, t: np.c_[a, np.zeros((size, 1), int)].astype(t)  # noqa: E731
        wide = np.uint16 if size < 65536 else np.uint32
        attributes = {
            "POSITION": add(pad(unique[:, :3], np.int16), 34962, "VEC3", 5122, True, min=unique[:, :3].min(0).tolist(), max=unique[:, :3].max(0).tolist()),
            "NORMAL": add(pad(unique[:, 3:6], np.int8), 34962, "VEC3", 5120, True),
            "COLOR_0": add(unique[:, 6:10].astype(np.uint8), 34962, "VEC4", 5121, True),
            "_ACABAMENTO": add(unique[:, 10:14].astype(np.uint8), 34962, "VEC4", 5121, True),
            "JOINTS_0": add(unique[:, 14:18].astype(np.uint8), 34962, "VEC4", 5121),
            "WEIGHTS_0": add(unique[:, 18:22].astype(np.uint8), 34962, "VEC4", 5121, True),
            "_FEM": add(pad(unique[:, 22:25], np.int16), 34962, "VEC3", 5122, True),
            "_NFEM": add(pad(unique[:, 25:28], np.int8), 34962, "VEC3", 5120, True),
        }
        mats.append({"name": kind})
        prims.append({"attributes": attributes, "indices": add(index.astype(wide).reshape(-1), 34963, "SCALAR", 5123 if wide is np.uint16 else 5125), "material": len(mats) - 1})
    blob += b"\0" * (-len(blob) % 4)
    gltf = {"asset": {"version": "2.0"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "translation": [round(float(v), 5) for v in center], "scale": [round(scale, 6)] * 3}], "meshes": [{"primitives": prims}], "materials": mats, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
    return tris


def smooth(spots):
    """Normal macia de cada ponto, somando as faces que se encontram nele."""
    faces = spots.reshape(-1, 3, 3)
    n = np.repeat(np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0]), 3, 0)
    return n


def relief(before, after, normals):
    """A normal na forma nova: a antiga, mais o que a superfície virou."""
    _, back = np.unique(np.round(before, 4), axis=0, return_inverse=True)
    back = back.reshape(-1)
    total = back.max() + 1

    def gather(spots):
        out = np.zeros((total, 3))
        np.add.at(out, back, smooth(spots))
        out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
        return out[back]

    n = normals + gather(after) - gather(before)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def solid_of(b, own):
    """O que faz sombra: o corpo e a própria peça."""
    verts, faces = [tuple(v) for v in b.verts], [[i for i in f if i >= 0] for f in figura.DADOS["faces"]]
    faces = [f for f in faces if b.verts[f[0]][2] < b.chin[2] - 0.05]  # o rosto da malha base fica por dentro do nosso
    n = len(verts)
    for spots in own:
        verts += [tuple(v) for v in spots]
        faces += [(n + i, n + i + 1, n + i + 2) for i in range(0, len(spots), 3)]
        n += len(spots)
    return BVHTree.FromPolygons(verts, faces)


def outward(group):
    """Todas as faces para fora: o contorno e a luz contam com isso."""
    spots = np.concatenate([g[1] for g in group]).reshape(-1, 3, 3)
    c = spots - spots.reshape(-1, 3).mean(0)
    flip = np.einsum("ij,ij->i", c[:, 0], np.cross(c[:, 1], c[:, 2])).sum() < 0
    out = []
    for material, p, n, t in group:
        if flip:
            order = np.arange(len(p)).reshape(-1, 3)[:, ::-1].reshape(-1)
            p, n, t = p[order], n[order], t[order]
        q = p.reshape(-1, 3, 3)
        face = np.repeat(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), 3, 0)
        n = np.where((face * n).sum(1, keepdims=True) < 0, -n, n)
        out.append((material, p, n, t))
    return out


def export(out, layers, pesos, b):
    graph = bpy.context.evaluated_depsgraph_get()
    for name, objs in layers.items():
        slot, pieces = name.split("-")[0], []
        for obj in objs:
            group = list(modelo.corners(obj, graph))
            if not group:
                continue
            if slot not in ("olhos", "sobrancelha", "boca", "marca"):
                group = outward(group)
            spots = np.concatenate([g[1] for g in group])
            metal = np.mean([finish(g[0])[2] for g in group if g[0]]) > 0.5
            weights = pesos.one(len(spots), obj["osso"]) if "osso" in obj else pesos.of(name, spots, metal and "macio" not in obj)
            pieces.append((group, weights, spots, int(obj.get("luz", 0)), obj))
        if not pieces:
            continue
        own = [p[2] for p in pieces]
        solid = BVHTree.FromPolygons(*solo(own)) if slot in ("esquerda", "direita", "solto", "fase3", "mascote", "frente") else solid_of(b, own)
        chunks = []
        for group, weights, spots_, lamp, obj_ in pieces:
            male, female = pesos.shapes(name, spots_, weights)
            at, plain = 0, slot in ("roupa", "corpo", "pescoco", "luva", "pele")
            every = np.concatenate([g[2] for g in group])
            turned = [relief(spots_, shape, every) if plain and "osso" not in obj_ else every for shape in (male, female)]
            for material, spots, normals, tones in group:
                cut = slice(at, at + len(spots))
                at += len(spots)
                if not material:
                    continue
                color, rough, metal, coat, glow, alpha, tinge = finish(material)
                key, first, back = np.unique(np.round(np.c_[spots, normals], 4), axis=0, return_index=True, return_inverse=True)
                flat = slot in ("olhos", "sobrancelha", "boca", "marca", "solto", "fase3")
                ao = np.ones(len(first)) if flat else shade(spots[first], normals[first], solid)
                ao = ao[back.reshape(-1)]
                paint = np.sqrt(np.clip(color * tones, 0, 1.6) / 1.6)
                shine = max(0.02, rough * (1 - 0.6 * coat))
                kind = f"luz{lamp}" if lamp else "vidro" if alpha < 0.99 else "peca"
                chunks.append((male[cut], turned[0][cut], np.c_[paint, np.full(len(spots), tinge)], np.c_[np.full(len(spots), shine), np.full(len(spots), metal), np.full(len(spots), min(glow / 8, 1)), ao], weights[cut], kind, female[cut], turned[1][cut]))
        if chunks:
            tris = write(out / f"{name}.glb", chunks)
            print("PECA", name, tris, (out / f"{name}.glb").stat().st_size // 1024, "KB", flush=True)


def solo(own):
    spots = np.concatenate(own)
    return [tuple(v) for v in spots], [(i, i + 1, i + 2) for i in range(0, len(spots), 3)]


def main(out, what="", names=()):
    out.mkdir(parents=True, exist_ok=True)
    P.settle = lambda root, pose: root.place()
    figura.AGORA = "pe"
    b = figura.pose("pe")
    (out / "esqueleto.json").write_text(json.dumps({k: skeleton(figura.Pose("pe", corpo=f"_{k}")) for k in "mf"}, separators=(",", ":")))
    pesos = Pesos(b, skeleton(b))
    for source in [what] if what else ["base", "doll", "pecas", "skins"]:
        reset()
        P.LAYERS.clear()
        if source == "base":
            P.pieces_doll("pe", ["nada"])
        elif source == "doll":
            P.doll("pe")
            for seat, side, color in (("esq", -1, "#e9e6df"), ("dir", 1, "#2b2b33")):  # o controle de quem está no sofá
                with Group("controle"):
                    with P.layer(f"controle-{seat}"):
                        P.controller(Vector(P.hands("pe")[side][1]) + Vector((-side * 0.2, -0.12, 0.05)), color, (30, -side * 8, 0))
        elif source == "pecas":
            P.pieces_doll("pe", list(names))
        else:
            from skins import SKINS

            P.skins_doll("pe", list(names) or list(SKINS))
        bpy.context.view_layer.update()
        keep = {n: o for n, o in P.LAYERS.items() if o and n != "descarte" and ((source == "base") == (n in ("pele", "pescoco")))}
        if source == "doll" and names:
            keep = {n: o for n, o in keep.items() if any(n.startswith(k) for k in names)}
        export(out, keep, pesos, b)


if __name__ == "__main__":
    main(Path(sys.argv[1]), *sys.argv[2:3], sys.argv[3:])
