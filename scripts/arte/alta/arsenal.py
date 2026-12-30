"""Partes de armadura que os visuais de combate dividem: molde liso, ombreira, peitoral, braçal, greva, bota, capa e lâmina."""

from placas import *  # noqa: F403
from rua import veste

_moldes = {}


def molde(nome):
    """Superfícies lisas, sem músculo, onde as placas se apoiam."""
    if nome not in _moldes:
        z = B.verts[:, 2]
        mask, off, k = {
            "tronco": ((B.arm < 0.45) & (z > 1.60 * K) & (B.neck < 0.6), 0.024, 26),
            "braco": (B.arm > 0.5, 0.020, 16),
            "perna": (B.leg > 0.35, 0.022, 14),
        }[nome]
        obj = casca(mask, off, "molde", 1, alisa=k)
        _moldes[nome] = Alvo(obj)
        bpy.data.objects.remove(obj)
    return _moldes[nome]


def tag(lado):
    return "L" if lado > 0 else "R"


class Esfera:
    """Alvo elíptico do ombro e do joelho: `a` anda da frente para trás, `b` desce."""

    def __init__(self, centro, raio, fora, frente=(0, -1, 0)):
        self.c, self.r = np.asarray(centro, float), np.asarray(raio, float)
        o = np.asarray(fora, float) / np.linalg.norm(fora)
        f = np.asarray(frente, float)
        f = f - o * (f @ o)
        f /= np.linalg.norm(f)
        d = np.cross(o, f)
        self.m = np.array([o, f, d if d[2] < 0 else -d])

    def projeta(self, a, b):
        w = np.array([math.cos(a) * math.cos(b), math.sin(a), math.sin(b) * math.cos(a)])
        return w, w

    def raio(self, w, _):
        p = self.c + (w * self.r) @ self.m
        n = (w / self.r) @ self.m
        n /= np.linalg.norm(n)
        self.ultimo = n
        return p, n


def placa_esfera(e, contorno, **k):
    class A:
        def raio(self, w, _):
            return e.raio(w, w)

    r = float(np.mean(e.r))
    def cast(u, v):
        w = np.array([math.cos(u) * math.cos(v), math.sin(u), math.sin(v) * math.cos(u)])
        return w, -(w @ e.m)

    return placa(A(), cast, contorno, escala=(r, r), **k)


def ombreira(lado, laminas, cor, tipo, fio, fio_tipo="metal", raio=0.150, sobe=-0.01, borda=0.007, aco=1.0, brilho=0.0):
    """`laminas`: [(contorno, afastamento, bojo)…], de baixo para cima."""
    j = J[f"upperarm01.{tag(lado)}"]
    e = Esfera(j + np.array([lado * 0.0, 0.008, sobe]), (raio, raio * 1.02, raio * 1.10), (lado * 0.62, -0.10, 0.78))
    out = []
    for contorno, off, bojo in laminas:
        parts = placa_esfera(e, contorno, off=off, esp=0.014, bojo=bojo, borda=borda, passo=0.013, alisa=2)
        out.append(veste(parts[0], cor, tipo, presa=f"ombro.{tag(lado)}"))
        out.append(veste(parts[1], fio, fio_tipo, presa=f"ombro.{tag(lado)}", brilho=brilho))
    return out


def tronco(contorno, frente=True, off=0.022, esp=0.014, bojo=0.010, crista=None, borda=0.007, fio=None, giro=0.0, z0=1.6):
    # as alturas são as do corpo do app; quem é mais alto estica junto
    z0 = z0 * K
    contorno = [(u, v * K) for u, v in contorno]
    fio = [[(u, v * K) for u, v in f] for f in fio] if fio else None
    relevo, crista = crista, (lambda u, v: relevo(u, v / K)) if crista else None
    cast = volta((0, 0.01, z0), (0, 0.01, z0 + 1), giro, (0, -1 if frente else 1, 0))
    return placa(molde("tronco"), cast, [(u, v - z0) for u, v in contorno], off, esp, bojo, (lambda u, v: crista(u, v + z0)) if crista else None, borda, escala=(0.21, 1), passo=0.014, alisa=10, fio=[[(u, v - z0) for u, v in f] for f in fio] if fio else None)


