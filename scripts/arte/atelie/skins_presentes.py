"""python skins_presentes.py [nomes…] — as skins que chegam de presente: a de boas-vindas e a da Retrospectiva de 2026."""

import sys

from enfeites import _peso_do_peito, volta_no_pescoco
from trajes import *  # noqa: F403


# ================================================================ BOAS-VINDAS: PORTA-ESTANDARTE
def _simbolo(x, z, r):
    """O emblema do site, em volta de (0, 0) com altura `r`: escudo, controle e três teclas. De 0 a 1."""
    x, z = x / r, z / r
    lado_ = np.where(z > 0, 0.86 - 0.10 * z, 0.86 * np.sqrt(np.clip(1 - (np.minimum(z, 0) / -1.12) ** 2, 0, 1)))
    topo = 0.74 + 0.22 * (1 - np.abs(x) / 0.86)
    dentro = np.minimum(lado_ - np.abs(x), np.minimum(topo - z, z + 1.12))
    contorno_ = passo(0.0, 0.03, dentro) * passo(0.17, 0.13, dentro)
    # o controle: barriga arredondada e dois cabos
    corpo_ = 0.205 - np.maximum(np.abs(z - 0.22) , (np.abs(x) - 0.27))
    cabos = 0.150 - np.hypot(np.abs(x) - 0.42 - 0.10 * np.clip(0.22 - z, 0, 1), (z - 0.06) * 0.62)
    pad = np.maximum(corpo_, cabos)
    furo = np.maximum(np.minimum(0.040 - np.abs(x + 0.30), 0.115 - np.abs(z - 0.25)), np.minimum(0.040 - np.abs(z - 0.25), 0.115 - np.abs(x + 0.30)))
    furo = np.maximum(furo, np.maximum(0.052 - np.hypot(x - 0.25, z - 0.20), 0.052 - np.hypot(x - 0.38, z - 0.31)))
    controle = passo(-0.012, 0.012, pad) * passo(0.008, -0.008, furo)
    teclas = np.zeros_like(x)
    for k in (-0.30, 0.0, 0.30):
        teclas = np.maximum(teclas, passo(-0.010, 0.010, 0.105 - np.maximum(np.abs(x - k), np.abs(z + 0.42) * 1.05)))
    return np.maximum.reduce([contorno_, controle, teclas])


def _alamar(al, z, w, s, zona="m"):
    """Alamar de farda: cordão duplo que atravessa o peito e termina em laço de três voltas."""
    linha = [(0.012 * s, z + 0.012), (w * 0.55 * s, z + 0.018), (w * s, z + 0.030)]
    volta_ = [(w * s, z + 0.014), (w * 0.55 * s, z + 0.002), (0.012 * s, z - 0.006)]
    p = [Peca(tubo(risco(al, q, 0.010, n=16), 0.0068, 7), zona, "metal", plana=True, teto=130) for q in (linha, volta_)]
    for u, v in ((0.030, 0.052), (0.046, 0.020), (0.024, -0.008)):
        a = np.linspace(0, 2 * math.pi, 14)
        c = [(s * (w + u + 0.017 * math.cos(k)), z + v * 0.62 + 0.004 + 0.015 * math.sin(k)) for k in a]
        p.append(Peca(tubo(risco(al, c, 0.010, n=18), 0.0054, 6), zona, "metal", plana=True, teto=120))
    return p


def _franja(s, raio=0.150, n=34, comp=0.105, zona="b"):
    """Franja de cordões em volta da ombreira."""
    e, w = ombro(s, raio), peso_ombro(s)
    out, tons = [], []
    r = np.random.default_rng(5)
    for i in range(n):
        u = -1.02 + 2.04 * i / (n - 1)
        a, m = e.raio(e.projeta(u * s, -0.10 - 0.05 * math.cos(u * 1.4))[0], 0)
        h = comp * r.uniform(0.93, 1.06)
        pts = [a + m * 0.022, a + m * 0.046 + [0, 0, -h * 0.30], a + m * 0.040 + [0, 0, -h]]
        o = tubo(curva(pts, 7), [0.0070] * 5 + [0.0078, 0.0050], 6)
        tons.append(np.full(len(pontos(o)), 0.92 + 0.16 * (i % 2)))
        out.append(o)
    return [Peca(junta(out), zona, "pano", plana=True, tom=np.concatenate(tons), pesos=w, teto=2400)]


