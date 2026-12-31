"""Gato, pantera, onça e dentes-de-sabre: corpo baixo e comprido, cabeça redonda e olho grande.

Uso: python felinos.py [nomes]
"""

from caninos import *  # noqa: F403


def gato_medidas(perna=1.0, corpo=1.0):
    k = perna
    return dict(
        raiz=(0, -0.10 * corpo, 0.80), bacia=(0, -0.42 * corpo, 0.82), peito=(0, 0.12 * corpo, 0.80),
        pescoco=[(0, 0.34 * corpo, 0.90), (0, 0.44 * corpo, 1.00)], cabeca=(0, 0.50 * corpo, 1.09), mandibula=(0, 0.50 * corpo + 0.095, 1.075), focinho=(0, 0.50 * corpo + 0.150, 1.110),
        olho=(0.075, 0.50 * corpo + 0.155, 1.175), orelha=(0.090, 0.50 * corpo + 0.035, 1.255),
        rabo=[(0, -0.62 * corpo, 0.83), (0, -0.80 * corpo, 0.80), (0, -0.97 * corpo, 0.86), (0, -1.06 * corpo, 1.02), (0, -1.05 * corpo, 1.20)],
        braco=[(0.110, 0.300 * corpo, 0.700), (0.120, 0.190 * corpo, 0.490), (0.115, 0.255 * corpo, 0.220 * k), (0.115, 0.285 * corpo, 0.055)],
        perna=[(0.100, -0.450 * corpo, 0.740), (0.135, -0.310 * corpo, 0.490), (0.118, -0.580 * corpo, 0.255 * k), (0.118, -0.515 * corpo, 0.055)],
    )  # fmt: skip


def tronco_de_felino(c=1.0, g=1.0, peito=1.0):
    return dict(
        peito=((0, 0.185 * c, 0.715), (0.150 * g * peito, 0.270 * c, 0.200 * g * peito)),
        dorso=[("peito", (0, 0.28 * c, 0.850), 0.100 * g * peito), ("peito", (0, 0.05 * c, 0.845), 0.104 * g), ("bacia", (0, -0.20 * c, 0.845), 0.104 * g), ("bacia", (0, -0.45 * c, 0.830), 0.110 * g)],
        ventre=[("peito", (0, 0.12 * c, 0.670), 0.120 * g), ("raiz", (0, -0.12 * c, 0.705), 0.116 * g), ("bacia", (0, -0.34 * c, 0.745), 0.100 * g)],
        garupa=((0, -0.460 * c, 0.760), (0.138 * g, 0.175 * c, 0.150 * g)),
        pescoco=[0.128 * g, 0.112 * g * peito, 0.100 * g, 0.092],
    )


