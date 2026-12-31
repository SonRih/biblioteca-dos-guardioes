"""python base.py <HairSample_Male.vrm> <emblema.png> <corpo m|f> <saida.glb> <saida.json> <cabeca.npz> — a skin base.

Parte de um modelo em domínio público (CC0, VRoid Project / pixiv) e o traz para o nosso esqueleto, com as nossas
proporções, sombra de contato, emblema e texturas neutras: cada peça recebe a cor por cima, na hora. O cabelo do
modelo não vem junto; quem penteia é `cabeleira.py`.
"""

import io
import json
import struct
import sys

import bpy  # noqa: F401  (traz o mathutils)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageFilter

entra, emblema, corpo, sai, sai_ficha, sai_cabeca = sys.argv[1:7]
raw = open(entra, "rb").read()
n0 = struct.unpack("<I", raw[12:16])[0]
doc, blob = json.loads(raw[20 : 20 + n0]), raw[28 + n0 :]
TIPO = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CONTA = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
ESCALA = 1.70
GIRA = np.array([-ESCALA, ESCALA, -ESCALA])  # o padrão antigo olha para -Z


def dado(i):
    a = doc["accessors"][i]
    v = doc["bufferViews"][a["bufferView"]]
    t, c = np.dtype(TIPO[a["componentType"]]), CONTA[a["type"]]
    return np.ndarray((a["count"], c), t, blob, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or t.itemsize * c, t.itemsize)).copy()


nos = doc["nodes"]
pai_ = {c: i for i, n in enumerate(nos) for c in n.get("children", [])}
mundo = lambda i: np.array(nos[i].get("translation", [0, 0, 0]), float) + (mundo(pai_[i]) if i in pai_ else 0)  # noqa: E731
DELE = {n["name"]: mundo(i) * GIRA for i, n in enumerate(nos)}

# ---------------------------------------------------------------- esqueleto: os nomes são os nossos
MAPA = {"C_Hips": "root", "C_Spine": "spine05", "C_Chest": "spine03", "C_UpperChest": "spine01", "C_Neck": "neck01", "C_Head": "head"}
for s in "LR":
    MAPA |= {f"{s}_Shoulder": f"clavicle.{s}", f"{s}_UpperArm": f"upperarm01.{s}", f"{s}_LowerArm": f"lowerarm01.{s}", f"{s}_Hand": f"wrist.{s}", f"{s}_UpperLeg": f"upperleg01.{s}", f"{s}_LowerLeg": f"lowerleg01.{s}", f"{s}_Foot": f"foot.{s}"}
    MAPA |= {f"{s}_{d}{k}": f"finger{i}-{k}.{s}" for i, d in enumerate(("Thumb", "Index", "Middle", "Ring", "Little"), 1) for k in (1, 2, 3)}
at = {nosso: DELE[f"J_Bip_{dele}"] for dele, nosso in MAPA.items()}
PAI = {"spine05": "root", "spine04": "spine05", "spine03": "spine04", "spine02": "spine03", "spine01": "spine02", "neck01": "spine01", "neck02": "neck01", "neck03": "neck02", "head": "neck03"}
entre = lambda a, b, f: at[a] * (1 - f) + at[b] * f  # noqa: E731
at |= {"spine04": entre("spine05", "spine03", 0.5), "spine02": entre("spine03", "spine01", 0.5), "neck02": entre("neck01", "head", 0.35), "neck03": entre("neck01", "head", 0.7)}
for s in "LR":
    at |= {f"pelvis.{s}": entre("root", f"upperleg01.{s}", 0.5), f"shoulder01.{s}": entre(f"clavicle.{s}", f"upperarm01.{s}", 0.8)}
    at |= {f"upperarm02.{s}": entre(f"upperarm01.{s}", f"lowerarm01.{s}", 0.5), f"lowerarm02.{s}": entre(f"lowerarm01.{s}", f"wrist.{s}", 0.5)}
    at |= {f"upperleg02.{s}": entre(f"upperleg01.{s}", f"lowerleg01.{s}", 0.5), f"lowerleg02.{s}": entre(f"lowerleg01.{s}", f"foot.{s}", 0.5)}
    cadeia = ["spine01", "clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist"]
    PAI |= {f"{b}.{s}": a if a == "spine01" else f"{a}.{s}" for a, b in zip(cadeia, cadeia[1:])}
    cadeia = ["root", "pelvis", "upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot"]
    PAI |= {f"{b}.{s}": a if a == "root" else f"{a}.{s}" for a, b in zip(cadeia, cadeia[1:])}
    PAI |= {f"finger{i}-{k}.{s}": f"wrist.{s}" if k == 1 else f"finger{i}-{k - 1}.{s}" for i in range(1, 6) for k in (1, 2, 3)}
