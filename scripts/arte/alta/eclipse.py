"""Visual lendário, Arauto do Eclipse: obsidiana lascada, brasa correndo pelas fendas, capa em farrapos e o sol negro às costas."""

from arsenal import *  # noqa: F403

OBS, GRAFITE, BRASA, OURO, SANGUE, PRETO = "#4a4760", "#625d7c", "#ff5a1c", "#c08a42", "#6a1420", "#211e2a"
CABELO = ("#4d465f", "#d8573a")
OLHOS = "#ff7a2a"
ROSTO = ("olhos-acesos", "sobrancelha-brava", "boca-seria")
FOGO = 1.0


def par(partes, cor=OBS, tipo="obsidiana", fio=BRASA, presa=None, aceso=False, **mais):
    """A placa e os fios dela: a borda em ouro velho, os veios em brasa."""
    k = {"presa": presa} if presa else {}
    out = [veste(partes[0], cor, tipo, **k, **mais)]
    for i, x in enumerate(partes[1:]):
        if i == 0 and x.name.startswith("borda") and not aceso:
            out.append(veste(x, OURO, "metal", **k))
        else:
            out.append(veste(x, fio, "luz", brilho=FOGO, **k))
    return out


def espinho(base, ponta, r, curva_=(0, 0, 0), cor=OBS, presa=""):
    base, ponta = np.array(base, float), np.array(ponta, float)
    ts = np.linspace(0, 1, 16)
    path = base + (ponta - base) * ts[:, None] + np.array(curva_) * (ts * (1 - ts))[:, None] * 4
    return veste(tubo(path, r * (1 - ts) ** 0.8 + 0.0008, 7), cor, "obsidiana", presa=presa)


