"""PESSOA=<nome> python -B scripts/arte/alta/faz4.py <saída> [lado] — modela, pinta e exporta um dos quatro protótipos."""

import importlib

from acaba import *  # noqa: F403
from pessoa import CENTRO as CENTRO_
from pessoa import EXPR

nome, saida = PESSOA, sys.argv[1]
lado = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
limpa()
t0 = time.time()
if K != 1:  # as cordas da capa e do cabelo sobem com o corpo
    E.CORDAS = {k: (a * K, b * K, n) for k, (a, b, n) in E.CORDAS.items()}
mod = importlib.import_module(f"p_{nome}")
objs = [o for o in mod.monta() if o is not None]
CLASSE = {"sarja": "pano", "nylon": "pano", "malha": "pano", "malha_fina": "pano", "pano": "pano", "corda": "pano", "fibra": "fibra", "couro": "couro", "borracha": "couro", "metal": "metal", "aco": "metal", "ferro": "metal", "obsidiana": "metal", "esmalte": "placa", "ceramica": "placa", "osso": "osso", "pele": "pele", "cabelo": "cabelo", "olho": "olho", "traco": "traco", "dente": "traco", "luz": "luz"}
NA_CABECA = {"cabelo", "traco", "dente"}


def da_cabeca(o):
    return o["tipo"] in NA_CABECA or o["tipo"] == "pele"


for o in objs:  # nenhum ponto inválido segue adiante
    co = pontos(o)
    if not np.isfinite(co).all():
        print("PONTO INVALIDO", o.name, o["tipo"], o["cor"], int((~np.isfinite(co)).any(1).sum()), flush=True)
        move(o, np.nan_to_num(co, nan=float(CENTRO_[2])))
conta_ = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)  # noqa: E731
for o in objs:
    if o["tipo"] not in ("pele", "olho"):
        reduz(o, o.get("max", 16000))
grupos = {"cabeca": [o for o in objs if da_cabeca(o)], "olho": [o for o in objs if o["tipo"] == "olho"], "traje": [o for o in objs if not da_cabeca(o) and o["tipo"] != "olho"]}
for g_, teto in (("cabeca", 52_000), ("traje", 105_000)):
    total = sum(map(conta_, grupos[g_]))
    mole = [o for o in grupos[g_] if o["tipo"] != "pele"]
    fixo = total - sum(map(conta_, mole))
    if total > teto:
        corte = next((k for k in np.linspace(1, 0.05, 96) if fixo + sum(min(conta_(o), 60 + conta_(o) * k) for o in mole) <= teto), 0.05)
        for o in mole:
            reduz(o, 60 + conta_(o) * corte)
    print(g_, total, "→", sum(map(conta_, grupos[g_])), flush=True)
c = bpy.data.objects.get("corpo")
if c:
    c.hide_render = True
bones = E.skeleton(B)
P = E.Pesos(B, bones)
if K != 1:
    P.tree = cKDTree(B.verts)
g = Glb()
tris = 0
prontos = {}
for g_ in ("cabeca", "traje"):
    os_ = grupos[g_]
    pesos = [P.full[np.array([d.value for d in o.data.attributes["vivo"].data])] if o.get("presa") == "corpo" else w for o, w in zip(os_, pesos_de([o if o.get("presa") != "corpo" else o for o in os_], bones))]
    classes = ["pelo" if o["tipo"] == "cabelo" and "x_piscar" in o.data.attributes else CLASSE[o["tipo"]] for o in os_]
    abre(os_)
    whole, mats = reune(os_)
    dono = np.empty(len(whole.data.vertices), int)
    whole.data.attributes["dono"].data.foreach_get("value", dono)
    if g_ == "cabeca":  # o rosto ganha mais textura que a nuca e o cabelo
        uv = np.empty(len(whole.data.loops) * 2, np.float32)
    encaixa(whole)
    whole.data.calc_loop_triangles()
    prontos[g_] = (whole, mats, dono, pesos, classes)
rosto_x = {}
for g_, (whole, mats, dono, pesos, classes) in prontos.items():
    tem = any(n.saidas["luz"].node.outputs[0].default_value[k] > 0 for n in mats for k in range(3))
    size = lado if g_ == "traje" else max(lado // 1, 1024)
    maps = assa(whole, mats, size, ["cor", "orm", "relevo"] + (["luz"] if tem else []), 6)
    tex = {k: g.textura(v, 88 if k != "orm" else 80) for k, v in maps.items()}
    w = np.zeros((len(dono), len(bones)), np.float32)
    for i, x in enumerate(pesos):
        w[dono == i] = x
    p, no, uv, ws = extrai(whole, w)
    n_ = len(whole.data.loop_triangles)
    vs = np.empty(n_ * 3, int)
    whole.data.loop_triangles.foreach_get("vertices", vs)
    kind = np.array(classes)[dono[vs[::3]]]
    morphs = {}
    if g_ == "cabeca":
        for n in EXPR:
            if f"x_{n}" in whole.data.attributes:
                a = np.empty(len(whole.data.vertices) * 3, np.float32)
                whole.data.attributes[f"x_{n}"].data.foreach_get("vector", a)
                morphs[n] = a.reshape(-1, 3)[vs]
    for cl in sorted(set(kind)):
        sel = np.repeat(kind == cl, 3)
        mat = {"name": cl, "pbrMetallicRoughness": {"baseColorTexture": {"index": tex["cor"]}, "metallicRoughnessTexture": {"index": tex["orm"]}}, "normalTexture": {"index": tex["relevo"]}, "occlusionTexture": {"index": tex["orm"]}}
        if cl == "luz" and "luz" in tex:
            mat |= {"emissiveTexture": {"index": tex["luz"]}, "emissiveFactor": [1, 1, 1]}
        parte = {n: m[sel] for n, m in morphs.items()} if cl in ("pele", "traco", "pelo") else {}
        if parte and max(np.abs(m).max() for m in parte.values()) < 1e-5:
            parte = {}
        tris += g.malha(p[sel], no[sel], uv[sel], ws[sel], mat, morfos=parte)
    for k, v in maps.items():
        v.resize((640, 640)).save(f"{saida}/{nome}-{g_}-{k}.png")
for o in grupos["olho"]:
    p, no, uv, ws = extrai(o, P.one(len(o.data.vertices), "head"))
    a = np.empty(len(o.data.vertices) * 4, np.float32)
    o.data.attributes["tinta"].data.foreach_get("color", a)
    n_ = len(o.data.loop_triangles)
    vs = np.empty(n_ * 3, int)
    o.data.loop_triangles.foreach_get("vertices", vs)
    tris += g.malha(p, no, uv * 0, ws, {"name": "olho", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.2}}, a.reshape(-1, 4)[vs])
size = g.grava(f"{saida}/{nome}.glb", bones)
from pessoa import CENTRO, OLHO, TAM  # noqa: E402

ficha = {"ossos": bones, "expressoes": EXPR, "cabeca": [round(float(x), 4) for x in E.zup(CENTRO)], "tam": round(float(TAM), 4), "alto": round(float(B.verts[:, 2].max()), 4), "olho": round(float(OLHO[1][2]), 4), "k": round(K, 4)}
Path(f"{saida}/{nome}.json").write_text(json.dumps(ficha, separators=(",", ":")))
print("PRONTO", nome, tris, "triângulos", round(size / 1e6, 2), "MB", round(time.time() - t0), "s")
