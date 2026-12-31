"""python base.py <HairSample_Male.vrm> — grava o corpo e o rosto que todas as peças vestem (domínio público, CC0)."""

import sys

from grava import *  # noqa: F403

entra = sys.argv[1]
raw = open(entra, "rb").read()
n0 = struct.unpack("<I", raw[12:16])[0]
doc, blob = json.loads(raw[20 : 20 + n0]), raw[28 + n0 :]
D = np.load(ARTE / "corpo.npz")
EXPR = [str(x) for x in D["expressoes"]]


def figura(nome):
    im = next(i for i in doc["images"] if i.get("name") == nome)
    v = doc["bufferViews"][im["bufferView"]]
    return np.asarray(Image.open(io.BytesIO(blob[v.get("byteOffset", 0) :][: v["byteLength"]])).convert("RGBA"), float) / 255


lum = lambda a: a[..., :3] @ [0.30, 0.59, 0.11]  # noqa: E731
PELE = np.array([0.965, 0.845, 0.760])
rosto, corpo_ = figura("M00_000_00_Face_00"), figura("M00_001_00_Body_00")
iris = figura("M00_000_00_EyeIris_00")
l = lum(iris)
iris_ = np.dstack([np.repeat((np.clip((l - 0.02) / 0.50, 0, 1) ** 0.62)[..., None], 3, 2), iris[..., 3]])
branco = figura("M00_000_00_EyeWhite_00")
branco[..., :3] = np.clip(0.30 * branco[..., :3] + 0.70 * lum(branco)[..., None] * np.array([1.05, 1.06, 1.10]), 0, 1) ** 0.75
# a meia do modelo original sai: quem quiser meia veste uma
_pe = np.zeros(corpo_.shape[:2], bool)
for _k in ("corpo", "corpo1"):
    _t = D[f"{_k}_tri"][(D[f"{_k}_co"][:, 2] < 0.75)[D[f"{_k}_tri"]].all(1)]
    _dono, _ = rasteriza(D[f"{_k}_uv"][_t] % 1.0, corpo_.shape[0])
    _pe |= _dono >= 0
_pe = distance_transform_edt(~_pe) < 6
_meia = _pe & (lum(corpo_) < 0.62)
_meia = distance_transform_edt(~_meia) < 5
corpo_[_meia & _pe, :3] = PELE * 0.985
sobr = figura("M00_000_00_FaceBrow_00")
IMAGENS = {
    "rosto": (np.dstack([np.clip(rosto[..., :3] / PELE, 0, 1), rosto[..., 3]]), 1024),
    "corpo": (np.dstack([np.clip(corpo_[..., :3] / PELE, 0, 1), corpo_[..., 3]]), 1024),
    "iris": (iris_, 256),
    "branco": (branco, 256),
    "brilho": (figura("M00_000_00_EyeHighlight_00"), 256),
    "sobrancelha": (np.dstack([np.ones(sobr.shape[:2] + (3,)), sobr[..., 3]]), 512),
    "cilio": (figura("M00_000_00_FaceEyeline_00"), 1024),
    "boca": (figura("M00_000_00_FaceMouth_00"), 256),
}
g, feitas = Glb(), {}


def textura(nome):
    if nome not in feitas:
        a, lado = IMAGENS[nome]
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
        im = im.resize((lado, max(round(lado * im.height / im.width), 1)), Image.LANCZOS)
        if np.asarray(im)[..., 3].min() > 250:
            im = im.convert("RGB")
        feitas[nome] = g.imagem(im, 88)
    return feitas[nome]


