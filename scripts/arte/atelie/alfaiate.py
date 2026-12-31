"""Alfaiate: roupas inteiras a partir das peças de costura e armaria. Tudo devolve listas de `Peca`."""

from armaria import *  # noqa: F403


# ---------------------------------------------------------------- golas e capuz
def _boca_do_pescoco(o):
    """A beira do decote. Num casaco aberto ela é só um trecho da beira que desce pela frente e dá a volta na barra."""
    perto = lambda q: q[(q[:, 2] > 2.38) & (np.hypot(q[:, 0], q[:, 1] - 0.02) < 0.192)]  # noqa: E731
    q = max(beiras(o), key=lambda q: len(perto(q)))
    p = perto(q)
    if len(p) == len(q) or len(p) < 12:
        return q
    return p[np.argsort(np.arctan2(p[:, 0], p[:, 1] - 0.02))]


def gola_careca(o, zona="b", alto=0.028, trama="malha", aperta=0.93, gordo=0.006):
    return [Peca(canelado(_boca_do_pescoco(o), (0, -0.25, 1), alto, aperta, gordo, 64, 4), zona, "pano", "cima", trama, 0.3, teto=700)]


def gola_alta(o, zona="b", alto=0.10, trama="malha", aperta=0.80):
    return [Peca(canelado(_boca_do_pescoco(o), (0, -0.12, 1), alto, aperta, 0.010, 64, 7), zona, "pano", "cima", trama, 0.4, teto=1100)]


def capuz(o, zona="a", forro="b", cheio=1.0):
    """Capuz caído nas costas, com a beira grossa em volta do pescoço."""
    p = anel(_boca_do_pescoco(o), 72)
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    c = p.mean(0)
    fora = p - c
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    b = passo(-0.75, 0.75, -np.cos(a)) * cheio  # 0 na frente, 1 atrás
    U = np.array([0, 0, 1.0])
    f = lambda sai, sobe, fs=0.0, ss=0.0: p + fora * (sai * b + fs)[:, None] + U * (sobe * b + ss)[:, None]  # noqa: E731
    linhas = [f(0, 0), f(-0.02, 0.05, -0.012, 0.030), f(0.01, 0.11, -0.004, 0.056), f(0.06, 0.13, 0.016, 0.060), f(0.12, 0.085, 0.032, 0.042), f(0.165, 0.0, 0.038, 0.014), f(0.165, -0.10, 0.036, -0.012), f(0.115, -0.185, 0.026, -0.026), f(0.050, -0.20, 0.010, -0.020)]
    q = virada(aneis(linhas), c - [0, -0.05, 0.10])
    cai(q, 0.05, 14, 0.012, peso=0.4)
    divide(q, 1)
    linha = linha_em_volta(q, lambda x: np.where(x[:, 1] > 0.10, x[:, 0], 1.0))
    dentro, fora_ = reparte(q, lambda x: np.linalg.norm((x - c)[:, :2], axis=1) - 0.105 - 0.095 * np.clip((x[:, 1] + 0.02) / 0.18, 0, 1))
    return [Peca(fora_, zona, "pano", "cima", None, 1.0, costuras=[(linha, 0.0018, -0.28, 0)], teto=2600), Peca(dentro, forro, "pano", "cima", None, 0.8, teto=1500)]


def cordoes(alvo, zona="k", metal="m", x=0.050, z=2.445, comp=0.20):
    out = []
    for s in (1, -1):
        p = []
        for t in np.linspace(0, 1, 12):
            q, n = alvo.raio((s * (x + 0.012 * math.sin(t * 5)), -1.0, z - comp * t * (1 if s > 0 else 0.92)), (0, 1, 0))
            if q is not None:
                p.append(q + n * 0.011)
        if len(p) < 5:
            continue
        p = np.array(p)
        out.append(Peca(tubo(p, 0.0060, 7), zona, "pano", plana=True, teto=300))
        d = (p[-1] - p[-2]) / np.linalg.norm(p[-1] - p[-2])
        out.append(Peca(tubo([p[-1] - d * 0.004, p[-1] + d * 0.026], 0.0078, 8), metal, "metal", plana=True, teto=80))
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        q, n = alvo.raio((s * x, -1.0, z + 0.004), (0, 1, 0))
        b = para(n)
        out.append(Peca(tubo(q + n * 0.004 + (np.cos(a)[:, None] * b[:, 0] + np.sin(a)[:, None] * b[:, 1]) * 0.010, 0.0030, 5, volta=True), metal, "metal", plana=True, teto=140))
    return out


