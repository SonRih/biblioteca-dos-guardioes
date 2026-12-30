"""Guerreiro de anime — Raiden Kuro, o Punho do Temporal.

Conceito: lutador de rua que aprendeu a bater olhando a tempestade; cada raio que o acertou virou desenho na pele.
Silhueta: juba branca ao vento, tronco à mostra, um haori caído de um ombro só, calça larga, um punho de ferro.
Paleta: branco e ciano do cabelo, carmim, índigo, palha. Domina: a juba e a manopla.
"""

from arsenal import *  # noqa: F403
from fios import *  # noqa: F403

CARMIM, INDIGO, PALHA, CREME, FERRO, COBRE, CIANO = "#a8232c", "#232c5a", "#c39a5a", "#e2d8c2", "#5a606c", "#b0683a", "#2f9fb4"


def cabelos():
    """Juba de anime: pontas grandes que nascem juntas e são sopradas para trás e para a esquerda dela."""
    c = Cabeleira("#6f8399", "#dbe5ef", "#249fca", 21, 0.86)
    c.couro(lambda a: float(np.interp(abs(a), (0, 45, 66, 80, 100, 130, 180), (46, 42, 28, 4, 4, -16, -28))))
    g = lambda s: float(c.rnd.normal(0, s))  # noqa: E731

    def ponta(az, el, rumo, comp, larg, peso, solta=0.030, n=5, **k):
        c.tufo(guia(az, el, rumo, comp, peso, solta), larg, n, **({"grossa": 0.62, "junta": 0.88, "cheio": 0.24, "fim": 0.03, "varia": 0.10} | k))

    # o volume de cima: pontas que sobem e tombam para trás, cada uma com uma irmã menor
    for az, el, rumo, comp, larg, peso in (
        (2, 52, (0.30, 0.10, 1.00), 0.44, 0.078, 0.16),
        (28, 52, (0.80, 0.20, 0.80), 0.46, 0.076, 0.22),
        (-26, 52, (-0.30, 0.25, 1.00), 0.42, 0.074, 0.20),
        (58, 50, (1.00, 0.55, 0.45), 0.48, 0.074, 0.30),
        (-58, 50, (-0.70, 0.60, 0.65), 0.44, 0.072, 0.28),
        (6, 74, (0.40, 0.95, 0.80), 0.60, 0.088, 0.20),
        (84, 70, (0.85, 1.00, 0.40), 0.60, 0.084, 0.28),
        (-84, 70, (-0.45, 1.05, 0.55), 0.56, 0.082, 0.28),
        (178, 72, (0.30, 1.05, 0.40), 0.66, 0.088, 0.28),
    ):
        ponta(az, el, rumo, comp, larg, peso)
        s = 1 if g(1) > 0 else -1
        ponta(az + 13 * s, el - 6, np.array(rumo) + [0.24 * s, g(0.08), -0.12], comp * c.rnd.uniform(0.58, 0.74), larg * 0.62, peso + 0.06, 0.022, 4)
    # franja: deixa os olhos livres; uma lâmina cruza a sobrancelha
    for az, rumo, comp, larg in ((20, (0.85, -0.62, 0.05), 0.28, 0.048), (-12, (-0.55, -0.80, 0.10), 0.23, 0.042), (-36, (-0.95, -0.45, 0.05), 0.30, 0.046), (44, (1.05, -0.25, -0.05), 0.32, 0.046)):
        ponta(az, 52, rumo, comp, larg, 0.75, 0.026, 4, grossa=0.45)
    c.fio(guia(4, 52, (0.12, -1.0, 0.35), 0.21, 0.75, 0.026), 0.012)
    c.fio(guia(-24, 52, (-0.55, -0.95, 0.35), 0.27, 0.75, 0.026), 0.010)
    # lados: à frente e atrás de cada orelha
    for s in (1, -1):
        ponta(s * 70, 36, (s * 0.45, 0.05, -0.9), 0.36, 0.044, 0.5, 0.018, 4, grossa=0.45)
        ponta(s * 88, 32, (s * 0.80, 0.55, -0.55), 0.46, 0.062, 0.45, 0.026, 5)
    # costas: três camadas largas que se abrem até o meio das costas
    for el, a0, a1, n, comp, larg in ((46, 92, 268, 6, 0.62, 0.092), (24, 104, 256, 7, 0.84, 0.088), (0, 120, 240, 6, 0.98, 0.080)):
        for i in range(n):
            az = a0 + (a1 - a0) * i / (n - 1) + g(3)
            f = abs(az - 180) / 90
            ponta(az, el + g(3), rumo_(az) * (0.80 + 0.2 * f) + [0.24, 0.60, 0.05 - 0.55 * (1 - f)], comp * (1 - 0.40 * f) * (1 + g(0.10)), larg * (1 + g(0.08)), 0.40, 0.036 + abs(g(0.014)), 5, junta=0.74, varia=0.16)
    return c


