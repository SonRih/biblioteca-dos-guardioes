"""Forja: conjuntos de armadura e enfeites que se repetem em muitas roupas."""

from alfaiate import *  # noqa: F403
from fios import faixa_de_pelo, pelagem  # noqa: F401


def quilha(forca=0.018, largo=0.10, meio=0.0):
    return lambda u, v: forca * math.exp(-(((u - meio) / largo) ** 2))


def malha_justa(zona="e", classe="fibra", trama=None, folga=0.010, manga=2.0, pernas=True, z0=1.60, teto=5200, estampa=None, zona2=None, gola=0.06, barra_=1.98):
    """Segunda pele: torso, braços e pernas."""
    o = corpo_pano(folga, z0, manga, 1, 1)
    recorta(o, lambda p: np.minimum(p[:, 2] - 2.52 - gola * 0.5, 0.17 - np.hypot(p[:, 0], p[:, 1] - 0.02)))
    out = [Peca(o, zona, classe, "cima", trama, 0.4, teto=teto, estampa=estampa, zona2=zona2)]
    if pernas:
        q = pernas_pano(folga * 0.9, 1.90, barra_)
        divide(q, 1)
        out.append(Peca(q, zona, classe, "baixo", trama, 0.4, teto=teto - 1000, estampa=estampa, zona2=zona2))
    return out


def peitoral(zona="a", fio_zona="b", classe="metal", fio=0.008, forma="nobre", off=0.036, costas=True, abdome=3, zona_ab=None, **k):
    formas = {
        "nobre": [(0, 2.440), (0.42, 2.470), (0.80, 2.505), (1.02, 2.460), (1.16, 2.36), (1.30, 2.24), (1.42, 2.12), (1.10, 2.04), (0.55, 1.995), (0, 1.955)],
        "curto": [(0, 2.420), (0.42, 2.455), (0.80, 2.500), (1.05, 2.440), (1.18, 2.32), (1.34, 2.20), (1.10, 2.13), (0.50, 2.095), (0, 2.060)],
        "bico": [(0, 2.400), (0.30, 2.440), (0.62, 2.505), (0.98, 2.490), (1.14, 2.36), (1.34, 2.20), (0.98, 2.16), (0.52, 2.08), (0.16, 1.96), (0, 1.900)],
        "redondo": [(0, 2.445), (0.60, 2.475), (0.98, 2.450), (1.14, 2.35), (1.40, 2.18), (1.44, 2.02), (0.80, 1.945), (0, 1.930)],
    }
    seio = lambda u, v: 0.016 * math.exp(-(((abs(u) - 0.42) / 0.26) ** 2)) * float(np.clip((v - 2.10) / 0.12, 0, 1)) + 0.014 * math.exp(-((u / 0.09) ** 2))  # noqa: E731
    out = tronco(espelho(formas[forma]), zona, classe, fio=fio, fio_zona=fio_zona, off=off, bojo=0.018, esp=0.020, passo=0.017, crista=seio, teto=2600, **k)
    if costas:
        out += tronco(espelho([(0, 2.50), (0.55, 2.52), (0.95, 2.44), (1.36, 2.22), (1.48, 2.04), (0.80, 1.96), (0, 1.92)]), zona, classe, True, fio, fio_zona, off, bojo=0.012, esp=0.018, passo=0.019, crista=quilha(0.010, 0.14), teto=1800, **k)
    for i in range(abdome):
        z = 1.965 - i * 0.062
        out += tronco(espelho([(0, z + 0.020), (0.70, z + 0.045), (1.46, z + 0.058), (1.50, z - 0.010), (0.72, z - 0.030), (0, z - 0.056)]), zona_ab or zona, classe, fio=fio * 0.55, fio_zona=fio_zona, off=off - 0.010 - i * 0.002, bojo=0.008, esp=0.013, passo=0.018, teto=700, **k)
    return out