def colarinho(o, zona="a", abre=0.030, alto=0.034, ponta=0.070, folha_=0.050, parte="cima"):
    """Colarinho de camisa: pé de gola e as duas folhas viradas."""
    p = anel(_boca_do_pescoco(o), 64)
    c = p.mean(0)
    a = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    k = (np.abs(p[:, 0]) > abre) | (p[:, 1] > c[1])
    ids = np.where(k)[0]
    p, a = p[ids], a[ids]
    fora = p - c
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    U = np.array([0, 0, 1.0])
    f = np.clip((np.cos(a) - 0.55) / 0.45, 0, 1)[:, None]  # 1 na ponta da frente
    linhas = [p - fora * 0.004, p - fora * 0.012 + U * alto, p - fora * 0.004 + U * (alto + 0.010), p + fora * 0.010 + U * (alto * 0.8), p + fora * (0.022 + 0.010 * f) + U * (alto * 0.8 - folha_ * 0.62), p + fora * (0.028 + 0.012 * f) - U * (folha_ * 0.55 + (ponta - 0.03) * f) + np.array([0, -0.010, 0]) * f + np.sign(p[:, :1]) * [1, 0, 0] * f * 0.018]
    q = folha_de(linhas)
    divide(q, 1)
    virada(q, c)
    return [Peca(q, zona, "pano", parte, "tela", 0.2, pesponto=[(0.008, 0.010)], teto=1300)]


def gola_pe(o, zona="a", alto=0.075, abre=0.045, inclina=0.012, classe="pano", parte="cima", beira=None):
    """Gola em pé, aberta na frente (farda, jaqueta, manto)."""
    p = anel(_boca_do_pescoco(o), 72)
    c = p.mean(0)
    k = (np.abs(p[:, 0]) > abre) | (p[:, 1] > c[1])
    p = p[k]
    fora = p - c
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    U = np.array([0, 0, 1.0])
    linhas = [p + fora * inclina * t * 2 + U * alto * t for t in np.linspace(-0.08, 1, 6)]
    q = folha_de(linhas)
    virada(q, c)
    espessa(q, 0.012, -1)
    divide(q, 1)
    return [Peca(q, zona, classe, parte, "couro" if classe == "couro" else "tela", 0.2, teto=1300, contorno=[linhas[-1]], beira=beira or [], pesponto=[(0.010, 0.012)])]


def lapela(alvo, zona="a", largo=0.105, desce=2.02, abre=0.035, z=2.44, bico=True, classe="pano", parte="cima", pico=0.0):
    """Gola de paletó: as duas folhas no peito e a volta atrás do pescoço."""
    out = []
    for s in (1, -1):
        c = [(s * 0.092, z + 0.055), (s * (largo + 0.055), z - 0.020), (s * (largo + 0.020), z - 0.050), (s * (largo + 0.050), z - 0.075 + pico), (s * (largo * 0.72 + abre * 0.5), z - 0.20), (s * abre, desce), (s * (abre - 0.012), desce + 0.02), (s * 0.055, z - 0.10)]
        p = placa(alvo, plano(0, 0), c if s > 0 else c[::-1], 0.012, 0.010, 0.004, passo=0.014, alisa_=5)
        if p:
            out.append(Peca(p[0], zona, classe, parte, "tela" if classe == "pano" else "couro", 0.3, pesponto=[(0.008, 0.010)], teto=700))
    return out


