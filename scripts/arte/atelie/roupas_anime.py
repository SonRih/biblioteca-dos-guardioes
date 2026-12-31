"""python roupas_anime.py [nomes…] — anime, aventura e futuro."""

import sys

from forja import *  # noqa: F403
from roupas_fantasia import _faixa_no_peito, _roda, JUSTA, SOBRE, SOLA_  # noqa: F401

OURO, COURO = "#d9a93f", "#4a2f20"


# ---------------------------------------------------------------- Japão
def transpassado(zona="a", beira_zona="b", folga=0.026, manga=1.6, sobra=0.07, barra_=1.74, sino_=0.0, estampa=None, zona2=None, trama="tela", larg=0.036, zona_manga=None, forro=None, v=0.34):
    """Blusa cruzada na frente, com a gola larga em faixa."""
    o = corpo_pano(folga, barra_, manga, 1, 2)
    recorta(o, decote(2.44, 2.555, 0.150))
    corte = lambda p: np.where(p[:, 1] < 0.02, np.minimum(p[:, 2] - (2.44 - v) - np.abs(p[:, 0]) * 2.6, 0.5), -1.0)  # noqa: E731
    recorta(o, corte)
    cai(o, sobra, 22, 0.022)
    if sino_:
        sino(o, sino_, 0.7 if manga < 1.7 else 1.0, sino_ * 1.1)
    divide(o, 1)
    al, oo = Alvo(so_tronco(o)), copia(o)
    out = [Peca(o, zona, trama=trama, estampa=estampa, zona2=zona2, forro=forro, pesponto=[(0.012, 0.012)], teto=8000)]
    # a gola: da cintura, pelo peito, em volta da nuca e de volta
    linha = max([q for q in beiras(oo) if q[:, 2].max() > 2.45 and abs(q[:, 0].mean()) < 0.1], key=len)
    p = suaviza(refaz(np.r_[linha, linha[:1]], 120)[:-1], 6, True)
    Q = [Alvo(oo).perto(x) for x in p]
    n = suaviza(np.array([x[1] for x in Q]), 6, True)
    out.append(Peca(fita(p + n * 0.006, n, larg * 1.6, 0.013, volta=True), beira_zona, trama="tela", dobra=0.2, teto=1500, quina=False, pesponto=[]))
    # a ponta que cruza por cima, até o lado da cintura
    out += correia(al, (0.10, 2.44 - v + 0.035), (-0.85, 1.86), beira_zona, larg * 1.5, 0.011, classe="pano", off=0.006)
    return out, al, oo


def obi(alvo, zona="e", corda=None, z=1.93, alto=0.20, no=True, parte="cima", estampa=None, zona2=None):
    c, _ = cinto(alvo, z, alto, 0.016)
    out = [Peca(c, zona, "pano", parte, "tela", 0.4, teto=1800, quina=False, estampa=estampa, zona2=zona2)]
    if corda:
        q, (p, n) = cinto(alvo, z, 0.022, 0.030)
        out.append(Peca(q, corda, "pano", parte, "corda", 0, teto=900, quina=False))
        out += laco(Alvo(q), 0.0, z, corda, 0.034, parte, None, 0.15)
    if no:
        out += laco(Alvo(c), 0.0, z + 0.02, zona, 0.15, parte, "spine05", 0.40, frente=False)
    return out


def hakama(zona="c", z0=1.92, z1=0.30, abre=0.10, estampa=None, zona2=None, nome="hakama", beira=None):
    """Calça larga de pregas: por fora, cai como saia."""
    return saia(Alvo(), z0, z1, abre, 18, 7, 13, 0.024, zona=zona, parte="baixo", trama="tela", nome=nome, beira=beira, estampa=estampa, zona2=zona2, topo=0.020)


def tabi(zona="n", palha="w", corda="v", geta=False):
    """Meia de dedo e sandália."""
    o = pe(0.006, 0.34, 0, 0)
    recorta(o, lambda p: p[:, 2] - 0.33)
    divide(o, 1)
    dedo = linha_em_volta(o, lambda p: np.where(p[:, 1] < -0.13, np.abs(p[:, 0]) - 0.150, 1.0))
    out = [Peca(o, zona, trama="tela", parte="pes", dobra=0.3, costuras=[(dedo, 0.0030, -0.45, 0)], teto=2200)]
    al = Alvo(o)
    for s in (1, -1):
        tag = "foot.L" if s > 0 else "foot.R"
        poly = contorno_do_pe(o, s, 0.006)
        out.append(Peca(sola(poly, 0.0 if not geta else 0.030, SOLO + 0.004, 0.010), palha, "couro", "pes", "madeira" if geta else "corda", 0, teto=600, pesos=tag))
        if geta:
            c = np.array(poly.centroid.coords[0])
            for dy in (-0.065, 0.075):
                out.append(Peca(caixa((c[0], c[1] + dy, 0.016), (0.10, 0.030, 0.040), chanfro=0.004), palha, "couro", "pes", "madeira", 0, teto=120, pesos=tag))
        j = J[tag]
        for lado in (1, -1):
            pts = [al.raio((j[0] + s * 0.012 + lado * x, -0.60 + dy, 0.45), np.array([0, 0.55, -0.42]) / 0.692, 1.4) for x, dy in ((0.002, 0.0), (0.022, 0.05), (0.036, 0.10), (0.044, 0.15))]
            pts = [a + n * 0.008 for a, n in pts if a is not None]
            if len(pts) > 2:
                out.append(Peca(tubo(curva(pts, 14), 0.0085, 7), corda, "pano", "pes", plana=True, teto=220, pesos=tag))
    return out


