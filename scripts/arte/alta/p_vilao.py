"""Vilão lendário — Morghul, o Rei Faminto.

Conceito: um rei que devorou o próprio reino e nunca se saciou; o corpo secou, a coroa cresceu como galhada.
Silhueta: vertical e curvada, galhada torta, um braço monstruoso, trapos longos, foice de osso maior que ele.
Paleta: osso, ferro esverdeado, vinho seco, pele de cera. Domina: a galhada e a mão enorme. Sem nada que brilhe.
"""

from arsenal import *  # noqa: F403
from fios import *  # noqa: F403

OSSO, OSSO2, FERRO, VINHO, TREVA, CARNE, CORDA = "#cbbd9c", "#9c8b69", "#3e4642", "#4b141d", "#1a171b", "#2a1d21", "#6b5a43"


CORRENTES, JUNTAS = 22, 5
UNHA = "#2a231f"


def abre_garra(lado, cresce, alonga):
    """A mão da garra não nasce em punho: abre em gancho, é maior que a humana e tem dedos compridos."""
    t = tag(lado)
    head = F.DADOS[f"head_{PESSOA}"].astype(float) * F.ALTURA
    tail = F.DADOS[f"tail_{PESSOA}"].astype(float) * F.ALTURA
    at = lambda n: head[F.OSSO[n]]  # noqa: E731
    pulso = B.spin[f"wrist.{t}"]
    dedo = at(f"finger3-1.{t}") - at(f"wrist.{t}")
    atraves = at(f"finger2-1.{t}") - at(f"finger5-1.{t}")
    palma = np.cross(atraves, dedo)
    palma *= np.sign((at(f"finger1-3.{t}") - at(f"wrist.{t}")) @ palma) / np.linalg.norm(palma)
    dobra = np.cross(dedo, palma)
    abre = np.sign(F.turn_about(palma, 10) @ dedo @ atraves)
    giro, onde, mede = dict(B.spin), dict(J), {}
    for f, leque, juntas in ((2, 11, (6, 34, 24)), (3, 3, (4, 36, 26)), (4, -6, (7, 40, 27)), (5, -16, (12, 42, 28))):
        for k in (1, 2, 3):
            giro[f"finger{f}-{k}.{t}"] = pulso @ F.turn_about(palma, leque * abre) @ F.turn_about(dobra, sum(juntas[:k]))
    eixo = np.cross(tail[F.OSSO[f"finger1-1.{t}"]] - at(f"finger1-1.{t}"), palma * 0.9 - atraves / np.linalg.norm(atraves) * 0.75)
    for k in (1, 2, 3):
        giro[f"finger1-{k}.{t}"] = pulso @ F.turn_about(eixo, (-12, 8, 30)[k - 1])
    for i in F.ORDEM:
        n, p = F.OSSOS[i], F.DADOS["parent"][i]
        if not n.endswith(t) or not n.startswith(("wrist", "metacarpal", "finger")):
            continue
        if n.startswith("metacarpal"):
            giro[n] = pulso
        rumo = way_(tail[i] - head[i])
        mais = (1.35 if n[6] == "1" else alonga) if n.startswith("finger") else 1.0
        mede[n] = cresce * (np.eye(3) + (mais - 1) * np.outer(rumo, rumo))
        if not n.startswith("wrist"):
            pai = F.OSSOS[p]
            onde[n] = onde[pai] + giro[pai] @ mede[pai] @ (head[i] - head[p])
    w, k = F.DADOS["ww"].astype(float), F.DADOS["wi"]
    mats = np.array([np.c_[giro[b] @ mede.get(b, np.eye(3)), onde[b] - giro[b] @ mede.get(b, np.eye(3)) @ head[i]] for i, b in enumerate(F.OSSOS)])
    mexe = (B.hand > 1e-4) & (B.side == lado)
    junto = (mats[k[mexe]] * w[mexe][..., None, None]).sum(1)
    B.verts[mexe] = np.einsum("nij,nj->ni", junto[..., :3], B.rest[mexe]) + junto[..., 3]
    for n in mede:
        J[n], B.spin[n] = onde[n], giro[n]
        B.end[n] = onde[n] + giro[n] @ mede[n] @ (tail[F.OSSO[n]] - at(n))
    B.palm[lado] = np.mean([onde[f"finger{f}-1.{t}"] for f in (2, 3, 4, 5)], 0) + pulso @ palma * 0.12


def way_(v):
    return v / (np.linalg.norm(v) + 1e-9)


abre_garra(1, 1.28, 1.75)