def gorjal(zona="a", fio_zona="b", classe="metal", raio=0.128, z=2.50, alto=0.085, fio=0.006):
    """Gola de placa em volta do pescoço."""
    a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    cai_ = -0.050 * np.cos(a)
    linhas = []
    for t, r in ((-0.35, 1.36), (-0.15, 1.22), (0.1, 1.06), (0.55, 1.0), (1.0, 1.05)):
        linhas.append(np.c_[np.sin(a) * raio * r, 0.022 - np.cos(a) * raio * r * 0.96, z + alto * t + cai_ * (1 - 0.4 * max(t, 0))])
    o = virada(aneis(linhas))
    espessa(o, 0.010, -1)
    out = [Peca(o, zona, classe, trama={"metal": "escova", "placa": "risco"}.get(classe, "couro"), dobra=0.4, pesos="spine01", teto=1200, contorno=[linhas[-1]])]
    if fio:
        out.append(Peca(tubo(linhas[-1], fio, 6, volta=True), fio_zona, "metal", plana=True, pesos="spine01", teto=600))
    return out


#: camadas de ombreira, de baixo para cima: (contorno, afastamento, bojo)
OMBROS = {
    "lisa": [([(-0.82, -0.95), (0.82, -0.95), (0.98, -0.30), (0, -0.05), (-0.98, -0.30)], 0.012, 0.012), ([(-0.95, -0.42), (0.95, -0.42), (1.02, 0.15), (0, 0.35), (-1.02, 0.15)], 0.022, 0.014), ([(-0.98, 0.02), (0.98, 0.02), (0.92, 0.55), (0.45, 0.92), (-0.45, 0.92), (-0.92, 0.55)], 0.034, 0.020)],
    "bico": [([(-0.70, -0.90), (0, -1.25), (0.70, -0.90), (0.95, -0.25), (0, 0.0), (-0.95, -0.25)], 0.012, 0.012), ([(-0.86, -0.40), (0, -0.72), (0.86, -0.40), (1.02, 0.18), (0, 0.42), (-1.02, 0.18)], 0.026, 0.014), ([(-0.95, 0.05), (0, -0.22), (0.95, 0.05), (0.92, 0.55), (0.45, 0.98), (-0.45, 0.98), (-0.92, 0.55)], 0.040, 0.022)],
    "grande": [([(-0.95, -1.05), (0.95, -1.05), (1.15, -0.30), (0, 0.0), (-1.15, -0.30)], 0.020, 0.016), ([(-1.10, -0.50), (1.10, -0.50), (1.22, 0.15), (0, 0.40), (-1.22, 0.15)], 0.038, 0.018), ([(-1.12, -0.05), (1.12, -0.05), (1.12, 0.50), (0.60, 1.05), (-0.60, 1.05), (-1.12, 0.50)], 0.056, 0.028)],
    "uma": [([(-0.90, -0.70), (0, -0.95), (0.90, -0.70), (1.05, 0.10), (0.70, 0.75), (0, 0.98), (-0.70, 0.75), (-1.05, 0.10)], 0.026, 0.026)],
}


def braco_de_placa(s, zona="a", fio_zona="b", classe="metal", fio=0.005, cotovelo=True, alto=True, crista=0.012):
    out = []
    if alto:
        out += membro("braco", s, espelho([(0, 0.42), (1.05, 0.44), (1.45, 0.52), (1.35, 0.78), (0, 0.84)]), zona, classe, fio=fio, fio_zona=fio_zona, bojo=0.010, passo=0.015, off=0.024)
    if cotovelo:
        out += cotoveleira(s, BICO, zona, classe, 0.064, fio, fio_zona, bojo=0.016)
    out += membro("antebraco", s, espelho([(0, 0.10), (0.75, 0.16), (1.40, 0.24), (1.55, 0.36), (1.35, 0.86), (0, 0.93)]), zona, classe, fio=fio, fio_zona=fio_zona, bojo=0.012, passo=0.015, off=0.024, crista=quilha(crista, 0.20))
    return out