def cabeca_de_felino(b, y=0.50, s=1.0, focinho=1.0, bruto=0.0, olho=1.0, presa=1.0, pupila=0.42, zona_nariz="n", bigode=True, tomba=0.20):
    """`y`: onde a cabeça começa. `bruto`: 0 gatinho, 1 fera, de focinho largo e testa baixa."""
    e = b.e
    P = lambda x, f, z: V(x * s, y + f * s, 1.09 + (z - 1.09) * s)  # noqa: E731
    curto = (0.016, 0.8)
    e.bola("cabeca", P(0, 0.075, 1.170), V(0.142, 0.130, 0.122 - 0.012 * bruto) * s, parte="cabeca", k=0.05, pelo=(0.024, 0.75), rumo=(0, -1, 0.15))
    par(e.bola("cabeca", P(0.075, 0.100, 1.120), V(0.070, 0.080, 0.068) * s, parte="bochecha", k=0.045, pelo=(0.030, 0.65), rumo=(0.7, -1, -0.4)))
    # focinho curto, em dois gomos
    f = focinho
    e.cone("focinho", P(0, 0.130, 1.125), P(0, 0.150 + 0.075 * f, 1.105), 0.062 * s, (0.040 + 0.014 * bruto) * s, parte="focinho", k=0.035, pelo=(0.009, 0.8), rumo=(0, -1, 0.1))
    e.cone("focinho", P(0, 0.140, 1.175), P(0, 0.180 + 0.070 * f, 1.138), 0.030 * s, 0.022 * s, parte="ponte", k=0.030, pelo=(0.009, 0.8), rumo=(0, -1, 0.3))
    par(e.bola("focinho", P(0.031 + 0.006 * bruto, 0.165 + 0.075 * f, 1.093), V(0.037 + 0.006 * bruto, 0.036, 0.030) * s, parte="focinho", k=0.018, pelo=(0.010, 0.8), rumo=(0.8, -0.6, -0.2)))
    if bruto:
        par(e.cone("cabeca", P(0.028, 0.196, 1.212), P(0.110, 0.140, 1.232), 0.020 * s, 0.022 * s, parte="testa", k=0.03, pelo=curto, rumo=(0.3, -1, 0.4)))
    q = b.pele("mandibula", 600, 0.010)
    q.cone("mandibula", P(0, 0.085, 1.070), P(0, 0.150 + 0.070 * f, 1.052), 0.046 * s, (0.028 + 0.008 * bruto) * s, parte="queixo", k=0.03, chato=((0, 0, 1), 0.75), pelo=(0.010, 0.8), rumo=(0, -1, -0.3))
    nariz = P(0, 0.205 + 0.078 * f, 1.126)
    b.poe(globo(nariz, V(0.020 + 0.006 * bruto, 0.014, 0.0125 + 0.003 * bruto) * s, 14, 8), "placa", zona_nariz, "focinho", sombra=0.15)
    b.poe(tubo([nariz + V(0, 0.004, -0.010) * s, nariz + V(0, 0.002, -0.030) * s], 0.0028 * s, 6), "placa", "k", "focinho", sombra=0.0)
    meio = P(0, 0.150, 1.068)
    b.poe(globo(meio, V(0.030, 0.062 * f + 0.02, 0.009) * s, 14, 8), "placa", "r", "mandibula", tom=1.25, sombra=0.0)
    b.poe(globo(meio + V(0, 0.01, 0.016) * s, V(0.036, 0.066 * f + 0.02, 0.008) * s, 14, 8), "placa", "r", "focinho", tom=0.45, sombra=0.0)
    p = P(0.024 + 0.008 * bruto, 0.178 + 0.070 * f, 1.082)
    h = 0.022 * presa * s
    b.poe(tubo(curva([p, p + V(0, 0.004 * presa, -h * 0.55), p + V(0, -0.004 * presa, -h * 1.05)], 8), np.linspace(1, 0.06, 8) * (0.0055 + 0.0022 * min(presa, 5)) * s, 8), "osso", "d", "focinho", par=True, sombra=0.0)
    p = P(0.018 + 0.006 * bruto, 0.170 + 0.066 * f, 1.062)
    b.poe(tubo([p, p + V(0, 0, 0.012) * s, p + V(0, 0, 0.022) * s], V(0.0055, 0.0038, 0.0006) * s, 6), "osso", "d", "mandibula", par=True, sombra=0.0)
    if bigode:
        for i, (a, l) in enumerate(((0.10, 0.125), (-0.06, 0.140), (-0.24, 0.120))):
            q0 = P(0.052, 0.196 + 0.070 * f, 1.098 - 0.008 * i)
            r = un(V(1.0, 0.10, a))
            b.poe(tubo(curva([q0, q0 + r * l * 0.6 * s, q0 + (r + V(0, -0.12, -0.10)) * l * s], 6), np.linspace(0.0017, 0.0004, 6) * s, 4), "osso", "d", "focinho", par=True, sombra=0.0)
    b.olho("olho.L", tuple(P(0.054, 0.120, 1.178)), 0.070 * s, (0.50, 0.86, 0.03), 0.043 * olho * s, (0.037 - 0.012 * bruto) * olho * s, tomba=tomba, cima=0.05, iris=1.04, pupila=pupila, grossa=0.0034 * s)