def cabelos():
    """Cabeleira comprida e cheia, de cinza, que escorre por baixo da coroa e cai sobre o peito e as costas."""
    c = Cabeleira("#4a453e", "#a8a294", "#efe9da", 7, 0.66)
    c.couro(lambda a: float(np.interp(abs(a), (0, 50, 72, 84, 104, 140, 180), (36, 34, 20, 6, 4, -14, -24))))
    g = lambda s: float(c.rnd.normal(0, s))  # noqa: E731
    # duas cortinas que emolduram o rosto e descem pelo peito
    for s in (1, -1):
        for az, el, comp, larg, frente in ((50, 33, 1.02, 0.040, -0.42), (60, 32, 1.16, 0.052, -0.30), (71, 29, 1.22, 0.056, -0.16), (82, 27, 1.24, 0.056, 0.0)):
            c.tufo(guia(s * az, el, (s * 0.62, frente, -0.55), comp * (1 + g(0.05)), 0.72, 0.040, 0.034, az * s), larg, 6, junta=0.30, espalha=0.030, varia=0.20, fim=0.22)
    # alto da cabeça: sai de dentro da coroa e corre para trás
    for az, el, comp in ((0, 78, 0.80), (70, 66, 1.10), (-70, 66, 1.10), (130, 60, 0.78), (-130, 60, 0.78), (180, 58, 0.66)):
        c.tufo(guia(az, el, rumo_(az) * 0.40 + [0, 0.75, 0.05], comp, 0.80, 0.040, 0.034, az), 0.060, 6, junta=0.28, espalha=0.034, varia=0.18, fim=0.22)
    # volta inteira, em três alturas: é daqui que vem o volume
    for el, a0, a1, n, comp in ((30, 96, 264, 8, 1.22), (12, 92, 268, 8, 1.12), (-6, 112, 248, 6, 0.98)):
        for i in range(n):
            az = a0 + (a1 - a0) * i / (n - 1) + g(3)
            comp_ = comp * (1 + g(0.09)) * (1 - 0.46 * max(math.cos(math.radians(az - 180)), 0) ** 1.5)
            c.tufo(guia(az, el + g(2), rumo_(az) * 0.72 + [0, 0.12, -0.50], comp_, 0.74, 0.044 + abs(g(0.010)), 0.036, i), 0.060, 6, junta=0.26, espalha=0.036, varia=0.22, fim=0.22)
    # fios que cruzam o rosto
    for az, comp, larg in ((42, 0.66, 0.012), (-46, 0.74, 0.014), (36, 0.50, 0.008), (-38, 0.46, 0.008)):
        c.fio(guia(az, 34, (az / 95, -0.55, -0.75), comp, 0.85, 0.022, 0.026, az), larg)
    return c