def lamelar(zona="a", cordao="b", z0=1.94, z1=2.40, n=7, off=0.034, classe="placa", alvo=None):
    """Couraça de lâminas amarradas."""
    out, h = [], (z1 - z0) / n
    for i in range(n):
        z = z0 + h * i
        largo = float(np.interp(z, (z0, 2.20, z1), (1.50, 1.42, 1.05)))
        for tras in (False, True):
            if tras and i == n - 1:
                continue
            c = [(-largo, z), (largo, z), (largo, z + h * 1.12), (-largo, z + h * 1.12)]
            p = tronco(c, zona, classe, tras, 0, None, off + 0.004 * (i % 2) - i * 0.0006, alvo, esp=0.014, bojo=0.004, passo=0.020, teto=700, alisa_=10)
            for q in p:
                q.estampa = lambda x, m, t, z=z: passo(0.55, 0.75, np.sin(t[:, 1] * 105)) * passo(z + h * 0.20, z + h * 0.24, x[:, 2]) * passo(z + h * 0.92, z + h * 0.88, x[:, 2])  # noqa: E731, B023
                q.zona2 = cordao
            out += p
    return out


def laminas_penduradas(alvo, n=6, z=1.86, comp=0.34, fileiras=4, zona="a", cordao="b", vao=0.0, nome="kusazuri"):
    out = []
    p = saiote(alvo, zona, None, "placa", n, z, comp, vao, 0, 1, 0.0, abre=0.07, larg=0.94, nome=nome)
    for q in p:
        q.estampa = lambda x, m, t: np.maximum(passo(0.55, 0.75, np.sin(t[:, 1] * 110)) * passo(-0.2, 0.1, np.sin((x[:, 2] - z) * 2 * math.pi / (comp / fileiras))), 0)  # noqa: E731
        q.zona2 = cordao
        q.costuras = []
    out += p
    return out


@peca("roupa-samurai", {"a": ("Armadura", "#a3202c"), "b": ("Cordões", "#e8c060"), "h": ("Roupa", "#23242c"), "c": ("Calça", "#2b3350"), "e": ("Faixa", "#e9e6df"), "m": ("Metal", OURO), "n": ("Meia", "#e9e6df"), "w": ("Sandália", "#b08a4a"), "v": ("Cordas", "#23242c"), "f": ("Forro", "#3a0f16")}, cano=0.33, **BARRA(1.4, True), cos=1.90, **SOBRE)
def samurai():
    p, tr = camisa("h", manga=1.95, barra_=1.74, folga=0.014, sobra=0.03, gola=(2.47, 2.555), costura=False)
    al, o = Alvo(tr), copia(p[0].obj)
    p += gola_pe(o, "e", 0.050, 0.020, 0.014)
    p += lamelar("a", "b", alvo=al, off=0.022)
    for s in (1, -1):  # alças e grandes placas de ombro
        p += _alca_placa(s, "a", "m")
        P = []
        for i in range(5):
            v = 0.34 - i * 0.30
            P.append(([(-0.92, v - 0.20), (0.92, v - 0.20), (0.90, v + 0.16), (-0.90, v + 0.16)], 0.062 - i * 0.002, 0.004))
        q = ombreira(s, P[::-1], "a", "placa", 0, None, 0.150, rumo=(0.96, -0.05, 0.10), fora=0.0)
        for k in q:
            k.estampa, k.zona2 = (lambda x, m, t: passo(0.55, 0.75, np.sin(x[:, 1] * 105))), "b"  # noqa: E731
        p += q
        p += membro("antebraco", s, espelho([(0, 0.06), (1.2, 0.10), (1.4, 0.90), (0, 1.0)]), "a", "placa", fio=0.004, fio_zona="m", off=0.020, esp=0.012, passo=0.014)
    p += laminas_penduradas(al, 7, 1.87, 0.34) + obi(al, "e", "v", 1.90, 0.085, False)
    c = calca("c", (0.016, 0.050, 0.060, 0.020), 1.45, 1.90, 0.12, "tela")[0]
    for s in (1, -1):
        for i in range(5):
            a = -1.15 + i * 0.575
            c += membro("canela", s, [(a - 0.24, 0.20), (a + 0.24, 0.20), (a + 0.26, 0.86), (a - 0.26, 0.86)], "a", "placa", off=0.022, esp=0.012, bojo=0.006, passo=0.016, parte="pes")
        c += joelheira(s, REDONDA, "a", "placa", 0.088, 0.005, "m")
    q = pe(0.012, 0.95, 0, 0)
    recorta(q, lambda x: np.maximum(x[:, 2] - 0.93, 0.32 - x[:, 2]))
    c.append(Peca(q, "h", trama="tela", parte="pes", dobra=0.5, teto=1400))
    return p + c + tabi() + luvas("h", False, 0.0, trama=None)