def gola_paleto(o, zona="a", alto=0.045, parte="cima", classe="pano"):
    p = anel(_boca_do_pescoco(o), 72)
    c = p.mean(0)
    p = p[p[:, 1] > c[1] - 0.075]
    p = p[np.argsort(np.arctan2(p[:, 0], p[:, 1] - c[1]))]
    fora = p - c
    fora[:, 2] = 0
    fora /= np.linalg.norm(fora, axis=1, keepdims=True)
    U = np.array([0, 0, 1.0])
    q = folha_de([p - fora * 0.004, p - fora * 0.004 + U * alto * 0.8, p + fora * 0.008 + U * alto, p + fora * 0.030 + U * alto * 0.2, p + fora * 0.040 - U * alto * 0.55])
    divide(q, 1)
    virada(q, c)
    return [Peca(q, zona, classe, parte, "tela" if classe == "pano" else "couro", 0.2, pesponto=[(0.008, 0.010)], teto=800)]


# ---------------------------------------------------------------- tronco
def cava_de(folga=0.0):
    """A divisa entre tronco (negativo) e manga. Abaixo da axila, a aba que abre no quadril continua sendo tronco."""
    x = abs(J["upperarm01.L"][0]) + folga
    return lambda p: np.where((p[:, 2] < 2.08) & (np.abs(p[:, 0]) < 0.42), -1.0, np.abs(p[:, 0]) - x - 0.10 * np.clip(2.42 - p[:, 2], -0.05, 0.16))


def camisa(zona="a", mangas=None, manga=0.62, barra_=1.66, folga=0.026, sobra=0.075, gola=(2.475, 2.555), v=0.0, trama="tela", dentro=False, classe="pano", estampa=None, zona2=None, pesponto=True, dobra=1.0, risca=0.0, quadros=22, costura=True, raio=0.17):
    """Tronco com ou sem mangas. `mangas`: zona própria para elas. Devolve (peças, o pano do tronco)."""
    o = corpo_pano(folga, barra_, manga)
    recorta(o, decote(gola[0], gola[1], raio, v))
    cai(o, sobra, quadros, 0.022)
    if not dentro and barra_ < 1.80 and folga > 0.018:
        solta_barra(o)
    divide(o, 1)
    alvo = so_tronco(o)
    cava = cava_de(0.004)
    ponto = [(0.020, 0.013)] if pesponto else []
    k = dict(classe=classe, trama=trama, dobra=dobra, pesponto=ponto, estampa=estampa, zona2=zona2, risca=risca)
    if mangas and manga > 0:
        tronco_, m = reparte(o, cava)
        out = [Peca(tronco_, zona, teto=5200, beira=[(0, 0.003, -0.18)], **k), Peca(m, mangas, teto=4200, **(k | {"estampa": None, "zona2": None}))]
    else:
        linhas = linha_em_volta(o, cava) if costura and manga > 0 else []
        lado_ = linha_em_volta(o, lambda p: np.where(np.abs(p[:, 0]) > 0.12, p[:, 1] - 0.012, 1.0)) if costura else []
        out = [Peca(o, zona, teto=8000, costuras=[(linhas, 0.0016, -0.26, 0), (lado_, 0.0012, -0.16, 0)], **k)]
    return out, alvo


def fecha_com(alvo, zs, zona="m", x=0.0, raio=0.012, parte="cima", classe="placa"):
    """Uma fileira de botões."""
    out = []
    for z in zs:
        p, n = alvo.raio((x, -1.2, z), (0, 1, 0))
        if p is not None:
            out.append(botao(p + n * 0.003, n, raio))
    return [Peca(junta(out), zona, classe, parte, plana=True, teto=1600)] if out else []


def carcela(alvo, z0, z1, zona="a", larg=0.040, x=0.0, classe="pano", parte="cima", off=0.004):
    """A tira onde ficam os botões."""
    p = placa(alvo, plano(x, 0), [(-larg / 2, z0), (larg / 2, z0), (larg / 2, z1), (-larg / 2, z1)], off, 0.005, passo=0.018, alisa_=3)
    return [Peca(p[0], zona, classe, parte, "tela", 0, pesponto=[(0.006, 0.010)], teto=500)] if p else []


