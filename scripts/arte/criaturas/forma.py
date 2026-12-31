"""Escultura por volumes: cada músculo, osso e tufo é um volume simples, e todos se fundem numa pele só.

Medidas em (lado, frente, alto): o bicho está em pé no zero, olha para +frente, e a cernelha fica perto de 1. O que tem lado
positivo e nome terminado em `.L` ganha o par do outro lado sozinho.
"""

import math

import bpy  # antes do bmesh: é ele que traz os outros módulos
import bmesh  # noqa: I001
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes

V = lambda *a: np.array(a, float)  # noqa: E731
ESPELHO = V(-1, 1, 1)


def un(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def passo(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mistura(a, b, t):
    return a + (b - a) * t


def base_de(frente, cima=(0, 0, 1)):
    """Três eixos em colunas: lado, `frente`, cima."""
    f = un(frente)
    x = un(np.cross(f, cima))
    return np.stack([x, f, np.cross(x, f)], 1)


def curva(pts, n=24):
    """Passa macio pelos pontos dados (Catmull-Rom, por igual no comprimento)."""
    p = np.asarray(pts, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1 : i + 3]
        t = np.linspace(0, 1, 24, endpoint=i == len(q) - 3)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    out = np.concatenate(out)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out[:, :3], axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, s[-1], n), s, out[:, k]) for k in range(out.shape[1])], 1)


# ---------------------------------------------------------------- volumes
class Volume:
    """Um cone de pontas redondas, ou uma elipse. `osso`: quem o carrega; `parte`: nome para pintar e pentear."""

    def __init__(self, osso, parte, k, pelo, rumo, corta):
        self.osso, self.parte, self.k, self.pelo, self.rumo, self.corta = osso, parte, k, pelo, rumo, corta

    def par(self):
        import copy

        o = copy.copy(self)
        o.lado = -1
        o.osso = self.osso.replace(".L", ".R")
        return o

    lado = 1

    def __call__(self, p):
        return self.dist(p if self.lado > 0 else p * ESPELHO)

    def caixa(self, folga):
        a, b = self.limite()
        if self.lado < 0:
            a, b = V(-b[0], *a[1:]), V(-a[0], *b[1:])
        return a - folga, b + folga

    def sentido(self):
        r = np.asarray(self.rumo if self.rumo is not None else self.eixo(), float)
        return r * ESPELHO if self.lado < 0 else r


class Cone(Volume):
    def __init__(self, osso, a, b, ra, rb, parte=None, k=0.05, pelo=None, rumo=None, corta=False, chato=None):
        super().__init__(osso, parte or osso.split(".")[0], k, pelo, rumo, corta)
        self.a, self.b, self.ra, self.rb = np.asarray(a, float), np.asarray(b, float), ra, rb
        # chato: (eixo, quanto): achata o corte nesse eixo
        self.chato = None if chato is None else (un(chato[0]), chato[1])

    def eixo(self):
        return un(self.b - self.a)

    def limite(self):
        r = max(self.ra, self.rb)
        return np.minimum(self.a, self.b) - r, np.maximum(self.a, self.b) + r

    def dist(self, p):
        menor = 1.0
        ba = self.b - self.a
        pa = p - self.a
        if self.chato is not None:
            e, q = self.chato
            e = un(e - un(ba) * (e @ un(ba)))
            pa = pa + (pa @ e)[..., None] * e * (1 / q - 1)
            menor = min(1.0, q)
        r1, r2 = self.ra, self.rb
        l2 = ba @ ba
        rr = r1 - r2
        a2 = l2 - rr * rr
        if a2 <= 0:  # uma ponta engole a outra
            return (np.linalg.norm(pa if r1 > r2 else pa - ba, axis=-1) - max(r1, r2)) * menor
        il2 = 1 / l2
        y = pa @ ba
        z = y - l2
        x = pa * l2 - ba * y[..., None]
        x2 = (x * x).sum(-1)
        y2, z2 = y * y * l2, z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
        d = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, d)
        d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, d)
        return d * menor