# peça: classe de luz, textura, zona de cor, transparência, ordem
PECAS = {"rosto": ("pele", "rosto", "pele", None, 0), "rosto1": ("pele", "rosto", "pele", None, 0), "corpo": ("pele", "corpo", "pele", None, 0), "corpo1": ("pele", "corpo", "pele", None, 0), "corpo2": ("pele", "corpo", "pele", None, 0), "corpo3": ("pele", "corpo", "pele", None, 0), "branco": ("olho", "branco", None, None, 0), "iris": ("olho", "iris", "olhos", "BLEND", 1), "brilho": ("olho", "brilho", None, "BLEND", 4), "boca": ("traco", "boca", None, None, 0), "sobrancelha": ("traco", "sobrancelha", "sobrancelha", "BLEND", 3), "cilio": ("traco", "cilio", "cilio", "BLEND", 2)}
CORES = {"pele": "#f3cfb4", "olhos": "#3fa9d6", "sobrancelha": "#2b211f", "cilio": "#241a1c"}
nomes, tudo = C.ossos, []
for k, (classe, tex, zona, alfa, ordem) in PECAS.items():
    co, no, uv, W, tri = (D[f"{k}_{x}"] for x in ("co", "no", "uv", "W", "tri"))
    no = no / np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-6)
    J4, W4 = quatro(W)
    if k.startswith(("rosto", "corpo")):  # sombra de contato só do próprio corpo
        ao = sombra(co, no, [C.bvh], 40, 0.18)
        # em cor: a pele fecha em vermelho, não em cinza
        f = np.clip((ao - 0.10) / 0.75, 0, 1)[:, None]
        perto = C.arvore.query(co)[1]
        # a pele recua por baixo da roupa: 2 cm no tronco e no braço, 5 na perna; mão e rosto, nada
        livre = np.clip(C.mao + C.cabeca + C.pescoco, 0, 1)[perto]
        perna = np.clip(C.perna + C.pe, 0, 1)[perto]
        fundo = (0.020 * (1 - perna) + 0.050 * perna) * (1 - livre) / 0.08
        cor = np.c_[np.array([0.66, 0.42, 0.42]) * (1 - f) + f, 1 - fundo]
        extra = {"_ID": (perto.astype(np.uint16).reshape(-1, 1), "SCALAR", 5123, False)}
    else:
        cor, extra = None, None
    mat = {"name": classe, "doubleSided": True, "extras": {"parte": k} | ({"zona": zona} if zona else {}) | ({"ordem": ordem} if ordem else {}), "pbrMetallicRoughness": {"baseColorTexture": {"index": textura(tex)}, "metallicFactor": 0, "roughnessFactor": 0.6}}
    if zona:
        mat["pbrMetallicRoughness"]["baseColorFactor"] = [*np.round(linear(CORES[zona]), 4).tolist(), 1]
    if alfa:
        mat["alphaMode"] = alfa
    morfos = {n: yup(D[f"{k}_x_{n}"]) for n in EXPR if f"{k}_x_{n}" in D.files and np.abs(D[f"{k}_x_{n}"]).max() > 1e-4} if not k.startswith("corpo") else {}
    g.malha(k, mat, yup(co), yup(no), np.clip(uv, 0, 1), J4, W4, tri, cor, morfos, extra)

# ---------------------------------------------------------------- volumes que cabelo e pano não atravessam
at = lambda n: J[n]  # noqa: E731
colisores = []


def volume(quem, a, b, oa, ob, donos, corte=82, lado_x=None, tras=True, folga=0.022):
    a, b = np.array(a, float), np.array(b, float)
    dono = np.array(C.ossos)[C.W.argmax(1)]
    q = C.v[np.array([d.startswith(donos) for d in dono])]
    ab = b - a
    t = (q - a) @ ab / (ab @ ab)
    d = q - a - np.clip(t, 0, 1)[:, None] * ab
    ok = (t > -0.05) & (t < 1.05)
    if tras:
        ok &= d[:, 1] > -0.02
    if lado_x is not None:
        ok &= np.abs(d[:, 0]) < lado_x
    r = float(np.percentile(np.linalg.norm(d[ok], axis=1), corte)) + folga
    colisores.append({"n": quem, "a": [[oa, np.round(yup(a), 4).tolist()]], "b": [[o, np.round(yup(p), 4).tolist()] for o, p in ((ob, b),)], "r": round(r, 4)})


quadril, peito, ombro = at("spine05"), at("spine01"), at("clavicle.L")[2]
largo = abs(at("upperarm01.L")[0])
for s, q in (("m", 0.0), ("e", 0.52), ("d", -0.52)):
    x = largo * q
    volume(f"tronco.{s}", [x * 0.72, quadril[1] * 0.5, quadril[2] - 0.16], [x, peito[1] * 0.5, ombro - 0.05], "spine05", "spine01", ("spine", "clavicle", "shoulder", "pelvis", "root", "neck"), 84, 0.10)
