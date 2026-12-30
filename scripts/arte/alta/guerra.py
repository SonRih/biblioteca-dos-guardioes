"""Visual guerreiro: aço escovado com fio de ouro velho, couro e sobrecota verde-petróleo."""

from arsenal import *  # noqa: F403
from rua import calca_cargo, cinto, luvas

ACO, OURO, COURO, PETROLEO, CRU, ESCURO = "#8f99a8", "#c8963e", "#5b3522", "#174a50", "#cfc4ae", "#24262d"
CABELO = ("#4a4163", "#8f7cc4")
OLHOS = "#4f9be8"
ROSTO = ("olhos-afiados", "sobrancelha-brava", "boca-seria")


def monta():
    out = [malha_justa(ESCURO, "malha", pernas=False)]
    out += calca_cargo("#33302f", 0.80, 0.026, 0.12, "sarja")[:1]
    # sobrecota: frente estreita, laterais e cauda atrás
    out.append(aba((0.42, 0.40), 1.84, 1.02, 0.0, PETROLEO, corte=lambda p: p[2] < 1.02 + 1.1 * abs(p[0])))
    for s in (1, -1):
        out.append(aba((0.62, 0.66), 1.82, 0.78, s * 1.72, PETROLEO, abre_=0.16, corte=lambda p, s=s: p[2] < 0.80 + 0.45 * abs(math.atan2(p[0] * s, -p[1]) - 2.1)))
    out.append(aba((0.62, 0.70), 1.80, 0.66, math.pi, PETROLEO, abre_=0.20))
    # couraça
    quilha = lambda u, v: 0.022 * math.exp(-((u / 0.13) ** 2)) * np.clip((v - 1.9) / 0.2, 0.3, 1)  # noqa: E731
    peito = espelha([(0.0, 2.485), (0.34, 2.505), (0.66, 2.56), (0.96, 2.545), (1.12, 2.42), (1.28, 2.29), (1.38, 2.16), (1.20, 2.06), (0.70, 1.985), (0.0, 1.925)])
    a = tronco(peito, off=0.030, esp=0.018, bojo=0.020, crista=quilha, borda=0.0085, fio=[[(0.16, 2.40), (0.55, 2.30), (0.95, 2.20)], [(-0.16, 2.40), (-0.55, 2.30), (-0.95, 2.20)], [(0.13, 2.10), (0.50, 2.11), (0.95, 2.13)], [(-0.13, 2.10), (-0.50, 2.11), (-0.95, 2.13)]])
    out += [veste(a[0], ACO, "aco", presa="aba", max=9000), *[veste(x, OURO, "metal", presa="aba") for x in a[1:]]]
    for i, z in enumerate((1.985, 1.925, 1.865)):  # lâminas do abdome
        c = espelha([(0.0, z + 0.035), (1.30, z + 0.055), (1.36, z - 0.010), (0.0, z - 0.045)])
        p = tronco(c, off=0.024 - i * 0.004, esp=0.012, bojo=0.008, borda=0.005, crista=lambda u, v: 0.010 * math.exp(-((u / 0.15) ** 2)))
        out += [veste(p[0], ACO, "aco"), veste(p[1], OURO, "metal")]
    costa = espelha([(0.0, 2.50), (0.60, 2.54), (0.90, 2.44), (1.30, 2.20), (1.42, 2.02), (0.80, 1.92), (0.0, 1.88)])
    costas = p = tronco(costa, False, 0.028, 0.016, 0.014, borda=0.008, crista=lambda u, v: 0.012 * math.exp(-((u / 0.2) ** 2)))
    out += [veste(p[0], ACO, "aco", presa="aba", max=5000), veste(p[1], OURO, "metal", presa="aba")]
    # gola de aço e lenço
    for z, r, h, cor, tp in ((2.565, 0.150, 0.034, CRU, "pano"), (2.595, 0.140, 0.030, CRU, "pano"), (2.545, 0.165, 0.026, CRU, "pano")):
        ang = np.linspace(0, 2 * math.pi, 70)
        ring = np.c_[np.sin(ang) * r, -0.005 - np.cos(ang) * r * 0.92, z - 0.035 * np.cos(ang) + 0.008 * np.sin(ang * 5 + z * 40)]
        out.append(veste(tubo(ring, h * (1 + 0.12 * np.sin(ang * 9 + z * 90)), 12, cap=False), cor, tp))
    # ombreiras: a esquerda dela é grande, em três lâminas; a direita, simples
    grande = [
        ([(-0.72, 0.62), (0.72, 0.62), (0.62, 1.12), (0.0, 1.30), (-0.62, 1.12)], 0.012, 0.010),
        ([(-0.86, 0.22), (0.86, 0.22), (0.78, 0.78), (0.0, 0.98), (-0.78, 0.78)], 0.026, 0.012),
        ([(-0.78, -0.72), (-0.30, -0.95), (0.30, -0.95), (0.78, -0.72), (1.02, -0.10), (0.92, 0.38), (0.0, 0.62), (-0.92, 0.38), (-1.02, -0.10)], 0.040, 0.030),
    ]
    out += ombreira(1, grande, ACO, "aco", OURO, raio=0.180, sobe=0.0, borda=0.008)
    pequena = [
        ([(-0.70, 0.40), (0.70, 0.40), (0.60, 0.92), (0.0, 1.08), (-0.60, 0.92)], 0.010, 0.010),
        ([(-0.70, -0.62), (0.70, -0.62), (0.90, 0.10), (0.76, 0.50), (0.0, 0.70), (-0.76, 0.50), (-0.90, 0.10)], 0.024, 0.020),
    ]
    out += ombreira(-1, pequena, ACO, "aco", OURO, raio=0.164, sobe=0.0)
    # correia cruzada, cinto e escarcelas
    out += [veste(x, COURO, "couro") for x in tronco([(-1.02, 2.50), (-0.80, 2.53), (1.45, 2.02), (1.36, 1.95)], off=0.066, esp=0.010, bojo=0.0, borda=0.0)]
    quad = casca((B.arm < 0.3) & (B.verts[:, 2] > 1.5) & (B.verts[:, 2] < 2.05), 0.044, "quadril", 1, alisa=14)
    alvo = Alvo(quad)
    out += cinto(alvo, 1.82, 0.060, COURO, "couro", OURO)
    out += cinto(alvo, 1.75, 0.034, COURO, "couro", OURO)[:1]
    for s in (1, -1):
        for i in range(3):
            c = [(-0.62, 0.10 + i * 0.085), (0.62, 0.10 + i * 0.085), (0.56, 0.215 + i * 0.085), (0.0, 0.245 + i * 0.085), (-0.56, 0.215 + i * 0.085)]
            p = membro("coxa", s, c, off=0.074 - i * 0.008, esp=0.012, bojo=0.012, giro=0.0)
            out += [veste(p[0], ACO, "aco", presa="aba"), veste(p[1], OURO, "metal", presa="aba")]
    cast = volta((0, 0, 1.4), (0, 0, 2.0), frente=(1, -0.35, 0))
    for u, w in ((0.15, 0.06), (0.62, 0.045)):  # bolsas
        q, n = alvo.raio(*cast(u, 0.30))
        rot = np.stack([np.cross(n, [0, 0, 1]), n, [0, 0, 1.0]], 1)
        out.append(veste(caixa(q + n * 0.045, (w * 1.7, 0.050, 0.105), rot, 0.012), COURO, "couro", presa="aba"))
        out.append(veste(caixa(q + n * 0.050 + [0, 0, 0.030], (w * 1.85, 0.056, 0.055), rot, 0.010), "#6d432c", "couro", presa="aba"))
        out.append(veste(caixa(q + n * 0.080 + [0, 0, 0.006], (0.020, 0.008, 0.026), rot, 0.003), OURO, "metal", presa="aba"))
    # braçais, luvas, joelhos, grevas e botas
    out += luvas(COURO, "couro", dedos=True)
    bota_ = []
    for s in (1, -1):
        c = espelha([(0.0, 0.00), (0.9, 0.045), (1.35, 0.09), (1.25, 0.255), (0.0, 0.285)])
        p = membro("antebraco", s, c, off=0.018, bojo=0.014, crista=lambda u, v: 0.012 * math.exp(-((u / 0.22) ** 2)), fio=[[(0.45, 0.06), (0.35, 0.16), (0.45, 0.25)], [(-0.45, 0.06), (-0.35, 0.16), (-0.45, 0.25)]])
        out += [veste(p[0], ACO, "aco"), *[veste(x, OURO, "metal") for x in p[1:]]]
        c = espelha([(0.0, 0.18), (1.0, 0.195), (1.35, 0.25), (1.0, 0.31), (0.0, 0.345)])
        p = membro("braco", s, c, off=0.018, bojo=0.012, borda=0.005)
        out += [veste(p[0], ACO, "aco"), veste(p[1], OURO, "metal")]
        for v in (0.05, 0.13, 0.21):
            out.append(veste(membro("antebraco", s, [(-3.12, v), (3.12, v), (3.12, v + 0.020), (-3.12, v + 0.020)], off=0.012, esp=0.008, bojo=0, borda=0)[0], COURO, "couro"))
        out += joelho(s, [(-0.80, -0.55), (0.0, -1.0), (0.80, -0.55), (1.0, 0.15), (0.55, 0.62), (0.0, 0.85), (-0.55, 0.62), (-1.0, 0.15)], ACO, "aco", OURO)
        c = espelha([(0.0, 0.105), (0.85, 0.14), (1.45, 0.22), (1.30, 0.48), (0.95, 0.66), (0.0, 0.71)])
        p = membro("canela", s, c, off=0.034, bojo=0.014, crista=lambda u, v: 0.020 * math.exp(-((u / 0.20) ** 2)), borda=0.007, fio=[[(0.62, 0.20), (0.48, 0.40), (0.55, 0.62)], [(-0.62, 0.20), (-0.48, 0.40), (-0.55, 0.62)]])
        out += [veste(p[0], ACO, "aco"), *[veste(x, OURO, "metal") for x in p[1:]]]
        bota_ += bota(s, COURO, "couro", "#2a211d", ACO, "aco", OURO, cano=0.90)
    out += bota_
    # meia capa presa no ombro esquerdo
    out.append(capa(2.48, 0.80, 0.33, 0.56, PETROLEO, 0.0, sobra=0.05, ondas=5, atras=0.27, extras=(costas[0],)))
    # espada
    l = Lamina()
    perfil = [(0.125, -0.052, 0.052), (0.21, -0.060, 0.060), (0.30, -0.047, 0.047), (0.75, -0.047, 0.047), (1.20, -0.052, 0.052), (1.36, -0.036, 0.036), (1.50, -0.001, 0.001)]
    out.append(l.lamina(perfil, 0.014, 0.42, "#aeb7c4", "aco"))
    out += l.cabo(COURO, OURO)
    guarda = curva([l.ponto(0.165, -0.155), l.ponto(0.120, -0.085), l.ponto(0.128, 0), l.ponto(0.120, 0.085), l.ponto(0.165, 0.155)], 40)
    out.append(veste(tubo(guarda, 0.010 + 0.011 * np.abs(np.linspace(-1, 1, 40)) ** 3 + 0.006 * np.exp(-((np.linspace(-1, 1, 40) / 0.15) ** 2)), 10), OURO, "metal", presa="wrist.R"))
    q = tubo([l.ponto(0.13, 0, a) for a in (-0.028, -0.024, 0.024, 0.028)], [0.010, 0.020, 0.020, 0.010], 14)
    out.append(veste(q, "#2fa7a0", "luz", presa="wrist.R", brilho=0.6))
    for o in out:
        if o.get("presa") == "aba" and False:
            pass
    bpy.data.objects.remove(quad)
    return out
