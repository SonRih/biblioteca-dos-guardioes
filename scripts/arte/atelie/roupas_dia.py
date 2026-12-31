"""python roupas_dia.py [nomes…] — dia a dia, trabalho e esporte."""

import sys

from alfaiate import *  # noqa: F403

JEANS, PRETO, BRANCO, METAL = "#2f3a55", "#1d1d24", "#f2efe8", "#c9ccd4"
TENIS = {"d": ("Tênis", "#e9e6e0"), "e": ("Detalhe do tênis", "#23272f"), "s": ("Sola", "#e9e6e0"), "t": ("Entressola", "#ffffff"), "l": ("Cadarço", "#ffffff")}
FORA = lambda z: {"aba": {"altura": z, "dentro": False}}  # noqa: E731
DENTRO = {"aba": {"altura": 1.6, "dentro": True}}
CALCA = BARRA(1.93) | {"cos": 1.885}


def tenis_(**k):
    return tenis("d", "e", "s", "e", **k)


def emblema(p, cx, cz, r, forma):
    """Desenho chapado no peito: `forma(u, v)` positiva dentro, com u e v de -1 a 1."""
    u, v = (p[:, 0] - cx) / r, (p[:, 2] - cz) / r
    dentro = (np.abs(u) < 1.2) & (np.abs(v) < 1.2) & (p[:, 1] < 0.02)
    return np.where(dentro, passo(-0.03, 0.03, forma(u, v)), 0)


def escudo_(u, v):
    alto = 0.92 - 0.10 * np.cos(u * math.pi)
    baixo = -0.95 + 0.95 * np.clip(np.abs(u) / 0.80, 0, 1) ** 2.0
    fora = np.minimum(np.minimum(alto - v, v - baixo), 0.80 - np.abs(u))
    miolo = np.minimum(np.minimum(alto - 0.18 - v, v - baixo - 0.22), 0.62 - np.abs(u))
    cruz = np.maximum(0.11 - np.abs(u), 0.11 - np.abs(v - 0.08))
    return np.maximum(np.minimum(fora, -miolo), np.minimum(miolo, cruz))


def controle_(u, v):
    corpo = 0.40 - np.maximum(np.abs(v) * 1.0, np.abs(u) - 0.42)
    alca = 0.30 - np.hypot(np.abs(u) - 0.62, (v + 0.16) * 0.80)
    fora = np.maximum(np.minimum(corpo, 0.95 - np.abs(u)), alca)
    cruz = np.minimum(np.maximum(0.055 - np.abs(u + 0.45), 0.055 - np.abs(v - 0.05)), 0.18 - np.maximum(np.abs(u + 0.45), np.abs(v - 0.05)))
    bot = np.max([0.062 - np.hypot(u - 0.45 - a, v - 0.05 - b) for a, b in ((0.12, 0), (-0.12, 0), (0, 0.12), (0, -0.12))], 0)
    return np.minimum(fora, -np.maximum(cruz, bot))


@peca("roupa-guardiao", {"a": ("Moletom", "#4a5468"), "b": ("Mangas e forro", "#23272f"), "k": ("Cordão", "#f0a63a"), "o": ("Emblema", "#f0a63a"), "c": ("Calça", JEANS), **TENIS, "m": ("Metal", METAL)}, cano=0.29, **CALCA, **FORA(1.60))
def guardiao():
    p, _ = moletom()
    p[0].estampa, p[0].zona2, p[0].risca = lambda q, n, t: emblema(q, 0.115, 2.23, 0.062, escudo_), "o", 0.15
    return p + calca()[0] + tenis_()


@peca("roupa-moletom", {"a": ("Moletom", "#f0932b"), "b": ("Faixa", BRANCO), "f": ("Forro", "#2b2e3a"), "c": ("Calça", "#3a3f4e"), **TENIS, "m": ("Zíper", METAL)}, cano=0.29, **CALCA, **FORA(1.60))
def moletom_():
    """De zíper, com faixa larga no peito e nas mangas."""
    p, tt = moletom("a", "a", True, "f", bolso_=False, cordao=False)
    faixa = lambda q, n, t: np.where(np.abs(q[:, 0]) < 0.30, passo(2.10, 2.104, q[:, 2]) * passo(2.226, 2.222, q[:, 2]), passo(1.16, 1.165, longe_no_braco(q)) * passo(1.50, 1.495, longe_no_braco(q)))  # noqa: E731
    for q in p[:2]:
        q.estampa, q.zona2, q.risca = faixa, "b", 0.20
    al = Alvo(p[0].obj)
    p += carcela(al, 1.64, 2.46, "a", 0.030) + ziper(al, lambda z: -0.004, 1.66, 2.45, "m", lados_=(1,))
    for s in (1, -1):
        p += bolso(al, s * 0.115, 1.78, 0.115, 0.12, "a", gira_=s * 0.25)
    return p + calca(folga=(0.014, 0.034, 0.038, 0.020), sobra=0.09, trama="tela")[0] + tenis_(alto=True)