def punhos(o_mangas, zona="b", alto=0.055, aperta=0.90, gordo=0.012, trama="malha", classe="pano"):
    """Punho nas duas mangas compridas."""
    out = []
    for q in beiras(o_mangas):
        m = q.mean(0)
        if abs(m[0]) < 0.35:
            continue
        s = "L" if m[0] > 0 else "R"
        out.append(Peca(canelado(q, J[f"wrist.{s}"] - J[f"lowerarm01.{s}"], alto, aperta, gordo, 48, 5), zona, classe, "cima", trama, 0.3, teto=700))
    return out


def barra_canelada(o, zona="b", alto=0.075, aperta=0.96, trama="malha"):
    q = min(beiras(o), key=lambda q: q[:, 2].mean() if len(q) > 20 else 9)
    return [Peca(canelado(q, (0, 0, -1), alto, aperta, 0.012, 96, 5), zona, "pano", "cima", trama, 0.3, teto=1200)]


def aberta(largura, ate=2.60, embaixo=None):
    """Corte da frente: aberta `largura(z)` para cada lado."""
    return lambda p: np.where(p[:, 1] < 0.03, largura(p[:, 2]) - np.abs(p[:, 0]), -1.0)


def jaqueta(zona="a", mangas=None, frente=0.055, barra_=1.74, manga=1.93, folga=0.046, sobra=0.11, classe="couro", trama="couro", dobra=1.0, gola=(2.47, 2.56), abre=None, raio=0.17):
    """Jaqueta aberta na frente. Devolve (peças, tronco, mangas)."""
    o = corpo_pano(lambda p: folga - 0.014 * float(passo(2.30, 2.50, p[2])), barra_, manga, 1, 4)
    recorta(o, decote(*gola, raio))
    abre = abre or (lambda z: frente + 0.05 * np.clip((2.45 - z) / 0.7, 0, 1))
    recorta(o, aberta(abre))
    cai(o, sobra, 24, 0.024)
    if barra_ < 1.80:
        solta_barra(o, 0.052)
    divide(o, 1)
    t, m = reparte(o, cava_de(0.010))
    alvo, alvo_m = copia(t), copia(m)
    k = dict(classe=classe, trama=trama, dobra=dobra, pesponto=[(0.014, 0.014)])
    out = [Peca(t, zona, teto=5200, beira=[(0, 0.003, -0.2)], **k), Peca(m, mangas or zona, teto=4600, beira=[(0, 0.003, -0.2)], **k)]
    return out, alvo, alvo_m


def ziper(alvo, linha_x, z0, z1, zona="m", parte="cima", lados_=(1, -1)):
    """Dentes de metal que acompanham a beira da frente."""
    out = []
    for s in lados_:
        for z in np.arange(z0, z1, 0.013):
            x = linha_x(z)
            p, n = alvo.raio((s * (x + 0.007), -1.2, z), (0, 1, 0))
            if p is not None:
                out.append(caixa(p + n * 0.003, (0.012, 0.006, 0.006), para(n)[:, [0, 2, 1]] * [1, 1, 1], 0, 1))
    return [Peca(junta(out), zona, "metal", parte, plana=True, teto=2400)] if out else []


