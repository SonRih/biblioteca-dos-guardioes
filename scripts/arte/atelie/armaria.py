"""Armaria: placas, botas, luvas e correias. Tudo devolve `Peca`, já com material, pronto para `grava`."""

from costura import *  # noqa: F403

_moldes = {}


def molde(qual, folga=0.0):
    """O corpo alisado em que as placas assentam."""
    if qual not in _moldes:
        z = C.v[:, 2]
        m = {
            "tronco": (C.braco < 0.35) & (C.mao < 0.1) & (C.cabeca < 0.1) & (C.pescoco < 0.6) & (z > FUNDO - 0.30),
            "bracos": (C.braco + C.mao > 0.25) & (C.dedo < 0.1),
            "pernas": (C.perna > 0.35) & (z > 0.12),
            "maos": C.mao > 0.3,
            "pes": (C.pe > 0.3) | (z < 0.30),
        }[qual]
        o = casca(m, 0.0, 1, {"tronco": 10, "bracos": 4, "pernas": 4, "maos": 3, "pes": 2}[qual])
        _moldes[qual] = Alvo(o)
        bpy.data.objects.remove(o)
    return _moldes[qual]


class Esfera:
    """Ombro, joelho e cotovelo: a placa assenta num elipsoide virado para `frente`."""

    def __init__(self, centro, raios, frente, cima=(0, 0, 1)):
        self.c, self.r = np.asarray(centro, float), np.broadcast_to(np.asarray(raios, float), (3,))
        self.b = para(frente, cima)

    def raio(self, at, way):
        d = np.asarray(at, float) - self.c
        d = d / np.linalg.norm(d)
        k = 1 / math.sqrt(((d / self.r) ** 2).sum())
        n = d / self.r**2
        return self.c + d * k, n / np.linalg.norm(n)

    def projeta(self, u, v):
        w = self.b @ np.array([math.sin(u) * math.cos(v), math.sin(v), math.cos(u) * math.cos(v)])
        return self.c + w, -w


def lados(c):
    """Completa um contorno simétrico dado do lado u ≥ 0."""
    return espelho(c)


def _faz(alvo, cast, c, escala, zona, classe, parte, fio, fio_zona, fio_classe="metal", pesos=None, teto=900, trama="_", **k):
    p = placa(alvo, cast, c, borda=fio, escala=escala, **k)
    if not p:
        return []
    trama = {"metal": "escova", "placa": "risco", "couro": "couro", "osso": "osso", "pano": "tela", "fibra": "hexa"}.get(classe) if trama == "_" else trama
    out = [Peca(p[0], zona, classe, parte, trama, 0.6, pesos=pesos, teto=teto)]
    if len(p) > 1:
        out.append(Peca(p[1], fio_zona or zona, fio_classe, parte, plana=True, pesos=pesos, teto=700))
    return out


def tronco(c, zona="a", classe="metal", tras=False, fio=0.0, fio_zona=None, off=0.030, alvo=None, parte="cima", **k):
    """Contorno em (ângulo a partir do meio da frente, altura)."""
    cast = volta_de((0, 0.02, 0), (0, 0.02, 1), (0, 1 if tras else -1, 0))
    return _faz(alvo or molde("tronco"), cast, c, (0.21, 1), zona, classe, parte, fio, fio_zona, off=off, **k)


MEMBROS = {"braco": ("upperarm01", "lowerarm01", "bracos", 0.085, 0.16), "antebraco": ("lowerarm01", "wrist", "bracos", 0.068, 0.15), "coxa": ("upperleg01", "lowerleg01", "pernas", 0.13, 0.17), "canela": ("lowerleg01", "foot", "pernas", 0.095, 0.145)}


