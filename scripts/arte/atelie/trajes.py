"""Trajes: o que as skins repetem — armadura por estilo, casaca, engrenagem, lasca de cristal, mostrador, halo e cauda (ADR-122)."""

from chapeus import EIXO, P, _joia, aba, aperta, arquinho, capuz_vestido, chifre, contorno, copa, corda_de_fita, costura_de_gomos, orelha_de_bicho, tiara_de, touca, volta, CAPUZ, TIARA  # noqa: F401
from costas import *  # noqa: F403
from roupas_anime import cachecol, hakama, lamelar, laminas_penduradas, neon, obi, risco, risco_no_membro, tabi, transpassado  # noqa: F401
from roupas_fantasia import _braceletes, _caveira_no_cinto, _ceu, _cipo, _faixa_no_peito, _folhagem, _roda, bota_de_pele, manto_de_pele, tanga  # noqa: F401

SOLA_, COURO = "#1f1612", "#4a2f20"
JUSTA = BARRA(1.98) | {"cos": 1.90}
SOBRE = {"aba": {"altura": 1.70, "dentro": False}}
FARDA = JUSTA | SOBRE
#: contornos de ombreira que só as skins usam
OMBROS |= {
    "asa": [([(-0.80, -0.95), (0, -1.10), (0.80, -0.95), (1.0, -0.25), (0, 0.0), (-1.0, -0.25)], 0.014, 0.012), ([(-0.95, -0.35), (0, -0.62), (0.95, -0.35), (1.45, 0.62), (0.95, 0.72), (0.40, 1.02), (-0.45, 0.98), (-0.95, 0.50)], 0.036, 0.022)],
    "gomo": [([(-0.80, -1.15 + 0.38 * i), (0.80, -1.15 + 0.38 * i), (0.98, -0.62 + 0.38 * i), (0.55, -0.40 + 0.38 * i), (-0.55, -0.40 + 0.38 * i), (-0.98, -0.62 + 0.38 * i)], 0.012 + 0.011 * i, 0.012) for i in range(4)],
}


def nas_costas_de(alvo, z, x=0.0, off=0.0, frente=False):
    p, n = alvo.raio(*plano(x, z, frente)(0, 0))
    if p is None:  # onde a roupa não chega, vale o corpo com uma folga
        p, n = Alvo().raio(*plano(x, z, frente)(0, 0))
        off += 0.035
    return p + n * off, n


def no_peito_de(alvo, z, x=0.0, off=0.0):
    return nas_costas_de(alvo, z, x, off, True)


def lascas(lista, zona="g", classe="luz", parte="cima", pesos=None, grossa=0.55, semente=1, **k):
    """Cristais: `lista` = [(ponto, rumo, comprimento, meia largura)]. Losangos compridos, de faces planas."""
    r, out, tons = np.random.default_rng(semente), [], []
    a = np.linspace(0, 2 * math.pi, 6, endpoint=False)
    for p, rumo, comp, larg in lista:
        d = np.asarray(rumo, float) / np.linalg.norm(rumo)
        b = para(d, (0.3, 1, 0.1))
        g = r.uniform(0, 1)
        lin = [(-0.10, 0.45), (0.20, 1.0), (0.66, 0.74), (1.0, 0.012)]
        o = aneis([np.asarray(p, float) + d * comp * t + (np.cos(a + g)[:, None] * b[:, 1] + np.sin(a + g)[:, None] * b[:, 0] * grossa) * larg * w for t, w in lin], True)
        para_fora(o)
        co = pontos(o)
        tons.append(0.70 + 0.44 * np.clip((co - p) @ d / comp, 0, 1) + np.tile(r.uniform(-0.10, 0.10, 6), 5)[: len(co)])
        out.append(o)
    o = junta(out)
    for f in o.data.polygons:
        f.use_smooth = False
    return [Peca(o, zona, classe, parte, plana=True, tom=np.clip(np.concatenate(tons), 0.2, 1.2), pesos=pesos, teto=99999, **k)]


