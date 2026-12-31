"""Junta as peças de uma roupa num arquivo só: folha de textura, pesos, sombra de contato e o que a física precisa."""

import base64
import io
import json
import struct
import time
from dataclasses import dataclass, field

from PIL import Image

from pintura import *  # noqa: F403

SAIDA = ARTE / "pecas"
yup = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)  # noqa: E731


@dataclass
class Peca:
    obj: object
    zona: str
    classe: str = "pano"
    parte: str = "cima"
    trama: str | None = None
    dobra: float = 1.0
    beira: list = field(default_factory=list)  # (de, até, tom[, cor da estampa?])
    pesponto: list = field(default_factory=list)  # (a que distância da beira, comprimento do ponto)
    costuras: list = field(default_factory=list)  # ([linhas], meia largura, tom, comprimento do ponto ou 0)
    estampa: object = None
    risca: float = 0.0
    zona2: str | None = None
    degrade: tuple | None = None
    pinta: object = None
    quina: bool = True
    teto: int = 6000
    pesos: object = None  # None: a pele mais perto; nome de osso; ou função do ponto
    nitidez: float = 1.0
    plana: bool = False  # sem textura própria: peça miúda
    grade: object = None
    contorno: list | None = None
    cobre: bool = True
    forro: str | None = None  # a cor do avesso
    tom: object = None  # claro/escuro por ponto (peça miúda): função do ponto ou lista
    so: str | None = None  # só neste corpo: 'm' ou 'f'
    fundo: float = 0.0  # recuo mínimo (0 a 0,65): a anágua fica sempre atrás da saia, mesmo quando as duas balançam
    sombra: float = 1.0  # quanto da sombra de contato fica: pouco em chapas e penas que se sobrepõem


@dataclass
class Pelo:
    """Fitas de pelo costuradas na roupa: arrays de `fios.Cabeleira.pronto`, na cor de uma zona."""

    h: dict
    zona: str
    parte: str = "cima"
    pesos: object = None
    grade: object = None  # uma `Corda`: o pelo de uma cauda balança com ela


@dataclass
class Grade:
    """Pano com física: linhas de cima para baixo, colunas em volta (`saia`) ou de lado a lado (`capa`)."""

    pontos: np.ndarray  # (linhas, colunas, 3)
    tipo: str = "saia"
    pai: str = "root"
    fechada: bool = True
    solta: float = 0.18  # fração do alto que ainda anda com o corpo
    rigidez: float = 0.02
    peso: float = 1.0
    raio: float = 0.03
    nome: str = "saia"

    def onde(self, co):
        """Linha e coluna (com fração) de cada ponto."""
        L, K = self.pontos.shape[:2]
        fino = []
        n = 8
        cols = K if self.fechada else K - 1
        P = np.concatenate([self.pontos, self.pontos[:, :1]], 1) if self.fechada else self.pontos
        for a in np.linspace(0, L - 1, (L - 1) * n + 1):
            i, f = min(int(a), L - 2), a - min(int(a), L - 2)
            linha = P[i] * (1 - f) + P[i + 1] * f
            for b in np.linspace(0, cols, cols * n, endpoint=not self.fechada):
                k, g = min(int(b), cols - 1), b - min(int(b), cols - 1)
                fino.append(np.r_[linha[k] * (1 - g) + linha[k + 1] * g, a, b])
        fino = np.array(fino)
        d, i = cKDTree(fino[:, :3]).query(co, 4)
        w = 1 / (d + 1e-3) ** 2
        w /= w.sum(1, keepdims=True)
        b = fino[i, 4]
        if self.fechada:  # a volta emenda
            b = np.where(b - b[:, :1] > K / 2, b - K, np.where(b - b[:, :1] < -K / 2, b + K, b))
        return (fino[i, 3] * w).sum(1), (b * w).sum(1) % K if self.fechada else (b * w).sum(1)


@dataclass
class Corda:
    """O que pende de um ponto só e balança: ponta de faixa, fita, pingente, cauda. `pontos`: do preso ao solto."""

    pontos: np.ndarray
    pai: str = "head"
    nome: str = "fita"
    juntas: int = 4

    def __post_init__(self):
        self.linha = refaz(np.asarray(self.pontos, float), self.juntas + 1)

    def onde(self, co):
        """Em que elo cada ponto está, com fração."""
        fino = refaz(self.linha, self.juntas * 12 + 1)
        return cKDTree(fino).query(co)[1] / 12