def orelha_de_gato(b, y=0.50, s=1.0, alto=1.0, redonda=0.0):
    base = V(0.088 * s, y + 0.040 * s, 1.09 + 0.155 * s)
    ponta = base + V(0.052, -0.012, 0.150 * alto) * s
    if redonda:
        ponta = base + V(0.040, -0.008, 0.075) * s
        b.e.bola("orelha.L", (base + ponta) / 2 + V(0, 0, 0.012) * s, V(0.056, 0.022, 0.056) * s, parte="orelha", k=0.025, pelo=(0.016, 0.8), rumo=(0, 0, 1), giro=base_de((0.35, 0.92, 0.1)))
        b.e.bola("orelha.L", (base + ponta) / 2 + V(0.008, 0.022, 0.018) * s, V(0.036, 0.018, 0.038) * s, k=0.012, giro=base_de((0.35, 0.92, 0.1)), corta=True)
        return
    orelha_de_lobo(b, base=tuple(base), ponta=tuple(ponta), larg=0.064 * s, frente=(0.28, 0.95, 0.08), fundo=0.024 * s, pelo=(0.014, 0.8), dentro=3)


def rabo_de_gato(c=1.0, sobe=1.0):
    return [(0, -0.58 * c, 0.835), (0, -0.72 * c, 0.800), (0, -0.87 * c, 0.805), (0, -0.99 * c, 0.880), (0, -1.055 * c, 1.010), (0, -1.060 * c, 1.150), (0, -1.010 * c, 1.265)]


FILHOTE_FELINO = FILHOTE | {
    "cabeca": [1.34, 1.30, 1.34, 1.32], "focinho": [1.22, 0.92, 1.22, 1.0], "mandibula": [1.22, 0.95, 1.15, 1.0],
    "olho": [1.62, 1.40, 1.72, 1.0], "orelha": [1.30, 1.10, 1.00, 1.0], "rabo": [0.90, 0.90, 0.90, 0.62],
}  # fmt: skip