# os cordões do capuz balançam; as pontas vêm do próprio modelo
CORDAO = {"L": "1", "R": "2"}
for s, i in CORDAO.items():
    at |= {f"fita{i}.0": DELE[f"J_Sec_{s}_HoodString1"], f"fita{i}.1": DELE[f"J_Sec_{s}_HoodString2"]}
    PAI |= {f"fita{i}.0": "spine01", f"fita{i}.1": f"fita{i}.0"}
PONTA = {i: DELE[f"J_Sec_{s}_HoodString2_end"] for s, i in CORDAO.items()}
ORDEM = ["root"]
while len(ORDEM) < len(at):
    ORDEM += [b for b in at if b not in ORDEM and PAI.get(b) in ORDEM]
onde = {b: i for i, b in enumerate(ORDEM)}


def nosso(nome):
    """De quem é o peso de cada osso do modelo original."""
    if nome.startswith("J_Bip_"):
        return "foot." + nome[6] if "ToeBase" in nome else MAPA.get(nome[6:].removesuffix("_end"), "root")
    if "HoodString" in nome:
        i = CORDAO[nome[6]]
        return f"fita{i}.{0 if nome.endswith('1') else 1}"
    return {"J_Sec_C": "spine01"}.get(nome[:7], "head")


# ---------------------------------------------------------------- proporções: adulto, em dois corpos
um = np.ones(3)
JEITO = {
    "m": {"altura": 1.0, "ombro": 1.05, "head": 0.97 * um, "tronco": [1.03, 1, 1.02], "quadril": [1.0, 1, 1.0], "pescoco": [1.04, 1, 1.04], "braco": [1.02, 1.04, 1.04], "mao": 1.03 * um, "perna": [1.03, 1.03, 1.03]},
    "f": {"altura": 0.955, "ombro": 0.89, "head": 0.985 * um, "tronco": [0.92, 1, 0.93], "quadril": [1.02, 1, 1.0], "pescoco": [0.86, 1.02, 0.86], "braco": [0.97, 0.90, 0.90], "mao": 0.92 * um, "perna": [0.97, 1.03, 0.96]},
}[corpo]


def medida(b):
    if b.startswith(("neck",)):
        return JEITO["pescoco"]
    if b == "head":
        return JEITO["head"]
    if b.startswith(("upperarm", "lowerarm")):
        return JEITO["braco"]
    if b.startswith(("wrist", "finger")):
        return JEITO["mao"]
    if b.startswith(("upperleg", "lowerleg", "foot")):
        return JEITO["perna"]
    if b.startswith(("root", "pelvis")):
        return JEITO["quadril"]
    return JEITO["tronco"]


mede = {b: np.array(medida(b), float) for b in ORDEM}
novo = {}
for b in ORDEM:
    p = PAI.get(b)
    if p is None:
        novo[b] = at[b].copy()
        continue
    passo = at[b] - at[p]
    if b.startswith(("clavicle", "shoulder01", "upperarm01")):
        passo = passo * [JEITO["ombro"] / (mede[p][0] if p == "spine01" else 1), 1, 1]
    novo[b] = novo[p] + passo * (mede[p] if not b.startswith(("shoulder01", "upperarm01")) else 1)
A0, A1, S_ = (np.array([d[b] for b in ORDEM]) for d in (at, novo, mede))


def molda(co, J, W):
    """Cada ponto anda com os ossos dele até a proporção nova."""
    return np.einsum("nk,nkj->nj", W, (co[:, None] - A0[J]) * S_[J] + A1[J])


