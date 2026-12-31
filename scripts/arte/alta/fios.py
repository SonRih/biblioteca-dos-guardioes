"""Cabelo em fitas: cada tufo é um caminho com várias fitas que se juntam na ponta, e obedece a uma corrente de ossos."""

from cranio import *  # noqa: F403
from scipy.cluster.vq import kmeans2

if PESSOA:  # um dos nossos; o cabelo da skin base diz qual é a cabeça
    from pessoa import *  # noqa: F403
    from pessoa import _ray

SEGMENTOS = 12
#: Corte da fita: arqueada por cima, quase chata por baixo. (lado, altura, u)
PERFIL = np.array([(-1, 0, 0.0), (-0.62, 0.62, 0.19), (0, 1.0, 0.5), (0.62, 0.62, 0.81), (1, 0, 1.0), (0, -0.22, 0.5)])


def _linear(h):
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _un(a):
    return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)


def alisa(p, vezes):
    p = np.array(p, float)
    for _ in range(vezes):
        p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    return p


def refaz(p, n):
    """O mesmo caminho com `n` pontos igualmente espaçados."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n)
    return np.stack([np.interp(s, d, p[:, k]) for k in range(3)], 1)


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
        self.cabeca = cabeca or MINHA
        self.cores = [_linear(c) for c in (raiz, base, ponta)]
        self.rnd = np.random.default_rng(semente)
        self.rasgo = rasgo
        self.partes, self.tufos = [], []

    def fita(self, p, larg, grossa, torce=0.0, cheio=0.30, fim=0.10, tufo=-1, t0=0.0, t1=1.0, escuro=0.0, cores=None, seg=SEGMENTOS):
        """`larg` é a meia largura; ela cresce até `cheio` e termina em `fim` da largura."""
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
        uv = np.stack(np.broadcast_arrays(u0 + PERFIL[None, :, 2] * vao, t[:, None]), -1)
        raiz, base, ponta = cores or self.cores
        a, b = np.clip(t / 0.22, 0, 1)[:, None], np.clip((t - 0.42) / 0.58, 0, 1)[:, None] ** 1.3
        rgb = (raiz * (1 - a) + base * a) * (1 - b) + ponta * b
        rgb = rgb * (1 - escuro) * self.rnd.uniform(0.93, 1.07)
        i, k = np.meshgrid(np.arange(n - 1), np.arange(m), indexing="ij")
        k1 = (k + 1) % m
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

    def tufo(self, p, larg, n=5, grossa=0.42, junta=0.55, cheio=0.32, espalha=0.0, solto=True, varia=0.12, fim=0.10, miolo=True, cores=None):
        """`junta`: quanto as fitas se encontram na ponta. `solto`: tem corrente própria; senão anda com a cabeça."""
        p = alisa(refaz(p, 30), 10)
        idx = len(self.tufos)
        self.tufos.append({"p": refaz(p, 40), "solto": solto, "peso": larg})
        r = self.rnd
        t = np.linspace(0, 1, 30)[:, None]
        _, lado, fora = quadro(p, self.cabeca.centro)
        k = dict(tufo=idx, cores=cores)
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
        p = alisa(refaz(p, 30), 6)
        self.tufos.append({"p": refaz(p, 40), "solto": True, "peso": larg})
        self.fita(p, larg, 0.5, tufo=idx, **k)

    def couro(self, linha, off=0.006):
        """A base rente à cabeça: `linha(az)` é a altura, em graus, em que o cabelo começa."""
        cab, ok = self.cabeca, []
        centro, tam = cab.centro, cab.tam
        for p, k in zip(cab.verts, cab.nela):
            d = p - centro
            ok.append(k and math.degrees(math.atan2(d[2], math.hypot(d[0], d[1]))) > linha(math.degrees(math.atan2(d[0], -d[1]))))
        orelha = (np.abs(cab.verts[:, 0]) > tam * 0.262) & (cab.verts[:, 2] < centro[2] + 0.02)
        obj = casca(np.array(ok) & ~orelha, off, "couro", 1, de=(cab.verts, cab.faces))
        obj.data.calc_loop_triangles()
        co, no = pontos(obj), normais(obj)
        tri = np.array([t.vertices[:] for t in obj.data.loop_triangles])
        bpy.data.objects.remove(obj)
        d = co - centro
        az = np.arctan2(d[:, 0], -d[:, 1])
        tras = np.array([0, 1.0, -0.35])
        self.partes.append({"co": co, "no": no, "uv": np.c_[(az / (2 * math.pi)) % 1 * 0.98, 0.05 + 0.10 * np.clip(d[:, 2] / tam + 0.5, 0, 1)], "fio": _un(tras - no * (no @ tras)[:, None]), "cor": np.repeat((self.cores[0] * 0.55 + self.cores[1] * 0.25)[None], len(co), 0), "t": np.zeros(len(co)), "tri": tri, "tufo": -1})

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


def barba_cheia(raiz, base, ponta, comp=0.125, n=150):
    """Acompanha as expressões, por isso não tem corrente própria."""
    c = Cabeleira(raiz, base, ponta, 3, 0.80)
    r = c.rnd
    zl, feitos = LABIO[2], []
    for _ in range(n * 9):
        x, z = r.uniform(-1, 1) * TAM * 0.27, QUEIXO - 0.045 + r.uniform(0, 1) * 0.24
        hit = _ray.ray_cast(Vector((x, CENTRO[1] - 0.9, z)), Vector((0, 1, 0)), 2)
        if hit[0] is None or hit[1].y > 0.45:
            continue
        p, m = np.array(hit[0]), np.array(hit[1])
        dx = abs(p[0]) / LABIO[3]
        if p[2] > zl - 0.026 + max(dx - 0.95, 0) * 0.085 or p[2] > zl + 0.16 or any(np.linalg.norm(p - q) < 0.0145 for q, _ in feitos):
            continue
        feitos.append((p, m))
    for p, m in sorted(feitos, key=lambda f: f[0][2])[:n]:
        dx = abs(p[0]) / LABIO[3]
        desce = np.array([-p[0] * 1.3, -0.30, -1.0])
        desce = _un(desce - m * (desce @ m) * 0.75)
        size = comp * r.uniform(0.85, 1.2) * np.interp(dx, (0, 1, 2.4), (1.15, 1.0, 0.45))
        t = np.linspace(0, 1, 12)[:, None]
        q = p - m * 0.002 + m * 0.013 * np.sin(np.minimum(t * 1.7, 1.5)) + desce * size * t + np.array([0, 0.018, 0]) * t**2
        c.tufos.append({"p": refaz(q, 40), "solto": False, "peso": 0.01})
        c.fita(q, 0.0125 * r.uniform(0.85, 1.25), 0.45, r.normal(0, 0.10), 0.35, 0.05, tufo=len(c.tufos) - 1, escuro=r.uniform(-0.05, 0.15), seg=6)
    for s in (1, -1):
        for k in range(7):
            f, pts = k / 6, []
            for t in np.linspace(0, 1, 12):
                x = s * (0.004 + f * 0.030 + t * (LABIO[3] * 1.10 - f * 0.018))
                z = zl + 0.021 + 0.008 * (1 - f) - 0.034 * t**1.8 - 0.004 * f
                hit = _ray.ray_cast(Vector((x, CENTRO[1] - 0.9, z)), Vector((0, 1, 0)), 2)
                if hit[0] is None:
                    break
                pts.append(np.array(hit[0]) + np.array(hit[1]) * (0.003 + 0.007 * math.sin(min(t * 2, 1.4))))
            if len(pts) == 12:
                c.tufos.append({"p": refaz(np.array(pts), 40), "solto": False, "peso": 0.01})
                c.fita(np.array(pts), 0.0095, 0.55, 0, 0.45, 0.05, tufo=len(c.tufos) - 1, escuro=r.uniform(-0.05, 0.12), seg=8)
    return c