def membro(qual, s, c, zona="a", classe="metal", giro=0.0, frente=None, fio=0.0, fio_zona=None, off=0.026, parte=None, alvo=None, **k):
    """Contorno em (ângulo, fração do membro). `s`: 1 esquerda, -1 direita; o ângulo cresce para fora do corpo."""
    a, b, m, r, longe = MEMBROS[qual]
    tag = "L" if s > 0 else "R"
    a, b = J[f"{a}.{tag}"], J[f"{b}.{tag}"]
    size = float(np.linalg.norm(b - a))
    frente = frente or ((s * 0.9, -0.45, 0.5) if qual in ("braco", "antebraco") else (0, -1, 0))
    base = volta_de(a, b, frente, longe)
    cast = lambda u, v: base(u * s + giro * s, v * size)  # noqa: E731
    return _faz(alvo or molde(m), cast, c, (r, size), zona, classe, parte or ("cima" if "braco" in qual else "baixo"), fio, fio_zona, off=off, **k)


def nos_dois(f, *a, **k):
    return [p for s in (1, -1) for p in f(s, *a, **k)]


def ombro(s, raio=0.150, sobe=0.0, fora=0.0, rumo=(0.70, -0.10, 0.70)):
    j = J["upperarm01.L" if s > 0 else "upperarm01.R"]
    # quanto maior a ombreira, mais para dentro fica o centro dela: a beira de cima encosta no trapézio
    dentro = max(raio - 0.095, 0) * 0.75
    return Esfera(j + np.array([s * (fora - dentro), 0.005, sobe - dentro * 0.9]), (raio, raio * 1.02, raio), (s * rumo[0], rumo[1], rumo[2]))


def ombreira(s, camadas, zona="a", classe="metal", fio=0.007, fio_zona="b", raio=0.150, zonas=None, **k):
    """`camadas`: lista de (contorno em radianos, afastamento, bojo), de baixo para cima."""
    e, out = ombro(s, raio, **{q: k.pop(q) for q in ("sobe", "fora", "rumo") if q in k}), []
    for i, (c, off, bojo) in enumerate(camadas):
        c = [(u * s, v) for u, v in c]
        out += _faz(e, e.projeta, c if s > 0 else c[::-1], (raio, raio), (zonas or {}).get(i, zona), classe, "cima", fio, fio_zona, off=off, bojo=bojo, pesos=peso_ombro(s), **{"passo": 0.014, "alisa_": 1, "esp": 0.016} | k)
    return out


def peso_ombro(s):
    """A ombreira anda com o ombro e só um pouco com o braço: não entra no pescoço quando ele levanta."""
    tag = "L" if s > 0 else "R"

    def f(co):
        W = np.zeros((len(co), len(C.ossos)))
        d = np.clip((J[f"upperarm01.{tag}"][2] + 0.10 - co[:, 2]) / 0.22, 0, 1)
        W[:, C.i[f"upperarm01.{tag}"]] = 0.35 + 0.65 * d
        W[:, C.i[f"shoulder01.{tag}"]] = 0.65 * (1 - d)
        return W

    return f


def bola(centro, raios, frente, c, zona, classe="metal", parte="baixo", fio=0.0, fio_zona=None, pesos=None, **k):
    e = Esfera(centro, raios, frente)
    r = float(np.mean(np.broadcast_to(raios, (3,))))
    return _faz(e, e.projeta, c, (r, r), zona, classe, parte, fio, fio_zona, pesos=pesos, **{"passo": 0.013, "alisa_": 1, "esp": 0.014, "off": 0.012} | k)


def joelheira(s, c, zona="a", classe="metal", raio=0.092, fio=0.006, fio_zona="b", **k):
    j = J["lowerleg01.L" if s > 0 else "lowerleg01.R"]
    return bola(j + [0, 0.012, 0], raio, (0, -1, 0.06), c, zona, classe, "baixo", fio, fio_zona, pesos="lowerleg01.L" if s > 0 else "lowerleg01.R", **k)


def cotoveleira(s, c, zona="a", classe="metal", raio=0.066, fio=0.005, fio_zona="b", **k):
    t = "L" if s > 0 else "R"
    j, a, b = J[f"lowerarm01.{t}"], J[f"upperarm01.{t}"], J[f"wrist.{t}"]
    fora = j - (a + b) / 2 + np.array([s * 0.05, 0.03, 0.03])
    return bola(j, raio, fora, c, zona, classe, "cima", fio, fio_zona, pesos=f"lowerarm01.{t}", **k)


