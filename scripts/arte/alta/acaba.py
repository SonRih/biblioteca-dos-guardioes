"""Pintura e exportação: abre a malha, pinta as texturas no Cycles, prende aos ossos e grava um .glb comum."""

import io
import json
import struct
import time

from oficina import *  # noqa: F403, I001 — põe scripts/arte no caminho
import esqueleto as E
from PIL import Image

# aspereza, metal, relevo da trama (tamanho, força), luz na quina, manchas
TIPOS = {
    "sarja": (0.82, 0, ("sarja", 0.20), 0.30, 0.16),
    "nylon": (0.46, 0, ("grao", 0.05), 0.34, 0.10),
    "malha": (0.90, 0, ("tela", 0.30), 0.22, 0.10),
    "malha_fina": (0.85, 0, ("tela", 0.12), 0.18, 0.10),
    "pano": (0.86, 0, ("tela", 0.24), 0.26, 0.22),
    "couro": (0.52, 0, ("couro", 0.24), 0.45, 0.24),
    "borracha": (0.70, 0, ("grao", 0.08), 0.35, 0.12),
    "metal": (0.26, 1, ("risco", 0.05), 0.95, 0.12),
    "aco": (0.28, 1, ("risco", 0.07), 0.95, 0.13),
    "obsidiana": (0.24, 0.8, ("risco", 0.05), 0.95, 0.14),
    "osso": (0.60, 0, ("couro", 0.18), 0.50, 0.35),
    "pele": (0.62, 0, ("grao", 0.02), 0.0, 0.06),
    "cabelo": (0.48, 0, ("fio", 0.35), 0.40, 0.0),
    "esmalte": (0.34, 0, ("grao", 0.03), 0.65, 0.05),
    "ceramica": (0.40, 0, ("grao", 0.015), 0.55, 0.03),
    "ferro": (0.46, 1, ("risco", 0.16), 0.85, 0.30),
    "fibra": (0.58, 0, ("hexa", 0.35), 0.25, 0.05),
    "corda": (0.90, 0, ("tela", 0.40), 0.35, 0.20),
    "traco": (0.60, 0, ("grao", 0.0), 0.0, 0.0),
    "dente": (0.35, 0, ("grao", 0.0), 0.0, 0.0),
    "luz": (0.50, 0, ("grao", 0.0), 0.0, 0.0),
}


