"""Visual casual: jaqueta aberta, camiseta, calça cargo e tênis de cano alto."""

from placas import *  # noqa: F403

ESCURO, NOITE, BRASA, OSSO_, PRETO = "#2b2e3a", "#1f2748", "#e2502c", "#d8d2c8", "#17181f"


CABELO = ("#4a4163", "#8f7cc4")
OLHOS = "#4f9be8"
ROSTO = ("olhos-afiados", "sobrancelha-brava", "boca-torta")


def veste(obj, cor, tipo, **mais):
    obj["cor"], obj["tipo"] = cor, tipo
    for k, v in mais.items():
        obj[k] = v
    return obj


def calca_cargo(cor=ESCURO, barra_z=0.40, folga=0.034, sobra=0.13, tipo="sarja"):
    z = B.verts[:, 2]
    barra_z *= K
    mask = (((B.leg > 0.3) & (B.foot < 0.4)) | ((B.arm < 0.3) & (z < 1.88 * K))) & (z > barra_z - 0.04)
    obj = casca(mask, lambda p: folga * np.interp(p[2], (barra_z, 0.6 * K, 1.2 * K, 1.7 * K, 1.88 * K), (0.9, 1.3, 1.25, 0.8, 0.4)), "calca", 1)
    top = pontos(obj)[:, 2].max()
    simula(obj, sobra, lambda p: 1.0 if p[2] > top - 0.10 or p[2] < barra_z + 0.02 else 0, 28, auto=False)
    loops = sorted(beiras(obj), key=lambda q: q[:, 2].mean())
    out = [veste(divide(obj), cor, tipo)]
    for q in loops[:2]:
        out.append(veste(punho(q, (0, 0, -1), 0.075, 0.86, 0.020), PRETO, "malha"))
    return out


def tenis(lado, cano=0.37):
    pe = Pe(lado)
    alto = [(0, 0.27), (0.10, 0.31), (0.34, 0.31), (0.46, 0.255), (0.60, 0.195), (0.76, 0.150), (0.90, 0.128), (0.97, 0.10), (1, 0.065)]
    out = [veste(pe.forma(alto), OSSO_, "couro")]
    fora = lambda **k: espessa(pe.forma(alto, off=0.004, **k), 0.010)  # noqa: E731
    out.append(veste(fora(s0=0.80, s1=1.0, rows=16), BRASA, "couro"))  # biqueira
    out.append(veste(fora(s0=0.0, s1=0.20, t0=0.0, t1=1.0, rows=12), PRETO, "couro"))  # calcanhar
    for a, b in ((0.0, 0.34), (0.66, 1.0)):
        out.append(veste(fora(s0=0.30, s1=0.74, t0=a, t1=b, rows=18, cols=12), PRETO, "couro"))
    out.append(veste(pe.sola(0.004, 0.030, 1.10, 0.022, dentes=1), BRASA, "borracha"))
    out.append(veste(pe.sola(0.028, 0.074, 1.14, 0.020, 0.012), OSSO_, "borracha"))
    out.append(veste(pe.sola(0.070, 0.086, 1.07, 0.018, 0.005), PRETO, "borracha"))
    # cano acolchoado
    ank = J["foot.L" if lado > 0 else "foot.R"]
    c = np.array([ank[0], ank[1] + 0.005, 0])
    ang = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    leg = "perna1" if lado > 0 else "perna-1"
    for z, r, fat, cor in ((0.275, 1.20, 0.026, OSSO_), (0.325, 1.16, 0.026, OSSO_), (cano, 1.13, 0.022, PRETO)):
        rad = B.radius(leg, max(z, 0.30), ang, tuple(c[:2])) * r
        ring = np.c_[c[0] + np.sin(ang) * rad, c[1] - np.cos(ang) * rad, z + 0.012 * np.cos(ang + math.pi)]
        out.append(veste(tubo(np.r_[ring, ring[:1]], fat, 12, "cano", cap=False), cor, "couro"))
    # língua e cadarço
    form = lambda s, t, up: pe.planta(s, math.copysign(abs(math.cos(math.pi * (1 - t))) ** 0.62, t - 0.5) if abs(t - 0.5) > 1e-6 else 1e-6) + [0, 0, 0.05 + (np.interp(s, [a for a, _ in alto], [b for _, b in alto]) - 0.05) * abs(math.sin(math.pi * t)) ** 0.62 + up]  # noqa: E731
    for i, s in enumerate(np.linspace(0.44, 0.68, 5)):
        line = np.array([form(s + 0.012 * (1 if i % 2 else -1) * (t - 0.5) * 4, t, 0.016) for t in np.linspace(0.33, 0.67, 12)])
        out.append(veste(tubo(line, 0.0085, 8, "cadarco"), BRASA, "malha"))
    for o in out:
        o["presa"] = "foot.L" if lado > 0 else "foot.R"
    return out