def monta():
    out = [malha_justa(PRETO, "couro", 0.016)]
    # panos rasgados da cintura
    farrapo = lambda z, k, s: lambda p: p[2] < z + 0.22 * abs(((math.atan2(p[0], -p[1]) * k + s) % 1) - 0.5) * 2 + 0.05 * noise.noise(Vector((p[0] * 14, s, 0)))  # noqa: E731
    out.append(aba((0.34, 0.38), 1.84, 0.92, 0.0, SANGUE, corte=lambda p: p[2] < 0.96 + 1.3 * abs(p[0])))
    for s in (1, -1):
        out.append(aba((0.70, 0.78), 1.82, 0.62, s * 1.80, PRETO, abre_=0.20, corte=farrapo(0.62, 2.1, 0.3 * s)))
    out.append(aba((0.60, 0.72), 1.80, 0.50, math.pi, PRETO, abre_=0.24, corte=farrapo(0.50, 2.6, 0.1)))
    # couraça partida ao meio pela fenda acesa
    quilha = lambda u, v: 0.034 * math.exp(-((u / 0.16) ** 2)) * np.clip((v - 1.88) / 0.25, 0.3, 1) + 0.012 * math.exp(-(((abs(u) - 0.62) / 0.22) ** 2)) * np.clip((v - 2.15) / 0.1, 0, 1)  # noqa: E731
    peito = espelha([(0.0, 2.44), (0.20, 2.50), (0.52, 2.575), (0.92, 2.555), (1.10, 2.44), (1.26, 2.33), (1.42, 2.23), (1.30, 2.10), (0.86, 2.05), (0.44, 1.955), (0.0, 1.90)])
    veios = [[(0.0, 2.40), (0.03, 2.28), (-0.03, 2.20), (0.02, 2.10), (0.0, 1.95)]]
    for s in (1, -1):
        veios += [[(s * 0.03, 2.27), (s * 0.28, 2.33), (s * 0.42, 2.44), (s * 0.70, 2.50)], [(s * 0.02, 2.19), (s * 0.36, 2.20), (s * 0.62, 2.13), (s * 1.02, 2.19)], [(s * 0.34, 2.20), (s * 0.44, 2.10), (s * 0.40, 2.02)], [(s * 0.62, 2.40), (s * 0.80, 2.32), (s * 1.0, 2.30)]]
    a = tronco(peito, off=0.032, esp=0.020, bojo=0.022, crista=quilha, borda=0.0075, fio=veios)
    out += par(a, max=9000)
    for i, z in enumerate((1.985, 1.920, 1.855)):
        c = espelha([(0.0, z + 0.03), (0.6, z + 0.05), (1.34, z + 0.085), (1.42, z + 0.005), (0.7, z - 0.025), (0.0, z - 0.06)])
        out += par(tronco(c, off=0.026 - i * 0.003, esp=0.013, bojo=0.010, borda=0.004, crista=lambda u, v: 0.014 * math.exp(-((u / 0.14) ** 2))), GRAFITE, presa=None)
    costa = espelha([(0.0, 2.52), (0.55, 2.57), (0.90, 2.46), (1.30, 2.24), (1.46, 2.06), (0.80, 1.92), (0.0, 1.84)])
    fundo = tronco(costa, False, 0.028, 0.018, 0.014, borda=0.007)
    out += par(fundo, max=5000)
    # gorjal alto, aberto na frente
    cast = volta((0, 0.0, 2.45), (0, 0.0, 2.80), frente=(0, 1, 0), longe=0.5)
    class Gola:  # noqa: E306
        def raio(self, at, way):
            z = at[2]
            r = 0.150 + 0.34 * max(z - 2.50, 0)
            c = np.array([0, -0.015, z])
            n = -np.asarray(way, float)
            return c + n * r, n
    g = espelha([(0.0, 0.235), (0.45, 0.215), (1.10, 0.265), (1.55, 0.215), (2.15, 0.235), (2.50, 0.150), (2.62, 0.045), (1.4, 0.02), (0.0, 0.05)])
    p = placa(Gola(), cast, g, 0.0, 0.012, 0.0, None, 0.0065, passo=0.012, escala=(0.17, 1), alisa=0, fio=[[(1.25, 0.05), (1.32, 0.13), (1.12, 0.24)], [(-1.25, 0.05), (-1.32, 0.13), (-1.12, 0.24)]])
    out += par(p, presa="spine01")
    # ombreiras: quatro lâminas pontudas e espinhos que sobem
    for s in (1, -1):
        k = 1.0 if s > 0 else 0.90
        lam = [
            ([(-0.62, 0.72), (0.62, 0.72), (0.50, 1.18), (0.0, 1.62), (-0.50, 1.18)], 0.008, 0.008),
            ([(-0.86, 0.36), (0.86, 0.36), (0.74, 0.86), (0.0, 1.26), (-0.74, 0.86)], 0.024, 0.012),
            ([(-1.02, -0.02), (1.02, -0.02), (0.92, 0.50), (0.0, 0.90), (-0.92, 0.50)], 0.042, 0.016),
            ([(-0.86, -0.86), (0.0, -1.12), (0.86, -0.86), (1.16, -0.20), (1.04, 0.16), (0.0, 0.52), (-1.04, 0.16), (-1.16, -0.20)], 0.060, 0.036),
        ]
        ps = ombreira(s, lam, OBS, "obsidiana", OURO, raio=0.172 * k, sobe=0.0, borda=0.0065)
        out += ps
        j = J[f"upperarm01.{tag(s)}"]
        osso = f"ombro.{tag(s)}"
        for (dx, dy, dz), (px, py, pz), r in (((0.10, -0.02, 0.16), (0.30, 0.02, 0.48), 0.034), ((0.15, 0.06, 0.10), (0.42, 0.16, 0.32), 0.028), ((0.04, 0.06, 0.18), (0.14, 0.18, 0.42), 0.026)):
            out.append(espinho(j + np.array([s * dx, dy, dz]) * k, j + np.array([s * px, py, pz]) * k, r, (s * 0.05, 0, -0.03), presa=osso))
        e = Esfera(j + np.array([0, 0.008, 0]), (0.172 * k,) * 3, (s * 0.62, -0.10, 0.78))
        for path in ([(-0.75, -0.35), (-0.45, -0.15), (-0.5, 0.05), (-0.2, 0.25)], [(0.7, -0.3), (0.4, -0.1), (0.45, 0.1), (0.15, 0.3)]):
            line = np.array([(lambda q: q[0] + q[1] * 0.092)(e.raio(e.projeta(*uv)[0], 0)) for uv in curva(path, 18)])
            out.append(veste(tubo(line, np.sin(np.linspace(0.3, 2.9, 18)) * 0.007, 6), BRASA, "luz", presa=osso, brilho=FOGO))
    # cinto e escarcelas em ponta
    quad = casca((B.arm < 0.3) & (B.verts[:, 2] > 1.5) & (B.verts[:, 2] < 2.05), 0.044, "quadril", 1, alisa=14)
    alvo = Alvo(quad)
    bpy.data.objects.remove(quad)
    cast = volta((0, 0, 1.6), (0, 0, 2.0), frente=(0, -1, 0))
    out.append(veste(placa(alvo, cast, [(-3.13, 0.175), (3.13, 0.175), (3.13, 0.235), (-3.13, 0.235)], 0.022, 0.016, 0.004, escala=(0.24, 1), passo=0.014, alisa=8)[0], GRAFITE, "couro"))
    f = placa(alvo, cast, [(0, 0.29), (0.20, 0.235), (0.26, 0.19), (0.12, 0.13), (0, 0.06), (-0.12, 0.13), (-0.26, 0.19), (-0.20, 0.235)], 0.044, 0.020, 0.020, None, 0.006, escala=(0.24, 1), passo=0.009, alisa=2)
    out += par(f, presa="root")
    q, n = alvo.raio(*cast(0, 0.19))
    out.append(veste(tubo([q + n * d for d in (0.070, 0.074, 0.084, 0.088)], [0.012, 0.024, 0.020, 0.008], 6), BRASA, "luz", presa="root", brilho=FOGO))
    for s in (1, -1):
        for giro, z, w in ((0.15, 0.0, 0.66), (1.25 * s, 0.02, 0.60)):
            for i in range(3):
                v = 0.06 + z + i * 0.105
                c = [(-w, v), (w, v), (w * 0.92, v + 0.11), (0.0, v + 0.21), (-w * 0.92, v + 0.11)]
                out += par(membro("coxa", s, c, off=0.080 - i * 0.010, esp=0.012, bojo=0.012, giro=giro, borda=0.0045, crista=lambda u, vv: 0.010 * math.exp(-((u / 0.16) ** 2))), OBS if i % 2 == 0 else GRAFITE, presa="aba")
        # coxote
        c = espelha([(0.0, 0.40), (0.80, 0.42), (1.25, 0.48), (1.05, 0.68), (0.0, 0.73)])
        out += par(membro("coxa", s, c, off=0.024, bojo=0.014, borda=0.005, fio=[[(0.1, 0.46), (0.35, 0.55), (0.2, 0.66)]]), GRAFITE)
        # braço, braçal com lâminas e manopla em garra
        c = espelha([(0.0, 0.17), (1.1, 0.19), (1.4, 0.25), (1.1, 0.32), (0.0, 0.36)])
        out += par(membro("braco", s, c, off=0.018, bojo=0.012, borda=0.0045), GRAFITE)
        c = espelha([(0.0, -0.035), (0.75, 0.02), (1.55, 0.10), (1.75, 0.26), (0.9, 0.30), (0.0, 0.325)])
        out += par(membro("antebraco", s, c, off=0.022, bojo=0.018, borda=0.0055, crista=lambda u, v: 0.018 * math.exp(-((u / 0.20) ** 2)), fio=[[(0.30, 0.03), (0.55, 0.12), (0.30, 0.20), (0.50, 0.29)], [(-0.35, 0.06), (-0.60, 0.15), (-0.35, 0.26)]]))
        t = tag(s)
        el, wr = J[f"lowerarm01.{t}"], J[f"wrist.{t}"]
        d = (wr - el) / np.linalg.norm(wr - el)
        o = np.array([s, 0.25, 0.35]) - d * (np.array([s, 0.25, 0.35]) @ d)
        o /= np.linalg.norm(o)
        for f_, l_ in ((0.16, 0.17), (0.38, 0.14), (0.60, 0.11)):
            at = el + (wr - el) * f_ + o * 0.085
            out.append(espinho(at, at + o * l_ * 0.75 - d * l_ * 0.85, 0.020, o * 0.02, presa=f"lowerarm01.{t}"))
        for i in range(2, 6):  # nós dos dedos
            for seg in (1, 2):
                a, b = J[f"finger{i}-{seg}.{t}"], J[f"finger{i}-{seg + 1}.{t}"]
                c0 = (a + b) / 2
                way = c0 - B.palm[s]
                way /= np.linalg.norm(way)
                out.append(espinho(a + way * 0.012, b + way * 0.020, 0.019, way * 0.006, GRAFITE, presa=f"finger{i}-{seg}.{t}"))
        # perna
        out += joelho(s, [(-0.62, -0.62), (0.0, -1.35), (0.62, -0.62), (0.98, 0.0), (0.50, 0.58), (0.0, 0.92), (-0.50, 0.58), (-0.98, 0.0)], OBS, "obsidiana", OURO, raio=0.108)
        k_ = J[f"lowerleg01.{t}"]
        out.append(espinho(k_ + [0, -0.13, 0.02], k_ + [s * 0.02, -0.26, 0.17], 0.030, (0, -0.02, -0.02), presa=f"lowerleg01.{t}"))
        c = espelha([(0.0, 0.085), (0.70, 0.13), (1.30, 0.17), (1.60, 0.34), (1.25, 0.56), (0.80, 0.68), (0.0, 0.73)])
        out += par(membro("canela", s, c, off=0.036, bojo=0.018, borda=0.006, crista=lambda u, v: 0.030 * math.exp(-((u / 0.18) ** 2)), fio=[[(0.40, 0.16), (0.65, 0.27), (0.42, 0.38), (0.60, 0.50), (0.42, 0.63)], [(-0.45, 0.20), (-0.72, 0.32), (-0.45, 0.45), (-0.60, 0.58)]]))
        out += bota(s, PRETO, "couro", "#0e0c12", OBS, "obsidiana", OURO, cano=0.84, bico=0.05)
    out.append(veste(espessa(casca(B.hand > 0.30, 0.008, "luva", 1), 0.006), PRETO, "couro", presa="mao"))
    # diadema de chifres curtos
    from cabeca import CENTRO, cranio

    for s in (1, -1):
        for az, el, comp, r, sobe, tras in ((38, 34, 0.30, 0.030, 0.20, 0.10), (62, 30, 0.20, 0.022, 0.12, 0.10)):
            p0, w0 = cranio(s * az, el)
            p0 = p0 + w0 * 0.045
            out.append(espinho(p0, p0 + w0 * comp * 0.55 + np.array([0, tras, sobe]), r, w0 * 0.045 + np.array([0, 0, -0.02]), presa="head"))
    line = np.array([(lambda q: q[0] + q[1] * 0.050)(cranio(az, 36 - 9 * abs(az) / 62 - 9 * math.exp(-((az / 9) ** 2)))) for az in np.linspace(-66, 66, 60)])
    out.append(veste(tubo(line, 0.011 + 0.009 * np.exp(-((np.linspace(-66, 66, 60) / 10) ** 2)), 8), OBS, "obsidiana", presa="head"))
    p0, w0 = cranio(0, 29)
    out.append(veste(tubo([p0 + w0 * d for d in (0.060, 0.066, 0.078, 0.082)], [0.008, 0.018, 0.014, 0.004], 6), BRASA, "luz", presa="head", brilho=FOGO))
    # capa em farrapos, por fora da couraça
    out.append(capa(2.50, 0.30, 0.36, 0.78, PRETO, 0.62, sobra=0.06, semente=4, atras=0.25, ondas=6, extras=(fundo[0],)))
    forro = capa(2.47, 0.42, 0.33, 0.70, SANGUE, 0.60, sobra=0.05, semente=9, atras=0.215, ondas=5)
    out.append(forro)
    # o sol negro: meia-lua com raios, solta atrás dos ombros
    c = np.array([0, 0.46, 2.62])
    ang = np.radians(np.linspace(-128, 128, 90))
    ring = c + np.c_[np.sin(ang) * 0.62, np.zeros(90), np.cos(ang) * 0.62]
    grosso = 0.010 + 0.034 * np.cos(ang / 2.05) ** 2
    out.append(veste(tubo(ring, grosso, 6), OBS, "obsidiana", presa="spine01"))
    out.append(veste(tubo(c + np.c_[np.sin(ang) * 0.575, np.full(90, -0.012), np.cos(ang) * 0.575], 0.008 * np.cos(ang / 2.1) + 0.002, 6), BRASA, "luz", presa="spine01", brilho=FOGO))
    for a_ in np.radians((-112, -84, -58, -34, -12, 12, 34, 58, 84, 112)):
        w = np.array([math.sin(a_), 0, math.cos(a_)])
        size = 0.10 + 0.13 * math.cos(a_ / 2) ** 4 * (1.25 if round(math.degrees(abs(a_))) in (34, 84) else 0.8)
        out.append(espinho(c + w * 0.63, c + w * (0.63 + size), 0.030, presa="spine01"))
    # montante com fenda acesa
    l = Lamina()
    borda = [(0.13, -0.050, 0.050), (0.20, -0.110, 0.095), (0.26, -0.070, 0.066), (0.55, -0.078, 0.070), (0.60, -0.098, 0.070), (0.64, -0.076, 0.072), (1.00, -0.086, 0.078), (1.05, -0.088, 0.104), (1.09, -0.086, 0.080), (1.42, -0.094, 0.082), (1.60, -0.088, 0.050), (1.86, -0.020, -0.016)]
    out.append(l.lamina(borda, 0.018, 0.40, OBS, "obsidiana"))
    veio = curva([(0.20, 0), (0.42, 0.012), (0.55, -0.014), (0.78, 0.010), (0.95, -0.012), (1.20, 0.006), (1.45, -0.014), (1.70, -0.030)], 50)
    out.append(l.risco(veio, 0.0105, BRASA, FOGO, 0.0155))
    for a, b, d in ((0.50, 0.04, 0.10), (0.74, -0.055, -0.06), (1.12, 0.055, 0.12), (1.34, -0.065, -0.08)):
        out.append(l.risco(curva([(a - 0.08, 0.0), (a - 0.02, b * 0.5), (a + 0.05, b)], 14), 0.006, BRASA, FOGO, 0.0125))
    out += l.cabo("#2b1a1c", OURO, l0=-0.20)
    for s in (-1, 1):
        g_ = curva([l.ponto(0.12, 0), l.ponto(0.14, s * 0.10), l.ponto(0.11, s * 0.19), l.ponto(0.23, s * 0.27)], 26)
        out.append(veste(tubo(g_, 0.024 * (1 - np.linspace(0, 1, 26)) ** 0.6 + 0.001, 7), OBS, "obsidiana", presa="wrist.R"))
    out.append(veste(tubo([l.ponto(0.13, 0, a) for a in (-0.034, -0.030, 0.030, 0.034)], [0.008, 0.026, 0.026, 0.008], 6), BRASA, "luz", presa="wrist.R", brilho=FOGO))
    _ = CENTRO
    return out
