"""Protótipo (ADR-118): as mesmas peças do Criador, presas a um esqueleto único.

Uso: python scripts/arte/prototipo/esqueleto.py <pasta>
Sai `esqueleto.json` (ossos) e um `.glb` por peça: uma malha só, com cor, acabamento e sombra de contato
por ponto (`COLOR_0`, `_ACABAMENTO`) e até quatro ossos por ponto (`JOINTS_0`, `WEIGHTS_0`). Não gera nada do app.
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]
import base  # noqa: E402

base.LIGHT = True
import figura  # noqa: E402
import modelo  # noqa: E402
import personagem as P  # noqa: E402
from base import *  # noqa: E402,F403
from mathutils.bvhtree import BVHTree  # noqa: E402

GRUPOS = {
    "base": ["pele", "pescoco"],
    "doll": ["roupa-moletom", "roupa-cavaleiro", "roupa-samurai", "chapeu-fone", "chapeu-coroa", "capa", "fecho", "cabelo-franja-base", "cabelo-franja-volume", "cabelo-franja-mechas", "cabelo-longo-base", "cabelo-longo-volume", "cabelo-longo-mechas", "cabelo-longo-tras"],
    "pecas": ["olhos-anime", "olhos-piscada", "olhos-fechados", "sobrancelha-arco", "boca-sorriso", "boca-aberta", "boca-seria", "cabelo-rabo", "roupa-jaqueta", "roupa-paladino", "luva-paladino", "oculos-redondo", "esquerda-espada", "corpo"],
}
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
        self.shoulder, self.top = b.j["upperarm01.L"][0], b.j["upperarm01.L"][2]

    def near(self, spots, k=48):
        """Rente à pele, o ponto copia os vizinhos; longe dela, faz a média de uma área maior, e o pano não rasga."""
        far, i = self.tree.query(spots, k)
        w = 1 / (far + 0.003 + far[:, :1] * 0.8) ** 3
        w /= w.sum(1, keepdims=True)
        return (self.full[i] * w[..., None]).sum(1)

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
        if layer.startswith("cabelo") and layer.endswith("-tras"):
            return self.rope(spots, "cabelo")
        if slot == "capa":
            return self.rope(spots, "capa")
        if slot in (*figura.FACE, "cabelo", "chapeu"):
            return self.one(len(spots), "head")
        if slot in ("esquerda", "direita"):
            return self.one(len(spots), "wrist.R" if slot == "esquerda" else "wrist.L")
        w = self.near(spots, 4 if slot in ("pele", "luva") else 48)  # dedo fechado encosta no vizinho: ali só o ponto mais perto vale
        if slot == "luva":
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
        size = np.ptp(spots, 0)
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


def part(weights, names, spots):
    """Tronco, pernas ou pés, para as peças da roupa trocarem sozinhas."""
    total = weights.mean(0)
    share = lambda *k: sum(v for v, n in zip(total, names) if n.startswith(k))  # noqa: E731
    if share("foot") > 0.12 or (share("lowerleg", "foot") > 0.85 and spots[:, 2].max() < 1.05):
        return "pes"
    if share("upperleg", "lowerleg", "pelvis") > 0.55 and spots[:, 2].min() < 0.9:
        return "pernas"
    return "tronco"


def write(path, chunks):
    """`chunks`: posição, normal, cor (rgb+tinge), acabamento (aspereza, metal, brilho, sombra), pesos, translúcido."""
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

    for clear in (False, True):
        some = [c for c in chunks if c[5] == clear]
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
        row = np.concatenate([p, n, c8, m8, top, k], 1).astype(np.int32)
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
        }
        mats.append({"name": "vidro" if clear else "peca"})
        prims.append({"attributes": attributes, "indices": add(index.astype(wide).reshape(-1), 34963, "SCALAR", 5123 if wide is np.uint16 else 5125), "material": len(mats) - 1})
    blob += b"\0" * (-len(blob) % 4)
    gltf = {"asset": {"version": "2.0"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "translation": [round(float(v), 5) for v in center], "scale": [round(scale, 6)] * 3}], "meshes": [{"primitives": prims}], "materials": mats, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
    return tris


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
    sizes = {}
    for name, objs in layers.items():
        pieces = []
        for obj in objs:
            group = list(modelo.corners(obj, graph))
            if not group:
                continue
            group = outward(group)
            spots = np.concatenate([g[1] for g in group])
            metal = np.mean([finish(g[0])[2] for g in group if g[0]]) > 0.5
            weights = pesos.one(len(spots), obj["osso"]) if "osso" in obj else pesos.of(name, spots, metal and "parte" not in obj)
            where = obj.get("parte") or (part(weights, pesos.names, spots) if name.startswith("roupa-") else "")
            pieces.append((where, group, weights, spots))
        if not pieces:
            continue
        body = name.split("-")[0] not in ("esquerda", "direita")
        solid = solid_of(b, [p[3] for p in pieces]) if body else BVHTree.FromPolygons(*solo([p[3] for p in pieces]))
        for where in sorted({p[0] for p in pieces}):
            chunks = []
            for w_, group, weights, _ in pieces:
                if w_ != where:
                    continue
                at = 0
                for material, spots, normals, tones in group:
                    mine = weights[at : at + len(spots)]
                    at += len(spots)
                    if not material:
                        continue
                    color, rough, metal, coat, glow, alpha, tinge = finish(material)
                    key, first, back = np.unique(np.round(np.c_[spots, normals], 4), axis=0, return_index=True, return_inverse=True)
                    flat = name.split("-")[0] in ("olhos", "sobrancelha", "boca", "marca")
                    ao = np.ones(len(first)) if flat else shade(spots[first], normals[first], solid)
                    ao = ao[back.reshape(-1)]
                    paint = np.sqrt(np.clip(color * tones, 0, 1.6) / 1.6)
                    shine = max(0.02, rough * (1 - 0.6 * coat))
                    chunks.append((spots, normals, np.c_[paint, np.full(len(spots), tinge)], np.c_[np.full(len(spots), shine), np.full(len(spots), metal), np.full(len(spots), min(glow / 8, 1)), ao], mine, alpha < 0.99))
            if chunks:
                full = f"{name}.{where}" if where else name
                tris = write(out / f"{full}.glb", chunks)
                sizes[full] = tris
                print("PECA", full, tris, (out / f"{full}.glb").stat().st_size // 1024, "KB", flush=True)
    return sizes


def solo(own):
    spots = np.concatenate(own)
    return [tuple(v) for v in spots], [(i, i + 1, i + 2) for i in range(0, len(spots), 3)]


def cuffs(b, objs, pesos):
    """Uma barra dobrada no alto da bota, que hoje termina no dente da malha."""
    legs = [(max(v.co.z for v in o.data.vertices), o) for o in objs if o.type == "MESH" and len(o.data.vertices) > 200 and min(v.co.z for v in o.data.vertices) < 0.7]
    legs = [(top, o) for top, o in legs if top < 1.5]
    boot = max(legs, key=lambda item: item[0])[1] if legs else None
    print('BOTA', boot and boot.name, [round(t, 2) for t, _ in legs])
    if not boot:
        return []
    top = max(v.co.z for v in boot.data.vertices)
    made = []
    for tag, side in (("L", 1), ("R", -1)):
        knee, foot = b.j[f"lowerleg01.{tag}"], b.j[f"foot.{tag}"]
        t = (knee[2] - top) / (knee[2] - foot[2])
        c = knee + (foot - knee) * t
        made.append(figura.wrap([(top + 0.012, 0.030), (top - 0.02, 0.044), (top - 0.075, 0.040)], boot.data.materials[0], mask=f"perna{side}", center=(float(c[0]), float(c[1])), thick=0.012))
        made[-1]["parte"] = "pes"
    return made


def main(out, only=()):
    out.mkdir(parents=True, exist_ok=True)
    P.settle = lambda root, pose: root.place()
    figura.AGORA = "pe"
    b = figura.pose("pe")
    bones = skeleton(b)
    (out / "esqueleto.json").write_text(json.dumps(bones, separators=(",", ":")))
    pesos = Pesos(b, bones)
    for source, names in GRUPOS.items():
        if only and source not in only:
            continue
        reset()
        P.LAYERS.clear()
        if source == "pecas":
            P.pieces_doll("pe", names)
        elif source == "doll":
            P.doll("pe")
        else:
            P.pieces_doll("pe", ["nada"])
        bpy.context.view_layer.update()
        if source == "pecas":
            import armadura

            with Group("nova"):
                with P.layer("roupa-guardiao"):
                    couro = armadura.armadura(P)
                with P.layer("luva-guardiao"):
                    P.fists(couro, "pe", 1.10)
            names = [*names, "roupa-guardiao", "luva-guardiao"]
        with Group("punhos"):
            for name, objs in list(P.LAYERS.items()):
                if name.startswith("roupa-") and name != "roupa-guardiao" and name in names:
                    objs += cuffs(b, objs, pesos)
            bpy.context.view_layer.update()
        keep = {n: o for n, o in P.LAYERS.items() if any(n.startswith(k) for k in names)}
        export(out, keep, pesos, b)


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2:])