def coroa():
    out = []
    # aro de ferro que entrou na testa, com pontas
    az = np.linspace(-180, 180, 97)
    el = 33 - 5 * np.cos(np.radians(az)) + 3 * np.sin(np.radians(az * 5))
    line = np.array([(lambda q: q[0] + q[1] * 0.020)(cranio(a, e)) for a, e in zip(az, el)])
    for up, r in ((0.0, 0.020), (0.030, 0.014), (-0.024, 0.012)):
        out.append(veste(tubo(line + [0, 0, up], r * (1 + 0.12 * np.sin(np.arange(97) * 0.9)), 8, cap=False), FERRO, "ferro", presa="head"))
    for i, a in enumerate(np.linspace(-150, 150, 15)):
        p, n = cranio(a, 38 - 5 * math.cos(math.radians(a)))
        size = 0.09 + 0.06 * (i % 2) + (0.10 if abs(a) < 12 else 0)
        q = p + n * 0.026
        path = curva([q - [0, 0, 0.03], q + n * 0.012 + [0, 0, size * 0.5], q + n * 0.004 + [0, 0, size]], 10)
        out.append(veste(folha(path, n, np.linspace(0.026, 0.001, 10), 0.010), FERRO, "ferro", presa="head"))
    # galhada torta: a esquerda dela inteira, a direita quebrada
    def galho(s, escala, galhos, corta=1.0):
        p, n = cranio(s * 46, 46)
        q = p + n * 0.010
        tr = [q, q + np.array([s * 0.14, 0.05, 0.10]) * escala, q + np.array([s * 0.30, 0.10, 0.17]) * escala, q + np.array([s * 0.40, 0.06, 0.36]) * escala, q + np.array([s * 0.36, -0.04, 0.58]) * escala, q + np.array([s * 0.24, -0.12, 0.74]) * escala]
        path = curva(tr, 44)
        path = path[: int(44 * corta)]
        t = np.linspace(0, corta, len(path))
        rad = 0.046 * (1 - t) ** 0.62 * (1 + 0.10 * np.abs(np.sin(t * 34))) + 0.002
        if corta < 1:
            rad[-2:] *= (0.9, 0.35)
        out.append(veste(tubo(path, rad, 12, "galho"), OSSO, "osso", presa="head"))
        for at, d, size in galhos:
            i = int(at * 43)
            if i >= len(path) - 1:
                continue
            a = path[i]
            d = np.array([s * d[0], d[1], d[2]])
            c = curva([a, a + d * size * 0.45 + [0, 0, 0.02], a + d * size + np.array([0, -0.03, 0.10]) * size * 2], 18)
            out.append(veste(tubo(c, rad[i] * 0.72 * (1 - np.linspace(0, 1, 18)) ** 0.8 + 0.001, 9, "galho"), OSSO, "osso", presa="head"))
    galho(1, 1.0, ((0.22, (0.5, -0.7, 0.35), 0.24), (0.40, (0.95, 0.1, 0.2), 0.28), (0.56, (0.8, -0.35, 0.5), 0.26), (0.72, (0.55, 0.35, 0.8), 0.20)))
    galho(-1, 0.92, ((0.20, (0.5, -0.75, 0.3), 0.20), (0.38, (1.0, 0.2, 0.1), 0.22)), 0.58)
    # cristas de osso no lugar da sobrancelha
    for s in (1, -1):
        c, r = OLHO[s][:3], OLHO[s][3]
        pts = []
        for t in np.linspace(0, 1, 12):
            x, z = c[0] - s * r * 0.9 + s * r * 3.0 * t, c[2] + r * (0.92 + 0.95 * t)
            h = _ray_testa(x, c[1], z)
            pts.append(h[0] + h[1] * (0.004 + 0.010 * t))
        pts = np.array(pts)
        out.append(expressa(veste(folha(pts, (0, -1, 0.4), 0.020 * np.sin(np.linspace(0.6, 3.0, 12)) ** 0.6, 0.012), OSSO2, "osso", presa="head")))
        for k, (t, size) in enumerate(((0.35, 0.05), (0.62, 0.075), (0.88, 0.055))):
            q = pts[int(t * 11)]
            out.append(expressa(veste(chifre([q, q + np.array([s * 0.010, -0.018, size * 0.5]), q + np.array([s * 0.030, 0.004, size])], 0.011, 10), OSSO, "osso", presa="head")))
    return out


def _ray_testa(x, y, z):
    from pessoa import _ray

    hit = _ray.ray_cast(Vector((x, y - 0.6, z)), Vector((0, 1, 0)), 2)
    return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (np.array([x, y, z]), np.array([0, -1.0, 0]))


def costelas():
    """O peito é uma caixa de ossos por fora da carne, com o esterno rachado."""
    alvo = molde("tronco")
    out = []
    for s in (1, -1):
        for i, z in enumerate((2.44, 2.355, 2.27, 2.185, 2.105, 2.03)):
            cast = volta((0, 0.01, 1.6 * K), (0, 0.01, 2.6 * K), frente=(0, -1, 0))
            pts, nor = [], []
            fim = (2.75, 2.75, 2.7, 2.6, 2.3, 1.9)[i]
            ini = (0.10, 0.10, 0.12, 0.16, 0.30, 0.52)[i]
            for t in np.linspace(0, 1, 30):
                u = ini + (fim - ini) * t
                q, n = alvo.raio(*cast(s * u, (z - 1.6) * K + 0.115 * math.sin(t * math.pi * 0.75) - 0.06 * (1 - t)))
                if q is None:
                    continue
                pts.append(q + n * (0.030 + 0.034 * math.sin(t * math.pi) ** 0.7))
                nor.append(n)
            w = 0.029 * np.sin(np.linspace(0.42, 2.9, len(pts))) ** 0.5 * (1 - i * 0.05)
            out.append(veste(folha(pts, np.array(nor), w, 0.017), OSSO, "osso"))
    est = tronco(espelha([(0.0, 2.52), (0.16, 2.47), (0.12, 2.36), (0.17, 2.26), (0.10, 2.14), (0.13, 2.05), (0.0, 1.90)]), off=0.052, esp=0.020, bojo=0.022, crista=lambda u, v: 0.012 * abs(math.sin(v * 34)), borda=0)
    out.append(veste(est[0], OSSO, "osso"))
    # espinha exposta: vértebras com pontas que crescem até a nuca
    for i, z in enumerate(np.linspace(1.86, 2.60, 12)):
        q, n = alvo.raio((0, 1.5, z * K), (0, -1, 0))
        if q is None:
            continue
        size = 0.07 + 0.15 * (i / 11) ** 1.4
        out.append(veste(caixa(q + n * 0.018, (0.070, 0.050, 0.040), chanfro=0.012), OSSO2, "osso"))
        out.append(veste(chifre([q + n * 0.02, q + n * size * 0.6 + [0, 0, size * 0.10], q + n * size + [0, 0, size * 0.55]], 0.022, 14), OSSO, "osso"))
    return out


