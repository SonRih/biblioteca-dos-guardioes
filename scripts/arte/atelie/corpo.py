"""python corpo.py <HairSample_Male.vrm> <saida.npz> — o corpo que veste tudo.

Parte de um modelo em domínio público (CC0, VRoid Project / pixiv), traz para o nosso esqueleto e as nossas proporções
e baixa os braços: em repouso a roupa já nasce caída. O `.npz` guarda malha, pele, pesos e juntas, com Z para cima.
"""

import json
import math
import struct
import sys

import numpy as np

entra, sai = sys.argv[1:3]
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
ORDEM = ["root"]
while len(ORDEM) < len(at):
    ORDEM += [b for b in at if b not in ORDEM and PAI.get(b) in ORDEM]
onde = {b: i for i, b in enumerate(ORDEM)}


def nosso(nome):
    if nome.startswith("J_Bip_"):
        return "foot." + nome[6] if "ToeBase" in nome else MAPA.get(nome[6:].removesuffix("_end"), "root")
    return "spine01" if "HoodString" in nome or nome.startswith("J_Sec_C") else "head"


# ---------------------------------------------------------------- proporção de adulto
um = np.ones(3)
JEITO = {"ombro": 1.05, "head": 0.97 * um, "tronco": [1.03, 1, 1.02], "quadril": [1.0, 1, 1.0], "pescoco": [1.04, 1, 1.04], "braco": [1.02, 1.04, 1.04], "mao": 1.03 * um, "perna": [1.03, 1.03, 1.03]}


def medida(b):
    for inicio, qual in (("neck", "pescoco"), ("head", "head"), (("upperarm", "lowerarm"), "braco"), (("wrist", "finger"), "mao"), (("upperleg", "lowerleg", "foot"), "perna"), (("root", "pelvis"), "quadril")):
        if b.startswith(inicio):
            return JEITO[qual]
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


# ---------------------------------------------------------------- a pose de repouso: braços baixos, pernas um pouco abertas
def giro(eixo, graus):
    e = np.asarray(eixo, float) / np.linalg.norm(eixo)
    a = math.radians(graus) / 2
    return np.r_[math.cos(a), e * math.sin(a)]


def vezes(a, b):
    return np.r_[a[0] * b[0] - a[1:] @ b[1:], a[0] * b[1:] + b[0] * a[1:] + np.cross(a[1:], b[1:])]


def roda(q, v):
    t = 2 * np.cross(q[..., 1:], v)
    return v + q[..., :1] * t + np.cross(q[..., 1:], t)


solto = {}
for s, k in (("L", 1), ("R", -1)):
    # +x é a esquerda dele; girar em -z baixa o braço esquerdo
    solto[f"clavicle.{s}"] = giro((0, 0, -k), 4)
    solto[f"upperarm01.{s}"] = giro((0, 0, -k), 44)
    solto[f"lowerarm01.{s}"] = vezes(giro((0, -k, 0), 14), giro((0, 0, -k), 4))
    for i, dobra in ((2, 8), (3, 10), (4, 12), (5, 14)):
        for j in (1, 2, 3):
            solto[f"finger{i}-{j}.{s}"] = giro((0, 0, -k), dobra * (1 if j < 3 else 0.7))
    solto[f"upperleg01.{s}"] = giro((0, 0, k), 3.2)
    solto[f"foot.{s}"] = giro((0, 0, -k), 3.2)
Q, T = {}, {}
for b in ORDEM:
    meu = solto.get(b, np.r_[1.0, 0, 0, 0])
    p = PAI.get(b)
    if p is None:
        Q[b], T[b] = meu, novo[b].copy()
    else:
        Q[b] = vezes(Q[p], meu)
        T[b] = T[p] + roda(Q[p], novo[b] - novo[p])
Qm, Tm = np.array([Q[b] for b in ORDEM]), np.array([T[b] for b in ORDEM])
# em par de quaternions: o ombro dobra sem murchar
dual = np.array([0.5 * vezes(np.r_[0, t - roda(q, a)], q) for q, t, a in zip(Qm, Tm, A1)])


def posa(co, W):
    """Leva os pontos (já na proporção) para a pose de repouso. Devolve posição e o giro de cada um."""
    base = Qm[W.argmax(1)]
    sinal = np.sign((Qm[None] * base[:, None]).sum(-1))
    sinal[sinal == 0] = 1
    q = np.einsum("nk,nk,kj->nj", W, sinal, Qm)
    d = np.einsum("nk,nk,kj->nj", W, sinal, dual)
    n = np.linalg.norm(q, axis=1, keepdims=True)
    q, d = q / n, d / n
    t = 2 * (q[:, :1] * d[:, 1:] - d[:, :1] * q[:, 1:] + np.cross(q[:, 1:], d[:, 1:]))
    return roda(q, co) + t, q


