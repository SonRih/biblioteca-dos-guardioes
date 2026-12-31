"""O que os mascotes vestem: coleira, sela e armadura. Tudo sai do próprio corpo do bicho: a chapa é a pele dele afastada, recortada
por uma região e engrossada, então serve do coelho ao mamute.

As zonas são as mesmas para todos: A (principal), B (friso), C (pano ou couro) e G (pedra).
"""

from forma import *  # noqa: F403

ZONAS = {
    "A": ("Armadura", "#c3ccda"),
    "B": ("Frisos", "#e0ab45"),
    "C": ("Pano e couro", "#8f2434"),
    "D": ("Correias", "#5a3a26"),
    "G": ("Pedra", "#3fc8ff"),
}


def recorta(co, tri, f):
    """Só o pedaço em que `f` é positivo, com a beira cortada no lugar exato."""
    f = np.asarray(f, float)
    f = np.where(np.abs(f) < 1e-6, 1e-6, f)
    dentro = f > 0
    novos, cache, out = [], {}, []

    def meio(a, b):
        k = (min(a, b), max(a, b))
        if k not in cache:
            t = f[a] / (f[a] - f[b])
            cache[k] = len(co) + len(novos)
            novos.append(co[a] + (co[b] - co[a]) * t)
        return cache[k]

    for t in tri:
        d = dentro[t]
        n = d.sum()
        if n == 3:
            out.append(tuple(t))
        elif n == 1:
            i = int(np.argmax(d))
            a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
            out.append((a, meio(a, b), meio(a, c)))
        elif n == 2:
            i = int(np.argmin(d))
            c, a, b = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
            x, y = meio(b, c), meio(a, c)
            out += [(a, b, x), (a, x, y)]
    if not out:
        return np.zeros((0, 3)), np.zeros((0, 3), int)
    p = np.concatenate([co, np.array(novos).reshape(-1, 3)])
    out = np.array(out)
    use, volta = np.unique(out, return_inverse=True)
    return p[use], volta.reshape(-1, 3)


def beiras(tri):
    """As linhas de beira, cada uma em ordem."""
    lados = {}
    for a, b, c in tri:
        for x, y in ((a, b), (b, c), (c, a)):
            lados[(x, y)] = lados.get((x, y), 0) + 1
    prox = {x: y for (x, y) in lados if (y, x) not in lados}
    linhas = []
    while prox:
        a = next(iter(prox))
        l = [a]
        while l[-1] in prox:
            b = prox.pop(l[-1])
            if b == l[0]:
                break
            l.append(b)
        linhas.append(l)
    return linhas


def alisa_linha(p, vezes=6):
    for _ in range(vezes):
        p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
    return p