class Elipse(Volume):
    def __init__(self, osso, c, r, parte=None, k=0.05, pelo=None, rumo=None, corta=False, giro=None):
        super().__init__(osso, parte or osso.split(".")[0], k, pelo, rumo, corta)
        self.c, self.r = np.asarray(c, float), np.asarray(r, float) * np.ones(3)
        self.m = None if giro is None else np.asarray(giro, float)  # colunas: os eixos da elipse

    def eixo(self):
        return V(0, -1, 0)

    def limite(self):
        r = self.r if self.m is None else np.abs(self.m) @ self.r
        return self.c - r, self.c + r

    def dist(self, p):
        q = p - self.c
        if self.m is not None:
            q = q @ self.m
        a, b = np.linalg.norm(q / self.r, axis=-1), np.linalg.norm(q / self.r**2, axis=-1)
        return np.where(a < 1e-6, -self.r.min(), a * (a - 1) / np.maximum(b, 1e-9))


class Escultura:
    def __init__(self, malha=0.012):
        self.v, self.malha = [], malha

    def cone(self, osso, a, b, ra, rb, **k):
        self.v.append(Cone(osso, a, b, ra, rb, **k))
        return self.v[-1]

    def bola(self, osso, c, r, **k):
        self.v.append(Elipse(osso, c, r, **k))
        return self.v[-1]

    def cadeia(self, ossos, pts, raios, **k):
        """Uma linha de cones, cada trecho com o seu osso."""
        for i in range(len(pts) - 1):
            self.cone(ossos if isinstance(ossos, str) else ossos[min(i, len(ossos) - 1)], pts[i], pts[i + 1], raios[i], raios[i + 1], **k)

    def tufo(self, osso, base, rumo, comp, raio, cai=0.0, k=0.018, **m):
        """Uma mecha pontuda, que nasce na pele e cai um pouco."""
        base, rumo = np.asarray(base, float), un(rumo)
        meio = base + rumo * comp * 0.5 + V(0, 0, -cai * comp * 0.12)
        fim = base + rumo * comp + V(0, 0, -cai * comp * 0.5)
        # a armadura e a sela se assentam no corpo, e não nas mechas
        self.cone(osso, base - rumo * raio * 0.4, meio, raio, raio * 0.66, k=k, **m).mecha = True
        self.cone(osso, meio, fim, raio * 0.66, 0.004, k=0.004, **m).mecha = True

    def todos(self):
        return [x for v in self.v for x in ((v, v.par()) if ".L" in v.osso or v.__dict__.get("dois") else (v,))]

    # ------------------------------------------------------------ campo e malha
    def campo(self, sem_mechas=False):
        vs = [v for v in self.todos() if not (sem_mechas and getattr(v, "mecha", False))]
        ca = np.min([v.caixa(0)[0] for v in vs if not v.corta], 0) - 0.05
        cb = np.max([v.caixa(0)[1] for v in vs if not v.corta], 0) + 0.05
        h = self.malha
        n = np.ceil((cb - ca) / h).astype(int) + 1
        # o meio do corpo cai exatamente num plano da grade: os dois lados saem iguais
        meia = int(math.ceil(max(cb[0], -ca[0]) / h))
        xs = np.arange(0, meia + 1) * h
        ys, zs = ca[1] + np.arange(n[1]) * h, ca[2] + np.arange(n[2]) * h
        F = np.full((len(xs), len(ys), len(zs)), 9.0, np.float32)
        for v in vs:
            folga = 0.16 + v.k
            a, b = v.caixa(folga)
            if b[0] < 0:
                continue
            i0, i1 = [np.clip(np.searchsorted(g, [lo, hi]), 0, len(g)) for g, lo, hi in ((xs, a[0], b[0]), (ys, a[1], b[1]), (zs, a[2], b[2]))][0:1][0]
            j0, j1 = np.clip(np.searchsorted(ys, [a[1], b[1]]), 0, len(ys))
            k0, k1 = np.clip(np.searchsorted(zs, [a[2], b[2]]), 0, len(zs))
            if i1 <= i0 or j1 <= j0 or k1 <= k0:
                continue
            g = np.stack(np.meshgrid(xs[i0:i1], ys[j0:j1], zs[k0:k1], indexing="ij"), -1)
            d = v(g).astype(np.float32)
            f = F[i0:i1, j0:j1, k0:k1]
            k = v.k
            if v.corta:
                m = np.maximum(k - np.abs(f + d), 0) / k
                F[i0:i1, j0:j1, k0:k1] = np.maximum(f, -d) + m * m * k * 0.25
            else:
                m = np.maximum(k - np.abs(f - d), 0) / k
                F[i0:i1, j0:j1, k0:k1] = np.minimum(f, d) - m * m * k * 0.25
        self.F = np.concatenate([F[:0:-1], F])
        self.o = V(-xs[-1], ys[0], zs[0])
        return self

    def le(self, F, p):
        return map_coordinates(F, ((p - self.o) / self.malha).T, order=1, mode="nearest")

    def pele(self, teto, macio=0.6):
        """A malha da pele com `teto` triângulos, e a normal de cada ponto."""
        self.campo()
        F = gaussian_filter(self.F, macio) if macio else self.F
        co, tri, _, _ = marching_cubes(F, 0.0, spacing=(self.malha,) * 3)
        co = co + self.o
        # só o maior pedaço: volume solto é engano de medida
        from scipy.sparse import coo_matrix
        from scipy.sparse.csgraph import connected_components

        n, qual = connected_components(coo_matrix((np.ones(len(tri) * 2), (np.r_[tri[:, 0], tri[:, 1]], np.r_[tri[:, 1], tri[:, 2]])), (len(co),) * 2))
        if n > 1:
            conta = np.bincount(qual)
            grandes = conta > conta.max() * 0.3  # as duas asas são dois pedaços do mesmo tamanho
            solto = [(int(conta[i]), np.round(co[qual == i].mean(0), 2).tolist()) for i in range(n) if not grandes[i]]
            if solto and max(s for s, _ in solto) > 60:
                print("  SOLTOS", sorted(solto, reverse=True)[:4])
            fica = grandes[qual[tri[:, 0]]]
            tri = tri[fica]
            use, volta = np.unique(tri, return_inverse=True)
            co, tri = co[use], volta.reshape(-1, 3)
        co, tri = reduz(co, tri, teto)
        self.G = np.stack(np.gradient(F, self.malha), 0)
        no = un(np.stack([self.le(g, co) for g in self.G], 1))
        a = co[tri]
        fora = np.einsum("ij,ij->i", np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), no[tri[:, 0]])
        if (fora < 0).mean() > 0.5:
            tri = tri[:, ::-1]
        return co, no, tri

    def sombra(self, co, no):
        """Quanto cada ponto fica escondido, medido no próprio campo."""
        s = np.zeros(len(co))
        for h, w in ((0.025, 0.9), (0.055, 0.8), (0.10, 0.6), (0.15, 0.5)):
            s += np.clip(h - self.le(self.F, co + no * h), 0, h) / h * w
        return np.clip(1 - s * 0.55, 0, 1)

    # ------------------------------------------------------------ o que cada ponto herda dos volumes
    def influencia(self, co, tau=0.022):
        vs = [v for v in self.todos() if not v.corta]
        D = np.stack([v(co) for v in vs], 1)
        w = np.exp(-(D - D.min(1, keepdims=True)) / tau) * (D < D.min(1, keepdims=True) + 0.25)
        return vs, w / w.sum(1, keepdims=True)