def raios():
    """Os desenhos na pele: um raio do ombro ao punho e outro no peito."""
    alvo = Alvo(corpo())
    out = []

    def risco(cast, pts, w0, ramos=()):
        pts = np.array(pts, float)
        for line, w in ((pts, w0), *[(np.array(r, float), w0 * 0.6) for r in ramos]):
            t = np.linspace(0, 1, len(line))
            for i in range(len(line) - 1):
                a, b = line[i], line[i + 1]
                wa, wb = w * (1 - t[i]) ** 0.7 + 0.002, w * (1 - t[i + 1]) ** 0.7 + 0.0008
                d = (b - a) / np.linalg.norm(b - a)
                o = np.array([-d[1], d[0]])
                quad = [a - o * wa - d * wa * 0.6, a + o * wa, b + o * wb + d * wb * 0.6, b - o * wb]
                out.append(veste(cast(quad), CIANO, "traco", presa="", max=140))

    r = 0.085
    a, b = J["upperarm01.R"], J["lowerarm01.R"]
    frente = volta(a, b, 0, (-1, -0.25, 0.2), 0.28)
    risco(lambda q: placa(alvo, frente, [(u / r, v) for u, v in q], 0.0022, 0.0012, 0, None, 0, 0.012, (r, 1), 0)[0], [(0.0, -0.02), (0.045, 0.06), (0.0, 0.085), (0.050, 0.165), (0.008, 0.19), (0.030, 0.30)], 0.015, ([(0.045, 0.06), (0.10, 0.09), (0.085, 0.13)], [(0.0, 0.085), (-0.05, 0.13), (-0.035, 0.17)]))
    peito = volta((0, 0, 1.6 * K), (0, 0, 2.6 * K), 0, (0, -1, 0), 0.8)
    rr = 0.20
    risco(lambda q: placa(alvo, peito, [(u / rr, v) for u, v in q], 0.0022, 0.0012, 0, None, 0, 0.012, (rr, 1), 0)[0], [(-0.27, 0.86), (-0.20, 0.775), (-0.215, 0.755), (-0.10, 0.665), (-0.125, 0.64), (-0.02, 0.50)], 0.017, ([(-0.20, 0.775), (-0.12, 0.79), (-0.08, 0.765)], [(-0.10, 0.665), (-0.03, 0.685), (0.01, 0.655)], [(-0.125, 0.64), (-0.19, 0.59), (-0.17, 0.55)]))
    return out