class Molde:
    """O corpo sem as mechas, um pouco maior: a forma em que tudo se assenta."""

    def __init__(self, b, folga, mechas=False):
        self.b, self.folga = b, folga
        e = Escultura(max(b.malha * 1.25, 0.014))
        e.v = [v for v in b.e.v if v.parte not in ("orelha", "ouvido", "chifre", "rabo", "topete", "saia", "penacho", "crina")]
        e.campo(sem_mechas=not mechas)
        e.F = gaussian_filter(e.F, 2.6 if mechas else 1.4)
        self.e = e
        co, tri, _, _ = marching_cubes(e.F, folga, spacing=(e.malha,) * 3)
        self.G = np.stack(np.gradient(e.F, e.malha), 0)
        # a chapa larga sai da malha leve; a tira, da fina: um triângulo grande atravessaria a tira inteira e abriria um vão
        self.larga, self.fina = ((c, t, self.normal(c)) for c, t in (reduz(co + e.o, tri, 9000), (co + e.o, tri)))

    def normal(self, p):
        return un(np.stack([self.e.le(g, p) for g in self.G], 1))

    def pesos(self, p):
        vs, w = self.b.e.influencia(p, 0.05)
        out = {}
        for k, v in enumerate(vs):
            out[v.osso] = out.get(v.osso, 0) + w[:, k]
        return out

    def chapa(self, regiao, traje, zona="A", classe="metal", esp=0.012, friso=0.0075, zfriso="B", sobe=0.0, crista=None, tom=1.0, osso=None, teto=None, preso=None, tira=False):
        """`regiao(p, n)`: positivo onde há chapa. `preso`: gira toda com um osso só, sem dobrar. `tira`: estreita, como uma correia."""
        co, tri, no = self.fina if tira else self.larga
        co, tri = recorta(co, tri, regiao(co, no))
        if len(tri) < 8:
            print("  sem chapa", traje, zona)
            return
        a = co[tri]
        n0 = self.normal(co)
        fora = np.einsum("ij,ij->i", np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), n0[tri[:, 0]])
        if fora.sum() < 0:
            tri = tri[:, ::-1]
        # a beira sai lisa
        linhas = beiras(tri)
        for l in linhas:
            if len(l) > 6:
                co[l] = alisa_linha(co[l])
        alto = np.full(len(co), sobe + esp)
        if crista is not None:
            alto = alto + crista(co)
        topo = co + n0 * alto[:, None]
        n = len(co)
        T = [tri, tri[:, ::-1] + n]
        for l in linhas:
            q = np.r_[l, l[:1]]
            T.append(np.array([t for x, y in zip(q, q[1:]) for t in ((x + n, y + n, x), (y + n, y, x))]))
        P = np.concatenate([topo, co + n0 * (sobe - 0.006)])
        T = np.concatenate(T)
        pesos = (lambda p, f=preso: {f: np.ones(len(p))}) if preso else self.pesos
        t_ = tom if not callable(tom) else np.asarray(tom(P))
        self.b.duros.append((P, T, classe, zona, pesos, t_, True, 0.25, traje))
        if friso:
            for l in linhas:
                if len(l) < 8:
                    continue
                p = topo[l]
                s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([p, p[:1]]), axis=0), axis=1))]
                m = max(int(s[-1] / 0.028), 10)
                q = np.concatenate([p, p[:1]])
                q = np.stack([np.interp(np.linspace(0, s[-1], m + 1), s, q[:, k]) for k in range(3)], 1)
                self.b.duros.append((*tubo(q, friso, 6), "metal", zfriso, pesos, 1.0, True, 0.1, traje))

    def topo(self, x, f, z0=2.4):
        """A altura da pele num ponto visto de cima."""
        zs = np.linspace(z0, 0.0, 500)
        v = self.e.le(self.e.F, np.stack([np.full(500, x), np.full(500, f), zs], 1)) - self.folga
        i = int(np.argmax(v < 0))
        return float(zs[i])

    def raio(self, de, rumo, longe=1.2):
        """Onde um raio que vem de fora encontra a pele."""
        t = np.linspace(longe, 0, 500)
        p = V(*de) + un(V(*rumo)) * t[:, None]
        # longe do bicho não há medida: conta como fora
        aqui = np.all((p > self.e.o) & (p < self.e.o + np.array(self.e.F.shape) * self.e.malha), axis=1)
        v = self.e.le(self.e.F, p) - self.folga
        i = int(np.argmax((v < 0) & aqui))
        return p[i]


def pedra(b, m, p, r, traje, osso=None):
    """Pedra lapidada num aro."""
    p = V(*p)
    n = m.normal(p[None])[0]
    e = base_de(n)
    pesos = {osso: np.ones(1)} if osso else m.pesos(p[None])
    pesos = {k: float(w[0]) for k, w in pesos.items() if w[0] > 0.02}
    f = lambda q, d=pesos: {k: np.full(len(q), w) for k, w in d.items()}  # noqa: E731
    a = np.linspace(0, 2 * math.pi, 20)
    b.duros.append((*tubo(p + n * 0.012 + np.cos(a)[:, None] * e[:, 0] * r * 1.12 + np.sin(a)[:, None] * e[:, 2] * r * 1.12, r * 0.24, 7), "metal", "B", f, 1.0, True, 0.0, traje))
    b.duros.append((*globo(p + n * 0.012, (r, r * 0.62, r), 14, 9, e), "placa", "G", f, 1.1, True, 0.0, traje))