@peca("roupa-camiseta", {"a": ("Camiseta", "#2b3350"), "g": ("Gola e estampa", "#f0932b"), "c": ("Calça", "#5a5546"), **TENIS, "m": ("Metal", METAL), "z": ("Cinto", "#3a2417")}, cano=0.36, **BARRA(1.88), cos=1.885, **FORA(1.66))
def camiseta():
    p, _ = camisa("a", manga=0.72, barra_=1.66, folga=0.032, sobra=0.09, estampa=lambda q, n, t: emblema(q, 0.0, 2.20, 0.115, controle_), zona2="g")
    p += gola_careca(copia(p[0].obj), "g")
    c, al = calca(folga=(0.012, 0.036, 0.042, 0.022), barra_=1.88, sobra=0.10, trama="sarja")
    al = Alvo(al)
    for s in (1, -1):  # bolsos cargo
        base = volta_de(J["upperleg01.L" if s > 0 else "upperleg01.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"], (s, -0.30, 0))
        cast = lambda u, v, s=s, base=base: base(u * s, v)  # noqa: E731
        c += _faz(al, cast, [(-0.60, 0.30), (0.60, 0.30), (0.60, 0.50), (-0.60, 0.50)], (0.13, 1), "c", "pano", "baixo", 0, None, off=0.020, esp=0.022, bojo=0.008, passo=0.016)
        c += _faz(al, cast, [(-0.66, 0.285), (0.66, 0.285), (0.66, 0.345), (0, 0.370), (-0.66, 0.345)], (0.13, 1), "c", "pano", "baixo", 0, None, off=0.034, esp=0.012, passo=0.015)
    return p + c + tenis_(alto=True)


@peca("roupa-jaqueta", {"a": ("Jaqueta", "#1f1c22"), "b": ("Camiseta", "#8c1f28"), "c": ("Calça", "#23242c"), "d": ("Bota", "#1b1719"), "s": ("Sola", "#0f0d0e"), "m": ("Zíper e fivelas", METAL), "l": ("Cadarço", "#0f0d0e")}, cano=0.50, **CALCA, **FORA(1.76))
def jaqueta_():
    """Couro de motociclista: gola larga, zíper torto, ombreiras e cinto."""
    j, t, m = jaqueta("a", None, 0.075, 1.78, 1.94, 0.040, 0.10)
    al = Alvo(t)
    j += punhos(m, "a", 0.040, 0.94, 0.008, "couro", "couro") + gola_paleto(t, "a", 0.050, classe="couro") + lapela(al, "a", 0.115, 2.08, 0.075, classe="couro")
    j += ziper(al, lambda z: 0.055 + 0.05 * float(np.clip((2.45 - z) / 0.7, 0, 1)), 1.80, 2.12) + bolso(al, 0.155, 2.12, 0.085, 0.012, "m", "metal", trama=None) + bolso(al, -0.160, 1.93, 0.10, 0.012, "m", "metal", trama=None, gira_=0.35) + bolso(al, 0.160, 1.93, 0.10, 0.012, "m", "metal", trama=None, gira_=-0.35)
    for s in (1, -1):  # ombreira com botão
        e = ombro(s, 0.115, 0.0, -0.02, (0.35, -0.05, 0.95))
        j += _faz(al, lambda u, v, s=s: (np.array([s * (0.165 + v), 0.005 + u, 3.2]), np.array([0, 0, -1.0])), [(-0.026, -0.05), (0.026, -0.05), (0.022, 0.085), (-0.022, 0.085)], (1, 1), "a", "couro", "cima", 0, None, off=0.010, esp=0.010, passo=0.012, alisa_=2)
        _ = e
    b, _ = camisa("b", manga=0.3, barra_=1.72, folga=0.016, sobra=0.05, costura=False)
    b = por_baixo(b + gola_careca(copia(b[0].obj), "b", 0.022), j)
    return j + b + calca(folga=(0.010, 0.014, 0.016, 0.014), sobra=0.06, trama="jeans")[0] + bota("d", "s", 0.50, cadarco="l", fivelas=(0.40,), salto=0.02, trama="couro")


@peca("roupa-colegial", {"a": ("Corpo", "#2b3350"), "b": ("Mangas", BRANCO), "g": ("Punhos e letra", "#f0932b"), "h": ("Camiseta", "#e9e6df"), "c": ("Calça", "#3a4a78"), **TENIS, "m": ("Botões", METAL)}, cano=0.29, **CALCA, **FORA(1.70))
def colegial():
    j, t, m = jaqueta("a", "b", 0.030, 1.76, 1.92, 0.046, 0.12, "pano", "tela")
    j[1].classe, j[1].trama = "couro", "couro"
    j[0].estampa, j[0].zona2, j[0].risca = lambda q, n, t_: np.maximum(emblema(q, 0.130, 2.20, 0.060, _letra_g), 0), "g", 0.2
    al = Alvo(t)
    linha = [q for q in beiras(t) if len(q) > 60]
    j += punhos(m, "g") + [Peca(canelado(_boca_do_pescoco(t), (0, -0.2, 1), 0.040, 0.95, 0.008, 72, 4), "g", trama="malha", dobra=0.3, teto=700)]
    j += _barra_aberta(t, "g") + fecha_com(al, np.linspace(1.84, 2.38, 5), "m", 0.050)
    _ = linha
    for s in (1, -1):
        j += bolso(al, s * 0.145, 1.90, 0.030, 0.13, "b", "couro", trama="couro", gira_=s * 0.30)
    b, _ = camisa("h", manga=0.3, barra_=1.70, folga=0.016, sobra=0.05, costura=False)
    b = por_baixo(b + gola_careca(copia(b[0].obj), "h", 0.022), j)
    return j + b + calca()[0] + tenis_()


def _letra_g(u, v):
    r = np.hypot(u, v)
    anel_ = np.minimum(0.92 - r, r - 0.52)
    boca = np.where((u > 0) & (v > -0.02) & (v < 0.42), -1.0, 1.0)
    traco = np.minimum(np.minimum(0.92 - u, u - 0.05), 0.17 - np.abs(v + 0.12))
    return np.maximum(np.minimum(anel_, boca), traco)