def membro(parte, lado, contorno, off=0.016, esp=0.012, bojo=0.010, crista=None, borda=0.006, giro=0.0, frente=None, fio=None):
    """Placa em volta do antebraço, da coxa ou da canela; `v` vai da junta de cima para a de baixo."""
    t = tag(lado)
    contorno = [(u, v * K) for u, v in contorno]
    fio = [[(u, v * K) for u, v in f] for f in fio] if fio else None
    a, b, alvo, r, f = {
        "antebraco": (J[f"lowerarm01.{t}"], J[f"wrist.{t}"], "braco", 0.062, (lado, -0.2, 0.5)),
        "braco": (J[f"upperarm01.{t}"], J[f"lowerarm01.{t}"], "braco", 0.075, (lado, 0, 0.2)),
        "coxa": (J[f"upperleg01.{t}"], J[f"lowerleg01.{t}"], "perna", 0.115, (lado * 0.55, -1, 0)),
        "canela": (J[f"lowerleg01.{t}"], J[f"foot.{t}"], "perna", 0.080, (lado * 0.10, -1, 0)),
    }[parte]
    return placa(molde(alvo), volta(a, b, giro, frente or f, 0.24 if parte in ("braco", "antebraco") else 0.30), contorno, off, esp, bojo, crista, borda, escala=(r, 1), passo=0.011, alisa=6, fio=fio)


def espelha(contorno):
    """Metade direita (u ≥ 0), de cima para baixo, vira o desenho inteiro."""
    return list(contorno) + [(-u, v) for u, v in reversed(contorno) if abs(u) > 1e-9]


def joelho(lado, contorno, cor, tipo, fio, raio=0.105, brilho=0.0, frente=0.040):
    j = J[f"lowerleg01.{tag(lado)}"]
    e = Esfera(j + np.array([0, -0.020 - frente, 0.0]), (raio, raio * 0.95, raio * 1.15), (lado * 0.12, -1, 0.05), (lado, 0, 0))
    p = placa_esfera(e, contorno, off=0.020, esp=0.012, bojo=0.016, borda=0.006, passo=0.010, alisa=2)
    return [veste(p[0], cor, tipo, presa=f"lowerleg01.{tag(lado)}"), veste(p[1], fio, "metal", presa=f"lowerleg01.{tag(lado)}", brilho=brilho)]


def bota(lado, cor, tipo, sola, metal=None, metal_tipo="aco", fio=None, cano=0.86, bico=0.0, brilho=0.0, largo=1.0):
    """Bota de cano alto, com escarpe de placas se houver `metal`."""
    cano = cano * K
    pe = Pe(lado, 0.028, 0.104 * largo)
    alto = [(0, 0.30), (0.12, 0.33), (0.36, 0.33), (0.48, 0.255), (0.62, 0.180), (0.78, 0.135), (0.90, 0.115), (0.97, 0.088), (1, 0.055)]
    osso = f"foot.{tag(lado)}"
    out = [veste(pe.forma(alto, base=0.035), cor, tipo, presa=osso)]
    out.append(veste(pe.sola(0.002, 0.045, 1.10, 0.012, 0.008), sola, "borracha", presa=osso))
    # salto
    leg = "perna1" if lado > 0 else "perna-1"
    ank = J[osso]
    c = np.array([ank[0], ank[1] + 0.01])
    ang = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    verts, faces = [], []
    zs = np.linspace(0.26 * K, cano, 26)
    for i, z in enumerate(zs):
        k = J[f"lowerleg01.{tag(lado)}"]
        cc = c + (k[:2] - ank[:2]) * np.clip((z - ank[2]) / (k[2] - ank[2]), 0, 1)
        rug = 0.006 * np.sin(z * 70 + 2 * np.sin(ang * 2 + z * 9)) * np.clip(1 - (z - 0.30) / 0.35, 0, 1)
        r = B.radius(leg, z, ang, tuple(cc)) + 0.022 + rug + 0.010 * (i > 23)
        verts += list(np.c_[cc[0] + np.sin(ang) * r, cc[1] - np.cos(ang) * r, np.full(48, z)])
    for i in range(len(zs) - 1):
        for q in range(48):
            faces.append((i * 48 + q, i * 48 + (q + 1) % 48, (i + 1) * 48 + (q + 1) % 48, (i + 1) * 48 + q))
    shaft = objeto(verts, faces, "cano")
    uv_grade(shaft, 48, zs, 0.6)
    out.append(veste(espessa(shaft, 0.010), cor, tipo))
    if metal:
        for i, (a, b) in enumerate(((0.80, 1.0), (0.66, 0.83), (0.53, 0.69), (0.41, 0.56))):
            lam = pe.forma([(s, h + 0.006 + i * 0.004 + (bico * max(0, (s - 0.9) / 0.1) if i == 0 else 0)) for s, h in alto], base=0.045, s0=a, s1=b, t0=0.06, t1=0.94, rows=12, off=0.008 + i * 0.002)
            out.append(veste(espessa(lam, 0.009), metal, metal_tipo, presa=osso))
            if fio:
                ring = pe.forma([(s, h + 0.006 + i * 0.004) for s, h in alto], base=0.045, s0=a, s1=b, t0=0.06, t1=0.94, rows=12, off=0.016 + i * 0.002)
                line = pontos(ring)[:33]
                bpy.data.objects.remove(ring)
                out.append(veste(tubo(line, 0.0045, 6), fio, "metal", presa=osso, brilho=brilho))
    return out