@criatura("gato")
def gato():
    b = Bicho("gato", "quatro", malha=0.0110, teto=12500, pelo=(0.036, 0.7))
    b.zona(a=("Pelagem", "#e8862c"), b=("Listras", "#a8480f"), c=("Peito e patas", "#fff4e4"), o=("Olhos", "#55c46a"), n=("Nariz", "#e88a90"), k=("Unhas e tapa-olho", "#241f28"), d=("Dentes e bigodes", "#fffaf0"), r=("Boca", "#d5606c"), h=("Chapéu", "#2b2a3a"), g=("Galão e brinco", "#f2c14e"), l=("Lenço", "#b3282d"))
    m = gato_medidas()
    pts = rabo_de_gato()
    canino(
        b,
        m=m,
        tronco=tronco_de_felino(),
        r=dict(escapula=(0.080, 0.235, 0.860), ombro=(0.078, 0.052), pulso=0.036, coxa=(0.118, 0.066), jarrete=0.034, no=0.7, pelo=((0.032, 0.75), (0.018, 0.8)), pe=dict(larg=0.047, comp=0.066, alto=0.042, garra=0.014, pelo=(0.010, 0.8))),
        cabeca=lambda b: cabeca_de_felino(b),
        orelha=lambda b: orelha_de_gato(b),
        rabo=dict(pts=pts, raios=[0.044, 0.044, 0.046, 0.048, 0.050, 0.046, 0.018], pelo=(0.045, 0.6)),
        tufos=lambda b: (
            coleira_de_tufos(b, [("pescoco2", (0, 0.465, 1.035), (0.100, 0.09, 0.090), 0.70, 0.0, math.pi * 0.60, 0.8), ("pescoco1", (0, 0.395, 0.945), (0.115, 0.11, 0.105), 0.80, 0.0, math.pi * 0.60, 1.0), ("pescoco1", (0, 0.330, 0.850), (0.120, 0.13, 0.115), 0.90, 0.0, math.pi * 0.45, 0.95)], 0.105, 0.028, n=7),
            [par(b.e.cone("cabeca", (0.120, 0.565, z), (0.200, 0.520, z - 0.045), 0.022, 0.004, parte="bochecha", k=0.018, pelo=(0.024, 0.6))) for z in (1.140, 1.105)],
        ),
    )
    # tapa-olho do lado direito, com a tira em volta da cabeça
    n_ = un(V(-0.50, 0.86, 0.03))
    c0 = V(-0.054, 0.620, 1.178) + n_ * 0.079
    a = np.linspace(0, 2 * math.pi, 28, endpoint=False)
    m_ = base_de(n_)
    disco = np.concatenate([[c0 + n_ * 0.012], *[c0 + n_ * (0.012 - 0.018 * s_**2) + (np.cos(a)[:, None] * m_[:, 0] * 0.050 + (np.sin(a) * np.where(np.sin(a) < 0, 1.12, 0.82))[:, None] * m_[:, 2] * 0.047) * s_ for s_ in (0.5, 0.85, 1.0)]])
    tri = [(0, 1 + i, 1 + (i + 1) % 28) for i in range(28)] + [t for r_ in range(2) for i in range(28) for t in ((1 + r_ * 28 + i, 1 + (r_ + 1) * 28 + i, 1 + r_ * 28 + (i + 1) % 28), (1 + r_ * 28 + (i + 1) % 28, 1 + (r_ + 1) * 28 + i, 1 + (r_ + 1) * 28 + (i + 1) % 28))]
    b.duros.append((disco, np.array(tri), "couro", "k", "cabeca", 1.35, True, 0.1, None))
    # a tira passa por cima da testa e atrás da orelha
    e0 = V(0, 0.575, 1.170)
    volta = []
    for t in np.linspace(0, 2 * math.pi, 44):
        u, w = un(V(0.42, 0.50, 0.62)), None
        nor = un(V(0.62, 0.05, 1.0))
        x_ = un(np.cross(nor, (0, 1, 0)))
        y_ = np.cross(nor, x_)
        volta.append(e0 + V(0, 0, 0.014) + (x_ * math.cos(t) * 0.158 + y_ * math.sin(t) * 0.150))
    b.poe(tubo(np.array(volta), 0.0065, 6, chato=0.6), "couro", "k", "cabeca", tom=1.35, sombra=0.1)
    # chapéu de três bicos
    c1 = V(0, 0.560, 1.300)
    A, R = 60, 9
    P, T = [], []
    for i in range(R):
        s_ = i / (R - 1)
        for k in range(A):
            t = 2 * math.pi * k / A
            r_ = mistura(0.092, 0.195, s_)
            sobe = (0.5 - 0.5 * math.cos(3 * (t - math.pi / 2)))  # sobe nos três lados
            aba = V(math.cos(t) * r_ * (1 - 0.30 * s_ * sobe), math.sin(t) * r_ * (1 - 0.30 * s_ * sobe), 0.085 * s_**1.5 * sobe + 0.004)
            P.append(c1 + aba)
    T = [q for i in range(R - 1) for k in range(A) for q in ((i * A + k, i * A + (k + 1) % A, (i + 1) * A + k), (i * A + (k + 1) % A, (i + 1) * A + (k + 1) % A, (i + 1) * A + k))]
    P = np.array(P)
    P[:, 2] += (P[:, 1] - c1[1]) * -0.10
    b.duros.append((P, np.array(T), "couro", "h", "cabeca", 1.0, True, 0.3, None))
    b.duros.append((P - V(0, 0, 0.007), np.array(T)[:, ::-1], "couro", "h", "cabeca", 0.75, True, 0.3, None))
    b.poe(tubo(np.concatenate([P[-A:], P[-A:][:1]]), 0.0065, 6), "metal", "g", "cabeca", sombra=0.0)
    b.poe(globo(c1 + V(0, 0, 0.016), (0.092, 0.092, 0.086), 26, 14), "couro", "h", "cabeca", tom=1.05, sombra=0.3)
    # caveira de gato, na frente do chapéu
    f_ = c1 + V(0, 0.098, 0.050)
    b.poe(globo(f_, (0.021, 0.010, 0.018), 14, 8), "osso", "d", "cabeca", sombra=0.0)
    b.poe(tubo([f_ + V(0.012, 0, 0.010), f_ + V(0.020, 0, 0.028)], [0.007, 0.001], 5), "osso", "d", "cabeca", par=True, sombra=0.0)
    b.poe(globo(f_ + V(0.008, 0.010, 0.002), (0.0045, 0.003, 0.0055), 8, 6), "placa", "k", "cabeca", par=True, sombra=0.0)
    # argola na orelha
    q = V(0.150, 0.540, 1.330)
    b.poe(tubo(np.array([q + V(math.cos(t) * 0.004, math.cos(t) * 0.016, math.sin(t) * 0.018 - 0.016) for t in np.linspace(0, 2 * math.pi, 18)]), 0.0034, 6), "metal", "g", "orelha.L", par=False, sombra=0.0)

    def pinta(p, n, q, nome):
        x, y, z = p.T
        corpo = q("tronco", "ombro", "quadril", "escapula", "coxa", "pescoco", "juba", "joelho", "cotovelo", "ventre")
        # listras que descem do dorso
        onda = np.sin(y * 34 + 1.4 * np.sin(z * 9) + 0.8 * np.sin(np.abs(x) * 22))
        lista = passo(0.35, 0.75, onda) * corpo * passo(0.36, 0.62, z) * passo(-0.75, 0.1, n[:, 2] + 0.4)
        lista = np.maximum(lista, corpo * passo(0.020, 0.008, np.abs(x)) * passo(0.6, 0.9, n[:, 2]))
        perna = q.osso("cotovelo", "pulso", "joelho", "jarrete")
        lista = np.maximum(lista, perna * passo(0.35, 0.75, np.sin(z * 46 + y * 6)) * passo(0.16, 0.26, z) * passo(0.60, 0.48, z))
        cauda = q("rabo")
        s_ = np.arctan2(z - 1.02, y + 0.80)
        lista = np.maximum(lista, cauda * passo(0.20, 0.65, np.sin(s_ * 13 + 1.0)))
        cab = q("cabeca", "testa", "bochecha")
        # o M na testa e os riscos do rosto
        m_ = passo(0.014, 0.006, np.abs(np.abs(x) - 0.026 - 0.40 * np.maximum(z - 1.235, 0))) * passo(1.215, 1.235, z) * passo(-0.4, 0.3, n[:, 1] + n[:, 2])
        risco = passo(0.35, 0.75, np.sin(z * 95 - np.abs(x) * 30)) * passo(0.115, 0.135, np.abs(x))
        lista = np.maximum(lista, cab * np.maximum(m_, risco * 0.9))
        branco = q("ventre") * passo(0.0, -0.6, n[:, 2])
        branco = np.maximum(branco, q("juba", "pescoco", "tronco") * passo(0.0, -0.45, n[:, 2] - n[:, 1] * 0.70))
        branco = np.maximum(branco, q("focinho", "queixo") * passo(1.150, 1.120, z))
        branco = np.maximum(branco, q("ouvido"))
        branco = np.maximum(branco, q.osso("pata", "pe", "pulso", "jarrete") * passo(0.15, 0.11, z))
        branco = np.maximum(branco, cauda * passo(0.13, 0.07, np.linalg.norm(p - V(0, -1.01, 1.27), axis=1)))
        return 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)), lista * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE_FELINO)


