"""python encaixa.py <entra.glb> <entra.json> <cabelo.npz> <fio.png> <sai.glb> <sai.json> [lado] — monta o modelo final.

Troca o cabelo antigo pelo de fitas, dá uma grade de ossos à capa, mede os volumes do corpo que o pano e o cabelo
não podem atravessar e, se houver `lado`, encolhe as texturas (versão de celular).
"""

import io
import json
import struct
import sys

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

entra, ficha_, cabelo_, fio_, sai, sai_ficha = sys.argv[1:7]
lado = int(sys.argv[7]) if len(sys.argv) > 7 else 0
raw = open(entra, "rb").read()
n0 = struct.unpack("<I", raw[12:16])[0]
velho, blob = json.loads(raw[20 : 20 + n0]), raw[28 + n0 :]
ficha = json.load(open(ficha_))
H = np.load(cabelo_)
ossos = ficha["ossos"]
TIPO = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32, 5120: np.int8, 5122: np.int16}
CONTA = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
yup = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)  # noqa: E731


def dado(i):
    a = velho["accessors"][i]
    v = velho["bufferViews"][a["bufferView"]]
    t, c = np.dtype(TIPO[a["componentType"]]), CONTA[a["type"]]
    return np.ndarray((a["count"], c), t, blob, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or t.itemsize * c, t.itemsize)).copy()


# ---------------------------------------------------------------- o que fica do modelo
SAI = {"cabelo", "pelo"}
partes = []
for m in velho["meshes"]:
    for p in m["primitives"]:
        nome = velho["materials"][p["material"]]["name"]
        if nome in SAI:
            continue
        a = p["attributes"]
        partes.append(
            {
                "nome": nome,
                "mat": velho["materials"][p["material"]],
                "co": dado(a["POSITION"]).astype(float),
                "no": dado(a["NORMAL"]),
                "uv": dado(a["TEXCOORD_0"]),
                "J": dado(a["JOINTS_0"]),
                "W": dado(a["WEIGHTS_0"]),
                "cor": dado(a["COLOR_0"]) if "COLOR_0" in a else None,
                "tri": dado(p["indices"]).ravel(),
                "morfos": {n: dado(t["POSITION"]) for n, t in zip(m.get("extras", {}).get("targetNames", []), p.get("targets", []))},
            }
        )

# ---------------------------------------------------------------- ossos: saem as cordas velhas, entram grade e correntes
cordas = [i for i, o in enumerate(ossos) if o["n"].startswith(("capa", "cabelo"))]
fica = [i for i in range(len(ossos)) if i not in cordas]
novo_de = np.zeros(256, int)
novo_de[fica] = np.arange(len(fica))
nomes = [o["n"] for o in ossos]
eh_capa = np.array([n.startswith("capa") for n in nomes] + [False] * (256 - len(nomes)))
eh_fita = np.array([n.startswith("cabelo") for n in nomes] + [False] * (256 - len(nomes)))
finais = [{**ossos[i], "p": int(novo_de[ossos[i]["p"]]) if ossos[i]["p"] >= 0 else -1} for i in fica]
onde = {o["n"]: i for i, o in enumerate(finais)}
at = lambda n: np.array(finais[onde[n]]["at"], float)  # noqa: E731
molas = {"correntes": [], "panos": [], "colisores": []}


def osso(nome, pai, p):
    finais.append({"n": nome, "p": onde[pai], "at": np.round(p, 5).tolist()})
    onde[nome] = len(finais) - 1
    return onde[nome]


