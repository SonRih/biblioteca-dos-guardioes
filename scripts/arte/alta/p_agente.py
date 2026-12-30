"""Futurista — Íris Vektor, a Rastreadora.

Conceito: cartógrafa de zonas mortas; perdeu o braço numa delas e construiu outro. Entra, mapeia e sai.
Silhueta: cabelo de um lado só, gola alta torta, braço mecânico fino, perna branca comprida, drone nas costas.
Paleta: cerâmica branca, grafite, amarelo-sinal, pele escura. Domina: a gola e o braço de máquina.
"""

from arsenal import *  # noqa: F403
from pessoa import *  # noqa: F403

BRANCO, GRAFITE, PRETO, SINAL, ACO, VERDE = "#d9dde0", "#33383f", "#17191d", "#e8b21a", "#7d8792", "#3fd0b0"


def cabelos():
    """Curto e batido à direita dela; à esquerda, lâminas lisas que passam do queixo."""
    rnd = np.random.default_rng(5)
    g = lambda s: float(rnd.normal(0, s))  # noqa: E731
    out = []
    # risca à direita: tudo corre para a esquerda dela
    for az, el, comp, larg in ((-34, 50, 0.62, 0.050), (-30, 58, 0.66, 0.056), (-26, 66, 0.68, 0.058), (-24, 74, 0.66, 0.058), (-28, 82, 0.62, 0.058), (-60, 86, 0.60, 0.056), (-120, 84, 0.58, 0.056)):
        for k in range(2):
            path = guia(az + g(3) + k * 7, el + g(2), (1.0, -0.55 + (el - 50) * 0.022, 0.30), comp * (1 + g(0.05)), 0.80, 0.022 + 0.012 * k, 0.010, k)
            out.append(mecha(path, larg, 0.26, 0.0, 0.55, semente=rnd.uniform(0, 9)))
    # o lado comprido: cortina que emoldura o rosto
    for el, a0, a1, n, comp in ((52, 14, 150, 10, 0.60), (38, 40, 165, 10, 0.54), (24, 62, 180, 9, 0.44), (8, 84, 196, 8, 0.34)):
        for i in range(n):
            az = a0 + (a1 - a0) * i / (n - 1) + g(2.5)
            w = np.array([math.sin(math.radians(az)), -math.cos(math.radians(az)), 0])
            frente = np.clip((90 - az) / 60, 0, 1)
            out.append(mecha(guia(az, el + g(2), w * 0.5 + [0.10, -0.15 * frente, -0.7], comp * (1 + 0.28 * frente) * (1 + g(0.05)), 0.85, 0.016 + abs(g(0.008)), 0.008, i), 0.050 * (1 + g(0.12)), 0.26, g(0.1), 0.58, semente=rnd.uniform(0, 9)))
    # nuca, curta e em bico
    for el, a0, a1, n, comp in ((20, 185, 232, 6, 0.24), (4, 176, 226, 6, 0.20), (-10, 160, 220, 6, 0.16)):
        for i in range(n):
            az = a0 + (a1 - a0) * i / (n - 1) + g(3)
            w = np.array([math.sin(math.radians(az)), -math.cos(math.radians(az)), 0])
            out.append(mecha(guia(az, el, w * 0.3 + [0, 0.1, -1], comp, 0.6, 0.010), 0.040, 0.28, g(0.1), 0.5, semente=rnd.uniform(0, 9)))
    return penteado(out, "#2a2436", "#7a4f8e")


def painel(parte, s, c, off, cor=BRANCO, fio=None, **k):
    """Placa de cerâmica com borda fina escura e, se houver, um filete de cor."""
    p = membro(parte, s, c, off=off, esp=0.014, borda=0, fio=fio, **k)
    return [veste(p[0], cor, "ceramica")] + [veste(x, SINAL, "esmalte") for x in p[1:]]