def rosetas(p, n, tam=0.115, cheio=0.0, semente=0):
    """Manchas em anel, como na onça: 1 na mancha. Os centros são sorteados na superfície."""
    from scipy.spatial import cKDTree

    rnd = np.random.default_rng(semente)
    ordem = rnd.permutation(len(p))
    escolhidos = []
    arv = None
    for i in ordem:
        if arv is None or np.linalg.norm(np.array(escolhidos) - p[i], axis=1).min() > tam:
            escolhidos.append(p[i])
            arv = True
    c = np.array(escolhidos)
    d, k = cKDTree(c).query(p, 2)
    z = np.array([math.sin(i * 12.9898) * 43758.5453 % 1 for i in range(len(c))])[k[:, 0]]
    q = p - c[k[:, 0]]
    ang = np.arctan2(q[:, 2] + 0.3 * q[:, 0], q[:, 1])
    r = d[:, 0] / tam * (1 + 0.14 * np.sin(ang * 3 + z * 20))
    anel = passo(0.16, 0.24, r) * passo(0.46, 0.38, r) * passo(-0.75, -0.45, np.sin(ang * (3 + (z > 0.5)) + z * 9))
    miolo = passo(0.40, 0.32, r) * passo(0.18, 0.26, r) * 0
    return np.maximum(anel, np.where(z < cheio, passo(0.30, 0.22, r), miolo))