def engrenagem(c, n, raio, zona="b", dentes=12, furo=0.30, grossa=0.012, parte="cima", pesos=None, giro=0.0, raios_=5, classe="metal", **k):
    """Roda dentada com raios, deitada na direção `n`."""
    b = para(np.asarray(n, float) / np.linalg.norm(n))
    c = np.asarray(c, float)
    pts = []
    for i in range(dentes):
        for da, r in ((-0.30, 0.84), (-0.20, 1.0), (0.20, 1.0), (0.30, 0.84)):
            x = giro + 2 * math.pi * (i + da) / dentes
            pts.append((math.cos(x) * r, math.sin(x) * r))
    fora = np.array(pts) * raio
    ang = np.arctan2(fora[:, 1], fora[:, 0])
    dentro = np.c_[np.cos(ang), np.sin(ang)] * raio * 0.66
    em = lambda q, h: c + np.c_[q, np.full(len(q), h)] @ b.T  # noqa: E731
    o = aneis([em(dentro, 0), em(fora, 0), em(fora, grossa), em(dentro, grossa), em(dentro, 0)])
    para_fora(o)
    out = [o, torno([(raio * furo, 0), (raio * furo * 1.25, grossa * 1.3), (raio * furo * 0.5, grossa * 1.6), (0.001, grossa * 1.6)], 14, c, b[:, 2])]
    for i in range(raios_):
        x = giro + 2 * math.pi * i / raios_
        v = b[:, 0] * math.cos(x) + b[:, 1] * math.sin(x)
        out.append(tubo([c + v * raio * furo * 0.8 + b[:, 2] * grossa * 0.5, c + v * raio * 0.70 + b[:, 2] * grossa * 0.5], raio * 0.055, 5))
    q = junta(out)
    for f in q.data.polygons:
        f.use_smooth = False
    return [Peca(q, zona, classe, parte, plana=True, pesos=pesos, teto=99999, **k)]


def mostrador(c, n, raio, fundo="h", marca_="b", aro="b", parte="cima", pesos=None, hora=(1.75, 5.2), classe="placa", romano=True):
    """Relógio: disco com marcas e ponteiros, num aro de metal."""
    b = para(np.asarray(n, float) / np.linalg.norm(n))
    c = np.asarray(c, float)

    def des(q, no, t):
        x, z = (q - c) @ b[:, 0], (q - c) @ b[:, 1]
        r, a = np.hypot(x, z) / raio, np.arctan2(x, z)
        k = np.abs((a * 12 / (2 * math.pi) + 0.5) % 1 - 0.5) * 2 * math.pi / 12 * r
        forte = np.abs((a * 4 / (2 * math.pi) + 0.5) % 1 - 0.5) * 2 * math.pi / 4 * r
        f = np.maximum(passo(0.035, 0.022, k) * (r > 0.68) * (r < 0.86), passo(0.060, 0.045, forte) * (r > 0.62) * (r < 0.86))
        f = np.maximum(f, passo(0.018, 0.010, np.abs(r - 0.90)))
        for h, comp, larg in ((hora[0], 0.42, 0.060), (hora[1], 0.62, 0.042)):
            d = np.array([math.sin(h), math.cos(h)])
            u, v = (x * d[0] + z * d[1]) / raio, np.abs(x * d[1] - z * d[0]) / raio
            f = np.maximum(f, passo(larg, larg * 0.7, v * (1 + 0.6 * np.clip(u / comp, 0, 1))) * (u > -0.10) * (u < comp))
        return np.maximum(f, passo(0.09, 0.07, r))

    o = torno([(raio * 0.99, 0), (raio * 0.96, raio * 0.05), (raio * 0.5, raio * 0.07), (0.001, raio * 0.075)], 30, c, b[:, 2])
    a = np.linspace(0, 2 * math.pi, 34, endpoint=False)
    anel_ = tubo(c + (np.cos(a)[:, None] * b[:, 0] + np.sin(a)[:, None] * b[:, 1]) * raio, raio * 0.10, 8, volta=True)
    return [Peca(o, fundo, classe, parte, None, 0, estampa=des, zona2=marca_, pesos=pesos, quina=False, teto=500, nitidez=2.2), Peca(anel_, aro, "metal", parte, plana=True, pesos=pesos, teto=600)]