def capa(topo=2.50, baixo=0.55, larga=0.36, abre_=0.80, cor="#444444", rasgo=0.0, x0=0.0, tipo="pano", sobra=0.05, semente=0, atras=0.20, ondas=5, extras=()):
    """Capa pregueada, simulada; `rasgo` é a altura dos rasgos da barra."""
    topo, baixo, rasgo = topo * K, baixo * K, rasgo * K
    rows, cols = 58, 64
    verts, faces = [], []
    for i in range(rows):
        t = i / (rows - 1)
        for k in range(cols):
            f = k / (cols - 1) * 2 - 1
            w = larga + (abre_ - larga) * t**0.8
            ond = 0.030 * math.cos(f * math.pi * ondas) * (0.6 + t * 1.6)
            y = atras + 0.03 + 0.14 * t + ond - 0.16 * abs(f) ** 2.4 * (1 - t * 0.7)
            verts.append((x0 + f * w, y, topo + (baixo - topo) * t + 0.03 * (1 - abs(f)) * (1 - t)))
    for i in range(rows - 1):
        for k in range(cols - 1):
            faces.append((i * cols + k, (i + 1) * cols + k, (i + 1) * cols + k + 1, i * cols + k + 1))
    obj = objeto(verts, faces, "capa")
    simula(obj, sobra, lambda p: 1.0 if p[2] > topo - 0.05 else 0, 34, auto=False, dobra=0.8, extras=extras)
    if rasgo:
        def cut(p):
            n = noise.noise(Vector((p[0] * 7 + semente, semente, 0))) * 0.5 + noise.noise(Vector((p[0] * 19, semente, 3))) * 0.35
            tri = abs((p[0] * 6.5 + 0.3 * math.sin(p[0] * 21 + semente)) % 1 - 0.5) * 2
            return p[2] < baixo + rasgo * (0.25 + 0.55 * tri + n * 0.6)
        tira(obj, cut)
        barra(obj, 1)
    return veste(espessa(divide(obj, 1), 0.007), cor, tipo, presa="capa", max=15000)


def aba(contorno_w, topo, baixo, angulo, cor, tipo="pano", abre_=0.10, folga=0.050, sobra=0.05, z_pin=0.05, corte=None):
    """Pano pendente da cintura: `contorno_w` é a meia abertura (radianos) em cima e embaixo."""
    topo, baixo = topo * K, baixo * K
    rows, cols = 40, 34
    verts, faces = [], []
    for i in range(rows):
        t = i / (rows - 1)
        z = topo + (baixo - topo) * t
        half = contorno_w[0] + (contorno_w[1] - contorno_w[0]) * t
        for k in range(cols):
            a = angulo + (k / (cols - 1) * 2 - 1) * half
            r = float(B.radius("quadril", max(z, 1.45 * K), np.array([a]))[0]) + folga + abre_ * t + 0.012 * math.cos(a * 16) * t
            verts.append((math.sin(a) * r, -math.cos(a) * r, z))
    for i in range(rows - 1):
        for k in range(cols - 1):
            faces.append((i * cols + k, (i + 1) * cols + k, (i + 1) * cols + k + 1, i * cols + k + 1))
    obj = objeto(verts, faces, "aba")
    simula(obj, sobra, lambda p: 1.0 if p[2] > topo - z_pin else 0, 24, auto=False, dobra=0.8)
    if corte:
        tira(obj, corte)
        barra(obj, 2)
    return veste(espessa(divide(obj, 1), 0.008), cor, tipo, presa="saia", max=6000)