def braco_maquina():
    """Da cabeça do ombro ao pulso esquerdo: ossos de aço, anéis e carenagem partida."""
    out = []
    a, b, c = J["upperarm01.L"], J["lowerarm01.L"], J["wrist.L"]

    def trecho(p0, p1, osso, raios, cor, tp, lados=20):
        ts = np.linspace(0, 1, len(raios))
        out.append(veste(tubo([p0 + (p1 - p0) * t for t in ts], raios, lados), cor, tp, presa=osso, max=700))

    def cruz(p0, p1, osso, f, off, r, cor, tp):
        d = (p1 - p0) / np.linalg.norm(p1 - p0)
        u = np.cross(d, [0, 0, 1.0])
        u /= np.linalg.norm(u)
        w = np.cross(d, u)
        for k in range(3):
            g_ = 2 * math.pi * k / 3 + 0.5
            o = u * math.cos(g_) + w * math.sin(g_)
            q0, q1 = p0 + (p1 - p0) * f[0] + o * off, p0 + (p1 - p0) * f[1] + o * off
            out.append(veste(tubo([q0, q0 + (q1 - q0) * 0.6, q0 + (q1 - q0) * 0.61, q1], [r, r, r * 0.6, r * 0.6], 8), cor, tp, presa=osso, max=120))

    for p0, p1, osso in ((a, b, "upperarm01.L"), (b, c, "lowerarm01.L")):
        trecho(p0, p1, osso, [0.030] * 4, ACO, "aco", 12)
        cruz(p0, p1, osso, (0.12, 0.86), 0.045, 0.013, "#a7afb8", "metal")
        for f in (0.10, 0.88):
            q = p0 + (p1 - p0) * f
            d = (p1 - p0) / np.linalg.norm(p1 - p0)
            out.append(veste(tubo([q - d * 0.020, q - d * 0.014, q + d * 0.014, q + d * 0.020], [0.056, 0.066, 0.066, 0.056], 22), GRAFITE, "fibra", presa=osso, max=260))
    for q, r, osso in ((a, 0.095, "upperarm01.L"), (b, 0.066, "lowerarm01.L"), (c, 0.050, "wrist.L")):  # juntas
        t = np.linspace(-1, 1, 11)
        out.append(veste(tubo([q + np.array([0, 1.0, 0]) * r * k for k in t], r * np.sqrt(np.maximum(1 - t**2, 0.0004)), 20), PRETO, "borracha", presa=osso, max=500))
        for s in (-1, 1):
            out.append(veste(tubo([q + np.array([0, s, 0]) * (r * k) for k in (0.80, 0.98, 1.06, 1.08)], [r * 0.62, r * 0.60, r * 0.42, r * 0.05], 18), SINAL if r > 0.06 else ACO, "ceramica" if r > 0.06 else "aco", presa=osso, max=240))
    # carenagem aberta
    m = lambda parte, cc, off, **k: out.extend(painel(parte, 1, cc, off, **k))  # noqa: E731
    m("braco", espelha([(0.0, 0.075), (0.9, 0.095), (1.25, 0.16), (0.9, 0.245), (0.0, 0.265)]), 0.022, bojo=0.012, fio=[[(0.35, 0.10), (0.35, 0.24)]])
    m("antebraco", espelha([(0.0, 0.035), (0.8, 0.055), (1.35, 0.10), (1.15, 0.24), (0.5, 0.275), (0.0, 0.265)]), 0.024, bojo=0.014, fio=[[(-0.45, 0.07), (-0.60, 0.13), (-0.45, 0.24)]])
    m("antebraco", espelha([(0.0, 0.08), (0.62, 0.10), (0.50, 0.22), (0.0, 0.24)]), 0.020, cor=GRAFITE, bojo=0.008, giro=math.pi)
    # mão: falanges de aço e dorso branco
    t = "L"
    wr = c
    knu = np.mean([J[f"finger{i}-1.{t}"] for i in (2, 3, 4, 5)], 0)
    way = (knu - wr) / np.linalg.norm(knu - wr)
    fora = knu - B.palm[1]
    fora = fora - way * (fora @ way)
    fora /= np.linalg.norm(fora)
    rot = np.stack([np.cross(way, fora), fora, way], 1)
    out.append(veste(caixa((wr + knu) / 2 + fora * 0.004, (0.088, 0.040, 0.105), rot, 0.012), GRAFITE, "fibra", presa="wrist.L"))
    out.append(veste(caixa((wr + knu) / 2 + fora * 0.028, (0.076, 0.016, 0.080), rot, 0.007), BRANCO, "ceramica", presa="wrist.L"))
    for i in range(1, 6):
        for seg in (1, 2, 3):
            p0 = J[f"finger{i}-{seg}.{t}"]
            p1 = J[f"finger{i}-{seg + 1}.{t}"] if seg < 3 else B.end[f"finger{i}-3.{t}"]
            dono = f"finger{i}-{seg}.{t}"
            r = 0.0165 - 0.002 * seg + (0.003 if i == 1 else 0)
            out.append(veste(tubo([p0 + (p1 - p0) * k for k in (0.06, 0.16, 0.84, 0.96)], [r * 0.75, r, r * 0.92, r * 0.6], 10), GRAFITE if seg != 2 else BRANCO, "fibra" if seg != 2 else "ceramica", presa=dono, max=130))
            out.append(veste(tubo([p0 + fora * k for k in (-0.012, 0.012)], 0.012, 8), ACO, "aco", presa=dono, max=60))
    return out


