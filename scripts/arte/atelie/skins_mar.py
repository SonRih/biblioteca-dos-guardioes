"""python skins_mar.py [nomes…] — coleções Mar de Lendas, Submundo e Sombras e Chamas do Oriente."""

import sys

from roupas_dia import _alca
from skins_aventura import _de, _elmo_aberto, emblema_costas
from skins_criaturas import _frasco, _rachas, _unhas
from trajes import *  # noqa: F403

OURO = "#d9a93f"


def _ondas_na_barra(q, z0, alto=0.16, n=9, linhas=4):
    """Ondas empilhadas que quebram na barra de um pano."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * n
    out = np.zeros(len(q))
    for i in range(linhas):
        z = z0 + alto * (i + 0.6) / linhas
        crista = z + 0.016 * np.sin(a + i * 1.7) + 0.008 * np.sin(2 * a + i)
        out = np.maximum(out, passo(0.0055, 0.0035, np.abs(q[:, 2] - crista)) * (1 - 0.18 * i))
        x = (a + i * 1.7) % (2 * math.pi) - 1.7  # a voluta na crista
        d = np.hypot(x * 0.030, q[:, 2] - z - 0.019)
        out = np.maximum(out, passo(0.0045, 0.0028, np.abs(d - 0.011)) * (x < 0.9))
    return out


def concha(raio=1.0, gomos=9, n=8, fundo=0.34):
    """Concha em leque, aberta para +Z e com a barriga para +Y. Devolve o objeto, em unidades de `raio`."""
    ang = np.linspace(-1.15, 1.15, gomos * 4 + 1)
    lin = []
    for t in np.linspace(0.06, 1, n):
        r = t * (1 + 0.035 * np.abs(np.cos(ang / 2.30 * gomos * math.pi)))
        gomo = 0.055 * t * np.abs(np.cos(ang / 2.30 * gomos * math.pi))
        lin.append(np.c_[np.sin(ang) * r, fundo * np.sin(t * math.pi * 0.62) * np.cos(ang * 0.9) + gomo, np.cos(ang) * r] * raio)
    o = folha_de(lin)
    if normais(o)[:, 1].mean() < 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(o, 0.05 * raio, -1)
    return o


def _concha_em(p, n, raio, zona, cima=(0, 0, 1), classe="placa", parte="cima", pesos=None):
    b = para(np.asarray(n, float) / np.linalg.norm(n), cima)
    m = np.stack([b[:, 0], b[:, 2], b[:, 1]], 1)
    o = concha(raio)
    move(o, pontos(o) @ m.T + np.asarray(p, float))
    para_fora(o)
    listra = lambda q: 0.82 + 0.26 * np.clip(np.linalg.norm(q - p, axis=1) / raio, 0, 1)  # noqa: E731
    return [Peca(o, zona, classe, parte, plana=True, tom=listra, pesos=pesos, teto=900)]


def coral(p, rumo, alto, zona="g", semente=1, parte="cima", pesos=None, classe="osso", grosso=0.012, ramos=3, nivel=3):
    """Galho de coral que se divide."""
    r, out = np.random.default_rng(semente), []

    def cresce(q, d, comp, g, k):
        fim = q + d * comp
        meio = (q + fim) / 2 + r.normal(0, comp * 0.10, 3)
        c = curva([q, meio, fim], 7)
        out.append(tubo(c, np.linspace(g, g * 0.72, 7), 7))
        if k == 0:
            out.append(esfera(fim, g * 0.95, 8, 6))
            return
        for _ in range(ramos if k > 1 else 2):
            e = d + r.normal(0, 0.55, 3)
            cresce(fim, e / np.linalg.norm(e), comp * r.uniform(0.60, 0.85), g * 0.72, k - 1)

    d = np.asarray(rumo, float) / np.linalg.norm(rumo)
    cresce(np.asarray(p, float), d, alto * 0.42, grosso, nivel - 1)
    return [Peca(junta(out), zona, classe, parte, plana=True, pesos=pesos, tom=lambda co: 0.78 + 0.36 * np.clip((co - p) @ d / alto, 0, 1), teto=1500)]


# ================================================================ MAR DE LENDAS
@peca("roupa-capita", {"a": ("Casaca", "#12606b"), "b": ("Galões", "#e0b45a"), "f": ("Forro", "#ff8a6a"), "h": ("Colete", "#f2e6d0"), "k": ("Camisa", "#fbf7ee"), "e": ("Faixa", "#e8604a"), "g": ("Pérolas", "#fff4e8"), "w": ("Conchas", "#ffd2b8"), "c": ("Calça", "#23303a"), "d": ("Couro", "#5a3524"), "s": ("Sola", SOLA_), "m": ("Metal", "#e0b45a")}, cano=0.78, **FARDA)
def capita():
    galao = [(0.006, 0.020, 0, 1), (0.027, 0.032, 0, 1)]
    j, t, m = casaca("a", "b", "f", 0.095, 0.44, gola="pe", alto=0.120, canhao="f", galao=galao, vao=0.50, larg_=0.20, pregas=6)
    next(q for q in j if q.grade is not None).estampa = lambda q, n, t: _ondas_na_barra(q, 0.47, 0.42, 9, 6)
    al = Alvo(t)
    j += lapela(al, "f", 0.120, 2.10, 0.090)
    for x in (0.135, -0.135):
        j += fecha_com(al, np.linspace(1.92, 2.20, 4), "b", x, 0.0145, classe="metal")
    v, av = debaixo("h", j, 0.20, None, 0.024, 1.78, 0.2, "acolchoado")
    b, ab = debaixo("k", j + v, 0.14, "social", 0.012, 1.82, 0.3)
    j += fecha_com(av, np.linspace(1.93, 2.18, 5), "g", 0, 0.011, classe="placa")
    for s in (1, -1):  # dragonas de concha com fieiras de pérola
        e, w = ombro(s, 0.136), peso_ombro(s)
        ang = np.linspace(-1.20, 1.20, 37)
        lin = []
        for x in np.linspace(0.05, 1, 9):
            gomo = np.abs(np.cos(ang / 2.40 * 9 * math.pi))
            r = x * (1 + 0.045 * gomo)
            q = [e.raio(e.projeta(math.sin(a) * k * 0.98, 1.10 - math.cos(a) * k * 1.42)[0], 0) for a, k in zip(ang, r)]
            lin.append(np.array([p + n * (0.022 + 0.010 * math.sin(x * math.pi * 0.7) + 0.0075 * x * g) for (p, n), g in zip(q, gomo)]))
        o = folha_de(lin)
        fora = np.concatenate(lin) - e.c
        if (normais(o) * fora).sum() < 0:
            edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
        espessa(o, 0.007, -1)
        topo_ = lin[0].mean(0)
        j.append(Peca(o, "w", "placa", plana=True, pesos=w, teto=1100, tom=lambda co, t0=topo_: 0.80 + 0.30 * np.clip(np.linalg.norm(co - t0, axis=1) / 0.19, 0, 1)))
        q, n = e.raio(e.projeta(0, 1.02)[0], 0)
        j += gema(q + n * 0.032, n, 0.018, "g", "b", pesos=w, classe="placa")
        for i in range(7):
            a, k = e.raio(e.projeta((-0.75 + 0.25 * i) * s, -0.18)[0], 0)
            j.append(Peca(junta([esfera(a + k * 0.026 - [0, 0, 0.017 * r], 0.0088, 8, 6) for r in range(4)]), "g", "placa", plana=True, pesos=w, teto=300))
    ac = Alvo(v[0].obj, t)
    j += cinta(ac, "e", None, 1.845, 0.115, "cima", fivela_=False, classe="pano", grossa=0.018) + laco(ac, 0.150, 1.83, "e", 0.075, "cima", None, 0.40) + correia(ac, (0.72, 1.92), (-0.66, 2.36), "d", 0.052, metal="m")
    j += _concha_em(no_peito_de(ac, 1.835, 0, 0.022)[0], (0, -1, 0.1), 0.050, "w", pesos="root")
    x = np.linspace(-1.2, 1.2, 25)
    j.append(Peca(junta([esfera(no_peito_de(av, 2.36 - 0.12 * math.cos(a), 0.095 * math.sin(a), 0.014)[0], 0.0085, 8, 6) for a in x]), "g", "placa", plana=True, pesos="spine01", teto=1200))
    c, _ = calca("c", (0.010, 0.018, 0.020, 0.014), 1.98, 1.90, 0.06, "sarja")
    return j + v + b + c + bota("d", "s", 0.78, vira=(0.12, "d"), salto=0.036, fivelas=(0.30,), larga=1.5) + luvas("d", False)


@peca("chapeu-capita", {"a": ("Feltro", "#12606b"), "b": ("Galão", "#e0b45a"), "w": ("Concha", "#ffd2b8"), "g": ("Pérola", "#fff4e8"), "p": ("Pluma", "#e8604a")}, 768, **touca(2.875))
def chapeu_capita():
    o = copa(0.192, 0.216, 0.165, 2.868, e=0.75)
    p, a = contorno(0.193, 0.217, 2.870, seg=96)
    frente = np.clip(np.cos(a), 0, 1)
    lado_ = np.abs(np.sin(a))
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    alto = 0.175 * np.abs(np.cos(a)) ** 0.7 * (0.85 + 0.15 * frente) + 0.010
    lin = [p] + [p + fora * ((0.040 + 0.165 * lado_**2.5) * math.sin(t * math.pi * 0.55) + 0.020)[:, None] + np.c_[0 * a, 0 * a, alto * t**1.5 - 0.050 * lado_**3 * t] for t in np.linspace(0, 1, 9)]
    b = virada(aneis(lin))
    espessa(b, 0.010, 0)
    divide(b, 1)
    al = Alvo(b)
    out = [P(o, "a", dobra=0.5, teto=1100), P(b, "a", dobra=0.3, beira=[(0.0, 0.015, 0, 1), (0.024, 0.029, 0, 1)], zona2="b", teto=4000)]
    q, n = al.raio((0, -1.5, 2.960), (0, 1, 0))
    out += [_de(x, "cabeca", "head") for x in _concha_em(q + n * 0.010 - [0, 0, 0.040], n + [0, 0, 0.1], 0.092, "w")] + _joia(q + n * 0.034 - [0, 0, 0.036], n, 0.018, "g", "b", classe="placa")
    t = np.linspace(0, 1, 26)
    c = np.c_[-0.110 - 0.14 * t, -0.120 + 0.36 * t, 2.985 + 0.21 * np.sin(t * 2.2) - 0.09 * t**2]
    lado = np.tile([-1, -0.5, 0.5, 1], 26)
    out.append(pelagem(np.repeat(c, 4, 0), np.c_[np.full(104, -0.6), lado * 0.2, np.full(104, 0.7)], np.c_[np.full(104, -0.35) + lado * 0.35, np.full(104, 0.9), lado * 0.35 + 0.1], 0.105, 0.022, 1, "p", "cabeca", "head", cai=0.4, solta=0.3))
    return out


@peca("mao-capita", {"a": ("Lâmina", "#d2dde6"), "b": ("Âncora", "#e0b45a"), "c": ("Punho", "#12606b"), "g": ("Pérola", "#fff4e8"), "p": ("Franja", "#e8604a")}, 256, **arma("lamina", pontas=[(0, -0.22, 1.26), (0, 0, -0.18)], fio=[[0.3, 0.02], [1.24, -0.2]]))
def mao_capita():
    t = np.linspace(0, 1, 16)
    perfil = [(0.07 + 1.16 * k, -0.225 * k**2.0, 0.036 * (1 - 0.40 * k) + 0.016 * math.sin(math.pi * min(k * 1.25, 1)), 0.026 * (1 - 0.35 * k)) for k in t]
    perfil[-1] = (1.265, -0.262, 0.001, 0.001)
    out = [M(lamina_de(perfil, 0.022), "a", teto=600)]
    # a guarda é uma âncora: braços curvos com patas e uma argola no pomo
    arco = curva([(0, -0.150, 0.150), (0, -0.115, 0.070), (0, 0, 0.040), (0, 0.115, 0.070), (0, 0.150, 0.150)], 26)
    out.append(M(tubo(arco, 0.0165 - 0.004 * np.abs(np.linspace(-1, 1, 26)), 9), "b", teto=500))
    for s in (1, -1):
        out.append(M(torno([(0.036, 0), (0.024, 0.040), (0.001, 0.080)], 4, (0, s * 0.150, 0.135), (0, s * 0.25, 1)), "b", teto=40))
    out.append(M(torno([(0.052, 0.050), (0.056, 0.057), (0.050, 0.064)], 20), "b", teto=200))
    a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
    out += [M(tubo(np.c_[0 * a, np.cos(a) * 0.036, -0.175 + np.sin(a) * 0.036], 0.0085, 7, volta=True), "b", teto=300), M(esfera((0, 0, -0.128), 0.024, 14, 10), "g", "placa", teto=240)]
    c = [(0, 0.0, -0.205), (0, 0.030, -0.27), (0, 0.040, -0.36)]
    out += [M(fita(curva(c, 12), np.broadcast_to([1.0, 0, 0], (12, 3)), 0.050, 0.005), "p", "pano", mole=("fita", c, 3), teto=140)]
    return out + [cabo(-0.110, 0.045)]


@peca("roupa-navegador", {"a": ("Colete de couro", "#8a5a30"), "k": ("Camisa", "#efe4cc"), "h": ("Listras", "#2f5f7a"), "w": ("Capa de mapa", "#ecd9a8"), "g": ("Traço do mapa", "#7a4a26"), "n": ("Rota viva", "#3fd8c0"), "e": ("Lenço", "#c8493a"), "c": ("Calça", "#3f4a52"), "d": ("Couro", "#4a2f20"), "s": ("Sola", SOLA_), "m": ("Latão", "#d9a93f")}, cano=0.58, **BARRA(1.95), cos=1.885, **SOBRE)
def navegador():
    listra = lambda q, n, t: passo(0.0085, 0.0065, np.abs((q[:, 2] + 0.004) % 0.052 - 0.026)) * (np.abs(q[:, 0]) < 0.30) + passo(0.0085, 0.0065, np.abs((longe_no_braco(q) * 0.30) % 0.052 - 0.026)) * (np.abs(q[:, 0]) >= 0.30)  # noqa: E731
    p, tr = camisa("k", manga=1.05, barra_=1.76, folga=0.024, sobra=0.08, gola=(2.42, 2.54), v=0.08, estampa=listra, zona2="h", trama="tela")
    o = copia(p[0].obj)
    for q in beiras(o):
        if abs(q[:, 0].mean()) > 0.35:
            s = "L" if q[:, 0].mean() > 0 else "R"
            p.append(Peca(canelado(q, J[f"upperarm01.{s}"] - J[f"lowerarm01.{s}"], 0.060, 1.10, 0.016, 48, 5), "k", trama="tela", dobra=0.5, teto=600))
    j, t, m = jaqueta("a", None, 0.075, 1.74, 0, 0.044, 0.05, "couro", "couro", abre=lambda z: 0.072 + 0.05 * np.clip((2.45 - z) / 0.7, 0, 1))
    al = Alvo(t)
    p = por_baixo(p[:1], j[:1]) + p[1:]
    p += j[:1]
    for s in (1, -1):
        p += bolso(al, s * 0.150, 2.24, 0.095, 0.110, "a", "couro", True, "couro", botao_="m") + bolso(al, s * 0.165, 1.96, 0.115, 0.125, "a", "couro", True, "couro", botao_="m")
    at = Alvo(t, tr)
    p += cachecol(pescoco_livre(0.030), "e", 0.5, cauda=False, grosso=0.028) + laco(Alvo(tr), 0.0, 2.405, "e", 0.058, "cima", "spine01", 0.16)
    # bússola no peito, com a rosa dos ventos acesa
    q, n = no_peito_de(at, 2.10, 0.0, 0.030)
    p += [Peca(torno([(0.052, 0), (0.056, 0.008), (0.048, 0.016), (0.044, 0.010)], 26, q, n, True), "m", "metal", plana=True, pesos="spine02", teto=400), Peca(torno([(0.046, 0.006), (0.001, 0.008)], 24, q, n), "w", "placa", plana=True, pesos="spine02", teto=120)]
    b = para(n)
    p += [Peca(junta([aneis([np.array([q + n * 0.012 + (b[:, 0] * x + b[:, 1] * y) * 0.040 for x, y in estrela_de(4, 0.22)]), np.array([q + n * 0.017 + (b[:, 0] * x + b[:, 1] * y) * 0.010 for x, y in estrela_de(4, 0.22)])], True)]), "n", "luz", plana=True, pesos="spine02", teto=80)]
    p += correia(at, (0.62, 1.86), (-0.90, 2.42), "d", 0.046, metal="m") + correia(at, (-0.62, 1.86), (0.90, 2.42), "d", 0.046) + cinta(at, "d", "m", 1.845, 0.070, "cima") + bolsa(at, 1.10, 1.81, 0.105, 0.115, 0.055, "d", "m", "cima") + bolsa(at, -1.30, 1.81, 0.085, 0.100, zona="d", parte="cima")
    # a capa é um mapa: costa, ilhas e a rota acesa
    k = capa(2.50, 0.58, 0.205, 0.46, "w", "w", K=7, topo=at, beira=[(0, 0.012, -0.28)], corte=rasgado(0.93, 0.06, 7), estampa=_mapa, zona2="g", trama=None, dobra=0.6)
    p += k
    ak = Alvo(k[0].obj)
    pts = [(-0.20, 2.10), (-0.08, 1.94), (0.10, 1.86), (0.06, 1.66), (-0.12, 1.52), (-0.04, 1.32), (0.14, 1.16), (0.10, 0.96)]
    x = [ak.raio((a, 1.5, z), (0, -1, 0)) for a, z in refaz(np.c_[np.array(curva(np.c_[np.array(pts), np.zeros(8)], 80))], 44)[:, :2]]
    x = [a + (n if n[1] > 0 else -n) * 0.006 for a, n in x if a is not None]
    tr_ = [tubo(np.array(x[i : i + 3]), 0.0055, 6) for i in range(0, len(x) - 3, 4)]
    p.append(Peca(junta(tr_), "n", "luz", "costas", plana=True, grade=k[0].grade, teto=900, cobre=False))
    # estojo de mapas nas costas, de lado
    a, d = nas_costas_de(at, 2.02, -0.10, 0.075)[0], np.array([0.42, 0, 0.90])
    p += [Peca(tubo([a - d * 0.20, a + d * 0.32], 0.046, 16), "d", "couro", "cima", "couro", 0, pesos="spine02", teto=300, quina=False)] + [Peca(torno([(0.050, -0.014), (0.053, 0), (0.050, 0.014)], 18, a + d * h, d, True), "m", "metal", plana=True, pesos="spine02", teto=160) for h in (-0.185, 0.0, 0.305)]
    c, cc = calca("c", (0.012, 0.030, 0.034, 0.020), 1.95, 1.885, 0.09, "sarja")
    _ = cc
    return p + c + bota("d", "s", 0.58, cadarco="m", vira=(0.07, "a"), fivelas=(0.40,), salto=0.022) + luvas("d", False)


def _mapa(q, n, t):
    """Costas recortadas, ilhas, curvas de nível, cordilheira e rosa dos ventos."""
    x, z = q[:, 0], q[:, 2]
    f = 0.55 * ruido(np.c_[x * 5.2 + 3, z * 4.6, 0 * x], 1.0, 4) + 0.12 * ruido(np.c_[x * 22, z * 22, 0 * x], 1.0, 2)
    out = passo(0.020, 0.010, np.abs(f - 0.02))
    for k in (0.10, 0.18, 0.26):
        out = np.maximum(out, 0.45 * passo(0.010, 0.004, np.abs(f - k)))
    u, v = (x * 11) % 1 - 0.5, (z * 11) % 1 - 0.5
    monte = passo(0.05, 0.02, np.abs(v + 0.10 - 0.30 * (1 - 3.2 * np.abs(u)))) * (np.abs(u) < 0.30) * (f > 0.24)
    out = np.maximum(out, monte)
    out = np.maximum(out, 0.30 * passo(0.0022, 0.0012, np.minimum(np.abs((x + 1) % 0.18 - 0.09), np.abs(z % 0.18 - 0.09))))
    d, a = np.hypot(x - 0.20, z - 0.86), np.arctan2(z - 0.86, x - 0.20)
    rosa = 0.090 * (0.30 + 0.70 * np.abs(np.cos(a * 2)) ** 5)
    return np.where(d < 0.12, np.maximum(passo(-0.002, 0.002, rosa - d), passo(0.003, 0.0018, np.abs(d - 0.100))), out)


@peca("chapeu-navegador", {"a": ("Gorro", "#8a5a30"), "b": ("Pele", "#efe4cc"), "m": ("Latão", "#d9a93f"), "w": ("Mostrador", "#fbf3dc"), "n": ("Agulha", "#3fd8c0"), "d": ("Couro", "#4a2f20"), "v": ("Lentes", "#9fe0ea")}, 512, **touca(2.875, (0.180, 0.202, 0.200)))
def chapeu_navegador():
    o = copa(0.194, 0.218, 0.200, 2.862, e=0.82)
    al = Alvo(o)
    gomos = costura_de_gomos(0.194, 0.218, 0.200, 6, math.pi / 6, 2.862, 0.82)
    out = [P(o, "a", "couro", trama="couro", dobra=0.4, costuras=[(gomos, 0.0024, -0.35, 0)], teto=1700)]
    a = np.linspace(0, 2 * math.pi, 34, endpoint=False)
    q = np.c_[np.sin(a) * 0.196, -0.012 - np.cos(a) * 0.220, 2.868 + 0.012 * np.cos(a)]
    f = np.c_[np.sin(a), -np.cos(a), 0 * a]
    out += [P(tubo(q, 0.030, 10, volta=True), "b", trama="pelo", dobra=0, teto=600), pelagem(np.r_[q + f * 0.020, q + f * 0.012 + [0, 0, 0.022]], np.r_[f, f], np.r_[f * 0.3 + [0, 0, -1], f * 0.3 + [0, 0, 1.0]], 0.038, 0.018, 2, "b", "cabeca", "head", cai=0.1, solta=0.4)]
    c, n = al.raio((0.0, -1.5, 2.965), (0, 1, 0))
    b = para(n)
    out += [P(torno([(0.050, 0), (0.058, 0.010), (0.050, 0.022), (0.045, 0.014)], 26, c, n, True), "m", "metal", plana=True, teto=400), P(torno([(0.048, 0.010), (0.001, 0.013)], 24, c, n), "w", "placa", plana=True, teto=120)]
    out.append(P(junta([aneis([np.array([c + n * h + (b[:, 0] * x + b[:, 1] * y) * k for x, y in estrela_de(4, 0.20)]) for h, k in ((0.015, 0.042), (0.021, 0.012))], True)]), "n", "luz", plana=True, teto=80))
    # abas dobradas para cima, presas com fivela
    for s in (1, -1):
        p = placa(al, lambda u, v, s=s: (np.array([s * 0.9, -0.012 + u, 2.90 + v]), np.array([-s, 0, 0])), [(-0.070, 0.000), (0.070, 0.000), (0.060, 0.120), (0, 0.150), (-0.060, 0.120)][:: 1 if s < 0 else -1], 0.012, 0.014, 0.006, passo=0.013, alisa_=2)
        out += [P(p[0], "a", "couro", trama="couro", dobra=0.2, pesponto=[(0.008, 0.012)], teto=400)]
        q, w = Alvo(p[0]).raio((s * 0.9, -0.012, 3.030), (-s, 0, 0))
        if q is not None:
            out.append(P(botao(q + w * 0.004, w, 0.011), "m", "metal", plana=True, teto=100))
    return out


@peca("mao-navegador", {"a": ("Tubo", "#8a5a30"), "m": ("Latão", "#d9a93f"), "v": ("Lente", "#9fe0ea")}, 128, **arma("objeto", pontas=[(0, 0.44, 0)], jeito="erguer"))
def mao_navegador():
    """Luneta de três gomos."""
    y = lambda perfil, seg=22, **k: torno(perfil, seg, (0, 0, 0), (0, 1, 0), **k)  # noqa: E731
    out = [M(y([(0.040, 0.06), (0.041, 0.30)], abre=True), "a", "couro", plana=False, trama="couro", dobra=0, teto=300, quina=False), M(y([(0.033, -0.12), (0.034, 0.08)], abre=True), "a", "couro", teto=160), M(y([(0.026, -0.27), (0.027, -0.10)], abre=True), "a", "couro", teto=160)]
    out += [M(y([(r - 0.003, h - 0.014), (r + 0.004, h - 0.008), (r + 0.004, h + 0.008), (r - 0.003, h + 0.014)], abre=True), "m", teto=200) for r, h in ((0.040, 0.07), (0.043, 0.295), (0.033, -0.105), (0.034, 0.055), (0.027, -0.255), (0.040, 0.18))]
    return out + [M(y([(0.038, 0.300), (0.001, 0.306)]), "v", "luz", teto=60, tom=lambda co: np.full(len(co), 0.85)), M(y([(0.030, -0.275), (0.020, -0.290), (0.001, -0.288)]), "m", teto=100)]


@peca("mao-navegador-esq", {"w": ("Pergaminho", "#ecd9a8"), "g": ("Traço", "#7a4a26"), "n": ("Rota viva", "#3fd8c0"), "m": ("Latão", "#d9a93f")}, 512, **arma("objeto", "L", pontas=[(0, 0, 0.25), (0, 0, -0.25)], aperto=0.8, jeito="telefone"))
def mao_navegador_esq():
    y0 = 0.150
    u = np.linspace(-1, 1, 15)
    lin = [np.c_[-0.012 - 0.020 * np.cos(u * 1.4) + 0.006 * np.sin(z * 14), y0 + u * 0.165, np.full(15, z)] for z in np.linspace(-0.200, 0.200, 13)]
    o = folha_de(lin)
    c, b, _ = MAO["L"]
    des = lambda q, n, t: _mapa(np.c_[(q - c) @ b[:, 1] * 1.5, 0 * q[:, 0], (q - c) @ b[:, 2] * 1.5 + 1.40], n, t)  # noqa: E731
    out = [L(o, "w", "pano", plana=False, trama=None, dobra=0, estampa=des, zona2="g", forro="w", teto=600, quina=False)]
    for z in (0.205, -0.205):
        out += [L(tubo([(-0.020, y0 - 0.19, z), (-0.020, y0 + 0.19, z)], 0.024, 14), "w", "pano", teto=200), L(junta([torno([(0.014, 0), (0.026, 0.006), (0.020, 0.024), (0.001, 0.030)], 12, (-0.020, y0 + s * 0.188, z), (0, s, 0)) for s in (1, -1)]), "m", teto=260)]
    pts = curva([(-0.040, y0 - 0.12, -0.14), (-0.042, y0 - 0.02, -0.07), (-0.043, y0 + 0.06, 0.0), (-0.042, y0 - 0.03, 0.07), (-0.040, y0 + 0.09, 0.14)], 40)
    out.append(L(junta([tubo(pts[i : i + 3], 0.0042, 5) for i in range(0, 37, 4)]), "n", "luz", teto=400))
    x = [np.array(pts[-1]) + [0, a, a * k] for k in (1, -1) for a in (-0.018, 0.018)]
    return out + [L(junta([tubo([x[0], x[1]], 0.0048, 5), tubo([x[2], x[3]], 0.0048, 5)]), "n", "luz", teto=60)]


def _tentaculo(pts, r0, zona, nome, pai="spine01", parte="cima", juntas=6, ventosa=None, luz_=None):
    c = curva(pts, 44)
    t = np.linspace(0, 1, 44)
    r = r0 * (1 - t) ** 0.75 + 0.004
    g = Corda(c, pai, nome, juntas)
    out = [Peca(tubo(c, r, 12), zona, "couro", parte, "couro", 0.2, grade=g, teto=900, nitidez=0.8)]
    if ventosa:
        d = np.gradient(c, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        baixo = np.cross(d, np.cross([0, 0.4, 1.0], d))
        baixo = -baixo / np.linalg.norm(baixo, axis=1, keepdims=True)
        q = [torno([(r[i] * 0.42, 0), (r[i] * 0.46, r[i] * 0.16), (r[i] * 0.26, r[i] * 0.10)], 10, c[i] + baixo[i] * r[i] * 0.90, baixo[i]) for i in range(3, 40, 3)]
        out.append(Peca(junta(q), ventosa, "placa" if not luz_ else "luz", parte, plana=True, grade=g, teto=900))
    return out


@peca("roupa-corsario", {"a": ("Placas", "#1f6f7a"), "b": ("Ouro velho", "#c9a24a"), "g": ("Coral", "#ff6f6a"), "n": ("Luz do abismo", "#5ffff0"), "c": ("Casaco", "#15343f"), "f": ("Forro", "#2f9aa0"), "e": ("Pele do mar", "#123038"), "t": ("Tentáculos", "#7a3f8a"), "w": ("Cracas", "#dfe0d0"), "d": ("Couro", "#1b2a30"), "s": ("Sola", "#0c1418")}, cano=0.80, **FARDA)
def corsario():
    p = malha_justa("e", "couro", "escama", 0.014, 1.95)
    q = peitoral("a", "b", "metal", 0.008, "nobre", 0.036, abdome=3)
    al = Alvo(p[0].obj, q[0].obj)
    p += q + gorjal("a", "b", "metal", 0.132, alto=0.110)
    r = np.random.default_rng(8)
    # cracas e corais que cresceram no peito e no ombro
    for x, z, k in ((0.120, 2.34, 0.020), (0.150, 2.30, 0.015), (0.105, 2.29, 0.013), (-0.080, 2.05, 0.018), (-0.115, 2.08, 0.013), (0.02, 1.98, 0.014), (0.155, 2.12, 0.015)):
        a, n = no_peito_de(al, z, x)
        p.append(Peca(torno([(k, 0), (k * 0.72, k * 0.9), (k * 0.40, k * 1.05), (k * 0.34, k * 0.55), (0.001, k * 0.5)], 9, a, n + r.normal(0, 0.12, 3)), "w", "osso", plana=True, pesos="spine02", teto=90))
    s = 1
    e, w = ombro(s, 0.158), peso_ombro(s)
    p += ombreira(s, OMBROS["grande"], "a", "metal", 0.008, "b", 0.158)
    for i, (u, v, h) in enumerate(((0.10, 0.62, 0.26), (-0.42, 0.48, 0.20), (0.55, 0.42, 0.18))):
        a, n = e.raio(e.projeta(u, v)[0], 0)
        p += coral(a + n * 0.045, n * 0.6 + [s * 0.35, 0, 0.9], h, "g", 3 + i, pesos=w, grosso=0.0135)
    # no outro ombro, um polvo agarrado: a cabeça é a ombreira, os braços descem
    s = -1
    e, w = ombro(s, 0.150), peso_ombro(s)
    c_ = e.raio(e.projeta(0, 0.45)[0], 0)
    p.append(Peca(esfera(c_[0] - c_[1] * 0.050, (0.128, 0.130, 0.120), 24, 16), "t", "couro", trama="couro", dobra=0.2, pesos=w, teto=700, quina=False))
    for u in (-0.42, 0.42):
        a, n = Alvo(p[-1].obj).raio(c_[0] + c_[1] * 0.6 + np.array([0, u * 0.12, 0.0]), -c_[1])
        a, n = (a, n) if a is not None else c_
        p += [Peca(esfera(a - n * 0.002, 0.024, 14, 10), "n", "luz", plana=True, pesos=w, teto=240), Peca(esfera(a + n * 0.020, (0.006, 0.006, 0.014), 8, 6), "e", "placa", plana=True, pesos=w, teto=60)]
    for i, (pts, r0) in enumerate((
        ([(-0.255, -0.105, 2.46), (-0.215, -0.190, 2.34), (-0.120, -0.200, 2.20), (-0.100, -0.205, 2.02), (-0.170, -0.215, 1.90)], 0.034),
        ([(-0.300, -0.095, 2.42), (-0.335, -0.150, 2.26), (-0.330, -0.140, 2.04), (-0.390, -0.120, 1.88), (-0.440, -0.150, 1.84)], 0.031),
        ([(-0.300, 0.105, 2.42), (-0.340, 0.170, 2.24), (-0.330, 0.200, 2.02), (-0.390, 0.220, 1.86)], 0.031),
        ([(-0.250, 0.115, 2.46), (-0.180, 0.200, 2.30), (-0.110, 0.215, 2.10), (-0.130, 0.240, 1.90)], 0.034),
    )):
        p += _tentaculo(pts, r0, "t", f"braco{i}", "spine01", juntas=4, ventosa="w")
    for s in (1, -1):
        p += braco_de_placa(s) + perna_de_placa(s)
    p += coral((J["lowerarm01.L"] + J["wrist.L"]) / 2 + [0.030, -0.020, 0.070], (0.4, -0.2, 0.9), 0.13, "g", 11, pesos="lowerarm01.L", grosso=0.009)
    # casaco afogado, com luz nas dobras
    algas = lambda q, n, t: _ondas_na_barra(q, 0.42, 0.40, 8, 6)  # noqa: E731
    p += saia(al, 1.86, 0.36, 0.20, 12, 6, 6, 0.024, vao=0.50, zona="c", forro="f", beira=[(0.006, 0.020, 0, 1)], zona2="b", corte=rasgado(0.85, 0.14, 5), estampa=algas) + saiote(al, "a", "b", "metal", 7, 1.86, 0.20, 0.60, trama="escama")
    p += cinta(al, "d", None, 1.865, 0.074, "cima", fivela_=False) + _caveira_no_cinto(al, "w", z=1.865, k=1.15, parte="cima")
    p += capa(2.50, 0.40, 0.200, 0.52, "c", "f", K=6, L=8, beira=[(0.006, 0.020, 0, 1)], zona2="b", topo=al, corte=rasgado(0.84, 0.16, 6))
    # estágio 2: corais acesos; estágio 3: braços de luz que saem das costas
    dois = []
    for i, (x, z) in enumerate(((0.0, 2.24), (0.06, 2.20), (-0.06, 2.20))):
        a, n = no_peito_de(al, z, x, 0.010)
        dois += lascas([(a, n + [x * 6, 0, 0.5 - 0.6 * (i > 0)], 0.075, 0.016)], "n", parte="dois", pesos="spine01", semente=i)
    for s in (1, -1):
        k = J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
        dois += coral(k + [s * 0.02, -0.100, 0.03], (s * 0.5, -0.5, 1.0), 0.14, "n", 20 + s, "dois", "lowerleg01.L" if s > 0 else "lowerleg01.R", "luz", 0.009)
        dois += coral(ombro(s, 0.158).raio(ombro(s, 0.158).projeta(0, 0.8)[0], 0)[0] + [0, 0, 0.03], (s * 0.6, 0.3, 1.0), 0.22, "n", 30 + s, "dois", peso_ombro(s), "luz", 0.010)
    tres = []
    for i, (x, y, z) in enumerate(((0.62, 0.30, 2.62), (0.78, 0.34, 2.18), (0.60, 0.36, 1.74))):
        for s in (1, -1):
            tres += _tentaculo([(s * 0.09, 0.15, 2.32 - 0.10 * i), (s * x * 0.45, 0.32, z + 0.06), (s * x * 0.85, y + 0.06, z + 0.02), (s * x, y - 0.08, z - 0.16), (s * x * 0.92, y - 0.20, z - 0.22)], 0.036 - 0.004 * i, "t", f"abismo{i}{'e' if s > 0 else 'd'}", "spine01", "tres", 5, "n", True)
    return p + dois + tres + bota_de_placa() + luvas("d", cano=0.25) + nos_dois(lambda s: manopla(s, "a", "b"))


@peca("chapeu-corsario", {"a": ("Aro", "#c9a24a"), "g": ("Coral", "#ff6f6a"), "n": ("Luz do abismo", "#5ffff0"), "w": ("Pérolas", "#fff4e8")}, 64, **aperta(2.945, (0.170, 0.192, 9.0), 0.028))
def chapeu_corsario():
    out = [P(volta(0.172, 0.193, 2.942, 0.030, 0.009, tomba=0.012, gordo=0.004), "a", "metal", plana=True, teto=900)]
    for i in range(11):
        a = 2 * math.pi * i / 11
        f = 0.55 + 0.45 * max(math.cos(a), 0)
        q = np.array([math.sin(a) * 0.186, -0.012 - math.cos(a) * 0.206, 2.952 + 0.012 * math.cos(a)])
        out += [_de(x, "cabeca", "head") for x in coral(q, (math.sin(a) * 0.45, -math.cos(a) * 0.45, 1.0), 0.24 * f, "g" if i % 3 else "n", 40 + i, classe="osso" if i % 3 else "luz", grosso=0.0125)]
    # a isca de luz do peixe do fundo, pendurada na frente
    c = curva([(0, -0.200, 2.965), (0, -0.300, 3.110), (0, -0.420, 3.110), (0, -0.465, 3.010)], 20)
    g = Corda(c, "head", "isca", 4)
    out += [Peca(tubo(c, np.linspace(0.009, 0.004, 20), 7), "a", "metal", "cabeca", plana=True, grade=g, teto=200), Peca(esfera(c[-1] - [0, 0, 0.018], 0.026, 16, 12), "n", "luz", "cabeca", plana=True, grade=g, teto=300)]
    out.append(P(junta([esfera((math.sin(a) * 0.194, -0.012 - math.cos(a) * 0.215, 2.930 + 0.012 * math.cos(a)), 0.0085, 8, 6) for a in np.linspace(0, 2 * math.pi, 26, endpoint=False)]), "w", "placa", plana=True, teto=1300))
    return out


@peca("mao-corsario", {"a": ("Ferro", "#5f7078"), "b": ("Ouro velho", "#c9a24a"), "c": ("Cabo", "#3a2a24"), "g": ("Coral", "#ff6f6a"), "n": ("Luz do abismo", "#5ffff0"), "m": ("Corrente", "#7a8a90")}, 256, **arma("pesada", pontas=[(0, 0.40, 1.02), (0, -0.40, 1.02), (0, 0, -0.42)], fio=[[0.75, 0.36], [1.2, 0.0]]))
def mao_corsario():
    """Uma âncora inteira como arma."""
    out = [cabo(-0.14, 0.14, 0.0265, "c")]
    out.append(M(tubo([(0, 0, -0.34), (0, 0, 1.06)], 0.030, 8), "a", plana=False, trama="risco", dobra=0.2, teto=300, quina=False))
    arco = curva([(0, -0.400, 0.840), (0, -0.300, 1.040), (0, 0, 1.180), (0, 0.300, 1.040), (0, 0.400, 0.840)], 34)
    x = np.abs(np.linspace(-1, 1, 34))
    out.append(M(tubo(arco, 0.052 - 0.022 * x, 8), "a", plana=False, trama="risco", dobra=0.2, teto=600, quina=False))
    for s in (1, -1):  # as patas
        o = lamina_de([(0.0, 0, 0.004, 0.004), (0.10, 0, 0.074, 0.074), (0.17, 0, 0.060, 0.060), (0.27, 0, 0.001, 0.001)], 0.050)
        b = gira((1, 0, 0), -s * 34)
        out.append(M(move(o, (pontos(o) * [1, 1, -1]) @ b.T + [0, s * 0.385, 0.985]), "a", teto=200))
    out.append(M(torno([(0.056, 1.150), (0.060, 1.165), (0.030, 1.215), (0.001, 1.290)], 8), "b", teto=120))
    out += [M(tubo([(0, -0.170, 0.180), (0, 0.170, 0.180)], 0.022, 8), "b", teto=120)] + [M(esfera((0, s * 0.178, 0.180), 0.032, 12, 9), "b", teto=160) for s in (1, -1)]
    a = np.linspace(0, 2 * math.pi, 26, endpoint=False)
    out.append(M(tubo(np.c_[0 * a, np.cos(a) * 0.066, -0.400 + np.sin(a) * 0.066], 0.0165, 8, volta=True), "a", teto=500))
    c = curva([(0, 0.0, -0.455), (0, 0.07, -0.56), (0, 0.16, -0.60), (0, 0.24, -0.70)], 50)
    out += [M(q.obj, "m", "metal", mole=("corrente", c, 5), teto=1200) for q in corrente(c, "m", 0.036, 0.0080, "mao", "wrist.R")]
    for i, (y, z, h) in enumerate(((0.03, 0.62, 0.14), (-0.20, 1.12, 0.12), (0.26, 1.08, 0.11))):
        for q in coral((0.02, y, z), (0.7, 0.2 * (1 if y > 0 else -1), 0.8), h, "g" if i else "n", 60 + i, classe="osso" if i else "luz", grosso=0.010):
            out.append(M(q.obj, q.zona, q.classe, tom=q.tom, teto=900))
    return out


# ================================================================ SUBMUNDO E SOMBRAS
@peca("roupa-cacadora", {"a": ("Casaco", "#6a1f30"), "b": ("Prata", "#c9ced8"), "f": ("Forro", "#1b151a"), "h": ("Colete", "#2a2228"), "k": ("Camisa", "#e9e2d8"), "e": ("Lenço", "#1b151a"), "g": ("Água benta", "#8fd8ff"), "v": ("Vidro", "#e6f4f8"), "o": ("Estacas", "#8a6240"), "c": ("Calça", "#231d22"), "d": ("Couro", "#33211a"), "s": ("Sola", "#120c0a"), "m": ("Metal", "#c9ced8")}, cano=0.84, **FARDA)
def cacadora():
    galao = [(0.005, 0.014, 0, 1)]
    j, t, m = casaca("a", "b", "f", 0.085, 0.34, manga=1.93, gola="pe", alto=0.130, classe="couro", trama="couro", galao=galao, vao=0.46, larg_=0.20, pregas=5, canhao="a")
    al = Alvo(t)
    # capinha curta de caçador por cima dos ombros
    q = mantelete(0.35, 0.062, "a", "couro", "couro", beira=galao, zona2="b", forro="f", abre=0.070, corte=lambda a: 1 + 0.10 * np.clip(-np.cos(a), 0, 1), sobre=j[0].obj)
    j += q
    v, av = debaixo("h", j, 0.18, None, 0.022, 1.78, 0.2, "couro", "couro")
    b, ab = debaixo("k", j + v, 0.02, "alta", 0.012, 1.82, 0.3)
    j += cachecol(pescoco_livre(0.024), "e", 0.5, cauda=False, grosso=0.026)
    for i, z in enumerate((2.24, 2.12, 2.00)):
        x = 0.04 * (1 if i % 2 else -1)
        j += correia(av, (-0.55, z - 0.02), (0.55, z + 0.02), "d", 0.030, 0.008) + [Peca(fivela(*no_peito_de(av, z, x, 0.012), 0.042, 0.042, 0.005), "m", "metal", plana=True, pesos="spine02")]
    ac = Alvo(v[0].obj, t)
    j += cinta(ac, "d", "m", 1.855, 0.075, "cima") + bolsa(ac, 1.25, 1.82, 0.105, 0.120, 0.055, "d", "m", "cima")
    # estacas e frascos no cinto cruzado
    j += correia(ac, (0.95, 1.80), (-0.60, 1.88), "d", 0.045)
    for i in range(4):
        u = -0.72 - i * 0.13
        w = np.array([math.sin(u), -math.cos(u), 0])
        q, n = ac.raio(w * 1.2 + [0, 0.02, 1.850], -w)
        if q is None:
            continue
        c = q + n * 0.034 - [0, 0, 0.02]
        if i % 2 == 0:
            j += _frasco(c - [0, 0, 0.09], "g", alto=0.090, raio=0.022)
        else:
            j.append(Peca(torno([(0.013, 0.05), (0.013, -0.06), (0.001, -0.14)], 7, c), "o", "couro", plana=True, pesos="root", teto=60))
    for s in (1, -1):  # punhais na bota e placas de prata no antebraço
        j += membro("antebraco", s, espelho([(0, 0.22), (0.8, 0.28), (0.9, 0.80), (0, 0.90)]), "b", "metal", fio=0.004, fio_zona="d", off=0.052, esp=0.012, bojo=0.008, passo=0.014)
    c, cc = calca("c", (0.010, 0.014, 0.016, 0.014), 1.98, 1.90, 0.05, "couro", "couro")
    c += nos_dois(lambda s: joelheira(s, BICO, "b", "metal", 0.094, 0.005, "d"))
    _ = (cc, al)
    return j + v + b + c + bota("d", "s", 0.84, fivelas=(0.36, 0.52, 0.68), salto=0.034, vira=(0.05, "a")) + luvas("d", cano=0.15)


@peca("chapeu-cacadora", {"a": ("Chapéu", "#2a2026"), "b": ("Fita", "#6a1f30"), "m": ("Prata", "#c9ced8"), "p": ("Pena", "#1b151a")}, 768, **touca(2.875, (0.180, 0.202, 0.165)))
def chapeu_cacadora():
    o = copa(0.190, 0.213, 0.160, 2.872, e=0.42)
    p, a = contorno(0.190, 0.213, 2.872, seg=80)
    b = aba(p, a, lambda a: 0.118 + 0.012 * np.cos(a), lambda a, t: 0.030 * np.cos(a).clip(0) * t - 0.045 * np.sin(a) ** 2 * t**2.2, 8, 0.010)
    out = [P(o, "a", "couro", trama="couro", dobra=0.5, teto=1400), P(b, "a", "couro", trama="couro", dobra=0.2, beira=[(0, 0.008, -0.3)], pesponto=[(0.014, 0.012)], teto=2200), P(volta(0.190, 0.213, 2.906, 0.056, 0.007), "b", "fibra", dobra=0.2, teto=800)]
    q = np.array([-0.196, -0.030, 2.906])
    out.append(P(fivela(q + [-0.008, 0, 0], np.array([-1.0, -0.15, 0]) / 1.011, 0.046, 0.052, 0.006), "m", "metal", plana=True, teto=400))
    out.append(P(serie([q, q + [0, 0.010, 0]], [(-1, 0, 0.1)] * 2, [(0, 0.55, 1.0), (0, 0.9, 0.8)], (0.20, 0.17), 0.044, "p", levanta=0.12, treme=0).obj, "p", plana=True, teto=300))
    return out


@peca("mao-cacadora", {"a": ("Prata", "#8f98a8"), "g": ("Chama", "#ff5a7a"), "v": ("Vidro", "#ffc0d0"), "b": ("Aros", "#c9ced8")}, 64, **arma("objeto", pontas=[(0, 0, -0.46)], jeito="lampiao"))
def mao_cacadora():
    k = [(0, 0, -0.020), (0, 0, -0.10), (0, 0, -0.44)]
    m = lambda o, z, c="metal", **q: M(o, z, c, mole=("lanterna", k, 2), **q)  # noqa: E731
    out = [M(tubo([(0, -0.055, 0), (0, 0.055, 0)], 0.010, 8), "a", teto=60)]
    t = np.linspace(-1, 1, 24)
    out.append(m(tubo(np.c_[0 * t, np.sin(t * 1.5) * 0.060, -0.095 + np.cos(t * 1.5) * 0.095], 0.0055, 6), "b", teto=200))
    out += [m(torno([(0.006, -0.075), (0.016, -0.090), (0.034, -0.130), (0.076, -0.165), (0.070, -0.176)], 8), "a", teto=100), m(torno([(0.052, -0.360), (0.066, -0.372), (0.050, -0.396), (0.016, -0.430), (0.001, -0.455)], 8), "a", teto=100)]
    for x in np.arange(4) * math.pi / 2 + math.pi / 8:
        d = np.array([math.sin(x), -math.cos(x), 0])
        out.append(m(tubo(curva([d * 0.070 + [0, 0, -0.172], d * 0.084 + [0, 0, -0.265], d * 0.062 + [0, 0, -0.366]], 10), 0.0058, 6), "b", teto=100))
        out.append(m(torno([(0.008, 0), (0.001, 0.045)], 5, d * 0.074 + [0, 0, -0.168], d * 0.6 + [0, 0, 0.7]), "b", teto=30))
    out.append(m(torno([(0.060, -0.180), (0.070, -0.265), (0.054, -0.360)], 16, abre=True), "v", "vidro", teto=120, tom=lambda co: np.full(len(co), 0.24)))
    return out + [m(torno([(0.004, -0.350), (0.028, -0.305), (0.022, -0.262), (0.009, -0.222), (0.001, -0.190)], 12), "g", "luz", teto=160)]


@peca("mao-cacadora-esq", {"a": ("Corpo", "#33211a"), "b": ("Prata", "#c9ced8"), "g": ("Corda", "#e9e2d2"), "p": ("Virote", "#6a1f30")}, 128, **arma("tiro", "L", pontas=[(0, 0.44, 0.12), (0, 0, -0.14)], boca=[0.10, 0.44]))
def mao_cacadora_esq():
    z = 0.092
    out = [L(tubo([(0, 0, -0.125), (0, 0, 0.050)], 0.0205, 9), "a", "couro", teto=100), L(caixa((0, 0.110, z), (0.042, 0.560, 0.048), None, 0.010, 2), "a", "couro", teto=160), L(caixa((0, 0.110, z + 0.026), (0.020, 0.520, 0.010), None, 0.003), "b", teto=60)]
    t = np.linspace(-1, 1, 24)
    arco = np.c_[t * 0.245, 0.345 - 0.115 * np.abs(t) ** 1.6, np.full(24, z + 0.010)]
    out.append(L(tubo(arco, 0.0165 * (1 - 0.5 * np.abs(t)), perfil=np.array([(-0.5, -1), (0.5, -1), (0.5, 1), (-0.5, 1)])), "b", teto=300))
    out += [L(torno([(0.020, 0), (0.020, 0.030), (0.010, 0.036)], 12, (s * 0.030, 0.335, z + 0.010), (s, 0, 0)), "b", teto=120) for s in (1, -1)]
    out += [L(tubo([arco[0], (0, 0.060, z + 0.036), arco[-1]], 0.0028, 5), "g", "pano", teto=40), L(tubo([(0, 0.06, z + 0.038), (0, 0.40, z + 0.038)], 0.0060, 6), "a", "couro", teto=40), L(torno([(0.011, 0), (0.001, 0.055)], 4, (0, 0.40, z + 0.038), (0, 1, 0)), "b", teto=20)]
    out += [L(caixa((s * 0.010, 0.090, z + 0.044), (0.017, 0.055, 0.002), gira((0, 1, 0), s * -35), 0), "p", "pano", teto=12) for s in (1, -1)]
    return out + [L(tubo(curva([(0, 0.040, 0.066), (0, 0.066, 0.038), (0, 0.040, 0.008), (0, 0.010, 0.016)], 14), 0.0048, 6), "b", teto=100)]


@peca("roupa-fantasma", {"a": ("Roupa", "#dfe4ee"), "b": ("Detalhes", "#5a7fd8"), "f": ("Faixas", "#aeb8cc"), "e": ("Malha", "#3a4258"), "n": ("Alma", "#9fd8ff"), "v": ("Véu", "#cfe4ff"), "d": ("Couro", "#3a4258"), "s": ("Sola", "#23283a"), "m": ("Metal", "#c9ced8")}, cano=0.48, **BARRA(1.45), cos=1.88, **SOBRE)
def fantasma():
    fogo = lambda q, n, t: _espiral_de_alma(q)  # noqa: E731
    p, al, o = transpassado("a", "b", 0.020, 0.90, 0.06, v=0.24, estampa=fogo, zona2="b")
    m = malha_justa("e", "metal", "cota", 0.008, 1.10, False)
    p = por_baixo(m, p) + p
    # a saia e as mangas acabam em fumaça: véu translúcido que rareia na ponta
    rala = lambda z0, z1: (lambda co: 0.10 + 0.55 * np.clip((co[:, 2] - z0) / (z1 - z0), 0, 1))  # noqa: E731
    v = saia(al, 1.86, 0.62, 0.16, 14, 6, 5, 0.022, zona="v", classe="vidro", trama=None, nome="veu", corte=rasgado(0.78, 0.20, 5), topo=0.012)
    v[0].plana, v[0].tom, v[0].cobre = True, rala(0.62, 1.86), False
    p += v + saia(al, 1.86, 1.42, 0.06, 12, 4, 0, 0, vao=0.60, zona="a", beira=[(0, 0.012, 0, 1)], zona2="b", nome="saia", topo=0.004)
    for s in (1, -1):
        q = corpo_pano(0.012, 1.7, 2.0, 1, 0)
        recorta(q, lambda x, s=s: np.maximum(1.10 - longe_no_braco(x), -x[:, 0] * s))
        p.append(Peca(q, "f", trama="tiras", dobra=0.3, teto=900))
        a, d, _ = eixo_braco("L" if s > 0 else "R")
        c = [a + [0, 0.02, -0.03], a + [s * 0.05, 0.05, -0.20], a + [s * 0.10, 0.09, -0.42], a + [s * 0.12, 0.13, -0.66]]
        x = curva(c, 26)
        p.append(Peca(fita(x, np.broadcast_to([s * 0.8, 0.5, 0.1], x.shape), 0.10 * np.sin(np.linspace(0.5, math.pi, 26)) + 0.004, 0.004), "v", "vidro", plana=True, tom=rala(a[2] - 0.7, a[2]), grade=Corda(c, "wrist.L" if s > 0 else "wrist.R", f"alma{s}", 5), teto=200, cobre=False))
        p += membro("antebraco", s, [(-0.75, 0.30), (0.75, 0.30), (0.60, 0.88), (0, 0.98), (-0.60, 0.88)], "m", "metal", fio=0.004, fio_zona="b", off=0.024, esp=0.012, passo=0.013)
    p += obi(al, "b", "f", 1.885, 0.105, False)
    q, n = no_peito_de(al, 2.13, 0, 0.012)
    p += [Peca(x.obj, x.zona, x.classe, "cima", plana=True, pesos="spine02", teto=9999) for x in halo(q, 0.034, "m", 3, 0.030, 0.012, rumo=n, fio=0.006, alterna=1.0, grosso=0.005)] + [Peca(esfera(q, (0.026, 0.026, 0.016), 14, 10, para(n)), "n", "luz", plana=True, pesos="spine02", teto=200)]
    # cachecol de alma, comprido e aceso
    p += cachecol(o, "a", 0.5, cauda=False, grosso=0.030)
    for s in (1, -1):
        c = [(s * 0.06, 0.15, 2.50), (s * 0.10, 0.32, 2.42), (s * 0.18, 0.50, 2.20), (s * 0.22, 0.62, 1.86), (s * 0.30, 0.70, 1.50)]
        x = curva(c, 34)
        p.append(Peca(fita(x, np.broadcast_to([0, 0.8, 0.6], x.shape), 0.085 * np.sin(np.linspace(0.6, math.pi, 34)) ** 0.7 + 0.002, 0.006), "n", "vidro", "costas", plana=True, grade=Corda(c, "spine01", f"cachecol{s}", 6), tom=lambda co, x=x: 0.75 - 0.60 * cKDTree(x).query(co)[1] / 34, teto=300, cobre=False))
    c = calca("a", (0.014, 0.036, 0.040, 0.016), 1.48, 1.88, 0.10, "tela")[0]
    q = pe(0.012, 0.98, 0, 0)
    recorta(q, lambda x: np.maximum(x[:, 2] - 0.96, 0.42 - x[:, 2]))
    c.append(Peca(q, "f", trama="tiras", parte="pes", dobra=0.3, teto=1800))
    for s in (1, -1):
        c += membro("canela", s, espelho([(0, 0.14), (0.8, 0.20), (0.7, 0.70), (0, 0.82)]), "m", "metal", fio=0.004, fio_zona="b", off=0.026, esp=0.012, passo=0.015, parte="pes")
    return p + c + bota("a", "s", 0.48, classe="pano", trama="tela", folga=0.010, sobra=0.02) + luvas("d", False, cano=0.05)


def _espiral_de_alma(q):
    """Fiapos em voluta que sobem da barra."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02))
    f = np.sin(a * 5 + 9 * q[:, 2] + 1.6 * np.sin(q[:, 2] * 13 + a * 2))
    return passo(0.10, 0.03, np.abs(f)) * passo(2.05, 1.75, q[:, 2]) * (np.abs(q[:, 0]) < 0.32)