def coleira(b, m, nome="coleira", onde=0.42, larg=0.030, medalha=True, solta=0.10):
    """Couro com fivela, e uma medalha na frente."""
    p0, p1 = b.at("pescoco1"), b.at("cabeca")
    e = un(p1 - p0)
    c = mistura(p0, p1, onde)
    perto = np.linalg.norm(p1 - p0) * 1.6 + solta
    m.chapa(lambda p, n: np.minimum(larg - np.abs((p - c) @ e), perto - np.linalg.norm(p - c, axis=1)), nome, "C", "couro", esp=0.010, friso=0.0045, tira=True)
    if medalha:
        f = un(V(0, 1, 0) - e * e[1])
        q = m.raio(c, f, perto)
        alt = 0.030 + 0.25 * larg
        d = q + f * 0.024 - e * (larg + alt * 0.6)
        base = base_de(f, e)
        pesos = {k: float(w[0]) for k, w in m.pesos(q[None]).items() if w[0] > 0.02}
        g = lambda x, d_=pesos: {k: np.full(len(x), w) for k, w in d_.items()}  # noqa: E731
        b.duros.append((*globo(d, (alt, 0.008, alt), 22, 9, base), "metal", "B", g, 1.0, True, 0.0, nome))
        b.duros.append((*globo(d + f * 0.007, (alt * 0.42, 0.006, alt * 0.42), 14, 8, base), "placa", "G", g, 1.1, True, 0.0, nome))


def sela(b, m, s):
    """Manta, assento de couro com arção, cilha, peiteira e rédeas."""
    f0, larg = s["at"][2], s["larg"]  # `at` está na ordem do app: lado, alto, frente
    z0 = m.topo(0, f0)
    baixo = z0 - larg * 1.15
    # manta com ponta
    m.chapa(lambda p, n: np.minimum.reduce([0.200 - np.abs(p[:, 1] - f0 + 0.03), p[:, 2] - baixo + 0.10 * passo(0.0, 0.2, 0.2 - np.abs(p[:, 1] - f0 + 0.03)), (p[:, 2] - z0 + larg * 1.6)]), "sela", "C", "pano", esp=0.010, friso=0.0060)
    # assento
    A, B = 17, 15
    P = np.zeros((A, B, 3))
    for i in range(A):
        for j in range(B):
            u, w = i / (A - 1) * 2 - 1, j / (B - 1) * 2 - 1
            y = f0 + u * 0.135
            x = w * larg * (0.74 + 0.10 * math.cos(u * 2.2))
            z = m.topo(min(abs(x), larg * 0.8), y)
            borda = 0.052 * passo(0.55, 1.0, u) + 0.066 * passo(-0.50, -1.0, u)
            P[i, j] = (x, y, z + 0.036 + borda * (1 - 0.55 * w * w) - 0.008 * w * w)
    co = P.reshape(-1, 3)
    tri = np.array([t for i in range(A - 1) for j in range(B - 1) for t in ((i * B + j, i * B + j + 1, (i + 1) * B + j), (i * B + j + 1, (i + 1) * B + j + 1, (i + 1) * B + j))])
    n = len(co)
    linha = [j for j in range(B)] + [i * B + B - 1 for i in range(1, A)] + [(A - 1) * B + j for j in range(B - 2, -1, -1)] + [i * B for i in range(A - 2, 0, -1)]
    q = linha + linha[:1]
    todos = np.concatenate([co, co - V(0, 0, 0.026)])
    T = np.concatenate([tri, tri[:, ::-1] + n, np.array([t for x, y in zip(q, q[1:]) for t in ((x, x + n, y), (y, x + n, y + n))])])
    osso = s["osso"]
    so = lambda p: {osso: np.ones(len(p))}  # noqa: E731
    b.duros.append((*para_fora(todos, T), "couro", "D", so, 1.05, True, 0.2, "sela"))
    b.duros.append((*tubo(np.concatenate([co[linha], co[linha][:1]]), 0.0085, 7), "couro", "C", so, 0.95, True, 0.1, "sela"))
    # arção de metal
    p0 = V(0, f0 + 0.135, m.topo(0, f0 + 0.135) + 0.085)
    b.duros.append((*tubo([p0, p0 + V(0, 0.010, 0.040), p0 + V(0, 0.004, 0.060)], [0.016, 0.014, 0.022], 10), "metal", "B", so, 1.0, True, 0.0, "sela"))
    b.duros.append((*globo(p0 + V(0, 0.004, 0.070), 0.023, 14, 9), "metal", "B", so, 1.0, True, 0.0, "sela"))
    # cilha por baixo e estribo dos lados
    m.chapa(lambda p, n: np.minimum(0.024 - np.abs(p[:, 1] - f0 - 0.02), baixo + 0.09 - p[:, 2]), "sela", "D", "couro", esp=0.008, friso=0.0, tira=True)
    for lado in (1, -1):
        q0 = m.raio((0, f0 + 0.03, z0 - larg * 0.95), (lado, 0, 0)) + V(lado * 0.024, 0, 0)
        a = np.linspace(0, 2 * math.pi, 22)
        est = q0 + V(0, 0, -larg * 0.80)
        b.duros.append((*tubo([q0, est + V(0, 0, 0.034)], 0.0085, 6), "couro", "D", so, 1.0, True, 0.1, "sela"))
        b.duros.append((*tubo(np.stack([np.full(22, est[0]), est[1] + np.sin(a) * 0.034, est[2] + np.maximum(np.cos(a), -0.72) * 0.036], 1), 0.0062, 6), "metal", "B", so, 1.0, True, 0.0, "sela"))
    if "focinho" in b.ossos:
        cabresto(b, m, "sela", f0, p0)