def carabina():
    """Compacta, com cano curto quadrado, carregador translúcido e coronha recolhida."""
    k = [J[f"finger{f}-2.R"] for f in (2, 5)]
    up = k[0] - k[1]
    up /= np.linalg.norm(up)
    at = B.palm[-1]
    fr = J["finger3-2.R"] - J["wrist.R"]
    fr = fr - up * (fr @ up)
    fr /= np.linalg.norm(fr)
    sd = np.cross(fr, up)
    rot = np.stack([sd, fr, up], 1)
    P = lambda x, y, z: at + sd * x + fr * y + up * z  # noqa: E731
    out = []

    def bl(c, s, cor, tp, ch=0.006, giro=0.0):
        r = rot @ np.array(Matrix.Rotation(giro, 3, "X"))
        out.append(veste(caixa(P(*c), s, r, ch), cor, tp, presa="wrist.R"))

    bl((0, -0.005, -0.03), (0.040, 0.058, 0.17), PRETO, "borracha", 0.012, 0.18)  # punho
    bl((0, 0.10, 0.105), (0.062, 0.46, 0.092), GRAFITE, "fibra", 0.012)  # corpo
    bl((0, 0.15, 0.158), (0.054, 0.40, 0.030), BRANCO, "ceramica", 0.010)  # tampa
    bl((0.034, 0.10, 0.112), (0.010, 0.27, 0.050), BRANCO, "ceramica", 0.004)
    bl((-0.034, 0.10, 0.112), (0.010, 0.27, 0.050), BRANCO, "ceramica", 0.004)
    bl((0.040, 0.165, 0.112), (0.004, 0.090, 0.012), SINAL, "esmalte", 0.0015)
    bl((-0.040, 0.165, 0.112), (0.004, 0.090, 0.012), SINAL, "esmalte", 0.0015)
    bl((0, 0.39, 0.112), (0.052, 0.20, 0.064), PRETO, "fibra", 0.010)  # guarda-mão
    for i in range(5):
        bl((0, 0.33 + i * 0.030, 0.112), (0.058, 0.012, 0.070), GRAFITE, "ceramica", 0.003)
    bl((0, 0.545, 0.118), (0.036, 0.14, 0.036), ACO, "aco", 0.007)  # cano
    bl((0, 0.630, 0.118), (0.054, 0.060, 0.054), PRETO, "aco", 0.010)
    bl((0, 0.632, 0.118), (0.058, 0.014, 0.058), SINAL, "esmalte", 0.004)
    bl((0, 0.155, 0.010), (0.040, 0.075, 0.150), "#4a5058", "ceramica", 0.010, -0.16)  # carregador
    bl((0, 0.162, -0.012), (0.043, 0.050, 0.070), SINAL, "esmalte", 0.006, -0.16)
    bl((0, 0.052, 0.020), (0.012, 0.075, 0.010), PRETO, "aco", 0.003)
    bl((0, -0.20, 0.112), (0.034, 0.17, 0.030), ACO, "aco", 0.007)  # coronha
    bl((0, -0.30, 0.085), (0.044, 0.050, 0.130), GRAFITE, "borracha", 0.012)
    bl((0, 0.115, 0.205), (0.050, 0.120, 0.052), GRAFITE, "ceramica", 0.012)  # mira
    bl((0, 0.178, 0.206), (0.038, 0.008, 0.038), VERDE, "luz", 0.004)
    out[-1]["brilho"] = 0.35
    bl((0, 0.115, 0.178), (0.030, 0.060, 0.020), ACO, "aco", 0.004)
    return out