@peca("chapeu-fantasma", {"a": ("Porcelana", "#f6f4f0"), "b": ("Pintura", "#5a7fd8"), "n": ("Olhos", "#9fd8ff"), "k": ("Fitas", "#5a7fd8"), "e": ("Fundo dos olhos", "#1b2036")}, 768, **aperta(2.880, (0.186, 0.210, 9.0), 0.018))
def chapeu_fantasma():
    """Máscara erguida de lado: o rosto fica à vista."""
    c = np.array([-0.070, -0.012, 2.865])
    f = np.array([-0.34, -0.78, 0.52])
    f /= np.linalg.norm(f)
    b = para(f, (0.10, 0.20, 1.0))
    lado, cima = b[:, 0] * (1 if b[0, 0] > 0 else -1), b[:, 1]
    u = np.linspace(-1, 1, 33)
    lin = []
    for t in np.linspace(-1, 1, 25):
        w = 0.128 * (1 - 0.42 * np.clip(-t, 0, 1) ** 1.7) * math.sqrt(max(1 - max(abs(t) - 0.55, 0) ** 2 / 0.21, 0.02))
        x, h = u * w, 0.152 * t
        fundo = 0.222 - 1.9 * x**2 - 0.55 * h**2 + 0.014 * np.exp(-((x / 0.018) ** 2) - ((t + 0.12) / 0.22) ** 2)
        lin.append(c + np.outer(x, lado) + cima * h + np.outer(fundo, f))
    o = folha_de(lin)
    if (normais(o) @ f).mean() < 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    em = lambda q: ((q - c) @ lado, (q - c) @ cima)  # noqa: E731
    olho = lambda x, h: 1 - ((np.abs(x) - 0.050) / 0.030) ** 2 - ((h - 0.012 - 0.35 * (np.abs(x) - 0.050)) / 0.0115) ** 2  # noqa: E731
    recorta(o, lambda q: olho(*em(q)))

    def des(q, n, t):
        x, h = em(q)
        ax = np.abs(x)
        chama = passo(0.0, 0.004, 0.012 - np.abs(ax - 0.050 - 0.10 * np.clip(-h - 0.02, 0, 1) - 0.006 * np.sin(h * 90)) * (1 + 7 * np.clip(-h, 0, 0.12))) * (h < -0.008) * (h > -0.105)
        testa = passo(-0.002, 0.002, 0.011 * (1 - np.abs(h - 0.085) / 0.045) - ax)
        boca = passo(0.0045, 0.0028, np.abs(h + 0.088 + 1.2 * ax**1.6)) * (ax < 0.040)
        volta_ = passo(0.0052, 0.0035, np.abs(np.sqrt(np.clip(1 - olho(x, h), 0, None)) - 1.18) * 0.02) * (np.abs(h) < 0.05)
        return np.maximum.reduce([chama, testa, boca, volta_])

    espessa(o, 0.008, -1)
    out = [P(divide(o, 1), "a", "placa", estampa=des, zona2="b", teto=1800, quina=False)]
    out += [P(esfera(c + lado * s * 0.050 + cima * 0.014 + f * 0.196, (0.034, 0.030, 0.008), 14, 8, b), "e", "placa", plana=True, teto=160) for s in (1, -1)] + [P(esfera(c + lado * s * 0.050 + cima * 0.013 + f * 0.206, 0.0075, 10, 8), "n", "luz", plana=True, teto=100) for s in (1, -1)]
    al = Alvo(volta(0.186, 0.210, 2.880, 0.20, 0.006))
    q = [al.raio((math.sin(a) * 0.9, -0.012 - math.cos(a) * 0.9, 2.880 + 0.035 * math.cos(a - 0.4)), (-math.sin(a), math.cos(a), 0)) for a in np.linspace(0.35, 2 * math.pi - 1.0, 48)]
    x = np.array([a for a, _ in q])
    out.append(P(fita(x, np.array([n for _, n in q]), 0.022, 0.006), "k", "pano", plana=True, teto=300))
    for s, comp in ((1, 0.34), (-1, 0.42)):
        out.append(corda_de_fita([(0, 0.205, 2.86), (s * 0.03, 0.245, 2.84), (s * 0.06, 0.275, 2.86 - comp * 0.55), (s * 0.05, 0.280, 2.86 - comp)], (0, 1, 0.1), 0.026, f"ponta{s}", "k"))
    return out