def fera(b, c=1.06, g=1.12, peito=1.08, rabo=None, raios=None, pelo_rabo=(0.030, 0.7), cabeca=None, orelha=None, tufos=None, medidas=None):
    m = medidas or gato_medidas(corpo=c)
    canino(
        b,
        m=m,
        tronco=tronco_de_felino(c, g, peito),
        r=dict(escapula=(0.095, 0.245 * c, 0.875), ombro=(0.098, 0.064), pulso=0.046, coxa=(0.142, 0.080), jarrete=0.042, no=0.9, pelo=((0.022, 0.8), (0.016, 0.8)), pe=dict(larg=0.060, comp=0.078, alto=0.048, garra=0.026, pelo=(0.010, 0.8))),
        cabeca=cabeca,
        orelha=orelha,
        rabo=dict(pts=rabo or rabo_de_gato(c), raios=raios or [0.050, 0.046, 0.044, 0.044, 0.044, 0.042, 0.018], pelo=pelo_rabo),
        tufos=tufos or (lambda b: None),
    )


@criatura("onca")
def onca():
    b = Bicho("onca", "quatro", malha=0.0115, teto=14500, pelo=(0.022, 0.8))
    b.zona(a=("Pelagem", "#e6a43c"), b=("Pintas", "#1d1512"), c=("Peito e barriga", "#fff3df"), o=("Olhos", "#8fd05a"), n=("Nariz", "#c9756f"), k=("Unhas", "#1d1a20"), d=("Dentes e bigodes", "#fffaf0"), r=("Boca", "#c2525c"))
    y = 0.50 * 1.06
    fera(b, cabeca=lambda b: cabeca_de_felino(b, y=y, s=1.06, focinho=1.35, bruto=1.0, olho=0.86, presa=2.0, pupila=0.80, tomba=0.30), orelha=lambda b: orelha_de_gato(b, y=y, s=1.06, redonda=1))

    def pinta(p, n, q, nome):
        x, y_, z = p.T
        corpo = q("tronco", "ombro", "quadril", "escapula", "coxa", "pescoco", "ventre")
        branco = q("ventre") * passo(0.0, -0.6, n[:, 2])
        branco = np.maximum(branco, q("pescoco", "tronco") * passo(-0.05, -0.55, n[:, 2] - n[:, 1] * 0.55))
        branco = np.maximum(branco, q("focinho", "queixo") * passo(1.155, 1.120, z))
        branco = np.maximum(branco, q("bochecha", "cabeca") * passo(1.095, 1.060, z))
        branco = np.maximum(branco, passo(-0.1, -0.5, n[:, 0] * np.sign(x)) * q.osso("cotovelo", "joelho", "ombro", "quadril") * 0.7)
        anel = rosetas(p, n, 0.096, 0.12, 3)
        ponto = passo(0.50, 0.70, np.sin(p @ V(95, 20, 12)) * np.sin(p @ V(-14, 88, 25)) * np.sin(p @ V(10, -22, 92)) * 2.2)
        lista = np.maximum(anel * corpo, ponto * q.osso("cotovelo", "pulso", "joelho", "jarrete", "pata", "pe", "cabeca") * 0.95)
        lista = np.maximum(lista, q("rabo") * passo(0.1, 0.5, np.sin(np.arctan2(z - 1.02, y_ + 0.84) * 12)) * 0.95)
        lista *= 1 - q("focinho", "queixo", "palpebra")
        lista = np.maximum(lista, q("orelha") * passo(0.1, -0.3, n[:, 1]))
        return 1.0 + 0.04 * np.sin(p @ V(31, 17, 23)), lista, branco * (1 - lista)

    b.grava(pinta, filhote=FILHOTE_FELINO, sela=dict(osso="peito", at=[0, 0.955, 0.0], larg=0.165))