# ---------------------------------------------------------------- malhas
QUER = {"piscar": {"EYE_Close": 1}, "raiva": {"BRW_Angry": 1, "EYE_Angry": 0.8, "MTH_Angry": 0.5}, "sorriso": {"MTH_Fun": 1, "BRW_Fun": 0.5, "EYE_Joy": 0.12}, "grito": {"MTH_A": 1.0, "BRW_Angry": 0.4}, "desdem": {"MTH_Up": 0.4, "EYE_Close": 0.22, "BRW_Surprised": 0.35}}
#: Boca de cada um, em repouso: as mesmas peças de rosto que o modelo original traz.
BOCAS = {"b_sorriso": {"MTH_Joy": 0.55, "MTH_Up": 0.3}, "b_aberta": {"MTH_Fun": 1.0}, "b_gargalhada": {"MTH_Joy": 1.0, "EYE_Joy": 0.25}, "b_seria": {"MTH_Down": 0.9}, "b_surpresa": {"MTH_O": 0.75, "BRW_Surprised": 0.4}, "b_triste": {"MTH_Sorrow": 1.0, "BRW_Sorrow": 0.5}, "b_brava": {"MTH_Angry": 1.0}, "b_beijo": {"MTH_U": 1.0}}
#: Feições soltas, para o app compor olhos, sobrancelhas e boca de cada pessoa.
FEICOES = {"o_feliz": {"EYE_Joy": 1}, "o_fecha": {"EYE_Close_L": 1}, "o_bravo": {"EYE_Angry": 1}, "o_triste": {"EYE_Sorrow": 1}, "o_susto": {"EYE_Surprised": 1}, "s_brava": {"BRW_Angry": 1}, "s_triste": {"BRW_Sorrow": 1}, "s_alta": {"BRW_Surprised": 1}, "b_canto": {"MTH_Up": 1}, "b_presas": {"HA_Fung1": 1}}
partes, faltou = [], set()
for m in doc["meshes"][:2]:
    junta = [nosso(nos[j]["name"]) for j in doc["skins"][nos[doc["meshes"].index(m)]["skin"]]["joints"]]
    dono = np.array([onde[j] for j in junta])
    for p in m["primitives"]:
        nome = doc["materials"][p["material"]]["name"]
        if any(k in nome for k in ("Eyelash", "EyeExtra")):
            continue
        a, tri = p["attributes"], dado(p["indices"]).ravel()
        usa, tri = np.unique(tri, return_inverse=True)
        co = dado(a["POSITION"])[usa] * GIRA
        J, w = dono[dado(a["JOINTS_0"])[usa]], dado(a["WEIGHTS_0"])[usa].astype(float)
        W = np.zeros((len(co), len(ORDEM)))
        for k in range(4):
            np.add.at(W, (np.arange(len(co)), J[:, k]), w[:, k])
        for s in "LR":  # a segunda metade do antebraço acompanha a torção do pulso
            x, y = onde[f"lowerarm01.{s}"], onde[f"lowerarm02.{s}"]
            t = np.clip((np.abs(co[:, 0]) - abs(at[f"lowerarm01.{s}"][0])) / abs(at[f"wrist.{s}"][0] - at[f"lowerarm01.{s}"][0]), 0, 1)
            t = np.clip((t - 0.25) / 0.6, 0, 1)
            W[:, y], W[:, x] = W[:, x] * t, W[:, x] * (1 - t)
        W /= W.sum(1, keepdims=True)
        molda = lambda c: np.einsum("nk,nkj->nj", W, (c[:, None] - A0) * S_ + A1)  # noqa: B023, E731
        base = molda(co)
        morfo = {}
        if m is doc["meshes"][0]:
            nomes = m.get("extras", p.get("extras", {}))["targetNames"]
            for n, mistura in (QUER | BOCAS | FEICOES).items():
                soma = np.zeros_like(co)
                for k, f in mistura.items():
                    i = next((i for i, t in enumerate(nomes) if t.endswith("Fcl_" + k)), None)
                    if i is None:
                        faltou.add(k)
                    else:
                        soma += dado(p["targets"][i]["POSITION"])[usa] * f
                morfo[n] = molda(co + soma * GIRA) - base
        no = dado(a["NORMAL"])[usa] * np.sign(GIRA)
        final, q = posa(base, W)
        partes.append({"nome": nome, "co": final, "no": roda(q, no), "uv": dado(a["TEXCOORD_0"])[usa], "W": W, "tri": tri.reshape(-1, 3), "morfo": morfo})
chao = min(q["co"][:, 1].min() for q in partes)
zup = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)  # noqa: E731
CURTO = {"M00_000_00_Face_00_SKIN": "rosto", "M00_001_01_Body_00_SKIN": "corpo", "M00_000_00_EyeWhite_00_EYE": "branco", "M00_000_00_EyeIris_00_EYE": "iris", "M00_000_00_EyeHighlight_00_EYE": "brilho", "M00_000_00_FaceMouth_00_FACE": "boca", "M00_000_00_FaceBrow_00_FACE": "sobrancelha", "M00_000_00_FaceEyeline_00_FACE": "cilio", "M00_006_01_Tops_01_CLOTH": "topo", "M00_001_01_Bottoms_01_CLOTH": "calca", "M00_001_01_Shoes_01_CLOTH": "sapato"}
out, nomes = {}, []
for q in partes:
    n = CURTO[q["nome"]]
    nomes.append(n)
    k = f"{n}{nomes.count(n) - 1}" if nomes.count(n) > 1 else n
    out |= {f"{k}_co": zup(q["co"] - [0, chao, 0]), f"{k}_no": zup(q["no"]), f"{k}_uv": q["uv"], f"{k}_W": q["W"].astype(np.float32), f"{k}_tri": q["tri"]}
    out |= {f"{k}_x_{m}": zup(d).astype(np.float32) for m, d in q["morfo"].items()}
np.savez_compressed(sai, ossos=np.array(ORDEM), pais=np.array([onde.get(PAI.get(b), -1) for b in ORDEM]), juntas=zup(Tm - [0, chao, 0]), expressoes=np.array(list(QUER) + list(BOCAS) + list(FEICOES)), **out)
print("CORPO", len(ORDEM), "ossos", [(k[:-3], len(v)) for k, v in out.items() if k.endswith("_co")], "faltou", faltou)
