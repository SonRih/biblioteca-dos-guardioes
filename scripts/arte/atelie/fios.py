"""Cabelo e barba em fitas: cada tufo é um caminho com várias fitas que se juntam na ponta e obedece a uma corrente de ossos."""

from grava import *  # noqa: F403
from scipy.cluster.vq import kmeans2

class Cabeca:
    """Serve para as nossas e para a de um modelo trazido de fora. Medidas com Z para cima e frente em -Y."""

    def __init__(self, verts, faces, nela, centro, tam, queixo):
        self.verts, self.faces, self.nela = np.asarray(verts, float), faces, np.asarray(nela, bool)
        self.centro, self.tam, self.queixo = np.asarray(centro, float), float(tam), float(queixo)
        self.raio = BVHTree.FromPolygons([tuple(v) for v in self.verts], faces)
        self.obst = [self.raio]

    def cranio(self, az, el):
        """Ponto e direção na cabeça; az 0 é a frente e cresce para a esquerda dela; el 90 é o alto."""
        a, e = math.radians(az), math.radians(el)
        way = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])
        hit = self.raio.ray_cast(Vector(self.centro + way * 1.0), Vector(-way), 1.0)
        return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (self.centro + way * 0.15, way)

    def desvia_de(self, obj):
        """O cabelo também cai por cima desta peça."""
        self.obst.append(BVHTree.FromPolygons([tuple(p) for p in pontos(obj)], [tuple(p.vertices) for p in obj.data.polygons]))

    def guia(self, az, el, rumo, comp, peso=0.3, solta=0.02, onda=0.0, fase=0.0, passos=26, vento=(0, 0, 0), rente=0.010):
        """O caminho de uma mecha: `rumo` é a direção de saída (x, y, z); `peso` puxa para baixo; negativo ergue."""
        p, n = self.cranio(az, el)
        d = np.asarray(rumo, float)
        d = d - n * min(d @ n, 0)
        d /= np.linalg.norm(d)
        path = [p - n * 0.004]
        step = comp / passos
        q = p + n * rente
        for i in range(passos):
            t = i / passos
            d = d + np.array([0, 0, -peso]) * (0.25 + t) * 0.30 + np.asarray(vento) * t * 0.12
            d /= np.linalg.norm(d)
            q = q + d * step
            lift = rente + solta * min(t * 2.2, 1)
            for tree in self.obst:
                at, m, _, _ = tree.find_nearest(Vector(q))
                if at is None:
                    continue
                m = np.array(m)
                gap = (q - np.array(at)) @ m
                if gap < lift and np.linalg.norm(q - np.array(at)) < 0.16:
                    q = np.array(at) + m * lift
                    d = d - m * min(d @ m, 0)
                    d /= np.linalg.norm(d) + 1e-9
            path.append(q.copy())
        path = np.array(path)
        for _ in range(3):
            path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        if onda:
            t = np.linspace(0, 1, len(path))
            tang = np.gradient(path, axis=0)
            tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
            side = np.cross(tang, path - self.centro)
            side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
            path = path + side * (np.sin(t * 7 + fase) * onda * t)[:, None]
        return path


SEGMENTOS = 9
#: Corte da fita: um arco aberto por baixo. (lado, altura, u)
PERFIL = np.array([(-1, 0, 0.0), (-0.62, 0.62, 0.19), (0, 1.0, 0.5), (0.62, 0.62, 0.81), (1, 0, 1.0)])


_linear = linear


def _un(a):
    return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)


def quadro(p, centro):
    """Direção, lado e para fora em cada ponto, sem torcer de repente."""
    tang = _un(np.gradient(p, axis=0))
    fora = p - centro
    fora[:, 2] *= 0.6
    fora = _un(fora - tang * (fora * tang).sum(1, keepdims=True))
    for i in range(1, len(p)):
        f = fora[i] * 0.30 + fora[i - 1] * 0.70
        fora[i] = _un(f - tang[i] * (f @ tang[i]))
    return tang, np.cross(tang, fora), fora