class Flutua(str):
    """Osso solto, para o que paira em volta de quem veste. `at`: onde começa; o ritmo é (voltas por segundo em torno do corpo,
    quanto sobe e desce, voltas por segundo em torno de si, atraso)."""

    def __new__(cls, nome, at, volta=0.0, sobe=0.03, gira=0.0, fase=0.0):
        s = str.__new__(cls, f"flutua.{nome}")
        s.at, s.ritmo = np.asarray(at, float), [volta, sobe, gira, fase]
        return s


SOLTO = lambda p: isinstance(p, str) and p.startswith(("arma.", "flutua."))  # noqa: E731


# ---------------------------------------------------------------- folha de textura
def _so(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def abre(obj, angulo=66):
    if obj.data.uv_layers:
        return
    obj.data.uv_layers.new(name="uv")
    _so(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angulo), island_margin=0.0, area_weight=0.6)
    bpy.ops.object.mode_set(mode="OBJECT")


def folha(objs, nitidez, margem):
    """Encaixa todas as ilhas numa folha só. Devolve, por objeto, o lugar de cada canto."""
    vs, fs, uv, dono, at = [], [], [], [], 0
    for i, o in enumerate(objs):
        vs.append(pontos(o))
        for p in o.data.polygons:
            fs.append([v + at for v in p.vertices])
            dono.append(i)
        a = np.empty(len(o.data.loops) * 2, np.float32)
        o.data.uv_layers.active.data.foreach_get("uv", a)
        uv.append(a.reshape(-1, 2))
        at += len(o.data.vertices)
    tudo = objeto(np.concatenate(vs), fs, "folha")
    lay = tudo.data.uv_layers.new(name="uv")
    uv = np.concatenate(uv)
    lay.data.foreach_set("uv", uv.ravel())
    _so(tudo)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    a = np.empty(len(tudo.data.loops) * 2, np.float32)
    lay = tudo.data.uv_layers.active
    lay.data.foreach_get("uv", a)
    quem = np.repeat(dono, [len(f) for f in fs])
    a = a.reshape(-1, 2) * np.asarray(nitidez, np.float32)[quem][:, None]
    lay.data.foreach_set("uv", a.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=margem, rotate=True, shape_method="AABB", margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")
    a = np.empty(len(tudo.data.loops) * 2, np.float32)
    tudo.data.uv_layers.active.data.foreach_get("uv", a)
    a = a.reshape(-1, 2)
    out = []
    for i, o in enumerate(objs):
        out.append(a[quem == i])
    bpy.data.objects.remove(tudo)
    return out


# ---------------------------------------------------------------- tecido: ao longo e em volta
def tecido(co):
    """Coordenadas de costureira: quanto se andou ao longo do membro e em volta dele, em medida."""
    d, k = C.arvore.query(co)
    braco, perna = C.braco[k] + C.mao[k] > 0.5, C.perna[k] + C.pe[k] > 0.6
    s = np.where(co[:, 0] > 0, "L", "R")
    out = np.zeros((len(co), 2))
    out[:, 0] = co[:, 2]
    out[:, 1] = np.arctan2(co[:, 0], -(co[:, 1] - 0.02)) * 0.24
    for lado in "LR":
        for sel, a, b, r in ((braco, f"upperarm01.{lado}", f"wrist.{lado}", 0.09), (perna, f"upperleg01.{lado}", f"foot.{lado}", 0.12)):
            m = sel & (s == lado)
            if not m.any():
                continue
            t = J[b] - J[a]
            t = t / np.linalg.norm(t)
            f = np.array([0, -1.0, 0]) - t * -t[1]
            f /= np.linalg.norm(f)
            g = np.cross(t, f)
            q = co[m] - J[a]
            out[m, 0] = q @ t
            out[m, 1] = np.arctan2(q @ g, q @ f) * r
    return out


def onde_no_corpo(co):
    """De que parte do corpo é cada ponto do pano (tronco, braço, perna) e de que lado."""
    k = C.arvore.query(co)[1]
    onde = np.where(C.braco[k] + C.mao[k] > 0.5, "braco", np.where(C.perna[k] + C.pe[k] > 0.6, "perna", "tronco"))
    return onde, np.where(co[:, 0] > 0, 1, -1)


# ---------------------------------------------------------------- sombra de contato
def sombra(co, no, solidos, raios=28, alcance=0.22):
    r, a = np.sqrt((np.arange(raios) + 0.5) / raios), np.arange(raios) * 2.39996
    hemi = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(np.maximum(1 - r**2, 0.02))]
    out = np.ones(len(co))
    for i, (p, n) in enumerate(zip(co, no)):
        x = np.cross(n, (0, 0, 1) if abs(n[2]) < 0.9 else (1, 0, 0))
        x /= np.linalg.norm(x) + 1e-9
        pt, hit = Vector(p + n * 0.007), 0.0
        for w in hemi @ np.array([x, np.cross(n, x), n]):
            w = Vector(w)
            perto = None
            for t in solidos:
                d = t.ray_cast(pt, w, alcance)[3]
                if d is not None and (perto is None or d < perto):
                    perto = d
            if perto is not None:
                hit += 1 - perto / alcance
        out[i] = 1 - hit / raios
    return out