def _barra_aberta(o, zona, alto=0.070, aperta=0.985):
    """Barra canelada que acompanha a frente aberta."""
    q = max(beiras(o), key=len)
    low = q[:, 2].min()
    base = q[(q[:, 2] < low + 0.035)]
    a = np.arctan2(base[:, 0], -(base[:, 1] - 0.02)) % (2 * math.pi)
    base = base[np.argsort(a)]
    base = refaz(base, 90)
    fora = base - [0, 0.02, 0]
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    linhas = [base + fora * (0.013 * math.sin(math.pi * (0.1 + 0.8 * t)) - 0.02 * t) * 1.0 - np.array([0, 0, alto * t]) for t in np.linspace(-0.08, 1, 6)]
    r = folha_de(linhas)
    virada(r)
    return [Peca(r, zona, trama="malha", dobra=0.3, teto=1100)]


@peca("roupa-xadrez", {"a": ("Xadrez", "#a83232"), "b": ("Listras", "#23242c"), "h": ("Camiseta", "#e9e6df"), "c": ("Calça", "#3a4a78"), "d": ("Bota", "#7a4a26"), "s": ("Sola", "#d8c39a"), "l": ("Cadarço", "#e0b050"), "z": ("Cinto", "#4a2f20"), "m": ("Metal", METAL)}, cano=0.42, **CALCA, **FORA(1.62))
def xadrez():
    quad = lambda q, n, t: np.clip(0.55 * passo(0.55, 0.62, np.abs(np.sin(t[:, 0] * 26))) + 0.55 * passo(0.55, 0.62, np.abs(np.sin(t[:, 1] * 26))) - 0.15 + 0.5 * passo(0.985, 0.995, np.abs(np.sin(t[:, 0] * 26 + 0.7))) + 0.5 * passo(0.985, 0.995, np.abs(np.sin(t[:, 1] * 26 + 0.7))), 0, 1)  # noqa: E731
    o = corpo_pano(0.036, 1.64, 1.36, 1, 3)
    recorta(o, decote(2.45, 2.555))
    recorta(o, aberta(lambda z: 0.050 + 0.07 * np.clip((2.45 - z) / 0.8, 0, 1)))
    cai(o, 0.11, 24, 0.022)
    solta_barra(o)
    divide(o, 1)
    p = [Peca(o, "a", trama="tela", estampa=quad, zona2="b", pesponto=[(0.012, 0.012)], teto=8500)]
    al = Alvo(so_tronco(o))
    p += colarinho(o, "a", 0.052, 0.024, 0.060, 0.044) + bolso(al, 0.145, 2.20, 0.095, 0.105, "a", tampa=True, botao_="m") + bolso(al, -0.145, 2.20, 0.095, 0.105, "a", tampa=True, botao_="m")
    for q in beiras(o):  # manga dobrada
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            p.append(Peca(canelado(q, J[f"lowerarm01.{s}"] - J[f"wrist.{s}"], 0.050, 1.10, 0.012, 48, 5), "a", trama="tela", estampa=quad, zona2="b", dobra=0.4, teto=700))
    b, _ = camisa("h", manga=0.3, barra_=1.72, folga=0.014, sobra=0.05, costura=False)
    b = por_baixo(b + gola_careca(copia(b[0].obj), "h", 0.022), p)
    c, al = calca(folga=(0.012, 0.022, 0.024, 0.026))
    return p + b + c + bota("d", "s", 0.42, cadarco="l", salto=0.012, biqueira="d")


@peca("roupa-macacao", {"a": ("Jeans", "#3f5a8c"), "h": ("Camiseta", BRANCO), "i": ("Listras", "#d23b2c"), "m": ("Fivelas", "#d9a93f"), **TENIS}, cano=0.29, **BARRA(1.80), cos=1.93, **DENTRO)
def macacao():
    listra = lambda q, n, t: passo(-0.05, 0.05, np.sin(t[:, 0] * 78))  # noqa: E731
    p, tr = camisa("h", manga=0.95, barra_=1.70, folga=0.026, sobra=0.08, estampa=listra, zona2="i")
    p += gola_careca(copia(p[0].obj), "i")
    c, al = calca("a", (0.030, 0.036, 0.040, 0.030), 1.80, 1.93, 0.10)
    corpo_ = Alvo(tr, al)
    b = placa(corpo_, plano(0, 0), espelho([(0, 2.30), (0.105, 2.30), (0.125, 2.22), (0.160, 1.98), (0.215, 1.88), (0, 1.86)]), 0.010, 0.012, passo=0.018, alisa_=4)
    c.append(Peca(b[0], "a", trama="jeans", parte="baixo", dobra=0.4, pesponto=[(0.012, 0.012)], teto=1200))
    c += [q for q in bolso(corpo_, 0, 2.12, 0.12, 0.13, "a", trama="jeans", parte="baixo", off=0.019)]
    for s in (1, -1):
        c += correia(corpo_, (s * 0.42, 2.26), (s * 2.80, 2.02), "a", 0.036, 0.008, "baixo", off=0.008, classe="pano") if False else _alca(corpo_, s, "a")
        q, n = corpo_.raio((s * 0.085, -1.2, 2.265), (0, 1, 0))
        c.append(Peca(fivela(q + n * 0.024, n, 0.042, 0.046, 0.005), "m", "metal", "baixo", plana=True))
    c += cinta(Alvo(al), "a", None, 1.90, 0.045, fivela_=False, classe="pano")
    for q in beiras(al):
        if q[:, 2].mean() < 0.6:
            c.append(Peca(canelado(q, (0, 0, 1), 0.070, 1.06, 0.012, 48, 5), "a", trama="jeans", dobra=0.3, parte="baixo", teto=600))
    return p + c + tenis_() + meias("h", 0.44)