def perna_de_placa(s, zona="a", fio_zona="b", classe="metal", fio=0.006, coxa=True, joelho=BICO, crista=0.020):
    out = []
    if coxa:
        out += membro("coxa", s, espelho([(0, 0.34), (0.75, 0.38), (1.35, 0.48), (1.20, 0.78), (0, 0.84)]), zona, classe, giro=0.12, fio=fio, fio_zona=fio_zona, bojo=0.014, passo=0.018, off=0.040)
    out += joelheira(s, joelho, zona, classe, 0.100, fio, fio_zona, bojo=0.020)
    out += membro("canela", s, espelho([(0, 0.10), (0.80, 0.15), (1.50, 0.26), (1.45, 0.60), (1.05, 0.86), (0, 0.92)]), zona, classe, fio=fio, fio_zona=fio_zona, bojo=0.014, passo=0.017, off=0.034, crista=quilha(crista, 0.18), parte="pes")
    return out


def bota_de_placa(zona="a", fio_zona="b", couro="d", sola_="s", classe="metal", cano=0.80, fio=0.005, bico=0.045, laminas=4):
    """Escarpe: cada lâmina do pé é uma chapa que cobre a seguinte, do tornozelo à ponta, sobre um cano de couro."""
    alto, passo_ = 0.33, 0.048
    out = bota(couro, sola_, cano, 0.014, 0.015, salto=0.015, costura=False, sobra=0.0, dobra=0.3)[:1]
    recorta(out[0].obj, lambda p: alto - 0.06 - p[:, 2])
    o = pe(0.017, alto, bico, 0.05)
    recorta(o, lambda p: p[:, 2] - alto + 0.05 * np.clip(p[:, 1] / 0.10, -1, 1))
    divide(o, 1)
    alisa(o, 3)
    trama_ = {"metal": "escova", "placa": "risco"}.get(classe)
    onde = lambda p: (-p[:, 1] + 0.42 * (p[:, 2] - 0.10) + 0.010) / passo_  # noqa: E731
    out += _solas(o, sola_, 0.012, 0, [(0.0, SOLO + 0.010, 0.003, sola_)])
    for k in range(-1, laminas + 1):
        q = copia(o)
        de, ate = (k - 0.35 if k >= 0 else -99), (k + 1.0 if k < laminas else 99)
        recorta(q, lambda p: np.maximum(onde(p) - ate, de - onde(p)))  # noqa: B023
        co, no = pontos(q), normais(q)
        sobe = np.clip((onde(co) - ate + 1.35) / 1.35, 0, 1) ** 1.6 if k < laminas else np.zeros(len(co))
        meio = np.exp(-(((np.abs(co[:, 0]) - 0.158) / 0.020) ** 2)) * passo(0.09, 0.15, co[:, 2]) * (co[:, 1] < 0.02)  # a quina do peito do pé
        move(q, co + no * (0.0010 + 0.0125 * sobe + 0.0060 * meio)[:, None])
        fora = [x for x in beiras(q) if len(x) > 8]
        espessa(q, 0.006, -1)
        out.append(Peca(q, zona, classe, "pes", trama_, 0.2, beira=[(0, 0.004, 0.22)], teto=1100, sombra=0.25))
        if fio_zona and k in (-1, laminas - 1):
            frente = [x[(np.abs(onde(x) - ate) < 0.12)] for x in fora]
            for x in frente:
                if len(x) > 5:
                    lado = 1 if x[:, 0].mean() > 0 else -1
                    x = x[np.argsort(np.arctan2(x[:, 0] - lado * 0.158, x[:, 2] - 0.03))]
                    out.append(Peca(tubo(suaviza(refaz(x, 30), 4), fio * 0.62, 6), fio_zona, "metal", "pes", plana=True, pesos="foot.L" if lado > 0 else "foot.R", teto=260))
    if fio_zona:
        for q in [x for x in beiras(o) if x[:, 2].mean() > 0.2]:
            out.append(Peca(tubo(suaviza(refaz(np.r_[q, q[:1]], 40)[:-1], 3, True), fio * 1.3, 6, volta=True), fio_zona, "metal", "pes", plana=True, pesos="lowerleg02.L" if q[:, 0].mean() > 0 else "lowerleg02.R", teto=500))
    return out