REDONDA = [(math.cos(a) * 0.95, math.sin(a) * 0.95) for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)]
BICO = [(-0.80, -0.60), (0.0, -0.98), (0.80, -0.60), (1.05, 0.10), (0.60, 0.66), (0.0, 1.05), (-0.60, 0.66), (-1.05, 0.10)]


# ---------------------------------------------------------------- calçados
def bota(zona="b", sola_="s", cano=0.62, folga=0.016, bico=0.02, classe="couro", salto=0.030, vira=None, larga=1.0, dobra=0.7, sobra=0.05, fivelas=(), metal="m", biqueira=None, trama="couro", costura=True, cadarco=None):
    """Bota de cano até `cano` (altura). `vira`: (altura da dobra, zona). `fivelas`: alturas das correias."""
    f = lambda p: folga + 0.012 * larga * float(passo(0.26, 0.50, p[2])) + 0.004  # noqa: E731
    o = pe(f, cano, bico, 0.06)
    boca = lambda p: p[:, 2] - cano - 0.020 * np.cos(np.arctan2(p[:, 0] - np.sign(p[:, 0]) * 0.15, -p[:, 1]))  # noqa: E731
    recorta(o, boca)
    if sobra:
        simula(o, sobra, lambda p: 1.0 if p[2] < 0.24 or p[2] > cano - 0.05 else 0, 18)
    divide(o, 1)
    out = []
    linhas = linha_em_volta(o, lambda p: np.where(p[:, 2] < 0.40, p[:, 1] + 0.10 - 0.55 * (p[:, 2] - 0.10), 1.0)) if costura else []
    tras = linha_em_volta(o, lambda p: np.where(p[:, 1] > 0.03, np.abs(p[:, 0]) - 0.155, 1.0)) if costura else []
    out.append(Peca(o, zona, classe, "pes", trama, dobra, pesponto=[(0.014, 0.016)] if classe == "couro" else [], costuras=[(linhas, 0.0018, -0.28, 0), (tras, 0.0016, -0.22, 0)] if costura else [], teto=5200, nitidez=1.0, degrade=(0.0, 0.25, 0.10)))
    out += _solas(o, sola_, salto, bico)
    alvo = Alvo(o)
    for s in (1, -1):
        eixo = J["lowerleg01.L" if s > 0 else "lowerleg01.R"], J["foot.L" if s > 0 else "foot.R"]
        meio = lambda h: eixo[0] + (eixo[1] - eixo[0]) * (eixo[0][2] - h) / (eixo[0][2] - eixo[1][2])  # noqa: B023, E731
        if vira:
            h, z2 = vira
            out.append(Peca(_volta_perna(alvo, meio, cano - h, cano + 0.012, 0.012, 0.016), z2, classe, "pes", trama, 0.4, pesponto=[(0.010, 0.016)], teto=700))
        for h in fivelas:
            out.append(Peca(_volta_perna(alvo, meio, h - 0.016, h + 0.016, 0.004, 0.008), zona if isinstance(h, float) else "c", "couro", "pes", "couro", 0, teto=420))
            a, n = alvo.raio(meio(h) + np.array([s * 0.8, -0.55, 0]), -np.array([s * 0.8, -0.55, 0]) / 0.97)
            if a is not None:
                out.append(Peca(fivela(a + n * 0.012, n, 0.040, 0.044, 0.005), metal, "metal", "pes", plana=True))
        if biqueira:
            out += _biqueira(alvo, s, biqueira)
        if cadarco:
            out += _cadarco(alvo, s, cadarco, cano)
    return out


SOLO = float(C.v[C.pe > 0.5][:, 2].min())  # até onde o pé descalço desce: a sola preenche o resto