def reduz(co, tri, teto):
    if len(tri) <= teto:
        return co, tri
    me = bpy.data.meshes.new("m")
    me.from_pydata(co.tolist(), [], tri.tolist())
    ob = bpy.data.objects.new("m", me)
    bpy.context.scene.collection.objects.link(ob)
    mod = ob.modifiers.new("d", "DECIMATE")
    mod.ratio, mod.use_symmetry, mod.symmetry_axis = teto / len(tri), True, "X"
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg).to_mesh()
    ev.calc_loop_triangles()
    c, t = np.empty(len(ev.vertices) * 3), np.empty(len(ev.loop_triangles) * 3, int)
    ev.vertices.foreach_get("co", c)
    ev.loop_triangles.foreach_get("vertices", t)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return c.reshape(-1, 3), t.reshape(-1, 3)


# ---------------------------------------------------------------- formas soltas: (pontos, triângulos)
def tubo(pts, raios, lados=8, chato=1.0, cima=(0, 0, 1), torce=0.0):
    """Chifre, garra, presa, bigode: um tubo que segue os pontos e afina."""
    p = np.asarray(pts, float)
    r = np.ones(len(p)) * raios if np.isscalar(raios) else np.asarray(raios, float)
    t = un(np.gradient(p, axis=0))
    x = np.empty_like(p)
    ref = np.asarray(cima, float)
    for i in range(len(p)):
        a = ref - t[i] * (ref @ t[i])
        if np.linalg.norm(a) < 1e-3:
            a = np.cross(t[i], [1.0, 0.3, 0.2])
        x[i] = ref = un(a)
    y = np.cross(t, x)
    an = np.linspace(0, 2 * math.pi, lados, endpoint=False)
    co = []
    for i in range(len(p)):
        g = an + torce * i / max(len(p) - 1, 1)
        co.append(p[i] + r[i] * (np.cos(g)[:, None] * x[i] + chato * np.sin(g)[:, None] * y[i]))
    co = np.concatenate([*co, p[:1], p[-1:]])
    tri = []
    n = len(p)
    for i in range(n - 1):
        for k in range(lados):
            a, b = i * lados + k, i * lados + (k + 1) % lados
            tri += [(a, b, a + lados), (b, b + lados, a + lados)]
    c0, c1 = n * lados, n * lados + 1
    for k in range(lados):
        tri += [(c0, (k + 1) % lados, k), (c1, (n - 1) * lados + k, (n - 1) * lados + (k + 1) % lados)]
    return co, np.array(tri)