@peca("roupa-estandarte", {"a": ("Casaca", "#23233a"), "b": ("Âmbar", "#f0a63a"), "p": ("Placas", "#f4ecde"), "m": ("Ouro", "#e0b04a"), "g": ("Luz", "#ffd27a"), "k": ("Capa", "#e8902c"), "f": ("Forro", "#2a1f2c"), "h": ("Calça", "#efe7d8"), "d": ("Bota", "#1d1a24"), "s": ("Sola", "#0e0c12")}, cano=0.86, **FARDA)
def estandarte():
    galao = [(0.005, 0.017, 0, 1), (0.026, 0.030, 0, 1)]
    cauda_ = lambda a, t: 0.72 + 0.28 * passo(0.9, 2.0, np.abs(((a + math.pi) % (2 * math.pi)) - math.pi)) + 0 * t  # noqa: E731
    j, t, m = casaca("a", "m", "f", 0.0, 0.74, gola="pe", alto=0.118, galao=galao, vao=0.50, larg_=0.15, pregas=6, corte=cauda_, manga=1.90, folga=0.034, abre_=lambda z: 0.004 + 0 * z, canhao="k")
    al = Alvo(t)
    # alamares de farda, mais largos no alto do peito
    for i, z in enumerate((2.350, 2.265, 2.180, 2.095, 2.010, 1.935)):
        w = 0.125 - 0.011 * i
        for s in (1, -1):
            j += _alamar(al, z, w, s)
        c, n = no_peito_de(al, z + 0.004, 0, 0.016)
        j.append(Peca(torno([(0.001, -0.026), (0.0085, -0.018), (0.0115, 0), (0.0085, 0.018), (0.001, 0.026)], 12, c, (1, 0, 0.0)), "m", "metal", plana=True, pesos="spine02", teto=120))
    # couraça curta por cima do peito: gorjal de marfim com o emblema
    j += _faz(al, plano(0, 0), espelho([(0, 2.452), (0.110, 2.470), (0.168, 2.452), (0.150, 2.398), (0.070, 2.372), (0, 2.352)]), (1, 1), "p", "placa", "cima", 0.006, "m", "metal", off=0.024, esp=0.014, bojo=0.008, passo=0.011, alisa_=6)
    c, n = no_peito_de(al, 2.418, 0, 0.040)
    j += gema(c, n, 0.020, "g", "m", pesos="spine01")
    # ombreiras de marfim em asa, com franja de cordões
    for s in (1, -1):
        e, w = ombro(s, 0.156), peso_ombro(s)
        j += _franja(s, 0.156) + ombreira(s, OMBROS["asa"], "p", "placa", 0.007, "m", 0.158)
        a, k = e.raio(e.projeta(0, 0.26)[0], 0)
        j += gema(a + k * 0.062, k, 0.022, "g", "m", pesos=w)
        Q = [e.raio(e.projeta(u * s, 0.86)[0], 0) for u in (-0.42, 0.0, 0.42)]
        j += espinhos([y + x * 0.040 for y, x in Q], [x * 0.5 + [s * 0.30, 0, 0.9] for _, x in Q], (0.10, 0.155, 0.10), 0.013, "m", "metal", pesos=w, torce=0.0)
        j += membro("antebraco", s, espelho([(0, 0.06), (1.05, 0.14), (1.10, 0.52), (0, 0.70)]), "p", "placa", fio=0.0060, fio_zona="m", off=0.056, esp=0.012, bojo=0.008, passo=0.013)
    # cordões de honra: do ombro esquerdo ao meio do peito
    for i, (desce, para_) in enumerate(((0.175, 0.150), (0.125, 0.118), (0.215, 0.180))):
        x = np.linspace(0, 1, 22)
        c = np.array([no_peito_de(al, 2.405 - 0.055 * u - desce * math.sin(u * math.pi) * 0.9, 0.255 - (0.255 - 0.020) * u, para_ * 0.18)[0] for u in x])
        tr = [c + np.c_[0 * x, 0 * x, np.sin(x * 60 + f) * 0.0042] + np.c_[0 * x, np.cos(x * 60 + f) * 0.0042, 0 * x] for f in (0, math.pi)]
        j.append(Peca(junta([tubo(refaz(q, 60), 0.0056, 6) for q in tr]), "m" if i != 1 else "b", "metal" if i != 1 else "pano", plana=True, pesos="spine01", teto=700))
    # faixa de âmbar com o escudo na fivela e duas pontas que balançam
    faixa_ = cinta(al, "b", None, 1.880, 0.104, "cima", fivela_=False, classe="pano")
    j += faixa_ + cinta(al, "m", None, 1.936, 0.014, "cima", fivela_=False, classe="metal", folga=0.010) + cinta(al, "m", None, 1.824, 0.014, "cima", fivela_=False, classe="metal", folga=0.010)
    af = Alvo(faixa_[0].obj)
    j += emblema(af, 0, 1.884, [(-0.86, 0.72), (0, 1.0), (0.86, 0.72), (0.86, 0.0), (0.62, -0.62), (0, -1.12), (-0.62, -0.62), (-0.86, 0.0)], "p", "placa", 0.086, off=0.016, esp=0.016, bojo=0.010, passo_=0.008, borda=0.0075, fio_zona="m", pesos="root")
    c, n = no_peito_de(af, 1.892, 0, 0.044)
    j += gema(c, n, 0.026, "g", "m", pesos="root")
    for i, (x, comp) in enumerate(((0.205, 0.56), (0.245, 0.44))):
        p0 = no_peito_de(al, 1.850, x, 0.022)[0]
        c = [p0, p0 + [0.012, -0.012, -comp * 0.3], p0 + [0.020, 0.0, -comp * 0.7], p0 + [0.028, 0.02, -comp]]
        q = curva(c, 20)
        j.append(Peca(fita(q, np.broadcast_to([0.35, -0.94, 0], q.shape), 0.070 - 0.012 * i, 0.005), "b", "pano", plana=True, grade=Corda(c, "root", f"faixa{i}", 5), teto=160, tom=lambda co, k=0.96 - 0.14 * i: np.full(len(co), k)))
        j.append(Peca(torno([(0.004, 0.0), (0.026, -0.008), (0.030, -0.070), (0.004, -0.072)], 12, c[-1]), "m", "metal", plana=True, grade=Corda(c, "root", f"faixa{i}", 5), teto=120))
    # a capa larga com o emblema do site nas costas
    simb = lambda q, n, t: _simbolo(q[:, 0], q[:, 2] - 1.46, 0.31)  # noqa: E731
    k = capa(2.50, 0.20, 0.215, 0.64, "k", "f", beira=[(0.008, 0.026, 0, 1), (0.040, 0.046, 0, 1)], zona2="p", topo=Alvo(t, j[1].obj), pregas=3, funda=0.022, atras=0.175, estampa=simb, corte=lambda u, t: 0.90 + 0.10 * np.abs(u) ** 1.5)
    j += k
    for s in (1, -1):
        c, n = no_peito_de(al, 2.446, s * 0.176, 0.030)
        j.append(Peca(torno([(0.034, 0), (0.038, 0.008), (0.026, 0.017), (0.001, 0.020)], 20, c, n), "m", "metal", plana=True, pesos="spine01", teto=260))
        j += gema(c + n * 0.016, n, 0.013, "g", None, pesos="spine01")
    c, _ = calca("h", (0.010, 0.022, 0.024, 0.014), 1.98, 1.90, 0.06, "sarja")
    lista = lambda q, n, t: passo(0.016, 0.012, np.abs(q[:, 1] - 0.020)) * (np.abs(q[:, 0]) > 0.12)  # noqa: E731
    c[0].estampa, c[0].zona2 = lista, "m"
    b = bota("d", "s", 0.86, folga=0.014, costura=False, vira=(0.060, "m"), bico=0.045, salto=0.030)
    b += nos_dois(lambda s: membro("canela", s, espelho([(0, 0.20), (1.15, 0.27), (1.30, 0.42), (0.95, 0.78), (0, 0.93)]), "p", "placa", fio=0.0065, fio_zona="m", off=0.040, esp=0.012, bojo=0.014, passo=0.015, crista=quilha(0.018, 0.18), parte="pes"))
    c += nos_dois(lambda s: joelheira(s, BICO, "p", "placa", 0.112, 0.0065, "m"))
    return j + c + b + luvas("h", cano=0.10)