def bolso(alvo, x, z, larg=0.10, alto=0.11, zona="a", classe="pano", tampa=False, trama="tela", parte="cima", frente=True, botao_=None, gira_=0.0, off=0.009, bico=0.012):
    c, s = math.cos(gira_), math.sin(gira_)
    r = lambda u, v: (u * c - v * s, u * s + v * c)  # noqa: E731
    out = []
    p = placa(alvo, plano(x, z, frente), [r(*q) for q in ((-larg / 2, alto / 2), (-larg / 2, -alto / 2 + bico), (0, -alto / 2), (larg / 2, -alto / 2 + bico), (larg / 2, alto / 2))], off, 0.012, 0.004, passo=0.014, alisa_=3)
    if p:
        out.append(Peca(p[0], zona, classe, parte, trama, 0.4, pesponto=[(0.007, 0.010)], teto=420))
    if tampa:
        p = placa(alvo, plano(x, z, frente), [r(*q) for q in ((-larg * 0.54, alto * 0.56), (-larg * 0.54, alto * 0.22), (0, alto * 0.10), (larg * 0.54, alto * 0.22), (larg * 0.54, alto * 0.56))], off + 0.009, 0.010, 0.003, passo=0.013, alisa_=3)
        if p:
            out.append(Peca(p[0], zona, classe, parte, trama, 0.2, pesponto=[(0.006, 0.010)], teto=260))
        if botao_:
            u, v = r(0, alto * 0.20)
            a, n = alvo.raio(*plano(x, z, frente)(u, v))
            if a is not None:
                out.append(Peca(botao(a + n * (off + 0.010), n, 0.0095), botao_, "metal", parte, plana=True))
    return out


def moletom(zona="a", mangas="b", capuz_=True, forro="b", folga=0.044, zona_punho=None, bolso_=True, manga=1.96, cordao=True):
    o = corpo_pano(lambda p: folga - 0.010 * float(passo(2.30, 2.50, p[2])), 1.62, manga, 1, 4)
    recorta(o, decote(2.455, 2.555))
    cai(o, 0.12, 26, 0.022)
    solta_barra(o, 0.052)
    divide(o, 1)
    t, m = reparte(o, cava_de(0.004))
    alvo, tt, mm = Alvo(t), copia(t), copia(m)
    z = zona_punho or zona
    out = [Peca(t, zona, trama="tela", teto=5200, beira=[(0, 0.003, -0.2)]), Peca(m, mangas, trama="tela", teto=4400, beira=[(0, 0.003, -0.2)])]
    out += punhos(mm, mangas) + barra_canelada(tt, z)
    if capuz_:
        out += capuz(tt, zona, forro)
    if bolso_:
        p = placa(alvo, plano(0, 1.80), [(-0.075, 0.105), (0.075, 0.105), (0.165, -0.010), (0.165, -0.085), (-0.165, -0.085), (-0.165, -0.010)], 0.010, 0.012, 0.006, passo=0.016, alisa_=4)
        out.append(Peca(p[0], zona, trama="tela", dobra=0.6, pesponto=[(0.009, 0.012)], teto=900))
    if cordao and capuz_:
        out += cordoes(alvo)
    return out, tt


# ---------------------------------------------------------------- pernas
def calca(zona="c", folga=(0.012, 0.022, 0.026, 0.028), barra_=1.93, cos=1.885, sobra=0.07, trama="jeans", classe="pano", costura=True, dobra=1.0, quadros=22, vinco=False, beira=None, estampa=None, zona2=None, cos_zona=None, passante=None):
    """Calça. `folga`: no cós, na coxa, no joelho e na barra. Devolve (peças, o pano)."""
    f = lambda p: float(np.interp(p[2], (0.2, 1.0, 1.65, 1.9), folga[::-1]))  # noqa: E731
    o = pernas_pano(f, cos, barra_)
    # pouca sobra e quase sem peso: com mais, o pano escorrega e faz um degrau no joelho. O vinco fino é pintado
    cai(o, sobra * 0.35, quadros, 0.02, peso=0.12)
    joelho = J["lowerleg01.L"][2]
    alisa_onde(o, lambda p: passo(0.17, 0.05, np.abs(p[:, 2] - joelho)), 14)
    divide(o, 1)
    alvo = copia(o)
    linhas = []
    if costura:
        linhas = [(linha_em_volta(o, lambda p: np.where(np.abs(p[:, 0]) > 0.10, p[:, 1] - 0.005, 1.0)), 0.0016, -0.28, 0), (linha_em_volta(o, lambda p: np.where((p[:, 2] > 1.52) & (np.abs(p[:, 0]) < 0.05), p[:, 0], 1.0)), 0.0020, -0.32, 0)]
    if vinco:
        linhas.append((linha_em_volta(o, lambda p: np.where((p[:, 2] < 1.62) & (p[:, 1] < 0), np.abs(p[:, 0]) - np.interp(p[:, 2], (0.2, 1.0, 1.7), (0.166, 0.145, 0.120)), 1.0)), 0.0024, 0.16, 0))
    p = Peca(o, zona, classe, "baixo", trama, dobra, costuras=linhas, pesponto=[(0.018, 0.013)] if costura else [], teto=6500, degrade=(0.2, 0.9, 0.10), beira=beira or [], estampa=estampa, zona2=zona2)
    return [p], alvo