def _alca_placa(s, zona, metal):
    al = molde("tronco")
    p = placa(al, lambda u, v: (np.array([s * (0.135 + u), 0.02 + v, 3.2]), np.array([0, 0, -1.0])), [(-0.038, -0.11), (0.038, -0.11), (0.034, 0.12), (-0.034, 0.12)], 0.040, 0.014, passo=0.018, alisa_=3)
    out = [Peca(p[0], zona, "placa", trama="risco", dobra=0.3, teto=260)] if p else []
    q, n = al.raio((s * 0.135, -0.075, 3.2), (0, 0, -1))
    return out + ([Peca(botao(q + n * 0.042, n, 0.016, 0.010), metal, "metal", plana=True)] if q is not None else [])


@peca("roupa-ninja", {"a": ("Roupa", "#2b2e3a"), "b": ("Detalhes", "#a3202c"), "e": ("Malha", "#5a6072"), "f": ("Faixas", "#3f4454"), "d": ("Couro", "#1f1a1c"), "h": ("Cachecol", "#a3202c"), "s": ("Sola", "#15161c"), "m": ("Metal", "#aab2c0")}, cano=0.50, **BARRA(1.45), cos=1.88, **SOBRE)
def ninja():
    p, al, o = transpassado("a", "b", 0.020, 0.86, 0.06, v=0.24)
    m = malha_justa("e", "metal", "cota", 0.008, 1.10, False)
    p = por_baixo(m, p) + p
    p += saia(al, 1.84, 1.45, 0.05, 12, 4, 0, 0, vao=0.75, zona="a", beira=[(0, 0.012, 0, 1)], zona2="b")
    for s in (1, -1):
        q = corpo_pano(0.012, 1.7, 2.0, 1, 0)
        recorta(q, lambda x, s=s: np.maximum(1.18 - longe_no_braco(x), -x[:, 0] * s))
        p.append(Peca(q, "f", trama="tiras", dobra=0.3, teto=900))
        p += membro("antebraco", s, [(-0.75, 0.42), (0.75, 0.42), (0.68, 0.88), (-0.68, 0.88)], "d", "couro", fio=0.004, fio_zona="m", off=0.022, esp=0.012, passo=0.013)
    p += obi(al, "d", "b", 1.88, 0.080, False) + bolsa(al, -1.45, 1.83, 0.085, 0.10, zona="d", parte="cima")
    p += correia(al, (0.70, 1.92), (-0.80, 2.42), "d", 0.038, metal="m")
    p += cachecol(o, "h", 0.95)
    c = calca("a", (0.016, 0.046, 0.054, 0.018), 1.48, 1.88, 0.11, "tela")[0]
    for s in (1, -1):
        c += _coldre(s, "d", "m", "b")
    q = pe(0.012, 0.98, 0, 0)
    recorta(q, lambda x: np.maximum(x[:, 2] - 0.96, 0.44 - x[:, 2]))
    c.append(Peca(q, "f", trama="tiras", parte="pes", dobra=0.3, teto=1800))
    b = bota("a", "s", 0.50, classe="pano", trama="tela", folga=0.010, costura=True, sobra=0.02)
    return p + c + b + luvas("d", False, cano=0.05) + nos_dois(lambda s: manopla(s, "m", "d", dedos=False, fio=0))