def saiote(alvo, zona="a", fio_zona="b", classe="metal", n=7, z=1.84, comp=0.26, vao=0.0, fio=0.005, camadas=1, ponta=0.03, parte="cima", abre=0.05, larg=0.95, nome="saiote", trama="_", tom=None):
    """Tiras de placa penduradas na cintura, com o balanço de uma saia."""
    base = saia(alvo, z, z - comp - ponta - 0.02, abre, 11, 3, 0, 0, topo=0.014, sobra=0.0, simula_=False, nome=nome, rigidez=0.05, solta=0.30)[0]
    al, out = Alvo(base.obj), []
    for c in range(camadas):
        for i in range(n):
            a = vao + (2 * math.pi - 2 * vao) * (i + 0.5) / n + (math.pi / n if c else 0)
            w = (2 * math.pi - 2 * vao) / n * 0.5 * larg
            cast = lambda u, v, a=a: (np.array([math.sin(a + u) * 0.46, 0.02 - math.cos(a + u) * 0.46, v]), -np.array([math.sin(a + u), -math.cos(a + u), 0]))  # noqa: E731
            top = z - c * comp * 0.45
            p = placa(al, cast, [(-w * 0.86, top), (w * 0.86, top), (w, top - comp * 0.75), (w * 0.6, top - comp), (0, top - comp - ponta), (-w * 0.6, top - comp), (-w, top - comp * 0.75)], 0.012 + (camadas - 1 - c) * 0.012, 0.012, 0.006, borda=fio, escala=(0.24, 1), passo=0.018, alisa_=2)
            t = {"metal": "escova", "placa": "risco", "couro": "couro", "pano": "tela"}.get(classe) if trama == "_" else trama
            out.append(Peca(p[0], zona, classe, parte, t, 0.5, grade=base.grade, teto=420))
            if len(p) > 1:
                out.append(Peca(p[1], fio_zona, "metal", parte, plana=True, grade=base.grade, teto=360))
    bpy.data.objects.remove(base.obj)
    return out


def tabardo(alvo, z0=1.84, z1=0.85, larg=0.42, zona="c", costas=True, beira=None, zona2="b", estampa=None, forro=None, nome="tabardo", bico=0.10, trama="tela", parte="cima"):
    """Pano na frente (e atrás) que cai do cinto."""
    out = []
    for i, g in enumerate((0, math.pi) if costas else (0,)):
        corte = lambda a, t, g=g: 1 - bico * np.abs((a - math.pi) / larg) ** 1.2  # noqa: E731
        out += saia(alvo, z0, z1, 0.05, 4, 6, 2, 0.010, vao=math.pi - larg, giro=g + math.pi, zona=zona, forro=forro, trama=trama, topo=0.012, nome=f"{nome}{i}", corte=corte, beira=beira or [(0.012, 0.026, 0, 1)], zona2=zona2, estampa=estampa if i == 0 else None, teto=1600, parte=parte, rigidez=0.03)
    return out


def sino(o, abre=0.12, de=1.15, cai_=0.10):
    """A manga abre até a boca, como a de um manto."""
    co = pontos(o)
    t = longe_no_braco(co)
    for lado, s in (("L", 1), ("R", -1)):
        m = (t > de) & (co[:, 0] * s > 0.2)
        a, d, _ = eixo_braco(lado)
        q = co[m] - a
        ax = q @ d
        r = q - np.outer(ax, d)
        n = np.linalg.norm(r, axis=1, keepdims=True)
        k = np.clip((t[m] - de) / (2 - de), 0, 1)[:, None]
        baixo = np.array([0, 0, -1.0]) - d * (np.array([0, 0, -1.0]) @ d)
        baixo /= np.linalg.norm(baixo)
        peso = np.clip((r / (n + 1e-9)) @ baixo, 0, 1)[:, None]
        co[m] = a + np.outer(ax, d) + r * (1 + k * abre / 0.08 * 0.45) + baixo * (k**1.3 * (cai_ + abre) * (0.25 + 0.75 * peso))
    return move(o, co)