class Cabeleira:
    """Junta tufos e entrega malha, cor, sombra e correntes. Cores em linear."""

    def __init__(self, raiz, base, ponta, semente=1, rasgo=0.72, cabeca=None):
        self.cabeca = cabeca or CABECA
        self.cores = [_linear(c) for c in (raiz, base, ponta)]
        self.rnd = np.random.default_rng(semente)
        self.rasgo = rasgo
        self.partes, self.tufos = [], []

    def fita(self, p, larg, grossa, torce=0.0, cheio=0.30, fim=0.10, tufo=-1, t0=0.0, t1=1.0, escuro=0.0, cores=None, seg=SEGMENTOS, nasce=False):
        """`larg` é a meia largura; ela cresce até `cheio` e termina em `fim` da largura. `nasce`: a raiz aparece, então é
        nela que o fio acaba em pontas (a outra ponta some no prendedor)."""
        n = seg + 1
        p = refaz(p, n)
        t = np.linspace(0, 1, n)
        tang, lado, fora = quadro(p, self.cabeca.centro)
        c, s = np.cos(torce * t)[:, None], np.sin(torce * t)[:, None]
        lado, fora = lado * c + fora * s, fora * c - lado * s
        w = larg * (0.62 + 0.38 * np.sin(np.minimum(t / cheio, 1) * math.pi / 2)) * (fim + (1 - fim) * np.clip(1 - np.maximum(t - cheio, 0) / (1 - cheio), 0, 1) ** 0.62)
        h = grossa * larg * np.minimum(w / larg, 1) * (0.55 + 0.45 * np.sin(np.minimum(t / 0.25, 1) * math.pi / 2))
        m = len(PERFIL)
        co = p[:, None] + lado[:, None] * (PERFIL[None, :, 0, None] * w[:, None, None]) + fora[:, None] * (PERFIL[None, :, 1, None] * h[:, None, None])
        no = _un(lado[:, None] * (PERFIL[None, :, 0, None] * 0.9) + fora[:, None] * np.where(PERFIL[:, 1] >= 0, 0.35 + PERFIL[:, 1], -1.0)[None, :, None])
        vao = min(larg * 2 / 0.34, 0.42)
        u0 = self.rnd.uniform(0, 1 - vao)
        v = np.interp(t, (0, 0.12, 1), (1.04, 0.62, 0.08)) if nasce else t
        uv = np.stack(np.broadcast_arrays(u0 + PERFIL[None, :, 2] * vao, v[:, None]), -1)
        raiz, base, ponta = cores or self.cores
        a, b = np.clip(t / 0.22, 0, 1)[:, None], np.clip((t - 0.42) / 0.58, 0, 1)[:, None] ** 1.3
        rgb = (raiz * (1 - a) + base * a) * (1 - b) + ponta * b
        rgb = rgb * (1 - escuro) * self.rnd.uniform(0.93, 1.07)
        i, k = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
        k1 = k + 1
        q = np.stack([i * m + k, i * m + k1, (i + 1) * m + k1, (i + 1) * m + k], -1).reshape(-1, 4)
        tri = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
        self.partes.append(
            {
                "co": co.reshape(-1, 3),
                "no": no.reshape(-1, 3),
                "uv": uv.reshape(-1, 2),
                "fio": np.repeat(tang, m, 0),
                "cor": np.repeat(rgb, m, 0),
                "t": np.repeat(t0 + (t1 - t0) * t, m),
                "tri": tri,
                "tufo": tufo,
            }
        )

    def tufo(self, p, larg, n=5, grossa=0.42, junta=0.55, cheio=0.32, espalha=0.0, solto=True, varia=0.12, fim=0.10, miolo=True, cores=None, nasce=False):
        """`junta`: quanto as fitas se encontram na ponta. `solto`: tem corrente própria; senão anda com a cabeça."""
        p = suaviza(refaz(p, 30), 10)
        idx = len(self.tufos)
        self.tufos.append({"p": refaz(p, 40), "solto": solto, "peso": larg})
        r = self.rnd
        t = np.linspace(0, 1, 30)[:, None]
        _, lado, fora = quadro(p, self.cabeca.centro)
        k = dict(tufo=idx, cores=cores, nasce=nasce)
        if miolo:  # a fita do fundo: larga e escura, fecha os vãos
            self.fita(p - fora * larg * 0.10, larg * 0.88, grossa * 0.8, 0, cheio, fim, t1=1.0, escuro=0.34, **k)
        for i in range(n):
            s = (i / max(n - 1, 1) * 2 - 1) * 0.74 + r.normal(0, 0.08)
            comp = np.clip(1 - abs(r.normal(0, varia)) - abs(s) * 0.06, 0.55, 1.0)
            abre = (1 - junta * t**1.15) * larg + espalha * t**1.6
            q = p + lado * s * abre + fora * larg * (0.16 * (1 - s * s) + r.uniform(0.02, 0.20)) * (1 - 0.5 * t)
            q = q + lado * np.sin(t * r.uniform(2.0, 4.5) + r.uniform(0, 6)) * larg * 0.10 * t
            corte = max(int(30 * comp), 12)
            self.fita(q[:corte], larg * r.uniform(0.36, 0.52), grossa, r.normal(0, 0.10) + s * 0.25, cheio, fim, t1=corte / 30, escuro=r.uniform(-0.05, 0.12), **k)

    def fio(self, p, larg, **k):
        """Um fio solto, sozinho."""
        idx = len(self.tufos)
        p = suaviza(refaz(p, 30), 6)
        self.tufos.append({"p": refaz(p, 40), "solto": True, "peso": larg})
        self.fita(p, larg, 0.5, tufo=idx, **k)

    def couro(self, linha, off=0.006, tom=1.0):
        """A base rente à cabeça: `linha(az)` é a altura, em graus, em que o cabelo começa. Quem desenha a testa são as pontas
        dos fios: a malha passa da linha e o recorte segue a distância até ela, também onde ela desce a pique, na têmpora."""
        cab = self.cabeca
        centro, tam = cab.centro, cab.tam
        borda = np.array([cab.cranio(az, linha(az))[0] for az in np.arange(-180, 181, 1.5)])
        perto = cKDTree(refaz(borda, 900))

        # a orelha é o que mais sobra para o lado; o cabelo contorna essa elipse
        face = cab.verts[cab.verts[:, 2] > cab.queixo]
        abas = face[np.argsort(-np.abs(face[:, 0]))[:60], 1:]
        meio, vao = (abas.max(0) + abas.min(0)) / 2, (abas.max(0) - abas.min(0)) / 2 + (0.008, 0.006)

        def orelha(p):
            fora = (np.linalg.norm((p[:, 1:] - meio) / vao, axis=1) - 1) * vao.min()
            return np.where(np.abs(p[:, 0]) > tam * 0.262, fora, 1.0)

        def dentro(p):
            """Distância até a linha do cabelo, em metros; negativa do lado da pele."""
            d = p - centro
            az, el = np.degrees(np.arctan2(d[:, 0], -d[:, 1])), np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
            return np.minimum(perto.query(p)[0] * np.where(el > [linha(a) for a in az], 1, -1), orelha(p))

        obj = casca(cab.nela & (dentro(cab.verts) > -0.020) & (orelha(cab.verts) > -0.008), off, 2, de=(cab.verts, [tuple(f) for f in cab.faces]))
        obj.data.calc_loop_triangles()
        co, no = pontos(obj), normais(obj)
        tri = np.array([t.vertices[:] for t in obj.data.loop_triangles])
        bpy.data.objects.remove(obj)
        d = co - centro
        az = np.arctan2(d[:, 0], -d[:, 1])
        v = np.interp(dentro(co - no * off), (-0.012, 0.0, 0.010, 0.024, 0.060), (1.30, 0.94, 0.78, 0.45, 0.10))
        tras = np.array([0, 1.0, -0.35])
        tom = (self.cores[0] * 0.55 + self.cores[1] * 0.25) * tom
        volta_ = np.round(az[tri].max(1) - az[tri].min(1), 2) > 3  # a emenda de trás
        u = az / (2 * math.pi) * 5
        tri = tri[~volta_] if volta_.sum() < 3 else tri
        self.partes.append({"co": co, "no": no, "uv": np.c_[u - u.min(), v], "fio": _un(tras - no * (no @ tras)[:, None]), "cor": np.repeat(tom[None], len(co), 0), "t": np.zeros(len(co)), "tri": tri, "tufo": -1})

    # ------------------------------------------------------------------
    def correntes(self, limite=22, juntas=4, livre=0.050):
        """Tufos vizinhos dividem uma corrente. Ela começa onde o cabelo deixa a cabeça."""
        soltos = [i for i, f in enumerate(self.tufos) if f["solto"]]
        for f in self.tufos:
            p = f["p"]
            gap = np.array([(lambda h: 9 if h[0] is None else np.linalg.norm(q - np.array(h[0])))(self.cabeca.raio.find_nearest(Vector(q))) for q in p])
            fora = np.where((gap > livre) | (p[:, 2] < self.cabeca.queixo + 0.05))[0]
            f["t0"] = float(np.clip((fora[0] if len(fora) else 39) / 39, 0.10, 0.62))
        if not soltos:
            return []
        F_ = np.array([np.r_[self.tufos[i]["p"][12], self.tufos[i]["p"][24], self.tufos[i]["p"][39] * 1.2] for i in soltos])
        k = min(limite, len(soltos))
        _, dono = kmeans2(F_, k, minit="++", seed=4, iter=40)
        out = []
        for c in range(k):
            membros = [soltos[i] for i in np.where(dono == c)[0]]
            if not membros:
                continue
            w = np.array([self.tufos[i]["peso"] * np.linalg.norm(np.diff(self.tufos[i]["p"], axis=0), axis=1).sum() for i in membros])
            w /= w.sum()
            t0 = sum(self.tufos[i]["t0"] * a for i, a in zip(membros, w))
            caminho = sum(np.stack([np.interp(np.linspace(self.tufos[i]["t0"], 1, juntas + 1), np.linspace(0, 1, 40), self.tufos[i]["p"][:, e]) for e in range(3)], 1) * a for i, a in zip(membros, w))
            for i in membros:
                self.tufos[i]["corrente"] = len(out)
            out.append({"p": caminho, "t0": t0, "comp": float(np.linalg.norm(np.diff(caminho, axis=0), axis=1).sum())})
        return out

    def pronto(self, limite=22, juntas=4, raios=14, alcance=0.16, extras=()):
        """Arrays finais. `peso`: (osso, valor) em relação às correntes: -1 é a cabeça."""
        cad = self.correntes(limite, juntas)
        for x in self.partes:
            f = self.tufos[x["tufo"]] if x["tufo"] >= 0 else None
            n = len(x["co"])
            x["ossos"], x["valor"] = np.full((n, 2), -1), np.zeros((n, 2))
            x["valor"][:, 0] = 1
            if f and "corrente" in f:
                s = np.clip((x["t"] - f["t0"]) / (1 - f["t0"]), 0, 1) * juntas
                a = np.clip(np.floor(s - 0.5), -1, juntas - 1).astype(int)
                b = np.clip(s - 0.5 - np.floor(s - 0.5), 0, 1)
                nome = lambda j: np.where(j < 0, -1, f["corrente"] * juntas + np.minimum(j, juntas - 1))  # noqa: E731
                x["ossos"] = np.stack([nome(a), nome(a + 1)], 1)
                x["valor"] = np.stack([1 - b, b], 1)
                x["valor"][x["t"] <= f["t0"] * 0.999] = (1, 0)
                x["ossos"][x["t"] <= f["t0"] * 0.999] = -1
        at, tris, junto = 0, [], {}
        for x in self.partes:
            tris.append(x["tri"] + at)
            at += len(x["co"])
        for k in ("co", "no", "uv", "fio", "cor", "t", "ossos", "valor"):
            junto[k] = np.concatenate([x[k] for x in self.partes])
        junto["tri"] = np.concatenate(tris)
        # sombra de contato: quanto do céu em volta está coberto por outras mechas
        self.triangulos = len(junto["tri"])
        solido = BVHTree.FromPolygons([tuple(p) for p in np.r_[junto["co"], self.cabeca.verts]], [tuple(map(int, t)) for t in np.r_[junto["tri"], np.array([(f[0], f[k], f[k + 1]) for f in self.cabeca.faces for k in range(1, len(f) - 1)]) + at]])
        rnd = np.random.default_rng(2)
        r, a = np.sqrt(rnd.uniform(size=raios)), rnd.uniform(size=raios) * 2 * math.pi
        hemi = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - r**2)]
        ao = np.ones(at)
        for i, (p, n) in enumerate(zip(junto["co"], junto["no"])):
            x = np.cross(n, (0, 0, 1) if abs(n[2]) < 0.9 else (1, 0, 0))
            x /= np.linalg.norm(x)
            pt = Vector(p + n * 0.006)
            hit = 0.0
            for w in hemi @ np.array([x, np.cross(n, x), n]):
                d = solido.ray_cast(pt, Vector(w), alcance)[3]
                if d is not None:
                    hit += 1 - d / alcance
            ao[i] = 1 - hit / raios
        junto["ao"] = ao
        junto["correntes"] = np.array([c["p"] for c in cad]) if cad else np.zeros((0, juntas + 1, 3))
        junto["rasgo"] = self.rasgo
        return junto