def pesos(J, W, extra):
    """Refaz os índices; `extra` soma pares (ponto, osso, peso) por cima do que já havia fora das cordas."""
    n = len(J)
    cheio = np.zeros((n, len(finais) + 160), np.float32)
    w = W / np.maximum(W.sum(1, keepdims=True), 1)
    corda = eh_capa[J] | eh_fita[J]
    for k in range(4):
        ok = ~corda[:, k]
        np.add.at(cheio, (np.where(ok)[0], novo_de[J[ok, k]]), w[ok, k])
    for i, o, v in extra:
        np.add.at(cheio, (i, o), v)
    top = np.argsort(-cheio, 1)[:, :4]
    k = np.take_along_axis(cheio, top, 1)
    k = np.round(k / np.maximum(k.sum(1, keepdims=True), 1e-9) * 255).astype(int)
    k[:, 0] += 255 - k.sum(1)
    return np.where(k > 0, top, 0).astype(np.uint8), k.astype(np.uint8)


# ---------------------------------------------------------------- a capa vira uma grade
LIN, COL = 9, 7
tem_capa = [(q, eh_capa[q["J"]] & (q["W"] > 0)) for q in partes]
pano = np.concatenate([q["co"][k.any(1)] for q, k in tem_capa]) if any(k.any() for _, k in tem_capa) else np.zeros((0, 3))
grade = None
if len(pano):
    alto, baixo = pano[:, 1].max(), np.percentile(pano[:, 1], 0.5)
    faixa = np.linspace(alto, baixo, 40)
    meio, meia = np.empty(40), np.empty(40)
    for i, y in enumerate(faixa):
        k = np.abs(pano[:, 1] - y) < (alto - baixo) / 30
        a, b = np.percentile(pano[k, 0], (1, 99))
        meio[i], meia[i] = (a + b) / 2, (b - a) / 2
    param = lambda p: ((p[:, 0] - np.interp(-p[:, 1], -faixa, meio)) / np.interp(-p[:, 1], -faixa, meia), (alto - p[:, 1]) / (alto - baixo))  # noqa: E731
    U, V = param(pano)
    arv = cKDTree(np.c_[U, V * 2])
    us, vs = np.linspace(-0.96, 0.96, COL), np.linspace(0.02, 0.985, LIN)
    grade = np.empty((LIN, COL, 3))
    for i, v in enumerate(vs):
        for j, u in enumerate(us):
            _, k = arv.query((u, v * 2), 160)
            grade[i, j] = np.median(pano[k], 0)
            grade[i, j, 0] = np.interp(alto - v * (alto - baixo) if False else -(alto - v * (alto - baixo)), -faixa, meio) + u * np.interp(-(alto - v * (alto - baixo)), -faixa, meia)
            grade[i, j, 1] = alto - v * (alto - baixo)
    for _ in range(2):  # a grade segue o volume, não cada prega
        grade[:, 1:-1, 2] = (grade[:, :-2, 2] + 2 * grade[:, 1:-1, 2] + grade[:, 2:, 2]) / 4
    ids = np.array([[osso(f"pano{i}.{j}", "spine01", grade[i, j]) for j in range(COL)] for i in range(LIN)])
    molas["panos"].append({"linhas": LIN, "colunas": COL, "ossos": ids.ravel().tolist(), "pai": onde["spine01"], "rigidez": 0.014, "arrasto": 0.05, "peso": 1.0, "raio": 0.035})

    def na_grade(p):
        u, v = param(p)
        a = np.clip((u + 0.96) / 1.92 * (COL - 1), 0, COL - 1 - 1e-6)
        b = np.clip((v - vs[0]) / (vs[-1] - vs[0]) * (LIN - 1), 0, LIN - 1 - 1e-6)
        ja, ib = a.astype(int), b.astype(int)
        fa, fb = a - ja, b - ib
        return [(ids[ib, ja], (1 - fa) * (1 - fb)), (ids[ib, ja + 1], fa * (1 - fb)), (ids[ib + 1, ja], (1 - fa) * fb), (ids[ib + 1, ja + 1], fa * fb)]

