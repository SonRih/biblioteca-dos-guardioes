"""python skins_aventura.py [nomes…] — skins de nível e de missão: fliperama, neon, cristal, dragão, caçador, detetive…"""

import sys

from roupas_fantasia import emblema_sol
from trajes import *  # noqa: F403

OURO = "#d9a93f"


# ---------------------------------------------------------------- Rei do Fliperama
ESPADA = [".........##", "........###", ".......###.", "......###..", ".....###...", "#...###....", "##.###.....", ".####......", "..##.......", ".####......", "##..##....."]
CORACAO = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]


def pixels(desenho, cx, cz, lado, frente=True):
    """Máscara de um desenho em quadradinhos, no peito ou nas costas."""
    m = np.array([[c == "#" for c in linha] for linha in desenho], float)

    def f(q, n, t):
        i = np.floor((cz - q[:, 2]) / lado + m.shape[0] / 2).astype(int)
        j = np.floor((q[:, 0] - cx) / lado + m.shape[1] / 2).astype(int)
        ok = (i >= 0) & (j >= 0) & (i < m.shape[0]) & (j < m.shape[1]) & ((q[:, 1] < 0.02) == frente)
        return np.where(ok, m[i.clip(0, m.shape[0] - 1), j.clip(0, m.shape[1] - 1)], 0)

    return f


@peca("roupa-arcade", {"a": ("Jaqueta", "#6a3fc8"), "b": ("Mangas", "#1f1b2e"), "g": ("Desenhos", "#ffd23a"), "n": ("Neon", "#4af0e0"), "h": ("Camiseta", "#efeaf6"), "f": ("Forro", "#e0457b"), "c": ("Calça", "#23263a"), "d": ("Tênis", "#efeaf6"), "k": ("Detalhes do tênis", "#e0457b"), "s": ("Sola", "#4af0e0"), "t": ("Entressola", "#efeaf6"), "l": ("Cadarço", "#4af0e0"), "m": ("Metal", "#c9ced8")}, cano=0.36, **BARRA(1.90), cos=1.885, **{"aba": {"altura": 1.62, "dentro": False}})
def arcade():
    fundo_ = pixels(ESPADA, 0, 2.18, 0.030, False)
    j, t, m = jaqueta("a", "b", 0.10, 1.66, 1.92, 0.050, 0.12, "pano", None, abre=lambda z: 0.085 + 0.045 * np.clip((2.45 - z) / 0.7, 0, 1))
    j[0].estampa, j[0].zona2, j[0].forro, j[1].forro = fundo_, "g", "f", "f"
    al, am = Alvo(t), Alvo(m)
    j += gola_pe(t, "b", 0.085, 0.090, 0.020) + punhos(m, "f", 0.050, 0.90, 0.011) + barra_canelada(t, "f", 0.060, 0.96)
    j += neon([risco(al, [(s * 0.115, 1.70), (s * 0.105, 2.05), (s * 0.095, 2.40)], 0.008) for s in (1, -1)] + [risco(al, [(-0.215, 2.36), (-0.12, 2.42), (0, 2.435), (0.12, 2.42), (0.215, 2.36)], 0.008, False)])
    for s in (1, -1):  # três frisos de luz e quadradinhos na manga
        j += riscas_no("braco", s, [[(0.0, 0.28), (0.0, 0.96)]], "n", am, 0.006)
        j += riscas_no("antebraco", s, [[(0.0, 0.05), (0.0, 0.72)]], "n", am, 0.006)
        j += bolso(al, s * 0.175, 1.86, 0.100, 0.110, "b", tampa=True, botao_="m")
    P, N = zip(*[no_peito_de(al, 2.27 + 0.020 * (b - 1), 0.150 + 0.020 * (a - 1), 0.012) for a, b in ((1, 2), (0, 1), (1, 1), (2, 1), (1, 0))])
    j.append(Peca(junta([caixa(p, (0.019, 0.019, 0.012), para(n), 0.003, 1) for p, n in zip(P, N)]), "g", "placa", plana=True, teto=300))  # um direcional como broche
    b, ab = debaixo("h", j, 0.0, "careca", 0.020, 1.70, 0.4, estampa=pixels(CORACAO, 0, 2.20, 0.026), zona2="f")
    c, cc = calca("c", (0.012, 0.030, 0.034, 0.020), 1.90, 1.885, 0.08)
    ac = Alvo(cc)
    c += cinta(ac, "b", "m", 1.845, 0.050) + bolsa(ac, -1.1, 1.80, 0.085, 0.095, zona="b", metal="n")
    c += nos_dois(lambda s: riscas_no("coxa", s, [[(1.45, 0.05), (1.45, 0.95)]], "n", ac, 0.006, parte="baixo") + riscas_no("canela", s, [[(1.45, 0.05), (1.45, 0.60)]], "n", ac, 0.006, parte="baixo"))
    return j + b + c + tenis("d", "k", "s", "k", alto=True) + luvas("b", False)


@peca("chapeu-arcade", {"m": ("Coroa", "#ffc93a"), "n": ("Pixels", "#4af0e0"), "k": ("Pixels de baixo", "#e0457b")}, 64, **aperta(2.955, (0.168, 0.190, 9.0), 0.034))
def chapeu_arcade():
    """Uma coroa feita de quadradinhos, como num jogo de oito bits."""
    lado, out = 0.0405, {"m": [], "n": [], "k": []}
    colunas = 28
    alto = (4, 3, 2, 2, 3, 2, 2)
    for i in range(colunas):
        a = 2 * math.pi * i / colunas
        w = np.array([math.sin(a), -math.cos(a), 0])
        q = np.array([math.sin(a) * 0.186, -0.012 - math.cos(a) * 0.206, 0])
        for h in range(alto[i % 7]):
            z = "n" if (i % 7 == 0 and h == 1) else "k" if (i % 7 == 4 and h == 1) else "m"
            out[z].append(caixa(q + w * (0.006 * h + (0.006 if z != "m" else 0)) + [0, 0, 2.935 + h * lado], (lado * 1.02, lado * 1.02, 0.030), para(w), 0.003, 1))
    return [P(junta(v), z, "luz" if z != "m" else "placa", plana=True, tom=(lambda co, s=len(v): 0.86 + 0.20 * passo(2.92, 3.08, co[:, 2])), teto=99999) for z, v in out.items()]


# ---------------------------------------------------------------- Piloto Neon
@peca("roupa-neon", {"a": ("Macacão", "#eceef4"), "b": ("Recortes", "#23263a"), "n": ("Neon", "#2fe6ff"), "k": ("Neon 2", "#ff3fa0"), "e": ("Fibra", "#15172a"), "m": ("Metal", "#8f98a8"), "s": ("Sola", "#15172a")}, cano=0.60, **BARRA(1.95), cos=1.88, **SOBRE)
def neon_():
    lado_ = lambda q, n, t: np.maximum(passo(0.02, -0.01, 0.150 + 0.03 * np.sin((q[:, 2] - 1.7) * 7) - np.abs(q[:, 0])) * (np.abs(q[:, 0]) < 0.27), passo(1.15, 1.18, longe_no_braco(q)) * passo(1.34, 1.31, longe_no_braco(q)) * (np.abs(q[:, 0]) > 0.30))  # noqa: E731
    p, tr = camisa("a", manga=1.94, barra_=1.76, folga=0.020, sobra=0.03, gola=(2.48, 2.555), trama=None, estampa=lado_, zona2="b", dobra=0.6)
    al, o = Alvo(tr), copia(p[0].obj)
    p += gola_pe(o, "b", 0.090, 0.030, 0.010, beira=[(0, 0.010, 0, 1)]) + ziper(al, lambda z: -0.004, 1.80, 2.46, "m", lados_=(1,))
    p[-2].zona2 = "n"
    # peito: placa em V com um farol no meio
    p += _faz(al, plano(0, 0), espelho([(0, 2.40), (0.075, 2.455), (0.185, 2.44), (0.225, 2.30), (0.120, 2.17), (0, 2.09)]), (1, 1), "a", "placa", "cima", 0.0045, "n", "luz", off=0.014, esp=0.018, bojo=0.014, passo=0.014, alisa_=2)
    q, n = no_peito_de(al, 2.30, 0, 0.028)
    p += [Peca(torno([(0.046, 0), (0.050, 0.010), (0.040, 0.016)], 6, q, n, True), "m", "metal", plana=True, pesos="spine01", teto=200), Peca(torno([(0.040, 0.008), (0.001, 0.014)], 6, q, n), "n", "luz", plana=True, pesos="spine01", teto=60)]
    p += neon([risco(al, [(s * 0.050, 2.27), (s * 0.130, 2.22), (s * 0.150, 2.05), (s * 0.110, 1.88), (s * 0.110, 1.80)], 0.008) for s in (1, -1)]) + neon([risco(al, [(s * 0.030, 2.45), (s * 0.115, 2.34), (s * 0.115, 2.06), (s * 0.045, 1.90)], 0.008, False) for s in (1, -1)], "k")
    p += _faz(al, plano(0, 0, False), espelho([(0, 2.44), (0.085, 2.42), (0.070, 2.10), (0, 2.02)]), (1, 1), "b", "placa", "cima", 0.004, "n", "luz", off=0.016, esp=0.024, bojo=0.012, passo=0.014, alisa_=2)
    for s in (1, -1):
        p += ombreira(s, [([(-0.75, -0.85), (0.75, -0.85), (0.95, -0.10), (-0.95, -0.10)], 0.014, 0.010), ([(-0.95, -0.22), (0.95, -0.22), (1.05, 0.30), (0.50, 0.92), (-0.50, 0.92), (-1.05, 0.30)], 0.030, 0.018)], "a", "placa", 0.0045, "n", 0.143, zonas={0: "b"}, fio_classe="luz")
        p += riscas_no("braco", s, [[(0.55, 0.50), (0.55, 0.98)]], "k", al, 0.012) + membro("antebraco", s, espelho([(0, 0.20), (0.9, 0.24), (1.2, 0.80), (0, 0.92)]), "b", "placa", fio=0.0045, fio_zona="n", fio_classe="luz", off=0.022, esp=0.014, bojo=0.008, passo=0.014)
    p += cinta(al, "b", None, 1.85, 0.060, "cima", fivela_=False, classe="fibra") + emblema(al, 0, 1.85, [(-1, -0.6), (1, -0.6), (0.75, 0.6), (-0.75, 0.6)], "m", "metal", 0.048, off=0.018)
    risca = lambda q, n, t: passo(0.02, -0.01, np.abs(np.abs(q[:, 0]) - 0.225) - 0.030)  # noqa: E731, F841
    c, cc = calca("a", (0.012, 0.018, 0.020, 0.014), 1.95, 1.88, 0.06, None, estampa=lambda q, n, t: passo(-0.02, 0.02, np.cos(np.arctan2(np.abs(q[:, 0]) - 0.150, -(q[:, 1] - 0.0)) - 1.5) - 0.72), zona2="b", dobra=0.7)
    ac = Alvo(cc)
    for s in (1, -1):
        c += riscas_no("coxa", s, [[(0.62, 0.10), (0.62, 0.86)]], "n", ac, 0.007, parte="baixo") + joelheira(s, BICO, "b", "placa", 0.098, 0.0045, "n", fio_classe="luz") + riscas_no("canela", s, [[(0.62, 0.22), (0.62, 0.60)]], "k", ac, 0.007, parte="baixo")
    b = bota("a", "s", 0.60, folga=0.016, classe="placa", trama=None, costura=False, sobra=0.01, dobra=0.2, vira=(0.030, "b"), biqueira="b", salto=0.016)
    ab = Alvo(b[0].obj)
    for s in (1, -1):
        b += riscas_no("canela", s, [[(0.0, 0.62), (0.55, 0.78), (0.55, 0.96)]], "n", ab, 0.008, parte="pes")
    return p + c + b + luvas("e", cano=0.1, classe="fibra", trama="hexa") + nos_dois(lambda s: manopla(s, "a", "n", "placa", 0.003))