def _alca(alvo, s, zona, larg=0.036, parte="baixo", classe="pano", frente=(0.085, 2.27), tras=(0.05, 1.98), off=0.010):
    """Suspensório: sobe pelo peito, passa no ombro e desce nas costas."""
    pts, ns = [], []
    for t in np.linspace(0, 1, 40):
        ang = math.pi * t  # da frente, por cima, até as costas
        y = -math.cos(ang)
        x = s * np.interp(t, (0, 0.5, 1), (frente[0], 0.125, tras[0]))
        z = np.interp(t, (0, 0.5, 1), (frente[1], 2.46, tras[1]))
        w = np.array([0, y, 1.35 * math.sin(ang)])
        w /= np.linalg.norm(w)
        c = np.array([x, 0.02, min(z, 2.36)])
        q, n = alvo.raio(c + w * 0.6, -w, 0.8)
        if q is None:
            continue
        pts.append(q)
        ns.append(n if n @ w > 0 else -n)
    pts, ns = np.array(pts), suaviza(np.array(ns), 5)
    return [Peca(fita(suaviza(pts + ns * off, 8), ns, larg, 0.008), zona, classe, parte, "jeans" if classe == "pano" else "couro", 0, teto=700, quina=False)]


@peca("roupa-vestido", {"a": ("Vestido", "#8c2f5a"), "b": ("Gola e barra", "#f2e6d8"), "o": ("Cinto", "#d9a93f"), "k": ("Meia-calça", "#2a2230"), "d": ("Bota", "#3a2026"), "s": ("Sola", "#1b1114"), "m": ("Metal", "#d9a93f")}, cano=0.52, **BARRA(2.0), cos=1.80, **FORA(1.84))
def vestido():
    p, tr = camisa("a", manga=1.20, barra_=1.92, folga=0.016, sobra=0.05, gola=(2.44, 2.55), costura=True)
    p += colarinho(copia(p[0].obj), "b", 0.018, 0.012, 0.050, 0.050)
    al = Alvo(tr)
    p += fecha_com(al, np.linspace(2.06, 2.38, 5), "m", 0, 0.009)
    for q in beiras(p[0].obj):
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            p.append(Peca(canelado(q, J[f"wrist.{s}"] - J[f"lowerarm01.{s}"], 0.030, 0.92, 0.008, 48, 4), "b", trama="tela", dobra=0.3, teto=500))
    p += saia(al, 1.95, 1.12, 0.24, 16, 6, 8, 0.030, forro="b", beira=[(0.016, 0.030, 0, 1), (0.038, 0.044, 0, 1)], zona2="b")
    p += cinta(al, "o", "m", 1.955, 0.050, "cima", classe="pano")
    c, _ = calca("k", (0.004, 0.005, 0.005, 0.005), 2.0, 1.86, 0, "malha", costura=False, dobra=0)
    return p + c + bota("d", "s", 0.52, salto=0.045, cadarco="d", sobra=0.03)


@peca("roupa-jaleco", {"a": ("Jaleco", BRANCO), "b": ("Camisa", "#1fa39a"), "g": ("Gravata", "#23404a"), "c": ("Calça", "#3a3f4e"), "d": ("Sapato", "#3a2417"), "s": ("Sola", "#15100d"), "m": ("Botões", "#8f96a8"), "n": ("Meia", "#23272f")}, cano=0.21, **CALCA, **FORA(1.84))
def jaleco():
    j, t, m = jaqueta("a", None, 0.085, 1.80, 1.93, 0.038, 0.09, "pano", "tela", abre=lambda z: 0.075 + 0.06 * np.clip((2.45 - z) / 0.7, 0, 1))
    al = Alvo(t)
    j += lapela(al, "a", 0.110, 2.06, 0.090) + gola_paleto(t, "a") + bolso(al, 0.155, 2.20, 0.085, 0.095, "a") + punhos(m, "a", 0.030, 0.98, 0.006, "tela")
    s_ = saia(al, 1.83, 1.02, 0.09, 13, 5, 5, 0.016, vao=0.50, topo=0.004, zona="a")
    j += s_
    sa = Alvo(s_[0].obj)
    for s in (1, -1):
        j += [Peca(q.obj, q.zona, q.classe, "cima", q.trama, q.dobra, pesponto=q.pesponto, teto=q.teto, grade=s_[0].grade) for q in bolso(sa, s * 0.20, 1.66, 0.13, 0.14, "a")]
    b, bt = camisa("b", manga=0.3, barra_=1.70, folga=0.016, sobra=0.05, gola=(2.47, 2.56), costura=False)
    ab = Alvo(bt)
    b += colarinho(copia(b[0].obj), "b") + carcela(ab, 1.90, 2.44, "b") + _gravata(ab, "g")
    return j + por_baixo(b, j) + calca("c", (0.012, 0.022, 0.024, 0.024), trama="tela", vinco=True)[0] + sapato("d", "s") + meias()


def _gravata(alvo, zona="g", comp=0.52, larg=0.034, parte="cima", z=2.455):
    cast = plano(0, 0)
    no = placa(alvo, cast, [(-0.022, z), (0.022, z), (0.013, z - 0.048), (-0.013, z - 0.048)], 0.020, 0.018, 0.006, passo=0.009, alisa_=2)
    tira_ = placa(alvo, cast, [(-0.012, z - 0.044), (0.012, z - 0.044), (larg, z - comp * 0.88), (0, z - comp), (-larg, z - comp * 0.88)], 0.014, 0.010, 0.004, passo=0.014, alisa_=6)
    listra = lambda q, n, t: passo(-0.1, 0.1, np.sin((q[:, 0] + q[:, 2]) * 95) - 0.82)  # noqa: E731
    return [Peca(o[0], zona, "pano", parte, "sarja", 0.4, teto=400, estampa=listra, zona2="m", beira=[(0, 0.003, -0.15)]) for o in (no, tira_) if o]