# ---------------------------------------------------------------- malhas
partes = []
for mi in (0, 1):
    m = doc["meshes"][mi]
    junta = [nosso(nos[j]["name"]) for j in doc["skins"][nos[mi]["skin"]]["joints"]]
    dono = np.array([onde[j] for j in junta])
    for p in m["primitives"]:
        nome = doc["materials"][p["material"]]["name"]
        if any(k in nome for k in ("Eyelash", "EyeExtra")):  # vazio e desenho de expressão que não usamos
            continue
        a, tri = p["attributes"], dado(p["indices"]).ravel()
        usa, tri = np.unique(tri, return_inverse=True)
        co, J, W = dado(a["POSITION"])[usa] * GIRA, dono[dado(a["JOINTS_0"])[usa]], dado(a["WEIGHTS_0"])[usa].astype(float)
        W /= W.sum(1, keepdims=True)
        morfo = {}
        if mi == 0:
            nomes = m.get("extras", p.get("extras", {}))["targetNames"]
            quer = {"piscar": {"EYE_Close": 1}, "raiva": {"BRW_Angry": 1, "EYE_Angry": 0.8, "MTH_Angry": 0.5}, "sorriso": {"MTH_Fun": 1, "BRW_Fun": 0.5, "EYE_Joy": 0.12}, "grito": {"MTH_A": 1.0, "BRW_Angry": 0.4}, "desdem": {"MTH_Up": 0.4, "EYE_Close": 0.22, "BRW_Surprised": 0.35}}
            for n, mistura in quer.items():
                soma = sum(dado(p["targets"][next(i for i, t in enumerate(nomes) if t.endswith("Fcl_" + k))]["POSITION"])[usa] * f for k, f in mistura.items())
                morfo[n] = soma * GIRA
        partes.append({"nome": nome, "co": co, "no": dado(a["NORMAL"])[usa] * np.sign(GIRA), "uv": dado(a["TEXCOORD_0"])[usa], "J": J, "W": W, "tri": tri.reshape(-1, 3), "morfo": morfo})

for q in partes:
    # a segunda metade do antebraço acompanha a torção do pulso
    for s in "LR":
        a, b = onde[f"lowerarm01.{s}"], onde[f"lowerarm02.{s}"]
        t = np.clip((np.abs(q["co"][:, 0]) - abs(at[f"lowerarm01.{s}"][0])) / abs(at[f"wrist.{s}"][0] - at[f"lowerarm01.{s}"][0]), 0, 1)
        t = np.clip((t - 0.25) / 0.6, 0, 1)
        meu = q["J"] == a
        if meu.any():
            peso = (q["W"] * meu).sum(1)
            q["W"] = np.where(meu, 0, q["W"])
            q["J"], q["W"] = np.c_[q["J"], np.full((len(t), 2), (a, b))], np.c_[q["W"], peso * (1 - t), peso * t]
    base = molda(q["co"], q["J"], q["W"])
    q["morfo"] = {n: molda(q["co"] + d, q["J"], q["W"]) - base for n, d in q["morfo"].items()}
    q["co"] = base
chao = min(q["co"][:, 1].min() for q in partes)
for q in partes:
    q["co"][:, 1] -= chao
    q["co"] *= JEITO["altura"]
    q["morfo"] = {n: d * JEITO["altura"] for n, d in q["morfo"].items()}
A1[:, 1] -= chao
A1 *= JEITO["altura"]
osso = {b: A1[i] for b, i in onde.items()}
ponta = {i: (molda(PONTA[i][None], np.array([[onde[f"fita{i}.1"]]]), np.ones((1, 1)))[0] - [0, 0, 0]) for i in PONTA}


def separa(nome, quais, novo_nome):
    """Tira parte dos triângulos de uma peça para uma peça nova."""
    q = next(x for x in partes if x["nome"] == nome)
    k = quais(q)
    partes.append({**q, "nome": novo_nome, "tri": q["tri"][k]})
    q["tri"] = q["tri"][~k]


def fica(q, k):
    q["tri"] = q["tri"][k]