def armadura(cl="metal", a="a", b="b", e="e", d="d", s_="s", forma="nobre", ombros_="lisa", raio=0.150, fio=1.0, justa=("pano", "acolchoado"), joelho=BICO, abdome=3, zona_ab=None, gola=True, coxa=True, alto=True, luva=True, bota_=True, cano=0.80, crista=0.012, bico=0.045, z_ombro=None):
    """O conjunto inteiro num estilo só. Devolve (peças, alvo do tronco)."""
    p = malha_justa(e, justa[0], justa[1], 0.014, 1.95)
    f = b if fio else None
    q = peitoral(a, f, cl, 0.008 * fio, forma, abdome=abdome, zona_ab=zona_ab)
    al = Alvo(p[0].obj, q[0].obj)
    p += q
    if gola:
        p += gorjal(a, b, cl, fio=0.006 * fio)
    if ombros_:
        p += nos_dois(lambda s: ombreira(s, OMBROS[ombros_], a, cl, 0.007 * fio, f, raio, zonas=z_ombro))
    p += nos_dois(lambda s: braco_de_placa(s, a, f, cl, 0.005 * fio, alto=alto, crista=crista)) + nos_dois(lambda s: perna_de_placa(s, a, f, cl, 0.006 * fio, coxa=coxa, joelho=joelho))
    if bota_:
        p += bota_de_placa(a, f, d, s_, cl, cano, bico=bico)
    if luva:
        p += luvas(d, cano=0.25) + nos_dois(lambda s: manopla(s, a, f or a, cl))
    return p, al


def casaca(zona="a", fio_zona="b", forro="f", abre=0.085, barra_=0.80, cos=1.84, manga=1.86, vao=0.45, gola="pe", alto=0.10, classe="pano", trama="tela", galao=((0.006, 0.020, 0, 1),), canhao=None, folga=0.044, corte=None, larg_=0.13, pregas=6, mangas=None, sobra=0.10, estampa=None, abre_=None, rabo=None, frente_=None, L=7):
    """Casaco comprido: corpo aberto na frente e aba com física. `gola`: pe, lapela, xale ou nada. Devolve (peças, tronco, mangas)."""
    galao = list(galao)
    j, t, m = jaqueta(zona, mangas, abre, cos - 0.04, manga, folga, sobra, classe, trama, abre=abre_)
    for q in j:
        q.beira, q.zona2, q.pesponto, q.forro = galao, fio_zona, [], forro
        # o galão corre pela frente, pela barra e pelo punho; na cava, onde a manga encontra o tronco, não
        q.contorno = [b for b in beiras(q.obj) if (abs(b[:, 0].mean()) < 0.10 if q is j[0] else abs(b[:, 0].mean()) > 0.36)]
        if estampa and q is j[0]:
            q.estampa = estampa
    al = Alvo(t)
    j += saia(al, cos, barra_, larg_, 14, L, pregas, 0.022, vao=vao, zona=zona, classe=classe, trama=trama, forro=forro, beira=galao, zona2=fio_zona, topo=0.004, corte=corte, estampa=estampa)
    if gola == "pe":
        q = gola_pe(t, zona, alto, 0.075, 0.024, classe, beira=galao)
        q[0].zona2 = fio_zona
        j += q
    elif gola == "lapela":
        j += lapela(al, forro or zona, 0.115, 2.02, abre, classe=classe) + gola_paleto(t, forro or zona, 0.050, classe=classe)
    if canhao:
        for q in beiras(m):
            if abs(q[:, 0].mean()) > 0.5:
                s = "L" if q[:, 0].mean() > 0 else "R"
                k = Peca(canelado(q, J[f"lowerarm01.{s}"] - J[f"wrist.{s}"], 0.110, 1.20, 0.012, 48, 5), canhao, classe, trama=trama, dobra=0.3, beira=galao, zona2=fio_zona, teto=800)
                j.append(k)
    return j, t, m


def pescoco_livre(folga=0.030):
    """Só a volta do pescoço, para gola e cachecol de quem usa casaco aberto."""
    o = corpo_pano(folga, 2.10, 0, 1, 3)
    recorta(o, decote(2.46, 2.555, 0.165))
    return o


def debaixo(zona, j, v=0.10, gola="careca", folga=0.018, barra_=1.76, manga=0.3, trama="tela", classe="pano", estampa=None, zona2=None, alto=0.075, meio=0.16):
    """A blusa que aparece na abertura do casaco. Nas costas e, abaixo da cintura, fora da abertura, o casaco é que veste."""
    b, bt = camisa(zona, manga=manga, barra_=barra_, folga=folga, sobra=0.03, gola=(2.46, 2.555), v=v, trama=trama, costura=False, classe=classe, estampa=estampa, zona2=zona2)
    o = copia(b[0].obj)
    if gola == "alta":
        b += gola_alta(o, zona, alto)
    elif gola == "social":
        b += colarinho(o, zona, 0.035)
    elif gola:
        b += gola_careca(o, zona)
    recorta(b[0].obj, lambda q: np.maximum(np.where((q[:, 2] < 2.53) & (np.abs(q[:, 0]) < 0.24), q[:, 1] - 0.03, -1.0), np.where(q[:, 2] < 1.88, np.abs(q[:, 0]) - meio, -1.0)))
    return por_baixo(b, j), Alvo(bt)