def _volta_perna(alvo, meio, h0, h1, off, grossa, lado_=0):
    """Um anel em volta da perna, medido de dentro para fora: a outra perna não atrapalha."""
    n = 28
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)

    def raio_em(h):
        c, r = meio(h), []
        for t in a:
            w = np.array([math.sin(t), -math.cos(t), 0])
            q, _ = alvo.raio(c, w, 0.24)
            r.append(np.linalg.norm((q - c)[:2]) if q is not None else np.nan)
        r = np.array(r)
        if np.isnan(r).all():
            return None
        ok = np.where(~np.isnan(r))[0]
        r = np.interp(np.arange(n), np.r_[ok - n, ok, ok + n], np.r_[r[ok], r[ok], r[ok]])
        for _ in range(3):
            r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
        return r

    linhas = []
    for h, d in ((h0, off), (h0, off + grossa), ((h0 + h1) / 2, off + grossa * 1.15), (h1, off + grossa), (h1, off * 0.2)):
        c = meio(h)
        r = next((x for x in (raio_em(h - k) for k in (0, 0.012, 0.025, 0.04, 0.06)) if x is not None), np.full(n, 0.08))
        linhas.append(np.c_[c[0] + np.sin(a) * (r + d), c[1] - np.cos(a) * (r + d), np.full(n, h)])
    return virada(aneis(linhas), [linhas[0][:, 0].mean(), linhas[0][:, 1].mean(), (h0 + h1) / 2])


def de_dentro(alvo, cast, longe=0.24):
    """Projeta de dentro para fora: `cast` devolve o meio do membro e a direção."""

    def f(u, v):
        c, w = cast(u, v)
        q, _ = alvo.raio(c, w, longe)
        q = c + w * longe if q is None else q
        return q + w * 0.03, -np.asarray(w, float)

    return f


def _solas(o, zona, salto=0.0, bico=0.0, camadas=None, parte="pes"):
    out = []
    for s in (1, -1):
        poly = contorno_do_pe(o, s, 0.004)
        for z0, z1, sai, z in camadas or ((0.0, SOLO + 0.016, 0.008, zona),):
            out.append(Peca(sola(poly, z0, z1, sai), z, "couro", parte, None, 0, teto=700, pesos="foot.L" if s > 0 else "foot.R", nitidez=0.5))
        if salto:
            c = np.array(poly.exterior.coords)
            y0, y1 = c[:, 1].min(), c[:, 1].max()
            tras = poly.intersection(Polygon([(-9, y1 - (y1 - y0) * 0.30), (9, y1 - (y1 - y0) * 0.30), (9, 9), (-9, 9)]))
            out.append(Peca(sola(tras, -0.004, SOLO + 0.022, 0.011), zona, "couro", parte, None, 0, teto=300, pesos="foot.L" if s > 0 else "foot.R", nitidez=0.4))
    return out


def _biqueira(alvo, s, zona, classe="couro", off=0.010):
    """Reforço na ponta do pé."""
    j = J["foot.L" if s > 0 else "foot.R"]
    cast = lambda u, v: (np.array([j[0] + s * 0.012 + u, -0.60, 0.05 + v * 0.3]) + np.array([0, 0, 0.35]), np.array([0, 0.60 + 0.35 - v * 1.1, -0.42 - 0.1]) / np.linalg.norm([0, 0.95 - v * 1.1, 0.52]))  # noqa: E731
    p = placa(alvo, cast, [(-0.075, -0.12), (0.075, -0.12), (0.070, 0.14), (0, 0.20), (-0.070, 0.14)], off, 0.010, 0, passo=0.014, alisa_=2)
    return [Peca(p[0], zona, classe, "pes", "couro", 0.4, pesponto=[(0.010, 0.014)], pesos="foot.L" if s > 0 else "foot.R", teto=500)] if p else []


def _cadarco(alvo, s, zona, cano, voltas=5):
    j = J["foot.L" if s > 0 else "foot.R"]
    out = []
    for i in range(voltas):
        t = i / (voltas - 1)
        y, z = np.interp(t, (0, 0.5, 1), (-0.135, -0.075, -0.035)), np.interp(t, (0, 0.5, 1), (0.17, 0.235, min(cano, 0.36) - 0.02))
        pts = []
        for u in np.linspace(-1, 1, 11):
            at = np.array([j[0] + u * 0.040, y - 0.5, z + 0.35])
            q, n = alvo.raio(at, np.array([0, 0.5, -0.35]) / 0.6103, 1.2)
            if q is not None:
                pts.append(q + n * (0.006 + 0.006 * (1 - u * u)) + [0, 0, 0.012 * u * (1 if i % 2 else -1)])
        if len(pts) > 5:
            out.append(tubo(pts, 0.0062, 6))
    return [Peca(junta(out), zona, "pano", "pes", plana=True, pesos="foot.L" if s > 0 else "foot.R", teto=700)] if out else []