def drone():
    """Mochila de voo: dois propulsores e o olho do mapeador."""
    m = molde("tronco")
    q, n = m.raio((0, 1.5, 2.26 * K), (0, -1, 0))
    c = q + n * 0.075
    out = []
    pb = lambda *a, **k: out.append(veste(caixa(*a[:-2], **k), a[-2], a[-1], presa="spine01"))  # noqa: E731
    pb(c, (0.26, 0.10, 0.34), GRAFITE, "fibra", chanfro=0.026)
    pb(c + [0, 0.045, 0.02], (0.20, 0.050, 0.25), BRANCO, "ceramica", chanfro=0.020)
    pb(c + [0, 0.072, 0.075], (0.13, 0.020, 0.030), SINAL, "esmalte", chanfro=0.005)
    out.append(veste(tubo([c + [0, d, -0.035] for d in (0.060, 0.078, 0.088, 0.090)], [0.050, 0.048, 0.034, 0.030], 24), PRETO, "aco", presa="spine01"))
    out.append(veste(tubo([c + [0, d, -0.035] for d in (0.086, 0.094, 0.098)], [0.028, 0.022, 0.003], 20), VERDE, "luz", presa="spine01", brilho=0.5))
    for s in (1, -1):
        e = c + np.array([s * 0.185, 0.020, 0.02])
        d = np.array([s * 0.16, 0.10, -1.0])
        d /= np.linalg.norm(d)
        out.append(veste(tubo([e - d * k for k in (0.17, 0.15, 0.02, -0.12, -0.16, -0.155)], [0.030, 0.052, 0.062, 0.054, 0.044, 0.030], 22), BRANCO, "ceramica", presa="spine01", max=700))
        out.append(veste(tubo([e - d * k for k in (0.045, 0.04, 0.005, 0.0)], [0.060, 0.067, 0.067, 0.060], 22), GRAFITE, "fibra", presa="spine01", max=300))
        out.append(veste(tubo([e + d * k for k in (0.15, 0.20, 0.205)], [0.040, 0.034, 0.026], 18), PRETO, "aco", presa="spine01", max=200))
        out.append(veste(folha(curva([e - d * 0.10 + [s * 0.05, 0.02, 0], e + [s * 0.15, 0.09, 0.06], e - d * 0.10 + [s * 0.27, 0.14, 0.20]], 14), [0.2 * s, 1, 0.1], 0.050 * (1 - np.linspace(0, 1, 14)) ** 0.6 + 0.004, 0.008), BRANCO, "ceramica", presa="spine01"))
        out.append(veste(caixa(c + [s * 0.125, 0.0, 0.03], (0.10, 0.045, 0.07), chanfro=0.010), ACO, "aco", presa="spine01"))
    return out