def cabresto(b, m, traje, f0=None, arcao=None):
    """Tiras na cabeça, com argolas, e as rédeas até a sela."""
    c, fo = b.at("cabeca"), b.at("focinho")
    pontas = [v.b if hasattr(v, "b") else v.c for v in b.e.v if v.osso == "focinho" and not v.corta]
    if not pontas:  # tromba e bico não levam cabresto
        return
    ponta = max(pontas, key=lambda q: q @ un(fo - c))
    e = un(ponta - fo)
    q = mistura(fo, ponta, 0.42)
    m.chapa(lambda p, n: np.minimum(0.0115 - np.abs((p - q) @ e), 0.12 - np.linalg.norm(p - q, axis=1)), traje, "D", "couro", esp=0.006, friso=0.0, preso="focinho", tira=True)
    for lado in (1, -1):
        a0 = m.raio(q, (lado, 0, 0)) + V(lado * 0.010, 0, 0)
        a = np.linspace(0, 2 * math.pi, 16)
        so = lambda p, o="focinho": {o: np.ones(len(p))}  # noqa: E731
        b.duros.append((*tubo(np.stack([np.full(16, a0[0]), a0[1] + np.sin(a) * 0.015, a0[2] + np.cos(a) * 0.015], 1), 0.0042, 6), "metal", "B", so, 1.0, True, 0.0, traje))
        if arcao is None:
            continue
        meio = mistura(a0, arcao, 0.55) + V(lado * 0.120, 0, -0.03)
        l = curva([a0, mistura(a0, meio, 0.5) + V(lado * 0.035, 0, -0.035), meio, arcao + V(lado * 0.010, 0, 0.0)], 22)
        t = np.linspace(0, 1, 22)
        nomes = ["focinho", *[f"pescoco{i}" for i in range(9, 0, -1) if f"pescoco{i}" in b.ossos], "peito"]
        cen = np.linspace(0, 1, len(nomes))
        w = np.stack([np.clip(1 - np.abs(t - k) * (len(nomes) - 1), 0, 1) for k in cen], 1)

        def pesos(p, l=l, w=w, nomes=nomes):
            k = np.argmin(np.linalg.norm(p[:, None] - l[None], axis=2), 1)
            return {n: w[k, i] for i, n in enumerate(nomes)}

        b.duros.append((*tubo(l, 0.0062, 6), "couro", "D", pesos, 1.0, True, 0.0, traje))