uv_ = lambda q: q["uv"][q["tri"]].mean(1)  # noqa: E731
da = lambda q, *b: np.isin(q["J"], [onde[x] for x in ORDEM if x.startswith(b)])  # noqa: E731
TOPO, CALCA, CORPO_, SAPATO = "M00_006_01_Tops_01_CLOTH", "M00_001_01_Bottoms_01_CLOTH", "M00_001_01_Body_00_SKIN", "M00_001_01_Shoes_01_CLOTH"
separa(TOPO, lambda q: ((q["W"] * da(q, "fita")).sum(1)[q["tri"]] > 0.3).any(1) & (np.abs(uv_(q)[:, 0] - 0.5) < 0.2) & (uv_(q)[:, 1] > 0.40), "cordao")
separa(TOPO, lambda q: (np.abs(uv_(q)[:, 0] - 0.5) > 0.19) & (uv_(q)[:, 1] < 0.50), "manga")
separa(TOPO, lambda q: (np.abs(uv_(q)[:, 0] - 0.5) < 0.27) & (uv_(q)[:, 1] < 0.43), "capuz")
cabeca_ = []
for q in partes:
    if q["nome"] != CORPO_:
        continue
    # pele que a roupa cobre só atrapalha: atravessa o pano quando o corpo dobra
    mao = (q["W"] * da(q, "wrist", "finger")).sum(1) > 0.35
    alto = q["co"][:, 1] > osso["neck01"][1] - 0.13
    fica(q, (mao | alto)[q["tri"]].all(1))
partes = [q for q in partes if len(q["tri"])]

# ---------------------------------------------------------------- emblema no peito e nas costas
Y = np.array([0, 1.0, 0])


def decalque(nome, centro, lado, frente):
    """Um quadrado da roupa, com a figura projetada de frente, um fio acima do pano."""
    q = next(x for x in partes if x["nome"] == TOPO)
    c = q["co"][q["tri"]].mean(1)
    n = np.cross(q["co"][q["tri"][:, 1]] - q["co"][q["tri"][:, 0]], q["co"][q["tri"][:, 2]] - q["co"][q["tri"][:, 0]])
    k = (np.abs(c[:, 0] - centro[0]) < lado * 0.85) & (np.abs(c[:, 1] - centro[1]) < lado * 0.85) & (c[:, 2] * frente > 0) & (n[:, 2] * frente > 0)
    tri = q["tri"][k]
    d = (q["co"] - centro) / lado
    uv = np.c_[0.5 + d[:, 0] * frente, 0.5 - d[:, 1]]
    partes.append({**q, "nome": nome, "tri": tri, "uv": uv, "co": q["co"] + q["no"] * 0.0035})


peito = osso["spine01"]
decalque("emblema", np.array([osso["clavicle.L"][0] * 1.7, peito[1] + 0.005, 0]), 0.115, 1)
decalque("emblema", np.array([0, peito[1] - 0.10, 0]), 0.30, -1)

# ---------------------------------------------------------------- sombra de contato, por ponto
solidos, tris_, n = [], [], 0
for q in partes:
    if q["nome"] in ("emblema",):
        continue
    solidos.append(q["co"])
    tris_.append(q["tri"] + n)
    n += len(q["co"])
arvore = BVHTree.FromPolygons([tuple(p) for p in np.concatenate(solidos)], [tuple(map(int, t)) for t in np.concatenate(tris_)])
rnd = np.random.default_rng(1)
r, a = np.sqrt(rnd.uniform(size=40)), rnd.uniform(size=40) * 2 * np.pi
HEMI = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - r**2)]


def sombra(q, alcance):
    out = np.ones(len(q["co"]))
    for i in np.unique(q["tri"]):
        nn = q["no"][i] / np.linalg.norm(q["no"][i])
        x = np.cross(nn, (0, 0, 1) if abs(nn[2]) < 0.9 else (1, 0, 0))
        x /= np.linalg.norm(x)
        p, hit = Vector(q["co"][i] + nn * 0.004), 0.0
        for w in HEMI @ np.array([x, np.cross(nn, x), nn]):
            d = arvore.ray_cast(p, Vector(w), alcance)[3]
            if d is not None:
                hit += 1 - d / alcance
        out[i] = 1 - hit / len(HEMI)
    return out


# ---------------------------------------------------------------- texturas neutras: a cor entra por cima
def figura(nome):
    im = next(i for i in doc["images"] if i.get("name") == nome)
    v = doc["bufferViews"][im["bufferView"]]
    return np.asarray(Image.open(io.BytesIO(blob[v.get("byteOffset", 0) :][: v["byteLength"]])).convert("RGBA"), float) / 255


lum = lambda a: a[..., :3] @ [0.30, 0.59, 0.11]  # noqa: E731