def monta():
    L = linear_
    z = B.verts[:, 2]
    ve = (B.neck > 0.30) & (z > 2.36 * K)

    def rosto(p, rgb, mix):
        for s in (1, -1):  # delineado quente e luz na maçã
            e = OLHO[s]
            rgb = mix(rgb, np.clip(mancha(p, e[:3] + [s * 0.012, -0.03, 0.018], (e[3] * 1.8, 0.07, e[3] * 0.95), 0.9), 0, 0.7), L("#4a1f1c"))
            rgb = mix(rgb, mancha(p, e[:3] + [s * 0.045, -0.01, -0.052], (0.045, 0.10, 0.022), 0.45), L("#d08a63"))
        # marcas de calibração na face esquerda dela
        for k in range(3):
            x, y = 0.074 + k * 0.016, OLHO[1][2] - 0.082 + k * 0.004
            rgb = mix(rgb, (np.abs(p[:, 0] - x) < 0.0055) * (np.abs(p[:, 2] - y) < 0.013) * (p[:, 1] < CENTRO[1]) * 0.95, L("#e8b21a"))
        batido = np.clip((np.arctan2(p[:, 2] - CENTRO[2], np.hypot(p[:, 0], p[:, 1] - CENTRO[1])) - 0.05) / 0.10, 0, 1) * (p[:, 0] < -0.10) * (p[:, 1] > CENTRO[1] - 0.10)
        return mix(rgb, batido * 0.75, L("#1d1826"))

    out = [pele(ve, L("#8d5638"), (L("#8a3a38"), 0.85), blush=0.40, extra=rosto, olheira=0.3)]
    out += olhos("#3fae8c", tamanho=0.53) + cilios("#0f0b10", 1.45) + sobrancelhas("#241c28", 0.0125, dentro=0.0, fora=0.012, alto=0.05) + boca()
    out.append(couro(lambda a: float(np.interp(a if a > 0 else a + 360, (0, 45, 66, 80, 100, 130, 180, 240, 268, 282, 300, 320, 360), (48, 44, 30, 6, 6, -14, -28, -12, 4, 8, 30, 42, 48))), "#2a2436", 0.004))
    out.append(cabelos())
    # malha técnica da nuca aos pés, com recortes escuros
    out.append(veste(casca((B.neck < 0.80) & (B.foot < 0.4) & ~((B.arm > 0.35) & (B.side > 0)) & (B.hand < 0.5), 0.008, "malha", 1), GRAFITE, "fibra", max=16000))
    for s in (1, -1):
        for cc in ([(1.05, 0.02), (1.75, 0.02), (1.60, 0.52), (1.20, 0.52)],):
            out.append(veste(membro("coxa", s, cc, off=0.004, esp=0.004, bojo=0, borda=0, giro=0.5 * s)[0], PRETO, "borracha"))
    # peitoral em três peças, com vão técnico no meio
    for s in (1, -1):
        c = [(s * 0.09, 2.36), (s * 0.30, 2.405), (s * 0.80, 2.42), (s * 1.12, 2.32), (s * 1.25, 2.20), (s * 1.02, 2.105), (s * 0.55, 2.085), (s * 0.16, 2.135)]
        p = tronco(c, off=0.018, esp=0.016, bojo=0.016, borda=0, fio=[[(s * 0.30, 2.36), (s * 0.55, 2.30), (s * 1.0, 2.29)]])
        out += [veste(p[0], BRANCO, "ceramica"), veste(p[1], SINAL, "esmalte")]
        p = tronco([(s * 0.40, 2.055), (s * 1.10, 2.075), (s * 1.42, 2.02), (s * 1.30, 1.88), (s * 0.95, 1.86), (s * 0.52, 1.95)], off=0.012, esp=0.012, bojo=0.008, borda=0)
        out.append(veste(p[0], BRANCO if s > 0 else GRAFITE, "ceramica"))
    for i in range(5):  # coluna de segmentos na barriga
        v = 2.055 - i * 0.050
        out.append(veste(tronco(espelha([(0.0, v + 0.008), (0.20, v + 0.018), (0.24, v - 0.018), (0.0, v - 0.030)]), off=0.012, esp=0.010, bojo=0.006, borda=0)[0], PRETO, "borracha"))
    p = tronco(espelha([(0.0, 2.33), (0.10, 2.29), (0.08, 2.19), (0.0, 2.15)]), off=0.034, esp=0.012, bojo=0.010, borda=0)
    out.append(veste(p[0], VERDE, "luz", brilho=0.30))
    out.append(veste(tronco(espelha([(0.0, 2.10), (0.9, 2.14), (1.35, 2.02), (0.9, 1.90), (0.0, 1.86)]), False, 0.014, 0.012, 0.008, borda=0)[0], BRANCO, "ceramica"))
    # jaqueta curta: só ombros, costas e uma manga; gola alta torta
    mask = ((B.arm > 0.10) & (B.hand < 0.25) & (B.side < 0)) | ((B.arm < 0.62) & (z > 2.10 * K) & (B.neck < 0.40) & ((B.verts[:, 1] > -0.02) | (np.abs(B.verts[:, 0]) > 0.17)))
    jac = casca(mask, 0.042, "jaqueta", 1, alisa=4)
    tira(jac, lambda p: (p[1] < 0.0 and abs(p[0]) < 0.165) or p[0] > 0.235 - 0.25 * max(2.36 - p[2] / K, 0) or (p[0] > 0.10 and p[1] < 0.03 and p[2] / K < 2.40))
    barra(jac, 40)
    w1 = J["wrist.R"]
    topo_, baixo_ = pontos(jac)[:, 2].max(), 2.10 * K
    simula(jac, 0.13, lambda p: 1.0 if p[2] > topo_ - 0.06 or (abs(p[0]) < 0.30 and p[2] < baixo_ + 0.05) or np.linalg.norm(np.array(p) - w1) < 0.12 or (p[1] < 0.02 and abs(p[0]) < 0.19) or (p[0] > 0.26) else 0, 28, auto=False)
    afasta(jac, corpo(), 0.026)
    for q in beiras(jac):
        if len(q) > 24:
            line = q.copy()
            for _ in range(10):
                line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
            out.append(veste(tubo(line, 0.012, 8, cap=False), PRETO, "borracha", max=1500))
    out.append(veste(divide(jac), SINAL, "nylon", max=14000))
    alvo = Alvo(jac)
    a, b = J["upperarm01.R"], J["lowerarm01.R"]
    for v0, h, cor in ((0.12, 0.050, PRETO), (0.185, 0.014, PRETO)):
        out.append(veste(placa(alvo, volta(a, b, frente=(-1, 0, 0.3), longe=0.28), [(-2.2, v0), (2.2, v0), (2.2, v0 + h), (-2.2, v0 + h)], 0.006, 0.006, escala=(0.10, 1), passo=0.012, alisa=3)[0], cor, "nylon"))

    class Gola:
        def raio(self, at, way):
            zz = at[2]
            r = 0.128 + 0.30 * max(zz - 2.44 * K, 0)
            n_ = -np.asarray(way, float)
            return np.array([0, 0.010, zz]) + n_ * r * np.array([1.0, 0.95, 1]), n_

    cast = volta((0, 0.010, 2.40 * K), (0, 0.010, 2.80 * K), frente=(0, 1, 0), longe=0.5)
    g_ = [(-2.35, 0.03), (-2.55, 0.16), (-2.05, 0.300), (-1.1, 0.285), (0.0, 0.235), (1.1, 0.185), (2.0, 0.150), (2.35, 0.085), (2.2, 0.02), (1.1, 0.045), (0.0, 0.065), (-1.1, 0.045)]
    p = placa(Gola(), cast, [(u, v * K) for u, v in g_], 0.0, 0.020, 0.0, None, 0.007, passo=0.012, escala=(0.15, 1), alisa=0)
    out += [veste(p[0], SINAL, "nylon", presa="spine01"), veste(p[1], PRETO, "borracha", presa="spine01")]
    p = placa(Gola(), cast, [(-2.20, 0.075 * K), (-2.30, 0.150 * K), (-1.95, 0.235 * K), (-1.35, 0.235 * K), (-1.45, 0.085 * K)], 0.012, 0.012, 0.006, None, 0, passo=0.011, escala=(0.15, 1), alisa=0)
    out.append(veste(p[0], BRANCO, "ceramica", presa="spine01"))
    # monóculo: aro fino e lente diante do olho direito dela
    e = OLHO[-1]
    c = e[:3] + np.array([-0.008, -e[3] - 0.040, 0.0])
    hexa = [(math.cos(t) * 0.058, math.sin(t) * 0.044) for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)]
    line = np.array([c + [x, 0.004 * abs(x) / 0.05, y] for x, y in hexa + hexa[:1]])
    out.append(veste(tubo(np.concatenate([np.linspace(line[i], line[i + 1], 5)[:-1] for i in range(6)] + [line[-1:]]), 0.0042, 6, cap=False), BRANCO, "ceramica", presa="head"))
    tem, nt = cranio(-88, -2)
    out.append(veste(tubo(curva([line[3], line[3] + [-0.040, 0.030, 0.004], tem + nt * 0.018], 16), 0.0055, 7), BRANCO, "ceramica", presa="head"))
    out.append(veste(caixa(tem + nt * 0.016, (0.020, 0.075, 0.046), chanfro=0.007), GRAFITE, "ceramica", presa="head"))
    out.append(veste(caixa(tem + nt * 0.028, (0.006, 0.030, 0.010), chanfro=0.002), VERDE, "luz", presa="head", brilho=0.5))
    # cinto de módulos
    quad = casca((B.arm < 0.3) & (z > 1.45 * K) & (z < 2.02 * K), 0.016, "quadril", 1, alisa=8)
    alvo = Alvo(quad)
    bpy.data.objects.remove(quad)
    cast = volta((0, 0, 1.5 * K), (0, 0, 2.0 * K), frente=(0, -1, 0))
    out.append(veste(placa(alvo, cast, [(-3.13, 0.255 * K), (0, 0.235 * K), (3.13, 0.255 * K), (3.13, 0.305 * K), (0, 0.285 * K), (-3.13, 0.305 * K)], 0.012, 0.012, 0.002, escala=(0.21, 1), passo=0.013, alisa=4)[0], PRETO, "nylon"))
    for u, w, h, cor in ((0.0, 0.085, 0.056, BRANCO), (0.62, 0.075, 0.080, GRAFITE), (1.05, 0.070, 0.080, GRAFITE), (-0.65, 0.060, 0.070, BRANCO), (-1.70, 0.095, 0.110, GRAFITE), (1.75, 0.080, 0.100, BRANCO), (2.7, 0.10, 0.08, GRAFITE)):
        q, n = alvo.raio(*cast(u, 0.262 * K))
        rot = np.stack([np.cross(n, [0, 0, 1]), n, [0, 0, 1.0]], 1)
        out.append(veste(caixa(q + n * 0.040, (w, 0.042, h), rot, 0.010), cor, "ceramica" if cor == BRANCO else "nylon", presa="aba"))
        out.append(veste(caixa(q + n * 0.064, (w * 0.5, 0.006, 0.010), rot, 0.002), SINAL, "esmalte", presa="aba"))
    # pernas: esquerda carenada inteira, direita com coldre
    out += painel("coxa", 1, espelha([(0.0, 0.10), (0.75, 0.13), (1.15, 0.24), (1.00, 0.50), (0.55, 0.62), (0.0, 0.64)]), 0.016, bojo=0.014, giro=0.45, fio=[[(0.30, 0.16), (0.55, 0.30), (0.40, 0.55)]])
    out += painel("coxa", -1, espelha([(0.0, 0.44), (0.80, 0.46), (1.05, 0.54), (0.60, 0.68), (0.0, 0.70)]), 0.016, bojo=0.010, giro=-0.2)
    for v in (0.20, 0.33):
        out.append(veste(membro("coxa", -1, [(-3.13, v), (3.13, v), (3.13, v + 0.030), (-3.13, v + 0.030)], off=0.010, esp=0.008, bojo=0, borda=0)[0], PRETO, "nylon"))
    a, b = J["upperleg01.R"], J["lowerleg01.R"]
    q = a + (b - a) * 0.34 + np.array([-0.155, 0.0, 0])
    out.append(veste(caixa(q, (0.050, 0.105, 0.24), chanfro=0.014), GRAFITE, "ceramica", presa="upperleg01.R"))
    out.append(veste(caixa(q + [-0.030, 0, 0.04], (0.010, 0.060, 0.10), chanfro=0.004), SINAL, "esmalte", presa="upperleg01.R"))
    for s in (1, -1):
        out += joelho(s, [(-0.70, -0.70), (0.0, -0.95), (0.70, -0.70), (0.90, 0.10), (0.50, 0.80), (0.0, 0.95), (-0.50, 0.80), (-0.90, 0.10)], BRANCO, "ceramica", GRAFITE, raio=0.085, frente=0.010)
        out += painel("canela", s, espelha([(0.0, 0.10), (0.75, 0.13), (1.35, 0.20), (1.55, 0.36), (1.05, 0.62), (0.0, 0.70)]), 0.020, bojo=0.014, crista=lambda u, v: 0.012 * math.exp(-((u / 0.16) ** 2)), fio=[[(0.45, 0.17), (0.80, 0.32), (0.50, 0.60)]] if s > 0 else None)
        out += painel("canela", s, espelha([(0.0, 0.12), (0.9, 0.15), (1.1, 0.34), (0.7, 0.52), (0.0, 0.55)]), 0.016, cor=GRAFITE, bojo=0.012, giro=math.pi)
        # bota: cunha branca com sola partida
        pe = Pe(s, 0.018, 0.096)
        alto = [(0, 0.24), (0.12, 0.30), (0.34, 0.30), (0.46, 0.235), (0.62, 0.165), (0.78, 0.122), (0.90, 0.104), (0.97, 0.080), (1, 0.055)]
        osso = f"foot.{tag(s)}"
        out.append(veste(pe.forma(alto, base=0.050), GRAFITE, "fibra", presa=osso, max=1800))
        for a0, a1, t0, t1, cor in ((0.72, 1.0, 0.0, 1.0, BRANCO), (0.0, 0.24, 0.0, 1.0, BRANCO), (0.40, 0.66, 0.22, 0.78, BRANCO), (0.28, 0.70, 0.0, 0.20, PRETO), (0.28, 0.70, 0.80, 1.0, PRETO)):
            out.append(veste(espessa(pe.forma(alto, base=0.050, s0=a0, s1=a1, t0=t0, t1=t1, rows=12, cols=20, off=0.006), 0.011), cor, "ceramica" if cor == BRANCO else "borracha", presa=osso, max=700))
        out.append(veste(pe.sola(0.004, 0.036, 1.08, 0.018, 0.007, dentes=1), PRETO, "borracha", presa=osso))
        out.append(veste(pe.sola(0.034, 0.066, 1.12, 0.016, 0.008), BRANCO, "ceramica", presa=osso))
        out.append(veste(pe.sola(0.046, 0.054, 1.135, 0.016, 0.002), SINAL, "esmalte", presa=osso))
    out.append(veste(espessa(casca((B.hand > 0.30) & (B.side < 0), 0.005, "luva", 1), 0.004), PRETO, "borracha", presa="mao", max=2600))
    out += painel("antebraco", -1, espelha([(0.0, 0.10), (0.8, 0.12), (1.0, 0.20), (0.6, 0.27), (0.0, 0.29)]), 0.056, bojo=0.010)
    out += braco_maquina() + carabina() + drone()
    return out