# ---------------------------------------------------------------- trabalho
SAPATO = {"d": ("Sapato", "#2a1d16"), "s": ("Sola", "#15100d"), "n": ("Meia", "#23272f")}


def camisa_social(zona="b", manga=1.93, gravata="g", dentro=0.018, botoes="m", punho=True, sobra=0.06, barra_=1.66):
    b, bt = camisa(zona, manga=manga, barra_=barra_, folga=dentro, sobra=sobra, gola=(2.47, 2.56))
    ab = Alvo(bt)
    o = copia(b[0].obj)
    b += colarinho(o, zona) + carcela(ab, 1.72, 2.45, zona)
    b += _gravata(ab, gravata) if gravata else fecha_com(ab, np.linspace(1.86, 2.38, 6), botoes, 0, 0.0075)
    if punho and manga > 1.5:
        b += punhos(o, zona, 0.050, 0.96, 0.006, "tela")
    return b, bt, o


@peca("roupa-social", {"b": ("Camisa", "#dfe6f2"), "g": ("Gravata", "#23366e"), "c": ("Calça", "#2b2e3a"), "z": ("Cinto", "#2a1d16"), **SAPATO, "m": ("Metal", METAL)}, cano=0.21, **CALCA, **DENTRO)
def social():
    b, bt, _ = camisa_social()
    c, al = calca("c", (0.012, 0.022, 0.024, 0.022), trama="tela", vinco=True)
    return b + c + cinta(Alvo(al, bt), "z", "m", 1.865, 0.042) + sapato("d", "s") + meias()


@peca("roupa-colete", {"a": ("Colete", "#4a4f66"), "e": ("Costas do colete", "#23242c"), "b": ("Camisa", BRANCO), "g": ("Gravata", "#8c1f28"), "c": ("Calça", "#3a3f4e"), **SAPATO, "m": ("Botões", "#d9a93f")}, cano=0.21, **CALCA, **FORA(1.80))
def colete():
    b, bt, o = camisa_social("b", 1.32, punho=False, barra_=1.86)
    for q in beiras(o):
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            b.append(Peca(canelado(q, J[f"lowerarm01.{s}"] - J[f"wrist.{s}"], 0.055, 1.10, 0.012, 48, 5), "b", trama="tela", dobra=0.4, teto=600))
    v = _colete("a", "e")
    return por_baixo(b, v) + v + calca("c", (0.012, 0.022, 0.024, 0.022), trama="tela", vinco=True)[0] + sapato("d", "s") + meias()


def _colete(zona, costas, botoes="m", folga=0.034, v=0.26, classe="pano"):
    o = corpo_pano(folga, 1.78, 0, 1, 5)
    recorta(o, lambda p: np.abs(p[:, 0]) - 0.205 + 0.35 * np.clip(2.36 - p[:, 2], -0.1, 0.10))
    recorta(o, decote(2.46, 2.55, 0.165))
    recorta(o, lambda p: np.where(p[:, 1] < 0.0, p[:, 2] - (2.46 - v) - np.abs(p[:, 0]) * 1.75, -1.0))
    recorta(o, lambda p: np.where(p[:, 1] < 0.03, 1.83 - 0.10 * np.exp(-(((np.abs(p[:, 0]) - 0.055) / 0.05) ** 2)) - p[:, 2], -1.0))
    cai(o, 0.03, 14, 0.02)
    solta_barra(o, 0.044)
    divide(o, 1)
    al = Alvo(o)
    linha = linha_em_volta(o, lambda p: np.where(p[:, 1] < 0, p[:, 0] - 0.018, 1.0))
    f, t = reparte(o, lambda p: p[:, 1] - 0.015)
    out = [Peca(f, zona, classe, trama="sarja", pesponto=[(0.009, 0.011)], costuras=[(linha, 0.0018, -0.32, 0)], teto=2600, dobra=0.7), Peca(t, costas, classe, trama=None, teto=2000, dobra=0.7)]
    return out + fecha_com(al, np.linspace(1.84, 2.17, 5), botoes, 0, 0.010) + bolso(al, 0.12, 2.00, 0.085, 0.016, zona) + bolso(al, -0.12, 2.00, 0.085, 0.016, zona)