@peca("mao-fantasma", {"a": ("Lâminas", "#dfe8f6"), "n": ("Alma", "#9fd8ff"), "c": ("Punho", "#3a4258"), "m": ("Corrente", "#aeb8cc")}, 64, **arma("leve", pontas=[(0, 0, 0.46), (0, 0, -0.14)], fio=[[0.12, 0.03], [0.44, 0.10]]))
def mao_fantasma():
    """Foicinha com uma corrente de lâminas."""
    out = [cabo(-0.120, 0.050, 0.0185)]
    t = np.linspace(0, 1, 14)
    perfil = [(0.05 + 0.40 * k, 0.110 * k**2.2, 0.026 * (1 - 0.6 * k), 0.022 * (1 - 0.6 * k)) for k in t]
    perfil[-1] = (0.468, 0.140, 0.001, 0.001)
    out += [M(lamina_de(perfil, 0.018), "a", teto=300), M(torno([(0.030, 0.038), (0.034, 0.046), (0.028, 0.054)], 16), "m", teto=140)]
    c = curva([(0, 0, -0.130), (0, 0.10, -0.24), (0, 0.24, -0.27), (0, 0.38, -0.40), (0, 0.44, -0.62)], 70)
    out += [M(q.obj, "m", "metal", mole=("corrente", c, 6), teto=1500) for q in corrente(c, "m", 0.024, 0.0050, "mao", "wrist.R")]
    d = c[-1] - c[-4]
    d /= np.linalg.norm(d)
    b = para(d, (1, 0, 0))
    for i in (22, 38, 54, 69):
        o = lamina_de([(0.0, 0, 0.010, 0.010), (0.045, 0, 0.026, 0.026), (0.125, 0, 0.001, 0.001)], 0.012)
        e = np.gradient(c, axis=0)[i]
        b = para(e / np.linalg.norm(e), (1, 0, 0))
        out.append(M(move(o, pontos(o) @ b.T + c[i]), "a" if i < 69 else "n", "metal" if i < 69 else "luz", mole=("corrente", c, 6), teto=120))
    return out