def mao_monstro(lado):
    """O braço que cresceu: placas de osso empilhadas e dedos em foice."""
    t = tag(lado)
    out = []
    osso = f"ombro.{t}"
    j = J[f"upperarm01.{t}"]
    e = Esfera(j + np.array([0, 0.01, 0.0]), (0.19, 0.20, 0.21), (lado * 0.60, -0.10, 0.80))
    for off, c in ((0.012, [(-0.80, 0.50), (0.80, 0.50), (0.52, 1.02), (0.0, 1.55), (-0.52, 1.02)]), (0.040, [(-1.02, 0.08), (1.02, 0.08), (0.74, 0.66), (0.0, 1.22), (-0.74, 0.66)]), (0.070, [(-0.88, -0.86), (0.0, -1.15), (0.88, -0.86), (1.20, -0.16), (0.92, 0.26), (0.0, 0.80), (-0.92, 0.26), (-1.20, -0.16)])):
        out.append(veste(placa_esfera(e, c, off=off, esp=0.020, bojo=0.034, borda=0, passo=0.013, alisa=1, crista=lambda u, v: 0.008 * math.sin(u * 9) * math.sin(v * 7 + 1))[0], OSSO, "osso", presa=osso))
    for a, b, size, r in ((-0.55, -0.35, 0.26, 0.040), (0.0, -0.62, 0.40, 0.048), (0.50, -0.40, 0.30, 0.042), (-0.25, 0.10, 0.24, 0.036), (0.38, 0.15, 0.20, 0.032)):
        q, n = e.raio(e.projeta(a, b)[0], 0)
        out.append(veste(chifre([q + n * 0.06, q + n * (0.06 + size * 0.5) + [0, 0, 0.02], q + n * (0.06 + size * 0.85) + [0, 0, size * 0.45]], r, 20, 6), OSSO, "osso", presa=osso))
    p = membro("braco", lado, espelha([(0.0, 0.12), (1.3, 0.15), (1.7, 0.24), (1.2, 0.34), (0.0, 0.40)]), off=0.030, esp=0.018, bojo=0.020, borda=0)
    out.append(veste(p[0], OSSO2, "osso"))
    for i, (v0, v1, off) in enumerate(((0.20, 0.34, 0.034), (0.09, 0.25, 0.052), (-0.06, 0.15, 0.072))):
        p = membro("antebraco", lado, espelha([(0.0, v0), (1.2, v0 + 0.03), (1.9, v0 + 0.07), (1.5, v1 - 0.01), (0.0, v1 + 0.035)]), off=off, esp=0.018, bojo=0.026, borda=0)
        out.append(veste(p[0], OSSO, "osso"))
    el, wr = J[f"lowerarm01.{t}"], J[f"wrist.{t}"]
    d = (wr - el) / np.linalg.norm(wr - el)
    o = np.array([lado, 0.35, 0.35])
    o = o - d * (o @ d)
    o /= np.linalg.norm(o)
    for f, size in ((-0.02, 0.30), (0.25, 0.22), (0.50, 0.16)):
        q = el + (wr - el) * f + o * 0.10
        out.append(veste(chifre([q, q + o * size * 0.5 - d * size * 0.3, q + o * size * 0.62 - d * size], 0.034, 18, 5), OSSO, "osso", presa=f"lowerarm01.{t}"))
    # dorso: três nervuras de osso, do pulso aos nós, cada uma com um esporão
    knu = np.mean([J[f"finger{i}-1.{t}"] for i in (2, 3, 4, 5)], 0)
    costas = knu - B.palm[lado]
    costas = costas - (knu - wr) * (costas @ (knu - wr)) / ((knu - wr) @ (knu - wr))
    costas /= np.linalg.norm(costas)
    pulso = f"wrist.{t}"
    nos = way_(J[f"finger5-1.{t}"] - J[f"finger2-1.{t}"])
    nos *= np.sign(np.cross(knu - wr, nos) @ costas)
    out.append(veste(folha(curva([wr - d * 0.05 + costas * 0.050, (wr * 0.6 + knu * 0.4) + costas * 0.062, (wr * 0.25 + knu * 0.75) + costas * 0.040], 12), costas, 0.088 * np.sin(np.linspace(0.5, 2.6, 12)) ** 0.5, 0.022), OSSO2, "osso", presa=pulso))
    for i in (2, 3, 4, 5):
        no = J[f"finger{i}-1.{t}"]
        raiz = wr + (no - wr) * 0.10 + costas * 0.050
        path = curva([raiz, (raiz + no) / 2 + costas * 0.046, no + costas * 0.034], 14)
        out.append(veste(tubo(path, 0.017 * (1 + 0.55 * np.linspace(0, 1, 14) ** 3), 9), OSSO, "osso", presa=pulso, max=300))
        size = (0.12, 0.17, 0.14, 0.09)[i - 2]
        rumo = way_(no - wr)
        out.append(veste(chifre([no + costas * 0.020, no + costas * (0.030 + size * 0.50) - rumo * size * 0.08, no + costas * (0.030 + size * 0.92) - rumo * size * 0.52], 0.027, 14), OSSO, "osso", presa=pulso, max=200))
    # dedos: falanges em osso com nó nas juntas, e unha em gancho, funda e fina como foice
    for i in range(1, 6):
        grosso = 1.18 if i == 1 else (1.0, 1.05, 1.0, 0.88)[i - 2]
        for seg in (1, 2, 3):
            a = J[f"finger{i}-{seg}.{t}"]
            b = J[f"finger{i}-{seg + 1}.{t}"] if seg < 3 else B.end[f"finger{i}-3.{t}"]
            w = way_(b - a)
            # todas as unhas dobram para o mesmo lado: o da palma
            if i > 1:
                fora = np.cross(w, nos)
            else:
                fora = way_(a - B.palm[lado])
                fora = way_(fora - w * (fora @ w))
            dono = f"finger{i}-{seg}.{t}"
            if seg < 3:
                sai = 0.024 if (i, seg) == (1, 1) else 0.005  # a base do polegar fica dentro da carne
                path = curva([a - w * 0.004 + fora * sai, (a + b) / 2 + fora * (sai + 0.007), b + w * 0.004 + fora * 0.005], 17)
                k = np.linspace(0, 1, 17)
                rad = (0.0175 + 0.0125 * (np.exp(-((k / 0.13) ** 2)) + np.exp(-(((1 - k) / 0.15) ** 2)))) * grosso * (1.06 if seg == 1 else 0.96)
                out.append(veste(tubo(path, rad, 11), OSSO, "osso", presa=dono, max=420))
            else:
                size = (0.24, 0.31, 0.34, 0.31, 0.25)[i - 1]
                q = curva([a - w * 0.012 + fora * 0.002, a + w * size * 0.34 + fora * 0.030, a + w * size * 0.72 - fora * 0.004, a + w * size * 0.96 - fora * 0.100], 26)
                k = np.linspace(0, 1, 26)
                de_lado = np.cross(w, fora)
                fundo = 0.031 * grosso * (1 - k) ** 0.72 * (1 + 0.10 * np.sin(np.minimum(k / 0.25, 1) * math.pi)) + 0.0008
                out.append(veste(folha(q, de_lado, fundo, 0.019 * grosso * (1 - k) ** 0.8 + 0.0008, 0.95), UNHA, "osso", presa=dono, max=600))
                bainha = curva([a - w * 0.020 + fora * 0.005, a + w * 0.022 + fora * 0.012, a + w * 0.052 + fora * 0.017], 8)
                out.append(veste(tubo(bainha, np.array([0.024, 0.029, 0.030, 0.030, 0.029, 0.027, 0.024, 0.018]) * grosso, 11), OSSO2, "osso", presa=dono, max=260))
    return out