@criatura("pantera")
def pantera():
    b = Bicho("pantera", "quatro", malha=0.0115, teto=13000, pelo=(0.018, 0.8))
    b.zona(a=("Pelagem", "#2a2436"), b=("Runas", "#a45cff"), c=("Peito", "#3a3150"), f=("Brilho", "#b266ff"), o=("Olhos", "#d28bff"), n=("Nariz", "#15121c"), k=("Unhas", "#8d7bb8"), d=("Dentes e bigodes", "#efe9ff"), r=("Boca", "#8a3f9a"))
    y = 0.50 * 1.08
    fera(b, c=1.08, g=1.02, peito=1.05, cabeca=lambda b: cabeca_de_felino(b, y=y, s=1.02, focinho=1.30, bruto=1.0, olho=0.92, presa=2.2, pupila=0.40, tomba=0.36), orelha=lambda b: orelha_de_gato(b, y=y, s=1.02, alto=0.72))

    def pinta(p, n, q, nome):
        x, y_, z = p.T
        # riscos que acendem: ombro, costela, coxa, testa e rabo
        def linha(pts, larg=0.012):
            pts = np.array(pts, float)
            q_ = np.c_[np.abs(x), y_, z]
            d = np.full(len(p), 9.0)
            for a, c in zip(pts, pts[1:]):
                t = np.clip(((q_ - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1)
                d = np.minimum(d, np.linalg.norm(q_ - a - t[:, None] * (c - a), axis=1))
            return passo(larg * 1.9, larg * 0.8, d)

        r = np.zeros(len(p))
        for k in range(5):
            y0 = 0.14 - k * 0.125
            r = np.maximum(r, linha([(0.060, y0 + 0.03, 0.945), (0.145, y0, 0.840), (0.150, y0 + 0.045, 0.720)]))
        r = np.maximum(r, linha([(0.13, 0.36, 0.86), (0.165, 0.30, 0.74), (0.165, 0.27, 0.60), (0.150, 0.22, 0.50)]))
        r = np.maximum(r, linha([(0.15, -0.44, 0.84), (0.175, -0.42, 0.70), (0.170, -0.36, 0.56), (0.13, -0.50, 0.40)]))
        r = np.maximum(r, linha([(0.0, 0.70, 1.235), (0.030, 0.655, 1.290), (0.055, 0.60, 1.300)], 0.008))
        r = np.maximum(r, linha([(0.10, 0.665, 1.120), (0.140, 0.61, 1.100), (0.150, 0.56, 1.120)], 0.008))
        r = np.maximum(r, q("rabo") * passo(0.45, 0.8, np.sin(np.arctan2(z - 1.02, y_ + 0.86) * 9)))
        tom = np.where(r > 0.4, 1.22, 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)))
        branco = q("ventre", "queixo") * passo(0.0, -0.6, n[:, 2])
        return tom, r, branco * (1 - r)

    b.grava(pinta, filhote=FILHOTE_FELINO, sela=dict(osso="peito", at=[0, 0.945, 0.0], larg=0.165))


