"""Monta uma criatura: esqueleto, pele esculpida com pelo, olhos, garras e o que mais ela tiver, num arquivo só.

O pelo não é malha: cada ponto da pele diz para que lado ele deita e quanto mede, e o app desenha as camadas
(`src/features/characters/alto/pelo.ts`). As cores entram na hora, por zona: `a` pelagem, `b` marcas, `c` barriga.
"""

import json
import os
import struct
import sys
import time
from pathlib import Path

from arreios import veste
from forma import *  # noqa: F403

SAIDA = Path(os.environ.get("ATELIE", "/tmp/at")) / "criaturas"
#: Comprimento de pelo que o número cheio guarda.
PELO = 0.25
CLASSES = ("metal", "placa", "osso", "couro", "pano", "luz", "vidro", "fibra")
linear = lambda h: [((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in (int(h[i : i + 2], 16) / 255 for i in (1, 3, 5))]  # noqa: E731
app = lambda a: np.asarray(a, float)[..., [0, 2, 1]]  # noqa: E731  (lado, alto, frente)


class Glb:
    def __init__(self):
        self.b, self.vistas, self.acessos, self.malhas, self.mats = bytearray(), [], [], [], []

    def poe(self, a, kind, code, norm=False, alvo=34962, **mais):
        a = np.ascontiguousarray(a)
        if alvo == 34962 and a.shape[1] * a.itemsize % 4:
            a = np.c_[a, np.zeros((len(a), (4 - a.shape[1] * a.itemsize % 4) // a.itemsize), a.dtype)]
        self.b += b"\0" * (-len(self.b) % 4)
        self.vistas.append({"buffer": 0, "byteOffset": len(self.b), "byteLength": a.nbytes, "target": alvo} | ({"byteStride": a.shape[1] * a.itemsize} if alvo == 34962 else {}))
        self.b += a.tobytes()
        self.acessos.append({"bufferView": len(self.vistas) - 1, "componentType": code, "normalized": norm, "count": len(a), "type": kind, **mais})
        return len(self.acessos) - 1

    def malha(self, nome, mat, co, no, J, W, tri, cor=None, uv=None, pelo=None, cobre=None):
        co = co.astype(np.float32)
        a = {
            "POSITION": self.poe(co, "VEC3", 5126, min=co.min(0).tolist(), max=co.max(0).tolist()),
            "NORMAL": self.poe(np.round(np.clip(no, -1, 1) * 127).astype(np.int8), "VEC3", 5120, True),
            "JOINTS_0": self.poe(J.astype(np.uint8), "VEC4", 5121),
            "WEIGHTS_0": self.poe(W.astype(np.uint8), "VEC4", 5121, True),
        }
        if cor is not None:
            a["COLOR_0"] = self.poe(np.round(np.clip(cor, 0, 1) * 255).astype(np.uint8), "VEC4", 5121, True)
        if uv is not None:
            a["TEXCOORD_0"] = self.poe(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), "VEC2", 5123, True)
        if pelo is not None:
            a["_PELO"] = self.poe(np.round(np.clip(pelo, -1, 1) * 127).astype(np.int8), "VEC4", 5120, True)
        if cobre is not None and cobre.any():
            a["_COBRE"] = self.poe(np.round(np.clip(cobre, 0, 1) * 255).astype(np.uint8), "VEC4", 5121, True)
        ix = self.poe(tri.astype(np.uint32).reshape(-1, 1), "SCALAR", 5125, alvo=34963)
        self.mats.append(mat)
        self.malhas.append({"name": nome, "primitives": [{"attributes": a, "indices": ix, "material": len(self.mats) - 1}]})

    def grava(self, path, ficha):
        self.b += b"\0" * (-len(self.b) % 4)
        doc = {
            "asset": {"version": "2.0", "generator": "Biblioteca dos Guardiões"},
            "extensionsUsed": ["KHR_mesh_quantization"],
            "extensionsRequired": ["KHR_mesh_quantization"],
            "extras": ficha,
            "scene": 0,
            "scenes": [{"nodes": list(range(len(self.malhas)))}],
            "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(self.malhas)],
            "meshes": self.malhas,
            "materials": self.mats,
            "accessors": self.acessos,
            "bufferViews": self.vistas,
            "buffers": [{"byteLength": len(self.b)}],
        }
        text = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
        text += b" " * (-len(text) % 4)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(self.b)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(self.b), 0x004E4942) + bytes(self.b))


def quatro(W):
    top = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, top, 1)
    if w.shape[1] < 4:
        w, top = np.pad(w, ((0, 0), (0, 4 - w.shape[1]))), np.pad(top, ((0, 0), (0, 4 - top.shape[1])))
    w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    return np.where(w > 0, top, 0), w


class Partes:
    """Quanto cada parte do bicho vale em cada ponto; `parte("rabo", "cabeca")` soma as pedidas."""

    def __init__(self, vs, w):
        self.vs, self.w = vs, w

    def __call__(self, *nomes):
        return self.w[:, [v.parte in nomes for v in self.vs]].sum(1)

    def osso(self, *nomes):
        return self.w[:, [v.osso.split(".")[0] in nomes for v in self.vs]].sum(1)


class Bicho:
    def __init__(self, nome, tipo, malha=0.012, teto=11000, pelo=(0.05, 0.6)):
        self.nome, self.tipo, self.malha, self.teto, self.pelo = nome, tipo, malha, teto, pelo
        self.ossos, self.peles, self.duros, self.olhos, self.zonas = {}, {}, [], [], {}
        self.ficha, self.asas = {}, {}
        self.e = self.pele("corpo", teto)

    def pele(self, nome, teto, malha=None):
        """Uma escultura à parte, que anda sozinha: a mandíbula, por exemplo."""
        self.peles[nome] = (Escultura(malha or self.malha), teto)
        return self.peles[nome][0]

    def osso(self, nome, pai, at, rumo=None, face=None):
        """`rumo` e `face`: nas asas, para onde o osso aponta e a pena olha com a asa aberta. O app dobra a partir disso."""
        self.ossos[nome] = (pai, V(*at))
        if rumo is not None:
            r, f = un(V(*rumo)), un(V(*face))
            self.asas[nome] = (r, f)
            self.asas[nome[:-1] + "R"] = (r * ESPELHO, f * ESPELHO)
        if nome.endswith(".L"):
            self.ossos[nome[:-1] + "R"] = (pai.replace(".L", ".R") if pai else pai, V(*at) * ESPELHO)

    def at(self, nome):
        return self.ossos[nome][1]

    def zona(self, **zs):
        self.zonas |= zs

    def poe(self, forma, classe, zona, osso, tom=1.0, par=None, lisa=True, sombra=0.75, so=None):
        """Uma peça lisa: garra, chifre, metal. `osso`: um nome, ou função dos pontos → {nome: peso}. `so`: em que idade aparece."""
        co, tri = para_fora(*forma)
        self.duros.append((co, tri, classe, zona, osso, tom, lisa, sombra, so))
        if par if par is not None else (isinstance(osso, str) and osso.endswith(".L")):
            c2, t2 = outro_lado((co, tri))
            o2 = osso.replace(".L", ".R") if isinstance(osso, str) else (lambda p, f=osso: {k.replace(".L", ".R"): w for k, w in f(p * ESPELHO).items()})
            t = tom if not callable(tom) else (lambda p, f=tom: f(p * ESPELHO))
            self.duros.append((c2, t2, classe, zona, o2, t, lisa, sombra, so))

    def olho(self, osso, c, r, frente, larg, alto, tomba=0.0, zona="o", borda="k", grossa=0.006, pupila=1.0, iris=0.80, cima=0.0, brilho=0.0, sclera=0.0, canto=1.35, palpebra=1.07):
        """Olho desenhado: globo com íris, pupila e brilho pintados na hora, e a linha escura em volta. `tomba`: o canto de fora sobe."""
        c = V(*c)
        n = un(V(*frente))
        m = base_de(n)
        lado, cima_ = m[:, 0], m[:, 2]
        if lado[0] < 0:
            lado = -lado
        if palpebra:  # a pele sobe em volta do globo e abre na amêndoa: o olho fica dentro do rosto, e não por cima
            co_, si = math.cos(tomba), math.sin(tomba)
            eixos = np.stack([lado * co_ + cima_ * si, n, cima_ * co_ - lado * si], 1)
            pai = self.ossos[osso][0]
            par_ = osso.endswith(".L")
            for v in (self.e.bola(pai, c, r * palpebra, parte="palpebra", k=0.022, pelo=(0.004, 0.7), rumo=(0.2, -1, 0.2)), self.e.bola(pai, c + n * r * palpebra, (larg * 0.96, r * 0.42, alto * 0.96), k=0.010, giro=eixos, corta=True)):
                v.dois = par_
        an = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        # amêndoa: os cantos afinam
        bx = np.sign(np.cos(an)) * np.abs(np.cos(an)) ** (1 / canto) * larg
        by = np.sin(an) * alto * np.where(np.sin(an) > 0, 1.0 + cima, 1.0)
        co_, si = math.cos(tomba), math.sin(tomba)
        bx, by = bx * co_ - by * si, bx * si + by * co_
        sobe = lambda x, y, k: c + un(n + lado * (x / r)[..., None] + cima_ * (y / r)[..., None]) * r * k  # noqa: E731
        pts, uv = [sobe(np.zeros(1), np.zeros(1), 1.0)], [np.zeros((1, 2))]
        for s in (0.30, 0.6, 0.85, 1.0, 1.10):
            pts.append(sobe(bx * s, by * s, 1.0))
            uv.append(np.c_[bx, by] * s)
        co, uv = np.concatenate(pts), np.concatenate(uv)
        k = len(an)
        tri = [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)]
        for a in range(4):
            for i in range(k):
                p, q = 1 + a * k + i, 1 + a * k + (i + 1) % k
                tri += [(p, p + k, q), (q, p + k, q + k)]
        esc = max(larg, alto) * 1.3
        raio = alto * iris
        ficha = dict(iris=round(raio / esc / 2, 4), pupila=pupila, brilho=brilho, sclera=sclera, alto=round(alto / esc / 2, 4))
        self.olhos.append((co, np.array(tri), uv / esc / 2 + 0.5, osso, zona, n, ficha))
        linha = sobe(np.r_[bx, bx[:1]] * 1.02, np.r_[by, by[:1]] * 1.02, 1.0 + 0.5 * (palpebra - 1 if palpebra else 0))
        grossura = grossa * (0.38 + 1.05 * np.clip(np.sin(np.r_[an, an[:1]]), 0, 1) ** 0.7)
        self.duros.append((*tubo(linha, grossura, 6), "placa", borda, osso, 1.0, True, 0.0, None))
        if osso.endswith(".L"):
            self.olhos.append((co * ESPELHO, np.array(tri)[:, ::-1], np.c_[1 - (uv[:, 0] / esc / 2 + 0.5), uv[:, 1] / esc / 2 + 0.5], osso[:-1] + "R", zona, n * ESPELHO, ficha))
            q = tubo(linha, grossura, 6)
            self.duros.append((*outro_lado(q), "placa", borda, osso[:-1] + "R", 1.0, True, 0.0, None))

    def coberto(self, co, no, traje):
        """1 onde o traje passa por cima: ali o pelo fica raso."""
        from scipy.spatial import cKDTree

        ps = [d[0] for d in self.duros if d[8] == traje and d[2] in ("metal", "couro", "pano")]
        if not ps:
            return np.zeros(len(co))
        p = np.concatenate(ps)
        d, k = cKDTree(p).query(co, 6)
        fora = np.einsum("ijk,ik->ij", p[k] - co[:, None], no)
        d = np.where(fora > -0.012, d, 9.0).min(1)
        return passo(0.085, 0.058, d)

    # ------------------------------------------------------------ arquivo
    def grava(self, pinta, peles=None, veste_=None, **ficha):
        """`peles`: esculturas que têm uma cor só delas, como a grama do jabuti. `veste_`: ajustes da coleira, da sela e da armadura."""
        t0 = time.time()
        if veste_ is not False:
            ficha["trajes"] = veste(self, **({"s": ficha.get("sela")} | (veste_ or {})))
        nomes = []
        while len(nomes) < len(self.ossos):  # o pai sempre vem antes do filho
            nomes += [n for n, (p, _) in self.ossos.items() if n not in nomes and (p is None or p in nomes)]
        g = Glb()
        total = 0
        corpo = None
        for nome, (e, teto) in self.peles.items():
            if not e.v:  # um robô não tem pele
                continue
            co, no, tri = e.pele(teto)
            corpo = corpo or (e, co, no, tri)
            vs, w = e.influencia(co)
            _, largo = e.influencia(co, 0.05)
            W = np.zeros((len(co), len(nomes)))
            for k, v in enumerate(vs):
                W[:, nomes.index(v.osso)] += w[:, k]
            J4, W4 = quatro(W)
            comp = np.array([(v.pelo or self.pelo)[0] for v in vs])
            deita = np.array([(v.pelo or self.pelo)[1] for v in vs])
            rumo = largo @ np.stack([v.sentido() for v in vs])
            rumo = un(rumo - no * np.einsum("ij,ij->i", rumo, no)[:, None])
            pelo = np.c_[app(rumo) * (largo @ deita)[:, None], np.clip(largo @ comp / PELO, 0, 1)]
            tom, marca, barriga, corta = (list(pinta(co, no, Partes(vs, e.influencia(co, 0.030)[1]), nome)) + [None])[:4]
            if corta is not None:
                pelo[:, 3] *= corta
            for oc, _, _, _, _, on, _ in self.olhos:  # perto do olho o pelo é raso
                m = oc.mean(0)
                raio = np.linalg.norm(oc - m, axis=1).max()
                pelo[:, 3] *= mistura(0.12, 1.0, passo(raio * 0.85, raio * 2.1, np.linalg.norm(co - m, axis=1)))
            ao = e.sombra(co, no)
            if nome != "corpo":
                ao = np.minimum(ao, corpo[0].sombra(co, no) * 0.5 + 0.5)
            cheio = np.ones(len(co))
            cobre = np.c_[[self.coberto(co, no, t) for t in ("coleira", "sela", "armadura")] + [np.zeros(len(co))]].T
            cor = np.c_[ao, cheio * tom / 1.22, cheio * marca, cheio * barriga]
            so_dela = (peles or {}).get(nome)
            usa = dict.fromkeys(("zona", "zona2", "zona3", "zona4"), so_dela) | {"felpuda": True} if so_dela else {"zona": "a", "zona2": "b", "zona3": "c", "zona4": "f" if "f" in self.zonas else "a"}
            mat = {"name": "pelo", "extras": usa, "pbrMetallicRoughness": {"baseColorFactor": [*np.round(linear(self.zonas[so_dela or "a"][1]), 4).tolist(), 1]}}
            g.malha(nome, mat, app(co), app(no), J4, W4, tri[:, ::-1], cor, None, pelo, cobre)
            total += len(tri)
        # ---------------------------------------- peças lisas, juntas por material e cor
        grupos = {}
        for co, tri, classe, zona, osso, tom, lisa, sombra, so in self.duros:
            if not lisa:
                co, tri = co[tri].reshape(-1, 3), np.arange(len(tri) * 3).reshape(-1, 3)
            no = normais(co, tri)
            pesos = {osso: np.ones(len(co))} if isinstance(osso, str) else osso(co)
            W = np.zeros((len(co), len(nomes)))
            for n, w in pesos.items():
                W[:, nomes.index(n)] += w
            ao = 1 - (1 - corpo[0].sombra(co, no)) * sombra if corpo else np.ones(len(co))
            t = np.asarray(tom(co) if callable(tom) else tom, float) * np.ones(len(co))
            q = grupos.setdefault((classe, zona, so), {"co": [], "no": [], "W": [], "tri": [], "cor": [], "n": 0})
            for k, x in (("co", co), ("no", no), ("W", W), ("tri", tri + q["n"]), ("cor", np.c_[ao, t / 1.22, ao, np.ones(len(co))])):
                q[k].append(x)
            q["n"] += len(co)
        for (classe, zona, so), q in grupos.items():
            q = {k: np.concatenate(v) for k, v in q.items() if k != "n"}
            J4, W4 = quatro(q["W"])
            mat = {"name": classe, "doubleSided": True, "extras": {"zona": zona} | ({"so": so} if so else {}), "pbrMetallicRoughness": {"baseColorFactor": [*np.round(linear(self.zonas[zona][1]), 4).tolist(), 1]}}
            if classe == "vidro":
                mat["alphaMode"] = "BLEND"
            g.malha(f"{classe}-{zona}{'-' + so if so else ''}", mat, app(q["co"]), app(q["no"]), J4, W4, q["tri"][:, ::-1], q["cor"])
            total += len(q["tri"])
        for i, (co, tri, uv, osso, zona, n, dados) in enumerate(self.olhos):
            W = np.zeros((len(co), len(nomes)))
            W[:, nomes.index(osso)] = 1
            J4, W4 = quatro(W)
            no = un(co - co.mean(0) + n * 0.05)
            mat = {"name": "olho", "extras": {"zona": zona, "pele": "a", **dados}, "pbrMetallicRoughness": {"baseColorFactor": [*np.round(linear(self.zonas[zona][1]), 4).tolist(), 1]}}
            g.malha(f"olho{i}", mat, app(co), app(no), J4, W4, tri[:, ::-1], None, uv)
            total += len(tri)
        ficha = {
            "tipo": self.tipo,
            "ossos": [{"n": n, "p": nomes.index(self.ossos[n][0]) if self.ossos[n][0] else -1, "at": np.round(app(self.ossos[n][1]), 5).tolist()} | ({"rumo": np.round(app(self.asas[n][0]), 4).tolist(), "face": np.round(app(self.asas[n][1]), 4).tolist()} if n in self.asas else {}) for n in nomes],
            "zonas": {k: {"nome": n, "cor": c} for k, (n, c) in self.zonas.items()},
            **self.ficha,
            **ficha,
        }
        g.grava(SAIDA / f"{self.nome}.glb", ficha)
        print("CRIATURA", self.nome, total, "triângulos", f"{(SAIDA / (self.nome + '.glb')).stat().st_size / 1e6:.2f} MB", f"{time.time() - t0:.1f} s", flush=True)


FEITAS = {}


def criatura(nome):
    def dec(f):
        FEITAS[nome] = f
        return f

    return dec


def roda():
    for n in sys.argv[1:] or FEITAS:
        try:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            FEITAS[n]()
        except Exception as erro:  # noqa: BLE001
            import traceback

            print("FALHOU", n, erro)
            traceback.print_exc()


__all__ = [n for n in dir() if not n.startswith("_")]