def foice():
    l = Lamina()
    out = []
    # cabo: ossos longos amarrados
    haste = np.array([l.ponto(t, 0.016 * math.sin(t * 5.0), 0.010 * math.sin(t * 7 + 1)) for t in np.linspace(-1.55, 1.75, 70)])
    t = np.linspace(-1.55, 1.75, 70)
    out.append(veste(tubo(haste, 0.024 * (1 + 0.22 * np.exp(-(((t - 0.55) / 0.07) ** 2)) + 0.25 * np.exp(-(((t + 0.62) / 0.07) ** 2)) + 0.5 * np.exp(-(((t - 1.70) / 0.08) ** 2))), 10), OSSO2, "osso", presa="wrist.R"))
    for c in (0.42, 0.66, -0.30, -0.52, -0.74, 1.36, 1.58):
        for k in range(4):
            out.append(veste(_aro(l, c + k * 0.022, 0.034 if c < 1.3 else 0.044), CORDA, "corda", presa="wrist.R"))
    out.append(veste(folha([l.ponto(x) for x in np.linspace(-1.50, -1.92, 14)], l.n, np.linspace(0.040, 0.001, 14), np.linspace(0.026, 0.002, 14), 1.0), FERRO, "ferro", presa="wrist.R"))
    # lâmina: mandíbula de ferro dentada, com o fio por dentro
    s = 1
    dorso = curva([l.ponto(1.42, 0.02), l.ponto(1.92, -0.20 * s), l.ponto(2.02, -0.66 * s), l.ponto(1.74, -1.12 * s), l.ponto(1.30, -1.36 * s)], 60)
    fio = curva([l.ponto(1.36, -0.05 * s), l.ponto(1.58, -0.24 * s), l.ponto(1.66, -0.62 * s), l.ponto(1.52, -1.02 * s), l.ponto(1.29, -1.355 * s)], 60)
    verts, faces, m = [], [], 6
    for i, (a, b) in enumerate(zip(dorso, fio)):
        q = i / 59
        dente = 0.052 * abs(((q * 13) % 1) - 0.5) * 2 * (1 - q) ** 0.4
        b = b + (b - a) / (np.linalg.norm(b - a) + 1e-9) * dente
        g_ = 0.024 * (1 - q) ** 0.5 + 0.002
        for f, n in ((0, 0), (0.12, 1), (0.55, 0.62), (1, 0), (0.55, -0.62), (0.12, -1)):
            verts.append(a + (b - a) * f + l.n * n * g_)
    for i in range(59):
        for k in range(m):
            faces.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    faces += [tuple(range(m)), tuple(range(59 * m, 60 * m))]
    lam = objeto(verts, faces, "lamina")
    from placas import _para_fora

    _para_fora(lam)
    quina(lam, 24)
    out.append(veste(lam, "#59605c", "ferro", presa="wrist.R"))
    for i in range(3, 46, 6):  # espinhos no dorso, de osso
        a, w = dorso[i], dorso[i] - fio[i]
        w /= np.linalg.norm(w)
        q = (dorso[i + 1] - dorso[i - 1]) / np.linalg.norm(dorso[i + 1] - dorso[i - 1])
        size = 0.20 * (1 - i / 70)
        out.append(veste(chifre([a - w * 0.02, a + w * size * 0.6 + q * 0.03, a + w * size * 0.9 + q * size * 0.6], 0.022, 14), OSSO, "osso", presa="wrist.R"))
    # o crânio alongado que prende a lâmina
    q = l.ponto(1.46, 0.02)
    for n in (1, -1):
        out.append(veste(folha(curva([q - l.up * 0.16 + l.n * n * 0.03, q + l.n * n * 0.062, q + l.up * 0.17 - l.w * 0.03 + l.n * n * 0.03], 16), l.n * n, 0.075 * np.sin(np.linspace(0.5, 2.8, 16)) ** 0.5, 0.030), OSSO, "osso", presa="wrist.R"))
    return out