# ---------------------------------------------------------------- cabelo
cadeias = yup(H["cabelo_correntes"])
juntas = cadeias.shape[1] - 1 if len(cadeias) else 0
primeira = len(finais)
for c, p in enumerate(cadeias):
    pai = "head"
    for j in range(juntas):
        osso(f"mecha{c}.{j}", pai, p[j])
        pai = f"mecha{c}.{j}"
    molas["correntes"].append({"ossos": [onde[f"mecha{c}.{j}"] for j in range(juntas)], "ponta": np.round(p[-1], 5).tolist(), "pai": onde["head"]})

# fitas de tecido presas à cabeça (bandana) viram uma corrente cada
fitas = [(q, eh_fita[q["J"]] & (q["W"] > 0)) for q in partes]
for q, k in fitas:
    if not k.any():
        continue
    sel = np.where(k.any(1))[0]
    y = q["co"][sel, 1]
    topo, fundo = y.max(), y.min()
    lin = np.linspace(topo - 0.02, fundo, 6)
    p = np.array([np.median(q["co"][sel][np.abs(y - v) < (topo - fundo) / 9], 0) for v in lin])
    pai = "head"
    for j in range(5):
        osso(f"fita.{j}", pai, p[j])
        pai = f"fita.{j}"
    molas["correntes"].append({"ossos": [onde[f"fita.{j}"] for j in range(5)], "ponta": np.round(p[5], 5).tolist(), "pai": onde["head"], "tipo": "fita"})
    q["fita"] = (sel, topo, fundo)

for c in ficha.pop("cordoes", []):  # cordões que o próprio modelo já traz
    molas["correntes"].append({"ossos": [onde[n] for n in c["ossos"]], "ponta": c["ponta"], "pai": onde[c["pai"]], "tipo": "fita"})

for q, k in tem_capa:
    extra = []
    if k.any():
        i = np.where(k.any(1))[0]
        w = q["W"] / np.maximum(q["W"].sum(1, keepdims=True), 1)
        quanto = (w * k)[i].sum(1)
        # a gola segue o corpo; o resto é todo da grade
        extra += [(i, o, v * quanto) for o, v in na_grade(q["co"][i])]
    if "fita" in q:
        sel, topo, fundo = q["fita"]
        w = q["W"] / np.maximum(q["W"].sum(1, keepdims=True), 1)
        quanto = (w * eh_fita[q["J"]])[sel].sum(1)
        s = np.clip((topo - q["co"][sel, 1]) / (topo - fundo), 0, 1) * 5
        a = np.clip(np.floor(s - 0.5), -1, 4).astype(int)
        b = np.clip(s - 0.5 - np.floor(s - 0.5), 0, 1)
        nome = lambda j: np.where(j < 0, onde["head"], onde["fita.0"] + np.minimum(j, 4))  # noqa: E731
        extra += [(sel, nome(a), (1 - b) * quanto), (sel, nome(a + 1), b * quanto)]
    q["J"], q["W"] = pesos(q["J"], q["W"], extra)

# ---------------------------------------------------------------- volumes do corpo
corpo = [(q["co"], q["J"], q["W"] / 255.0) for q in partes if q["nome"] not in ("olho", "traco")]
P = np.concatenate([c[0] for c in corpo])
dono = np.concatenate([c[1][np.arange(len(c[1])), c[2].argmax(1)] for c in corpo])
nome_de = np.array([o["n"] for o in finais])[dono]
meio_ = lambda a, b, f=0.5: at(a) * (1 - f) + at(b) * f  # noqa: E731