@peca("chapeu-estandarte", {"a": ("Barretina", "#23233a"), "d": ("Pala", "#17141d"), "m": ("Ouro", "#e0b04a"), "p": ("Escudo", "#f4ecde"), "b": ("Pluma", "#f0a63a"), "w": ("Base da pluma", "#fff4dc"), "g": ("Luz", "#ffd27a")}, 512, **touca(2.895))
def chapeu_estandarte():
    """Barretina de porta-bandeira: copo alto, pala curta, escudo na frente, cordões trançados e a pluma."""
    base_, alto_, tomba = 2.902, 0.225, 0.050
    linhas = []
    for t in np.linspace(0, 1, 9):
        k = 1 + 0.085 * t**1.6
        c, a = contorno(0.186 * k, 0.209 * k, base_ + alto_ * t, seg=72)
        c[:, 1] += 0.020 * t  # o topo recua um pouco
        c[:, 2] += tomba * 0.35 * t * np.cos(a)
        linhas.append(c)
    topo = linhas[-1]
    m_ = topo.mean(0)
    for q in (0.93, 0.70, 0.40, 0.02):
        linhas.append(m_ + (topo - m_) * q - [0, 0, 0.010 * (1 - q)])
    o = virada(aneis(linhas, True), EIXO + [0, 0, base_ + 0.1])
    al = Alvo(o)
    out = [P(divide(o, 1), "a", trama="tela", dobra=0.15, teto=3000)]
    volta_t = lambda t, alto, g: P(tubo(np.array([*linhas[0]]) * 0 + _anel_da_barretina(linhas, t), g, 8, volta=True), "m", "metal", plana=True, teto=700)  # noqa: E731
    out += [volta_t(0.03, 0, 0.0095), volta_t(0.14, 0, 0.0055), volta_t(0.90, 0, 0.0055), volta_t(1.0, 0, 0.0100)]
    # pala de couro, só na frente
    c, a = contorno(0.188, 0.211, base_ + 0.006, seg=96)
    s_ = np.arctan2(np.sin(a), np.cos(a))
    k = np.abs(s_) < 1.30
    ordem = np.argsort(s_[k])
    pp, ss = c[k][ordem], s_[k][ordem]
    w = 0.112 * np.clip(1 - (ss / 1.32) ** 2, 0, 1) ** 0.60
    pala = folha_de([pp + np.c_[0 * ss, -w * t, -(0.020 * t + 0.040 * t * t) - 0.030 * np.sin(ss) ** 2 * t] for t in np.linspace(0, 1, 7)])
    if normais(pala)[:, 2].mean() < 0:
        edita(pala, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    beira_ = pp + np.c_[0 * ss, -w, -0.060 - 0.030 * np.sin(ss) ** 2]
    espessa(pala, 0.009, 0)
    out += [P(pala, "d", "couro", trama="couro", dobra=0.0, teto=500), P(tubo(beira_, 0.0060, 6), "m", "metal", plana=True, teto=400)]
    # o escudo com a luz no meio
    esc = [(x * 0.082, z * 0.082) for x, z in ((-0.86, 0.72), (0, 1.0), (0.86, 0.72), (0.86, 0.0), (0.62, -0.62), (0, -1.12), (-0.62, -0.62), (-0.86, 0.0))]
    q = placa(al, plano(0, 3.016), esc, 0.012, 0.014, 0.008, borda=0.0070, passo=0.008, alisa_=2)
    out += [P(q[0], "p", "placa", plana=True, teto=360), P(q[1], "m", "metal", plana=True, teto=360)] + _joia((0, -0.252, 3.020), (0, -1, 0.02), 0.024, "g", "m")
    # cordões trançados, em duas voltas caídas de lado a lado
    for i, desce in enumerate((0.070, 0.112)):
        x = np.linspace(-1.75, 1.75, 60)
        cai_ = 3.092 - desce * np.cos(np.clip(x / 1.75, -1, 1) * math.pi / 2) ** 0.8 * np.where(np.abs(x) < 0.38, 0.86, 1.0)
        c = np.array([al.raio(np.array([math.sin(u) * 0.6, -0.012 - math.cos(u) * 0.6, z]), np.array([-math.sin(u), math.cos(u), 0]))[0] + np.array([math.sin(u), -math.cos(u), 0]) * 0.012 for u, z in zip(x, cai_)])
        tr = [c + np.c_[0 * x, 0 * x, np.sin(x * 34 + f) * 0.0052] for f in (0, math.pi)]
        out.append(P(junta([tubo(q_, 0.0058, 6) for q_ in tr]), "m" if i else "b", "metal" if i else "pano", plana=True, teto=900))
    for s in (1, -1):
        q0 = np.array([s * 0.200, 0.020, 3.094])
        out.append(P(torno([(0.024, 0), (0.028, 0.008), (0.018, 0.017), (0.001, 0.020)], 16, q0, (s, 0, 0.0)), "m", "metal", plana=True, teto=220))
    # a pluma sai de um botão no alto da frente
    p0 = np.array([0, -0.222, 3.122])
    c = curva([p0, p0 + [0, -0.006, 0.10], p0 + [0, 0.012, 0.23], p0 + [0, 0.070, 0.35], p0 + [0, 0.150, 0.41]], 26)
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    r_ = np.random.default_rng(2)
    P_, N_, F_ = [], [], []
    for i in range(1, 26):
        for u in np.linspace(0, 2 * math.pi, 11, endpoint=False) + r_.uniform(0, 1):
            f = np.array([math.cos(u), math.sin(u), 0])
            P_.append(c[i])
            N_.append(f)
            F_.append(d[i] * 0.95 + f * (0.95 - 0.35 * i / 25))
    P_, N_, F_ = np.array(P_), np.array(N_), np.array(F_)
    k = 11 * 6
    out.append(pelagem(P_[:k], N_[:k], F_[:k], 0.090, 0.030, 1, "w", "cabeca", "head", cai=0.1, solta=0.2))
    out.append(pelagem(P_[k:], N_[k:], F_[k:], 0.135, 0.036, 1, "b", "cabeca", "head", cai=0.18, solta=0.25))
    out.append(P(tubo(c, np.linspace(0.013, 0.004, 26), 7), "w", "pano", plana=True, teto=300))
    out += [P(torno([(0.020, -0.014), (0.026, 0.0), (0.020, 0.016), (0.012, 0.022)], 16, p0), "m", "metal", plana=True, teto=240)]
    return out


def _anel_da_barretina(linhas, t):
    i = min(int(t * 8), 7)
    f = t * 8 - i
    c = linhas[i] * (1 - f) + linhas[i + 1] * f if i + 1 < 9 else linhas[8]
    m_ = c.mean(0)
    fora = c - m_
    fora[:, 2] = 0
    return c + fora / np.linalg.norm(fora, axis=1, keepdims=True) * 0.004


@peca("mao-estandarte", {"a": ("Bandeira", "#f0a63a"), "b": ("Emblema e barra", "#2a1f2c"), "c": ("Haste", "#3a2a24"), "d": ("Punho", "#23233a"), "m": ("Ouro", "#e0b04a"), "g": ("Luz", "#ffd27a"), "p": ("Fitas", "#f4ecde")}, 1024, **arma("magia", pontas=[(0, 0, 1.80), (0, 0, -1.20)], boca=[1.62, 0.0], chao=True))
def mao_estandarte():
    """Estandarte: haste de ponta dourada e o pano que pende de um braço, para o lado de fora."""
    c0, b, _ = MAO["R"]
    out = [vara(-1.13, 1.44, 0.0195), cabo(-0.14, 0.14, 0.0245, "d")] + [anel_na_vara(z, 0.027, 0.024, "m") for z in (1.40, 1.30, 0.18, -0.18)]
    out += [M(torno([(0.020, -1.10), (0.029, -1.13), (0.019, -1.18), (0.002, -1.20)], 12), "m", teto=120)]
    # ponta: lâmina em folha, com a luz no meio
    perfil = [(1.48, 0, 0.018, 0.018), (1.55, 0, 0.056, 0.056), (1.62, 0, 0.060, 0.060), (1.73, 0, 0.030, 0.030), (1.82, 0, 0.001, 0.001)]
    out += [M(lamina_de(perfil, 0.034), "m", teto=300), M(torno([(0.022, 1.42), (0.034, 1.45), (0.030, 1.49), (0.014, 1.52)], 16), "m", teto=220), M(esfera((0, 0, 1.60), (0.026, 0.030, 0.034), 14, 10), "g", "luz", teto=240)]
    for s in (1, -1):
        k = curva([(0, s * 0.020, 1.47), (0, s * 0.085, 1.47), (0, s * 0.112, 1.53), (0, s * 0.086, 1.585)], 16)
        out.append(M(tubo(k, 0.0105 * (1 - np.linspace(0, 1, 16)) ** 0.6 + 0.0015, 7), "m", teto=200))
    # o braço aponta para fora do corpo
    fora = 1.0 if (b[:, 0] @ np.array([-1.0, 0, 0])) > 0 else -1.0
    larg, alto, z0 = 0.60, 1.12, 1.315
    out.append(M(tubo([(fora * x, 0, z0 + 0.018) for x in np.linspace(-0.030, larg + 0.055, 12)], 0.0125, 8), "m", teto=260))
    for x in (-0.034, larg + 0.060):
        out.append(M(esfera((fora * x, 0, z0 + 0.018), 0.022, 12, 8), "m", teto=160))
    K, L, m, n = 5, 7, 8, 6
    u, v = np.linspace(0, 1, (K - 1) * m + 1), np.linspace(0, 1, (L - 1) * n + 1)
    Q = np.zeros((len(v), len(u), 3))
    for i, t in enumerate(v):
        onda = 0.030 * np.sin(u * 6.5 + t * 3.4) * (0.25 + t)
        Q[i] = np.c_[fora * (0.022 + u * (larg - 0.022)), onda, np.full(len(u), z0 - t * alto)]
    N = na_mao(Q.reshape(-1, 3).copy(), "R").reshape(Q.shape)
    o = folha_de(list(N))
    # a barra em rabo de andorinha
    tt, uu = np.repeat(v, len(u)), np.tile(u, len(v))
    recorta(o, na_grade(N, tt - (0.80 + 0.20 * np.abs(uu - 0.5) * 2)))
    em = lambda q: np.stack([((q - c0) @ b[:, 0]) * fora / larg, (z0 - (q - c0) @ b[:, 2]) / alto], 1)  # noqa: E731

    def des(q, no, t):
        x, y = em(q).T
        s_ = _simbolo((x - 0.5) * larg * -fora * np.sign(b[0, 0]) * -1, (0.40 - y) * alto, 0.205)
        faixa = np.maximum(passo(0.020, 0.016, np.abs(y - 0.075)), passo(0.012, 0.008, np.abs(y - 0.120)))
        return np.maximum(s_, faixa)

    gr = Grade(N[::n, ::m].copy(), "capa", "arma.R", False, 0.0, 0.03, 0.9, 0.02, "bandeira")
    out.append(Peca(o, "a", "pano", "mao", "tela", 0.7, beira=[(0.006, 0.026, 0, 1)], zona2="b", estampa=des, grade=gr, teto=3600, cobre=False))
    # argolas que prendem o pano
    for x in np.linspace(0.06, larg - 0.04, 6):
        out.append(M(tubo([(fora * x, 0.021 * math.cos(k), z0 + 0.012 + 0.024 * math.sin(k)) for k in np.linspace(0, 2 * math.pi, 14)], 0.0042, 5), "m", teto=70))
    for i, (x, comp) in enumerate(((0.012, 0.62), (0.030, 0.48))):
        p0 = np.array([-fora * x, 0.0, 1.44])
        c = [p0, p0 + [-fora * 0.07, 0.03 * i, -0.05], p0 + [-fora * (0.10 + 0.03 * i), 0.02, -comp * 0.55], p0 + [-fora * (0.08 + 0.05 * i), 0.0, -comp]]
        out.append(M(fita(curva(c, 18), np.broadcast_to([0, 1.0, 0], (18, 3)), 0.040, 0.004), "p", "pano", mole=(f"fita{i}", c, 5), teto=160))
    return out


# ================================================================ RETROSPECTIVA DE 2026: GUARDIÃO DA VIRADA
def _fogo_na_roupa(al, c, raio, zona, n=16, frente=True, semente=1, grade=None, pesos=None, off=0.008, parte="cima"):
    """Um fogo de artifício bordado de luz: raios finos que se abrem de um ponto, cada um com a sua faísca na ponta."""
    r = np.random.default_rng(semente)
    out, pontas_ = [], []
    for i in range(n):
        a = 2 * math.pi * (i + r.uniform(-0.15, 0.15)) / n
        h = raio * (1.0 if i % 2 else 0.68) * r.uniform(0.92, 1.08)
        q = [(c[0] + math.sin(a) * h * k, c[1] + math.cos(a) * h * k - 0.10 * raio * k * k) for k in (0.16, 0.58, 1.0)]
        l_ = [x for x in risco(al, q, off, frente, 9) if x is not None]
        if len(l_) > 4:
            l_ = np.array(l_)
            out.append(tubo(l_, np.linspace(0.0022, 0.0042, len(l_)), 5))
            pontas_.append(esfera(l_[-1], 0.0078 if i % 2 else 0.0062, 8, 6))
    k = {"pesos": pesos} if grade is None else {"grade": grade}
    return [Peca(junta(out + pontas_), zona, "luz", parte, plana=True, teto=1400, cobre=False, **k)]


VIRADA = {"a": ("Linho branco", "#fbf8f0"), "b": ("Ouro", "#eab94a"), "f": ("Forro", "#f0c766"), "h": ("Camisa", "#f3e9d4"), "g": ("Faíscas", "#ffe9a8"), "n": ("Fogos rosa", "#ff5c9e"), "u": ("Fogos azuis", "#4cb6ff"), "v": ("Fogos verdes", "#62e08a"), "c": ("Calça", "#f8f4e8"), "d": ("Sapato", "#f3ecdc"), "s": ("Sola", "#d9a93f"), "m": ("Metal", "#eab94a")}


@peca("roupa-virada", VIRADA, cano=0.52, **FARDA)
def virada_():
    galao = [(0.005, 0.022, 0, 1), (0.032, 0.037, 0, 1), (0.046, 0.048, 0, 1)]
    def chuva(q, n, t):  # poeira de ouro que adensa na barra
        r = np.random.default_rng(8)
        P_ = np.c_[r.uniform(-0.75, 0.75, 1500), r.uniform(-0.60, 0.70, 1500), 0.46 + 1.0 * r.uniform(0, 1, 1500) ** 2.2]
        d, i = cKDTree(P_).query(q)
        k = 0.0035 + 0.0062 * ((i * 7919) % 97) / 97
        return passo(k, k * 0.72, d)
    j, tr, m = casaca("a", "b", "f", 0.105, 0.56, manga=1.18, gola="pe", alto=0.090, galao=galao, vao=0.62, larg_=0.24, pregas=6, folga=0.040, sobra=0.12, estampa=chuva, corte=lambda a, t: 0.93 + 0.07 * np.abs(np.cos(a * 2.0)))
    al = Alvo(tr)
    sai = next(x for x in j if x.grade is not None)
    asa_ = Alvo(sai.obj, tr)
    # fogos bordados: no peito, nas costas e na barra do casaco
    for (x, z, raio, zona, fr, sm, na) in ((0.170, 2.235, 0.085, "n", True, 1, None), (-0.185, 2.090, 0.070, "u", True, 2, None), (-0.02, 2.215, 0.185, "g", False, 3, None), (0.120, 2.010, 0.095, "n", False, 4, None), (-0.135, 2.040, 0.080, "u", False, 5, None)):
        j += _fogo_na_roupa(al, (x, z), raio, zona, 18 if raio > 0.15 else 14, fr, sm)
    for (x, z, raio, zona, fr, sm) in ((0.310, 1.02, 0.135, "u", True, 6), (-0.315, 1.18, 0.120, "n", True, 7), (0.300, 1.42, 0.080, "v", True, 8), (0.02, 1.22, 0.190, "g", False, 9), (-0.250, 0.98, 0.130, "n", False, 10), (0.275, 0.94, 0.120, "u", False, 11), (0.215, 1.46, 0.085, "v", False, 12), (-0.215, 1.50, 0.080, "g", False, 13)):
        j += _fogo_na_roupa(asa_, (x, z), raio, zona, 16, fr, sm, sai.grade)
    v, _ = debaixo("h", j, 0.115, "careca", 0.014, 1.79, 0.35)
    j += v
    # colar de contas de várias voltas
    r = np.random.default_rng(4)
    for i, (baixo, larg) in enumerate(((2.385, 0.092), (2.300, 0.104), (2.215, 0.112))):
        p_ = refaz(volta_no_pescoco(baixo, larg, folga=0.036), 58 + 12 * i)[:-1]
        cores = {"g": [], "n": [], "u": [], "v": [], "a": []}
        for q_, x in enumerate(p_):
            cores["gangugav"[(q_ // (1 + i % 2)) % 8] if i != 1 else ("a", "g")[q_ % 2]].append(esfera(x, 0.0088 if q_ % 6 else 0.0118, 8, 6))
        j += [Peca(junta(o), z, "placa", plana=True, pesos=_peso_do_peito, teto=1500, cobre=False) for z, o in cores.items() if o]
    # ombreiras em sol: lâminas de ouro que se abrem para cima e para fora, com a faísca na ponta
    for s in (1, -1):
        e, w = ombro(s, 0.152), peso_ombro(s)
        j += ombreira(s, OMBROS["asa"], "b", "metal", 0.007, "a", 0.154)
        for fila, (n_, y_, comp, larg, z_) in enumerate(((7, 0.50, 0.215, 0.050, "b"), (6, 0.34, 0.150, 0.044, "a"))):
            u_ = np.linspace(-0.86, 0.86, n_)
            Q = [e.raio(e.projeta(u * s, y_)[0], 0) for u in u_]
            P_ = [x + k * (0.040 + 0.012 * fila) for x, k in Q]
            D_ = [np.array([s * (0.62 - 0.25 * abs(u)), 0.72 * u, 0.62 + 0.24 * (1 - abs(u))]) for u in u_]
            H_ = [comp * (1 - 0.30 * abs(u) ** 1.5) for u in u_]
            j.append(serie(P_, [k for _, k in Q], D_, H_, larg, z_, "metal" if z_ == "b" else "placa", levanta=0.20, treme=0, varia=0, pesos=w, forma={"curva_": 0.10, "cava": 0.45, "cheio": 0.35}))
            if fila == 0:
                for x, d, h, z in zip(P_, D_, H_, "gungnug"):
                    j.append(Peca(esfera(x + d / np.linalg.norm(d) * h * 1.02 + Q[3][1] * 0.030, 0.0135, 10, 8), z, "luz", plana=True, pesos=w, teto=140))
        a, k = e.raio(e.projeta(0, 0.10)[0], 0)
        j += gema(a + k * 0.058, k, 0.024, "g", "a", pesos=w)
        j += membro("antebraco", s, espelho([(0, 0.52), (1.5, 0.55), (1.55, 0.86), (0, 0.92)]), "b", "metal", fio=0.005, fio_zona="a", off=0.018, esp=0.009, bojo=0.004, passo=0.013)
    # faixa de ouro com as sete fitas da virada
    faixa_ = cinta(Alvo(tr, v[0].obj), "b", None, 1.880, 0.086, "cima", fivela_=False, classe="pano")
    ac = Alvo(faixa_[0].obj)
    j += faixa_ + cinta(ac, "a", None, 1.880, 0.018, "cima", fivela_=False, classe="pano", folga=0.002)
    j += emblema(ac, 0, 1.876, estrela_de(8, 0.42), "b", "metal", 0.070, off=0.018, esp=0.012, passo_=0.008, pesos="root")
    c, n = no_peito_de(ac, 1.876, 0, 0.036)
    j += gema(c, n, 0.024, "g", "b", pesos="root")
    for i, z in enumerate("gnuvbng"):
        x = -0.225 + 0.035 * i - (0.0 if i < 3 else 0.004 * i)
        p0 = no_peito_de(ac, 1.850, x, 0.016 + 0.004 * (i % 3))[0]
        comp = 0.50 + 0.13 * ((i * 5) % 4) / 3
        c_ = [p0, p0 + [-0.010, -0.014, -comp * 0.30], p0 + [-0.016 - 0.004 * i, 0.002, -comp * 0.68], p0 + [-0.020, 0.018, -comp]]
        q = curva(c_, 20)
        j.append(Peca(fita(q, np.broadcast_to([-0.30, -0.95, 0], q.shape), 0.028, 0.0035), z, "pano", plana=True, grade=Corda(c_, "root", f"fita{i}", 5), teto=120, cobre=False))
    # o resplendor: um fogo de artifício inteiro aberto atrás das costas, com as pontas caindo de leve
    o = np.array([0, 0.215, 2.270])
    r = np.random.default_rng(12)
    finos, bolas = {"b": [], "g": []}, {"g": [], "n": [], "u": [], "v": []}
    for fila, (n_, comp, tras, grosso) in enumerate(((31, 0.960, 0.30, 0.0062), (30, 0.700, 0.22, 0.0054), (23, 0.440, 0.15, 0.0050))):
        for i in range(n_):
            a = math.radians(-152 + 304 * (i + 0.5 * (fila == 1)) / (n_ - 1 + (fila == 1)))
            h = comp * (0.86 + 0.14 * math.cos(a * 1.0)) * r.uniform(0.95, 1.05) * (1.0 if i % 2 else 0.90)
            t = np.linspace(0.10, 1, 16)
            c_ = o + np.c_[np.sin(a) * h * t, tras * np.sin(t * 1.35), np.cos(a) * h * t - 0.20 * h * t**2.6]
            finos["b" if (i + fila) % 2 else "g"].append(tubo(c_, grosso * (0.45 + 0.9 * np.sin(t * math.pi * 0.92)) * (1 - 0.35 * t), 5))
            z = "gnguvgnug"[(i + 2 * fila) % 9]
            bolas[z].append(esfera(c_[-1], (0.0175, 0.0150, 0.0125)[fila], 9, 7))
            for k_ in (0.62, 0.80):  # faíscas que ficaram pelo caminho
                if (i + fila) % 2:
                    bolas["g"].append(esfera(c_[int(k_ * 15)] + r.normal(0, 0.012, 3), 0.0066, 6, 4))
    k = dict(parte="costas", plana=True, pesos="spine01", cobre=False)
    j += [Peca(junta(finos["b"]), "b", "metal", teto=4200, **k), Peca(junta(finos["g"]), "g", "luz", teto=4200, **k)] + [Peca(junta(x), z, "luz", teto=3200, **k) for z, x in bolas.items() if x]
    j.append(Peca(tubo(o + np.c_[np.sin(np.linspace(0, 2 * math.pi, 40)) * 0.135, np.full(40, -0.010), np.cos(np.linspace(0, 2 * math.pi, 40)) * 0.135], 0.0100, 8), "b", "metal", teto=600, **k))
    p_, k = nas_costas_de(al, 2.270, 0, 0.030)
    j += [Peca(q.obj, q.zona, q.classe, "costas", plana=True, pesos="spine01", tom=q.tom, teto=600, cobre=False) for q in emblema(al, 0, 2.270, estrela_de(8, 0.42), "b", "metal", 0.082, False, off=0.018, esp=0.014, passo_=0.008) + gema(p_, k, 0.030, "g", "b", pesos="spine01")]
    c, _ = calca("c", (0.010, 0.022, 0.024, 0.014), 1.98, 1.90, 0.05, "sarja")
    c[0].estampa, c[0].zona2 = (lambda q, n, t: passo(0.013, 0.010, np.abs(q[:, 1] - 0.020)) * (np.abs(q[:, 0]) > 0.12)), "b"
    b = bota("d", "s", 0.52, folga=0.014, costura=False, vira=(0.050, "b"), bico=0.035, salto=0.022)
    return j + c + b


@peca("chapeu-virada", {"m": ("Ouro", "#eab94a"), "g": ("Faíscas", "#ffe9a8"), "n": ("Fogos rosa", "#ff5c9e"), "u": ("Fogos azuis", "#4cb6ff")}, 64, **aperta(2.958, (0.176, 0.198, 9.0), 0.016))
def chapeu_virada():
    """Aro fino de ouro com um fogo de artifício estourando de um lado."""
    out = [P(volta(0.178, 0.199, 2.955, 0.014, 0.008, tomba=0.018), "m", "metal", plana=True, teto=900)]
    c = np.array([0.150, -0.150, 2.985])
    n = np.array([0.72, -0.62, 0.32])
    n /= np.linalg.norm(n)
    b = para(n, (0, 0, 1))
    r = np.random.default_rng(6)
    raios_, faiscas = [], {"g": [], "n": [], "u": []}
    for i in range(26):
        a = 2 * math.pi * i / 26
        abre = (0.95, 0.60, 0.28)[i % 3]
        d = (b[:, 0] * math.cos(a) + b[:, 1] * math.sin(a)) * abre + n * (1.05 - abre * 0.72) + [0, 0, 0.16]
        d /= np.linalg.norm(d)
        h = (0.150, 0.185, 0.130)[i % 3] * r.uniform(0.9, 1.12)
        q = np.array([c + d * h * k - np.array([0, 0, 0.055 * h / 0.15]) * k * k * 0.5 for k in np.linspace(0.05, 1, 8)])
        raios_.append(tubo(q, np.linspace(0.0024, 0.0046, 8), 5))
        faiscas["gnu"[i % 3]].append(esfera(q[-1], 0.0098, 8, 6))
    out.append(P(junta(raios_), "g", "luz", plana=True, teto=1800))
    out += [P(junta(o), z, "luz", plana=True, teto=900) for z, o in faiscas.items()]
    out += _joia(c, n, 0.026, "g", "m")
    for i, x in enumerate((-1.25, -0.80, -0.38)):  # estrelinhas ao longo do aro
        p0 = np.array([math.sin(x) * 0.186, -0.012 - math.cos(x) * 0.207, 2.955 + 0.018 * math.cos(x)])
        out += _joia(p0, (math.sin(x), -math.cos(x), 0), 0.009, "nug"[i], "m")
    return out


@peca("mao-virada", {"a": ("Haste", "#eab94a"), "d": ("Punho", "#fbf8f0"), "g": ("Faíscas", "#ffe9a8"), "n": ("Fogos rosa", "#ff5c9e"), "u": ("Fogos azuis", "#4cb6ff"), "p": ("Fitas", "#fbf8f0")}, 128, **arma("magia", pontas=[(0, 0, 0.98), (0, 0, -0.24)], boca=[0.78, 0.0]))
def mao_virada():
    """Estrelinha: uma vela de faíscas do tamanho de um cetro."""
    out = [vara(-0.22, 0.60, 0.0125, "a", classe="metal", trama_=None), cabo(-0.13, 0.11, 0.0205, "d")] + [anel_na_vara(z, 0.024, 0.018, "a") for z in (-0.145, 0.125)] + pomo(-0.20, 0.024, "a", "R", "g")
    c = np.array([0, 0, 0.78])
    r = np.random.default_rng(9)
    k = np.arange(60) + 0.5
    f, a = np.arccos(1 - 2 * k / 60), math.pi * (1 + 5**0.5) * k
    D = np.c_[np.cos(a) * np.sin(f), np.sin(a) * np.sin(f), np.cos(f)]
    raios_, fa = [], {"g": [], "n": [], "u": []}
    for i, d in enumerate(D):
        h = (0.205, 0.150, 0.115)[i % 3] * r.uniform(0.88, 1.12)
        raios_.append(tubo([c + d * 0.030, c + d * h * 0.55, c + d * h], [0.0034, 0.0040, 0.0010], 5))
        fa["gnu"[i % 3]].append(esfera(c + d * (h + 0.014 * (i % 2)), (0.0085, 0.0100, 0.0070)[i % 3], 7, 5))
    out += [M(esfera(c, 0.046, 18, 12), "g", "luz", teto=360), M(junta(raios_), "g", "luz", teto=1500)] + [M(junta(o), z, "luz", teto=900) for z, o in fa.items()]
    for s in (1, -1):  # dois braços que abraçam a faísca
        q = curva([(0, s * 0.012, 0.56), (0, s * 0.078, 0.63), (0, s * 0.098, 0.74), (0, s * 0.070, 0.86)], 18)
        out.append(M(tubo(q, np.linspace(0.0105, 0.0030, 18), 7), "a", teto=220))
    out.append(M(torno([(0.013, 0.50), (0.026, 0.53), (0.020, 0.57), (0.011, 0.60)], 14), "a", teto=180))
    for i, comp in enumerate((0.40, 0.30)):
        q = [(0.0, 0.014, 0.50), (0.012, 0.060 + 0.02 * i, 0.44), (0.010, 0.080 + 0.03 * i, 0.50 - comp)]
        out.append(M(fita(curva(q, 14), np.broadcast_to([1.0, 0, 0], (14, 3)), 0.030, 0.0035), "p" if i else "n", "pano", mole=(f"fita{i}", q, 4), teto=140))
    return out


if __name__ == "__main__":
    roda(sys.argv[1:])