for s in "LR":
    volume(f"coxa.{s}", at(f"upperleg01.{s}"), at(f"lowerleg01.{s}"), f"upperleg01.{s}", f"upperleg01.{s}", (f"upperleg01.{s}", f"upperleg02.{s}", "pelvis"), 80, None, True)
    volume(f"canela.{s}", at(f"lowerleg01.{s}"), at(f"foot.{s}"), f"lowerleg01.{s}", f"lowerleg01.{s}", (f"lowerleg01.{s}", f"lowerleg02.{s}", f"foot.{s}"), 80, None, True)
    ponta = C.v[(C.pe > 0.5) & (C.v[:, 0] * (1 if s == "L" else -1) > 0)]
    ponta = np.array([ponta[ponta[:, 1] < ponta[:, 1].min() + 0.05][:, 0].mean(), ponta[:, 1].min() + 0.06, 0.07])
    volume(f"pe.{s}", at(f"foot.{s}") - [0, 0, 0.10], ponta, f"foot.{s}", f"foot.{s}", (f"foot.{s}",), 75, None, False, 0.01)
    volume(f"braco.{s}", at(f"upperarm01.{s}"), at(f"lowerarm01.{s}"), f"upperarm01.{s}", f"upperarm01.{s}", (f"upperarm01.{s}", f"upperarm02.{s}"), 70, None, False)
    volume(f"antebraco.{s}", at(f"lowerarm01.{s}"), at(f"wrist.{s}"), f"lowerarm01.{s}", f"lowerarm01.{s}", (f"lowerarm01.{s}", f"lowerarm02.{s}"), 70, None, False)
raio = float(np.mean([c["r"] for c in colisores if c["n"].startswith("coxa")]))
colisores.append({"n": "entre", "a": [["root", np.round(yup(quadril - [0, 0, 0.14]), 4).tolist()]], "b": [[f"lowerleg01.{s}", np.round(yup(at(f"lowerleg01.{s}")), 4).tolist()] for s in "LR"], "r": round(raio * 0.95, 4)})
rv = D["rosto_co"]
queixo, alto = float(rv[:, 2].min()), C.alto
olho = float(D["iris_co"][:, 2].mean())
tam = alto - queixo
cabeca = C.v[C.cabeca > 0.5]
centro = np.array([0, (cabeca[:, 1].min() + cabeca[:, 1].max()) / 2 + 0.01, olho + tam * 0.12])
volume("cabeca", centro + [0, 0.02, tam * 0.10], centro + [0, -0.01, -tam * 0.12], "head", "head", ("head",), 40, None, False, 0)
volume("pescoco", at("neck01"), at("neck03"), "neck01", "neck03", ("neck",), 55, None, False, 0)
ficha = {
    "ossos": [{"n": b, "p": int(C.pais[i]), "at": np.round(yup(C.juntas[i]), 5).tolist()} for i, b in enumerate(C.ossos)],
    "colisores": colisores,
    "cabeca": np.round(yup(centro), 4).tolist(),
    "tam": round(tam, 4),
    "alto": round(alto, 4),
    "olho": round(olho, 4),
    "queixo": round(queixo, 4),
    "cores": CORES,
    "pontos": len(C.v),
}
size = g.grava(SAIDA / "corpo.glb", ficha)
# a cabeça, para quem penteia
k = C.cabeca + C.pescoco > 0.5
sel = k[C.tri].all(1)
usa, f = np.unique(C.tri[sel], return_inverse=True)
np.savez_compressed(ARTE / "cabeca.npz", verts=C.v[usa], faces=f.reshape(-1, 3), nela=C.v[usa][:, 2] > queixo + 0.02, centro=centro, tam=tam, queixo=queixo, corpo_verts=C.v, corpo_faces=C.tri)
print("BASE", round(size / 1e6, 2), "MB", "alto", round(alto, 3), "olho", round(olho, 3), "queixo", round(queixo, 3), [(c["n"], c["r"]) for c in colisores])