def volume(quem, a, b, ossos_a, ossos_b, donos, corte=82, lado_x=None, tras=True, folga=0.0):
    """Cápsula de `a` a `b`; o raio vem da própria roupa. Cada ponta anda com a média dos ossos dados."""
    a, b = np.array(a, float), np.array(b, float)
    k = np.array([n.startswith(donos) for n in nome_de])
    q = P[k]
    ab = b - a
    t = (q - a) @ ab / (ab @ ab)
    d = q - a - np.clip(t, 0, 1)[:, None] * ab
    ok = (t > -0.05) & (t < 1.05)
    if tras:
        ok &= d[:, 2] < 0.02
    if lado_x is not None:
        ok &= np.abs(d[:, 0]) < lado_x
    if ok.sum() < 12:
        return
    r = float(np.percentile(np.linalg.norm(d[ok], axis=1), corte)) + folga
    molas["colisores"].append({"n": quem, "a": [[onde[o], np.round(a, 4).tolist()] for o in ossos_a], "b": [[onde[o], np.round(b, 4).tolist()] for o in ossos_b], "r": round(r, 4)})


TRONCO = ("spine", "clavicle", "shoulder", "pelvis", "root", "neck")
quadril, peito = at("spine05"), at("spine01")
ombro = at("clavicle.L")[1]
largo = abs(at("upperarm01.L")[0])
for s, q in (("m", 0.0), ("e", 0.52), ("d", -0.52)):
    x = largo * q
    volume(f"tronco.{s}", [x * 0.72, quadril[1], quadril[2] * 0.5], [x, ombro - 0.05, peito[2] * 0.5], ["spine05"], ["spine01"], TRONCO, 84, 0.10)
for s in "LR":
    volume(f"coxa.{s}", at(f"upperleg01.{s}"), at(f"lowerleg01.{s}"), [f"upperleg01.{s}"], [f"upperleg01.{s}"], (f"upperleg01.{s}", f"upperleg02.{s}", "pelvis"), 80, None, True)
    volume(f"canela.{s}", at(f"lowerleg01.{s}"), at(f"foot.{s}"), [f"lowerleg01.{s}"], [f"lowerleg01.{s}"], (f"lowerleg01.{s}", f"lowerleg02.{s}", f"foot.{s}"), 80, None, True)
    volume(f"braco.{s}", at(f"upperarm01.{s}"), at(f"lowerarm01.{s}"), [f"upperarm01.{s}"], [f"upperarm01.{s}"], (f"upperarm01.{s}", f"upperarm02.{s}"), 70, None, False)
    volume(f"antebraco.{s}", at(f"lowerarm01.{s}"), at(f"wrist.{s}"), [f"lowerarm01.{s}"], [f"lowerarm01.{s}"], (f"lowerarm01.{s}", f"lowerarm02.{s}"), 70, None, False)
# o vão entre as pernas também não é passagem para a capa
j = (at("lowerleg01.L") + at("lowerleg01.R")) / 2
raio = float(np.mean([c["r"] for c in molas["colisores"] if c["n"].startswith("coxa")] or [0.16]))
molas["colisores"].append({"n": "entre", "a": [[onde["root"], np.round(quadril - [0, 0.10, 0], 4).tolist()]], "b": [[onde[f"lowerleg01.{s}"], np.round(at(f"lowerleg01.{s}"), 4).tolist()] for s in "LR"], "r": round(raio * 0.95, 4)})
centro, tam = yup(H["centro"]), float(H["tam"])
volume("cabeca", centro + [0, tam * 0.10, -0.02], centro + [0, -tam * 0.12, 0.01], ["head"], ["head"], ("head",), 40, None, False)
volume("pescoco", at("neck01"), at("neck03"), ["neck01"], ["neck03"], ("neck",), 55, None, False)

# ---------------------------------------------------------------- grava
saida = bytearray()
vistas, acessos, malhas, mats, texs, imgs = [], [], [], [], [], []


def parte(b, alvo=None, passo=None):
    global saida
    saida += b"\0" * (-len(saida) % 4)
    v = {"buffer": 0, "byteOffset": len(saida), "byteLength": len(b)}
    if alvo:
        v["target"] = alvo
    if passo:
        v["byteStride"] = passo
    vistas.append(v)
    saida += b
    return len(vistas) - 1