def camiseta(cor=PRETO, tipo="malha_fina", aberta=True):
    z = B.verts[:, 2]
    obj = casca((B.arm < 0.55) & (z > 1.76) & (B.neck < 0.45), 0.013, "camiseta", 1, alisa=3)
    top = pontos(obj)[:, 2].max()
    simula(obj, 0.05, lambda p: 1.0 if p[2] > top - 0.09 or abs(p[0]) > 0.30 else 0, 18, auto=False)
    if aberta:  # o que a jaqueta cobre não existe
        tira(obj, lambda p: (p[1] > 0.0 and p[2] < 2.55) or abs(p[0]) > 0.215)
    return [veste(divide(obj), cor, tipo)]


def jaqueta():
    z = B.verts[:, 2]
    mask = (B.hand < 0.25) & (z > 1.80) & (B.neck < 0.5)
    obj = casca(mask, lambda p: 0.050 - 0.016 * np.clip((p[2] - 2.30) / 0.15, 0, 1), "jaqueta", 1, alisa=4)
    abre = lambda p: 0.075 + 0.10 * np.clip((2.35 - p[2]) / 0.5, 0, 1) ** 1.2  # noqa: E731
    tira(obj, lambda p: p[1] < 0.02 and abs(p[0]) < abre(p) and p[2] < 2.66)
    barra(obj, 40)
    wl, wr = J["wrist.L"], J["wrist.R"]
    low, top = pontos(obj)[:, 2].min(), pontos(obj)[:, 2].max()

    def preso(p):
        d = min(np.linalg.norm(p - wl), np.linalg.norm(p - wr))
        front = p[1] < 0.05 and abs(abs(p[0]) - abre(p)) < 0.022
        trunk = abs(p[0]) < 0.33
        return 1.0 if d < 0.115 or (trunk and p[2] < low + 0.05) or p[2] > top - 0.05 or front else 0

    simula(obj, 0.15, preso, 28, auto=False)
    afasta(obj, corpo(), 0.034)
    out = []
    sleeves = []
    for q in beiras(obj):
        size = np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
        if size < 0.9:
            sleeves.append(q)
        else:
            borda = q
    for q in sleeves:
        s = "L" if q[:, 0].mean() > 0 else "R"
        out.append(veste(punho(q, J[f"wrist.{s}"] - J[f"lowerarm01.{s}"], 0.075, 0.84, 0.024), BRASA, "malha"))
    # a beira da frente, a barra e a gola: um rolo canelado que segue o pano
    loop = np.r_[borda[:-1], borda[:1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1))]
    at = np.linspace(0, d[-1], 420)
    line = np.array([np.interp(at, d, loop[:, k]) for k in range(3)]).T
    for _ in range(10):
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    baixo, alto = line[:, 2] < low + 0.09, line[:, 2] > top - 0.14
    fat = np.where(baixo, 0.026, np.where(alto, 0.034, 0.012))
    for _ in range(12):
        fat = np.convolve(np.r_[fat[-2:], fat, fat[:2]], np.ones(5) / 5, "valid")
    fat = fat * (1 + 0.10 * np.sin(at * 420) * (fat > 0.018))
    out.append(veste(tubo(line, fat, 14, "beira", cap=False), BRASA, "malha"))
    pele = Alvo(obj)
    body = divide(obj)
    out.append(veste(body, NOITE, "nylon"))
    # recorte claro no ombro, bolso no peito e tira na manga
    for s, tag in ((1, "L"), (-1, "R")):
        a, b = J[f"upperarm01.{tag}"], J[f"lowerarm01.{tag}"]
        cast = volta(a, b, frente=(s, 0, 0.3))
        for v0, h in ((0.13, 0.030), (0.185, 0.014)):
            out.append(veste(placa(pele, cast, [(-1.5, v0), (1.5, v0), (1.5, v0 + h), (-1.5, v0 + h)], 0.008, 0.008, escala=(0.11, 1), passo=0.012, alisa=3)[0], OSSO_, "couro"))
    p = placa(pele, plano(0.235, 2.16), arredonda([(-0.055, -0.045), (0.055, -0.052), (0.055, 0.045), (-0.055, 0.052)], 0.008), 0.012, 0.014, 0.006, alisa=4, passo=0.010)
    out.append(veste(p[0], NOITE, "nylon"))
    out.append(veste(placa(pele, plano(0.235, 2.205), [(-0.060, -0.010), (0.060, -0.018), (0.060, 0.012), (-0.060, 0.020)], 0.026, 0.010, passo=0.009, alisa=3)[0], BRASA, "nylon"))
    out.append(veste(placa(pele, plano(0, 2.26, False), arredonda([(-0.15, 0.03), (0, 0.09), (0.15, 0.03), (0.06, -0.02), (0.03, -0.13), (0, -0.17), (-0.03, -0.13), (-0.06, -0.02)], 0.004), 0.008, 0.007, passo=0.011, alisa=5)[0], BRASA, "couro"))
    return out