def linear(h):
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class Nos:
    """Atalho para montar um material por código."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")

    def no(self, kind, **props):
        ins = {k: v for k, v in props.items() if k.startswith("_")}
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in props.items():
            if not k.startswith("_"):
                setattr(n, k, v)
        for k, v in ins.items():
            key = k[1:].replace("_", " ")
            key = int(key) if key.isdigit() else key
            if hasattr(v, "is_output"):
                self.t.links.new(v, n.inputs[key])
            else:
                n.inputs[key].default_value = v
        return n

    def conta(self, op, a, b=0.0, c=None, clamp=False):
        n = self.no("Math", operation=op, use_clamp=clamp, _0=a, _1=b)
        if c is not None:
            if hasattr(c, "is_output"):
                self.t.links.new(c, n.inputs[2])
            else:
                n.inputs[2].default_value = c
        return n.outputs[0]

    def mistura(self, f, a, b, modo="MIX"):
        n = self.no("Mix", data_type="RGBA", blend_type=modo)
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, "is_output"):
                self.t.links.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = (*v, 1) if np.ndim(v) else v
        return n.outputs[2]

    def rampa(self, v, a, b):
        return self.no("MapRange", _0=v, _1=a, _2=b, interpolation_type="SMOOTHSTEP").outputs[0]


def pintura(cor, tipo, brilho=0.0, ponta=None, chao=0.0):
    """O material pintado: devolve o material e as saídas cor, ORM, luz e relevo."""
    rough, metal, (trama, forca), quina_, mancha = TIPOS[tipo]
    n = Nos(tipo)
    base = linear(cor) if tipo != "pele" else np.ones(3) * 0.5
    pos = n.no("NewGeometry").outputs["Position"]
    big = n.no("TexNoise", _Vector=pos, _Scale=7.0, _Detail=3.0).outputs[0]
    mid = n.no("TexNoise", _Vector=pos, _Scale=38.0, _Detail=5.0, _Roughness=0.7).outputs[0]
    ao = n.no("AmbientOcclusion", samples=10, _Distance=0.16).outputs["AO"]
    bev = n.no("Bevel", samples=8, _Radius=0.010).outputs[0]
    nor = n.no("NewGeometry").outputs["Normal"]
    dot = n.no("VectorMath", operation="DOT_PRODUCT", _0=bev, _1=nor).outputs["Value"]
    edge = n.rampa(n.conta("SUBTRACT", 1.0, dot), 0.015, 0.16)
    edge = n.conta("MULTIPLY", edge, n.rampa(mid, 0.30, 0.55) if metal else 1.0)
    edge = n.conta("MULTIPLY", edge, n.rampa(ao, 0.35, 0.75))
    # cor: sombra fria nos cantos, mancha larga de pincel e quina clara
    low = base * np.array([0.30, 0.27, 0.42])
    paint = n.mistura(n.rampa(ao, 0.10, 0.92), low, base)
    tone = n.mistura(n.rampa(big, 0.38, 0.62), base * (1 - mancha * 1.6), np.minimum(base * (1 + mancha * 1.4) + 0.004, 1))
    paint = n.mistura(0.75, paint, n.mistura(1.0, n.mistura(n.rampa(ao, 0.10, 0.92), np.array([0.34, 0.31, 0.46]), np.ones(3)), tone, "MULTIPLY"))
    if tipo == "pele":  # a pele já vem pintada ponto a ponto
        tint = n.no("Attribute", attribute_name="tinta").outputs["Color"]
        paint = n.mistura(n.rampa(ao, 0.05, 0.80), n.mistura(1.0, tint, np.array([0.60, 0.36, 0.40]), "MULTIPLY"), tint)
        paint = n.mistura(n.conta("MULTIPLY", n.rampa(mid, 0.45, 0.75), 0.05), paint, np.array([0.55, 0.22, 0.16]))
    if chao:  # escurece de cima para baixo
        z = n.no("SeparateXYZ", _0=pos).outputs[2]
        paint = n.mistura(n.conta("MULTIPLY", n.rampa(z, 1.7, 0.2), chao), paint, base * 0.35)
    if tipo == "cabelo":
        uv = n.no("Attribute", attribute_name="fio").outputs["Vector"]
        sep = n.no("SeparateXYZ", _0=uv)
        grain = n.no("TexNoise", _Vector=n.no("Mapping", _0=uv, _3=(6.0, 0.45, 1.0)).outputs[0], _Scale=1.9, _Detail=1.0).outputs[0]
        paint = n.mistura(n.rampa(grain, 0.44, 0.50), base * 0.74, base * 1.10)  # traço de fio, como pintado
        paint = n.mistura(n.rampa(sep.outputs[1], 0.45, 1.0), paint, linear(ponta or cor))
        paint = n.mistura(n.rampa(ao, 0.0, 0.40), base * 0.40, paint)
    light = np.minimum(base * 2.1 + 0.05, 1) if not metal else np.minimum(base * 2.4 + 0.10, 1)
    paint = n.mistura(n.conta("MULTIPLY", edge, quina_), paint, light)
    # relevo
    if trama == "sarja":
        h = n.no("TexWave", wave_type="BANDS", bands_direction="DIAGONAL", _Vector=pos, _Scale=62.0, _Distortion=0.6).outputs["Fac"]
    elif trama == "tela":
        a = n.no("TexWave", bands_direction="X", _Vector=pos, _Scale=58.0, _Distortion=0.4).outputs["Fac"]
        b = n.no("TexWave", bands_direction="Z", _Vector=pos, _Scale=58.0, _Distortion=0.4).outputs["Fac"]
        h = n.conta("MAXIMUM", a, b)
    elif trama == "couro":
        h = n.no("TexVoronoi", feature="SMOOTH_F1", _Vector=pos, _Scale=85.0).outputs["Distance"]
    elif trama == "risco":
        h = n.no("TexNoise", _Vector=n.no("Mapping", _0=pos, _3=(1.0, 1.0, 9.0)).outputs[0], _Scale=42.0, _Detail=6.0).outputs[0]
    elif trama == "fio":
        h = grain
    elif trama == "hexa":
        h = n.no("TexVoronoi", feature="DISTANCE_TO_EDGE", _Vector=pos, _Scale=46.0, _Randomness=0.0).outputs["Distance"]
        h = n.rampa(h, 0.0, 0.10)
    else:
        h = mid
    bump = n.no("Bump", _Strength=forca, _Distance=0.004 if trama == "fio" else 0.0035, _Height=h).outputs[0]
    r = n.conta("ADD", rough, n.conta("MULTIPLY", n.conta("SUBTRACT", mid, 0.5), 0.20 if metal else 0.12), clamp=True)
    r = n.conta("SUBTRACT", r, n.conta("MULTIPLY", edge, 0.10), clamp=True)
    if tipo == "cabelo":  # mecha sobre mecha: a sombra do vão não pode apagar o corte
        ao = n.conta("ADD", n.conta("MULTIPLY", ao, 0.45), 0.55)
    orm = n.no("CombineColor", _0=ao, _1=r, _2=float(metal)).outputs[0]
    glow = n.no("RGB")
    glow.outputs[0].default_value = (*(base * brilho), 1)
    n.saidas = {"cor": paint, "orm": orm, "luz": glow.outputs[0], "relevo": bump}
    return n


def abre(objs, margem=0.0012):
    """Quem já tem folha (tubo, mecha) fica com ela; o resto é aberto sozinho. Depois tudo é encaixado junto."""
    for o in objs:
        if o.get("uv"):
            continue
        o.data.uv_layers.new(name="uv")
        _so(o)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(80), island_margin=0.0, area_weight=0.7)
        bpy.ops.object.mode_set(mode="OBJECT")


def encaixa(obj, margem=0.0012):
    _so(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margem, rotate=True, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


def _so(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def reduz(obj, alvo):
    n = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if n > alvo:
        mod = obj.modifiers.new("d", "DECIMATE")
        mod.ratio = alvo / n
        aplica(obj)
    return obj


def reune(objs):
    """Uma malha só, com um material por peça de cor e tipo iguais; devolve também de quem é cada ponto."""
    mats, owner = {}, []
    for i, o in enumerate(objs):
        key = (o["cor"], o["tipo"], o.get("brilho", 0.0), o.get("ponta"), o.get("chao", 0.0))
        if key not in mats:
            mats[key] = pintura(*key)
        o.data.materials.clear()
        o.data.materials.append(mats[key].m)
        for p in o.data.polygons:
            p.material_index = 0
        a = o.data.attributes.new("dono", "INT", "POINT")
        a.data.foreach_set("value", [i] * len(o.data.vertices))
        if "fio" not in o.data.attributes:
            o.data.attributes.new("fio", "FLOAT_VECTOR", "POINT")
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return objs[0], list(mats.values())


def assa(obj, mats, lado, passes, amostras=6):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device, scene.cycles.samples = "CPU", amostras
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 6
    out = {}
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for name in passes:
        t = time.time()
        img = bpy.data.images.new(name, lado, lado, float_buffer=True, is_data=True)
        for n in mats:
            tex = n.no("TexImage", image=img)
            n.t.nodes.active = tex
            if name == "relevo":
                sh = n.no("BsdfDiffuse", _Normal=n.saidas["relevo"]).outputs[0]
            else:
                sh = n.no("Emission", _0=n.saidas[name]).outputs[0]
            n.t.links.new(sh, n.out.inputs[0])
        bpy.ops.object.bake(type="NORMAL" if name == "relevo" else "EMIT", use_clear=True)
        a = np.empty(lado * lado * 4, np.float32)
        img.pixels.foreach_get(a)
        a = a.reshape(lado, lado, 4)[::-1, :, :3]
        if name in ("cor", "luz"):
            a = np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - 0.055)
        out[name] = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
        print("assou", name, round(time.time() - t, 1), flush=True)
    return out


def pesos_de(objs, bones):
    """Os pesos de cada peça, conforme o que ela é (`presa`)."""
    P = E.Pesos(B, bones)
    out = []
    for o in objs:
        co, how = pontos(o), o.get("presa", "")
        if how.startswith("ombro"):  # a ombreira sobe só metade do que o braço sobe
            w = 0.55 * P.one(len(co), f"shoulder01.{how[-1]}") + 0.45 * P.one(len(co), f"upperarm01.{how[-1]}")
        elif how in P.at:
            w = P.one(len(co), how)
        elif how == "capa":
            w = P.rope(co, "capa")
        elif how == "fina":  # pele exposta: cada ponto segue os vizinhos mais próximos
            w = P.near(co, 4)
        elif how == "mao":
            w = P.near(co, 4)
        elif how == "placa":  # não dobra: segue o osso em que está
            mean = P.near(co).mean(0)
            w = np.zeros((len(co), len(P.names)), np.float32)
            w[:, int(mean.argmax())] = 1
        elif how == "aba":  # a placa mole segue a média do lugar
            w = np.repeat(P.near(co).mean(0)[None], len(co), 0)
        elif how == "saia":
            w = P.of("roupa-x", co, False)
        else:
            w = P.near(co)
        out.append(w)
    return out


def extrai(obj, pesos):
    """Triângulos com normal, uv e pesos, sem repetição."""
    data = obj.data
    data.calc_loop_triangles()
    n = len(data.loop_triangles)
    loops, vs = np.empty(n * 3, int), np.empty(n * 3, int)
    data.loop_triangles.foreach_get("loops", loops)
    data.loop_triangles.foreach_get("vertices", vs)
    nor = np.empty(len(data.loops) * 3)
    data.corner_normals.foreach_get("vector", nor)
    nor = nor.reshape(-1, 3)[loops]
    uv = np.zeros((len(loops), 2))
    if data.uv_layers:
        a = np.empty(len(data.loops) * 2)
        data.uv_layers.active.data.foreach_get("uv", a)
        uv = a.reshape(-1, 2)[loops]
        uv[:, 1] = 1 - uv[:, 1]
    return pontos(obj)[vs], nor, uv, None if pesos is None else pesos[vs]


class Glb:
    def __init__(self):
        self.blob, self.views, self.acc, self.meshes, self.mats, self.tex, self.img = b"", [], [], [], [], [], []

    def parte(self, raw, target=None, stride=None):
        self.blob += b"\0" * (-len(self.blob) % 4)
        v = {"buffer": 0, "byteOffset": len(self.blob), "byteLength": len(raw)}
        if target:
            v["target"] = target
        if stride:
            v["byteStride"] = stride
        self.views.append(v)
        self.blob += raw
        return len(self.views) - 1

    def dado(self, a, kind, code, norm=False, target=34962, **more):
        v = self.parte(a.tobytes(), target, a.strides[0] if target == 34962 else None)
        self.acc.append({"bufferView": v, "componentType": code, "normalized": norm, "count": len(a), "type": kind, **more})
        return len(self.acc) - 1

    def textura(self, im, q=88):
        b = io.BytesIO()
        im.save(b, "WEBP", quality=q, method=5)
        self.img.append({"bufferView": self.parte(b.getvalue()), "mimeType": "image/webp"})
        self.tex.append({"extensions": {"EXT_texture_webp": {"source": len(self.img) - 1}}, "sampler": 0})
        return len(self.tex) - 1

    def malha(self, p, n, uv, w, mat, cor=None, morfos=None):
        p, n = E.zup(p).astype(np.float32), E.zup(n)
        n8 = np.round(n * 127).astype(np.int32)
        top = np.argsort(-w, 1)[:, :4]
        k = np.take_along_axis(w, top, 1)
        k = np.round(k / k.sum(1, keepdims=True) * 255).astype(int)
        k[:, 0] += 255 - k.sum(1)
        top = np.where(k > 0, top, 0)
        cols = [np.round(p * 20000).astype(int), n8, np.round(uv * 65535).clip(0, 65535).astype(int), top, k]
        if cor is not None:
            cols.append(np.round(cor.clip(0, 1) * 255).astype(int))
        for m in (morfos or {}).values():  # pontos iguais com expressões diferentes não se juntam
            cols.append(np.round(m * 20000).astype(int))
        row = np.concatenate(cols, 1)
        _, first, index = np.unique(row, axis=0, return_index=True, return_inverse=True)
        u = row[first]
        size = len(u)
        pad = np.zeros((size, 1), int)
        pp = p[first]
        at = {
            "POSITION": self.dado(pp, "VEC3", 5126, min=pp.min(0).tolist(), max=pp.max(0).tolist()),
            "NORMAL": self.dado(np.c_[u[:, 3:6], pad].astype(np.int8), "VEC3", 5120, True),
            "TEXCOORD_0": self.dado(u[:, 6:8].astype(np.uint16), "VEC2", 5123, True),
            "JOINTS_0": self.dado(u[:, 8:12].astype(np.uint8), "VEC4", 5121),
            "WEIGHTS_0": self.dado(u[:, 12:16].astype(np.uint8), "VEC4", 5121, True),
        }
        if cor is not None:
            at["COLOR_0"] = self.dado(u[:, 16:20].astype(np.uint8), "VEC4", 5121, True)
        alvos = []
        for m in (morfos or {}).values():
            d = E.zup(m)[first].astype(np.float32)
            alvos.append({"POSITION": self.dado(d, "VEC3", 5126, min=d.min(0).tolist(), max=d.max(0).tolist())})
        index = index.reshape(-1, 3)
        index = index[(index[:, 0] != index[:, 1]) & (index[:, 1] != index[:, 2]) & (index[:, 0] != index[:, 2])]
        ix = self.dado(index.astype(np.uint32).reshape(-1), "SCALAR", 5125, target=34963)
        self.meshes.append({"name": mat["name"], "primitives": [{"attributes": at, "indices": ix, "material": len(self.mats)} | ({"targets": alvos} if alvos else {})]} | ({"extras": {"targetNames": list(morfos)}, "weights": [0] * len(alvos)} if alvos else {}))
        self.mats.append(mat)
        return len(index)

    def grava(self, path, bones):
        """O esqueleto vai junto, com matrizes de repouso, para qualquer motor abrir."""
        nodes = []
        for b in bones:
            up = np.array(bones[b["p"]]["at"]) if b["p"] >= 0 else np.zeros(3)
            nodes.append({"name": b["n"], "translation": (np.array(b["at"]) - up).round(5).tolist()})
        for i, b in enumerate(bones):
            if b["p"] >= 0:
                nodes[b["p"]].setdefault("children", []).append(i)
        inv = np.tile(np.eye(4), (len(bones), 1, 1))
        inv[:, 3, :3] = -np.array([b["at"] for b in bones])
        ibm = self.dado(inv.astype(np.float32).reshape(-1, 16), "MAT4", 5126, target=None)
        roots = [i for i, b in enumerate(bones) if b["p"] < 0]
        first = len(nodes)
        for i, m in enumerate(self.meshes):
            nodes.append({"name": m["name"], "mesh": i, "skin": 0})
        doc = {
            "asset": {"version": "2.0", "generator": "Biblioteca dos Guardiões"},
            "extensionsUsed": ["KHR_mesh_quantization", "EXT_texture_webp"],
            "extensionsRequired": ["KHR_mesh_quantization", "EXT_texture_webp"],
            "scene": 0,
            "scenes": [{"nodes": roots + list(range(first, len(nodes)))}],
            "nodes": nodes,
            "skins": [{"joints": list(range(len(bones))), "inverseBindMatrices": ibm, "skeleton": roots[0]}],
            "meshes": self.meshes,
            "materials": self.mats,
            "textures": self.tex,
            "images": self.img,
            "samplers": [{"magFilter": 9729, "minFilter": 9987}],
            "accessors": self.acc,
            "bufferViews": self.views,
            "buffers": [{"byteLength": len(self.blob) + (-len(self.blob) % 4)}],
        }
        self.blob += b"\0" * (-len(self.blob) % 4)
        text = json.dumps(doc, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        total = 12 + 8 + len(text) + 8 + len(self.blob)
        Path(path).write_bytes(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(self.blob), 0x004E4942) + self.blob)
        return total