# ---------------------------------------------------------------- miúdos em série: penas, folhas, escamas, espinhos
def lamina(comp, larg, n=6, curva_=0.25, cava=0.25, ponta=0.0, cheio=0.45, eixo=0.006):
    """Uma folha ou pena: cresce em +Z, olha para +Y. Devolve pontos, faces e o tom de cada ponto."""
    t = np.linspace(0, 1, n + 1)
    w = larg * np.sin(np.clip(t ** (0.75 if cheio < 0.5 else 1.3) * math.pi, 0, math.pi)) ** 0.7 * 0.5
    w = np.maximum(w, larg * 0.5 * np.interp(t, (0, 0.05, 0.9, 1), (0.25, 0.35, 0.10, ponta)))
    v, tom = [], []
    for a, b in zip(t, w):
        y = curva_ * comp * a * a
        v += [(-b, y - cava * b, a * comp), (0, y + eixo, a * comp), (b, y - cava * b, a * comp)]
        tom += [0.72 + 0.42 * a, 0.60 + 0.45 * a, 0.72 + 0.42 * a]
    f = [(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3) for i in range(n) for k in (0, 1)]
    return np.array(v), f, np.array(tom)


def serie(pts, nor, rumo, comp, larg, zona, classe="pano", parte="cima", levanta=0.35, pesos=None, semente=4, varia=0.12, forma=None, grade=None, treme=0.10, teto=99999, sombra=0.45):
    """Espalha lâminas (penas, folhas, escamas) pela superfície. `rumo`: para onde crescem."""
    r = np.random.default_rng(semente)
    pts, nor = np.asarray(pts, float), np.asarray(nor, float)
    rumo = np.broadcast_to(np.asarray(rumo, float), pts.shape)
    comp, larg = np.broadcast_to(np.asarray(comp, float), (len(pts),)), np.broadcast_to(np.asarray(larg, float), (len(pts),))
    V, F, T, n = [], [], [], 0
    for p, m, d, c, w in zip(pts, nor, rumo, comp, larg):
        k = r.uniform(1 - varia, 1 + varia)
        v, f, t = lamina(c * k, w * k, **(forma or {}))
        d = d - m * (d @ m)
        d = d / (np.linalg.norm(d) + 1e-9) + r.normal(0, treme, 3)
        z = d * math.cos(levanta) + m * math.sin(levanta)
        z /= np.linalg.norm(z)
        x = np.cross(m, z)
        x /= np.linalg.norm(x) + 1e-9
        b = np.stack([x, np.cross(z, x), z], 1)
        V.append(v @ b.T + p + m * 0.004)
        F += [tuple(i + n for i in q) for q in f]
        T.append(t * r.uniform(0.86, 1.10))
        n += len(v)
    o = objeto(np.concatenate(V), F, "serie")
    return Peca(o, zona, classe, parte, plana=True, tom=np.clip(np.concatenate(T), 0.1, 1.2), pesos=pesos, grade=grade, teto=teto, sombra=sombra)


def espinhos(pts, nor, comp=0.06, raio=0.016, zona="b", classe="metal", parte="cima", pesos=None, torce=0.25, lados_=8):
    out = []
    comp = np.broadcast_to(np.asarray(comp, float), (len(pts),))
    for p, m, c in zip(np.asarray(pts, float), np.asarray(nor, float), comp):
        m = m / np.linalg.norm(m)
        lado = np.cross(m, [0, 0, 1.0]) if abs(m[2]) < 0.9 else np.array([1.0, 0, 0])
        t = np.linspace(0, 1, 6)
        cam = p - m * 0.006 + np.outer(t * c, m) + np.outer(t**2 * c * torce, [0, 0, 1.0]) + np.outer(t * 0, lado)
        out.append(tubo(cam, raio * (1 - t) ** 0.8 + 0.0008, lados_))
    return [Peca(junta(out), zona, classe, parte, plana=True, pesos=pesos)] if out else []


def pontos_em_volta(alvo, z, n, a0=0.0, a1=2 * math.pi, desce=0.0):
    """Pontos e normais numa volta do tronco."""
    P, N = [], []
    for a in np.linspace(a0, a1, n, endpoint=abs(a1 - a0 - 2 * math.pi) > 1e-6):
        w = np.array([math.sin(a), -math.cos(a), 0])
        q, m = alvo.raio(w * rente(z) + [0, 0.02, z + desce * math.cos(a)], -w, 0.6)
        if q is not None:
            P.append(q)
            N.append(m if m @ w > 0 else -m)
    return np.array(P), np.array(N)