def paleto(zona="a", lap="a", camisa_="b", gravata="g", botoes="m", cruzado=False, barra_=1.56, classe="pano", bico=0.012, trama="sarja"):
    frente = (lambda z: np.where(z > 2.06, 0.012 + (z - 2.06) * 0.27, 0.010 + np.clip(1.86 - z, 0, 1) * 0.16)) if not cruzado else (lambda z: np.where(z > 2.06, (z - 2.06) * 0.27, 0.0) - 0.0001)
    o = corpo_pano(lambda p: 0.040 - 0.012 * float(passo(2.30, 2.50, p[2])), barra_, 1.94, 1, 4)
    recorta(o, decote(2.46, 2.56, 0.165))
    recorta(o, aberta(frente))
    cai(o, 0.05, 20, 0.022)
    solta_barra(o, 0.050)
    divide(o, 1)
    ombro_x = abs(J["upperarm01.L"][0]) + 0.006
    t, m = reparte(o, lambda p: np.abs(p[:, 0]) - ombro_x - 0.10 * np.clip(2.42 - p[:, 2], -0.05, 0.16))
    tt, mm, al = copia(t), copia(m), Alvo(t)
    dardo = linha_em_volta(t, lambda p: np.where((p[:, 1] < 0) & (p[:, 2] < 2.20), np.abs(p[:, 0]) - 0.125 - 0.03 * np.clip(1.95 - p[:, 2], 0, 1), 1.0))
    k = dict(trama=trama, dobra=0.75, pesponto=[(0.010, 0.011)])
    out = [Peca(t, zona, classe, teto=5200, costuras=[(dardo, 0.0014, -0.22, 0)], **k), Peca(m, zona, classe, teto=4000, **k)]
    out += lapela(al, lap, 0.108 if not cruzado else 0.130, 2.05, 0.014, pico=0.0 if not cruzado else 0.055) + gola_paleto(tt, lap)
    if cruzado:
        for x in (0.070, -0.070):
            out += fecha_com(al, (1.86, 1.98, 2.10), botoes, x, 0.0125)
    else:
        out += fecha_com(al, (1.90, 2.02), botoes, 0.006, 0.0125)
    out += bolso(al, 0.150, 1.80, 0.105, 0.040, zona, bico=0) + bolso(al, -0.150, 1.80, 0.105, 0.040, zona, bico=0) + bolso(al, 0.140, 2.215, 0.080, 0.016, zona, bico=0, gira_=0.12)
    p, n = al.raio((0.140, -1.2, 2.232), (0, 1, 0))
    lenco = placa(al, plano(0.140, 2.240), [(-0.030, -0.006), (0.030, 0.002), (0.022, 0.030), (0.004, 0.016), (-0.012, 0.036)], 0.012, 0.006, passo=0.008, alisa_=1)
    out.append(Peca(lenco[0], camisa_, plana=True, teto=80))
    b, bt, _ = camisa_social(camisa_, 0.3, gravata, 0.014, punho=False, sobra=0.03)
    for q in beiras(mm):  # um dedo de punho da camisa
        if abs(q[:, 0].mean()) > 0.5:
            s = "L" if q[:, 0].mean() > 0 else "R"
            out.append(Peca(canelado(q, J[f"wrist.{s}"] - J[f"lowerarm01.{s}"], 0.022, 0.90, 0.004, 40, 3), camisa_, trama="tela", dobra=0, teto=300))
    return out + por_baixo(b, out)


@peca("roupa-terno", {"a": ("Terno", "#23304f"), "b": ("Camisa", BRANCO), "g": ("Gravata", "#8c1f28"), "c": ("Calça", "#23304f"), **SAPATO, "m": ("Botões", "#15161c")}, cano=0.21, **CALCA, **FORA(1.58))
def terno():
    return paleto() + calca("c", (0.012, 0.022, 0.024, 0.022), trama="sarja", vinco=True)[0] + sapato("d", "s") + meias()


@peca("roupa-trespassado", {"a": ("Paletó", "#5a4a3c"), "l": ("Lapela", "#3a2e26"), "b": ("Camisa", "#e9e6df"), "g": ("Gravata", "#23404a"), "c": ("Calça", "#5a4a3c"), "r": ("Risca de giz", "#b9a88c"), **SAPATO, "m": ("Botões", "#d9a93f")}, cano=0.21, **CALCA, **FORA(1.58))
def trespassado():
    risca = lambda q, n, t: passo(0.990, 0.997, np.cos(t[:, 1] * 150)) * 0.8  # noqa: E731
    p = paleto("a", "l", cruzado=True)
    for q in p[:2]:
        q.estampa, q.zona2 = risca, "r"
    c = calca("c", (0.012, 0.022, 0.024, 0.022), trama="sarja", vinco=True, estampa=risca, zona2="r")[0]
    return p + c + sapato("d", "s") + meias()


@peca("roupa-tailleur", {"a": ("Blazer", "#7a2436"), "l": ("Lapela", "#4a1420"), "b": ("Blusa", BRANCO), "g": ("Laço", BRANCO), "c": ("Saia", "#7a2436"), "k": ("Meia-calça", "#2a2230"), "d": ("Sapato", "#2a1016"), "s": ("Sola", "#8c1f28"), "m": ("Botões", "#d9a93f")}, cano=0.18, **BARRA(1.0), cos=1.90, **FORA(1.62))
def tailleur():
    p = paleto("a", "l", gravata=None, barra_=1.62)
    al = Alvo(C.objeto())
    c, _ = calca("k", (0.004, 0.005, 0.005, 0.005), 2.0, 1.80, 0, "malha", costura=False, dobra=0)
    s = saia(Alvo(), 1.93, 1.18, 0.0, 14, 5, 0, 0, zona="c", parte="baixo", trama="sarja", topo=0.018, sobra=0.0, nome="lapis", rigidez=0.06, solta=0.35)
    _ = al
    return p + c + s + sapato("d", "s", 0.050, 0.050)


# ---------------------------------------------------------------- esporte
def bermuda(zona="c", ate=0.92, folga=(0.014, 0.050, 0.060, 0.060), faixa=None, zona2=None, sobra=0.10, trama="tela"):
    c, al = calca(zona, folga, ate, 1.885, sobra, trama, estampa=faixa, zona2=zona2)
    cos = canelado(anel(max(beiras(al), key=lambda q: q[:, 2].mean()), 96), (0, 0, -1), 0.040, 1.0, 0.010, 96, 4)
    return c + [Peca(cos, zona, parte="baixo", trama="malha", dobra=0.3, teto=700)], al