def tenis(zona="a", detalhe="b", sola_="s", lingua="c", cano=0.29, alto=False, faixa=True):
    """Tênis: couro em recortes, sola alta em duas cores, língua e cadarço."""
    cano = 0.36 if alto else cano
    o = pe(0.022, cano, 0.020, 0.14)
    recorta(o, lambda p: p[:, 2] - cano + (0.0 if alto else 0.035) * np.clip(p[:, 1] / 0.10, -1, 1))
    divide(o, 1)
    alvo, base = Alvo(o), copia(o)
    # recortes: ponta, calcanhar e lateral
    ponta, resto = reparte(o, lambda p: p[:, 1] + 0.150 + 0.25 * np.clip(p[:, 2] - 0.09, -0.1, 0.2))
    tras, meio = reparte(resto, lambda p: 0.055 - p[:, 1] - 0.20 * (p[:, 2] - 0.15))
    out = [Peca(q, z, "couro", "pes", None, 0.5, beira=[(0.0, 0.004, -0.35)], pesponto=[(0.009, 0.012)], teto=1300, quina=False) for q, z in ((ponta, detalhe), (tras, detalhe), (meio, zona))]
    c1 = [(0.0, 0.024, 0.012, sola_), (0.020, SOLO + 0.024, 0.017, "t"), (SOLO + 0.020, SOLO + 0.034, 0.012, detalhe)]
    out += _solas(base, sola_, 0, 0, c1)
    for s in (1, -1):
        j = J["foot.L" if s > 0 else "foot.R"]
        # colarinho acolchoado
        meio_ = lambda h: np.array([j[0], j[1] - 0.015, h])  # noqa: B023, E731
        out.append(Peca(_volta_perna(alvo, meio_, cano - 0.030, cano + 0.010, 0.004, 0.012), lingua, "pano", "pes", "malha", 0.3, pesos="lowerleg02.L" if s > 0 else "lowerleg02.R" if alto else ("foot.L" if s > 0 else "foot.R"), teto=600))
        out += _cadarco(alvo, s, "l", cano)
        if faixa:
            for lado in (1, -1):
                q = placa(alvo, de_dentro(alvo, lambda u, v: (np.array([j[0], -0.005 + u, 0.135 + v]), np.array([lado, 0, 0.0]))), [(-0.105, 0.020), (-0.020, -0.020), (0.055, 0.045), (0.050, 0.070), (-0.020, 0.015), (-0.095, 0.045)], 0.007, 0.006, passo=0.012, alisa_=1)  # noqa: B023
                if q:
                    out.append(Peca(q[0], detalhe, "couro", "pes", None, 0, pesos="foot.L" if s > 0 else "foot.R", teto=200, plana=True))
    return out


def sapato(zona="b", sola_="s", bico=0.045, salto=0.026):
    """Sapato social."""
    o = pe(0.014, 0.23, bico, 0.02)
    recorta(o, lambda p: p[:, 2] - 0.205 + 0.35 * np.clip(-p[:, 1] - 0.045, 0, 0.12) * 0 - 0.030 * np.clip(p[:, 1] / 0.08, -1, 1))
    divide(o, 1)
    linha = linha_em_volta(o, lambda p: p[:, 1] + 0.165 + 0.20 * (p[:, 2] - 0.09))
    gaspea = linha_em_volta(o, lambda p: p[:, 1] + 0.065 - 0.30 * (p[:, 2] - 0.12))
    out = [Peca(o, zona, "placa", "pes", None, 0.4, beira=[(0, 0.005, -0.3)], costuras=[(linha, 0.0022, -0.35, 0), (gaspea, 0.0018, -0.30, 0)], teto=3000)]
    out += _solas(o, sola_, salto, 0, [(0.0, SOLO + 0.010, 0.006, sola_)])
    alvo = Alvo(o)
    for s in (1, -1):
        out += _cadarco(alvo, s, zona, 0.24, 3)
    return out