def rumo_(az):
    """Para fora da cabeça, na horizontal, na direção `az`."""
    a = math.radians(az)
    return np.array([math.sin(a), -math.cos(a), 0.0])



TONS = ("#6f6f6f", "#cfcfcf", "#ffffff")  # a cor é escolha de quem usa
_c = np.load(ARTE / "cabeca.npz")
CABECA = Cabeca(_c["verts"], [tuple(map(int, f)) for f in _c["faces"]], _c["nela"], _c["centro"], _c["tam"], _c["queixo"])
CABECA.obst.append(C.bvh)  # o cabelo comprido também cai por cima dos ombros
CENTRO, TAM, QUEIXO = CABECA.centro, CABECA.tam, CABECA.queixo


def folga_nos_ombros(quanto):
    """Cabelo comprido cai por fora da gola: afasta o caminho do corpo, abaixo do queixo."""

    def ajusta(p):
        p = np.array(p, float)
        for i, x in enumerate(p):
            if x[2] > QUEIXO + 0.02:
                continue
            at, n, _, d = C.bvh.find_nearest(Vector(x))
            if at is not None and (Vector(x) - at).dot(n) < quanto and d < 0.3:
                p[i] = np.array(at + n * quanto)
        return suaviza(p, 3)

    return ajusta