def neutra(a, alto, cor=0.25, gama=1.0, piso=0.0):
    """Fica só o desenho: claro e escuro em volta de 1, com um resto da cor original."""
    l = np.clip(lum(a) / alto, 0, 1.0) ** gama * (1 - piso) + piso
    tom = a[..., :3] / np.maximum(lum(a)[..., None], 1e-3)
    return np.dstack([np.clip(l[..., None] * (1 - cor + cor * tom), 0, 1), a[..., 3]])


PELE = np.array([0.965, 0.845, 0.760])
rosto, corpo_ = figura("M00_000_00_Face_00"), figura("M00_001_00_Body_00")
iris = figura("M00_000_00_EyeIris_00")
l = lum(iris)
iris_ = np.dstack([np.repeat((np.clip((l - 0.02) / 0.50, 0, 1) ** 0.62)[..., None], 3, 2), iris[..., 3]])
branco = figura("M00_000_00_EyeWhite_00")
branco[..., :3] = np.clip(0.30 * branco[..., :3] + 0.70 * lum(branco)[..., None] * np.array([1.05, 1.06, 1.10]), 0, 1) ** 0.75
IMAGENS = {
    "rosto": (np.dstack([np.clip(rosto[..., :3] / PELE, 0, 1), rosto[..., 3]]), 1024),
    "corpo": (np.dstack([np.clip(corpo_[..., :3] / PELE, 0, 1), corpo_[..., 3]]), 1024),
    "topo": (neutra(figura("M00_006_01_Tops_01"), 0.93, 0.25, 1.5), 1536),
    "calca": (neutra(figura("M00_001_01_Bottoms_01"), 0.34, 0.10, 0.55, 0.10), 1024),
    "sapato": (neutra(figura("M00_001_01_Shoes_01"), 0.42, 0.0, 0.42, 0.10), 512),
    "iris": (iris_, 512),
    "branco": (branco, 512),
    "brilho": (figura("M00_000_00_EyeHighlight_00"), 512),
    "sobrancelha": (np.dstack([np.ones(figura("M00_000_00_FaceBrow_00").shape[:2] + (3,)), figura("M00_000_00_FaceBrow_00")[..., 3]]), 512),
    "cilio": (figura("M00_000_00_FaceEyeline_00"), 1024),
    "boca": (figura("M00_000_00_FaceMouth_00"), 256),
    "emblema": (np.asarray(Image.open(emblema).convert("RGBA"), float) / 255, 256),
}
hexa = lambda h: [round(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4, 4) for x in (int(h[i : i + 2], 16) / 255 for i in (1, 3, 5))] + [1]  # noqa: E731
# peça → classe de luz, textura, canal de cor (o que a pessoa escolhe), cor de partida, transparência
PECAS = {
    "M00_000_00_Face_00_SKIN": ("pele", "rosto", "pele", None),
    CORPO_: ("pele", "corpo", "pele", None),
    "M00_000_00_EyeWhite_00_EYE": ("olho", "branco", None, None),
    "M00_000_00_EyeIris_00_EYE": ("olho", "iris", "olhos", "BLEND"),
    "M00_000_00_EyeHighlight_00_EYE": ("olho", "brilho", None, "BLEND"),
    "M00_000_00_FaceMouth_00_FACE": ("traco", "boca", None, None),
    "M00_000_00_FaceBrow_00_FACE": ("traco", "sobrancelha", "sobrancelha", "BLEND"),
    "M00_000_00_FaceEyeline_00_FACE": ("traco", "cilio", "cilio", "BLEND"),
    TOPO: ("pano", "topo", "blusa", None),
    "manga": ("pano", "topo", "detalhe", None),
    "capuz": ("pano", "topo", "blusa", None),
    "cordao": ("pano", "topo", "cordao", None),
    CALCA: ("pano", "calca", "calca", None),
    SAPATO: ("couro", "sapato", "sapato", None),
    "emblema": ("pano", "emblema", None, "BLEND"),
}
CORES = {"cabelo": "#5a4034" if corpo == "m" else "#8a4636", "pele": "#f3cfb4", "olhos": "#3fa9d6", "sobrancelha": "#2b211f", "cilio": "#241a1c", "blusa": "#4a5468", "detalhe": "#23272f", "cordao": "#f0a63a", "calca": "#3a4358", "sapato": "#e9e6e0"}