def bolsos(calca):
    """Bolsos cargo, cinto e fitas."""
    alvo, out = Alvo(calca), []
    for s, tag in ((1, "L"), (-1, "R")):
        a, b = J[f"upperleg01.{tag}"], J[f"lowerleg01.{tag}"]
        cast = volta(a, b, frente=(s, -0.45, 0))
        out.append(veste(placa(alvo, cast, arredonda([(-0.62, 0.36), (0.62, 0.36), (0.58, 0.56), (-0.58, 0.56)], 0.02), 0.022, 0.026, 0.012, escala=(0.13, 1), passo=0.012)[0], ESCURO, "sarja"))
        out.append(veste(placa(alvo, cast, [(-0.68, 0.335), (0.68, 0.335), (0.68, 0.40), (0, 0.425), (-0.68, 0.40)], 0.042, 0.012, escala=(0.13, 1), passo=0.012)[0], ESCURO, "sarja"))
        c = cast(0, 0.40)
        p, q = alvo.raio(*c)
        out.append(veste(caixa(p + q * 0.052, (0.022, 0.022, 0.022), chanfro=0.005), "#8d929c", "metal"))
        ponta = volta(a, b, frente=(s, -0.2, 0))
        out.append(veste(placa(alvo, ponta, [(-0.09, 0.30), (0.09, 0.30), (0.09, 0.62), (-0.09, 0.62)], 0.050, 0.006, escala=(0.13, 1), passo=0.012)[0], BRASA, "nylon"))
    return out


def cinto(alvo, z=1.78, alto=0.050, cor=PRETO, tipo="couro", metal="#a7abb4"):
    z = z * K
    cast = volta((0, 0, z - 0.2), (0, 0, z + 0.2), frente=(0, -1, 0))
    v = 0.2
    out = [veste(placa(alvo, cast, [(-3.135, v - alto / 2), (3.135, v - alto / 2), (3.135, v + alto / 2), (-3.135, v + alto / 2)], 0.018, 0.016, escala=(0.24, 1), passo=0.014, alisa=8)[0], cor, tipo)]
    p, q = alvo.raio(*cast(0, v))
    frame = np.array([(-0.040, -0.034), (0.040, -0.034), (0.040, 0.034), (-0.040, 0.034), (-0.040, -0.034)])
    line = np.c_[p[0] + frame[:, 0], np.full(5, p[1] - 0.030), p[2] + frame[:, 1]]
    out.append(veste(tubo(np.repeat(line, 1, 0), 0.007, 8, "fivela", cap=False), metal, "metal"))
    out.append(veste(caixa((p[0], p[1] - 0.030, p[2]), (0.010, 0.012, 0.070), chanfro=0.003), metal, "metal"))
    return out


def luvas(cor=PRETO, tipo="couro", dedos=False):
    z = np.zeros(len(B.verts), bool)
    w, k = F.DADOS["ww"], F.DADOS["wi"]
    tips = [i for i, b in enumerate(F.OSSOS) if b.startswith("finger") and not b.split(".")[0].endswith("-1")]
    tip = (w * np.isin(k, tips)).sum(1)
    mask = (B.hand > 0.35) & ((tip < 0.35) | dedos)
    return [veste(espessa(casca(mask, 0.006, "luva", 1), 0.006), cor, tipo, presa="mao")]


def _corpo_alvo():
    return Alvo(corpo())


def colar(alvo):
    ang = np.linspace(-1, 1, 60)
    line = []
    for a in ang:
        x, z = 0.115 * math.sin(a * math.pi / 2), 2.60 - 0.235 * (1 - abs(a) ** 2.2)
        p, _ = alvo.raio((x, -1.5, z), (0, 1, 0))
        q, _ = _corpo_alvo().raio((x, -1.5, z), (0, 1, 0))
        near = [r for r in (p, q) if r is not None]
        line.append(min(near, key=lambda r: r[1]) + [0, -0.012, 0])
    line = np.array(line)
    out = [veste(junta([tubo(np.array([line[i], line[i + 1]]), 0.0055, 6) for i in range(0, 59, 2)] + [tubo(line, 0.0025, 5)]), "#c9ccd4", "metal")]
    p = line[30]
    out.append(veste(caixa(p + [0, -0.006, -0.035], (0.020, 0.012, 0.058), np.array(Matrix.Rotation(0.0, 3, "X")), 0.005), "#c9ccd4", "metal"))
    return out


def monta():
    tee = camiseta()
    pants = calca_cargo()
    alvo = Alvo(pants[0])
    peito = Alvo(tee[0])
    out = tee + pants + bolsos(pants[0]) + jaqueta() + luvas() + tenis(1) + tenis(-1) + colar(peito)
    ambos = junta([objeto(pontos(o), [tuple(p.vertices) for p in o.data.polygons]) for o in (tee[0], pants[0])])
    out += cinto(Alvo(ambos))
    bpy.data.objects.remove(ambos)
    return out