def malha_justa(cor, tipo, off=0.014, pernas=True, bracos=True):
    """Segunda pele por baixo da armadura."""
    z = B.verts[:, 2]
    mask = (B.foot < 0.4) & (B.hand < 0.5) & (B.neck < 0.72) & (z > 0.3 * K)
    if not bracos:
        mask &= B.arm < 0.5
    return veste(casca(mask, off, "malha", 1), cor, tipo)


class Lamina:
    """A espada na mão direita: `l` anda pelo comprimento e `w` pela largura."""

    def __init__(self, inclina=(0, 0, 0)):
        k = [J[f"finger{f}-2.R"] for f in (2, 5)]
        up = k[0] - k[1]
        up = up / np.linalg.norm(up) + np.array(inclina)
        self.up = up / np.linalg.norm(up)
        self.at = B.palm[-1]
        w = np.array([1.0, 0, 0]) - self.up * self.up[0]
        self.w = w / np.linalg.norm(w)
        self.n = np.cross(self.up, self.w)

    def ponto(self, l, w=0.0, n=0.0):
        return self.at + self.up * l + self.w * w + self.n * n

    def lamina(self, perfil, grossa, vinco=0.45, cor="#888888", tipo="aco", brilho=0.0):
        """`perfil`: [(comprimento, borda esquerda, borda direita)…]; secção em losango com chanfro."""
        verts, faces, m = [], [], 8
        for l, a, b in perfil:
            c, h = (a + b) / 2, (b - a) / 2
            g = grossa * min(1, max(h, 0.0) / 0.03 + 0.06)
            for w, n in ((-1, 0), (-vinco, 0.72), (0, 1), (vinco, 0.72), (1, 0), (vinco, -0.72), (0, -1), (-vinco, -0.72)):
                verts.append(self.ponto(l, c + h * w, g * n))
        for i in range(len(perfil) - 1):
            for k in range(m):
                faces.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
        faces += [tuple(range(m)), tuple(range((len(perfil) - 1) * m, len(perfil) * m))]
        obj = objeto(verts, faces, "lamina")
        _limpa_plano(obj)
        return veste(obj, cor, tipo, presa="wrist.R", brilho=brilho)

    def risco(self, pontos_, r, cor, brilho, n):
        """Um veio nas duas faces da lâmina."""
        out = []
        for s in (-1, 1):
            line = np.array([self.ponto(l, w, s * n) for l, w in pontos_])
            out.append(tubo(line, np.sin(np.linspace(0.3, math.pi - 0.2, len(line))) * r, 5))
        return veste(junta(out), cor, "luz", presa="wrist.R", brilho=brilho)

    def cabo(self, cor, metal, l0=-0.13, l1=0.12, r=0.017, tipo="metal"):
        ls = np.linspace(l0, l1, 40)
        rad = r * (1 + 0.10 * np.sin(np.arange(40) * 1.3))
        out = [veste(tubo([self.ponto(l) for l in ls], rad, 10), cor, "couro", presa="wrist.R")]
        prof = np.array([(0, 0.4), (0.006, 1.2), (0.022, 1.7), (0.040, 1.2), (0.052, 0.3)])
        out.append(veste(tubo([self.ponto(l0 - a) for a, _ in prof], prof[:, 1] * r * 1.15, 14), metal, tipo, presa="wrist.R"))
        return out


def _limpa_plano(obj, graus=14):
    from placas import _para_fora

    _para_fora(obj)
    quina(obj, graus)


# ---------------------------------------------------------------------------
# Formas soltas: folha (pena, garra, osso, lâmina), corrente, argola e escudo
# ---------------------------------------------------------------------------