@peca("mao-fantasma-esq", {"n": ("Lâmina de alma", "#9fd8ff"), "v": ("Rastro", "#cfe4ff"), "c": ("Punho", "#3a4258"), "m": ("Guarda", "#aeb8cc")}, 64, **arma("lamina", "L", pontas=[(0, 0, 0.92), (0, 0, -0.14)], fio=[[0.2, 0.02], [0.90, 0.0]]))
def mao_fantasma_esq():
    perfil = [(0.055, 0, 0.018, 0.018), (0.20, 0, 0.024, 0.024), (0.70, 0, 0.020, 0.018), (0.92, 0.012, 0.001, 0.001)]
    largo = [(z, y, a * 2.1 + 0.004, b * 2.1 + 0.004) for z, y, a, b in perfil[:-1]] + [(0.985, 0.016, 0.001, 0.001)]
    out = [L(lamina_de(perfil, 0.014), "n", "luz", teto=200), L(lamina_de(largo, 0.030), "v", "vidro", teto=200, tom=lambda co: np.full(len(co), 0.28))]
    out += [L(torno([(0.034, 0.036), (0.040, 0.044), (0.034, 0.052)], 6), "m", teto=80), L(tubo([(0, 0, -0.125), (0, 0, 0.040)], 0.0185, 10), "c", "couro", teto=100), L(torno([(0.001, -0.150), (0.022, -0.140), (0.020, -0.120)], 8), "m", teto=80)]
    return out