def globo(c, r, seg=16, aneis=10, m=None):
    u = np.linspace(0, math.pi, aneis + 1)[1:-1]
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    p = np.concatenate([[[0, 0, 1]], *[np.c_[np.sin(i) * np.cos(a), np.sin(i) * np.sin(a), np.full(seg, np.cos(i))] for i in u], [[0, 0, -1]]])
    tri = [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)]
    for i in range(len(u) - 1):
        for k in range(seg):
            a_, b_ = 1 + i * seg + k, 1 + i * seg + (k + 1) % seg
            tri += [(a_, a_ + seg, b_), (b_, a_ + seg, b_ + seg)]
    fim = len(p) - 1
    tri += [(fim, fim - seg + (k + 1) % seg, fim - seg + k) for k in range(seg)]
    p = p * (np.asarray(r, float) * np.ones(3))
    if m is not None:
        p = p @ np.asarray(m).T
    return p + np.asarray(c, float), np.array(tri)


def junta(*formas):
    co, tri, n = [], [], 0
    for c, t in formas:
        co.append(c)
        tri.append(t + n)
        n += len(c)
    return np.concatenate(co), np.concatenate(tri)


def outro_lado(forma):
    c, t = forma
    return c * ESPELHO, t[:, ::-1]


def normais(co, tri):
    a = co[tri]
    f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    n = np.zeros_like(co)
    for k in range(3):
        np.add.at(n, tri[:, k], f)
    return un(n)


def para_fora(co, tri):
    """Vira a malha fechada para que as faces olhem para fora."""
    a = co[tri] - co.mean(0)
    if np.einsum("ij,ij->i", a[:, 0], np.cross(a[:, 1], a[:, 2])).sum() < 0:
        tri = tri[:, ::-1]
    return co, tri


__all__ = [n for n in dir() if not n.startswith("_")] + ["bmesh", "bpy", "math", "np"]