def folha(path, fora, larg, esp, chata=0.45, name="folha", graus=14):
    """Uma lâmina de secção em lente ao longo de um caminho; `fora` é para onde aponta a crista."""
    path = np.asarray(path, float)
    n = len(path)
    larg, esp = np.broadcast_to(larg, n), np.broadcast_to(esp, n)
    fora = np.broadcast_to(np.asarray(fora, float), (n, 3))
    tang = np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    prof = [(-1, 0), (-0.55, 0.62), (0, 1), (0.55, 0.62), (1, 0), (0.5, -chata), (-0.5, -chata)]
    m, verts, faces = len(prof), [], []
    for p, t, f, w, e in zip(path, tang, fora, larg, esp):
        o = f - t * (f @ t)
        o /= np.linalg.norm(o) + 1e-9
        s = np.cross(t, o)
        verts += [p + s * x * max(w, 0.0006) + o * y * max(e, 0.0004) for x, y in prof]
    for i in range(n - 1):
        for k in range(m):
            faces.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    faces += [tuple(range(m))[::-1], tuple(range((n - 1) * m, n * m))]
    obj = objeto(verts, faces, name)
    uv_grade(obj, m, np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))], float(np.max(larg)) * 2.4)
    _limpa_plano(obj, graus)
    return obj


def chifre(pts, r0, n=30, aneis=0, achata=1.0, torce=0.0):
    """Chifre ou galho: cano que afina, com anéis e leve torção."""
    path = curva(pts, n)
    t = np.linspace(0, 1, n)
    rad = r0 * (1 - t) ** 0.75 + 0.0010
    if aneis:
        rad = rad * (1 + 0.10 * np.abs(np.sin(t * math.pi * aneis)) * (1 - t))
    return tubo(path, rad, 10, "chifre")


def corrente(a, b, folga=0.10, elo=0.030, r=0.0055):
    """Elos de a até b, com barriga."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    size = np.linalg.norm(b - a) + folga * 1.2
    n = max(int(size / (elo * 1.35)), 3)
    out = []
    ts = np.linspace(0, 1, n + 1)
    path = a + (b - a) * ts[:, None] - np.array([0, 0, 1.0]) * (4 * folga * ts * (1 - ts))[:, None]
    for i in range(n):
        c, d = (path[i] + path[i + 1]) / 2, path[i + 1] - path[i]
        d /= np.linalg.norm(d)
        s = np.cross(d, [0.3, 1, 0.2] if i % 2 else [1, 0.2, 0.3])
        s /= np.linalg.norm(s)
        ang = np.linspace(0, 2 * math.pi, 13)
        ring = c + d * np.cos(ang)[:, None] * elo + s * np.sin(ang)[:, None] * elo * 0.55
        out.append(tubo(ring, r, 5, "elo", cap=False))
    return junta(out, "corrente")


class Chapa:
    """Superfície curva solta no espaço (escudo, painel): `u` para o lado, `v` para cima."""

    def __init__(self, centro, normal, cima, curva_=0.0, tomba=0.0):
        self.c = np.asarray(centro, float)
        self.n = np.asarray(normal, float) / np.linalg.norm(normal)
        up = np.asarray(cima, float)
        up = up - self.n * (up @ self.n)
        self.u = up / np.linalg.norm(up)
        self.s = np.cross(self.u, self.n)
        self.k, self.t = curva_, tomba

    def projeta(self, u, v):
        return np.array([u, v, 0.0]), -self.n

    def raio(self, at, _):
        u, v = at[0], at[1]
        p = self.c + self.s * u + self.u * v - self.n * (self.k * u * u + self.t * v * v)
        n = self.n + self.s * 2 * self.k * u + self.u * 2 * self.t * v
        return p, n / np.linalg.norm(n)

    def peca(self, contorno, **k):
        return placa(self, self.projeta, contorno, alisa=0, **k)


def mangas(cor, tipo, folga=0.040, sobra=0.12, ate=0.30, corpo_=False):
    """Manga acolchoada, com dobra de verdade: dá corpo ao braço por baixo da armadura."""
    out = []
    for s in (1, -1):
        mask = (B.arm > 0.35) & (B.hand < ate) & (B.side == s)
        obj = casca(mask, folga, "manga", 1, alisa=3)
        t = tag(s)
        a, w = J[f"upperarm01.{t}"], J[f"wrist.{t}"]
        simula(obj, sobra, lambda p, a=a, w=w: 1.0 if np.linalg.norm(np.array(p) - w) < 0.15 or np.linalg.norm(np.array(p) - a) < 0.13 else 0, 24, auto=False)
        out.append(veste(divide(obj), cor, tipo, max=7000))
    return out