def emblema(alvo, x, z, forma, zona="b", classe="metal", raio=0.06, frente=True, off=0.010, esp=0.010, bojo=0.003, parte="cima", passo_=0.010, pesos=None, borda=0.0, fio_zona=None):
    """Placa recortada: `forma` = contorno em volta de (0, 0), em unidades de `raio`."""
    c = [(u * raio, v * raio) for u, v in forma]
    p = placa(alvo, plano(x, z, frente), c, off, esp, bojo, borda=borda, passo=passo_, alisa_=1)
    out = [Peca(p[0], zona, classe, parte, None, 0, plana=True, pesos=pesos, teto=500)] if p else []
    return out + ([Peca(p[1], fio_zona or zona, "metal", parte, plana=True, pesos=pesos, teto=400)] if len(p or ()) > 1 else [])


def estrela_de(n=5, dentro=0.45, gira_=0.0):
    a = np.linspace(0, 2 * math.pi, 2 * n, endpoint=False) + gira_
    r = np.where(np.arange(2 * n) % 2 == 0, 1.0, dentro)
    return [(math.sin(x) * k, math.cos(x) * k) for x, k in zip(a, r)][::-1]


def disco(n=24, r=1.0):
    return [(math.cos(x) * r, math.sin(x) * r) for x in np.linspace(0, 2 * math.pi, n, endpoint=False)]


def lua(gorda=0.42, n=14, gira_=0.0):
    a = np.linspace(-2.2, 2.2, n)
    fora = np.c_[np.cos(a), np.sin(a)]
    b = np.linspace(2.0, -2.0, n)
    dentro = np.c_[np.cos(b) * 0.78 - gorda, np.sin(b) * 0.80]
    p = np.r_[fora, dentro] * [-1, 1]
    c, s = math.cos(gira_), math.sin(gira_)
    p = p @ np.array([[c, s], [-s, c]])
    area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    return [tuple(q) for q in (p if area > 0 else p[::-1])]


def halo(c, raio, zona="b", n=12, comp=0.16, larg=0.030, classe="metal", parte="costas", pesos="spine01", rumo=(0, 1, 0.0), luz_=None, alterna=0.62, fio=0.012, de=0.0, ate=2 * math.pi, grosso=0.012):
    """Aro com raios de sol, atrás das costas ou da cabeça."""
    b = para(np.asarray(rumo, float), (0, 0, 1))
    c = np.asarray(c, float)
    volta_ = abs(ate - de - 2 * math.pi) < 1e-6
    a = np.linspace(de, ate, 72, endpoint=not volta_)
    em = lambda x, r: c + b[:, 0] * math.sin(x) * r + b[:, 1] * math.cos(x) * r  # noqa: E731
    out = [Peca(tubo(np.array([em(x, raio) for x in a]), fio, 8, volta=volta_, fecha=not volta_), zona, classe, parte, plana=True, pesos=pesos, teto=1200)]
    if luz_:
        out.append(Peca(tubo(np.array([em(x, raio * 0.86) for x in a]), fio * 0.45, 6, volta=volta_, fecha=not volta_), luz_, "luz", parte, plana=True, pesos=pesos, teto=700))
    pts = []
    for i in range(n):
        x = de + (ate - de) * ((i / n) if volta_ else (i + 0.5) / n)
        k = comp * (1 if i % 2 == 0 else alterna)
        d, l_ = em(x, 1) - c, em(x + math.pi / 2, 1) - c
        base = em(x, raio + fio * 0.6)
        w = larg * (1 if i % 2 == 0 else 0.75)
        s = np.array([(-0.02, 0.60), (0.28, 1.0), (1.0, 0.02)])
        lin = [np.array([base + d * k * t + l_ * w * q, base + d * k * t + b[:, 2] * grosso * q, base + d * k * t - l_ * w * q, base + d * k * t - b[:, 2] * grosso * q]) for t, q in s]
        o = aneis(lin, True)
        para_fora(o)
        for f in o.data.polygons:
            f.use_smooth = False
        pts.append(o)
    return out + [Peca(junta(pts), zona, classe, parte, plana=True, pesos=pesos, teto=99999)]


