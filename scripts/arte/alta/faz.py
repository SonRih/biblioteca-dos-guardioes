"""python -B scripts/arte/alta/faz.py <rua|guerra|eclipse> <saída> [lado da textura]"""

import importlib

from acaba import *  # noqa: F403
from cabeca import PECAS, cabelo, le

nome, saida = sys.argv[1], sys.argv[2]
lado = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
PELE_COR = "#e3a583"
limpa()
mod = importlib.import_module(nome)
t0 = time.time()
objs = mod.monta()
fios, touca = cabelo()
for o, k in ((fios, 1), (touca, 0.8)):
    o["cor"], o["ponta"], o["tipo"], o["presa"] = mod.CABELO[0], mod.CABELO[1], "cabelo", "head"
pele = []
if getattr(mod, "MAOS", True):
    m = casca(B.hand > 0.2, 0, "mao", 1)
    m["cor"], m["tipo"], m["presa"] = PELE_COR, "pele", "mao"
    pele.append(m)
objs += [fios, touca, *pele]
for o in objs:
    if o.name.startswith("corpo"):
        continue
    reduz(o, o.get("max", 16000))
conta_ = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)  # noqa: E731
TETO = 120_000
total = sum(map(conta_, objs))
if total > TETO:  # as peças de muitos pontos cedem mais
    corte = next(k for k in np.linspace(1, 0.05, 96) if sum(min(conta_(o), 60 + conta_(o) * k) for o in objs) <= TETO)
    for o in objs:
        reduz(o, 60 + conta_(o) * corte)
c = bpy.data.objects.get("corpo")
bones = E.skeleton(B)
cada = pesos_de(objs, bones)
rosto = []  # o rosto do app entra com a cor em cada ponto; cobre a luz na hora de assar
for n in ("pele", "pescoco", *mod.ROSTO):
    for part in le(PECAS / f"{n}.glb"):
        rosto.append((n, part))
        if n in ("pele", "pescoco"):
            objeto(part[0], part[1], "cobre")
if c:
    c.hide_render = True
abre(objs)
whole, mats = reune(objs)
print("peça única", len(whole.data.polygons), round(time.time() - t0), flush=True)
encaixa(whole)
print("abriu", round(time.time() - t0), flush=True)
maps = assa(whole, mats, lado, ["cor", "orm", "relevo"] + (["luz"] if any(o for o in mats if o.saidas["luz"].node.outputs[0].default_value[0] > 0 or o.saidas["luz"].node.outputs[0].default_value[2] > 0) else []))
g = Glb()
tex = {k: g.textura(v, 90 if k != "orm" else 80) for k, v in maps.items()}
mat = {
    "name": "traje",
    "pbrMetallicRoughness": {"baseColorTexture": {"index": tex["cor"]}, "metallicRoughnessTexture": {"index": tex["orm"]}},
    "normalTexture": {"index": tex["relevo"]},
    "occlusionTexture": {"index": tex["orm"]},
}
if "luz" in tex:
    mat |= {"emissiveTexture": {"index": tex["luz"]}, "emissiveFactor": [1, 1, 1]}
dono = np.empty(len(whole.data.vertices), int)
whole.data.attributes["dono"].data.foreach_get("value", dono)
pesos = np.zeros((len(dono), len(bones)), np.float32)  # a junção muda a ordem das peças: cada ponto sabe de quem é
for i, w in enumerate(cada):
    pesos[dono == i] = w
tris = g.malha(*extrai(whole, pesos), mat)
P = E.Pesos(B, bones)
for n, (p, f, cor, ac, no, _) in rosto:
    vs = f.reshape(-1)
    tint = {"pele": PELE_COR, "pescoco": PELE_COR, "sobrancelha": mod.CABELO[0], "olhos": mod.OLHOS}.get(n.split("-")[0])
    rgb = cor[:, :3] ** 2 * 1.6
    if tint:
        rgb = rgb * (1 - cor[:, 3:]) + rgb / 0.8469 * linear(tint) * cor[:, 3:]
    w = P.of(n, p, False) if n in ("pele", "pescoco") else P.one(len(p), "head")
    if n == "pele":
        w[p[:, 2] > B.chin[2] - 0.02] = P.one(1, "head")
    kind = "pele" if n in ("pele", "pescoco") else "pintura"
    tris += g.malha(p[vs], no[vs], np.zeros((len(vs), 2)), w[vs], {"name": f"{kind}-{n}", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.6}, "doubleSided": True}, np.c_[rgb, ac[:, 3] if kind == "pele" else np.ones(len(p))][vs])
size = g.grava(f"{saida}/{nome}.glb", bones)
for k, v in maps.items():
    v.resize((700, 700)).save(f"{saida}/{nome}-{k}.png")
Path(f"{saida}/ossos.json").write_text(json.dumps(bones, separators=(",", ":")))
print("PRONTO", nome, tris, "triângulos", round(size / 1e6, 2), "MB", round(time.time() - t0), "s")