def _coldre(s, zona, metal, cor):
    t = Alvo(C.objeto())
    a, b = J["upperleg01.L" if s > 0 else "upperleg01.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
    out = []
    for v in (0.40, 0.52):
        c = a + (b - a) * v
        P = [t.perto(c + w) for w in _roda(b - a, 0.13, 30)]
        P, N = np.array([q[0] for q in P]), np.array([q[1] for q in P])
        out.append(Peca(fita(suaviza(P + N * 0.030, 4, True), N, 0.030, 0.008, volta=True), zona, "couro", "baixo", "couro", 0, teto=500, quina=False))
    if s < 0:
        base = volta_de(a, b, (s, -0.1, 0), 0.20)
        out += _faz(t, lambda u, v: base(u * s, v), [(-0.42, 0.26), (0.42, 0.26), (0.36, 0.42), (-0.36, 0.42)], (0.13, 1), zona, "couro", "baixo", 0.004, metal, off=0.052, esp=0.026, bojo=0.008, passo=0.013)
    return out


def cachecol(o, zona="h", comp=0.9, lado=1, parte="cima", trama="tela", grosso=0.036, cauda=True, larg=0.070):
    """Volta grossa no pescoço e uma ponta comprida que voa atrás."""
    c = anel(_boca_do_pescoco(o), 60)
    m = c.mean(0)
    out = []
    r = np.random.default_rng(6)
    for k, (h, g) in enumerate(((0.012, 1.02), (0.052, 0.92))):
        a = np.linspace(0, 2 * math.pi, 60, endpoint=False)
        p = m + (c - m) * [g, g, 0.8] + [0, 0, h] + np.c_[np.zeros(60), np.zeros(60), 0.008 * np.sin(a * 3 + k * 2)]
        out.append(tubo(p, grosso * (1 + 0.12 * np.sin(a * 7 + r.uniform(0, 6)) + 0.08 * np.sin(a * 13)), 12, perfil=[(math.cos(t) * 1.05, math.sin(t) * 0.72) for t in np.linspace(0, 2 * math.pi, 12, endpoint=False)], volta=True))
    out = [Peca(junta(out), zona, trama=trama, parte=parte, dobra=1.2, teto=3200)]
    if cauda:
        out += capa(2.50, 2.50 - comp, larg, larg * 1.5, zona, None, K=3, L=9, pregas=1, funda=0.010, atras=0.15, sai=0.16, x0=lado * 0.075, parte=parte, nome="ponta", corte=lambda u, t: 1 - 0.10 * np.abs(np.sin(u * 5)), teto=900)
    return out


@peca("roupa-sombra", {"a": ("Casaco", "#22202a"), "b": ("Filetes", "#6a4fc0"), "f": ("Forro", "#3a2f6a"), "h": ("Colete", "#3a3644"), "d": ("Couro", "#15131a"), "c": ("Calça", "#1b1a22"), "g": ("Pedras", "#a07bff"), "s": ("Sola", "#0f0e13"), "m": ("Metal", "#9aa1b0")}, cano=0.86, **JUSTA, **SOBRE)
def sombra():
    fio_ = [(0.004, 0.012, 0, 1)]
    j, t, m = jaqueta("a", None, 0.10, 1.80, 1.93, 0.042, 0.08, abre=lambda z: 0.095 + 0.03 * np.clip((2.45 - z) / 0.7, 0, 1))
    for q in j:
        q.beira, q.zona2, q.pesponto, q.forro = fio_, "b", [], "f"
    al = Alvo(t)
    j += saia(al, 1.84, 0.40, 0.16, 15, 7, 5, 0.022, vao=0.48, zona="a", classe="couro", trama="couro", forro="f", beira=fio_, zona2="b", corte=rasgado(0.86, 0.13, 4), topo=0.004)
    j += gola_pe(t, "a", 0.135, 0.085, 0.040, "couro", beira=fio_) + capuz(copia(j[0].obj), "a", "f", 0.8)
    j[-3].zona2 = "b"
    v, _ = camisa("h", manga=0.2, barra_=1.76, folga=0.018, sobra=0.03, classe="couro", trama="couro", costura=False, gola=(2.48, 2.56))
    av = Alvo(v[0].obj)
    v += ziper(av, lambda z: -0.004, 1.80, 2.46, lados_=(1,)) + gola_alta(copia(v[0].obj), "h", 0.075, "couro", 0.92)
    v = por_baixo(v, j)
    for i, z in enumerate((2.24, 2.12, 2.00)):
        v += correia(av, (-0.62, z - 0.03), (0.62, z + 0.03 * (1 if i % 2 else -1)), "d", 0.030, 0.008) + [Peca(fivela(*[(q + n * 0.010, n) for q, n in [av.raio((0.05 * (1 if i % 2 else -1), -1.2, z), (0, 1, 0))]][0], 0.042, 0.042, 0.005), "m", "metal", plana=True)]
    j += nos_dois(lambda s: ombreira(s, OMBROS["bico"] if s < 0 else OMBROS["uma"], "h", "couro", 0.006, "m", 0.145))
    j += cinta(av, "d", "m", 1.86, 0.065, "cima") + cinta(av, "d", "m", 1.80, 0.040, "cima", 0.18)
    for s in (1, -1):
        j += membro("antebraco", s, espelho([(0, 0.05), (1.0, 0.16), (1.5, 0.30), (1.4, 0.92), (0, 1.0)]), "h", "couro", fio=0.005, fio_zona="m", off=0.046, esp=0.014, passo=0.014)
    c = calca("c", (0.010, 0.014, 0.016, 0.014), 1.98, 1.90, 0.05, "couro", "couro")[0] + nos_dois(lambda s: joelheira(s, BICO, "h", "couro", 0.094, 0.005, "m"))
    return j + v + c + bota("d", "s", 0.86, fivelas=(0.36, 0.52, 0.68), salto=0.02, vira=(0.05, "h")) + luvas("d", False, 0.2)


@peca("roupa-kimono", {"a": ("Quimono", "#23366e"), "b": ("Gola", "#f2efe8"), "g": ("Estampa", "#e8b04a"), "e": ("Faixa", "#a3202c"), "v": ("Cordas", "#e8b04a"), "c": ("Calça", "#2a2a36"), "f": ("Forro", "#a3202c"), "n": ("Meia", "#f2efe8"), "w": ("Tamanco", "#5a3a24")}, cano=0.33, **BARRA(2.0, True), cos=1.88, **SOBRE)
def kimono():
    ondas = lambda q, n, t: _ondas(q, t)  # noqa: E731
    p, al, o = transpassado("a", "b", 0.026, 1.72, 0.07, sino_=0.17, estampa=ondas, zona2="g", forro="f")
    p += saia(al, 1.85, 1.30, 0.07, 14, 4, 0, 0, vao=0.35, zona="a", estampa=ondas, zona2="g", forro="f") + obi(al, "e", "v", 1.92, 0.19)
    return p + hakama("c") + tabi(geta=True)


def _ondas(q, t, esc=9.0):
    """Ondas em leque, mais cheias perto da barra."""
    a, b = t[:, 1] * esc, q[:, 2] * esc * 1.9
    lin = np.floor(b)
    x, y = (a + 0.5 * (lin % 2)) % 1 - 0.5, b - lin
    out = np.zeros(len(q))
    for k in range(3):
        d = np.hypot(x, (y + 0.45 - 0.0) * 0.62)
        out = np.maximum(out, passo(0.045, 0.020, np.abs(d - (0.50 - k * 0.13))))
    alto = np.where(np.abs(q[:, 0]) > 0.40, passo(1.45, 1.75, longe_no_braco(q)), passo(1.62, 1.44, q[:, 2]))
    return out * alto


@peca("roupa-explorador", {"a": ("Jaqueta", "#b08a54"), "b": ("Camisa", "#efe6d6"), "h": ("Lenço", "#a3402c"), "c": ("Calça", "#6a5a3f"), "d": ("Couro", "#5a3420"), "s": ("Sola", SOLA_), "l": ("Cadarço", "#d8c39a"), "m": ("Metal", OURO)}, cano=0.52, **BARRA(1.93), cos=1.885, **{"aba": {"altura": 1.66, "dentro": False}})
def explorador():
    j, t, m = jaqueta("a", None, 0.050, 1.70, 1.30, 0.044, 0.11, "pano", "sarja")
    al = Alvo(t)
    j += colarinho(t, "a", 0.055, 0.026, 0.070, 0.052)
    for s in (1, -1):
        j += bolso(al, s * 0.150, 2.20, 0.100, 0.110, "a", tampa=True, botao_="m") + bolso(al, s * 0.165, 1.90, 0.120, 0.130, "a", tampa=True, botao_="m")
    for q in beiras(m):
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            j.append(Peca(canelado(q, J[f"lowerarm01.{s}"] - J[f"wrist.{s}"], 0.060, 1.10, 0.014, 48, 5), "a", trama="sarja", dobra=0.4, teto=600))
    b, bt = camisa("b", manga=0.3, barra_=1.72, folga=0.016, sobra=0.05, costura=False)
    gola_ = copia(b[0].obj)
    b = por_baixo(b, j)
    al = Alvo(t, bt)
    j += cachecol(gola_, "h", 0.5, cauda=False, grosso=0.030) + laco(Alvo(bt), 0.0, 2.415, "h", 0.060, "cima", "spine01", 0.15)
    j += correia(al, (-0.80, 1.78), (0.80, 2.46), "d", 0.042, metal="m") + correia(al, (math.pi - 0.75, 2.46), (math.pi + 0.72, 1.78), "d", 0.042)
    w = np.array([-0.84, 0.10, 0])  # a bolsa de lado
    p = np.array([-0.315, 0.05, 1.66])
    b_ = para(w)
    j += [Peca(caixa(p, (0.19, 0.17, 0.075), b_, 0.016), "d", "couro", trama="couro", dobra=0, pesos="root", teto=300), Peca(caixa(p + [0, 0, 0.035] + w * 0.008, (0.20, 0.10, 0.085), b_, 0.014), "d", "couro", trama="couro", dobra=0, pesos="root", teto=300), Peca(fivela(p + w / np.linalg.norm(w) * 0.056 - [0, 0, 0.012], w / np.linalg.norm(w), 0.036, 0.040, 0.005), "m", "metal", plana=True, pesos="root")]
    c, cc = calca("c", (0.012, 0.030, 0.034, 0.022), 1.93, 1.885, 0.09, "sarja")
    c += cinta(Alvo(cc), "d", "m", 1.86, 0.050) + nos_dois(lambda s: joelheira(s, [(-0.9, -0.9), (0.9, -0.9), (0.9, 0.9), (-0.9, 0.9)], "d", "couro", 0.098, 0))
    return j + b + c + bota("d", "s", 0.52, cadarco="l", vira=(0.05, "h"), biqueira="d") + luvas("d", False)


# ---------------------------------------------------------------- futuro
def neon(linhas_, zona="n", raio=0.0055, parte="cima", pesos=None, lados_=5):
    return [Peca(junta([tubo(q, raio, lados_) for q in linhas_ if len(q) > 2]), zona, "luz", parte, plana=True, pesos=pesos)]


def risco(alvo, pts, off=0.006, frente=True, n=20):
    """Uma linha desenhada de frente (x, z), assentada na roupa."""
    q = [alvo.raio(*plano(0, 0, frente)(x, z)) for x, z in refaz(np.c_[np.array(pts, float), np.zeros(len(pts))], n)[:, :2]]
    return np.array([a + m * off for a, m in q if a is not None])


def risco_no_membro(qual, s, pts, alvo=None, off=0.022, n=16, giro=0.0):
    """Uma linha em (ângulo, fração) ao longo de um membro."""
    a, b, m, _, longe = MEMBROS[qual]
    t = "L" if s > 0 else "R"
    a, b = J[f"{a}.{t}"], J[f"{b}.{t}"]
    base = volta_de(a, b, (s * 0.9, -0.45, 0.5) if "braco" in qual else (0, -1, 0), longe)
    size = np.linalg.norm(b - a)
    q = [(alvo or molde(m)).raio(*base((u + giro) * s, v * size)) for u, v in refaz(np.c_[np.array(pts, float), np.zeros(len(pts))], n)[:, :2]]
    return np.array([x + w * off for x, w in q if x is not None])


@peca("roupa-techwear", {"a": ("Jaqueta", "#1f222c"), "b": ("Recortes", "#3a3f4e"), "n": ("Neon", "#3af0d8"), "h": ("Blusa", "#15161c"), "c": ("Calça", "#1b1d26"), "f": ("Fitas", "#0f1016"), "d": ("Bota", "#1b1d26"), "s": ("Sola", "#0c0d12"), "l": ("Cadarço", "#3af0d8"), "m": ("Metal", "#8f96a8")}, cano=0.46, **BARRA(1.82), cos=1.885, **{"aba": {"altura": 1.70, "dentro": False}})
def techwear():
    j, t, m = jaqueta("a", "b", 0.02, 1.72, 1.94, 0.050, 0.12, "pano", None, abre=lambda z: np.where(z > 2.30, (z - 2.30) * 0.35, 0.004))
    al = Alvo(t)
    j += gola_pe(t, "b", 0.120, 0.045, 0.018, "pano") + punhos(m, "f", 0.050, 0.88, 0.010)
    for s in (1, -1):
        j += _faz(al, plano(0, 0), [(s * 0.030, 2.42), (s * 0.165, 2.46), (s * 0.200, 2.26), (s * 0.060, 2.16)][:: 1 if s > 0 else -1], (1, 1), "b", "fibra", "cima", 0, None, off=0.010, esp=0.010, passo=0.014, alisa_=4)
        j += bolso(al, s * 0.150, 1.90, 0.110, 0.125, "b", "fibra", True, None)
    j += neon([risco(al, [(s * 0.030, 2.42), (s * 0.060, 2.16), (s * 0.200, 2.26)], 0.018) for s in (1, -1)] + [risco(al, [(s * 0.045, 1.78), (s * 0.045, 2.12)], 0.007) for s in (1, -1)] + [risco(al, [(-0.12, 2.40), (0, 2.22), (0.12, 2.40)], 0.007, False), risco(al, [(-0.12, 2.32), (0, 2.14), (0.12, 2.32)], 0.007, False)])
    j += neon([risco_no_membro("braco", s, [(0.0, 0.30), (0.0, 0.95)], Alvo(m), 0.006) for s in (1, -1)] + [risco_no_membro("antebraco", s, [(0.0, 0.05), (0.0, 0.80)], Alvo(m), 0.006) for s in (1, -1)])
    j += _alca(al, 1, "f") + _alca(al, -1, "f") + correia(al, (-1.05, 2.22), (1.05, 2.22), "f", 0.034, classe="pano", off=0.012) + [Peca(fivela(*[(q + n * 0.022, n) for q, n in [al.raio((0, -1.2, 2.22), (0, 1, 0))]][0], 0.060, 0.046, 0.007), "m", "metal", plana=True)]
    b, _ = camisa("h", manga=0.3, barra_=1.74, folga=0.014, sobra=0.03, costura=False)
    b = por_baixo(b + gola_alta(copia(b[0].obj), "h", 0.07), j)
    c, cc = calca("c", (0.014, 0.042, 0.050, 0.014), 1.82, 1.885, 0.12, None)
    ac = Alvo(cc)
    for s in (1, -1):
        base = volta_de(J["upperleg01.L" if s > 0 else "upperleg01.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"], (s, -0.35, 0), 0.24)
        cast = lambda u, v, s=s, base=base: base(u * s, v)  # noqa: E731
        c += _faz(ac, cast, [(-0.60, 0.28), (0.60, 0.28), (0.60, 0.52), (-0.60, 0.52)], (0.13, 1), "b", "fibra", "baixo", 0, None, off=0.024, esp=0.026, bojo=0.008, passo=0.016)
        c += _faz(ac, cast, [(-0.10, 0.10), (0.10, 0.10), (0.10, 0.66), (-0.10, 0.66)], (0.13, 1), "f", "pano", "baixo", 0, None, off=0.034, esp=0.006, passo=0.014)
        c += neon([risco_no_membro("canela", s, [(0.9, 0.05), (0.9, 0.62)], ac, 0.006)], parte="baixo")
        c += joelheira(s, [(-0.8, -0.95), (0.8, -0.95), (1.0, 0), (0.7, 0.95), (-0.7, 0.95), (-1.0, 0)], "b", "fibra", 0.108, 0)
    return j + b + c + bota("d", "s", 0.46, cadarco="l", fivelas=(0.38,), classe="fibra", trama=None, salto=0.01) + luvas("f", False, classe="fibra", trama=None)


from roupas_dia import _alca  # noqa: E402


def _da_perna(alvo, meio, w):
    """Do meio da perna para fora: a outra perna não conta."""
    d = w / np.linalg.norm(w)
    q, n = alvo.raio(meio, d, 0.3)
    return (q, n if n @ d > 0 else -n) if q is not None else (meio + w, d)


@peca("roupa-astronauta", {"a": ("Traje", "#eef0f4"), "b": ("Listras", "#f0932b"), "e": ("Juntas", "#8f96a8"), "d": ("Placas", "#d8dce6"), "m": ("Metal", "#aab2c0"), "g": ("Luzes", "#6fe0ff"), "h": ("Mangueiras", "#3a3f4e"), "s": ("Sola", "#3a3f4e")}, cano=0.52, **BARRA(1.9), cos=1.84, **{"aba": {"altura": 1.80, "dentro": False}})
def astronauta():
    anel_ = lambda x, t0, k=0.03: passo(k, k * 0.8, np.abs(x - t0))  # noqa: E731
    p, tr = camisa("a", manga=1.90, barra_=1.78, folga=0.062, sobra=0.09, gola=(2.45, 2.54), trama="tela", raio=0.18, estampa=lambda q, n, t: anel_(longe_no_braco(q), 0.62, 0.07) * (np.abs(q[:, 0]) > 0.28), zona2="b")
    al = Alvo(tr)
    p += gorjal("m", None, "metal", 0.150, 2.49, 0.055, 0) + cinta(al, "e", None, 1.85, 0.075, "cima", fivela_=False, classe="fibra")
    q, n = al.raio((0, -1.2, 2.16), (0, 1, 0))  # painel do peito
    b = para(n)
    p += [Peca(caixa(q + n * 0.022, (0.215, 0.150, 0.062), b, 0.014), "d", "placa", trama="risco", dobra=0.2, teto=400, pesos="spine02"), Peca(caixa(q + n * 0.052 + b[:, 1] * 0.026, (0.110, 0.052, 0.012), b, 0.004), "g", "luz", plana=True, pesos="spine02")]
    for i in range(3):
        p.append(Peca(botao(q + n * 0.054 + b[:, 0] * (0.030 * (i - 1)) - b[:, 1] * 0.038, n, 0.0105, 0.012), ("b", "m", "g")[i], "placa" if i < 2 else "luz", plana=True, pesos="spine02"))
    for s in (1, -1):  # mangueiras
        c = curva([q + b[:, 0] * s * 0.085 + n * 0.030 - b[:, 1] * 0.05, q + b[:, 0] * s * 0.150 + n * 0.045 - b[:, 1] * 0.13, np.array([s * 0.255, -0.05, 1.96]), np.array([s * 0.215, 0.17, 2.05])], 30)
        p.append(Peca(tubo(c, 0.017 * (1 + 0.10 * np.sin(np.linspace(0, 60, 30))), 8), "h", "couro", plana=True, teto=460, pesos="spine03"))
        p += ombreira(s, [([(-0.85, -0.75), (0.85, -0.75), (1.0, 0), (0.7, 0.75), (-0.7, 0.75), (-1.0, 0)], 0.052, 0.026)], "d", "placa", 0.007, "m", 0.140)
        for t in (0.98, 1.88):
            a, d, _ = eixo_braco("L" if s > 0 else "R")
            base = J["lowerarm01.L" if s > 0 else "lowerarm01.R"] if t < 1.5 else a - d * 0.03
            P = [Alvo(p[0].obj).perto(base + v) for v in _roda(d, 0.12, 26)]
            p.append(Peca(tubo([x + w * 0.004 for x, w in P], 0.017, 8, volta=True), "e", "fibra", plana=True, teto=460))
    c, cc = calca("a", (0.030, 0.056, 0.062, 0.050), 1.90, 1.84, 0.09, "tela", estampa=lambda q, n, t: anel_(longe_na_perna(q), 0.55, 0.06), zona2="b")
    for s in (1, -1):
        for v in (0.96, 1.80):
            k0, k1 = J["upperleg01.L" if s > 0 else "upperleg01.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
            f = J["foot.L" if s > 0 else "foot.R"]
            base = k0 + (k1 - k0) * v if v < 1 else k1 + (f - k1) * (v - 1)
            P = [(x, w) for x, w in (_da_perna(Alvo(cc), base, w) for w in _roda((0, 0, 1), 0.16, 28))]
            c.append(Peca(tubo([x + w * 0.004 for x, w in P], 0.019, 8, volta=True), "e", "fibra", "baixo", plana=True, teto=460))
        c += joelheira(s, REDONDA, "d", "placa", 0.128, 0.006, "m")
    b_ = bota("a", "s", 0.52, folga=0.036, trama="tela", vira=(0.05, "e"), biqueira="d", salto=0.012, larga=1.4)
    return p + c + b_ + luvas("a", cano=0.12, folga=0.018, trama="tela") + nos_dois(lambda s: manopla(s, "d", "m", "placa", 0.004))


@peca("roupa-exo", {"a": ("Carcaça", "#e4e8f0"), "b": ("Detalhes", "#f0932b"), "e": ("Fibra", "#23262f"), "n": ("Energia", "#4ad8ff"), "m": ("Mecânica", "#7a8294"), "s": ("Sola", "#23262f")}, cano=0.80, **BARRA(1.98), cos=1.90, **SOBRE)
def exo():
    p = malha_justa("e", "fibra", "hexa", 0.010, 2.0)
    p += peitoral("a", "m", "placa", 0.0, "curto", 0.030, abdome=0) + gorjal("a", None, "placa", 0.124, 2.50, 0.070, 0)
    al = Alvo(p[2].obj, p[0].obj)
    for i in range(4):  # abdome articulado
        z = 2.055 - i * 0.056
        p += tronco(espelho([(0.05, z + 0.022), (0.75, z + 0.034), (0.80, z - 0.012), (0.05, z - 0.024)]), "a" if i % 2 == 0 else "m", "placa", off=0.020, esp=0.012, bojo=0.006, passo=0.016, teto=360)
    q, n = al.raio((0, -1.2, 2.25), (0, 1, 0))
    p += gema(q + n * 0.004, n, 0.040, "n", "m", pesos="spine01", lados_=6, alto=0.45)
    p += neon([risco(al, [(s * 0.045, 2.27), (s * 0.120, 2.33), (s * 0.185, 2.30)], 0.005) for s in (1, -1)] + [risco(al, [(s * 0.030, 2.21), (s * 0.075, 2.13), (s * 0.150, 2.12)], 0.005) for s in (1, -1)])
    p += tronco(espelho([(0, 2.46), (0.30, 2.42), (0.26, 2.06), (0, 2.00)]), "m", "metal", True, 0, None, 0.050, esp=0.026, bojo=0.016, passo=0.016)
    p += nos_dois(lambda s: ombreira(s, [([(-0.80, -0.92), (0.80, -0.92), (0.98, -0.20), (-0.98, -0.20)], 0.020, 0.010), ([(-0.98, -0.30), (0.98, -0.30), (1.08, 0.30), (0.62, 0.95), (-0.62, 0.95), (-1.08, 0.30)], 0.042, 0.022)], "a", "placa", 0, None, 0.150, zonas={0: "b"}))
    for s in (1, -1):
        p += membro("braco", s, espelho([(0, 0.40), (1.2, 0.44), (1.3, 0.84), (0, 0.90)]), "a", "placa", off=0.024, bojo=0.010, passo=0.015)
        p += cotoveleira(s, REDONDA, "m", "metal", 0.062, 0) + membro("antebraco", s, espelho([(0, 0.10), (1.3, 0.18), (1.7, 0.40), (1.4, 0.94), (0, 0.98)]), "a", "placa", off=0.028, bojo=0.014, passo=0.015)
        p += membro("antebraco", s, [(-0.30, 0.28), (0.30, 0.28), (0.24, 0.72), (-0.24, 0.72)], "b", "placa", off=0.044, bojo=0.008, passo=0.012)
        p += neon([risco_no_membro("antebraco", s, [(0.75, 0.25), (0.75, 0.82)], None, 0.034)])
    p += cinta(Alvo(p[1].obj), "m", None, 1.86, 0.070, "cima", fivela_=False, classe="metal")
    c = []
    for s in (1, -1):
        c += membro("coxa", s, espelho([(0, 0.18), (0.9, 0.12), (1.5, 0.24), (1.3, 0.72), (0, 0.80)]), "a", "placa", giro=0.25, off=0.036, bojo=0.016, passo=0.018, parte="baixo")
        c += membro("coxa", s, [(-0.22, 0.30), (0.22, 0.30), (0.18, 0.66), (-0.18, 0.66)], "b", "placa", giro=0.25, off=0.056, bojo=0.006, passo=0.013, parte="baixo")
        c += joelheira(s, BICO, "a", "placa", 0.098, 0) + membro("canela", s, espelho([(0, 0.12), (1.0, 0.16), (1.6, 0.30), (1.3, 0.90), (0, 0.98)]), "a", "placa", off=0.030, bojo=0.018, passo=0.016, crista=quilha(0.018, 0.2), parte="pes")
        c += neon([risco_no_membro("canela", s, [(0.55, 0.22), (0.55, 0.80)], None, 0.045)], parte="pes")
    b = bota("a", "s", 0.40, classe="placa", trama=None, folga=0.018, costura=False, sobra=0, dobra=0.2, salto=0.02, biqueira="b")
    return p + c + b + luvas("e", cano=0.1, classe="fibra", trama="hexa") + nos_dois(lambda s: manopla(s, "a", None, "placa", 0))


if __name__ == "__main__":
    roda(sys.argv[1:])