def _aro(l, at, r):
    ang = np.linspace(0, 2 * math.pi, 15)
    c = np.array([l.ponto(at + 0.006 * math.sin(a), 0.016 * math.sin(at * 5) + math.cos(a) * r, math.sin(a) * r) for a in ang])
    return tubo(c, 0.0095, 6, "aro", cap=False)


def trapos():
    out = []
    farrapo = lambda z, k, s: lambda p: p[2] / K < z + 0.30 * abs(((math.atan2(p[0], -p[1]) * k + s) % 1) - 0.5) * 2 + 0.07 * noise.noise(Vector((p[0] * 14, p[1] * 14, s)))  # noqa: E731
    out.append(aba((0.30, 0.26), 1.84, 0.30, 0.10, VINHO, abre_=0.06, corte=farrapo(0.30, 1.6, 0.2)))
    for s, z, c in ((1, 0.24, TREVA), (-1, 0.36, TREVA)):
        out.append(aba((0.86, 0.92), 1.82, z, s * 1.62, c, abre_=0.16, corte=farrapo(z, 2.0, 0.3 * s)))
    out.append(aba((0.84, 0.98), 1.80, 0.12, math.pi, TREVA, abre_=0.24, corte=farrapo(0.14, 2.7, 0.1)))
    for a, z, w in ((0.70, 0.42, 0.20), (-0.75, 0.55, 0.24), (2.4, 0.34, 0.30), (-2.5, 0.40, 0.30)):
        out.append(aba((w, w * 0.9), 1.86, z, a, VINHO if abs(a) < 1 else CARNE, abre_=0.24, folga=0.085, corte=farrapo(z, 3.1, a)))
    return out