# ---------------------------------------------------------------- luvas
def luvas(zona="b", dedos=True, cano=0.0, classe="couro", folga=0.007, trama="couro", punho_=None):
    """`cano`: quanto sobe pelo antebraço (fração)."""
    t = C.tb
    mask = (C.mao > 0.12) & ((C.dedo < 0.6) | dedos) | ((C.braco > 0.3) & (t > 2 - cano - 0.15))
    o = casca(mask, lambda p: folga, 1, 0)
    recorta(o, lambda p: (2 - cano - 0.02) - longe_no_braco(p) - 5.0 * (np.abs(p[:, 0]) < 0.2))
    if not dedos:
        tip = lambda p: np.array([_no_dedo(q) for q in p])  # noqa: E731
        recorta(o, tip)
    out = [Peca(o, zona, classe, "maos", trama, 0.5, pesponto=[(0.007, 0.012)], teto=4200, nitidez=0.8)]
    return out


_DEDOS = [(J[f"finger{i}-2.{s}"], J[f"finger{i}-3.{s}"]) for s in "LR" for i in range(1, 6)]


def _no_dedo(p):
    """Positivo da segunda falange para a ponta."""
    a, b = min(_DEDOS, key=lambda d: np.linalg.norm(p - d[0]))
    if np.linalg.norm(p - a) > 0.12:
        return -1.0
    return float((p - a) @ (b - a) / np.linalg.norm(b - a))


def manopla(s, zona="a", fio_zona="b", classe="metal", fio=0.005, dedos=True):
    """Costas da mão e nós dos dedos em placa."""
    t = "L" if s > 0 else "R"
    w, k = J[f"wrist.{t}"], (J[f"finger3-1.{t}"] + J[f"finger4-1.{t}"]) / 2
    fora = np.cross(k - w, J[f"finger2-1.{t}"] - J[f"finger5-1.{t}"]) * s
    if fora[0] * s < 0:
        fora = -fora
    e = Esfera((w + k) / 2 - fora / np.linalg.norm(fora) * 0.02, (0.062, 0.062, 0.062), fora, k - w)
    out = _faz(e, e.projeta, [(-0.80, -1.0), (0.80, -1.0), (0.95, 0.2), (0.62, 0.95), (-0.62, 0.95), (-0.95, 0.2)], (0.062, 0.062), zona, classe, "maos", fio, fio_zona, pesos=f"wrist.{t}", off=0.004, esp=0.010, bojo=0.006, passo=0.011, alisa_=1)
    if dedos:
        for i in range(2, 6):
            for j in (1, 2):
                a, b = J[f"finger{i}-{j}.{t}"], J[f"finger{i}-{j + 1}.{t}"]
                d = (b - a) / np.linalg.norm(b - a)
                f = fora - d * (fora @ d)
                f /= np.linalg.norm(f)
                o = caixa((a + b) / 2 + f * 0.014, (0.026, 0.016, np.linalg.norm(b - a) * 0.92), np.stack([np.cross(d, f), f, d], 1), 0.006, 1)
                out.append(Peca(o, zona, classe, "maos", plana=True, pesos=f"finger{i}-{j}.{t}", teto=90))
    return out


# ---------------------------------------------------------------- cinto, bolsas, correias
def cinta(alvo, zona="c", metal="m", z=1.80, alto=0.055, parte="baixo", inclina=0.0, fivela_=True, folga=0.004, classe="couro", grossa=0.012, dentro=None):
    o, (p, n) = cinto(alvo, z, alto, grossa, inclina, folga)
    out = [Peca(o, zona, classe, parte, "couro", 0, pesponto=[], beira=[], teto=1400, quina=False, pesos=dentro)]
    if fivela_:
        out.append(Peca(fivela(p, n, alto * 1.3, alto * 1.25, alto * 0.13), metal, "metal", parte, plana=True, pesos=dentro or "root", teto=700))
    return out