def poe(a, kind, code, norm=False, alvo=34962, **mais):
    a = np.ascontiguousarray(a)
    if alvo == 34962 and a.shape[1] * a.itemsize % 4:
        a = np.c_[a, np.zeros((len(a), (4 - a.shape[1] * a.itemsize % 4) // a.itemsize), a.dtype)]
    acessos.append({"bufferView": parte(a.tobytes(), alvo, a.shape[1] * a.itemsize if alvo == 34962 else None), "componentType": code, "normalized": norm, "count": len(a), "type": kind, **mais})
    return len(acessos) - 1


def imagem(b):
    imgs.append({"bufferView": parte(b), "mimeType": "image/webp"})
    texs.append({"extensions": {"EXT_texture_webp": {"source": len(imgs) - 1}}, "sampler": 0})
    return len(texs) - 1


usa = {}


def textura(info):
    if info is None:
        return None
    if info["index"] not in usa:
        im = velho["images"][velho["textures"][info["index"]]["extensions"]["EXT_texture_webp"]["source"]]
        v = velho["bufferViews"][im["bufferView"]]
        b = blob[v.get("byteOffset", 0) : v.get("byteOffset", 0) + v["byteLength"]]
        if lado:
            o = io.BytesIO()
            Image.open(io.BytesIO(b)).resize((lado, lado), Image.LANCZOS).save(o, "WEBP", quality=84, method=5)
            b = o.getvalue()
        usa[info["index"]] = imagem(b)
    return {"index": usa[info["index"]]}


def malha(nome, mat, co, no, uv, J, W, tri, cor=None, fio=None, morfos=None):
    co = co.astype(np.float32)
    a = {
        "POSITION": poe(co, "VEC3", 5126, min=co.min(0).tolist(), max=co.max(0).tolist()),
        "NORMAL": poe(no[:, :3].astype(np.int8), "VEC3", 5120, True),
        "TEXCOORD_0": poe(uv.astype(np.uint16), "VEC2", 5123, True),
        "JOINTS_0": poe(J, "VEC4", 5121),
        "WEIGHTS_0": poe(W, "VEC4", 5121, True),
    }
    if cor is not None:
        a["COLOR_0"] = poe(cor.astype(np.uint8), "VEC4", 5121, True)
    if fio is not None:
        a["_FIO"] = poe(fio.astype(np.int8), "VEC3", 5120, True)
    alvos = []
    for m in (morfos or {}).values():
        m = m.astype(np.float32)
        alvos.append({"POSITION": poe(m, "VEC3", 5126, min=m.min(0).tolist(), max=m.max(0).tolist())})
    ix = poe(tri.astype(np.uint32).reshape(-1, 1), "SCALAR", 5125, alvo=34963)
    mats.append(mat)
    prim = {"attributes": a, "indices": ix, "material": len(mats) - 1} | ({"targets": alvos} if alvos else {})
    malhas.append({"name": nome, "primitives": [prim]} | ({"extras": {"targetNames": list(morfos)}, "weights": [0] * len(alvos)} if alvos else {}))


for q in partes:
    m = json.loads(json.dumps(q["mat"]))
    pbr = m.get("pbrMetallicRoughness", {})
    for k in ("baseColorTexture", "metallicRoughnessTexture"):
        if k in pbr:
            pbr[k] = textura(pbr[k])
    for k in ("normalTexture", "occlusionTexture", "emissiveTexture"):
        if k in m:
            m[k] = textura(m[k])
    malha(q["nome"], m, q["co"], q["no"], q["uv"], q["J"], q["W"], q["tri"], q["cor"], None, q["morfos"])
fio = Image.open(fio_)
o = io.BytesIO()
(fio.resize((512, 512), Image.LANCZOS) if lado else fio).save(o, "WEBP", quality=92, method=6)
fio_id = imagem(o.getvalue())
tris = 0
for grupo in ("cabelo", "barba"):
    if f"{grupo}_co" not in H:
        continue
    h = lambda k: H[f"{grupo}_{k}"]  # noqa: B023, E731
    n = len(h("co"))
    J, W = np.zeros((n, 4), np.uint8), np.zeros((n, 4), np.uint8)
    dono_ = np.where(h("ossos") < 0, onde["head"], primeira + h("ossos")) if grupo == "cabelo" else np.full((n, 2), onde["head"])
    J[:, :2] = dono_
    a = np.round(h("valor")[:, 0] * 255).astype(int)
    W[:, 0], W[:, 1] = a, 255 - a
    J[W == 0] = 0
    cor = np.c_[np.sqrt(np.clip(h("cor"), 0, 1)), h("ao")] * 255 + 0.5
    mat = {"name": "mecha", "doubleSided": True, "extras": {"rasgo": round(float(h("rasgo")), 3)}, "pbrMetallicRoughness": {"baseColorTexture": {"index": fio_id}, "metallicFactor": 0, "roughnessFactor": 0.5}}
    if "cabelo" in ficha.get("cores", {}):  # skin base: a cor é escolhida na hora
        mat["extras"]["canal"] = "cabelo"
        mat["pbrMetallicRoughness"]["baseColorFactor"] = [round(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4, 4) for x in (int(ficha["cores"]["cabelo"][i : i + 2], 16) / 255 for i in (1, 3, 5))] + [1]
    morfos = {k[len("barba_x_") :]: yup(H[k]) for k in H.files if k.startswith("barba_x_")} if grupo == "barba" else None
    malha(grupo, mat, yup(h("co")), np.round(yup(h("no")) * 127), np.round(np.clip(h("uv"), 0, 1) * 65535), J, W, h("tri").ravel(), cor.clip(0, 255), np.round(yup(h("fio")) * 127), morfos)
    tris += len(h("tri"))

nos = []
for b in finais:
    cima = np.array(finais[b["p"]]["at"]) if b["p"] >= 0 else np.zeros(3)
    nos.append({"name": b["n"], "translation": (np.array(b["at"]) - cima).round(5).tolist()})
for i, b in enumerate(finais):
    if b["p"] >= 0:
        nos[b["p"]].setdefault("children", []).append(i)
inv = np.tile(np.eye(4), (len(finais), 1, 1))
inv[:, 3, :3] = -np.array([b["at"] for b in finais])
ibm = poe(inv.astype(np.float32).reshape(-1, 16), "MAT4", 5126, alvo=None)
primeiro = len(nos)
nos += [{"name": m["name"], "mesh": i, "skin": 0} for i, m in enumerate(malhas)]
doc = {
    "asset": velho["asset"],
    "extensionsUsed": ["KHR_mesh_quantization", "EXT_texture_webp"],
    "extensionsRequired": ["KHR_mesh_quantization", "EXT_texture_webp"],
    "scene": 0,
    "scenes": [{"nodes": [0] + list(range(primeiro, len(nos)))}],
    "nodes": nos,
    "skins": [{"joints": list(range(len(finais))), "inverseBindMatrices": ibm, "skeleton": 0}],
    "meshes": malhas,
    "materials": mats,
    "textures": texs,
    "images": imgs,
    "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 33071}],
    "accessors": acessos,
    "bufferViews": vistas,
}
saida += b"\0" * (-len(saida) % 4)
doc["buffers"] = [{"byteLength": len(saida)}]
text = json.dumps(doc, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
open(sai, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(saida)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(saida), 0x004E4942) + saida)
if len(finais) > 255:
    raise SystemExit(f"ossos demais: {len(finais)}")
ficha["ossos"], ficha["molas"] = finais, molas
json.dump(ficha, open(sai_ficha, "w"), separators=(",", ":"))
print("ENCAIXOU", sai.split("/")[-1], len(finais), "ossos", tris, "triângulos de fio", round(len(saida) / 1e6, 2), "MB", [(c["n"], c["r"]) for c in molas["colisores"]])