def monta():
    L = linear_
    ve = (B.neck > 0.30) & (B.verts[:, 2] > 2.40 * K)

    def rosto(p, rgb, mix):
        for s in (1, -1):  # órbitas enegrecidas que escorrem
            e = OLHO[s]
            rgb = mix(rgb, np.clip(mancha(p, e[:3] + [0, -0.02, 0.004], (e[3] * 2.3, 0.09, e[3] * 1.7), 1.7), 0, 0.92), L("#1d1216"))
            for dx, size in ((0.008, 0.16), (-0.012, 0.09)):
                x = e[0] + s * dx
                k = np.clip(1 - np.abs(p[:, 0] - x) / 0.011, 0, 1) * np.clip((e[2] - p[:, 2]) / 0.03, 0, 1) * np.clip((p[:, 2] - e[2] + size) / 0.05, 0, 1) * (p[:, 1] < CENTRO[1] - 0.08)
                rgb = mix(rgb, k * 0.75, L("#241418"))
            rgb = mix(rgb, mancha(p, e[:3] + [s * 0.045, 0, -0.125], (0.055, 0.12, 0.085), 0.75), L("#5b4a4a"))  # faces cavadas
        k = np.clip(1 - np.abs(p[:, 2] - LABIO[2]) / 0.008, 0, 1) * np.clip((0.115 - np.abs(p[:, 0])) / 0.03, 0, 1) * (np.abs(p[:, 0]) > LABIO[3] * 0.8) * (p[:, 1] < CENTRO[1] - 0.03)
        rgb = mix(rgb, k * 0.8, L("#2e1318"))  # o canto da boca, rasgado
        return mix(rgb, np.clip((2.62 * K - p[:, 2]) / 0.12, 0, 1) * 0.8, L("#5a4648"))

    out = [pele(ve, L("#b3aa9b"), (L("#3d2024"), 0.9), sombra=0.9, blush=0.0, extra=rosto, olheira=1.0)]
    out += olhos("#e0a92e", fundo="#1b1416", tamanho=0.40, fenda=True, olha=(0.0, 0.02)) + cilios("#120b0d", 1.2) + boca()
    out += coroa()
    out.append(malha_justa(CARNE, "couro", 0.012))
    # ataduras apertadas no abdome e nas pernas
    for z in np.linspace(1.66, 1.98, 9):
        ang = np.linspace(-math.pi, math.pi, 60)
        q = [molde("tronco").raio(*volta((0, 0.01, 1.6 * K), (0, 0.01, 2.6 * K))(a, (z - 1.6) * K + 0.030 * math.sin(a * 1.0 + z * 40))) for a in ang]
        pts, nor = np.array([a + b * 0.008 for a, b in q]), np.array([b for _, b in q])
        out.append(veste(folha(pts, nor, 0.026, 0.008), CORDA, "pano", max=700))
    out += costelas() + mao_monstro(1) + trapos()
    # ombro direito: ferro roído em camadas, com correntes até o peito
    lam = [([(-0.70, 0.56), (0.70, 0.56), (0.50, 1.10), (0.0, 1.50), (-0.50, 1.10)], 0.010, 0.010), ([(-0.94, 0.18), (0.94, 0.18), (0.72, 0.72), (0.0, 1.14), (-0.72, 0.72)], 0.028, 0.012), ([(-0.78, -0.84), (0.0, -1.06), (0.78, -0.84), (1.06, -0.16), (0.88, 0.26), (0.0, 0.72), (-0.88, 0.26), (-1.06, -0.16)], 0.046, 0.030)]
    out += ombreira(-1, lam, FERRO, "ferro", OSSO2, "osso", raio=0.160, sobe=0.0, borda=0.007)
    j = J["upperarm01.R"]
    for dx, dy, dz, size in ((0.06, -0.05, 0.17, 0.30), (0.12, 0.05, 0.14, 0.24)):
        q = j + np.array([-dx, dy, dz])
        out.append(veste(chifre([q, q + np.array([-0.10, 0.0, size * 0.55]), q + np.array([-0.08, -0.06, size])], 0.034, 18, 6), OSSO, "osso", presa="ombro.R"))
    a = j + np.array([0.02, -0.15, 0.10])
    for bx, bz, folga in ((0.10, 2.16, 0.10), (0.02, 2.32, 0.07), (0.20, 2.00, 0.13)):
        h = molde("tronco").raio((bx, -1.5, bz * K), (0, 1, 0))[0]
        out.append(veste(corrente(a, h + [0, -0.075, 0], folga), FERRO, "ferro", presa="spine01"))
    # braço da arma: fino, enfaixado, manopla de ferro
    for v in np.linspace(0.02, 0.30, 7):
        out.append(veste(membro("antebraco", -1, [(-3.12, v), (3.12, v + 0.012), (3.12, v + 0.040), (-3.12, v + 0.028)], off=0.008, esp=0.007, bojo=0, borda=0)[0], CORDA, "pano"))
    p = membro("antebraco", -1, espelha([(0.0, -0.05), (0.7, 0.02), (1.1, 0.10), (0.8, 0.26), (0.0, 0.33)]), off=0.026, bojo=0.016, borda=0.005, crista=lambda u, v: 0.016 * math.exp(-((u / 0.18) ** 2)))
    out += [veste(p[0], FERRO, "ferro"), veste(p[1], OSSO2, "osso")]
    out.append(veste(espessa(casca(B.hand > 0.30, 0.006, "luva", 1), 0.005), TREVA, "couro", presa="mao"))
    # cinto de dentes
    quad = casca((B.arm < 0.3) & (B.verts[:, 2] > 1.5 * K) & (B.verts[:, 2] < 2.05 * K), 0.040, "quadril", 1, alisa=14)
    alvo = Alvo(quad)
    bpy.data.objects.remove(quad)
    from rua import cinto

    out += cinto(alvo, 1.82, 0.055, "#33241d", "couro")[:1]
    cast = volta((0, 0, 1.6 * K), (0, 0, 2.0 * K), frente=(0, -1, 0))
    for i, u in enumerate(np.linspace(-1.9, 1.9, 21)):
        q, n = alvo.raio(*cast(u, 0.205 * K))
        size = 0.075 + 0.05 * ((i * 7) % 3 == 0)
        out.append(veste(chifre([q + n * 0.036, q + n * 0.050 - [0, 0, size * 0.55], q + n * 0.030 - [0, 0, size]], 0.014, 10), OSSO, "osso", presa="aba"))
    # pernas compridas: ferro estreito em lâminas, joelho em gancho
    for s in (1, -1):
        c = espelha([(0.0, 0.06), (0.55, 0.12), (1.05, 0.20), (0.90, 0.52), (0.42, 0.70), (0.0, 0.76)])
        p = membro("canela", s, c, off=0.030, bojo=0.016, crista=lambda u, v: 0.040 * math.exp(-((u / 0.14) ** 2)), borda=0.005)
        out += [veste(p[0], FERRO, "ferro"), veste(p[1], OSSO2, "osso")]
        out += joelho(s, [(-0.55, -0.50), (0.0, -1.30), (0.55, -0.50), (0.85, 0.05), (0.40, 0.62), (0.0, 1.05), (-0.40, 0.62), (-0.85, 0.05)], FERRO, "ferro", OSSO2, raio=0.104)
        k = J[f"lowerleg01.{tag(s)}"]
        out.append(veste(chifre([k + [0, -0.14, 0.0], k + [s * 0.01, -0.24, 0.08], k + [s * 0.02, -0.24, 0.24]], 0.032, 16, 5), OSSO, "osso", presa=f"lowerleg01.{tag(s)}"))
        out += bota(s, TREVA, "couro", "#0e0c0d", FERRO, "ferro", None, cano=0.80, bico=0.03, largo=0.86)
        fr = Pe(s, 0.028, 0.09)
        for w in (-0.45, 0.0, 0.45):  # três garras no bico
            q = fr.planta(0.96, w if w else 1e-6) + [0, 0, 0.055]
            out.append(veste(chifre([q, q + fr.frente * 0.07 + [0, 0, 0.022], q + fr.frente * 0.13 - [0, 0, 0.040]], 0.019, 12), OSSO, "osso", presa=f"foot.{tag(s)}"))
    # manto de tiras, aberto como asas velhas
    out.append(capa(2.50, 0.10, 0.44, 1.02, TREVA, 0.95, sobra=0.06, semente=4, atras=0.30, ondas=7))
    out.append(capa(2.47, 0.55, 0.40, 0.84, VINHO, 0.85, sobra=0.05, semente=13, atras=0.255, ondas=6))
    gola = np.linspace(-1.75, 1.75, 22)  # gola de penas negras
    for i, u in enumerate(gola):
        q, n = molde("tronco").raio(*volta((0, 0.02, 2.2 * K), (0, 0.02, 2.7 * K), frente=(0, 1, 0))(u, (0.285 - 0.02 * abs(u)) * K))
        if q is None:
            continue
        size = 0.24 + 0.09 * math.sin(i * 2.3)
        path = curva([q + n * 0.02, q + n * size * 0.55 + [0, 0, size * 0.32], q + n * size * 0.95 + [0, 0, size * 0.05]], 14)
        out.append(veste(folha(path, n * 0.3 + [0, 0, 1], 0.046 * np.sin(np.linspace(0.45, 3.1, 14)) ** 0.7 + 0.001, 0.007), TREVA if i % 3 else VINHO, "pano", presa="spine01"))
    out += foice()
    return out