def nos_ombros(alvo, raios=(0.13, 0.18, 0.23), n=(22, 28, 32), a0=0.0, a1=2 * math.pi):
    """Fileiras em volta do pescoço, por cima dos ombros: para gola de pelo, folhas e penas."""
    P, N, F = [], [], []
    for k, (r, m) in enumerate(zip(raios, n)):
        for a in np.linspace(a0, a1, m, endpoint=False) + k * 0.1:
            c = np.array([math.sin(a) * r * 1.25, 0.025 - math.cos(a) * r * 0.85, 3.0])
            q, no = alvo.raio(c, (0, 0, -1), 1.2)
            if q is None or q[2] < 2.05:
                w = np.array([math.sin(a), -math.cos(a), 0])
                q, no = alvo.raio(w * 0.8 + [0, 0.02, 2.44 - k * 0.05], -w, 1.0)
                if q is None:
                    continue
            P.append(q)
            N.append(no if no[2] > -0.2 else -no)
            F.append((math.sin(a), -math.cos(a), k))
    P, N, F = np.array(P), np.array(N), np.array(F)
    fora = np.c_[F[:, 0], F[:, 1], -0.35 - 0.3 * F[:, 2]]
    return P, N, fora


def medalhao(alvo, x, z, raio=0.045, zona="b", gema_="g", parte="cima", frente=True, pesos=None):
    p, n = alvo.raio(*plano(x, z, frente)(0, 0))
    if p is None:
        return []
    o = torno([(raio * 0.30, 0.016), (raio * 0.62, 0.014), (raio * 0.70, 0.008), (raio * 0.90, 0.010), (raio, 0.006), (raio, 0)], 24)
    move(o, pontos(o) @ para(n).T + p + n * 0.004)
    return [Peca(o, zona, "metal", parte, plana=True, pesos=pesos)] + (gema(p + n * 0.012, n, raio * 0.42, gema_, zona, parte, pesos=pesos) if gema_ else [])


def corrente(pts, zona="m", elo=0.016, fio=0.0035, parte="cima", pesos=None):
    """Elos de verdade ao longo do caminho."""
    p = np.asarray(pts, float)
    comp = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
    n = max(int(comp / (elo * 1.35)), 2)
    p = refaz(p, n + 1)
    out = []
    a = np.linspace(0, 2 * math.pi, 10, endpoint=False)
    for i in range(n):
        c, d = (p[i] + p[i + 1]) / 2, p[i + 1] - p[i]
        b = para(d, (0, 1, 0))
        lado = b[:, 0] if i % 2 else b[:, 1]
        out.append(tubo(c + np.cos(a)[:, None] * b[:, 2] * elo + np.sin(a)[:, None] * lado * elo * 0.62, fio, 5, volta=True))
    return [Peca(junta(out), zona, "metal", parte, plana=True, pesos=pesos)]


def laco(alvo, x, z, zona="c", tam=0.05, parte="cima", pesos=None, pontas=0.16, classe="pano", frente=True):
    """Nó de faixa com duas pontas."""
    p, n = alvo.raio(*plano(x, z, frente)(0, 0))
    if p is None:
        return []
    b = para(n)
    out = [esfera(p + n * 0.020, (tam * 0.42, tam * 0.34, tam * 0.42), 12, 8, b)]
    for s in (1, -1):
        t = np.linspace(0, 1, 8)
        cam = p + n * (0.014 + 0.010 * np.sin(t * math.pi))[:, None] + b[:, 0] * (s * (0.010 + tam * 0.55 * t))[:, None] + np.array([0, 0, -1.0]) * (pontas * (1 + 0.15 * s) * t**1.1)[:, None]
        out.append(fita(cam, np.broadcast_to(n, cam.shape), tam * (0.55 + 0.35 * t), 0.008))
    return [Peca(junta(out), zona, classe, parte, plana=True, pesos=pesos or "root")]


__all__ = [n for n in dir() if not n.startswith("__")]