# ---------------------------------------------------------------- camadas
def camadas(denso, dados, alcance=0.045):
    """Quantas peças passam por cima de cada ponto: é o quanto ele recua, para uma dobra não furar a de cima."""
    vs, fs, dono, at = [], [], [], 0
    for i, (co, _, tri, _, _) in enumerate(denso):
        vs.append(co)
        fs.append(tri + at)
        dono.append(np.full(len(tri), i))
        at += len(co)
    dono = np.concatenate(dono)
    arv = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(vs)], [tuple(map(int, f)) for f in np.concatenate(fs)])
    out = []
    for i, (co, no, _, _) in enumerate(dados):
        n = np.zeros(len(co))
        for k, (p, d) in enumerate(zip(co, no)):
            vistas, andou, d = {i}, 0.0, Vector(d)
            q = Vector(p) - d * 0.006
            while andou < alcance:
                hit, _, f, longe = arv.ray_cast(q, d, alcance - andou)
                if hit is None:
                    break
                vistas.add(int(dono[f]))
                andou += longe + 1e-4
                q = hit + d * 1e-4
            n[k] = len(vistas) - 1
        out.append(n)
    return out


# ---------------------------------------------------------------- pesos
def pesos_de(peca, co, tri):
    if SOLTO(peca.pesos):
        return np.eye(len(C.ossos))[np.zeros(len(co), int)]  # troca de dono na hora de gravar
    if isinstance(peca.pesos, str):
        W = np.zeros((len(co), len(C.ossos)))
        W[:, C.i[peca.pesos]] = 1
        return W
    if callable(peca.pesos):
        return np.asarray(peca.pesos(co), float)
    W = C.pesos(co, 8, 0.03)
    m = vizinhos(tri, len(co))
    for _ in range(4):
        W = 0.5 * W + 0.5 * (m @ W)
    return W / W.sum(1, keepdims=True)