def numero(d, cx, cz, r, frente=True):
    """Algarismo de camisa, em blocos."""
    seg = {"0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg"}[d]
    caixas = {"a": (0, 0.85, 0.55, 0.15), "g": (0, 0, 0.55, 0.15), "d": (0, -0.85, 0.55, 0.15), "b": (0.42, 0.42, 0.14, 0.55), "c": (0.42, -0.42, 0.14, 0.55), "f": (-0.42, 0.42, 0.14, 0.55), "e": (-0.42, -0.42, 0.14, 0.55)}

    def f(q):
        u, v = (q[:, 0] - cx) / r * (1 if frente else -1), (q[:, 2] - cz) / r
        out = np.max([np.minimum(w - np.abs(u - x), h - np.abs(v - y)) for x, y, w, h in (caixas[s] for s in seg)], 0)
        return np.where((q[:, 1] < 0.02) == frente, passo(-0.03, 0.03, out), 0)

    return f


@peca("roupa-basquete", {"a": ("Uniforme", "#7a4fd0"), "b": ("Número e listras", "#f0b040"), "c": ("Bermuda", "#7a4fd0"), "k": ("Munhequeira", "#f0b040"), "n": ("Meia", BRANCO), **TENIS}, cano=0.36, **BARRA(0.92, True), cos=1.885, **FORA(1.62))
def basquete():
    n = [numero("2", -0.068, 2.10, 0.100), numero("3", 0.068, 2.10, 0.100), numero("2", 0.080, 2.14, 0.13, False), numero("3", -0.080, 2.14, 0.13, False)]
    est = lambda q, no, t: np.maximum(np.max([f(q) for f in n], 0), passo(0.215, 0.218, np.abs(q[:, 0])) * passo(0.25, 0.247, np.abs(q[:, 0])) * (q[:, 2] < 2.3))  # noqa: E731
    o = corpo_pano(0.034, 1.62, 0, 1, 4)
    recorta(o, lambda p: np.abs(p[:, 0]) - 0.185 + 0.50 * np.clip(2.40 - p[:, 2], -0.1, 0.02) - 0.45 * np.clip(2.32 - p[:, 2], 0, 0.3))
    recorta(o, decote(2.36, 2.50, 0.150))
    cai(o, 0.09, 24, 0.02)
    solta_barra(o)
    divide(o, 1)
    p = [Peca(o, "a", trama="tela", estampa=est, zona2="b", beira=[(0, 0.016, 0, 1)], teto=5200)]
    faixa = lambda q, no, t: passo(0.03, 0.026, np.abs(q[:, 1] - 0.0)) * (np.abs(q[:, 0]) > 0.16)  # noqa: E731
    c, _ = bermuda("c", 0.98, faixa=faixa, zona2="b")
    m = corpo_pano(0.012, 1.7, 2.0, 1, 0)
    recorta(m, lambda p: 1.72 - longe_no_braco(p))
    recorta(m, lambda p: -p[:, 0])
    return p + c + [Peca(m, "k", parte="maos", trama="trico", dobra=0.3, teto=700)] + tenis_(alto=True) + meias("n", 0.55)


@peca("roupa-futebol", {"a": ("Camisa", "#2f8f4a"), "b": ("Detalhes", "#f7dc3a"), "c": ("Calção", "#2f5fd0"), "n": ("Meião", BRANCO), "d": ("Chuteira", "#1d1d24"), "e": ("Detalhe da chuteira", "#f0932b"), "s": ("Travas", "#e9e6e0"), "t": ("Entressola", "#f0932b"), "l": ("Cadarço", "#ffffff")}, cano=0.26, **BARRA(0.62, True), cos=1.885, **FORA(1.60))
def futebol():
    n = [numero("1", 0.07, 2.12, 0.12, False), numero("0", -0.07, 2.12, 0.12, False), numero("1", -0.120, 2.18, 0.05), numero("0", -0.060, 2.18, 0.05)]
    est = lambda q, no, t: np.maximum(np.max([f(q) for f in n], 0), passo(0.05, 0.046, np.abs(longe_no_braco(q) - 0.66) * 1.0) * (np.abs(q[:, 0]) > 0.28))  # noqa: E731
    p, _ = camisa("a", manga=0.74, barra_=1.60, folga=0.032, sobra=0.09, estampa=est, zona2="b")
    p += gola_careca(copia(p[0].obj), "b")
    faixa = lambda q, no, t: passo(0.022, 0.018, np.abs(q[:, 1])) * (np.abs(q[:, 0]) > 0.16)  # noqa: E731
    c, _ = bermuda("c", 0.66, (0.014, 0.044, 0.052, 0.052), faixa, "b")
    m = pe(0.009, 0.94, 0, 0)
    recorta(m, lambda p: p[:, 2] - 0.92)
    divide(m, 1)
    listra = lambda q, no, t: passo(0.80, 0.803, q[:, 2]) * passo(0.86, 0.857, q[:, 2])  # noqa: E731
    return p + c + [Peca(m, "n", parte="pes", trama="malha", dobra=0.4, estampa=listra, zona2="b", teto=2600)] + tenis_(cano=0.25)


@peca("roupa-regata", {"a": ("Regata", "#e0457b"), "b": ("Detalhes", BRANCO), "c": ("Bermuda", "#23242c"), "k": ("Legging", "#3a3f4e"), "n": ("Meia", BRANCO), **TENIS}, cano=0.26, **BARRA(1.30), cos=1.885, **FORA(1.64))
def regata():
    o = corpo_pano(0.020, 1.64, 0, 1, 3)
    recorta(o, lambda p: np.abs(p[:, 0]) - 0.165 + 0.60 * np.clip(2.42 - p[:, 2], -0.1, 0.03) - 0.40 * np.clip(2.34 - p[:, 2], 0, 0.3))
    recorta(o, decote(2.34, 2.46, 0.140))
    cai(o, 0.07, 22, 0.02)
    solta_barra(o)
    divide(o, 1)
    est = lambda q, no, t: passo(-0.02, 0.02, 0.05 - np.abs(q[:, 2] - 2.02 - q[:, 0] * 0.9))  # noqa: E731
    p = [Peca(o, "a", trama="tela", estampa=est, zona2="b", beira=[(0, 0.010, -0.15)], teto=4600)]
    k, _ = calca("k", (0.006, 0.007, 0.007, 0.007), 1.32, 1.84, 0, None, costura=False, dobra=0)
    c, _ = bermuda("c", 0.52, (0.014, 0.036, 0.044, 0.044))
    return p + k + c + tenis_(cano=0.26) + meias("n", 0.40)