# ---------------------------------------------------------------- grava
saida, vistas, acessos, malhas, mats, texs, imgs = bytearray(), [], [], [], [], [], []


def parte(b, alvo=None, passo=None):
    global saida
    saida += b"\0" * (-len(saida) % 4)
    vistas.append({"buffer": 0, "byteOffset": len(saida), "byteLength": len(b)} | ({"target": alvo} if alvo else {}) | ({"byteStride": passo} if passo else {}))
    saida += b
    return len(vistas) - 1


def poe(a, kind, code, norm=False, alvo=34962, **mais):
    a = np.ascontiguousarray(a)
    if alvo == 34962 and a.shape[1] * a.itemsize % 4:
        a = np.c_[a, np.zeros((len(a), (4 - a.shape[1] * a.itemsize % 4) // a.itemsize), a.dtype)]
    acessos.append({"bufferView": parte(a.tobytes(), alvo, a.shape[1] * a.itemsize if alvo == 34962 else None), "componentType": code, "normalized": norm, "count": len(a), "type": kind, **mais})
    return len(acessos) - 1


feitas = {}


def textura(nome):
    if nome not in feitas:
        a, lado = IMAGENS[nome]
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
        alto = max(round(lado * im.height / im.width), 1)
        im = im.resize((lado, alto), Image.LANCZOS)
        if np.asarray(im)[..., 3].min() > 250:
            im = im.convert("RGB")
        o = io.BytesIO()
        im.save(o, "WEBP", quality=88, method=6)
        imgs.append({"bufferView": parte(o.getvalue()), "mimeType": "image/webp"})
        texs.append({"extensions": {"EXT_texture_webp": {"source": len(imgs) - 1}}, "sampler": 0})
        feitas[nome] = len(texs) - 1
    return feitas[nome]


total = 0
for q in partes:
    classe, tex, canal, alfa = PECAS[q["nome"]]
    usa, tri = np.unique(q["tri"], return_inverse=True)
    ao = sombra(q, 0.22)[usa] if classe in ("pano", "couro", "pele") and q["nome"] != "emblema" else np.ones(len(usa))
    # em linear: a sombra de contato puxa para o roxo, como nos outros personagens
    k = np.clip((ao - 0.10) / 0.75, 0, 1)[:, None]
    cor = np.array([0.52, 0.45, 0.58]) * (1 - k) + k if classe != "pele" else np.array([0.66, 0.42, 0.42]) * (1 - k) + k
    J, W = q["J"][usa], q["W"][usa]
    top = np.argsort(-W, 1)[:, :4]
    # junta o que se repetiu depois de dividir o antebraço
    J4, W4 = np.take_along_axis(J, top, 1), np.take_along_axis(W, top, 1)
    w = np.round(W4 / W4.sum(1, keepdims=True) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    co = q["co"][usa].astype(np.float32)
    no = q["no"][usa] / np.maximum(np.linalg.norm(q["no"][usa], axis=1, keepdims=True), 1e-6)
    at_ = {
        "POSITION": poe(co, "VEC3", 5126, min=co.min(0).tolist(), max=co.max(0).tolist()),
        "NORMAL": poe(np.round(no * 127).astype(np.int8), "VEC3", 5120, True),
        "TEXCOORD_0": poe(np.round(np.clip(q["uv"][usa], 0, 1) * 65535).astype(np.uint16), "VEC2", 5123, True),
        "JOINTS_0": poe(np.where(w > 0, J4, 0).astype(np.uint8), "VEC4", 5121),
        "WEIGHTS_0": poe(w.astype(np.uint8), "VEC4", 5121, True),
        "COLOR_0": poe(np.round(np.c_[cor, np.ones(len(cor))] * 255).astype(np.uint8), "VEC4", 5121, True),
    }
    alvos, nomes = [], []
    for n, d in q["morfo"].items():
        d = d[usa].astype(np.float32)
        alvos.append({"POSITION": poe(d, "VEC3", 5126, min=d.min(0).tolist(), max=d.max(0).tolist())})
        nomes.append(n)
    ix = poe(tri.astype(np.uint32).reshape(-1, 1), "SCALAR", 5125, alvo=34963)
    m = {"name": classe, "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": textura(tex)}, "metallicFactor": 0, "roughnessFactor": 0.6}}
    if canal:
        m["extras"] = {"canal": canal}
        m["pbrMetallicRoughness"]["baseColorFactor"] = hexa(CORES[canal])
    if alfa:
        m["alphaMode"] = alfa
        m.setdefault("extras", {})["ordem"] = {"iris": 1, "cilio": 2, "sobrancelha": 3, "brilho": 4}.get(tex, 1)
    mats.append(m)
    prim = {"attributes": at_, "indices": ix, "material": len(mats) - 1} | ({"targets": alvos} if alvos else {})
    malhas.append({"name": q["nome"], "primitives": [prim]} | ({"extras": {"targetNames": nomes}, "weights": [0] * len(nomes)} if alvos else {}))
    total += len(tri.ravel()) // 3
saida += b"\0" * (-len(saida) % 4)
novo_doc = {
    "asset": {"version": "2.0", "generator": "Biblioteca dos Guardiões, a partir de HairSample_Male (CC0, VRoid Project)"},
    "scene": 0,
    "scenes": [{"nodes": []}],
    "meshes": malhas,
    "materials": mats,
    "textures": texs,
    "images": imgs,
    "accessors": acessos,
    "bufferViews": vistas,
    "buffers": [{"byteLength": len(saida)}],
}
text = json.dumps(novo_doc, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
open(sai, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(saida)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(saida), 0x004E4942) + saida)

# a cabeça que vai receber o cabelo, com Z para cima
zup = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)  # noqa: E731
verts, faces, n = [], [], 0
for q in partes:
    if q["nome"] not in ("M00_000_00_Face_00_SKIN", CORPO_) or (q["nome"] == CORPO_ and (q["W"] * da(q, "head", "neck")).sum(1)[q["tri"]].mean() < 0.5):
        continue
    usa, tri = np.unique(q["tri"], return_inverse=True)
    verts.append(zup(q["co"][usa]))
    faces.append(tri.reshape(-1, 3) + n)
    n += len(usa)
verts, faces = np.concatenate(verts), np.concatenate(faces)
_, um_, volta = np.unique(np.round(verts, 4), axis=0, return_index=True, return_inverse=True)
verts, faces = verts[um_], volta.ravel()[faces]
faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
rosto_ = next(q for q in partes if q["nome"] == "M00_000_00_Face_00_SKIN")
queixo = float(rosto_["co"][np.unique(rosto_["tri"])][:, 1].min())
iris_q = next(q for q in partes if "Iris" in q["nome"])
olho = float(iris_q["co"][np.unique(iris_q["tri"])][:, 1].mean())
alto = float(verts[:, 2].max())
nela = verts[:, 2] > queixo + 0.02
tam = alto - queixo
frente = verts[nela]
centro = np.array([0, (frente[:, 1].min() + frente[:, 1].max()) / 2 + 0.01, olho + tam * 0.12])
roupa = [q for q in partes if q["nome"] in (TOPO, "capuz", "manga")]
soma = np.cumsum([0] + [len(q["co"]) for q in roupa])
np.savez_compressed(sai_cabeca, verts=verts, faces=faces, nela=nela, centro=centro, tam=tam, queixo=queixo, corpo_verts=zup(np.concatenate([q["co"] for q in roupa])), corpo_faces=np.concatenate([q["tri"] + n for q, n in zip(roupa, soma)]))
ficha = {
    "ossos": [{"n": b, "p": onde[PAI[b]] if b in PAI else -1, "at": np.round(osso[b], 5).tolist()} for b in ORDEM],
    "expressoes": ["piscar", "raiva", "sorriso", "grito", "desdem"],
    "cabeca": np.round([centro[0], centro[2], -centro[1]], 4).tolist(),
    "tam": round(tam, 4),
    "alto": round(alto, 4),
    "olho": round(olho, 4),
    "cores": CORES,
    "cordoes": [{"ossos": [f"fita{i}.0", f"fita{i}.1"], "ponta": np.round(ponta[i], 5).tolist(), "pai": "spine01"} for i in PONTA],
}
json.dump(ficha, open(sai_ficha, "w"), separators=(",", ":"))
print("BASE", corpo, total, "triângulos", round(len(saida) / 1e6, 2), "MB", "alto", round(alto, 3), "olho", round(olho, 3), "tam", round(tam, 3), "peças", [(q["nome"][-14:], len(q["tri"])) for q in partes])