def grava_cabelo(nome, c, correntes=22, juntas=4, zona=None, osso="head", mais=None, raios=14):
    """`zona`: nula para cabelo (segue a cor do cabelo); para pelo de roupa, (chave, nome, cor)."""
    t0 = time.time()
    h = c.pronto(correntes, juntas, raios)
    g, n = Glb(), len(h["co"])
    usados, proprios, cadeias = [osso], [], []
    for k, p in enumerate(yup(h["correntes"])):
        pai = osso
        for j in range(juntas):
            proprios.append({"n": f"mecha{k}.{j}", "p": pai, "at": np.round(p[j], 5).tolist()})
            pai = f"mecha{k}.{j}"
            usados.append(pai)
        cadeias.append({"ossos": [f"mecha{k}.{j}" for j in range(juntas)], "ponta": np.round(p[-1], 5).tolist(), "pai": osso})
    J4, W4 = np.zeros((n, 4), int), np.zeros((n, 4), int)
    J4[:, :2] = np.where(h["ossos"] < 0, 0, h["ossos"] + 1)
    a = np.round(h["valor"][:, 0] * 255).astype(int)
    W4[:, 0], W4[:, 1] = a, 255 - a
    J4[W4 == 0] = 0
    mat = {"name": "mecha", "doubleSided": True, "extras": {"rasgo": round(float(h["rasgo"]), 3)} | ({"zona": zona[0], "parte": zona[3] if len(zona) > 3 else "cima"} if zona else {}), "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.5}}
    cor = np.c_[np.sqrt(np.clip(h["cor"], 0, 1)), h["ao"]]
    g.malha(nome, mat, yup(h["co"]), yup(h["no"]), np.c_[h["uv"][:, 0] / 5, np.clip(h["uv"][:, 1], 0, 1)], J4, W4, h["tri"], cor, None, {"_FIO": (np.round(yup(h["fio"]) * 127).astype(np.int8), "VEC3", 5120, True)})
    size = g.grava(SAIDA / f"{nome}.glb", {"ossos": usados, "proprios": proprios, "correntes": cadeias} | (mais or {}))
    print("FIO", nome, len(h["tri"]), "triângulos", len(cadeias), "correntes", round(size / 1e6, 2), "MB", round(time.time() - t0, 1), "s", flush=True)


def pelagem(pts, nor, rumo, comp, larg=0.022, fitas=3, zona="p", parte="cima", pesos=None, semente=5, grossa=0.45, tons=("#7a7a7a", "#d8d8d8", "#ffffff"), solta=0.35, seg=5, cai=0.35, varia=0.25, rasgo=0.70):
    """
    Pelo de gola, manto e barra: um tufo em cada ponto. `rumo`: (n, 3) ou um só; `comp`: tamanho, ou lista;
    `solta`: quanto levanta antes de deitar.
    """
    c = Cabeleira(*tons, semente, rasgo)
    r = c.rnd
    pts, nor = np.asarray(pts, float), np.asarray(nor, float)
    rumo = np.broadcast_to(np.asarray(rumo, float), pts.shape)
    comp = np.broadcast_to(np.asarray(comp, float), (len(pts),))
    raiz = []
    t = np.linspace(0, 1, 10)[:, None]
    for p, n, d, k in zip(pts, nor, rumo, comp):
        d = d - n * (d @ n) * 0.8
        d = d / (np.linalg.norm(d) + 1e-9)
        lado = np.cross(n, d)
        for i in range(fitas):
            s = (i - (fitas - 1) / 2) / max(fitas, 1)
            kk = k * r.uniform(1 - varia, 1 + varia)
            w = d + lado * (s * 0.5 + r.normal(0, 0.16)) + n * r.normal(0, 0.05)
            q = p + lado * s * larg * 1.6 + w * kk * t + n * (solta * kk * np.sin(np.minimum(t * 1.5, 1.4)) - 0.004) + np.array([0, 0, -cai]) * kk * t**2
            antes = len(c.partes)
            c.tufos.append({"p": refaz(q, 40), "solto": False, "peso": 0.01})
            c.fita(q, larg * r.uniform(0.8, 1.2), grossa, r.normal(0, 0.15), 0.30, 0.05, tufo=len(c.tufos) - 1, escuro=r.uniform(-0.05, 0.18), seg=seg)
            raiz.append(np.repeat(p[None], len(c.partes[antes]["co"]), 0))
    h = c.pronto(1, 2, 10, 0.12)
    h["raiz"] = np.concatenate(raiz)
    return Pelo(h, zona, parte, pesos)


def faixa_de_pelo(alvo, caminho, larg=0.10, fileiras=3, passo_=0.028, comp=0.10, rumo=(0, 0, -1), **k):
    """Uma barra peluda ao longo de `caminho` (pontos): gola, punho, cano de bota."""
    p = np.asarray(caminho, float)
    comp_ = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
    p = refaz(p, max(int(comp_ / passo_), 4))
    pts, nor = [], []
    for f in range(fileiras):
        for q in p + [0, 0, larg * (0.5 - f / max(fileiras - 1, 1)) if fileiras > 1 else 0]:
            a, n = alvo.perto(q)
            pts.append(a)
            nor.append(n)
    return pelagem(pts, nor, rumo, comp, **k)


__all__ = [n for n in dir() if not n.startswith("__")]