def monta():
    L = linear_
    z = B.verts[:, 2]
    vis = (z > 1.72 * K) | (B.arm > 0.5) | (B.hand > 0.1)

    def pinta_(p, rgb, mix):
        # músculo pintado: sombra nos sulcos do abdome, do peito e da clavícula
        frente = p[:, 1] < 0.02
        x, zz = np.abs(p[:, 0]), p[:, 2] / K
        s = np.asarray(L("#b9774e")) * np.array([0.62, 0.45, 0.45])
        trunk = frente * (x < 0.30)
        meio = np.clip(1 - x / 0.012, 0, 1) * (zz > 1.80) * (zz < 2.36)
        for h, wd in ((1.93, 0.115), (2.015, 0.115), (2.10, 0.120)):
            rgb = mix(rgb, np.clip(1 - np.abs(zz - h - 0.02 * (x / 0.1)) / 0.012, 0, 1) * (x < wd) * trunk * 0.85, s)
        rgb = mix(rgb, meio * trunk * 0.85, s)
        rgb = mix(rgb, np.clip(1 - np.abs(x - 0.118 - (zz - 2.0) * 0.10) / 0.014, 0, 1) * (zz > 1.84) * (zz < 2.17) * trunk * 0.75, s)
        rgb = mix(rgb, np.clip(1 - np.abs(zz - (2.205 + 0.55 * np.maximum(x - 0.13, 0))) / 0.015, 0, 1) * (x > 0.02) * (x < 0.25) * trunk * 0.95, s)
        rgb = mix(rgb, np.clip(1 - np.abs(zz - (2.475 + 0.06 * x)) / 0.012, 0, 1) * (x > 0.03) * (x < 0.22) * trunk * 0.70, s)
        # risco de pintura sobre o nariz e a face
        e = OLHO[1]
        faixa = np.clip(1 - np.abs(p[:, 2] - (e[2] - 0.052)) / 0.012, 0, 1) * (np.abs(p[:, 0]) < 0.115) * (p[:, 1] < CENTRO[1] - 0.05)
        return mix(rgb, faixa * 0.9, L("#a8232c"))

    cab = B.neck > 0.45
    k = dict(cor=L("#c98a60"), labio=(L("#a4564a"), 0.35), blush=0.40, extra=pinta_, olheira=0.35)
    out = [pele(cab & vis, **k), pele(vis & (B.neck < 0.66), **k, fina=True)]
    out += olhos("#28b4cc", tamanho=0.52) + cilios("#15161c", 1.15) + sobrancelhas("#8494a6", 0.0135, dentro=-0.012, fora=0.016, alto=-0.02) + boca()
    out += raios()
    # faixa na testa, com pontas compridas
    az = np.linspace(-180, 180, 80)
    line = np.array([(lambda q: q[0] + q[1] * 0.016)(cranio(a, 33 - 4 * math.cos(math.radians(a)))) for a in az])
    nor = np.array([cranio(a, 33 - 4 * math.cos(math.radians(a)))[1] for a in az])
    out.append(veste(folha(line, nor, 0.024, 0.006, graus=60), CARMIM, "pano", presa="head"))
    p0, n0 = cranio(172, 32)
    for k, (dx, comp) in enumerate(((0.10, 0.75), (-0.06, 0.92))):
        ts = np.linspace(0, 1, 26)
        path = p0 + n0 * 0.05 + np.c_[dx * ts + 0.03 * np.sin(ts * 6 + k), 0.16 * np.sin(ts * 1.6) + 0.02 * np.sin(ts * 9 + k), -comp * ts]
        out.append(veste(folha(path, [0.25 * (1 if k else -1), 1, 0.1], 0.028 * (1 - 0.25 * ts), 0.004, graus=60), CARMIM, "pano", presa="cabelo"))
    # calça larga, presa na canela por faixas
    calca = casca((((B.leg > 0.3) & (B.foot < 0.4)) | ((B.arm < 0.3) & (z < 1.90 * K))) & (z > 0.50 * K), lambda p: np.interp(p[2] / K, (0.5, 0.75, 1.2, 1.6, 1.9), (0.045, 0.115, 0.105, 0.060, 0.016)), "calca", 1, alisa=2)
    top = pontos(calca)[:, 2].max()
    simula(calca, 0.12, lambda p: 1.0 if p[2] > top - 0.08 or p[2] < 0.56 * K else 0, 30, auto=False)
    out.append(veste(divide(calca), INDIGO, "sarja", max=16000))
    quad = casca((B.arm < 0.3) & (z > 1.5 * K) & (z < 2.0 * K), 0.030, "quadril", 1, alisa=10)
    alvo = Alvo(quad)
    bpy.data.objects.remove(quad)
    # corda grossa trançada na cintura, com nó e pontas
    for k in range(3):
        a = np.linspace(-math.pi, math.pi, 160)
        pts = []
        for u in a:
            q, n = alvo.raio(*volta((0, 0, 1.6 * K), (0, 0, 2.0 * K), frente=(0, -1, 0))(u, 0.225 * K + 0.030 * math.sin(u * 13 + k * 2.094)))
            pts.append(q + n * (0.040 + 0.028 * math.cos(u * 13 + k * 2.094)))
        out.append(veste(tubo(np.array(pts), 0.026, 9, cap=False), PALHA, "corda", presa="aba", max=2600))
    q, n = alvo.raio(*volta((0, 0, 1.6 * K), (0, 0, 2.0 * K), frente=(0.25, -1, 0))(0, 0.225 * K))
    for k in range(5):
        ang = np.linspace(0, 2 * math.pi, 22)
        c = q + n * 0.075 + np.array([0.012 * (k - 2), 0, 0.016 * (k - 2)])
        out.append(veste(tubo(np.c_[c[0] + np.cos(ang) * 0.052, c[1] + np.sin(ang * 2 + k) * 0.012, c[2] + np.sin(ang) * 0.050], 0.018, 8, cap=False), PALHA, "corda", presa="aba", max=500))
    for dx, comp in ((-0.05, 0.42), (0.07, 0.52)):
        ts = np.linspace(0, 1, 20)
        path = q + n * 0.07 + np.c_[dx * ts, -0.05 * np.sin(ts * 2.6), -comp * ts]
        out.append(veste(tubo(path, 0.024 * (1 + 0.10 * np.sin(ts * 60)), 9), PALHA, "corda", presa="saia", max=700))
        out.append(veste(tubo([path[-1] + [0, 0, d] for d in (0.02, -0.02, -0.10, -0.13)], [0.024, 0.034, 0.042, 0.030], 12), PALHA, "corda", presa="saia", max=200))
    # haori: manga só no braço esquerdo, o outro lado caído nas costas
    mask = ((B.arm > 0.10) & (B.hand < 0.15) & (B.side > 0)) | ((B.arm < 0.6) & (z > 1.78 * K) & (B.neck < 0.45) & ((B.verts[:, 1] > 0.02) | (B.verts[:, 0] > 0.10)))
    e1, w1, s1 = J["lowerarm01.L"], J["wrist.L"], J["upperarm01.L"]
    eixo = (w1 - s1) / np.linalg.norm(w1 - s1)

    def larga(p):
        p = np.array(p)
        t = np.clip((p - s1) @ eixo / np.linalg.norm(w1 - s1), 0, 1)
        return 0.045 + (0.085 * t**1.2 if (p - s1) @ eixo > 0 and p[0] > 0.2 else 0.0)

    hao = casca(mask, larga, "haori", 1, alisa=3)
    tira(hao, lambda p: p[0] < -0.02 - 0.9 * max(p[2] / K - 2.34, 0) and p[1] < 0.06 or (p[0] < -0.10 and p[2] / K > 2.30))
    barra(hao, 30)
    topo_ = pontos(hao)[:, 2].max()
    simula(hao, 0.13, lambda p: 1.0 if p[2] > topo_ - 0.07 or (p[2] / K < 1.86) or np.linalg.norm(np.array(p) - w1) < 0.10 or (p[1] < 0.02 and abs(p[0] - 0.11) < 0.03) else 0, 28, auto=False)
    afasta(hao, corpo(), 0.020)
    for loop in beiras(hao):
        if len(loop) > 30:
            line = loop.copy()
            for _ in range(8):
                line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
            out.append(veste(tubo(line, 0.013, 8, cap=False), CREME, "pano", max=1600))
    out.append(veste(espessa(divide(hao), 0.006), CARMIM, "pano", max=16000))
    out.append(aba((0.80, 0.86), 1.90, 1.10, 2.2, CARMIM, abre_=0.22, folga=0.070, corte=lambda p: p[2] / K < 1.12 + 0.10 * abs(math.sin(p[0] * 6))))
    out.append(aba((0.55, 0.62), 1.90, 1.18, 0.95, CARMIM, abre_=0.22, folga=0.070))
    # faixas: antebraço esquerdo, canelas e pés
    def faixa(parte, s, v0, v1, n, off, cor=CREME):
        for i in range(n):
            v = v0 + (v1 - v0) * i / (n - 1)
            w = (v1 - v0) / n * 0.95
            k = 0.022 * (1 if i % 2 else -1)
            c = [(-3.13, v - k * 0.4), (0, v + k), (3.13, v - k * 0.4), (3.13, v - k * 0.4 + w), (0, v + k + w), (-3.13, v - k * 0.4 + w)]
            out.append(veste(membro(parte, s, c, off=off + 0.003 * (i % 2), esp=0.007, bojo=0.003, borda=0)[0], cor, "pano", max=700))

    faixa("antebraco", 1, 0.06, 0.29, 7, 0.0)
    for s in (1, -1):
        faixa("canela", s, 0.36, 0.72, 9, 0.004)
        pe = Pe(s, 0.012, 0.094)
        alto = [(0, 0.20), (0.12, 0.26), (0.34, 0.26), (0.48, 0.185), (0.64, 0.125), (0.80, 0.090), (0.92, 0.078), (1, 0.050)]
        osso = f"foot.{tag(s)}"
        out.append(veste(pe.forma(alto, base=0.030), "#2a2630", "pano", presa=osso, max=1600))
        out.append(veste(pe.sola(0.002, 0.036, 1.16, 0.006, 0.006), PALHA, "corda", presa=osso))
        for a0, a1 in ((0.46, 0.54), (0.62, 0.70), (0.20, 0.30)):  # tiras da sandália
            out.append(veste(espessa(pe.forma([(t, h + 0.004) for t, h in alto], base=0.030, s0=a0, s1=a1, rows=6, off=0.006), 0.010), CARMIM, "corda", presa=osso, max=500))
    # faixa no pescoço, como a das canelas: voltas em torno do eixo do pescoço
    alvo_, base, topo = Alvo_corpo(), J["neck01"], J["head"]
    eixo = (topo - base) / np.linalg.norm(topo - base)
    lado_ = np.cross(eixo, [0, 1.0, 0])
    lado_ /= np.linalg.norm(lado_)
    tras = np.cross(lado_, eixo) * -1
    tras *= np.sign(tras[1])
    for k, dz in enumerate((-0.014, 0.018, 0.050, 0.078)):
        rumos, centros = [], []
        for a in np.linspace(0, 2 * math.pi, 72):
            rumos.append(lado_ * math.sin(a) - tras * math.cos(a))
            centros.append(base + eixo * (dz + 0.010 * math.sin(a + k * 1.9) - 0.016 * math.cos(a)))
        longe = np.array([0.12 if q is None else np.linalg.norm(q - c) for c, w in zip(centros, rumos) for q in [alvo_.raio(c, w)[0]]])
        # onde começa o ombro, a faixa entra por baixo dele em vez de subir por cima
        longe = np.minimum(longe, np.percentile(longe, 40) * 1.22)
        for _ in range(3):
            longe = (np.roll(longe, 1) + 2 * longe + np.roll(longe, -1)) / 4
        pts = [(c + w * d, w) for c, w, d in zip(centros, rumos, longe)]
        out.append(veste(folha([q + w * (0.012 + 0.002 * k) for q, w in pts], np.array([w for _, w in pts]), 0.024, 0.006, graus=60), "#e4e0d6", "pano", presa="neck01", max=900))
    # colar de contas grandes
    for i, a in enumerate(np.linspace(-math.pi, math.pi, 23, endpoint=False)):
        x, y = math.sin(a) * 0.170, 0.0 - math.cos(a) * 0.150
        zz = (2.565 - 0.115 * (0.5 + 0.5 * math.cos(a)) ** 1.3) * K
        hit = Alvo_corpo().tree.find_nearest(Vector((x, y, zz)))
        p = np.array(hit[0]) + np.array(hit[1]) * 0.030
        r = 0.034 if i != 11 else 0.034
        out.append(veste(tubo([p + [0, 0, d * r] for d in (-0.98, -0.7, 0, 0.7, 0.98)], [r * 0.15, r * 0.72, r, r * 0.72, r * 0.15], 12), "#2c2238" if i % 6 else COBRE, "esmalte" if i % 6 else "metal", presa="", max=130))
    out += manopla()
    return out


