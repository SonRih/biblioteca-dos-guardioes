"""python armas.py <entrada.glb> <entrada.json> <saida.glb> <saida.json> — dá um osso próprio à arma e ao escudo.

Assim a mão segue o movimento gravado e a arma pode apontar para o alvo sem quebrar o punho.
"""

import json
import struct
import sys

import numpy as np

entra, ficha_, sai, sai_ficha = sys.argv[1:5]
raw = open(entra, "rb").read()
n = struct.unpack("<I", raw[12:16])[0]
doc, blob = json.loads(raw[20 : 20 + n]), bytearray(raw[28 + n :])
ficha = json.load(open(ficha_))
onde = {o["n"]: i for i, o in enumerate(ficha["ossos"])}
at = lambda nome: np.array(ficha["ossos"][onde[nome]]["at"], float)  # noqa: E731
un = lambda v: v / np.linalg.norm(v)  # noqa: E731
TIPO = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32, 5120: np.int8, 5122: np.int16}
CONTA = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def dado(i):
    a = doc["accessors"][i]
    v = doc["bufferViews"][a["bufferView"]]
    t, c = np.dtype(TIPO[a["componentType"]]), CONTA[a["type"]]
    o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.ndarray((a["count"], c), t, blob, o, (v.get("byteStride") or t.itemsize * c, t.itemsize))


# a direção da arma como foi modelada: `cima` sai do punho pelo polegar, `frente` pelos nós dos dedos
cima = un(at("finger2-2.R") - at("finger5-2.R"))
frente = at("finger3-2.R") - at("wrist.R")
frente = un(frente - cima * (frente @ cima))
palma = np.mean([at(f"finger{f}-{k}.R") for f in (2, 3, 4, 5) for k in (1, 3)], 0)
a, b = at("lowerarm01.L"), at("wrist.L")
novos = [("arma.R", "wrist.R", palma, frente, cima), ("arma.L", "lowerarm01.L", (a + b) / 2, None, None)]
achou = []
for nome, pai, pivo, fr, ci in novos:
    alvo, novo = onde[pai], len(ficha["ossos"])
    tocou, pts = 0, []
    for m in doc["meshes"]:
        for p in m["primitives"]:
            at_ = p["attributes"]
            pos, J, W = dado(at_["POSITION"]).astype(float), dado(at_["JOINTS_0"]), dado(at_["WEIGHTS_0"]).astype(float)
            so = ((J == alvo) * W).sum(1) > 0.999 * W.sum(1)
            if not so.any():
                continue
            _, w = np.unique(np.round(pos, 5), axis=0, return_inverse=True)
            w = w.ravel()
            raiz = np.arange(w.max() + 1)

            def acha(x):
                while raiz[x] != x:
                    raiz[x] = raiz[raiz[x]]
                    x = raiz[x]
                return x

            for t in w[dado(p["indices"]).ravel()].reshape(-1, 3):
                q = acha(t[0])
                for k in t[1:]:
                    k = acha(k)
                    if k != q:
                        raiz[k] = q
            comp = np.array([acha(x) for x in range(len(raiz))])[w]
            for c in np.unique(comp[so]):
                s = comp == c
                if so[s].all():
                    J[s] = np.where(J[s] == alvo, novo, J[s])
                    tocou += int(s.sum())
                    pts.append(pos[s])
    if tocou < 1000:  # luva, garra: não é arma
        for m in doc["meshes"]:
            for p in m["primitives"]:
                J = dado(p["attributes"]["JOINTS_0"])
                J[J == novo] = alvo
        continue
    if fr is None:  # escudo: a frente é para longe do braço; a altura, o lado mais comprido
        P = np.concatenate(pts)
        _, _, v = np.linalg.svd(P - P.mean(0), full_matrices=False)
        ci = v[0] * np.sign(v[0][1])
        fr = v[2] * np.sign(v[2][2])
        # gira em torno do antebraço, onde ficam as correias: assim nunca descola
    ficha["ossos"].append({"n": nome, "p": alvo, "at": np.round(pivo, 4).tolist()})
    onde[nome] = novo
    # os extremos da peça: com eles a página não deixa a arma atravessar o chão
    P, eixos = np.concatenate(pts), np.stack([fr, ci, np.cross(fr, ci)])
    fora = {int((P @ (np.array(s) @ eixos)).argmax()) for s in np.ndindex(3, 3, 3) for s in [np.array(s) - 1] if np.any(s)}
    pontas_ = np.round(P[sorted(fora)], 3).tolist()
    ficha.setdefault("armas", {})[nome] = {"pontas": pontas_, "frente": np.round(fr, 4).tolist(), "cima": np.round(ci, 4).tolist(), "alcance": [round(float(np.min(np.concatenate(pts) @ d - pivo @ d)), 3) for d in (fr, ci)] + [round(float(np.max(np.concatenate(pts) @ d - pivo @ d)), 3) for d in (fr, ci)]}
    achou.append((nome, tocou))
    # o osso também entra no esqueleto do arquivo, para abrir em qualquer programa
    pele = doc["skins"][0]
    no = len(doc["nodes"])
    base = pele["joints"][alvo]
    doc["nodes"].append({"name": nome, "translation": (pivo - np.array(ficha["ossos"][alvo]["at"])).tolist()})
    doc["nodes"][base].setdefault("children", []).append(no)
    pele["joints"].append(no)
    ibm = dado(pele["inverseBindMatrices"]).copy()
    m4 = np.eye(4, dtype=np.float32)
    m4[3, :3] = -pivo
    ibm = np.concatenate([ibm, m4.reshape(1, 16)]).astype(np.float32).tobytes()
    blob += b"\0" * (-len(blob) % 4)
    doc["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(ibm)})
    doc["accessors"].append({"bufferView": len(doc["bufferViews"]) - 1, "componentType": 5126, "count": len(pele["joints"]), "type": "MAT4"})
    pele["inverseBindMatrices"] = len(doc["accessors"]) - 1
    blob += ibm
# unhas compridas deixam risco no ar: guarda a ponta de cada uma
pontas = []
for f in (2, 3, 4, 5):
    osso, longe, ponta = onde[f"finger{f}-3.L"], 0, None
    for m in doc["meshes"]:
        for p in m["primitives"]:
            q = p["attributes"]
            so = ((dado(q["JOINTS_0"]) == osso) * dado(q["WEIGHTS_0"]).astype(float)).sum(1) > 200
            pos = dado(q["POSITION"])[so].astype(float)
            if len(pos):
                k = np.linalg.norm(pos - at(f"finger{f}-3.L"), axis=1)
                if k.max() > longe:
                    longe, ponta = k.max(), pos[k.argmax()]
    if longe > 0.2:
        pontas.append(np.round(ponta, 3).tolist())
if len(pontas) == 4:
    ficha["unhas"] = pontas
blob += b"\0" * (-len(blob) % 4)
doc["buffers"][0]["byteLength"] = len(blob)
text = json.dumps(doc, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
open(sai, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + blob)
json.dump(ficha, open(sai_ficha, "w"), separators=(",", ":"))
print(entra.split("/")[-1], achou, ficha.get("armas"), "unhas", len(pontas))