@criatura("sabre")
def sabre():
    b = Bicho("sabre", "quatro", malha=0.0115, teto=14500, pelo=(0.030, 0.75))
    b.zona(a=("Pelagem", "#c08a52"), b=("Listras", "#5a3420"), c=("Peito e focinho", "#f6e6cc"), o=("Olhos", "#ffc23a"), n=("Nariz", "#5a2f2c"), k=("Unhas", "#2a2020"), d=("Presas", "#fbf0d8"), r=("Boca", "#b5484f"))
    y = 0.50 * 1.04
    m = gato_medidas(corpo=1.04)
    m["rabo"] = [(0, -0.62, 0.84), (0, -0.70, 0.76), (0, -0.76, 0.66)]
    curto = [(0, -0.60, 0.850), (0, -0.68, 0.790), (0, -0.74, 0.700), (0, -0.77, 0.610)]

    def tufos(b):
        coleira_de_tufos(b, [("pescoco2", (0, 0.480, 1.040), (0.120, 0.10, 0.110), 0.70, 0.0, math.pi * 0.95, 0.9), ("pescoco1", (0, 0.400, 0.950), (0.145, 0.12, 0.130), 0.80, 0.0, math.pi * 0.95, 1.0), ("pescoco1", (0, 0.330, 0.855), (0.155, 0.14, 0.140), 0.90, 0.0, math.pi * 0.80, 1.0)], 0.130, 0.034, n=8, pelo=(0.034, 0.65))
        for i in range(8):
            f = 0.34 - i * 0.085
            b.e.tufo("peito" if f > -0.05 else "bacia", (0, f, 0.965 - 0.012 * i), (0.0, -0.8, 0.75), 0.105 - 0.006 * i, 0.030, cai=0.3, parte="crista", pelo=(0.035, 0.6))

    fera(b, c=1.04, g=1.16, peito=1.22, rabo=curto, raios=[0.052, 0.050, 0.046, 0.012], pelo_rabo=(0.050, 0.6), medidas=m, cabeca=lambda b: cabeca_de_felino(b, y=y, s=1.12, focinho=1.55, bruto=1.0, olho=0.80, presa=8.6, pupila=0.80, tomba=0.32), orelha=lambda b: orelha_de_gato(b, y=y, s=1.10, redonda=1), tufos=tufos)

    def pinta(p, n, q, nome):
        x, y_, z = p.T
        corpo = q("tronco", "ombro", "quadril", "escapula", "coxa", "pescoco", "joelho", "cotovelo")
        onda = np.sin(y_ * 27 + 1.6 * np.sin(z * 8) + 0.8 * np.sin(np.abs(x) * 20))
        lista = passo(0.15, 0.55, onda) * corpo * passo(0.46, 0.66, z)
        lista = np.maximum(lista, q("crista"))
        lista = np.maximum(lista, q.osso("cotovelo", "pulso", "joelho", "jarrete") * passo(0.45, 0.8, np.sin(z * 40 + y_ * 5)) * passo(0.14, 0.24, z))
        lista = np.maximum(lista, q("cabeca", "testa") * passo(0.55, 0.85, np.sin(np.abs(x) * 80 + 1.6)) * passo(1.22, 1.26, z))
        lista = np.maximum(lista, q("rabo") * passo(0.74, 0.66, z))
        branco = q("ventre") * passo(0.0, -0.6, n[:, 2])
        branco = np.maximum(branco, q("juba", "pescoco", "tronco") * passo(-0.05, -0.50, n[:, 2] - n[:, 1] * 0.55))
        branco = np.maximum(branco, q("focinho", "queixo") * passo(1.165, 1.120, z))
        branco = np.maximum(branco, q("bochecha") * passo(1.100, 1.060, z))
        return 1.0 + 0.05 * np.sin(p @ V(31, 17, 23)), lista * (1 - branco), branco

    b.grava(pinta, filhote=FILHOTE_FELINO | {"presa": [1, 1, 1, 1]}, sela=dict(osso="peito", at=[0, 0.97, 0.0], larg=0.165))


if __name__ == "__main__":
    roda()