# ---------------------------------------------------------------- arquivo
class Glb:
    def __init__(self):
        self.b, self.vistas, self.acessos, self.malhas, self.mats, self.texs, self.imgs = bytearray(), [], [], [], [], [], []

    def parte(self, b, alvo=None, passo=None):
        self.b += b"\0" * (-len(self.b) % 4)
        self.vistas.append({"buffer": 0, "byteOffset": len(self.b), "byteLength": len(b)} | ({"target": alvo} if alvo else {}) | ({"byteStride": passo} if passo else {}))
        self.b += b
        return len(self.vistas) - 1

    def poe(self, a, kind, code, norm=False, alvo=34962, **mais):
        a = np.ascontiguousarray(a)
        if alvo == 34962 and a.shape[1] * a.itemsize % 4:
            a = np.c_[a, np.zeros((len(a), (4 - a.shape[1] * a.itemsize % 4) // a.itemsize), a.dtype)]
        self.acessos.append({"bufferView": self.parte(a.tobytes(), alvo, a.shape[1] * a.itemsize if alvo == 34962 else None), "componentType": code, "normalized": norm, "count": len(a), "type": kind, **mais})
        return len(self.acessos) - 1

    def imagem(self, im, q=86):
        o = io.BytesIO()
        im.save(o, "WEBP", quality=q, method=6)
        self.imgs.append({"bufferView": self.parte(o.getvalue()), "mimeType": "image/webp"})
        self.texs.append({"extensions": {"EXT_texture_webp": {"source": len(self.imgs) - 1}}, "sampler": 0})
        return len(self.texs) - 1

    def malha(self, nome, mat, co, no, uv, J4, W4, tri, cor, morfos=None, extra=None):
        co = co.astype(np.float32)
        a = {
            "POSITION": self.poe(co, "VEC3", 5126, min=co.min(0).tolist(), max=co.max(0).tolist()),
            "NORMAL": self.poe(np.round(np.clip(no, -1, 1) * 127).astype(np.int8), "VEC3", 5120, True),
            "JOINTS_0": self.poe(J4.astype(np.uint8), "VEC4", 5121) if J4.max() < 256 else self.poe(J4.astype(np.uint16), "VEC4", 5123),
            "WEIGHTS_0": self.poe(W4.astype(np.uint8), "VEC4", 5121, True),
        }
        if uv is not None:
            a["TEXCOORD_0"] = self.poe(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), "VEC2", 5123, True)
        if cor is not None:
            a["COLOR_0"] = self.poe(np.round(np.clip(cor, 0, 1) * 255).astype(np.uint8), "VEC4", 5121, True)
        for k, (v, tipo, code, norm) in (extra or {}).items():
            a[k] = self.poe(v, tipo, code, norm)
        alvos = [{"POSITION": self.poe(m.astype(np.float32), "VEC3", 5126, min=m.min(0).tolist(), max=m.max(0).tolist())} for m in (morfos or {}).values()]
        ix = self.poe(tri.astype(np.uint32).reshape(-1, 1), "SCALAR", 5125, alvo=34963)
        self.mats.append(mat)
        prim = {"attributes": a, "indices": ix, "material": len(self.mats) - 1} | ({"targets": alvos} if alvos else {})
        self.malhas.append({"name": nome, "primitives": [prim]} | ({"extras": {"targetNames": list(morfos)}, "weights": [0] * len(alvos)} if alvos else {}))

    def grava(self, path, ficha):
        self.b += b"\0" * (-len(self.b) % 4)
        doc = {
            "asset": {"version": "2.0", "generator": "Biblioteca dos Guardiões"},
            "extensionsUsed": ["KHR_mesh_quantization", "EXT_texture_webp"],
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
        if self.imgs:
            doc |= {"textures": self.texs, "images": self.imgs, "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]}
        text = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
        text += b" " * (-len(text) % 4)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(self.b)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(self.b), 0x004E4942) + self.b)
        return len(self.b)


def linear(h):
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def quatro(W):
    top = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, top, 1)
    w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    return np.where(w > 0, top, 0), w


def grava(nome, pecas, zonas, lado=1024, mais=None):
    """`zonas`: {chave: (nome que a pessoa lê, cor de partida)}, na ordem em que aparecem."""
    t0 = time.time()
    pelos = [p for p in pecas if isinstance(p, Pelo)]
    pecas = [p for p in pecas if p is not None and not isinstance(p, Pelo) and len(p.obj.data.polygons)]
    # ------------------------------------------------ denso (para pintar) e leve (para o app)
    denso = []
    for p in pecas:
        co, no, tri = pontos(p.obj), normais(p.obj), triangulos(p.obj)
        if not np.isfinite(co).all():
            raise SystemExit(f"ponto inválido em {nome}: {p.zona} {p.classe}")
        rel = relevo(co, tri, no) if p.classe in ("pano", "couro", "osso", "fibra") and p.dobra else np.zeros((len(co), 2))
        m = p.obj.get("contorno")
        bordas = p.contorno if p.contorno is not None else [np.r_[co[:m], co[:1]]] if m else (beiras(p.obj) if p.beira or p.pesponto or p.quina else [])
        denso.append((co, no, tri, rel, bordas))
        reduz(p.obj, p.teto)
    com = [i for i, p in enumerate(pecas) if not p.plana]
    for i in com:
        abre(pecas[i].obj)
    lugar = dict(zip(com, folha([pecas[i].obj for i in com], [pecas[i].nitidez for i in com], 4 / lado))) if com else {}
    # um cantinho branco para as peças miúdas
    img, masc = np.ones((lado, lado, 3), np.float32), np.zeros((lado, lado), np.float32)
    cheio = np.zeros((lado, lado), bool)
    # ------------------------------------------------ pinta
    dados = []
    for i, p in enumerate(pecas):
        o = p.obj
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        loops, vs = np.empty(n * 3, int), np.empty(n * 3, int)
        o.data.loop_triangles.foreach_get("loops", loops)
        o.data.loop_triangles.foreach_get("vertices", vs)
        co, no = pontos(o), normais(o)
        if p.plana:
            uv = np.full((n * 3, 2), 2.5 / lado)
        else:
            uv = lugar[i][loops] * (1 - 12 / lado) + 10 / lado
            dono, peso = rasteriza(uv.reshape(-1, 3, 2), lado)
            y, x = np.where((dono >= 0) & ~cheio)
            t, w = dono[y, x], peso[y, x]
            w3 = np.c_[1 - w.sum(1), w]
            canto = vs.reshape(-1, 3)[t]
            q = (co[canto] * w3[..., None]).sum(1)
            dco, dno, _, drel, bordas = denso[i]
            d, k = cKDTree(dco).query(q, 4, workers=2)
            k = np.minimum(k, len(dco) - 1)
            g = 1 / (d + 1e-3) ** 2
            g /= g.sum(1, keepdims=True)
            rel, nn = (drel[k] * g[..., None]).sum(1), (dno[k] * g[..., None]).sum(1)
            nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
            vinca = onde_no_corpo(q) if p.classe == "pano" and p.dobra and p.grade is None else None
            rgb, m = pinta(p, q, nn, rel, uv, tecido(q) if p.trama or p.estampa or p.pinta or vinca else np.zeros((len(q), 2)), bordas, vinca)
            img[y, x], masc[y, x], cheio[y, x] = rgb, m, True
        dados.append((co, no, vs, uv))
    if com:
        cheio[:6, :6] = True
        img[:6, :6], masc[:6, :6] = 1, 0
        img, masc = sangra(img, cheio), sangra(masc, cheio)
    # ------------------------------------------------ sombra, pesos, malhas
    partes = sorted({p.parte for p in pecas})
    arv = {q: [BVHTree.FromPolygons([tuple(v) for v in np.concatenate([denso[i][0] for i, p in enumerate(pecas) if p.parte == q])], [tuple(map(int, t)) for t in np.concatenate([denso[i][2] + s for i, s in zip([i for i, p in enumerate(pecas) if p.parte == q], np.cumsum([0] + [len(denso[i][0]) for i, p in enumerate(pecas) if p.parte == q]))])])] for q in partes}
    g = Glb()
    # a cor clara demais não cabe na imagem: ela guarda 1/1,22 e o app devolve
    tex = g.imagem(Image.fromarray((np.clip(img / 1.22, 0, 1) * 255 + 0.5).astype(np.uint8))) if com else None
    tem_masc = {i for i in com if pecas[i].estampa is not None or any(len(f) > 3 and f[3] for f in pecas[i].beira)}
    tex2 = g.imagem(Image.fromarray((np.clip(masc, 0, 1) * 255 + 0.5).astype(np.uint8)), 80) if tem_masc else None
    usados, proprios, panos, correntes = [], [], [], []
    mais = dict(mais or {})
    if "ossoArma" in mais:
        proprios.append(mais.pop("ossoArma"))

    def osso(n):
        if n not in usados:
            usados.append(n)
        return usados.index(n)

    def na_corda(gr, co):
        """Pesos na corrente de ossos da corda, que nasce na primeira peça que a usa."""
        n = gr.juntas
        ids = [f"{gr.nome}.{k}" for k in range(n)]
        if not any(x["ossos"] == ids for x in correntes):
            for k, q in enumerate(gr.linha[:-1]):
                proprios.append({"n": ids[k], "p": ids[k - 1] if k else gr.pai, "at": np.round(yup(q), 5).tolist()})
            correntes.append({"ossos": ids, "ponta": np.round(yup(gr.linha[-1]), 5).tolist(), "pai": gr.pai, "tipo": "fita"})
        a = np.clip(gr.onde(co) - 0.5, 0, n - 1 - 1e-6)
        ia, fa = a.astype(int), a - a.astype(int)
        cheia = np.zeros((len(co), len(C.ossos) + n))
        np.add.at(cheia, (np.arange(len(co)), len(C.ossos) + ia), 1 - fa)
        np.add.at(cheia, (np.arange(len(co)), len(C.ossos) + np.minimum(ia + 1, n - 1)), fa)
        return *quatro(cheia), [*C.ossos, *ids]

    grupos, total = {}, 0
    debaixo = camadas(denso, dados)
    for i, (p, (co, no, vs, uv)) in enumerate(zip(pecas, dados)):
        tri0 = vs.reshape(-1, 3)
        W = pesos_de(p, co, tri0)
        J4, W4 = quatro(W)
        nomes = [C.ossos[k] for k in range(len(C.ossos))]
        if SOLTO(p.pesos):
            nomes[0] = str(p.pesos)
            if isinstance(p.pesos, Flutua) and not any(x["n"] == nomes[0] for x in proprios):
                proprios.append({"n": nomes[0], "p": "root", "at": np.round(yup(p.pesos.at), 5).tolist(), "ritmo": [round(float(x), 3) for x in p.pesos.ritmo]})
        if getattr(p, "asa", None):
            ids, fora, spots = p.asa
            for k, (n, q) in enumerate(zip(ids, spots)):
                if not any(x["n"] == n for x in proprios):
                    proprios.append({"n": n, "p": ids[0] if k else "spine01", "at": np.round(yup(q), 5).tolist()})
            f = np.asarray(fora(co), float)
            J4, W4 = quatro(np.c_[1 - f, f])
            nomes = list(ids)
        elif isinstance(p.grade, Corda):
            J4, W4, nomes = na_corda(p.grade, co)
        elif p.grade is not None:
            gr = p.grade
            L, K = gr.pontos.shape[:2]
            if not any(x["nome"] == gr.nome for x in panos):
                ids = []
                for a in range(L):
                    for b in range(K):
                        proprios.append({"n": f"{gr.nome}{a}.{b}", "p": gr.pai, "at": np.round(yup(gr.pontos[a, b]), 5).tolist()})
                        ids.append(proprios[-1]["n"])
                panos.append({"nome": gr.nome, "tipo": gr.tipo, "linhas": L, "colunas": K, "fechada": gr.fechada, "ossos": ids, "pai": gr.pai, "rigidez": gr.rigidez, "arrasto": 0.05, "peso": gr.peso, "raio": gr.raio})
            a, b = gr.onde(co)
            a = np.clip(a, 0, L - 1 - 1e-6)
            b = np.clip(b, 0, (K if gr.fechada else K - 1) - 1e-6)
            ia, ib = a.astype(int), b.astype(int)
            fa, fb = a - ia, b - ib
            ib1 = (ib + 1) % K
            quanto = passo(0, gr.solta * (L - 1) + 1e-6, a) if gr.solta else np.ones(len(a))
            cheia = np.zeros((len(co), len(C.ossos) + L * K))
            cheia[:, : len(C.ossos)] = W * (1 - quanto)[:, None]
            for r, c_, w in ((ia, ib, (1 - fa) * (1 - fb)), (ia, ib1, (1 - fa) * fb), (ia + 1, ib, fa * (1 - fb)), (ia + 1, ib1, fa * fb)):
                np.add.at(cheia, (np.arange(len(co)), len(C.ossos) + r * K + c_), w * quanto)
            J4, W4 = quatro(cheia)
            nomes = nomes + [f"{gr.nome}{r}.{c_}" for r in range(L) for c_ in range(K)]
        J4 = np.array([osso(nomes[k]) for k in J4.ravel()]).reshape(J4.shape)
        J4 = np.where(W4 > 0, J4, 0)
        ao = sombra(co, no, [*arv[p.parte], C.bvh] if p.pesos is None or (isinstance(p.pesos, str) and p.pesos in C.i) else arv[p.parte]) if p.classe not in ("luz", "vidro") else np.ones(len(co))
        ao = 1 - (1 - ao) * p.sombra
        # quina viva onde a dobra é forte: normal por canto
        cn = np.empty(len(p.obj.data.loops) * 3, np.float32)
        p.obj.data.corner_normals.foreach_get("vector", cn)
        loops = np.empty(len(vs), int)
        p.obj.data.loop_triangles.foreach_get("loops", loops)
        chave = np.c_[vs, np.round(uv * 65535), np.round(cn.reshape(-1, 3)[loops] * 40)].astype(np.int64)
        _, um, volta = np.unique(chave, axis=0, return_index=True, return_inverse=True)
        v = vs[um]
        total += len(tri0)
        # o que recua vai no quarto canal: 1 é a peça de fora, e cada camada por cima tira 2 cm de 8
        fundo = 1 - np.clip(np.maximum(debaixo[i] * 0.25, p.fundo), 0, 0.65) * (p.parte in ("cima", "baixo", "pes", "maos", "costas"))
        tom = np.full(len(co), 1.0) if p.tom is None else np.asarray(p.tom(co) if callable(p.tom) else p.tom, float)
        k = (p.parte, p.classe, p.zona, p.zona2 if i in tem_masc else None, p.forro, p.so)
        q = grupos.setdefault(k, {"co": [], "no": [], "uv": [], "J": [], "W": [], "cor": [], "tri": [], "n": 0})
        for c_, x in (("co", co[v]), ("no", cn.reshape(-1, 3)[loops][um]), ("uv", uv[um]), ("J", J4[v]), ("W", W4[v]), ("cor", np.c_[ao[v], tom[v] / 1.22, ao[v], fundo[v]]), ("tri", volta.reshape(-1, 3) + q["n"])):
            q[c_].append(x)
        q["n"] += len(v)
    if len(usados) > 400:  # cada osso é conta por quadro: acima disto, tirar colunas dos panos
        raise ValueError(f"{nome}: ossos demais ({len(usados)})")
    for (parte, classe, zona, zona2, forro, so), q in grupos.items():
        q = {k: np.concatenate(v) for k, v in q.items() if k != "n"}
        mat = {"name": classe, "doubleSided": True, "extras": {"parte": parte, "zona": zona} | ({"zona2": zona2} if zona2 else {}) | ({"forro": forro} if forro else {}) | ({"so": so} if so else {}), "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.6, "baseColorFactor": [*np.round(linear(zonas[zona][1]), 4).tolist(), 1]}}
        if classe == "vidro":  # o quanto se vê através vem no tom de cada ponto
            mat["alphaMode"] = "BLEND"
            mat["extras"]["ordem"] = 6
        if tex is not None and classe != "vidro":
            mat["pbrMetallicRoughness"]["baseColorTexture"] = {"index": tex}
        if zona2:
            mat["occlusionTexture"] = {"index": tex2}
        g.malha(f"{parte}-{classe}-{zona}", mat, yup(q["co"]), yup(q["no"]), q["uv"], q["J"], q["W"], q["tri"], q["cor"])
    for p in pelos:
        h, n, nomes = p.h, len(p.h["co"]), C.ossos
        W = np.zeros((n, len(C.ossos)))
        if p.grade is not None:
            pass
        elif SOLTO(p.pesos):
            W[:, 0], nomes = 1, [str(p.pesos)]
        elif isinstance(p.pesos, str):
            W[:, C.i[p.pesos]] = 1
        else:
            raiz = h.get("raiz", h["co"])
            W = np.asarray(p.pesos(raiz), float) if callable(p.pesos) else C.pesos(raiz, 8, 0.03)
        if p.grade is not None:
            J4, W4, nomes = na_corda(p.grade, h.get("raiz", h["co"]))
        else:
            J4, W4 = quatro(W)
        J4 = np.where(W4 > 0, np.array([osso(nomes[k]) for k in J4.ravel()]).reshape(J4.shape), 0)
        mat = {"name": "mecha", "doubleSided": True, "extras": {"parte": p.parte, "zona": p.zona, "rasgo": round(float(h["rasgo"]), 3)}, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.5, "baseColorFactor": [*np.round(linear(zonas[p.zona][1]), 4).tolist(), 1]}}
        g.malha(f"{p.parte}-pelo-{p.zona}", mat, yup(h["co"]), yup(h["no"]), np.c_[h["uv"][:, 0] / 5, np.clip(h["uv"][:, 1], 0, 1)], J4, W4, h["tri"], np.c_[np.sqrt(np.clip(h["cor"], 0, 1)), h["ao"]], None, {"_FIO": (np.round(yup(h["fio"]) * 127).astype(np.int8), "VEC3", 5120, True)})
        total += len(h["tri"])
    # ------------------------------------------------ o que esconder do corpo
    cobre = {}
    for q in partes:
        sel = [i for i, p in enumerate(pecas) if p.parte == q and p.cobre]
        if not sel:
            continue
        no, hit = CORPO_NO, np.zeros(len(C.v), bool)
        m = vizinhos(C.tri, len(C.v))
        solta = [i for i in sel if pecas[i].grade is None and pecas[i].parte not in ("mao", "costas")]
        dura = {i for i in solta if pecas[i].classe in ("metal", "placa", "osso", "couro")}
        # na beira do pano a pele continua: some só quem tem a vizinhança toda coberta. Placa não estica, dispensa a folga
        for longe, quais, folga in ((0.20, [i for i in solta if i not in dura], 1), (0.20, sorted(dura), 0), (0.50, [i for i in sel if isinstance(pecas[i].grade, Grade) and pecas[i].grade.tipo == "saia" and pecas[i].grade.fechada], 2)):
            if quais:
                t = BVHTree.FromPolygons([tuple(v) for v in np.concatenate([denso[i][0] for i in quais])], [tuple(map(int, f)) for f in np.concatenate([denso[i][2] + s for i, s in zip(quais, np.cumsum([0] + [len(denso[i][0]) for i in quais]))])])
                novo = np.array([t.ray_cast(Vector(a - n * 0.02), Vector(n), longe)[0] is not None for a, n in zip(C.v, no)])
                for _ in range(folga):
                    novo = novo & (np.asarray(m @ novo.astype(float)).ravel() > 0.999)
                hit |= novo
        cobre[q] = base64.b64encode(np.packbits(hit, bitorder="little").tobytes()).decode()
    ficha = {"ossos": usados, "proprios": proprios, "panos": panos, "correntes": correntes, "zonas": {k: {"nome": n, "cor": c} for k, (n, c) in zonas.items()}, "cobre": cobre} | (mais or {})
    size = g.grava(SAIDA / f"{nome}.glb", ficha)
    if com and os.environ.get("VER"):
        Image.fromarray((np.clip(img / 1.22, 0, 1) * 255).astype(np.uint8)).save(SAIDA / f"{nome}.png")
    print("PEÇA", nome, len(pecas), "partes", total, "triângulos", round(size / 1e6, 2), "MB", round(time.time() - t0, 1), "s", flush=True)


_o = objeto(C.v, C.tri, "n")
CORPO_NO = normais(_o)
bpy.data.objects.remove(_o)
# ---------------------------------------------------------------- catálogo: cada função monta uma peça
FEITAS = {}


def peca(nome, zonas, lado=1024, **mais):
    """Registra quem monta `nome`. A função devolve as peças; `zonas` são as cores que a pessoa troca."""

    def marca_(f):
        FEITAS[nome] = lambda: (limpa(), grava(nome, f(), zonas, lado, mais))
        FEITAS[nome].arquivo = f.__module__
        return f

    return marca_


def roda(nomes):
    """Sem nomes, faz todas as peças do arquivo chamado; `oculos-` faz todas as que começam assim."""
    for n in nomes or [k for k, f in FEITAS.items() if f.arquivo == "__main__"]:
        achou = [k for k in FEITAS if k == n or k.split("-", 1)[-1] == n or (n.endswith("-") and k.startswith(n))]
        for k in achou:
            try:
                FEITAS[k]()
            except Exception as e:  # noqa: BLE001 — uma peça que falha não para as outras
                import traceback

                print("FALHOU", k, type(e).__name__, str(e)[:200], traceback.format_exc().splitlines()[-3].strip()[:200], flush=True)


__all__ = [n for n in dir() if not n.startswith("__")]