@peca("roupa-ceifador", {"a": ("Manto", "#1b1828"), "b": ("Filetes", "#7a5fd0"), "f": ("Forro", "#3a2f6a"), "o": ("Ossos", "#d8d2c4"), "n": ("Eclipse", "#b48aff"), "k": ("Coroa do sol", "#ffb45a"), "e": ("Fundo", "#0d0b14"), "d": ("Couro", "#17131d"), "s": ("Sola", "#0a080d"), "m": ("Metal", "#8f86a8")}, cano=0.60, **BARRA(1.98), cos=1.86, **SOBRE)
def ceifador():
    fio_ = [(0.004, 0.012, 0, 1)]
    o = corpo_pano(0.034, 1.78, 1.96, 1, 3)
    recorta(o, decote(2.40, 2.555, 0.165, 0.16))
    cai(o, 0.10, 22, 0.022)
    sino(o, 0.20, 0.95, 0.24)
    recorta(o, lambda q: np.where(np.abs(q[:, 0]) > 0.35, longe_no_braco(q) - 1.86 - 0.10 * np.abs(np.sin(np.arctan2(q[:, 1], q[:, 2] - 2.0) * 6)), -1.0))
    divide(o, 1)
    al = Alvo(so_tronco(o))
    luas = lambda q, n, t: _fases_da_lua(q, 0.86)  # noqa: E731
    p = [Peca(o, "a", trama="tela", beira=fio_, zona2="b", forro="f", teto=9000)]
    p += saia(al, 1.83, 0.14, 0.24, 18, 7, 8, 0.026, vao=0.10, zona="a", forro="f", beira=fio_, zona2="b", corte=rasgado(0.84, 0.16, 5), estampa=luas)
    # caixa torácica de osso no peito
    ae = Alvo(o, C.objeto())
    q = [no_peito_de(ae, z, 0, 0.020)[0] for z in np.linspace(2.36, 1.96, 9)]
    p.append(Peca(tubo(np.array(q), 0.0175 * (1 + 0.22 * np.sin(np.linspace(0, 50, 9))), 9), "o", "osso", trama="osso", dobra=0.2, pesos=None, teto=300))
    for i in range(6):
        z = 2.35 - i * 0.062
        for s in (1, -1):
            w = 0.150 - 0.010 * abs(i - 1.5)
            x = np.linspace(0.05, 1, 14)
            c = np.array([no_peito_de(ae, z + 0.030 * math.sin(k * 2.2) - 0.055 * k**2, s * w * k, 0.020 - 0.008 * k)[0] for k in x])
            p.append(Peca(tubo(c, 0.0125 * (1 - 0.55 * x), 8), "o", "osso", plana=True, teto=200))
    q, n = no_peito_de(ae, 2.20, 0, 0.034)
    p += [Peca(esfera(q, 0.034, 18, 12), "n", "luz", plana=True, pesos="spine01", teto=360)]
    m = mantelete(0.40, 0.058, "a", beira=fio_, zona2="b", forro="f", abre=0.110, corte=lambda a: 1 + 0.12 * np.sin(a * 5) + 0.08 * np.sin(a * 11 + 1), sobre=p[0].obj)
    p += m
    for s in (1, -1):  # crânios nos ombros e espigões
        e, w = ombro(s, 0.150), peso_ombro(s)
        a, n = e.raio(e.projeta(0.05 * s, 0.42)[0], 0)
        p += _cranio(a + n * 0.052, n * 0.7 + [s * 0.3, -0.75, 0.15], 0.078, "o", "n", w)
        Q = [e.raio(e.projeta(u * s, v)[0], 0) for u, v in ((-0.55, 0.75), (0.10, 0.98), (0.65, 0.70))]
        p += espinhos([x + k * 0.026 for x, k in Q], [k + [0, 0, 0.8] for _, k in Q], (0.12, 0.17, 0.12), 0.016, "o", "osso", pesos=w)
    p += cinta(al, "d", None, 1.835, 0.080, "cima", fivela_=False) + corrente(curva([(0.13, -0.165, 1.82), (0.0, -0.200, 1.70), (-0.14, -0.165, 1.80)], 24), "m", 0.022, 0.0050, pesos="root") + _caveira_no_cinto(Alvo(p[-1].obj, o), "o", z=1.835, k=1.2, parte="cima")
    c, _ = calca("e", (0.010, 0.014, 0.016, 0.014), 1.98, 1.84, 0.04, "tela")
    # estágio 2: costelas acesas e correntes; estágio 3: a coroa do eclipse atrás
    dois = [Peca(tubo(np.array([no_peito_de(ae, 2.33 - i * 0.062 + 0.030 * math.sin(k * 2.2) - 0.055 * k**2, s * 0.140 * k, 0.034)[0] for k in np.linspace(0.12, 0.9, 10)]), 0.0042, 5), "n", "luz", "dois", plana=True, teto=100) for i in range(6) for s in (1, -1)]
    for s in (1, -1):
        q = curva([ombro(s, 0.150).raio(ombro(s, 0.150).projeta(0, 0.2)[0], 0)[0], (s * 0.42, 0.10, 2.08), (s * 0.44, 0.18, 1.70), (s * 0.40, 0.22, 1.30)], 60)
        for x in corrente(q, "m", 0.026, 0.0060, "dois"):
            x.grade = Corda(q, "spine01", f"elo{s}", 6)
            dois.append(x)
        dois.append(Peca(torno([(0.030, 0), (0.018, -0.08), (0.001, -0.20)], 4, q[-1]), "n", "luz", "dois", plana=True, grade=Corda(q, "spine01", f"elo{s}", 6), teto=40))
    z = nas_costas_de(al, 2.42, 0, 0.20)[0] + [0, 0, 0.14]
    tres = [Peca(x.obj, x.zona, x.classe, "tres", plana=True, pesos="spine01", teto=99999) for x in halo(z, 0.40, "e", 24, 0.150, 0.020, luz_="n", alterna=0.5, fio=0.024)]
    tres += [Peca(x.obj, "k", "luz", "tres", plana=True, pesos="spine01", teto=99999) for x in halo(z + [0, 0.016, 0], 0.415, "k", 36, 0.075, 0.012, alterna=0.55, fio=0.006)]
    return p + c + dois + tres + bota("d", "s", 0.60, fivelas=(0.34, 0.46), bico=0.050) + luvas("d") + nos_dois(lambda s: _unhas(s, "o", 0.040, 0.0095))