def armadura(b, m, s=None):
    """Testeira, placas de pescoço, peitoral, flancos, ombros, coxas e canelas."""
    p0, p1 = b.at("pescoco1"), b.at("cabeca")
    e = un(p1 - p0)
    alt = np.linalg.norm(p1 - p0)
    nuca = un(np.cross(V(1, 0, 0), e))
    if nuca[2] + -0.3 * nuca[1] < 0:
        nuca = -nuca
    f1 = b.at("ombro.L")[1] if "ombro.L" in b.ossos else b.at("peito")[1] + 0.06
    z1 = b.at("ombro.L")[2] if "ombro.L" in b.ossos else b.at("peito")[2]
    largo = float(m.raio((0, b.at("peito")[1], b.at("peito")[2] - 0.05), (1, 0, 0))[0])
    # placas do pescoço, em degraus
    for i in range(3):
        c = mistura(p0, p1, 0.02 + 0.26 * i)
        w = 0.135 * alt / 0.45 + 0.012
        m.chapa(lambda p, n, c=c, w=w: np.minimum.reduce([w * 0.5 - np.abs((p - c) @ e), (p - c) @ nuca + 0.015 - 1.6 * np.abs((p - c) @ e) * 0.35, alt * 0.9 + 0.12 - np.linalg.norm(p - c, axis=1)]), "armadura", "A", "metal", sobe=0.004 + 0.006 * i, esp=0.012)
    # peitoral: escudo na frente, com bico embaixo
    bico = z1 - 0.170
    m.chapa(lambda p, n: np.minimum.reduce([largo * 0.66 - np.abs(p[:, 0]) - 0.30 * np.maximum(z1 - p[:, 2], 0), p[:, 2] - bico - 0.55 * np.abs(p[:, 0]), (z1 + 0.155) - p[:, 2] + 0.25 * np.abs(p[:, 0]), p[:, 1] - f1 + 0.015 + 0.10 * np.abs(p[:, 0]) / largo]), "armadura", "A", "metal", sobe=0.006, esp=0.016, friso=0.0095, crista=lambda p: 0.016 * np.exp(-(p[:, 0] / 0.030) ** 2))
    q = m.raio((0, f1 - 0.05, z1 + 0.015), (0, 1, 0))
    pedra(b, m, q + V(0, 0.032, 0), 0.026, "armadura")
    # testeira
    if "olho.L" in b.ossos:
        cab, fo = b.at("cabeca"), b.at("focinho") if "focinho" in b.ossos else b.at("cabeca") + V(0, 0.12, 0)
        ol = b.at("olho.L")
        eixo = un(fo - cab)
        testa = mistura(cab, fo, 0.5)
        lado = ol[0]

        def regiao(p, n):
            y = (p - cab) @ eixo
            y0 = (ol - cab) @ eixo
            comp = max(np.linalg.norm(fo - cab), 0.10)
            larg = lado * (0.92 - 0.50 * passo(y0 - 0.02, y0 + comp * 0.9, y))
            livre = np.linalg.norm(np.c_[np.abs(p[:, 0]) - ol[0], p[:, 1] - ol[1], p[:, 2] - ol[2]], axis=1) - 0.052
            return np.minimum.reduce([larg - np.abs(p[:, 0]), n[:, 2] - 0.18 + 0.25 * np.maximum(n[:, 1], 0), y0 + comp * 0.95 - y, y - y0 + comp * 0.75, livre * 2, 0.45 - np.linalg.norm(p - testa, axis=1)])

        m.chapa(regiao, "armadura", "A", "metal", sobe=0.004, esp=0.010, friso=0.0062, preso="cabeca", crista=lambda p: 0.010 * np.exp(-(p[:, 0] / 0.018) ** 2))
        z = m.topo(0, mistura(cab, ol, 0.80)[1])
        pedra(b, m, (0, mistura(cab, ol, 0.80)[1], z + 0.018), 0.017, "armadura", "cabeca")
    if s:  # flancos: duas chapas de cada lado, com vão para as pernas de quem monta
        f0, larg = s["at"][2], s["larg"]
        z0 = m.topo(0, f0)
        for k, (c, meia) in enumerate(((f0 - 0.225, 0.092), (f0 - 0.385, 0.082))):
            m.chapa(lambda p, n, c=c, meia=meia: np.minimum.reduce([meia - np.abs(p[:, 1] - c + 0.12 * (z0 - p[:, 2])), p[:, 2] - (z0 - larg * 1.35) + 0.4 * (meia - np.abs(p[:, 1] - c)), 1.0 - np.abs(p[:, 0])]), "armadura", "A", "metal", sobe=0.006 - 0.003 * k, esp=0.013)
    # ombros e coxas: conchas; canelas: meia cana
    for osso, r in (("ombro.L", 0.115), ("quadril.L", 0.135)):
        if osso not in b.ossos or b.tipo == "duas" and osso == "ombro.L":
            continue
        c = b.at(osso) + V(0, -0.005 if osso == "ombro.L" else 0.02, 0.025 if osso == "ombro.L" else -0.015)
        for lado in (1, -1):
            cc = c * V(lado, 1, 1)
            m.chapa(lambda p, n, cc=cc, lado=lado, r=r: np.minimum(r - np.linalg.norm((p - cc) * V(0.6, 1.0, 0.86), axis=1), n[:, 0] * lado - 0.15), "armadura", "A", "metal", sobe=0.012, esp=0.013, friso=0.0080, preso=osso if lado > 0 else osso.replace(".L", ".R"), crista=lambda p, cc=cc: 0.022 * np.exp(-(((p[:, 1] - cc[1]) / 0.030) ** 2)))
    for a_, b_, k in (("cotovelo.L", "pulso.L", 0.60), ("joelho.L", "jarrete.L", 0.70)):
        if a_ not in b.ossos or b_ not in b.ossos:
            continue
        p_, q_ = b.at(a_), b.at(b_)
        ee = un(q_ - p_)
        L = np.linalg.norm(q_ - p_)
        for lado in (1, -1):
            es = V(lado, 1, 1)
            c, ex = mistura(p_, q_, k) * es, ee * es
            fr = un(V(lado * 0.35, 1, 0) - ex * (V(lado * 0.35, 1, 0) @ ex))
            m.chapa(lambda p, n, c=c, ex=ex, fr=fr: np.minimum.reduce([L * 0.36 - np.abs((p - c) @ ex), n @ fr + 0.10, 0.17 - np.linalg.norm(p - c, axis=1)]), "armadura", "A", "metal", sobe=0.003, esp=0.009, friso=0.0055, preso=a_ if lado > 0 else a_.replace(".L", ".R"))


def veste(b, folga=0.016, tem=("coleira", "sela", "armadura"), s=None, **k):
    """Faz os trajes que servem a este bicho e devolve a lista deles. Quem veste a armadura leva também a sela, se tiver."""
    b.zonas |= {z: v for z, v in ZONAS.items() if z not in b.zonas}
    m = Molde(b, folga)
    feitos = []
    if "coleira" in tem:
        # em quem tem juba a coleira passa por cima dela
        juba = any(getattr(v, "mecha", False) and v.parte == "juba" for v in b.e.v)
        coleira(b, Molde(b, folga + 0.016, mechas=True) if juba else m, **{"solta": 0.20 if juba else 0.10} | k.get("coleira", {}))
        feitos.append("coleira")
    if "sela" in tem and s:
        sela(b, m, s)
        feitos.append("sela")
    if "armadura" in tem:
        armadura(b, m, s)
        feitos.append("armadura")
    return feitos


__all__ = [n for n in dir() if not n.startswith("_")]