def bolsa(alvo, u, z, larg=0.085, alto=0.090, fundo=0.045, zona="c", metal="m", parte="baixo", pesos="root"):
    """Bolsinha de couro no cinto, com tampa e botão. `u`: ângulo em volta da cintura."""
    w = np.array([math.sin(u), -math.cos(u), 0])
    p, _ = alvo.raio(w * rente(z) + [0, 0.02, z], -w)
    if p is None:
        return []
    b = para(w)
    c = p + w * (fundo * 0.5 + 0.006) - [0, 0, alto * 0.35]
    corpo_ = caixa(c, (larg, alto, fundo), b, 0.012, 2)
    tampa = caixa(c + [0, 0, alto * 0.26] + w * 0.006, (larg * 1.08, alto * 0.52, fundo * 1.12), b, 0.010, 2)
    out = [Peca(corpo_, zona, "couro", parte, "couro", 0, pesos=pesos, teto=260, nitidez=0.8), Peca(tampa, zona, "couro", parte, "couro", 0, pesos=pesos, teto=260, nitidez=0.8)]
    if metal:
        out.append(Peca(botao(c + [0, 0, alto * 0.10] + w * (fundo * 0.62 + 0.002), w, 0.009, 0.006), metal, "metal", parte, plana=True, pesos=pesos))
    return out


def correia(alvo, de, ate, zona="c", larg=0.034, grossa=0.009, parte="cima", metal=None, passa=(0, 0.02), off=0.004, n=48, classe="couro"):
    """Tira que atravessa o tronco: `de` e `ate` são (ângulo, altura); vai pela superfície."""
    pts, ns = [], []
    for t in np.linspace(0, 1, n):
        u, z = de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t
        w = np.array([math.sin(u), -math.cos(u), 0])
        p, m = alvo.raio(np.array([passa[0], passa[1], z]) + w * rente(z), -w)
        if p is None:
            continue
        pts.append(p)
        ns.append(m if m @ w > 0 else -m)
    pts, ns = np.array(pts), suaviza(np.array(ns), 4)
    d = ns * off
    pts = suaviza(pts + d, 6)
    out = [Peca(fita(pts, ns, larg, grossa), zona, classe, parte, "couro" if classe == "couro" else "tela", 0, teto=900, quina=False)]
    if metal:
        k = int(len(pts) * 0.36)
        out.append(Peca(fivela(pts[k] + ns[k] * grossa, ns[k], larg * 1.5, larg * 1.5, 0.006), metal, "metal", parte, plana=True))
    return out


def rebites(alvo, spots, cast, zona="m", raio=0.009, parte="cima", pesos=None, off=0.0):
    out = []
    for u, v in spots:
        p, n = alvo.raio(*cast(u, v))
        if p is not None:
            out.append(move(o_ := esfera((0, 0, 0), (raio, raio, raio * 0.6), 8, 5), pontos(o_) @ para(n).T + p + n * off))
    return [Peca(junta(out), zona, "metal", parte, plana=True, pesos=pesos)] if out else []


def gema(p, n, raio=0.022, zona="g", engaste="b", parte="cima", lados_=8, pesos=None, classe="luz", alto=0.7):
    """Pedra lapidada num engaste de metal."""
    p, n = np.asarray(p, float), np.asarray(n, float) / np.linalg.norm(n)
    b = para(n)
    o = torno([(raio * 0.35, raio * alto), (raio * 0.92, raio * alto * 0.42), (raio, 0)], lados_)
    move(o, pontos(o) @ b.T + p + n * 0.004)
    out = [Peca(o, zona, classe, parte, plana=True, pesos=pesos)]
    if engaste:
        a = np.linspace(0, 2 * math.pi, 20, endpoint=False)
        out.append(Peca(tubo(p + n * 0.004 + (np.cos(a)[:, None] * b[:, 0] + np.sin(a)[:, None] * b[:, 1]) * raio * 1.06, raio * 0.20, 6, volta=True), engaste, "metal", parte, plana=True, pesos=pesos))
    return out


__all__ = [n for n in dir() if not n.startswith("__")]