_ac = None


def Alvo_corpo():
    global _ac
    _ac = _ac or Alvo(corpo())
    return _ac


def manopla():
    """O punho direito é uma forja: três anéis, pistões e nós de ferro."""
    out = []
    t = "R"
    el, wr = J["lowerarm01.R"], J["wrist.R"]
    d = (wr - el) / np.linalg.norm(wr - el)
    comp = np.linalg.norm(wr - el)
    for f0, f1, r0, r1, cor, tp in ((0.10, 0.22, 0.098, 0.106, COBRE, "metal"), (0.22, 0.62, 0.104, 0.118, FERRO, "ferro"), (0.62, 0.74, 0.126, 0.126, COBRE, "metal"), (0.74, 0.98, 0.116, 0.098, FERRO, "ferro")):
        n = 9
        ts = np.linspace(f0, f1, n)
        r = np.interp(ts, (f0, f1), (r0, r1))
        r[0] *= 0.90
        r[-1] *= 0.90
        out.append(veste(tubo([el + d * comp * a for a in ts], r, 28), cor, tp, presa="lowerarm01.R", max=900))
    o = np.array([-1, -0.35, 0.3])
    o = o - d * (o @ d)
    o /= np.linalg.norm(o)
    q = np.cross(d, o)
    for k in range(6):  # pistões
        a = 2 * math.pi * k / 6
        w = o * math.cos(a) + q * math.sin(a)
        p0, p1 = el + d * comp * 0.24 + w * 0.112, el + d * comp * 0.66 + w * 0.128
        out.append(veste(tubo([p0, p0 + (p1 - p0) * 0.55, p0 + (p1 - p0) * 0.56, p1], [0.020, 0.020, 0.012, 0.012], 10), COBRE if k % 2 else "#8d95a3", "metal", presa="lowerarm01.R", max=160))
        for f in (0.12, 0.68):
            b = el + d * comp * f + w * (0.103 if f < 0.5 else 0.127)
            out.append(veste(tubo([b, b + w * 0.012, b + w * 0.018], [0.014, 0.013, 0.004], 8), "#c9a07a", "metal", presa="lowerarm01.R", max=60))
    # punho: bloco sobre o dorso e quatro nós quadrados
    knu = np.mean([J[f"finger{i}-1.{t}"] for i in (2, 3, 4, 5)], 0)
    fora = knu - B.palm[-1]
    way = (knu - wr) / np.linalg.norm(knu - wr)
    fora = fora - way * (fora @ way)
    fora /= np.linalg.norm(fora)
    lado = np.cross(way, fora)
    rot = np.stack([lado, fora, way], 1)
    out.append(veste(caixa((wr + knu) / 2 + fora * 0.034, (0.175, 0.056, 0.150), rot, 0.016), FERRO, "ferro", presa="wrist.R"))
    out.append(veste(caixa((wr + knu) / 2 + fora * 0.064, (0.095, 0.020, 0.090), rot, 0.008), COBRE, "metal", presa="wrist.R"))
    for i in (2, 3, 4, 5):
        a, b = J[f"finger{i}-1.{t}"], J[f"finger{i}-2.{t}"]
        m = (a + b) / 2
        w = (b - a) / np.linalg.norm(b - a)
        f = m - B.palm[-1]
        f = f - w * (f @ w)
        f /= np.linalg.norm(f)
        out.append(veste(caixa(m + f * 0.026, (0.046, 0.046, 0.078), np.stack([np.cross(w, f), f, w], 1), 0.009), FERRO, "ferro", presa=f"finger{i}-1.{t}"))
        out.append(veste(caixa(m + f * 0.052, (0.026, 0.014, 0.044), np.stack([np.cross(w, f), f, w], 1), 0.005), COBRE, "metal", presa=f"finger{i}-1.{t}"))
    out.append(veste(espessa(casca((B.hand > 0.3) & (B.side < 0), 0.008, "luva", 1), 0.006), "#2a2630", "couro", presa="mao", max=2600))
    return out