def _cranio(c, frente, r, zona="o", olho="n", pesos=None, parte="cima"):
    """Caveira pequena com luz nos olhos."""
    b = para(np.asarray(frente, float) / np.linalg.norm(frente), (0, 0, 1))
    lado, cima, f = b[:, 0], b[:, 1], b[:, 2]
    em = lambda x, y, z: c + lado * x * r + cima * y * r + f * z * r  # noqa: E731
    o = esfera((0, 0, 0), (0.82, 0.86, 0.95), 26, 18)
    co = pontos(o)
    olhos = np.exp(-(((np.abs(co[:, 0]) - 0.32) / 0.19) ** 2) - ((co[:, 1] - 0.02) / 0.20) ** 2) * (co[:, 2] > 0)
    nariz = np.exp(-((co[:, 0] / 0.10) ** 2) - ((co[:, 1] + 0.30) / 0.14) ** 2) * (co[:, 2] > 0)
    co[:, 2] -= 0.30 * olhos + 0.16 * nariz
    co[:, 0] *= 1 - 0.20 * np.clip(-co[:, 1] - 0.1, 0, 1)
    move(o, c + co @ np.stack([lado, cima, f]) * r)
    para_fora(o)
    mand = caixa(em(0, -0.86, 0.34), (0.86 * r, 0.42 * r, 0.70 * r), np.stack([lado, cima, f], 1), 0.10 * r, 2)
    dentes = junta([caixa(em(x, -0.68, 0.735), (0.115 * r, 0.24 * r, 0.05 * r), np.stack([lado, cima, f], 1), 0.01 * r, 1) for x in np.linspace(-0.30, 0.30, 5)])
    k = dict(parte=parte, plana=True, pesos=pesos)
    tom = 1.02 - 0.62 * np.clip(olhos + nariz, 0, 1)
    return [Peca(o, zona, "osso", **k, tom=tom, teto=99999), Peca(mand, zona, "osso", **k, teto=100), Peca(dentes, zona, "osso", **k, teto=200)] + ([Peca(junta([esfera(em(s * 0.32, 0.02, 0.62), 0.12 * r, 10, 8) for s in (1, -1)]), olho, "luz", **k, teto=200)] if olho else [])