@peca("roupa-agasalho", {"a": ("Agasalho", "#23366e"), "b": ("Listras", BRANCO), "c": ("Calça", "#23366e"), "h": ("Camiseta", BRANCO), **TENIS, "m": ("Zíper", METAL)}, cano=0.29, **BARRA(1.90), cos=1.885, **FORA(1.64))
def agasalho():
    tres = lambda x: passo(0.35, 0.45, np.sin(x * 2 * math.pi / 0.020)) * (np.abs(x) < 0.030)  # noqa: E731
    o = corpo_pano(0.038, 1.66, 1.93, 1, 4)
    recorta(o, decote(2.46, 2.56, 0.165))
    cai(o, 0.11, 26, 0.022)
    solta_barra(o)
    divide(o, 1)
    # três listras do ombro ao punho
    manga = lambda q, no, t: np.where(np.abs(q[:, 0]) > 0.17, tres(t[:, 1] - np.where(q[:, 0] > 0, 0.12, -0.12) * 0 - _alto_do_braco(q)), 0)  # noqa: E731
    al, oo = Alvo(so_tronco(o)), copia(o)
    p = [Peca(o, "a", trama="tela", estampa=manga, zona2="b", teto=9000)]
    p += punhos(oo, "a") + barra_canelada(oo, "a") + gola_pe(oo, "a", 0.070, 0.010, 0.004) + carcela(al, 1.70, 2.46, "a", 0.026) + ziper(al, lambda z: -0.004, 1.70, 2.46, lados_=(1,))
    lado_ = lambda q, no, t: tres(q[:, 1] - 0.004) * (np.abs(q[:, 0]) > 0.15)  # noqa: E731
    c, cc = calca("c", (0.014, 0.034, 0.040, 0.018), 1.90, 1.885, 0.09, "tela", estampa=lado_, zona2="b")
    for q in beiras(cc):
        if q[:, 2].mean() < 0.6:
            c.append(Peca(canelado(q, (0, 0, -1), 0.050, 0.90, 0.010, 48, 4), "c", parte="baixo", trama="malha", dobra=0.3, teto=500))
    return p + c + tenis_()


def _alto_do_braco(q):
    """Onde a manga olha para fora, na coordenada em volta do braço."""
    return np.where(q[:, 0] > 0, 0.09 * 1.75, -0.09 * 1.75) * 0 + np.where(q[:, 0] > 0, 0.145, -0.145)


@peca("roupa-piloto", {"a": ("Macacão", "#d23b2c"), "b": ("Faixas", BRANCO), "g": ("Gola e cinto", "#1d1d24"), "d": ("Bota", BRANCO), "s": ("Sola", "#1d1d24"), "v": ("Luvas", "#1d1d24"), "p": ("Placas", BRANCO), "m": ("Metal", METAL), "l": ("Cadarço", "#1d1d24")}, cano=0.50, **BARRA(1.93), cos=1.86, **FORA(1.84))
def piloto():
    faixa = lambda q, no, t: np.maximum(passo(0.155, 0.158, np.abs(q[:, 0])) * passo(0.225, 0.222, np.abs(q[:, 0])) * (np.abs(q[:, 0]) < 0.27) * (q[:, 2] > 1.84), passo(0.05, 0.046, np.abs(longe_no_braco(q) - 1.0) * 0.5) * (np.abs(q[:, 0]) > 0.28))  # noqa: E731
    p, tr = camisa("a", manga=1.94, barra_=1.82, folga=0.026, sobra=0.08, estampa=faixa, zona2="b")
    o, al = copia(p[0].obj), Alvo(tr)
    p += gola_pe(o, "g", 0.050, 0.012, 0.004) + carcela(al, 1.86, 2.45, "a", 0.030) + punhos(o, "g", 0.045)
    p += nos_dois(lambda s: ombreira(s, [([(-0.75, -0.15), (0.75, -0.15), (0.62, 0.62), (0, 0.80), (-0.62, 0.62)], 0.034, 0.016), ([(-0.85, -0.85), (0.85, -0.85), (0.95, -0.10), (0, 0.10), (-0.95, -0.10)], 0.024, 0.018)], "p", "placa", 0, raio=0.130))
    p += bolso(al, 0.135, 2.20, 0.085, 0.050, "b", bico=0) + cinta(al, "g", "m", 1.865, 0.060, "cima", classe="pano")
    lado_ = lambda q, no, t: passo(0.035, 0.032, np.abs(q[:, 1])) * (np.abs(q[:, 0]) > 0.15)  # noqa: E731
    c, _ = calca("a", (0.018, 0.024, 0.026, 0.020), sobra=0.08, trama="tela", estampa=lado_, zona2="b")
    c += nos_dois(lambda s: joelheira(s, BICO, "p", "placa", 0.100, 0))
    return p + c + bota("d", "s", 0.50, vira=(0.05, "g"), cadarco="l", salto=0.01, trama=None) + luvas("v", cano=0.20) + nos_dois(lambda s: manopla(s, "p", "p", "placa", 0, False))


if __name__ == "__main__":
    roda(sys.argv[1:])