BARRA = lambda barra_, larga=False: {"barra": {"altura": round(float(J["foot.L"][2] + (2 - barra_) * (J["lowerleg01.L"][2] - J["foot.L"][2])), 3), "larga": larga}}  # noqa: E731


def meias(zona="n", cano=0.46):
    o = pe(0.005, cano, 0, 0)
    recorta(o, lambda p: p[:, 2] - cano)
    return [Peca(o, zona, "pano", "pes", "malha", 0.4, beira=[(0, 0.012, -0.10)], teto=1600, nitidez=0.6)]


# ---------------------------------------------------------------- panos soltos, com física
def saia(alvo, z0=1.82, z1=0.95, abre=0.10, K=14, L=6, pregas=9, funda=0.018, vao=0.0, giro=0.0, zona="a", forro=None, parte="cima", classe="pano", trama="tela", nome="saia", sobra=0.03, quadros=20, corte=None, beira=None, pesponto=True, topo=0.010, estampa=None, zona2=None, teto=5200, frente=1.0, pai="root", rigidez=0.02, peso=1.0, dobra=1.0, semente=1, solta=0.18, degrade=None, simula_=True, risca=0.0):
    """
    Pano que cai da cintura: saia, aba de casaco, barra de manto. `vao`: meia abertura em radianos, no rumo `giro`
    (0 é a frente). `corte(a, t)`: onde o pano acaba, de 0 a 1 do comprimento.
    """
    fechada = vao <= 0
    m, n = 8 if K <= 16 else 6, 4
    cols, linhas_ = K * m if fechada else (K - 1) * m + 1, (L - 1) * n + 1
    a = np.linspace(0, 2 * math.pi, cols, endpoint=False) if fechada else np.linspace(vao, 2 * math.pi - vao, cols)
    r0, r1 = [], []
    for x in a + giro:
        w = np.array([math.sin(x), -math.cos(x), 0])
        q, _ = alvo.raio(w * rente(z0) + [0, 0.02, z0], -w)
        r0.append(np.linalg.norm(q[:2] - [0, 0.02]) if q is not None else 0.2)
        fundo = [np.linalg.norm(q[:2] - [0, 0.02]) for q in (C.raio(w * 1.2 + [0, 0.02, h], -w, 3.0, True)[0] for h in np.linspace(z0, max(z1, 1.45), 6)) if q is not None]
        r1.append(max(fundo or [0.2]) + 0.03)
    r0, r1 = np.array(r0), np.array(r1)
    for _ in range(6):
        if fechada:
            r0, r1 = ((np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4 for r in (r0, r1))
    rnd = np.random.default_rng(semente)
    fase, onda = rnd.uniform(0, 6, 3), np.ones(cols)
    prega = np.cos(pregas * a + fase[0]) * 0.65 + np.cos((pregas * 2 + 1) * a + fase[1]) * 0.35 if pregas else np.zeros(cols)
    P = np.zeros((linhas_, cols, 3))
    for i, t in enumerate(np.linspace(0, 1, linhas_)):
        larga = np.maximum(r0 + topo + (r1 - r0) * float(passo(0, 0.35, t)), r0 + topo) + abre * t**0.9
        r = larga + prega * funda * (0.15 + t)
        P[i] = np.c_[np.sin(a + giro) * r, 0.02 - np.cos(a + giro) * r * frente, np.full(cols, z0 + (z1 - z0) * t)]
    obj = aneis(list(P)) if fechada else folha_de(list(P))
    virada(obj)
    if simula_:
        topo_ = P[: 2].reshape(-1, 3)
        pt = cKDTree(topo_)
        simula(obj, sobra, lambda p: 1.0 if pt.query(np.array(p[:]))[0] < 0.004 else 0.0, quadros, peso=0.6)
    Q = pontos(obj).reshape(linhas_, cols, 3)
    grade = Grade(Q[::n, ::m].copy(), "saia", pai, fechada, solta, rigidez, peso, 0.055, nome)
    if corte:
        tt, aa = np.repeat(np.linspace(0, 1, linhas_), cols), np.tile(a, linhas_)
        recorta(obj, na_grade(Q, tt - corte(aa, tt)))
    divide(obj, 1)
    k = dict(classe=classe, parte=parte, trama=trama, dobra=dobra, beira=beira or [], pesponto=[(0.016, 0.014)] if pesponto else [], grade=grade, degrade=degrade or (z1, z1 + (z0 - z1) * 0.8, 0.10), estampa=estampa, zona2=zona2, risca=risca)
    return [Peca(obj, zona, teto=teto, forro=forro, **k)]


def capa(z0=2.52, z1=0.42, larg0=0.205, larg1=0.52, zona="a", forro=None, K=7, L=9, pregas=3, funda=0.028, atras=0.155, sai=0.12, classe="pano", trama="tela", corte=None, beira=None, parte="costas", nome="capa", estampa=None, zona2=None, x0=0.0, teto=5600, topo=None, dobra=1.0, semente=2, risca=0.0):
    """Capa que nasce nos ombros e cai pelas costas, com física de pano."""
    m, n = 10, 5
    cols, linhas_ = (K - 1) * m + 1, (L - 1) * n + 1
    u = np.linspace(-1, 1, cols)
    rnd = np.random.default_rng(semente)
    f = rnd.uniform(0, 6, 3)
    P = np.zeros((linhas_, cols, 3))
    alvo = topo or Alvo()
    for i, t in enumerate(np.linspace(0, 1, linhas_)):
        w = larg0 + (larg1 - larg0) * t**0.8
        prega = (np.cos(pregas * math.pi * u + f[0]) * 0.6 + np.cos(pregas * 2.1 * math.pi * u + f[1]) * 0.4) * funda * (0.25 + 0.75 * t)
        y = 0.02 + atras + sai * t - 0.13 * np.abs(u) ** 2.4 * (1 - 0.55 * t)
        z = z0 - 0.05 * u**2 * (1 - t) + (z1 - z0) * t
        P[i] = np.c_[x0 + u * w, y + prega, z]
        if t < 0.35:  # por cima dos ombros
            for j in range(cols):
                h, _ = alvo.raio(P[i, j] + [0, 0.6, 0], (0, -1, 0), 1.2)
                if h is not None and P[i, j, 1] < h[1] + 0.025:
                    P[i, j, 1] = h[1] + 0.025
    obj = folha_de(list(P))
    co, no = pontos(obj), normais(obj)
    if no[:, 1].mean() < 0:
        edita(obj, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    pt = cKDTree(P[:2].reshape(-1, 3))
    simula(obj, 0.03, lambda p: 1.0 if pt.query(np.array(p[:]))[0] < 0.004 else 0.0, 22, peso=0.5)
    Q = pontos(obj).reshape(linhas_, cols, 3)
    grade = Grade(Q[::n, ::m].copy(), "capa", "spine01", False, 0.10, 0.014, 1.0, 0.035, nome)
    if corte:
        tt, uu = np.repeat(np.linspace(0, 1, linhas_), cols), np.tile(u, linhas_)
        recorta(obj, na_grade(Q, tt - corte(uu, tt)))
    divide(obj, 1)
    k = dict(classe=classe, parte=parte, trama=trama, dobra=dobra, beira=beira or [], grade=grade, degrade=(z1, z1 + 1.3, 0.12), estampa=estampa, zona2=zona2, cobre=False, risca=risca)
    return [Peca(obj, zona, teto=teto, forro=forro, **k)]


def mantelete(raio=0.40, folga=0.050, zona="a", classe="pano", trama="tela", beira=None, zona2=None, forro=None, corte=None, gola=(2.47, 2.56), abre=0.0, sobra=0.03, parte="cima", manga=0.75, estampa=None, dobra=0.7, teto=3600, z0=1.95, sobre=None):
    """Capinha curta que cai do pescoço por cima dos ombros. `sobre`: a roupa que ela não pode deixar aparecer."""
    o = corpo_pano(lambda p: folga * (0.45 + 1.3 * min(np.linalg.norm(p - [0, 0.02, 2.50]) / 0.4, 1)), z0, manga, 1, 9)
    c = np.array([0, 0.02, 2.50])
    longe = lambda p: np.linalg.norm((p - c) * [0.92, 1.05, 1.0], axis=1)  # noqa: E731
    recorta(o, decote(*gola, 0.17))
    if abre:
        recorta(o, aberta(lambda z: np.full_like(z, abre)))
    recorta(o, lambda p: longe(p) - (raio if corte is None else raio * corte(np.arctan2(p[:, 0], -(p[:, 1] - 0.02)))))
    cai(o, sobra, 14, 0.02)
    if sobre is not None:
        cobre_(o, sobre)
    divide(o, 1)
    return [Peca(o, zona, classe, parte, trama, dobra, beira=beira or [], zona2=zona2, forro=forro, estampa=estampa, pesponto=[] if beira else [(0.014, 0.014)], teto=teto)]


def rasgado(fundo=0.80, forca=0.16, n=7, semente=3):
    """Barra em farrapos, para `corte`: pontas compridas e desiguais, com rasgos em V entre elas."""
    a = np.random.default_rng(semente).uniform(0, 6, 4)
    dente = lambda x: 2 / math.pi * np.arcsin(np.sin(x) * 0.985)  # noqa: E731
    return lambda u, t: fundo + forca * (0.45 * np.sin(0.7 * n * u + a[0]) + 0.40 * dente(1.9 * n * u + a[1]) + 0.35 * dente(3.7 * n * u + a[2]) - 0.35 * np.clip(dente(1.2 * n * u + a[3]) - 0.55, 0, 1) * 2)


def cobre_(fora, dentro, folga=0.014, voltas=2):
    """Empurra a peça de fora até ela cobrir a de dentro, e amacia o que empurrou."""
    antes = pontos(fora)
    for _ in range(voltas):
        afasta(fora, dentro, folga, 0.10)
        co = pontos(fora)
        mexeu = np.linalg.norm(co - antes, axis=1) > 0.001
        m = vizinhos(triangulos(fora), len(co))
        perto_ = np.asarray(m @ mexeu.astype(float)).ravel() > 0
        co[perto_] = 0.5 * co[perto_] + 0.5 * (m @ co)[perto_]
        move(fora, co)
    return afasta(fora, dentro, folga * 0.8, 0.10)


def por_baixo(dentro, fora, alcance=0.12, voltas=3):
    """Some com o pano que fica todo embaixo de outro: não atravessa e não pesa."""
    co, tri, n = [], [], 0
    for p in (q for q in fora if hasattr(q, "obj")):
        co.append(pontos(p.obj))
        tri.append(triangulos(p.obj) + n)
        n += len(co[-1])
    t = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(co)], [tuple(map(int, f)) for f in np.concatenate(tri)])
    for p in dentro:
        q, m = pontos(p.obj), normais(p.obj)
        hit = np.array([t.ray_cast(Vector(a - b * 0.010), Vector(b), alcance)[0] is not None for a, b in zip(q, m)])
        viz = vizinhos(triangulos(p.obj), len(q))
        for _ in range(voltas):
            hit &= np.asarray(viz @ hit.astype(float)).ravel() > 0.999
        if hit.any():

            def faz(bm, hit=hit):
                bm.verts.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(hit[v.index] for v in f.verts)], context="FACES")

            edita(p.obj, faz)
    return [p for p in dentro if len(p.obj.data.polygons) > 6]


__all__ = [n for n in dir() if not n.startswith("__")]