def _fases_da_lua(q, z0, n=16, r=0.050):
    """A fileira das fases da lua, em volta da barra."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02))
    i = np.floor((a + math.pi) / (2 * math.pi) * n)
    u = ((a + math.pi) / (2 * math.pi) * n - i - 0.5) * 2 * math.pi / n * 0.42
    v = q[:, 2] - z0 - 0.02 * np.sin(a * 2)
    fase = (i % 8) / 8 * 2 - 1
    d = np.hypot(u, v)
    corte = np.hypot(u - fase * r * 1.9, v) - r
    cheia = np.minimum(r - d, np.where(np.abs(fase) < 0.99, corte, 1))
    return np.maximum(passo(-0.002, 0.002, cheia), 0.7 * passo(0.0032, 0.002, np.abs(d - r)))


@peca("chapeu-ceifador", {"a": ("Capuz", "#1b1828"), "b": ("Filetes", "#7a5fd0"), "f": ("Sombra", "#07060b"), "n": ("Olhos", "#b48aff"), "o": ("Osso", "#d8d2c4")}, 1024, cobre_rosto=True, **(CAPUZ | {"touca": CAPUZ["touca"] | {"fecha": "tudo"}}))
def chapeu_ceifador():
    """Capuz fundo com o vazio dentro, e dois olhos."""
    out = capuz_vestido("a", "f", 0.062, 0.02, 0.10, beira=[(0.006, 0.016, 0, 1)], zona2="b", rosto_=(0.150, 0.215), corte=lambda a: 1 + 0.10 * np.sin(a * 6) + 0.06 * np.sin(a * 13))
    c = np.array([0, -0.010, 2.790])
    v = esfera(c, (0.206, 0.205, 0.236), 36, 24)
    recorta(v, lambda q: 2.60 - q[:, 2])
    out.append(P(v, "f", "fibra", plana=True, teto=700))
    for s in (1, -1):
        q, n = Alvo(v).raio((s * 0.070, -1.0, 2.800), (0, 1, 0))
        out.append(P(esfera(q + n * 0.006, (0.030, 0.010, 0.013), 14, 10, gira((0, 1, 0), s * 20)), "n", "luz", plana=True, teto=200))
    a = np.linspace(-0.9, 0.9, 9)
    al = Alvo(out[0].obj)
    Q = [al.raio((math.sin(x) * 0.13, -0.10, 3.4), (0, 0, -1)) for x in a]
    out += [_de(x, "cabeca", "head") for x in espinhos([q for q, _ in Q if q is not None], [(math.sin(x) * 0.7, -0.25, 1.0) for (q, _), x in zip(Q, a) if q is not None], 0.060 + 0.055 * np.cos(np.array([x for (q, _), x in zip(Q, a) if q is not None]) * 1.5), 0.0125, "o", "osso", torce=0)]
    return out


# ================================================================ CHAMAS DO ORIENTE
def _brasa(q, z0, z1, semente=0.0):
    """Fogo que sobe da barra: cheio embaixo, em línguas e fagulhas no alto."""
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 0.42 + semente
    h = (q[:, 2] - z0) / (z1 - z0)
    lingua = 0.42 + 0.30 * ruido(np.c_[a * 9, 0 * a, h * 1.3], 1.0, 3) + 0.10 * np.sin(a * 60 + 8 * h)
    fogo = passo(0.02, -0.02, h - lingua)
    miolo = passo(0.02, -0.02, h - lingua * 0.62)
    r = ruido(np.c_[a * 38, h * 16, 0 * a], 1.0, 1)
    return np.clip(np.where(miolo > 0.5, 0.45, fogo) + passo(0.62, 0.72, r) * (h > 0.3) * (h < 1.1), 0, 1)


@peca("roupa-brasa", {"a": ("Quimono", "#2a2024"), "b": ("Gola", "#c8321c"), "g": ("Brasa", "#ff7a2a"), "e": ("Faixa", "#c8321c"), "v": ("Cordas", "#f2c46a"), "c": ("Calça", "#5a1f1a"), "f": ("Forro", "#7a1f14"), "k": ("Ataduras", "#e9e0cc"), "p": ("Placa", "#3a2a2c"), "n": ("Meia", "#2a2024"), "w": ("Sandália", "#8a6236"), "m": ("Metal", "#d9a93f")}, cano=0.33, **BARRA(2.0, True), cos=1.88, **SOBRE)
def brasa():
    fogo = lambda q, n, t: np.maximum(_brasa(q, 1.30, 2.05) * (np.abs(q[:, 0]) < 0.30), np.where(np.abs(q[:, 0]) > 0.30, passo(0.03, -0.03, (1.92 - longe_no_braco(q)) - 0.30 - 0.22 * ruido(q, 11, 3)), 0))  # noqa: E731
    p, al, o = transpassado("a", "b", 0.026, 1.70, 0.07, sino_=0.18, estampa=fogo, zona2="g", forro="f")
    # o braço direito sai da manga: fica nu, com ataduras e uma ombreira
    recorta(p[0].obj, lambda q: np.where(q[:, 0] < 0, longe_no_braco(q) - 0.16, -1.0))
    c = [(-0.26, -0.10, 2.10), (-0.33, -0.06, 1.98), (-0.36, 0.0, 1.76), (-0.33, 0.04, 1.52), (-0.35, 0.06, 1.30)]
    x = curva(c, 26)
    p.append(Peca(fita(x, np.broadcast_to([-1.0, -0.25, 0.1], x.shape), 0.20 * np.sin(np.linspace(0.6, 2.7, 26)), 0.010), "a", "pano", trama="tela", dobra=0.8, estampa=lambda q, n, t: _brasa(q, 1.28, 1.80, 1.0), zona2="g", forro="f", grade=Corda(c, "root", "manga", 5), teto=500))
    q = corpo_pano(0.010, 1.7, 1.98, 1, 0)
    recorta(q, lambda x: np.maximum(0.62 - longe_no_braco(x), x[:, 0]))
    p.append(Peca(q, "k", trama="tiras", dobra=0.3, teto=1100))
    P_ = [([(-0.92, 0.34 - 0.30 * i - 0.20), (0.92, 0.34 - 0.30 * i - 0.20), (0.90, 0.50 - 0.30 * i), (-0.90, 0.50 - 0.30 * i)], 0.050 - i * 0.002, 0.004) for i in range(4)]
    k = ombreira(-1, P_[::-1], "p", "placa", 0, None, 0.146, rumo=(0.96, -0.05, 0.10))
    for z in k:
        z.estampa, z.zona2 = (lambda x, m, t: passo(0.55, 0.75, np.sin(x[:, 1] * 105))), "v"
    p += k + _faixa_no_peito("k")
    p += saia(al, 1.86, 1.22, 0.09, 14, 5, 0, 0, vao=0.42, zona="a", estampa=lambda q, n, t: _brasa(q, 1.22, 1.75, 0.4), zona2="g", forro="f") + obi(al, "e", "v", 1.92, 0.16)
    _ = o
    return p + hakama("c", estampa=lambda q, n, t: _brasa(q, 0.28, 0.95, 2.0), zona2="g") + tabi() + luvas("k", False, 0.0, "pano", trama="tiras")


@peca("chapeu-brasa", {"a": ("Faixa", "#c8321c"), "g": ("Chamas", "#ff8a2a"), "k": ("Ponta da chama", "#ffd76a"), "m": ("Placa", "#d9a93f")}, 256, **aperta(2.905, (0.168, 0.194, 9.0), 0.028))
def chapeu_brasa():
    o = volta(0.170, 0.196, 2.905, 0.054, 0.006, tomba=0.006, gordo=0.004)
    al = Alvo(o)
    out = [P(o, "a", trama="tela", dobra=0.4, beira=[(0, 0.004, -0.2)], teto=1100)]
    q, n = al.raio((0, -1.0, 2.912), (0, 1, 0))
    out += [_de(x, "cabeca", "head") for x in [Peca(torno([(0.030, 0), (0.033, 0.006), (0.020, 0.010), (0.001, 0.011)], 6, q, n), "m", "metal", plana=True, teto=100)]]
    c = np.array([0, 0.190, 2.900])
    out.append(P(esfera(c, (0.020, 0.016, 0.020), 12, 8), "a", plana=True, teto=160))
    r = np.random.default_rng(4)
    for i, (s, comp, larg) in enumerate(((1, 0.62, 0.080), (-1, 0.74, 0.090), (0.3, 0.52, 0.066))):  # as pontas são de fogo
        pts = [c, c + [s * 0.040, 0.060, 0.020], c + [s * 0.100, 0.16, -0.06], c + [s * 0.150, 0.25, -comp * 0.55], c + [s * 0.200, 0.30, -comp]]
        x = curva(pts, 30)
        t = np.linspace(0, 1, 30)
        w = larg * (np.sin(t * math.pi * 0.86 + 0.42) ** 0.8) * (1 + 0.16 * np.sin(t * 22 + r.uniform(0, 6))) + 0.002
        g = Corda(pts, "head", f"chama{i}", 5)
        for z, k, h in (("g", 1.0, 0.0), ("k", 0.45, 0.006)):
            out.append(Peca(fita(x + [0, h, h * 0.3], np.broadcast_to([0, 1, 0.25], x.shape), w * k, 0.006), z, "luz", "cabeca", plana=True, grade=g, tom=lambda co, x=x: 1.06 - 0.30 * cKDTree(x).query(co)[1] / 30, teto=260))
    return out


@peca("mao-brasa", {"a": ("Lâmina", "#3a3034"), "g": ("Brasa", "#ff7a2a"), "k": ("Chama", "#ffd76a"), "b": ("Guarda", "#d9a93f"), "c": ("Cordão", "#c8321c"), "d": ("Couro de raia", "#2a1f1f")}, 256, **arma("lamina", pontas=[(0, -0.10, 1.40), (0, 0, -0.22)], fio=[[0.35, 0.02], [1.38, -0.09]]))
def mao_brasa():
    t = np.linspace(0, 1, 18)
    curva_ = lambda k: -0.105 * k**1.7  # noqa: E731
    perfil = [(0.075 + 1.30 * k, curva_(k), 0.027 * (1 - 0.35 * k), 0.021 * (1 - 0.25 * k)) for k in t]
    perfil[-1] = (1.40, curva_(1.0) - 0.022, 0.001, 0.001)
    out = [M(lamina_de(perfil, 0.022), "a", teto=600)]
    # o fio em brasa e rachaduras que correm pela lâmina
    fio_ = np.array([(0, y + a * 0.86, z) for z, y, a, _ in perfil[:-1]])
    out.append(M(tubo(fio_, 0.0062 * np.linspace(1, 0.6, len(fio_)), 6), "g", "luz", teto=300))
    r = np.random.default_rng(3)
    for sx in (1, -1):
        for z in np.linspace(0.20, 1.18, 9):
            k = (z - 0.075) / 1.30
            y0 = curva_(k)
            q = [(sx * 0.0098, y0 + 0.018, z), (sx * 0.0108, y0 + 0.006, z + r.uniform(0.010, 0.030)), (sx * 0.0100, y0 - 0.010, z + r.uniform(0.02, 0.05))]
            out.append(M(tubo(q, 0.0030, 4), "g", "luz", teto=30))
    for i, z in enumerate(np.linspace(0.22, 1.30, 10)):  # línguas de fogo no gume
        k = (z - 0.075) / 1.30
        h = 0.055 * (0.6 + 0.6 * math.sin(i * 2.1) ** 2)
        o = lamina_de([(0, 0, 0.010, 0.010), (h * 0.45, 0.010, 0.013, 0.010), (h * 1.5, 0.030, 0.001, 0.001)], 0.008)
        out.append(M(move(o, pontos(o) + [0, curva_(k) + 0.026, z]), "k" if i % 3 == 0 else "g", "luz", teto=60))
    out += [M(torno([(0.054, 0.052), (0.058, 0.058), (0.058, 0.066), (0.054, 0.072)], 8), "b", teto=200), M(torno([(0.024, 0.070), (0.026, 0.090), (0.020, 0.094)], 14), "b", teto=120)]
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    out.append(M(tubo([(0, 0, -0.205), (0, 0, 0.052)], 0.0205, perfil=np.c_[np.cos(a) * 0.86, np.sin(a) * 1.22]), "d", "couro", teto=120))
    for k in range(9):
        z = -0.190 + k * 0.0275
        for s in (1, -1):
            u = np.linspace(-1.75, 1.75, 9)
            out.append(M(tubo(np.c_[np.sin(u) * 0.0195 * s, np.cos(u) * 0.0265 * (1 if k % 2 else -1), z + u / 1.75 * 0.0135 * s], 0.0052, 5), "c", "pano", teto=70))
    return out + [M(torno([(0.021, -0.222), (0.027, -0.216), (0.027, -0.198), (0.022, -0.192)], 16), "b", teto=120)]


def tambor_(c, n, raio, fundo, zona="p", couro="w", corda="v", parte="costas", pesos="spine01", marca_=None, metal="m"):
    """Tambor de duas peles com cravos."""
    n = np.asarray(n, float) / np.linalg.norm(n)
    c = np.asarray(c, float)
    k = dict(parte=parte, plana=True, pesos=pesos)
    out = [Peca(torno([(raio * 0.90, -fundo / 2), (raio * 1.04, -fundo * 0.22), (raio * 1.04, fundo * 0.22), (raio * 0.90, fundo / 2)], 26, c, n, True), zona, "couro", **k, teto=400)]
    b = para(n)

    def des(q, no, t):
        x, y = (q - c) @ b[:, 0] / raio, (q - c) @ b[:, 1] / raio
        d, a = np.hypot(x, y), np.arctan2(y, x)
        f = np.zeros(len(q))
        for i in range(3):  # três gotas que giram
            r = (a + i * 2 * math.pi / 3 + 2.4 * d) % (2 * math.pi) - 1.1
            f = np.maximum(f, passo(-0.05, 0.05, 0.62 * np.sin(np.clip(d / 0.66, 0, 1) * math.pi) - np.abs(r)))
        return f * (d < 0.66) if marca_ else np.zeros(len(q))

    for s in (1, -1):
        out.append(Peca(torno([(raio * 0.93, 0), (raio * 0.90, 0.006), (0.001, 0.010)], 26, c + n * s * fundo / 2, n * s), couro, "placa", parte, None, 0, estampa=des, zona2=marca_ or couro, pesos=pesos, teto=200, quina=False))
        a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        out.append(Peca(junta([esfera(c + n * s * fundo * 0.36 + (b[:, 0] * math.cos(x) + b[:, 1] * math.sin(x)) * raio * 1.0, raio * 0.050, 6, 5) for x in a]), metal, "metal", **k, teto=700))
    return out


@peca("roupa-tambor", {"a": ("Colete", "#b5241c"), "b": ("Barra", "#f2ead8"), "g": ("Emblema", "#f2ead8"), "f": ("Forro", "#23242c"), "k": ("Ataduras", "#f2ead8"), "e": ("Corda", "#e8cf8a"), "p": ("Tambores", "#7a2a1c"), "w": ("Pele do tambor", "#f6ecd2"), "v": ("Correias", "#3a2417"), "c": ("Calça", "#23242c"), "n": ("Meia", "#f2ead8"), "q": ("Sandália", "#b08a4a"), "m": ("Metal", "#d9a93f")}, cano=0.33, **BARRA(1.55, True), cos=1.88, **SOBRE)
def tambor():
    ondas = lambda q, n, t: np.maximum(_tres_gotas(q, 0, 2.18, 0.105) * (q[:, 1] > 0.03), passo(0.012, 0.009, np.abs(q[:, 2] - 1.80 - 0.018 * np.sin(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 14))))  # noqa: E731
    j, t, m = jaqueta("a", None, 0.080, 1.66, 0.22, 0.040, 0.08, "pano", "tela", abre=lambda z: 0.080 + 0.05 * np.clip((2.45 - z) / 0.7, 0, 1))
    for q in j:
        q.forro, q.beira, q.zona2, q.pesponto = "f", [(0.0, 0.034, 0, 1)], "b", []
    j[0].estampa = ondas
    al, corpo_ = Alvo(t), Alvo()
    p = j
    # peito nu com ataduras na cintura e corda grossa
    q = corpo_pano(0.014, 1.78, 0, 1, 1)
    recorta(q, lambda x: x[:, 2] - 2.06)
    p += por_baixo([Peca(copia(q), "k", trama="tiras", dobra=0.4, teto=1500)], j)
    p += _faixa_no_peito("k")
    ac = Alvo(q, t)
    a = np.linspace(0, 2 * math.pi, 90, endpoint=False)
    x = np.array([ac.raio(np.array([math.sin(k), -math.cos(k), 0]) * 0.9 + [0, 0.02, 1.86], -np.array([math.sin(k), -math.cos(k), 0]))[0] for k in a])
    base = suaviza(x, 4, True)
    fora = np.c_[np.sin(a), -np.cos(a), 0 * a]
    for i in range(3):
        f = i * 2 * math.pi / 3
        p.append(Peca(tubo(base + fora * (0.028 + 0.016 * np.cos(a * 22 + f))[:, None] + np.c_[0 * a, 0 * a, 0.016 * np.sin(a * 22 + f)], 0.0165, 7, volta=True), "e", "pano", plana=True, pesos="root", teto=1400, tom=None))
    no_, n = no_peito_de(ac, 1.86, 0, 0.045)
    p.append(Peca(esfera(no_, (0.045, 0.038, 0.040), 14, 10), "e", "pano", trama="corda", dobra=0, pesos="root", teto=260, quina=False))
    for s in (1, -1):
        c = [no_, no_ + [s * 0.035, -0.012, -0.10], no_ + [s * 0.050, -0.010, -0.26]]
        p.append(Peca(tubo(curva(c, 12), 0.0165, 8), "e", "pano", plana=True, grade=Corda(c, "root", f"corda{s}", 3), teto=160))
        p.append(Peca(torno([(0.018, 0), (0.030, -0.03), (0.034, -0.085), (0.001, -0.088)], 12, no_ + [s * 0.050, -0.010, -0.25]), "e", "pano", plana=True, grade=Corda(c, "root", f"corda{s}", 3), teto=120))
        q = corpo_pano(0.011, 1.7, 2.0, 1, 0)
        recorta(q, lambda x, s=s: np.maximum(1.30 - longe_no_braco(x), -x[:, 0] * s))
        p.append(Peca(q, "k", trama="tiras", dobra=0.3, teto=900))
    # a roda de tambores nas costas
    c = nas_costas_de(al, 2.30, 0, 0.190)[0] + [0, 0, 0.10]
    w = []
    t_ = np.linspace(-2.35, 2.35, 60)
    aro = np.c_[np.sin(t_) * 0.50, 0 * t_, np.cos(t_) * 0.50] + c
    w.append(Peca(tubo(aro, 0.017, 8), "p", "couro", "costas", plana=True, pesos="spine01", teto=600))
    for i, k in enumerate(np.linspace(-1.95, 1.95, 7)):
        w += tambor_(c + np.array([math.sin(k) * 0.50, 0, math.cos(k) * 0.50]), (math.sin(k) * 0.10, -1, 0.0), 0.088, 0.105, marca_="a" if i % 2 == 0 else "f")
    w += [Peca(tubo([c + [s * 0.30, 0, -0.33], nas_costas_de(al, 2.05, s * 0.06, 0.02)[0]], 0.014, 7), "p", "couro", "costas", plana=True, pesos="spine01", teto=60) for s in (1, -1)]
    for x in w:
        x.cobre = False
    _ = corpo_
    h = calca("c", (0.018, 0.060, 0.070, 0.030), 1.60, 1.88, 0.12, "tela")[0]
    cobre_(j[0].obj, h[0].obj, 0.014, 3)  # a barra do colete fica por fora da calça larga
    q = pe(0.012, 0.92, 0, 0)
    recorta(q, lambda x: np.maximum(x[:, 2] - 0.90, 0.32 - x[:, 2]))
    h.append(Peca(q, "k", trama="tiras", parte="pes", dobra=0.3, teto=1500))
    return p + w + h + tabi("n", "q", "v") + luvas("k", False, 0.0, "pano", trama="tiras")


def _tres_gotas(q, x0, z0, r):
    x, y = (q[:, 0] - x0) / r, (q[:, 2] - z0) / r
    d, a = np.hypot(x, y), np.arctan2(y, x)
    f = np.zeros(len(q))
    for i in range(3):
        k = (a + i * 2 * math.pi / 3 + 2.6 * d) % (2 * math.pi) - 1.2
        f = np.maximum(f, passo(-0.06, 0.06, 0.70 * np.sin(np.clip(d / 0.80, 0, 1) * math.pi) - np.abs(k)))
    return np.maximum(f * (d < 0.80), passo(0.055, 0.035, np.abs(d - 0.95)))


@peca("chapeu-tambor", {"a": ("Faixa", "#f2ead8"), "b": ("Vermelho", "#b5241c")}, 256, **aperta(2.910, (0.166, 0.190, 9.0), 0.034))
def chapeu_tambor():
    """Faixa torcida como corda, com o nó erguido de um lado."""
    a = np.linspace(0, 2 * math.pi, 120, endpoint=False)
    p = np.c_[np.sin(a) * 0.186, -0.012 - np.cos(a) * 0.210, 2.910 + 0.010 * np.cos(a)]
    f = np.c_[np.sin(a), -np.cos(a), 0 * a]
    out = []
    for i, z in enumerate("ab"):
        k = a * 11 + i * math.pi
        out.append(P(tubo(p + f * (0.0130 * np.cos(k))[:, None] + np.c_[0 * a, 0 * a, 0.0130 * np.sin(k)], 0.0175, 8, volta=True), z, "pano", plana=True, teto=1700))
    c = np.array([-0.135, -0.150, 2.925])
    out.append(P(esfera(c, (0.032, 0.030, 0.030), 14, 10), "a", plana=True, teto=200))
    for s, d in ((1, (-0.9, -0.35, 0.9)), (-1, (-0.35, -0.85, 1.0))):
        d = np.array(d) / np.linalg.norm(d)
        t = np.linspace(0, 1, 9)
        out.append(P(fita(c + np.outer(t * 0.120, d) + np.outer(0.022 * t**2, [0, 0, -1]), np.broadcast_to(np.cross(d, [0.3, 1, 0.2]), (9, 3)), 0.026 + 0.034 * t, 0.010), "a", plana=True, teto=100))
    return out


def _baqueta(s):
    f = (lambda o, z, c="couro", **k: M(o, z, c, s, **k))
    t = np.linspace(-0.16, 0.50, 20)
    return [f(tubo(np.c_[0 * t, 0 * t, t], 0.0175 * np.interp(t, (-0.16, 0.1, 0.50), (0.9, 1.0, 0.72)), 12), "a", plana=False, trama="madeira", dobra=0, teto=300, quina=False), f(esfera((0, 0, 0.505), (0.021, 0.021, 0.026), 14, 10), "a", teto=200)] + [f(torno([(0.0185, h - 0.010), (0.0205, h), (0.0185, h + 0.010)], 14, abre=True), "b", "pano", teto=100) for h in (-0.075, -0.045, 0.060)] + [f(torno([(0.0170, 0.40), (0.0185, 0.42), (0.0165, 0.44)], 12, abre=True), "g", "luz", teto=80)]


BAQ = {"a": ("Madeira", "#c9925a"), "b": ("Fita", "#b5241c"), "g": ("Aro aceso", "#ffb45a")}


@peca("mao-tambor", BAQ, 128, **arma("leve", pontas=[(0, 0, 0.52), (0, 0, -0.17)], fio=[[0.2, 0.0], [0.50, 0.0]]))
def mao_tambor():
    return _baqueta("R")


@peca("mao-tambor-esq", BAQ, 128, **arma("leve", "L", pontas=[(0, 0, 0.52), (0, 0, -0.17)], fio=[[0.2, 0.0], [0.50, 0.0]]))
def mao_tambor_esq():
    return _baqueta("L")


@peca("roupa-monge", {"a": ("Túnica", "#d9691c"), "b": ("Barra", "#f6d27a"), "h": ("Faixa do corpo", "#8c1f28"), "g": ("Sol", "#ffd23a"), "o": ("Contas", "#6b3a22"), "k": ("Ataduras", "#f2e8d0"), "c": ("Calça", "#f2e0b0"), "f": ("Forro", "#7a2a12"), "m": ("Ouro", "#e8b04a"), "n": ("Meia", "#f2e8d0"), "w": ("Sandália", "#8a6236"), "v": ("Cordas", "#8c1f28")}, cano=0.33, **BARRA(1.62, True), cos=1.88, **SOBRE)
def monge():
    galao = [(0.008, 0.026, 0, 1), (0.034, 0.039, 0, 1)]
    raios_ = lambda q, n, t: passo(-0.03, 0.03, np.sin(np.arctan2(q[:, 0], -(q[:, 1] - 0.02)) * 16) - 0.15 - 3.4 * np.clip(q[:, 2] - 1.10, 0, 1)) * (q[:, 2] < 1.50)  # noqa: E731
    # túnica de um ombro só: o direito fica livre
    o = corpo_pano(0.026, 1.76, 0.30, 1, 2)
    recorta(o, decote(2.44, 2.55, 0.165))
    diag = lambda q: (q[:, 2] - 2.20) - (q[:, 0] + 0.02) * 1.35  # noqa: E731
    recorta(o, lambda q: np.where(q[:, 2] > 1.95, diag(q), -1.0))
    cai(o, 0.07, 20, 0.022)
    divide(o, 1)
    al = Alvo(so_tronco(o), C.objeto())
    p = [Peca(o, "a", trama="tela", beira=galao, zona2="b", forro="f", teto=5000)]
    p += saia(al, 1.86, 1.02, 0.13, 15, 5, 7, 0.022, vao=0.30, zona="a", forro="f", beira=galao, zona2="b", estampa=raios_) + _faixa_no_peito("k")
    # o pano que cruza o peito e cai nas costas
    p += correia(al, (0.45, 1.90), (0.05, 2.36), "h", 0.105, 0.014, classe="pano")[:0]
    p += obi(al, "h", "b", 1.90, 0.150, True)
    # colar de contas enormes
    x = np.linspace(-math.pi, math.pi, 22, endpoint=False)
    Q = []
    for k in x:
        if abs(k) < 2.0:
            Q.append(no_peito_de(al, 2.40 - 0.150 * math.cos(k * 0.75), 0.165 * math.sin(k * 0.80), 0.044)[0])
        else:
            Q.append(np.array([0.135 * math.sin(k), 0.170 + 0.02 * abs(math.cos(k)), 2.50 + 0.03 * abs(math.sin(k))]))
    p.append(Peca(junta([esfera(q, 0.036, 14, 10) for q in Q]), "o", "placa", plana=True, pesos="spine01", teto=99999))
    q = no_peito_de(al, 2.40 - 0.150, 0, 0.050)[0]
    p += [Peca(torno([(0.034, -0.018), (0.040, 0), (0.034, 0.018)], 20, q, (0, -1, 0), True), "m", "metal", plana=True, pesos="spine01", teto=240), Peca(esfera(q, (0.034, 0.020, 0.034), 16, 12), "g", "luz", plana=True, pesos="spine01", teto=300)]
    for s in (1, -1):
        w = corpo_pano(0.011, 1.7, 2.0, 1, 0)
        recorta(w, lambda x, s=s: np.maximum(1.14 - longe_no_braco(x), -x[:, 0] * s))
        p.append(Peca(w, "k", trama="tiras", dobra=0.3, teto=900))
        a, d, _ = eixo_braco("L" if s > 0 else "R")
        for h in (0.215, 0.180):  # pulseiras de ouro
            P_ = [Alvo(w).perto(a - d * h + v) for v in _roda(d, 0.080, 26)]
            p.append(Peca(tubo([y + n * 0.004 for y, n in P_], 0.0120, 8, volta=True), "m", "metal", plana=True, pesos="lowerarm01.L" if s > 0 else "lowerarm01.R", teto=400))
    p += _braceletes(-1, "m", (0.42, 0.52))
    # estágio 2: sóis nos ombros e nas mãos; estágio 3: a roda solar inteira
    c = nas_costas_de(al, 2.30, 0, 0.150)[0] + [0, 0, 0.12]
    p += halo(c, 0.300, "m", 8, 0.110, 0.030, luz_="g", alterna=0.7, fio=0.014)
    dois = []
    for s in (1, -1):
        e, w = ombro(s, 0.146), peso_ombro(s)
        y, n = e.raio(e.projeta(0, 0.40)[0], 0)
        dois += [Peca(z.obj, z.zona, z.classe, "dois", plana=True, pesos=w, teto=9999) for z in halo(y + n * 0.030, 0.046, "m", 10, 0.050, 0.014, rumo=n, fio=0.007, grosso=0.006)] + [Peca(esfera(y + n * 0.026, (0.040, 0.040, 0.022), 16, 10, para(n)), "g", "luz", "dois", plana=True, pesos=w, teto=260)]
        m_, b_, palma = MAO["L" if s > 0 else "R"]
        t = np.linspace(0, 2 * math.pi, 30, endpoint=False)
        dois.append(Peca(tubo(m_ - palma * 0.055 + (np.cos(t)[:, None] * b_[:, 1] + np.sin(t)[:, None] * b_[:, 2]) * 0.075, 0.0055, 6, volta=True), "g", "luz", "dois", plana=True, pesos="wrist.L" if s > 0 else "wrist.R", teto=300))
    tres = [Peca(z.obj, z.zona, z.classe, "tres", plana=True, pesos="spine01", teto=99999) for z in halo(c + [0, 0.030, 0], 0.470, "m", 24, 0.150, 0.026, luz_="g", alterna=0.62, fio=0.016)]
    for i in range(8):
        k = 2 * math.pi * i / 8 + math.pi / 8
        tres.append(Peca(esfera(c + [math.sin(k) * 0.385, 0.030, math.cos(k) * 0.385], (0.030, 0.018, 0.030), 14, 10), "g", "luz", "tres", plana=True, pesos="spine01", teto=220))
    h = calca("c", (0.018, 0.054, 0.062, 0.026), 1.66, 1.88, 0.12, "tela")[0]
    q = pe(0.012, 0.86, 0, 0)
    recorta(q, lambda x: np.maximum(x[:, 2] - 0.84, 0.32 - x[:, 2]))
    h.append(Peca(q, "k", trama="tiras", parte="pes", dobra=0.3, teto=1500))
    return p + dois + tres + h + tabi() + luvas("k", False, 0.0, "pano", trama="tiras")


@peca("chapeu-monge", {"m": ("Aro", "#e8b04a"), "g": ("Sol", "#ffd23a"), "h": ("Fita", "#8c1f28")}, 128, **aperta(2.930, (0.170, 0.192, 9.0), 0.018))
def chapeu_monge():
    out = [P(volta(0.172, 0.193, 2.930, 0.020, 0.008, tomba=0.010), "m", "metal", plana=True, teto=800)]
    c, n = np.array([0, -0.212, 2.962]), np.array([0, -1, 0.15])
    out += [P(x.obj, x.zona, x.classe, plana=True, teto=9999) for x in halo(c, 0.032, "m", 12, 0.045, 0.012, rumo=n, fio=0.006, grosso=0.006)] + [P(esfera(c, (0.029, 0.029, 0.018), 16, 10, para(n / np.linalg.norm(n))), "g", "luz", plana=True, teto=240)]
    for s in (1, -1):
        q = np.array([s * 0.184, 0.010, 2.930])
        out += [P(torno([(0.016, 0), (0.018, 0.006), (0.001, 0.010)], 14, q, (s, 0, 0)), "m", "metal", plana=True, teto=100), corda_de_fita([q + [s * 0.010, 0, 0], q + [s * 0.022, 0.006, -0.10], q + [s * 0.026, 0.004, -0.26], q + [s * 0.024, 0.010, -0.42]], (s, 0, 0), 0.034, f"fita{s}", "h")]
    return out


def _disco_solar(s):
    """Chakram: aro afiado com raios, segurado pela travessa."""
    f = (lambda o, z, c="metal", **k: M(o, z, c, s, **k))
    a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    lin = [np.c_[0 * a + x, np.cos(a) * r, np.sin(a) * r] for r, x in ((0.170, 0.0), (0.180, 0.010), (0.205, 0.006), (0.225, 0.0), (0.205, -0.006), (0.180, -0.010), (0.170, 0.0))]
    out = [f(para_fora(aneis(lin)), "a", teto=1200), f(tubo([(0, 0, -0.172), (0, 0, 0.172)], 0.0165, 10), "c", "couro", teto=140), f(tubo(np.c_[0 * a, np.cos(a) * 0.156, np.sin(a) * 0.156], 0.0052, 6, volta=True), "g", "luz", teto=500)]
    r = [lamina_de([(0, 0, 0.024, 0.024), (0.075, 0, 0.001, 0.001)], 0.014) for _ in range(12)]
    for i, o in enumerate(r):
        b = gira((1, 0, 0), 30 * i)
        move(o, (pontos(o) + [0, 0, 0.212]) @ b.T)
    return out + [f(junta(r), "a", teto=600)]


DISCO = {"a": ("Aro", "#e8b04a"), "g": ("Luz", "#ffd23a"), "c": ("Empunhadura", "#8c1f28")}


@peca("mao-monge", DISCO, 64, **arma("leve", pontas=[(0, 0.28, 0), (0, 0, 0.28), (0, 0, -0.28)], fio=[[0.0, 0.26], [0.26, 0.0]]))
def mao_monge():
    return _disco_solar("R")


@peca("mao-monge-esq", DISCO, 64, **arma("leve", "L", pontas=[(0, 0.28, 0), (0, 0, 0.28), (0, 0, -0.28)], fio=[[0.0, 0.26], [0.26, 0.0]]))
def mao_monge_esq():
    return _disco_solar("L")


if __name__ == "__main__":
    roda(sys.argv[1:])