def cauda(pts, raios, zona="a", classe="pano", nome="cauda", juntas=7, parte="cima", trama_=None, pelo=None, comp=0.10, larg=0.026, n=10, fileiras=22, espinho=None, pai="root", dobra=0.2, **k):
    """Rabo que balança, liso, de escama ou com pelo. `raios`: [(ao longo, raio)]."""
    c = curva(pts, 60)
    t = np.linspace(0, 1, 60)
    r = np.interp(t, *np.array(raios, float).T)
    g = Corda(c, pai, nome, juntas)
    out = [Peca(tubo(c, r, 14), zona, classe, parte, trama_, dobra, grade=g, teto=1400, **k)]
    if pelo:
        d = np.gradient(c, axis=0)
        P, N, F = [], [], []
        for i, x in enumerate(np.linspace(0.03, 0.97, fileiras)):
            q = int(x * 59)
            b = para(d[q])
            for y in np.linspace(0, 2 * math.pi, n, endpoint=False) + i * 0.35:
                w = b[:, 0] * math.cos(y) + b[:, 1] * math.sin(y)
                P.append(c[q] + w * r[q])
                N.append(w)
                F.append(d[q] / np.linalg.norm(d[q]) + w * 0.35)
        q = pelagem(np.array(P), np.array(N), np.array(F), comp, larg, 2, pelo, parte, "root", cai=0.05, solta=0.25)
        q.grade = g
        out.append(q)
    if espinho:
        z, alto, m = espinho
        d = np.gradient(c, axis=0)
        P = [c[int(x * 59)] + [0, 0, 0] for x in np.linspace(0.05, 0.92, m)]
        N = []
        for x in np.linspace(0.05, 0.92, m):
            e = d[int(x * 59)] / np.linalg.norm(d[int(x * 59)])
            up = np.array([0, 0.55, 0.85])
            N.append(up - e * (up @ e))
        P = [p + np.array(v) / np.linalg.norm(v) * np.interp(x, *np.array(raios, float).T) * 0.8 for p, v, x in zip(P, N, np.linspace(0.05, 0.92, m))]
        q = espinhos(P, N, alto * np.interp(np.linspace(0, 1, m), (0, 0.3, 1), (0.8, 1.0, 0.45)), alto * 0.22, z, "osso", parte)
        for x in q:
            x.grade = g
        out += q
    return out


def fofo(caminho, r, zona="w", volta=False, grade=None, pesos=None, parte="cima", semente=1, cheio=0.62, teto=1600, treme=0.18):
    """Rolo de pelúcia: bolinhas ao longo do caminho, fundidas numa superfície só. Serve para barra, punho, gola e pompom."""
    c = np.asarray(caminho, float)
    c = np.r_[c, c[:1]] if volta else c
    comp = np.linalg.norm(np.diff(c, axis=0), axis=1).sum()
    n = max(int(comp / (r * cheio)), 4)
    p = refaz(c, n + 1)[: n if volta else n + 1]
    k = np.random.default_rng(semente)
    o = funde(junta([esfera(q + k.normal(0, r * 0.12, 3), r * k.uniform(1 - treme, 1 + treme), 8, 6) for q in p]), r * 0.30, 2)
    return Peca(o, zona, "pano", parte, plana=True, grade=grade, pesos=pesos, sombra=0.5, tom=lambda co: 0.94 + 0.13 * ruido(co, 1.1 / r, 2), teto=teto)


def pompom(c, r, zona="w", parte="cima", pesos=None, grade=None, n=46):
    c = np.asarray(c, float)
    i = np.arange(n) + 0.5
    z, f = 1 - 2 * i / n, i * 2.39996
    d = np.c_[np.sin(f) * np.sqrt(1 - z * z), np.cos(f) * np.sqrt(1 - z * z), z]
    o = funde(junta([esfera(c, r * 0.82, 14, 10)] + [esfera(c + q * r * 0.72, r * 0.27, 7, 5) for q in d]), r * 0.085, 2)
    return Peca(o, zona, "pano", parte, plana=True, grade=grade, pesos=pesos, sombra=0.5, tom=lambda co: 0.94 + 0.13 * ruido(co, 1.2 / (r * 0.3), 2), teto=1400)


def riscas_no(qual, s, linhas, zona="n", alvo=None, off=0.030, raio=0.0055, parte="cima", **k):
    return neon([risco_no_membro(qual, s, q, alvo, off, **k) for q in linhas], zona, raio, parte)


__all__ = [n for n in dir() if not n.startswith("__")]