@peca("chapeu-neon", {"a": ("Capacete", "#eceef4"), "b": ("Recortes", "#23263a"), "v": ("Viseira", "#15172a"), "n": ("Neon", "#2fe6ff"), "k": ("Neon 2", "#ff3fa0")}, 512, **touca(2.62, (0.186, 0.210, 0.215), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_neon():
    a = np.linspace(0, 2 * math.pi, 80, endpoint=False)
    perfil = np.array([(2.56, 0.86, 0.84), (2.60, 0.97, 0.94), (2.68, 1.04, 1.00), (2.78, 1.07, 1.03), (2.88, 1.03, 1.02), (2.97, 0.88, 0.90), (3.04, 0.62, 0.66), (3.075, 0.30, 0.34), (3.084, 0.02, 0.02)])
    linhas = [np.c_[np.sin(a) * 0.202 * x, -0.010 - np.cos(a) * 0.240 * y, np.full(80, z)] for z, x, y in np.array([[np.interp(t, np.linspace(0, 1, 9), perfil[:, k]) for k in range(3)] for t in np.linspace(0, 1, 22)])]
    o = virada(aneis([suaviza(q, 1, True) for q in linhas], True), EIXO + [0, 0, 2.8])
    boca = lambda q: np.where(q[:, 1] < 0.05, 1 - (np.abs(q[:, 0]) / 0.240) ** 4 - (np.abs(q[:, 2] - 2.790 - 0.10 * np.clip(np.abs(q[:, 0]) - 0.10, 0, 1)) / 0.078) ** 4, -1.0)  # noqa: E731
    v = copia(o)
    recorta(o, boca)
    recorta(v, lambda q: -boca(q) - 0.02)
    faixa_ = lambda q, n, t: passo(0.004, -0.004, np.abs(np.abs(q[:, 0]) - 0.062) - 0.022) * (q[:, 2] > 2.86)  # noqa: E731
    out = [P(divide(o, 1), "a", "placa", estampa=faixa_, zona2="b", forro="b", teto=3200), P(divide(v, 1), "v", "placa", dobra=0, tom=None, teto=1200, quina=False)]
    for q in beiras(o):
        if len(q) > 20 and q[:, 1].mean() < 0.02 and q[:, 2].mean() > 2.66:
            out.append(P(tubo(np.r_[q, q[:1]], 0.0062, 8), "n", "luz", plana=True, teto=900))
    al = Alvo(o, v)
    traco = lambda pts, off=0.004: np.array([x + w * off for x, w in (al.raio((u, -1.2, z), (0, 1, 0)) for u, z in refaz(np.c_[np.array(pts, float), np.zeros(len(pts))], 26)[:, :2]) if x is not None])  # noqa: E731
    out.append(P(tubo(traco([(-0.165, 2.800), (-0.05, 2.782), (0.05, 2.782), (0.165, 2.800)]), 0.0085, 6), "k", "luz", plana=True, teto=300))  # o "olhar" de uma linha só
    out += [P(tubo(traco([(s * 0.110, 2.66), (s * 0.075, 2.640), (s * 0.040, 2.61)]), 0.0045, 5), "n", "luz", plana=True, teto=160) for s in (1, -1)]
    t = np.linspace(0.10, 1.0, 34) * math.pi
    c = np.c_[0 * t, -0.010 - np.cos(t) * 0.246, 2.83 + np.sin(t) * 0.262]
    out.append(P(fita(c, c - [0, -0.010, 2.83], 0.026 * np.sin(np.linspace(0.2, math.pi - 0.1, 34)) + 0.006, 0.020), "b", "placa", plana=True, teto=500))
    for s in (1, -1):
        q, n = al.perto((s * 0.3, 0.010, 2.80))
        out += [P(torno([(0.042, 0), (0.046, 0.012), (0.034, 0.022)], 6, q, n), "b", "placa", plana=True, teto=200), P(torno([(0.026, 0.020), (0.001, 0.026)], 6, q, n), "n", "luz", plana=True, teto=60)]
    return out


# ---------------------------------------------------------------- Guardião de Cristal
def _pontas_do_ombro(s, n=7, semente=3, comp=(0.10, 0.26), larg=0.034):
    e, r, out = ombro(s, 0.150), np.random.default_rng(semente), []
    for i in range(n):
        u, v = r.uniform(-0.75, 0.75), r.uniform(-0.1, 0.95)
        p, m = e.raio(e.projeta(u * s, v)[0], 0)
        k = comp[0] + (comp[1] - comp[0]) * (1 - abs(u)) * (0.5 + 0.5 * v)
        out.append((p + m * 0.030, m * 0.8 + np.array([s * 0.35, r.uniform(-0.1, 0.25), 0.55]), k, larg * (0.7 + 0.6 * k / comp[1])))
    return out


@peca("roupa-cristal", {"g": ("Cristal", "#58b8ff"), "k": ("Cristal claro", "#c4f0ff"), "a": ("Placas", "#2a3f8c"), "b": ("Filetes", "#dfe8f6"), "e": ("Traje", "#1b2340"), "c": ("Pano", "#3a5fc8"), "d": ("Couro", "#1b2036"), "s": ("Sola", "#10131f")}, cano=0.80, **FARDA)
def cristal():
    p, al = armadura("placa", forma="bico", ombros_=None, justa=("pano", "tela"), fio=0.8, abdome=2)
    # um coração de cristal rodeado de lascas, no peito
    q, n = no_peito_de(al, 2.24, 0, 0.016)
    r = np.random.default_rng(4)
    p += lascas([(q + np.array([math.sin(x), 0, math.cos(x)]) * 0.030, np.array([math.sin(x), -0.42, math.cos(x)]), (0.150, 0.100, 0.125)[i % 3], 0.026) for i, x in enumerate(np.linspace(0, 2 * math.pi, 9, endpoint=False))], "g", pesos="spine01")
    p += lascas([(q - n * 0.010, n + [0, 0, 0.1], 0.085, 0.050)], "k", pesos="spine01", grossa=1.0)
    for s in (1, -1):
        p += ombreira(s, OMBROS["bico"][:2], "a", "placa", 0.006, "b", 0.150) + lascas(_pontas_do_ombro(s, 9, 3 + s), "g", pesos=peso_ombro(s)) + lascas(_pontas_do_ombro(s, 4, 8 + s, (0.06, 0.13), 0.022), "k", pesos=peso_ombro(s))
        a, d, _ = eixo_braco("L" if s > 0 else "R")
        w, cot = J["wrist.L" if s > 0 else "wrist.R"], J["lowerarm01.L" if s > 0 else "lowerarm01.R"]
        fora = np.array([s * 0.35, -0.2, 0.9])
        p += lascas([(cot + (w - cot) * t + fora / np.linalg.norm(fora) * 0.070, fora * 0.55 - (w - cot) / np.linalg.norm(w - cot) * 0.9, 0.13 - 0.05 * t, 0.022) for t in (0.18, 0.42, 0.66)], "g", pesos="lowerarm01.L" if s > 0 else "lowerarm01.R")
        k = J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
        p += lascas([(k + [s * x, -0.095, 0.02 + z], (s * x * 4, -0.45, 1.0), c_, 0.024) for x, z, c_ in ((0, 0, 0.16), (0.040, -0.01, 0.11), (-0.040, -0.01, 0.10))], "g", parte="baixo", pesos="lowerleg01.L" if s > 0 else "lowerleg01.R")
    P_, N = pontos_em_volta(al, 1.86, 15, 0.45, 2 * math.pi - 0.45)
    p += lascas([(a + b * 0.030, b * 0.35 + [0, 0, -1.0], r.uniform(0.18, 0.34), 0.036) for a, b in zip(P_, N)], "g", pesos="root")
    p += tabardo(al, 1.85, 0.72, 0.42, "c", zona2="b", forro="e", costas=False) + cinta(al, "a", None, 1.86, 0.060, "cima", fivela_=False, classe="placa")
    p += capa(2.50, 0.62, 0.190, 0.44, "c", "e", beira=[(0.012, 0.026, 0, 1)], zona2="b", corte=rasgado(0.90, 0.10, 5), topo=al)
    return p


@peca("chapeu-cristal", {"m": ("Aro", "#dfe8f6"), "g": ("Cristal", "#58b8ff"), "k": ("Cristal claro", "#c4f0ff")}, 64, **aperta(2.945, (0.170, 0.192, 9.0), 0.026))
def chapeu_cristal():
    out = [P(volta(0.172, 0.193, 2.945, 0.022, 0.008, tomba=0.012), "m", "metal", plana=True, teto=900)]
    for i in range(17):
        a = 2 * math.pi * i / 17
        f = max(math.cos(a), 0)
        c = (0.085 + 0.155 * f**1.5) * (1.0 if i % 2 == 0 else 0.62)
        w = np.array([math.sin(a), -math.cos(a), 0])
        out += lascas([(np.array([math.sin(a) * 0.186, -0.012 - math.cos(a) * 0.206, 2.952 + 0.012 * math.cos(a)]), w * 0.32 + [0, 0, 1.0], c, 0.017 + 0.010 * f)], "g" if i % 3 else "k", parte="cabeca", pesos="head", semente=i)
    return out + _joia((0, -0.212, 2.958), (0, -1, 0.1), 0.016, "k", "m")


# ---------------------------------------------------------------- Cavaleiro Dragão
def _de(q, parte, pesos):
    """Uma peça de cabeça usada em outro lugar."""
    q.parte, q.pesos = parte, pesos
    return q


@peca("roupa-dragao", {"a": ("Escamas", "#a3202c"), "b": ("Filetes", "#d9a93f"), "k": ("Ventre", "#e0b878"), "e": ("Malha", "#3a1418"), "o": ("Chifres", "#efe0c0"), "w": ("Membrana", "#d2542a"), "g": ("Olhos", "#ffb02e"), "d": ("Couro", "#2a1512"), "s": ("Sola", "#1a0e0c")}, cano=0.80, **FARDA, **asas_da(Asa(1, MEIO_MORCEGO), Asa(-1, MEIO_MORCEGO)))
def dragao():
    p = malha_justa("e", "couro", "escama", 0.014, 1.95)
    q = peitoral("a", "b", "metal", 0.008, "redondo", trama="escama", abdome=0)
    al = Alvo(p[0].obj, q[0].obj)
    p += q + gorjal("a", "b", "metal", 0.130, alto=0.105)
    for i in range(7):  # as placas claras do ventre
        z = 2.345 - i * 0.072
        w = float(np.interp(i, (0, 2, 6), (0.30, 0.44, 0.40)))
        p += tronco(espelho([(0, z + 0.030), (w * 0.7, z + 0.040), (w, z + 0.020), (w * 0.8, z - 0.026), (0, z - 0.050)]), "k", "osso", off=0.012 + 0.002 * (6 - i), esp=0.014, bojo=0.010, passo=0.014, teto=420, alvo=al)
    for s in (1, -1):
        # ombreira em forma de mandíbula: crista, presas e um chifre curvo
        p += ombreira(s, OMBROS["asa"], "a", "metal", 0.008, "b", 0.158, trama="escama")
        e, w = ombro(s, 0.158), peso_ombro(s)
        Q = [e.raio(e.projeta(u * s, v)[0], 0) for u, v in ((-0.80, -0.10), (-0.45, -0.32), (0, -0.44), (0.45, -0.32), (0.80, -0.10))]
        p += espinhos([a + n * 0.050 for a, n in Q], [n * 0.5 + [0, 0, -0.9] for _, n in Q], (0.05, 0.065, 0.075, 0.065, 0.05), 0.013, "o", "osso", pesos=w, torce=0.0)
        a, n = e.raio(e.projeta(0.35 * s, 0.72)[0], 0)
        p.append(_de(chifre(a + n * 0.030, [(0, 0, 0), (s * 0.075, 0.010, 0.070), (s * 0.115, 0.045, 0.170), (s * 0.090, 0.085, 0.270)], 0.032), "cima", w))
        a, n = e.raio(e.projeta(-0.35 * s, 0.80)[0], 0)
        p.append(_de(chifre(a + n * 0.030, [(0, 0, 0), (s * 0.045, -0.015, 0.045), (s * 0.070, -0.010, 0.110), (s * 0.060, 0.010, 0.170)], 0.022), "cima", w))
        a, n = e.raio(e.projeta(-0.62 * s, 0.12)[0], 0)
        p += gema(a + n * 0.052, n, 0.017, "g", "b", pesos=w)
        p += braco_de_placa(s) + perna_de_placa(s, joelho=BICO)
        k, c = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
        fora = np.array([s * 0.30, 0.35, 0.75])
        p += espinhos([k + (c - k) * t + fora / np.linalg.norm(fora) * 0.085 for t in (0.20, 0.42, 0.64)], [fora - (c - k) * 2.2] * 3, (0.10, 0.085, 0.065), 0.015, "o", "osso", pesos="lowerarm01.L" if s > 0 else "lowerarm01.R")
        j = J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
        p += espinhos([j + [0, -0.125, 0.02]], [(0, -0.6, 0.9)], 0.075, 0.017, "o", "osso", "baixo", "lowerleg01.L" if s > 0 else "lowerleg01.R")
    p += saiote(al, "a", "b", "metal", 9, 1.86, 0.22, 0.42, camadas=2, trama="escama") + cinta(al, "d", None, 1.87, 0.066, "cima", fivela_=False) + medalhao(al, 0, 1.87, 0.044, "b", "g")
    # espinhos nas costas e a cauda
    Q = [nas_costas_de(al, z, 0, 0.0) for z in np.linspace(2.44, 1.98, 6)]
    p += espinhos([a for a, _ in Q], [n + [0, 0, 0.55] for _, n in Q], np.linspace(0.075, 0.115, 6), 0.020, "o", "osso", pesos="spine02")
    p += cauda([(0, 0.17, 1.78), (0, 0.30, 1.56), (0.02, 0.44, 1.22), (0.05, 0.58, 0.86), (0.10, 0.74, 0.58), (0.16, 0.95, 0.46)], ((0, 0.085), (0.3, 0.066), (0.75, 0.034), (1, 0.008)), "a", "couro", "cauda", 7, trama_="escama", espinho=("o", 0.080, 10))
    p += asa_de_couro(1, "w", "a", "o")[0] + asa_de_couro(-1, "w", "a", "o")[0]
    return p + bota_de_placa() + luvas("d", cano=0.25) + nos_dois(lambda s: manopla(s, "a", "b")) + nos_dois(lambda s: _garras_do_pe(s, "o"))


def _garras_do_pe(s, zona="o", n=3, comp=0.055):
    """Garras presas na ponta do escarpe, por fora."""
    j, t = J["foot.L" if s > 0 else "foot.R"], "foot.L" if s > 0 else "foot.R"
    al = molde("pes")
    P_, N = [], []
    for k in range(n):
        x = j[0] + s * 0.012 + (k - (n - 1) / 2) * 0.034
        q, m = al.raio((x, -1.0, 0.060), (0, 1, 0))
        if q is not None:
            P_.append(q + [0, -0.030, 0.004])
            N.append((0.25 * (k - 1), -1.0, -0.12))
    return espinhos(P_, N, comp, 0.0125, zona, "osso", "pes", t, -0.35)


@peca("chapeu-dragao", {"a": ("Escamas", "#a3202c"), "b": ("Filetes", "#d9a93f"), "o": ("Chifres", "#efe0c0"), "g": ("Olhos", "#ffb02e"), "d": ("Forro", "#2a1512")}, 768, **touca(2.62, (0.182, 0.206, 0.212), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_dragao():
    crista = lambda a, t: np.c_[0 * a, 0 * a, 0.020 * np.exp(-(np.sin(a) / 0.18) ** 2) * math.sin(t * math.pi / 2)]  # noqa: E731
    o = copa(0.198, 0.226, 0.226, 2.80, n=18, forma=crista)
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    s = virada(aneis([np.c_[np.sin(a) * 0.198 * k, -0.012 - np.cos(a) * 0.226 * k2, np.full(72, z)] for z, k, k2 in ((2.80, 1, 1), (2.74, 0.99, 0.985), (2.68, 0.96, 0.95), (2.62, 0.91, 0.90), (2.57, 0.92, 0.89), (2.53, 1.02, 0.95))]), EIXO + [0, 0, 2.7])
    recorta(s, lambda q: np.where((q[:, 1] < 0) & (q[:, 2] < 2.822), 0.118 + 0.050 * np.clip((q[:, 2] - 2.66) / 0.15, -0.4, 1) - np.abs(q[:, 0]), -1.0))
    out = [P(divide(o, 1), "a", "metal", trama="escama", teto=2400), P(divide(s, 1), "a", "metal", trama="escama", forro="d", teto=2000)]
    for q in beiras(s):
        if len(q) > 20:
            out.append(P(tubo(np.r_[q, q[:1]] if np.linalg.norm(q[0] - q[-1]) < 0.05 else q, 0.0055, 6), "b", "metal", plana=True, teto=800))
    # o focinho: uma viseira que avança sobre a testa, com presas
    u = np.linspace(-1, 1, 25)
    linhas = []
    for t in np.linspace(0, 1, 11):
        w = 0.196 * (1 - 0.62 * t**1.25)
        y = -0.012 - 0.150 - 0.235 * t
        h = 2.905 - 0.030 * t - 0.040 * t**3
        linhas.append(np.c_[u * w, y + 0.150 * np.abs(u) ** 2.2 * (1 - t) ** 0.7, h + 0.080 * (1 - t) * (1 - u**2) + 0.026 * (1 - u**2) * t - 0.055 * np.abs(u) ** 3 + 0.016 * np.exp(-(((np.abs(u) - 0.45) / 0.18) ** 2)) * passo(0.6, 0.9, np.full(25, t))])
    v = folha_de(linhas)
    if normais(v)[:, 2].mean() < 0:
        edita(v, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(v, 0.013, 0)
    out.append(P(divide(v, 1), "a", "metal", trama="escama", beira=[(0, 0.008, 0.2)], teto=1500))
    borda_ = [(x[0], x[-1]) for x in linhas]
    for k in (0, 1):
        q = np.array([b[k] for b in borda_])
        pres = [q[i] - [0, 0, 0.006] for i in (4, 6, 8, 10)]
        out += [_de(x, "cabeca", "head") for x in espinhos(pres, [(0, -0.25, -1.0)] * 4, (0.034, 0.042, 0.052, 0.062), 0.0105, "o", "osso", torce=0)]
    for sx in (1, -1):
        out += _joia((sx * 0.128, -0.222, 2.945), (sx * 0.65, -0.7, 0.55), 0.020, "g", "b")
        out.append(chifre((sx * 0.105, -0.060, 2.985), [(0, 0, 0), (sx * 0.050, 0.055, 0.070), (sx * 0.090, 0.160, 0.110), (sx * 0.085, 0.290, 0.100), (sx * 0.045, 0.390, 0.160)], 0.036))
        out.append(chifre((sx * 0.168, 0.000, 2.900), [(0, 0, 0), (sx * 0.055, 0.050, 0.010), (sx * 0.080, 0.130, 0.035), (sx * 0.070, 0.210, 0.085)], 0.024))
        for i, (y, z, c) in enumerate(((0.030, 2.80, 0.11), (0.045, 2.74, 0.13), (0.050, 2.68, 0.11))):  # as abas de couro atrás do queixo
            out += [_de(x, "cabeca", "head") for x in espinhos([(sx * 0.185, y, z)], [(sx * 0.8, 0.75, 0.35 - 0.3 * i)], c, 0.016, "b", "metal", torce=0.1)]
    return out + [_de(x, "cabeca", "head") for x in espinhos([(0, y, z) for y, z in ((-0.12, 3.020), (-0.02, 3.045), (0.08, 3.020), (0.16, 2.95), (0.205, 2.86))], [(0, y + 0.35, 1.0 - max(y, 0) * 4) for y in (-0.12, -0.02, 0.08, 0.16, 0.205)], (0.055, 0.070, 0.075, 0.070, 0.055), 0.017, "o", "osso", torce=0)]


# ---------------------------------------------------------------- Caçador de Feras
@peca("roupa-cacador", {"a": ("Couro", "#6a4326"), "h": ("Couro escuro", "#3a2417"), "p": ("Pele", "#8a6f54"), "k": ("Camisa", "#c9b48c"), "o": ("Garras e presas", "#efe4c8"), "f": ("Forro", "#4a2f20"), "c": ("Calça", "#3f3a2c"), "v": ("Faixas", "#a3402c"), "d": ("Bota", "#2f1f16"), "s": ("Sola", "#1a120d"), "m": ("Metal", "#a89a78")}, cano=0.66, **FARDA)
def cacador():
    j, t, m = casaca("a", "h", "f", 0.075, 1.02, manga=0.42, gola="nada", classe="couro", trama="couro", galao=[(0, 0.018, 0, 1)], vao=0.55, corte=rasgado(0.90, 0.10, 6), larg_=0.10, sobra=0.06)
    al = Alvo(t)
    P_, N, F = nos_ombros(al, (0.125, 0.165, 0.205, 0.245), (26, 30, 34, 36))
    j.append(pelagem(P_ + N * 0.012, N, F, 0.150, 0.026, 3, "p", solta=0.32))
    b, ab = debaixo("k", j, 0.16, None, 0.020, 1.74, 1.90, "tela")
    # colar de presas, de um ombro ao outro
    x = np.linspace(-1.25, 1.25, 11)
    Q = [no_peito_de(al, 2.40 - 0.155 * math.cos(a * 0.92), 0.165 * math.sin(a), 0.045) for a in x]
    j += [Peca(tubo(np.array([q for q, _ in Q]), 0.0065, 6), "h", "couro", plana=True, teto=300)]
    j += espinhos([q for q, _ in Q], [np.array([0, -0.25, -1.0]) + n * 0.1 for _, n in Q], 0.055 + 0.045 * np.cos(x * 1.1), 0.0135, "o", "osso", torce=0, pesos="spine01")
    j += correia(al, (0.62, 1.88), (-0.90, 2.40), "h", 0.052, metal="m") + correia(al, (math.pi - 0.60, 1.88), (math.pi + 0.90, 2.42), "h", 0.052)
    # facas de arremesso na correia
    for i in range(4):
        u, z = 0.62 - 1.52 * (0.18 + i * 0.13), 1.88 + 0.52 * (0.18 + i * 0.13)
        w = np.array([math.sin(u), -math.cos(u), 0])
        q, n = al.raio(w * 1.2 + [0, 0.02, z], -w)
        j += [Peca(caixa(q + n * 0.024, (0.018, 0.075, 0.010), para(n) @ gira((0, 0, 1), -20), 0.003), "m", "metal", plana=True, teto=60), Peca(tubo([q + n * 0.024 + para(n) @ gira((0, 0, 1), -20) @ np.array([0, y, 0]) for y in (0.035, 0.090)], 0.0085, 7), "h", "couro", plana=True, teto=60)]
    j += cinta(al, "h", "m", 1.86, 0.085, "cima") + bolsa(al, 1.15, 1.82, 0.095, 0.110, zona="h", parte="cima") + bolsa(al, -1.35, 1.82, 0.080, 0.095, zona="h", parte="cima")
    for s in (1, -1):
        j += membro("antebraco", s, espelho([(0, 0.06), (1.6, 0.10), (1.7, 0.92), (0, 0.98)]), "h", "couro", fio=0.005, fio_zona="m", off=0.020, esp=0.016, passo=0.014)
        for v in (0.28, 0.52, 0.76):  # amarras
            a_, b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
            q = [Alvo(j[-2].obj).perto(a_ + (b_ - a_) * v + w) for w in _roda(b_ - a_, 0.10, 26)]
            j.append(Peca(tubo([a + n * 0.004 for a, n in q], 0.0062, 6, volta=True), "v", "pano", plana=True, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", teto=260))
    j += ombreira(1, OMBROS["lisa"], "h", "couro", 0.006, "m", 0.150)
    e = ombro(1, 0.150)
    Q = [e.raio(e.projeta(u, v)[0], 0) for u, v in ((0, 0.55), (0.42, 0.42), (-0.42, 0.42))]
    j += espinhos([a + n * 0.044 for a, n in Q], [n for _, n in Q], 0.075, 0.015, "o", "osso", pesos=peso_ombro(1))
    c, cc = calca("c", (0.012, 0.026, 0.030, 0.014), 1.98, 1.90, 0.09, "sarja")
    for s in (1, -1):
        c += membro("coxa", s, espelho([(0, 0.30), (0.9, 0.34), (1.0, 0.78), (0, 0.86)]), "h", "couro", giro=0.35, off=0.030, esp=0.012, passo=0.018, alvo=Alvo(cc)) + joelheira(s, REDONDA, "h", "couro", 0.098, 0.005, "m")
    return j + b + c + bota_de_pele("d", "p", "s", 0.66, amarra="v") + luvas("h", False)


@peca("chapeu-cacador", {"a": ("Pelagem", "#7a6450"), "b": ("Focinho", "#c9b79a"), "e": ("Pontas", "#3a2c22"), "f": ("Forro", "#4a2f20"), "o": ("Presas", "#f2e8cf"), "g": ("Olhos", "#e8a92c")}, 1024, **CAPUZ)
def chapeu_cacador():
    """A pele de um lobo grande sobre a cabeça: focinho na testa, orelhas e juba."""
    out = capuz_vestido("a", "f", 0.045, 0.04, 0.02, None, beira=[(0, 0.012, -0.2)], corte=lambda a: 1 + 0.10 * np.sin(a * 5) + 0.05 * np.sin(a * 11), dobra=0.4)
    o = out[0].obj
    out[0].trama = "pelo"
    al = Alvo(o)
    # focinho
    u = np.linspace(0, 2 * math.pi, 30, endpoint=False)
    lin = []
    for t in np.linspace(0, 1, 12):
        w, h = 0.105 * (1 - 0.50 * t**0.8), 0.072 * (1 - 0.42 * t)
        c = np.array([0, -0.185 - 0.195 * t, 2.985 - 0.040 * t - 0.018 * t**2])
        lin.append(c + np.c_[np.sin(u) * w, 0 * u, np.cos(u) * h * np.where(np.cos(u) > 0, 1.0, 0.55)])
    f = virada(aneis(lin, True), (0, -0.28, 2.96))
    claro = lambda q, n, t: passo(0.0, 0.03, 2.975 - q[:, 2] - 0.10 * (q[:, 1] + 0.38)) # noqa: E731
    out.append(P(divide(f, 1), "a", "pano", trama="pelo", dobra=0.2, estampa=claro, zona2="b", teto=900))
    out.append(P(esfera((0, -0.384, 2.955), (0.030, 0.020, 0.022), 14, 10), "e", "couro", plana=True, teto=200))
    for s in (1, -1):
        out += orelha_de_bicho(s, "a", "b", 0.118, 3.045, 0.135, 0.115, 0.32, 0.02)
        out.append(P(esfera((s * 0.066, -0.232, 3.022), (0.019, 0.012, 0.011), 12, 8, gira((0, 1, 0), s * 20)), "g", "luz", plana=True, teto=140))
        out.append(P(tubo(curva([(s * 0.036, -0.250, 3.030), (s * 0.070, -0.240, 3.046), (s * 0.104, -0.205, 3.036)], 10), 0.009, 6), "e", "pano", plana=True, teto=80))
        out += [_de(x, "cabeca", "head") for x in espinhos([(s * 0.046, y, 2.930) for y in (-0.36, -0.325, -0.29, -0.255)], [(0, -0.1, -1)] * 4, (0.046, 0.026, 0.026, 0.030), 0.0085, "o", "osso", torce=0)]
    # juba no alto e atrás
    pts, nor, rumo = [], [], []
    r = np.random.default_rng(3)
    for y, z in ((-0.12, 3.2), (-0.05, 3.2), (0.02, 3.2), (0.09, 3.2), (0.15, 3.2)):
        for x in np.linspace(-0.13, 0.13, 9):
            q, n = al.raio((x + r.normal(0, 0.01), y, z), (0, 0, -1))
            if q is not None:
                pts.append(q), nor.append(n), rumo.append((x * 1.5, 1.0, 0.15))
    for z in np.linspace(2.94, 2.62, 7):
        for x in np.linspace(-0.16, 0.16, 9):
            q, n = al.raio((x, 1.0, z), (0, -1, 0))
            if q is not None:
                pts.append(q), nor.append(n), rumo.append((x * 1.5, 0.25, -1.0))
    out.append(pelagem(np.array(pts), np.array(nor), np.array(rumo), 0.105, 0.026, 2, "a", "cabeca", "head", cai=0.2, solta=0.22, tons=("#6a6a6a", "#d0d0d0", "#ffffff")))
    q = max(beiras(o), key=lambda b: -b[:, 1].mean() if len(b) > 20 else -9)
    q = refaz(np.r_[q, q[:1]], 54)[:-1]
    fora = q - [0, -0.10, 2.775]
    fora[:, 1] = -0.03
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    out.append(pelagem(np.repeat(q, 2, 0), np.repeat(np.c_[fora[:, 0] * 0.4, -np.ones(len(q)), fora[:, 2] * 0.4], 2, 0), np.repeat(fora, 2, 0) + np.tile([[0, 0.6, 0], [0, 0.0, 0]], (len(q), 1)), 0.070, 0.022, 1, "b", "cabeca", "head", cai=0.2, solta=0.3))
    return out


# ---------------------------------------------------------------- Detetive da Névoa
@peca("roupa-detetive", {"a": ("Sobretudo", "#b8966a"), "f": ("Forro", "#5a2f2a"), "h": ("Camisa", "#eceae4"), "g": ("Gravata", "#8c1f28"), "b": ("Colete", "#4a4036"), "c": ("Calça", "#3a3a44"), "d": ("Couro", "#3a2417"), "m": ("Metal", "#c9a24a"), "s": ("Sola", "#17110d")}, cano=0.25, **BARRA(1.97), cos=1.885, **SOBRE)
def detetive():
    ponto_ = [(0.012, 0.014)]
    j, t, m = casaca("a", None, "f", 0.060, 0.70, manga=1.93, gola="nada", galao=[(0, 0.004, -0.2)], vao=0.30, larg_=0.15, pregas=5, trama="sarja", abre_=lambda z: 0.030 + 0.20 * np.clip(z - 2.10, 0, 0.35), sobra=0.12)
    for q in j:
        q.pesponto = ponto_
    al = Alvo(t)
    j += lapela(al, "a", 0.135, 2.02, 0.055, pico=0.020) + gola_pe(t, "a", 0.110, 0.085, 0.050)
    for s in (1, -1):  # galões de ombro, correia do punho e bolsos
        e, w = ombro(s, 0.128), peso_ombro(s)
        j += _faz(e, e.projeta, [(u, v) for u, v in ((-0.20, 0.10), (0.20, 0.10), (0.18, 1.02), (0, 1.14), (-0.18, 1.02))], (0.128, 0.128), "a", "pano", "cima", 0, None, pesos=w, off=0.010, esp=0.010, passo=0.012, alisa_=1, trama="sarja")
        k, n = e.raio(e.projeta(0, 0.98)[0], 0)
        j.append(Peca(botao(k + n * 0.026, n, 0.010), "d", "placa", plana=True, teto=100, pesos=w))
        am = Alvo(m)
        a_, b_ = J["lowerarm01.L" if s > 0 else "lowerarm01.R"], J["wrist.L" if s > 0 else "wrist.R"]
        q = [am.perto(a_ + (b_ - a_) * 0.80 + w) for w in _roda(b_ - a_, 0.12, 30)]
        j.append(Peca(fita(suaviza(np.array([x[0] + x[1] * 0.008 for x in q]), 3, True), np.array([x[1] for x in q]), 0.034, 0.008, volta=True), "a", "pano", trama="sarja", dobra=0, pesponto=[(0.006, 0.010)], teto=420, quina=False))
        j += bolso(al, s * 0.190, 1.86, 0.120, 0.040, "a", trama="sarja", gira_=s * 0.25)
        j += fecha_com(al, (2.14, 2.03, 1.92), "d", s * 0.095, 0.0135)
    j += cinta(al, "a", "m", 1.835, 0.062, "cima", classe="pano") + [x for x in laco(al, -0.120, 1.835, "a", 0.050, "cima", None, 0.24)][:1]
    v, av = debaixo("b", j, 0.24, None, 0.022, 1.76, 0.2, "sarja")
    b, ab = debaixo("h", j + v, 0.05, "social", 0.012, 1.80, 0.3)
    g = placa(ab, plano(0, 0), [(-0.020, 2.448), (0.020, 2.448), (0.016, 2.412), (0.034, 2.16), (0, 2.10), (-0.034, 2.16), (-0.016, 2.412)], 0.018, 0.010, 0.005, passo=0.010, alisa_=1)
    j.append(Peca(g[0], "g", trama="sarja", dobra=0.2, teto=300, costuras=[]))
    q, n = no_peito_de(av, 2.02, 0.10, 0.014)  # corrente do relógio
    w, _ = no_peito_de(av, 2.00, 0.015, 0.014)
    j += corrente(curva([q, (q + w) / 2 - [0, 0.010, 0.050], w], 18), "m", 0.010, 0.0026, pesos="spine03")
    c, cc = calca("c", (0.010, 0.020, 0.024, 0.026), 1.97, 1.885, 0.06, "sarja", vinco=True, costura=False)
    return j + v + b + c + sapato("d", "s") + luvas("d")


@peca("chapeu-detetive", {"a": ("Feltro", "#a88458"), "b": ("Fita", "#3a2417"), "p": ("Pena", "#8c1f28")}, 768, **touca(2.875, (0.180, 0.202, 0.18)))
def chapeu_detetive():
    fundo_ = lambda a, t: np.c_[-np.sin(a) * 0.050 * np.exp(-((np.abs(np.arctan2(np.sin(a), np.cos(a))) - 0.72) ** 2) / 0.10) * passo(0.35, 0.9, np.full(len(a), t)), 0 * a, -0.050 * np.exp(-((np.sin(a) * math.cos(t * math.pi / 2) ** 0.5) / 0.32) ** 2) * float(passo(0.70, 1.0, t))]  # noqa: E731
    o = copa(0.191, 0.215, 0.200, 2.872, e=0.45, n=20, forma=fundo_)
    p, a = contorno(0.191, 0.215, 2.872, seg=80)
    b = aba(p, a, lambda a: 0.120, lambda a, t: 0.055 * np.cos(a).clip(0) * t**1.4 - 0.030 * np.sin(a) ** 2 * t**2 - 0.045 * (-np.cos(a)).clip(0) * t**1.6, 8, 0.009)
    out = [P(o, "a", dobra=0.5, teto=2200), P(b, "a", dobra=0.1, beira=[(0, 0.008, -0.25)], teto=2400), P(volta(0.191, 0.215, 2.905, 0.054, 0.006), "b", "fibra", dobra=0.2, teto=800)]
    q = np.array([0.200, -0.015, 2.905])
    out.append(P(serie([q], [(1, 0, 0.1)], [(0, 0.45, 1.0)], 0.15, 0.038, "p", levanta=0.12, treme=0).obj, "p", plana=True, tom=None, teto=200))
    return out


# ---------------------------------------------------------------- Mercenário Cromado
@peca("roupa-cyber", {"a": ("Cromo", "#c4ccd8"), "b": ("Jaqueta", "#1c1b26"), "n": ("Neon", "#ff3f8f"), "k": ("Neon 2", "#3ae8ff"), "h": ("Malha", "#2a2a3a"), "f": ("Forro", "#5a2f9a"), "e": ("Mecânica", "#4a5060"), "c": ("Calça", "#20222e"), "d": ("Bota", "#17171f"), "l": ("Cadarço", "#ff3f8f"), "s": ("Sola", "#0d0d12"), "m": ("Metal", "#8f98a8")}, cano=0.56, **BARRA(1.90), cos=1.885, **SOBRE)
def cyber():
    m_ = malha_justa("h", "fibra", "hexa", 0.010, 2.0, False)
    al = Alvo(m_[0].obj)
    p = m_ + peitoral("a", "n", "metal", 0.0, "curto", 0.028, abdome=0, costas=True)
    ap = Alvo(p[1].obj, p[0].obj)
    for i in range(4):
        z = 2.050 - i * 0.052
        p += tronco(espelho([(0.04, z + 0.020), (0.62, z + 0.030), (0.66, z - 0.010), (0.04, z - 0.022)]), "e" if i % 2 else "a", "metal", off=0.018, esp=0.011, bojo=0.005, passo=0.016, teto=320)
    p += neon([risco(ap, [(s * 0.020, 2.40), (s * 0.085, 2.33), (s * 0.085, 2.20), (s * 0.170, 2.16)], 0.006) for s in (1, -1)], "n")
    # jaqueta sem mangas, de gola alta, aberta
    j, t, m = jaqueta("b", None, 0.12, 1.84, 0.30, 0.056, 0.06, "couro", "couro", abre=lambda z: 0.120 + 0.03 * np.clip((2.45 - z) / 0.7, 0, 1))
    for q in j:
        q.forro, q.beira, q.zona2 = "f", [(0.004, 0.011, 0, 1)], "n"
    j += gola_pe(t, "b", 0.150, 0.100, 0.050, "couro", beira=[(0.004, 0.012, 0, 1)])
    j[-1].zona2, j[-1].forro = "n", "f"
    aj = Alvo(t)
    p = por_baixo(p[:1], j) + p[1:]
    j += neon([risco(aj, [(s * 0.040, 2.40), (s * 0.110, 2.30), (s * 0.110, 2.02), (0, 1.93)], 0.008, False) for s in (1, -1)], "k")
    p += j
    # o braço direito é de metal: placas, pistões e juntas
    s, tag = -1, "R"
    p += ombreira(s, OMBROS["gomo"], "a", "metal", 0, None, 0.146) + ombreira(1, OMBROS["uma"], "b", "couro", 0.005, "n", 0.146, fio_classe="luz")
    p += membro("braco", s, espelho([(0, 0.36), (1.3, 0.40), (1.7, 0.50), (1.5, 0.84), (0, 0.90)]), "a", "metal", off=0.024, bojo=0.012, passo=0.014)
    p += cotoveleira(s, REDONDA, "e", "metal", 0.066, 0) + membro("antebraco", s, espelho([(0, 0.08), (1.3, 0.14), (1.8, 0.34), (1.5, 0.92), (0, 0.97)]), "a", "metal", off=0.028, bojo=0.014, passo=0.014)
    p += riscas_no("antebraco", s, [[(0.0, 0.20), (0.0, 0.86)], [(0.8, 0.34), (0.8, 0.86)]], "k", None, 0.046) + riscas_no("braco", s, [[(0.0, 0.44), (0.0, 0.84)]], "k", None, 0.040)
    a_, b_ = J[f"upperarm01.{tag}"], J[f"lowerarm01.{tag}"]
    p.append(Peca(tubo([a_ + (b_ - a_) * 0.45 + [0, 0.060, 0], a_ + (b_ - a_) * 0.92 + [0, 0.062, 0]], [0.018, 0.012], 10), "e", "metal", plana=True, pesos=f"upperarm01.{tag}", teto=120))
    q = corpo_pano(0.014, 1.7, 2.0, 1, 0)
    recorta(q, lambda x: np.maximum(1.25 - longe_no_braco(x), -x[:, 0]))
    p.append(Peca(q, "b", "couro", trama="couro", dobra=0.4, teto=900))  # manguito do outro braço
    p += riscas_no("antebraco", 1, [[(0.0, 0.35), (0.0, 0.90)]], "n", None, 0.020)
    c, cc = calca("c", (0.014, 0.044, 0.052, 0.016), 1.90, 1.885, 0.12, None)
    ac = Alvo(cc)
    c += cinta(ac, "d", "m", 1.855, 0.066) + bolsa(ac, 1.35, 1.82, 0.10, 0.12, 0.05, "b", "n") + bolsa(ac, -1.25, 1.82, 0.085, 0.105, zona="b", metal="n") + correia(ac, (-0.55, 1.86), (0.80, 1.72), "d", 0.036, parte="baixo")
    for s in (1, -1):
        base = volta_de(J["upperleg01.L" if s > 0 else "upperleg01.R"], J["lowerleg01.L" if s > 0 else "lowerleg01.R"], (s, -0.35, 0), 0.24)
        cast = lambda u, v, s=s, base=base: base(u * s, v)  # noqa: E731
        c += _faz(ac, cast, [(-0.58, 0.26), (0.58, 0.26), (0.58, 0.50), (-0.58, 0.50)], (0.13, 1), "b", "fibra", "baixo", 0.004, "n", "luz", off=0.022, esp=0.024, bojo=0.008, passo=0.016)
        c += joelheira(s, BICO, "a", "metal", 0.108, 0) + riscas_no("canela", s, [[(0.9, 0.08), (0.9, 0.56)]], "k", ac, 0.006, parte="baixo")
    return p + c + bota("d", "s", 0.56, cadarco="l", fivelas=(0.42, 0.50), larga=1.2, salto=0.02) + luvas("d", False) + manopla(-1, "a", None, "metal", 0)


@peca("chapeu-cyber", {"v": ("Visor", "#ff3f8f"), "a": ("Armação", "#c4ccd8"), "e": ("Mecânica", "#23232f"), "k": ("Luz", "#3ae8ff")}, 64, **aperta(-0.010, (0.200, 9.0, 0.238), 0.018, (0, -0.010, 2.80), (0, 1, 0)))
def chapeu_cyber():
    u = np.linspace(-1.42, 1.42, 46)
    faixa_ = lambda z, r, k=1.0: np.c_[np.sin(u) * (0.196 + r), -0.012 - np.cos(u) * (0.222 + r) * k, z - 0.010 * np.abs(u) ** 2]  # noqa: E731
    v = folha_de([faixa_(2.752, 0.012), faixa_(2.772, 0.022), faixa_(2.806, 0.022), faixa_(2.826, 0.012)])
    if normais(v)[:, 1].mean() > 0:
        edita(v, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    out = [P(divide(v, 1), "v", "vidro", tom=lambda co: 0.55 + 0.25 * passo(2.78, 2.82, co[:, 2]), plana=True, teto=900)]
    out += [P(tubo(faixa_(z, r), 0.0058, 7), "a", "metal", plana=True, teto=500) for z, r in ((2.750, 0.014), (2.828, 0.014))]
    out.append(P(tubo(faixa_(2.789, 0.026)[8:-8], 0.0032, 5), "v", "luz", plana=True, teto=260))
    for s in (1, -1):
        q = np.array([s * 0.205, -0.030, 2.785])
        out += [P(caixa(q + [0, 0.012, 0.0], (0.026, 0.100, 0.082), gira((0, 0, 1), 0), 0.010, 2), "e", "placa", plana=True, teto=200), P(torno([(0.026, 0), (0.030, 0.010), (0.020, 0.018)], 6, q + [s * 0.012, 0.018, 0], (s, 0, 0)), "a", "metal", plana=True, teto=100), P(torno([(0.015, 0.016), (0.001, 0.021)], 6, q + [s * 0.012, 0.018, 0], (s, 0, 0)), "k", "luz", plana=True, teto=30)]
    out += [P(tubo([(0.214, 0.045, 2.81), (0.226, 0.075, 2.96), (0.228, 0.080, 3.02)], [0.007, 0.005, 0.003], 7), "e", "placa", plana=True, teto=80), P(esfera((0.228, 0.080, 3.024), 0.0085, 8, 6), "k", "luz", plana=True, teto=60)]
    return out


# ---------------------------------------------------------------- Guardião Solar
@peca("roupa-solar", {"a": ("Placas", "#e8b04a"), "b": ("Filetes", "#fff1c4"), "g": ("Sol", "#ff8a2a"), "c": ("Pano", "#c8321c"), "e": ("Túnica", "#f4ead2"), "f": ("Forro", "#7a1f14"), "d": ("Couro", "#5a2f1c"), "s": ("Sola", "#2a1710")}, cano=0.80, **FARDA)
def solar():
    p, al = armadura("metal", forma="bico", ombros_=None, justa=("pano", "tela"), fio=1.1, abdome=2, raio=0.156)
    sol = lambda q, n, t: emblema_sol(q, 0.0, 1.42, 0.100, 16)  # noqa: E731
    # o sol no peito: disco aceso com raios
    q, n = no_peito_de(al, 2.24, 0, 0.012)
    p += [Peca(x.obj, x.zona, x.classe, "cima", plana=True, pesos="spine01", teto=9999) for x in halo(q + n * 0.010, 0.050, "b", 16, 0.062, 0.013, rumo=n, fio=0.007, alterna=0.55, grosso=0.006)] + [Peca(esfera(q + n * 0.004, (0.046, 0.046, 0.026), 18, 10, para(n)), "g", "luz", plana=True, pesos="spine01", teto=300)]
    for s in (1, -1):
        p += ombreira(s, OMBROS["asa"], "a", "metal", 0.008, "b", 0.158)
        e = ombro(s, 0.158)
        Q = [e.raio(e.projeta(u * s, 0.50 + 0.25 * (1 - abs(u)))[0], 0) for u in (-0.66, -0.36, -0.05, 0.26, 0.58)]
        p.append(serie([a + m * 0.046 for a, m in Q], [m for _, m in Q], [(s * 0.55, 0.30 * (i - 2) * 0.5, 1.0) for i in range(5)], (0.13, 0.19, 0.24, 0.20, 0.14), 0.045, "b", "metal", levanta=0.42, pesos=peso_ombro(s), treme=0, varia=0, forma={"curva_": 0.10, "cava": 0.5}))
        a, m = e.raio(e.projeta(0, 0.10)[0], 0)
        p += gema(a + m * 0.054, m, 0.024, "g", "b", pesos=peso_ombro(s))
    p += tabardo(al, 1.85, 0.60, 0.50, "e", zona2="g", estampa=sol, forro="c", beira=[(0.012, 0.034, 0, 1)]) + saiote(al, "a", "b", "metal", 8, 1.86, 0.20, 0.55)
    p += cinta(al, "b", None, 1.86, 0.062, "cima", fivela_=False, classe="metal") + medalhao(al, 0, 1.86, 0.046, "a", "g")
    k = capa(2.50, 0.36, 0.200, 0.56, "c", "f", beira=[(0.014, 0.036, 0, 1)], zona2="a", topo=al, estampa=lambda q, n, t: emblema_costas(q, 0.0, 1.55, 0.21))
    # o disco solar nas costas
    c, _ = nas_costas_de(al, 2.30, 0, 0.115)
    return p + k + halo(c + [0, 0, 0.10], 0.265, "a", 16, 0.170, 0.030, luz_="g", alterna=0.60, fio=0.014)


def emblema_costas(q, cx, cz, r, pontas=16):
    u, v = (q[:, 0] - cx) / r, (q[:, 2] - cz) / r
    d, a = np.hypot(u, v), np.arctan2(v, u)
    raio = 0.60 + 0.38 * np.abs(np.cos(a * pontas / 2)) ** 1.6
    return np.where(d < 1.2, passo(-0.015, 0.015, np.maximum(np.minimum(raio - d, d - 0.46), 0.38 - d)), 0)


def _elmo_aberto(zona="a", fio_zona="b", forro="d", classe="metal", crista=0.018, trama_="escova", abre_=0.116, fecha_=0.016, baixo=2.535, tras=1.0, forma=None):
    """Casco que cobre a cabeça e as faces, com o rosto livre. Devolve (peças, casco)."""
    f = forma or (lambda a, t: np.c_[0 * a, 0 * a, crista * np.exp(-((np.sin(a) / 0.16) ** 2)) * math.sin(t * math.pi / 2)])
    o = copa(0.196, 0.222, 0.230, 2.80, n=18, forma=f)
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    s = virada(aneis([np.c_[np.sin(a) * 0.196 * k, -0.012 - np.cos(a) * 0.222 * np.where(np.cos(a) < 0, 1 + (k2 - 1) * tras, k2), np.full(72, z)] for z, k, k2 in ((2.80, 1, 1), (2.74, 0.995, 0.99), (2.68, 0.96, 0.95), (2.62, 0.90, 0.90), (2.575, 0.90, 0.88), (baixo, 0.96, 0.92))]), EIXO + [0, 0, 2.7])
    recorta(s, lambda q: np.where((q[:, 1] < 0) & (q[:, 2] < 2.822), abre_ + fecha_ * np.clip((2.70 - q[:, 2]) / 0.15, -1, 1) - np.abs(q[:, 0]), -1.0))
    out = [P(divide(o, 1), zona, classe, trama=trama_, teto=2400), P(divide(s, 1), zona, classe, trama=trama_, forro=forro, teto=2000)]
    if fio_zona:
        out.append(P(volta(0.197, 0.223, 2.812, 0.026, 0.007), fio_zona, "metal", trama="escova", teto=900))
        for q in beiras(s):
            if len(q) > 20:
                out.append(P(tubo(np.r_[q, q[:1]] if np.linalg.norm(q[0] - q[-1]) < 0.05 else q, 0.0055, 6), fio_zona, "metal", plana=True, teto=800))
    return out, o


@peca("chapeu-solar", {"a": ("Elmo", "#e8b04a"), "b": ("Filetes", "#fff1c4"), "g": ("Sol", "#ff8a2a"), "d": ("Forro", "#5a2f1c")}, 768, **touca(2.62, (0.182, 0.206, 0.212), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_solar():
    out, o = _elmo_aberto()
    c = np.array([0, -0.232, 2.930])
    out += [P(x.obj, x.zona, x.classe, plana=True, teto=9999) for x in halo(c, 0.040, "b", 11, 0.150, 0.017, rumo=(0, -1, 0.25), de=-1.45, ate=1.45, fio=0.007, alterna=0.60, grosso=0.007)]
    out.append(P(esfera(c, (0.038, 0.038, 0.022), 18, 10, para((0, -1, 0.25))), "g", "luz", plana=True, teto=300))
    for s in (1, -1):  # as asas de raios nas laterais
        q = np.array([s * 0.200, 0.000, 2.830])
        out.append(P(serie([q + [0, 0.012 * i, 0] for i in range(4)], [(s, 0, 0)] * 4, [(s * 0.10, 0.35 + 0.40 * i, 1.0 - 0.18 * i) for i in range(4)], (0.24, 0.23, 0.20, 0.16), 0.050, "b", levanta=0.15, treme=0, varia=0, forma={"curva_": 0.06, "cava": 0.4}).obj, "b", "metal", plana=True, teto=500))
        out += _joia(q + [s * 0.006, 0.004, 0], (s, 0, 0), 0.022, "g", "b")
    return out


# ---------------------------------------------------------------- Viajante do Tempo
def _padrao_de_rodas(q, n, t):
    """Rodas dentadas bordadas perto da barra do casaco."""
    r = np.random.default_rng(12)
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42
    out = np.zeros(len(q))
    for _ in range(26):
        a0, z0, k = r.uniform(-1.3, 1.3), 0.62 + 0.85 * r.uniform() ** 1.7, r.uniform(0.030, 0.075)
        u, v = (a - a0) / k, (q[:, 2] - z0) / k
        d, w = np.hypot(u, v), np.arctan2(v, u)
        borda_ = 0.86 + 0.13 * passo(-0.2, 0.2, np.sin(w * 12))
        out = np.maximum(out, passo(0.0, 0.05, np.minimum(borda_ - d, d - 0.62)))
        out = np.maximum(out, passo(0.0, 0.05, np.minimum(0.11 - np.abs(np.sin(w * 2.5)) * d, 0.66 - d)))
    return out * (q[:, 2] < 1.80)


@peca("roupa-tempo", {"a": ("Casaco", "#3f2a78"), "b": ("Latão", "#d9a93f"), "f": ("Forro", "#1fa39a"), "h": ("Colete", "#7a2f4a"), "k": ("Camisa", "#f2ece0"), "w": ("Mostradores", "#fbf3dc"), "g": ("Areia do tempo", "#5fe8d8"), "c": ("Calça", "#23232f"), "d": ("Couro", "#3a2417"), "s": ("Sola", "#17110d"), "m": ("Metal", "#d9a93f")}, cano=0.74, **FARDA)
def tempo():
    galao = [(0.006, 0.020, 0, 1), (0.028, 0.033, 0, 1)]
    j, t, m = casaca("a", "b", "f", 0.090, 0.42, gola="pe", alto=0.115, canhao="a", galao=galao, vao=0.55, larg_=0.19, pregas=6)
    next(q for q in j if q.grade is not None).estampa = _padrao_de_rodas
    al, am = Alvo(t), Alvo(m)
    listra = lambda q, n, t: passo(0.0045, 0.003, np.abs((q[:, 0] + 0.5) % 0.034 - 0.017))  # noqa: E731
    v, av = debaixo("h", j, 0.20, None, 0.024, 1.78, 0.2, "tela", estampa=listra, zona2="b")
    b, ab = debaixo("k", j + v, 0.02, "alta", 0.012, 1.82, 0.3)
    j += fecha_com(av, np.linspace(1.88, 2.20, 5), "m", 0, 0.011, classe="metal")
    for i in range(4):  # babado da camisa
        z = 2.420 - i * 0.045
        u = np.linspace(-1, 1, 25)
        q = [np.c_[u * (0.040 + 0.006 * i), 0 * u - 0.012 * np.cos(u * 14) * k, np.full(25, z - 0.052 * k)] for k in (0, 0.5, 1)]
        o = folha_de([np.array([ab.raio((x[0], -1.2, x[2]), (0, 1, 0))[0] + [0, -0.014 + x[1] - 0.006 * i, 0] for x in linha]) for linha in q])
        espessa(o, 0.005, 0)
        j.append(Peca(divide(o, 1), "k", "pano", dobra=0.2, teto=300, pesos="spine01"))
    # relógio grande no ombro, engrenagens soltas e a ampulheta no cinto
    e, w = ombro(1, 0.150), peso_ombro(1)
    p, n = e.raio(e.projeta(0, 0.42)[0], 0)
    j += ombreira(1, OMBROS["uma"], "d", "couro", 0.007, "b", 0.150) + mostrador(p + n * 0.060, n, 0.070, "w", "d", "b", pesos=w) + engrenagem(p + n * 0.050 + [0.045, -0.052, -0.055], n + [0.2, -0.5, 0], 0.044, "b", 10, pesos=w) + engrenagem(p + n * 0.050 + [0.010, 0.070, -0.040], n + [0, 0.5, 0], 0.036, "b", 9, pesos=w)
    q, n = no_peito_de(al, 2.24, -0.155, 0.012)
    j += mostrador(q, n, 0.040, "w", "d", "b", pesos="spine01", hora=(4.0, 0.6))
    r, _ = no_peito_de(av, 2.06, -0.030, 0.016)
    j += corrente(curva([q - [0, 0.006, 0.040], (q + r) / 2 - [0, 0.030, 0.090], r], 24), "b", 0.012, 0.0030, pesos="spine02")
    j += engrenagem(*nas_costas_de(al, 2.27, 0.0, 0.006), 0.110, "b", 14, 0.22, 0.012, pesos="spine01") + engrenagem(*nas_costas_de(al, 2.12, 0.105, 0.006), 0.058, "b", 10, pesos="spine02") + mostrador(*nas_costas_de(al, 2.27, 0.0, 0.022), 0.056, "w", "d", "b", pesos="spine01", hora=(5.0, 2.4))
    ac = Alvo(v[0].obj, t)
    j += cinta(ac, "d", "m", 1.855, 0.070, "cima") + bolsa(ac, 1.05, 1.82, 0.085, 0.10, zona="d", parte="cima")
    c = no_peito_de(ac, 1.76, -0.215, 0.050)[0]
    vidro_ = torno([(0.001, -0.060), (0.034, -0.058), (0.036, -0.036), (0.008, 0), (0.036, 0.036), (0.034, 0.058), (0.001, 0.060)], 18, c)
    j += [Peca(vidro_, "g", "vidro", plana=True, tom=lambda co: np.full(len(co), 0.35), pesos="root", teto=400), Peca(junta([torno([(0.034, -0.057), (0.034, -0.040), (0.004, -0.022)], 16, c), torno([(0.003, 0.004), (0.020, 0.024), (0.001, 0.027)], 14, c)]), "g", "luz", plana=True, pesos="root", teto=300)]
    j.append(Peca(junta([torno([(0.044, h - 0.006), (0.046, h), (0.044, h + 0.006), (0.001, h + 0.006)], 16, c) for h in (-0.064, 0.060)] + [tubo([c + [math.sin(x) * 0.038, math.cos(x) * 0.038, -0.062], c + [math.sin(x) * 0.038, math.cos(x) * 0.038, 0.062]], 0.0045, 6) for x in (0.5, 2.6, 4.7)]), "b", "metal", plana=True, pesos="root", teto=700))
    c_, _ = calca("c", (0.010, 0.014, 0.016, 0.014), 1.98, 1.90, 0.05, "tela")
    _ = am
    return j + v + b + c_ + bota("d", "s", 0.74, vira=(0.08, "d"), salto=0.030, fivelas=(0.32, 0.46)) + luvas("d")


@peca("chapeu-tempo", {"a": ("Cartola", "#3f2a78"), "h": ("Fita", "#7a2f4a"), "b": ("Latão", "#d9a93f"), "w": ("Mostrador", "#fbf3dc"), "d": ("Couro", "#3a2417"), "v": ("Lentes", "#5fe8d8")}, 768, **touca(2.88, (0.176, 0.198, 0.20)))
def chapeu_tempo():
    a_ = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    perfil = [(0.0, 1.0), (0.10, 0.96), (0.5, 0.93), (0.85, 1.00), (0.96, 1.05), (1.0, 1.03), (1.004, 0.92), (1.0, 0.0)]
    tomba = lambda h: 0.030 * h  # noqa: E731
    o = virada(aneis([np.c_[np.sin(a_) * 0.190 * r + tomba(h), -0.012 - np.cos(a_) * 0.212 * r, 2.875 + 0.270 * h - 0.030 * h * np.sin(a_)] for h, r in perfil], True), EIXO + [0, 0, 3.0])
    p, a = contorno(0.190, 0.212, 2.876, seg=72)
    b = aba(p, a, lambda a: 0.098, lambda a, t: 0.016 * np.cos(a) ** 2 * t - 0.050 * np.sin(a) ** 2 * t**2, 6, 0.010)
    out = [P(o, "a", dobra=0.5, teto=1500), P(b, "a", dobra=0.2, beira=[(0, 0.008, 0, 1)], zona2="b", teto=1800), P(volta(0.189, 0.211, 2.912, 0.060, 0.007), "h", "fibra", dobra=0.2, teto=800)]
    c, n = np.array([0.085, -0.212, 2.945]), np.array([0.42, -1, 0.05])
    out += [_de(x, "cabeca", "head") for x in mostrador(c, n, 0.050, "w", "d", "b", hora=(0.9, 3.6)) + engrenagem(c + [0.080, 0.048, -0.012], n + [0.7, 0, 0], 0.040, "b", 10) + engrenagem(c + [0.052, 0.020, 0.062], n + [0.3, 0, 0.1], 0.028, "b", 8)]
    # óculos de aviador erguidos na aba
    for s in (1, -1):
        k, m = np.array([s * 0.058 - 0.045, -0.235, 2.912]), np.array([s * 0.16 - 0.10, -1.0, 0.18])
        out += [P(torno([(0.036, 0), (0.043, 0.008), (0.043, 0.026), (0.036, 0.032)], 20, k, m, True), "b", "metal", plana=True, teto=300), P(torno([(0.037, 0.022), (0.020, 0.029), (0.001, 0.031)], 18, k, m), "v", "vidro", plana=True, teto=160, tom=lambda co: np.full(len(co), 0.55))]
    out.append(P(volta(0.196, 0.218, 2.905, 0.026, 0.006), "d", "couro", plana=True, teto=500))
    return out


# ---------------------------------------------------------------- Cavaleiro do Crepúsculo
@peca("roupa-crepusculo", {"a": ("Placas", "#2f2a4a"), "b": ("Filetes", "#c9a4ff"), "g": ("Lua", "#ff9a5a"), "c": ("Pano", "#7a3fa8"), "f": ("Forro", "#d2584a"), "e": ("Malha", "#1b1830"), "d": ("Couro", "#1f1a24"), "s": ("Sola", "#120f17")}, cano=0.80, **FARDA)
def crepusculo():
    p, al = armadura("placa", forma="nobre", ombros_=None, justa=("pano", "tela"), fio=0.9, raio=0.156)
    p += emblema(al, 0, 2.24, lua(0.40, 16, math.pi * 0.5), "g", "luz", 0.075, off=0.012, esp=0.012, passo_=0.008) + emblema(al, 0, 2.262, estrela_de(4, 0.30), "b", "metal", 0.030, off=0.020)
    for s in (1, -1):
        p += ombreira(s, OMBROS["grande"], "a", "placa", 0.008, "b", 0.158)
        e = ombro(s, 0.158)
        # lâminas de lua que sobem do ombro
        a, m = e.raio(e.projeta(0.05 * s, 0.74)[0], 0)
        x = np.linspace(0, 1, 18)
        c = curva([a + m * 0.050, a + [s * 0.110, 0.010, 0.100], a + [s * 0.120, 0.020, 0.230], a + [s * 0.030, 0.030, 0.330]], 18)
        k = np.gradient(c, axis=0)
        k /= np.linalg.norm(k, axis=1, keepdims=True)
        n = np.cross(k, [0, 1.0, 0])
        w = 0.042 * np.sin(np.clip(x * 1.05 + 0.15, 0, 1) * math.pi) ** 0.8 + 0.001
        o = aneis([np.array([q + v * h, q + np.array([0, 0.010, 0]) * (h / 0.042), q - v * h * 0.4, q - np.array([0, 0.010, 0]) * (h / 0.042)]) for q, v, h in zip(c, n, w)], True)
        para_fora(o)
        p.append(Peca(o, "b", "metal", plana=True, pesos=peso_ombro(s), teto=400))
        a, m = e.raio(e.projeta(0, 0.10)[0], 0)
        p += gema(a + m * 0.056, m, 0.022, "g", "b", pesos=peso_ombro(s))
    ceu = lambda q, n, t: _ceu(q, 0.9, 5)  # noqa: E731
    p += saia(al, 1.85, 0.52, 0.15, 15, 6, 6, 0.020, vao=0.62, zona="c", forro="f", beira=[(0.010, 0.026, 0, 1)], zona2="b", estampa=ceu, corte=rasgado(0.90, 0.10, 5)) + saiote(al, "a", "b", "placa", 7, 1.86, 0.19, 0.62)
    p += cinta(al, "d", None, 1.865, 0.062, "cima", fivela_=False) + emblema(al, 0, 1.865, lua(0.40, 14, math.pi * 0.5), "b", "metal", 0.042, off=0.018)
    k = capa(2.50, 0.30, 0.200, 0.58, "c", "f", beira=[(0.010, 0.026, 0, 1)], zona2="b", topo=al, corte=rasgado(0.86, 0.14, 5), estampa=lambda q, n, t: np.maximum(_ceu_capa(q), _lua_capa(q, 0, 1.62, 0.17)))
    return p + k


def _ceu_capa(q, n=60, semente=9, de=0.35, ate=1.35):
    r = np.random.default_rng(semente)
    out = np.zeros(len(q))
    for _ in range(n):
        x0, z0, k = r.uniform(-0.5, 0.5), de + (ate - de) * r.uniform() ** 1.6, r.uniform(0.012, 0.034)
        u, v = np.abs(q[:, 0] - x0) / k, np.abs(q[:, 2] - z0) / k
        m = (u < 1) & (v < 1)
        out[m] = np.maximum(out[m], passo(1.02, 0.90, np.sqrt(u[m]) + np.sqrt(v[m])))
    return out


def _lua_capa(q, x0, z0, r):
    d = np.hypot(q[:, 0] - x0, q[:, 2] - z0)
    e = np.hypot(q[:, 0] - x0 - r * 0.38, q[:, 2] - z0 - r * 0.22)
    return passo(-0.004, 0.004, np.minimum(r - d, e - r * 0.82))


@peca("chapeu-crepusculo", {"a": ("Elmo", "#2f2a4a"), "b": ("Lua", "#c9a4ff"), "g": ("Pedra", "#ff9a5a"), "p": ("Pluma", "#7a3fa8"), "d": ("Forro", "#1f1a24")}, 768, **touca(2.62, (0.182, 0.206, 0.212), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_crepusculo():
    out, o = _elmo_aberto(classe="placa", trama_="risco")
    t = np.linspace(-1, 1, 40)
    lua_ = np.c_[np.sin(t * 2.0) * 0.215, np.full(40, -0.215) + 0.09 * np.abs(t) ** 2, 3.085 - np.cos(t * 2.0) * 0.165]
    k = np.gradient(lua_, axis=0)
    n = np.cross(k / np.linalg.norm(k, axis=1, keepdims=True), [0, -1.0, 0.0])
    w = 0.030 * np.cos(t * math.pi / 2) ** 0.7 + 0.001
    q = aneis([np.array([c + v * h, c - np.array([0, 0.010, 0]) * h / 0.03, c - v * h, c + np.array([0, 0.010, 0]) * h / 0.03]) for c, v, h in zip(lua_, n, w)], True)
    out.append(P(para_fora(q), "b", "metal", plana=True, teto=600))
    out += _joia((0, -0.238, 2.925), (0, -1, 0.15), 0.022, "g", "b")
    c = curva([(0, 0.02, 3.04), (0, 0.13, 3.08), (0, 0.26, 2.98), (0, 0.33, 2.80), (0, 0.35, 2.62)], 30)
    lado = np.tile([-1, -0.55, 0, 0.55, 1], 30)
    d = np.repeat(np.gradient(c, axis=0), 5, 0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    out.append(pelagem(np.repeat(c, 5, 0), np.c_[lado * 0.8, d[:, 2] * -0.4, 0.6 * np.ones(150)], d + np.c_[lado * 0.30, 0 * lado, 0 * lado], 0.120, 0.024, 1, "p", "cabeca", "head", cai=0.25, solta=0.25))
    return out


# ---------------------------------------------------------------- Valquíria Celeste
@peca("roupa-valquiria", {"a": ("Couraça", "#dfe6f2"), "b": ("Ouro", "#e0b45a"), "g": ("Safiras", "#4fb4ff"), "p": ("Penas", "#f6f8ff"), "q": ("Pontas", "#7fb8ea"), "c": ("Pano", "#3f7fc8"), "e": ("Malha", "#23335a"), "d": ("Couro", "#3a4a6a"), "s": ("Sola", "#1b2236")}, cano=0.80, **FARDA, **asas_da(Asa(1, MEIO_PENA), Asa(-1, MEIO_PENA)))
def valquiria():
    p, al = armadura("metal", forma="bico", ombros_=None, justa=("pano", "tela"), fio=1.0, abdome=1)
    q, n = no_peito_de(al, 2.22, 0, 0.014)
    for s in (1, -1):  # asinhas abertas no peito
        k = [(q + np.array([s * (0.030 + 0.012 * i), 0, 0.018 * i]), (s * 1.0, 0, 0.30 + 0.32 * i), 0.150 - 0.018 * i) for i in range(4)]
        P_ = [al.perto(a)[0] + al.perto(a)[1] * 0.012 for a, _, _ in k]
        p.append(serie(P_, [al.perto(a)[1] for a, _, _ in k], [d for _, d, _ in k], [c for _, _, c in k], 0.040, "b", "metal", levanta=0.10, treme=0, varia=0, pesos="spine01", forma={"curva_": -0.12, "cava": 0.5}))
        p += ombreira(s, OMBROS["lisa"], "a", "metal", 0.007, "b", 0.150)
        e = ombro(s, 0.150)
        for fila, (v, comp, z) in enumerate(((0.62, 0.165, "p"), (0.20, 0.20, "p"), (-0.20, 0.19, "q"))):
            Q = [e.raio(e.projeta(u * s, v)[0], 0) for u in np.linspace(-0.85, 0.85, 7)]
            p.append(serie([a + m * (0.046 - 0.008 * fila) for a, m in Q], [m for _, m in Q], [(s * 0.80, 0.25 * (i - 3) / 3, -0.75) for i in range(7)], comp, 0.062, z, "pano", levanta=0.28, pesos=peso_ombro(s), treme=0.05, forma={"curva_": -0.12, "cava": 0.35}))
    p += gema(q + n * 0.006, n, 0.032, "g", "b", pesos="spine01")
    # saia de penas em três voltas
    base = saia(al, 1.86, 1.30, 0.10, 14, 4, 0, 0, vao=0.40, zona="c", beira=[(0.010, 0.026, 0, 1)], zona2="b", nome="penas", simula_=False)[0]
    ab = Alvo(base.obj)
    p.append(base)
    for i, (z, comp, zona) in enumerate(((1.60, 0.34, "q"), (1.71, 0.33, "p"), (1.82, 0.30, "p"))):
        P_, N = pontos_em_volta(ab, z, 21, 0.44, 2 * math.pi - 0.44)
        p.append(serie(P_ + N * (0.010 + 0.012 * i), N, (0, 0, -1), comp, 0.090, zona, "pano", levanta=0.10, treme=0.04, varia=0.08, grade=base.grade, forma={"curva_": -0.05, "cava": 0.30}, semente=5 + i))
    p += cinta(al, "b", None, 1.865, 0.056, "cima", fivela_=False, classe="metal") + medalhao(al, 0, 1.865, 0.042, "b", "g")
    p += tabardo(al, 1.85, 0.80, 0.34, "c", False, zona2="b", forro="e")
    for s in (1, -1):
        j = J["foot.L" if s > 0 else "foot.R"]
        a = j + np.array([s * 0.070, 0.030, 0.16])
        p.append(serie([a + [0, 0.012 * i, 0.012 * i] for i in range(3)], [(s, 0, 0)] * 3, [(s * 0.25, 1.0, 0.75 + 0.35 * i) for i in range(3)], (0.17, 0.145, 0.11), 0.052, "p", "pano", "pes", levanta=0.25, pesos="lowerleg02.L" if s > 0 else "lowerleg02.R", treme=0, varia=0))
    w = asa_de_pena(1, "p", "q", 0.92)[0] + asa_de_pena(-1, "p", "q", 0.92)[0]
    return p + w


@peca("chapeu-valquiria", {"a": ("Elmo", "#dfe6f2"), "b": ("Ouro", "#e0b45a"), "p": ("Penas", "#f6f8ff"), "g": ("Safira", "#4fb4ff")}, 512, **touca(2.875))
def chapeu_valquiria():
    o = copa(0.192, 0.216, 0.205, 2.862, e=0.95, forma=lambda a, t: np.c_[0 * a, 0 * a, 0.018 * np.exp(-((np.sin(a) / 0.14) ** 2)) * math.sin(t * math.pi / 2)])
    al = Alvo(o)
    out = [P(divide(o, 1), "a", "metal", trama="escova", teto=1600), P(volta(0.193, 0.217, 2.870, 0.040, 0.009, tomba=0.010), "b", "metal", trama="escova", teto=900)]
    n = placa(Alvo(o, volta(0.193, 0.217, 2.80, 0.20, 0.004)), plano(0, 2.83), espelho([(0, 0.150), (0.030, 0.085), (0.052, 0.060), (0.020, 0.020), (0, -0.075)]), 0.014, 0.010, 0.004, borda=0.0035, passo=0.009, alisa_=2)
    out += [P(n[0], "b", "metal", plana=True, teto=300), P(n[1], "a", "metal", plana=True, teto=260)] + _joia((0, -0.245, 2.925), (0, -1, 0.2), 0.017, "g", "b")
    for s in (1, -1):
        q = np.array([s * 0.192, -0.030, 2.880])
        for fila, (n_, comp, larg) in enumerate(((6, 0.33, 0.062), (5, 0.20, 0.055))):
            k = range(n_)
            out.append(P(serie([q + [s * (0.006 + 0.010 * fila), 0.014 * i, 0.010 * i - 0.012] for i in k], [(s, -0.15, 0)] * n_, [(s * 0.26, 0.30 + 0.26 * i, 1.0 - 0.10 * i) for i in k], [comp * (1 - 0.085 * i) for i in k], larg, "p", levanta=0.16, treme=0, varia=0, forma={"curva_": 0.05, "cava": 0.35}).obj, "p", plana=True, teto=900, tom=None))
        out.append(P(torno([(0.036, 0), (0.040, 0.008), (0.026, 0.018), (0.001, 0.022)], 18, q + [s * 0.004, 0.006, -0.012], (s, -0.10, 0)), "b", "metal", plana=True, teto=260))
        out += _joia(q + [s * 0.022, 0.004, -0.012], (s, -0.10, 0), 0.014, "g", None)
    _ = al
    return out


# ---------------------------------------------------------------- Sentinela do Cometa
@peca("roupa-cometa", {"a": ("Placas", "#eef2fa"), "b": ("Recortes", "#2f4fc8"), "n": ("Rastro", "#5fd8ff"), "k": ("Estrelas", "#ffd76a"), "e": ("Traje", "#131a3a"), "f": ("Avesso do manto", "#3a5ff0"), "c": ("Manto", "#1a2456"), "d": ("Couro", "#131a3a"), "s": ("Sola", "#0c1024")}, cano=0.80, **FARDA)
def cometa():
    p = malha_justa("e", "fibra", "hexa", 0.012, 1.98)
    p += peitoral("a", "b", "placa", 0.006, "bico", 0.034, abdome=0) + gorjal("b", "n", "placa", 0.126, 2.50, 0.080, 0.005)
    al = Alvo(p[0].obj, p[2].obj)
    for i in range(3):
        z = 1.985 - i * 0.056
        p += tronco(espelho([(0, z + 0.020), (0.60, z + 0.034), (0.92, z + 0.030), (0.95, z - 0.010), (0, z - 0.034)]), "b" if i % 2 else "a", "placa", off=0.018, esp=0.012, bojo=0.006, passo=0.016, teto=360)
    q, n = no_peito_de(al, 2.24, 0, 0.012)
    p += [Peca(x.obj, x.zona, x.classe, "cima", plana=True, pesos="spine01", teto=9999) for x in halo(q + n * 0.006, 0.040, "b", 4, 0.050, 0.013, rumo=n, fio=0.007, alterna=1.0, grosso=0.006)] + [Peca(esfera(q, (0.036, 0.036, 0.022), 16, 10, para(n)), "n", "luz", plana=True, pesos="spine01", teto=260)]
    p += neon([risco(al, [(s * 0.060, 2.24), (s * 0.150, 2.30), (s * 0.200, 2.40)], 0.006) for s in (1, -1)] + [risco(al, [(s * 0.040, 2.17), (s * 0.110, 2.12), (s * 0.150, 2.00)], 0.006) for s in (1, -1)])
    for s in (1, -1):
        p += ombreira(s, [([(-0.80, -0.92), (0.80, -0.92), (0.98, -0.20), (-0.98, -0.20)], 0.018, 0.010), ([(-1.0, -0.30), (1.0, -0.30), (1.30, 0.42), (0.80, 0.80), (0, 1.02), (-0.70, 0.92), (-1.08, 0.30)], 0.040, 0.024)], "a", "placa", 0.006, "b", 0.152, zonas={0: "b"})
        e = ombro(s, 0.152)
        x = [e.raio(e.projeta(u * s, v)[0], 0) for u, v in ((-0.55, 0.0), (0, 0.18), (0.55, 0.0))]
        p += neon([np.array([a + m * 0.066 for a, m in x])], "n", 0.007, pesos=peso_ombro(s))
        p += braco_de_placa(s, "a", "b", "placa", 0.004) + riscas_no("antebraco", s, [[(0.0, 0.18), (0.0, 0.86)]], "n", None, 0.058)
        p += perna_de_placa(s, "a", "b", "placa", 0.005) + riscas_no("canela", s, [[(0.55, 0.24), (0.55, 0.78)]], "n", None, 0.058, parte="pes")
        # a cauda do cometa: fitas de luz que saem dos ombros
        a, m = e.raio(e.projeta(-0.55 * s, 0.62)[0], 0)
        pts = [a + m * 0.030, (s * 0.24, 0.20, 2.48), (s * 0.30, 0.34, 2.20), (s * 0.36, 0.46, 1.78), (s * 0.40, 0.56, 1.36)]
        c = curva(pts, 34)
        w = 0.080 * np.sin(np.linspace(0.35, math.pi, 34)) ** 0.7 + 0.002
        p.append(Peca(fita(c, np.broadcast_to([s * 0.25, 1.0, 0.35], c.shape), w, 0.006), "n", "luz", "costas", plana=True, grade=Corda(pts, "spine01", f"rastro{s}", 6), tom=lambda co, c=c: 0.55 + 0.55 * (1 - cKDTree(c).query(co)[1] / 34), teto=400))
    p += cinta(al, "b", None, 1.86, 0.060, "cima", fivela_=False, classe="placa") + emblema(al, 0, 1.86, estrela_de(4, 0.34), "k", "luz", 0.050, off=0.018)
    ceu = lambda q, n, t: np.maximum(_ceu_capa(q, 70, 4, 0.30, 1.9), _cometa_capa(q))  # noqa: E731
    p += capa(2.50, 0.30, 0.190, 0.52, "c", "f", beira=[(0.010, 0.022, 0, 1)], zona2="k", topo=al, estampa=ceu, corte=lambda u, t: 1 - 0.22 * np.abs(u) ** 1.4)
    p += saia(al, 1.85, 1.05, 0.10, 13, 5, 4, 0.014, vao=1.15, zona="c", forro="f", beira=[(0.010, 0.022, 0, 1)], zona2="k", corte=lambda a, t: 0.72 + 0.28 * np.clip(-np.cos(a), 0, 1))
    return p + bota_de_placa("a", "b", classe="placa") + luvas("d", cano=0.25, classe="fibra", trama="hexa") + nos_dois(lambda s: manopla(s, "a", "b", "placa"))


def _cometa_capa(q):
    """Um cometa bordado que atravessa a capa."""
    x, z = q[:, 0] + 0.10, q[:, 2] - 1.52
    u, v = x * 0.62 + z * 0.78, -x * 0.78 + z * 0.62
    cab_ = 0.045 - np.hypot(u + 0.30, v)
    rabo = np.minimum(0.040 * (1 - (u + 0.30) / 0.85).clip(0, 1) ** 0.8 - np.abs(v + 0.020 * np.sin(u * 7)), np.minimum(u + 0.30, 0.55 - u))
    vaos = np.abs(np.sin((v + 0.02 * np.sin(u * 7)) * 170)) > 0.42
    return passo(-0.002, 0.002, np.maximum(cab_, np.where(vaos, rabo, -1)))


@peca("chapeu-cometa", {"a": ("Elmo", "#eef2fa"), "b": ("Recortes", "#2f4fc8"), "n": ("Rastro", "#5fd8ff"), "k": ("Estrela", "#ffd76a"), "d": ("Forro", "#131a3a")}, 768, **touca(2.62, (0.182, 0.206, 0.212), (0, -0.012, 2.80), fecha="tudo"))
def chapeu_cometa():
    out, o = _elmo_aberto("a", "b", "d", "placa", 0.026, None, 0.122, 0.024)
    # três fitas de luz que saem da estrela da testa e correm para trás
    for k, (x0, alto_, comp, larg) in enumerate(((0.0, 3.052, 0.92, 0.062), (0.052, 3.030, 0.70, 0.044), (-0.052, 3.030, 0.70, 0.044))):
        c = curva([(x0 * 0.3, -0.232, 2.955), (x0 * 0.8, -0.130, alto_), (x0, 0.030, alto_ + 0.018), (x0 * 1.4, 0.190, 2.955), (x0 * 2.2, 0.300, 2.955 - 0.30 * comp), (x0 * 3.4, 0.400, 2.955 - 0.72 * comp)], 40)
        w = larg * np.sin(np.linspace(0.22, math.pi, 40)) ** 0.6 + 0.002
        d = np.gradient(c, axis=0)
        fora = np.cross(d / np.linalg.norm(d, axis=1, keepdims=True), [1.0, 0, 0])
        fora *= np.sign(fora[:, 2:3] + 0.4 * fora[:, 1:2] + 1e-9)
        q = c[16:]
        out.append(P(fita(c[:20] + fora[:20] * 0.010, fora[:20], w[:20], 0.012), "n", "luz", plana=True, teto=260))
        out.append(Peca(fita(q + fora[16:] * 0.010, fora[16:], w[16:], 0.007), "n", "luz", "cabeca", plana=True, grade=Corda(q, "head", f"rastro{k}", 5), tom=lambda co, q=q: 1.05 - 0.45 * (cKDTree(q).query(co)[1] / len(q)), teto=300))
    out += [_de(z, "cabeca", "head") for z in lascas([((0, -0.238, 2.935), (math.sin(a), -0.15, math.cos(a)), r, 0.013) for a, r in ((0, 0.085), (math.pi / 2, 0.055), (-math.pi / 2, 0.055), (math.pi, 0.055))], "k", grossa=0.5)]
    for s in (1, -1):
        p = placa(Alvo(o), lambda u, v, s=s: (np.array([s * 0.9, -0.012 + u, 2.86 + v]), np.array([-s, 0, 0])), [(-0.10, 0.0), (0.02, -0.030), (0.150, 0.030), (0.215, 0.110), (0.080, 0.075), (-0.05, 0.060)][:: 1 if s < 0 else -1], 0.012, 0.012, 0.006, borda=0.004, passo=0.012, alisa_=2)
        out += [P(p[0], "b", "placa", teto=300), P(p[1], "n", "luz", plana=True, teto=300)]
    return out


if __name__ == "__main__":
    roda(sys.argv[1:])
