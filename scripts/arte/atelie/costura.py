"""Costura: as peças de pano que quase toda roupa usa. Cada função devolve objetos; quem monta a roupa dá cor e tecido."""

from grava import *  # noqa: F403

NUCA = J["neck01"]
FUNDO = float(C.quadril)  # altura do quadril


def eixo_braco(lado):
    a, b = J[f"lowerarm01.{lado}"], J[f"wrist.{lado}"]
    return b, (b - a) / np.linalg.norm(b - a), float(np.linalg.norm(b - a))


def longe_no_braco(p):
    """De 0 (ombro) a 1 (cotovelo) a 2 (pulso), macio; fora do braço, bem negativo."""
    out = np.full(len(p), -1.0)
    for lado, s in (("L", 1), ("R", -1)):
        a, b, c = J[f"upperarm01.{lado}"], J[f"lowerarm01.{lado}"], J[f"wrist.{lado}"]
        u, v = b - a, c - b
        # do lado de dentro, a mais de um palmo do eixo do braço já é o tronco
        dentro = np.array([u[2] * s, 0, -u[0] * s]) / np.hypot(u[0], u[2])
        m = (p[:, 0] * s > 0.20) & ((p - a) @ dentro < 0.135)
        q = p[m]
        t0, t1 = (q - a) @ u / (u @ u), (q - b) @ v / (v @ v)
        # no cotovelo, a divisa é o plano do meio
        w = u / np.linalg.norm(u) + v / np.linalg.norm(v)
        depois = (q - b) @ w > 0
        out[m] = np.where(depois, 1 + np.maximum(t1, 0), np.minimum(t0, 1))
    return out


def longe_na_perna(p):
    """De 0 (virilha) a 1 (joelho) a 2 (tornozelo)."""
    joelho, topo, pe = J["lowerleg01.L"][2], J["upperleg01.L"][2], J["foot.L"][2]
    z = p[:, 2]
    return np.where(z > joelho, (topo - z) / (topo - joelho), 1 + (joelho - z) / (joelho - pe))


def decote(frente=2.46, tras=2.55, raio=0.17, v=0.0):
    """Corte do pescoço: mais baixo na frente. `v` desce em bico."""

    def f(p):
        x, y, z = p.T
        alto = frente + (tras - frente) * np.clip((y + 0.09) / 0.20, 0, 1)
        if v:
            alto = alto - v * np.clip(1 - np.abs(x) / 0.12, 0, 1) * (y < 0.02)
        r = np.hypot(x, y - 0.02)
        return np.minimum(z - alto, (raio - r) * 2 if not v else np.where(y < 0, 0.2 - np.abs(x), raio - r) * 2)

    return f


def corpo_pano(folga, z0, manga=2.0, levels=1, liso_=2, perna=None):
    """A casca do tronco com mangas até `manga` (0 = sem) e barra em `z0`, já cortada reta."""
    z = C.v[:, 2]
    braco = np.where(C.braco + C.mao > 0.35, C.tb, 0)
    mask = (C.cabeca < 0.3) & (C.pe < 0.5) & (z > z0 - 0.10) & (braco < manga + 0.25 if manga < 2 else C.dedo < 0.05)
    if perna is None:
        mask &= z > FUNDO - 0.34
    o = casca(mask, folga, levels, liso_)
    recorta(o, lambda p: z0 - p[:, 2])
    if manga <= 0:
        ombro = abs(J["upperarm01.L"][0])
        recorta(o, lambda p: np.abs(p[:, 0]) - (ombro - 0.02 + manga * -0.05) - 0.10 * np.clip(2.36 - p[:, 2], 0, 0.3) * -1 if False else np.maximum(longe_no_braco(p) - 0.0, np.abs(p[:, 0]) - ombro - 0.02))
    elif manga < 2.2:
        recorta(o, lambda p: longe_no_braco(p) - manga)
    return o


def pernas_pano(folga, cos=1.93, barra_=2.0, levels=1, liso_=1):
    """A casca do quadril às canelas. `barra_`: até onde vai na perna (1 joelho, 2 tornozelo)."""
    z = C.v[:, 2]
    mask = (C.braco < 0.3) & (C.mao < 0.2) & (z < cos + 0.10) & (C.pe < 0.75)
    o = casca(mask, folga, levels, liso_)
    recorta(o, lambda p: p[:, 2] - cos)
    recorta(o, lambda p: longe_na_perna(p) - barra_)
    return o


def perto_de(*alvos):
    """1 nos pontos junto a estas beiras (listas de pontos), 0 longe: para prender o pano."""
    t = cKDTree(np.concatenate(alvos))
    return lambda p, r=0.03: 1.0 if t.query(np.array(p[:]))[0] < r else 0.0


def solta_barra(o, folga=0.046, ate=1.93):
    """A barra da blusa fica por fora da calça."""
    co = pontos(o)
    for i in np.where((co[:, 2] < ate) & (np.abs(co[:, 0]) < 0.36))[0]:
        at, n, _, d = C.miolo.find_nearest(Vector(co[i]))
        if n is not None and abs(n[2]) < 0.9:  # para os lados: a barra não sobe nem desce
            n = Vector((n[0], n[1], 0)).normalized()
        f = folga * float(np.interp(co[i, 2], (ate - 0.12, ate), (1, 0.3)))
        if at is not None and (Vector(co[i]) - at).dot(n) < f and d < 0.2:
            co[i] = at + n * f
    move(o, co)
    return alisa_onde(o, lambda p: passo(ate + 0.02, ate - 0.10, p[:, 2]) * (np.abs(p[:, 0]) < 0.36), 6)


def alisa_onde(o, quanto, voltas=6):
    """Amacia só uma região, sem mexer nas beiras. `quanto(p)`: de 0 a 1."""
    co, tri = pontos(o), triangulos(o)
    m = vizinhos(tri, len(co))
    preso = np.zeros(len(co), bool)
    t = cKDTree(co)
    for q in beiras(o):
        preso[t.query(q)[1]] = True
    w = (np.asarray(quanto(co), float) * ~preso)[:, None]
    for _ in range(voltas):
        co = co + w * 0.6 * (m @ co - co)
    return move(o, co)


def cai(o, sobra, quadros=26, r=0.03, mais=None, **k):
    """Simula com as beiras costuradas no lugar."""
    b = perto_de(*beiras(o))
    simula(o, sobra, (lambda p: max(b(p, r), mais(p))) if mais else (lambda p: b(p, r)), quadros, **k)
    return o


def canelado(linha, rumo, alto=0.06, aperta=0.86, gordo=0.016, n=72, voltas=5, dentro=True):
    """Punho, barra ou gola de malha canelada a partir da beira do pano."""
    p = anel(linha, n)
    rumo = np.asarray(rumo, float) / np.linalg.norm(rumo)
    c = p.mean(0)
    torta = np.outer((p - c) @ rumo, rumo)  # nasce na beira como ela é, e chega reta embaixo
    fora = p - c - torta
    un = fora / np.linalg.norm(fora, axis=1, keepdims=True)
    out = [p - rumo * 0.006 - un * 0.004]
    for t in np.linspace(0, 1, voltas):
        k = 1 + (aperta - 1) * passo(0, 0.7, t)
        out.append(c + torta * (1 - passo(0, 0.9, t)) + fora * k + un * gordo * math.sin(math.pi * (0.12 + 0.76 * t)) + rumo * alto * t)
    if dentro:
        out.append(c + fora * aperta * 0.93 + rumo * (alto - 0.006))
        out.append(c + fora * aperta * 0.90 + rumo * alto * 0.4)
    return virada(aneis(out), c)


def botao(p, n, raio=0.013, alto=0.006):
    o = torno([(raio * 0.9, 0), (raio, alto * 0.4), (raio * 0.86, alto), (raio * 0.62, alto * 0.8), (raio * 0.5, alto * 0.72)], 14)
    return move(o, pontos(o) @ para(n).T + p)


def pe(folga=0.010, cano=0.0, bico=0.0, largo=0.0, levels=1):
    """A casca do pé (com o cano até `cano`, em altura) dos dois lados. `bico`: quanto a ponta avança."""
    z = C.v[:, 2]
    topo = max(cano, 0.30)
    mask = (z < topo + 0.10) & (C.pe + C.perna > 0.5)
    o = casca(mask, folga, levels, 2)
    co = pontos(o)
    for s in (1, -1):
        m = (co[:, 0] * s > 0) & (co[:, 2] < 0.24)
        y0, y1 = co[m, 1].min(), co[m, 1].max()
        t = np.clip((y0 + 0.17 - co[m, 1]) / 0.17, 0, 1)
        cx = co[m, 0].mean()
        q = co[m]
        q[:, 1] -= bico * t**1.5
        q[:, 0] = cx + (q[:, 0] - cx) * (1 + largo * np.clip(1 - np.abs(q[:, 1] - (y0 + 0.12)) / 0.16, 0, 1))
        co[m] = q
    co[:, 2] = np.maximum(co[:, 2], 0.012)
    return move(o, co)


def contorno_do_pe(o, lado, folga=0.012, z=0.10):
    """O desenho da sola: a sombra do calçado no chão."""
    from shapely.geometry import MultiPoint

    co = pontos(o)
    q = co[(co[:, 0] * lado > 0) & (co[:, 2] < z)][:, :2]
    dentro = MultiPoint(q).convex_hull
    # a cintura do pé é mais fina do lado de dentro
    p = np.array(dentro.buffer(folga).exterior.coords)[:-1]
    c = p.mean(0)
    y0, y1 = p[:, 1].min(), p[:, 1].max()
    t = (p[:, 1] - y0) / (y1 - y0)
    interno = (p[:, 0] - c[0]) * lado < 0
    p[interno, 0] += lado * 0.020 * np.exp(-(((t[interno] - 0.60) / 0.16) ** 2))
    return Polygon(p).buffer(0.01).buffer(-0.01)


def sola(poly, z0, z1, sai=0.0, seg=3, salto=0.0, bico=0.0):
    """Camada de sola entre duas alturas; `salto` levanta o calcanhar, `bico` a ponta."""
    q = poly.buffer(sai)
    n = 72
    e = q.exterior
    p = np.array([e.interpolate(k / n, normalized=True).coords[0] for k in range(n)])
    c = p.mean(0)
    y0, y1 = p[:, 1].min(), p[:, 1].max()
    t = (p[:, 1] - y0) / (y1 - y0)
    base = z0 + salto * passo(0.55, 0.78, t) + bico * (1 - passo(0, 0.25, t))
    r = min((z1 - z0) * 0.35, 0.010)
    out = []
    for dz, enc in ((0, r), (r, 0), ((z1 - z0) * 0.5, -r * 0.2), (z1 - z0 - r, 0), (z1 - z0, r)):
        k = 1 - enc / max(np.hypot(*(p - c).T).mean(), 1e-3)
        out.append(np.c_[c + (p - c) * k, base + dz])
    o = aneis([np.c_[c + (out[0][:, :2] - c) * 0.6, base], *out, np.c_[c + (out[-1][:, :2] - c) * 0.6, out[-1][:, 2]]], True)
    return para_fora(o)


def so_tronco(o):
    """Uma cópia do pano sem as mangas, para medir cintura e peito."""
    q = copia(o)
    x = abs(J["upperarm01.L"][0]) + 0.02
    recorta(q, lambda p: np.where(p[:, 2] < 2.30, np.abs(p[:, 0]) - x - 0.03, np.abs(p[:, 0]) - x))
    return q


def cinto(alvo, z=1.80, alto=0.055, grossa=0.012, inclina=0.0, folga=0.004):
    """Uma volta de couro na cintura. Devolve a tira e o meio da frente (ponto, normal)."""
    p, n = [], []
    for a in np.linspace(0, 2 * math.pi, 96, endpoint=False):
        w = np.array([math.sin(a), -math.cos(a), 0])
        h, m = alvo.raio(w * rente(z) + [0, 0.02, z + inclina * w[1]], -w)
        p.append(h if h is not None else w * 0.2 + [0, 0.02, z])
        n.append(w)
    p, n = np.array(p), np.array(n)
    r = np.linalg.norm(p[:, :2] - [0, 0.02], axis=1)
    # a cinta não entra nas pregas: fica na envoltória
    for _ in range(3):
        r = np.maximum(r, (np.roll(r, 3) + np.roll(r, -3)) / 2 * 0.999)
    for _ in range(6):
        r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    p[:, :2] = [0, 0.02] + n[:, :2] * (r + folga)[:, None]
    p[:, 2] = z + inclina * n[:, 1]
    return fita(p, n, alto, grossa, volta=True), (p[0] + n[0] * grossa, n[0])


def fivela(p, n, larg=0.075, alto=0.070, fio=0.008):
    b = para(n)
    q = np.array([(-larg / 2, -alto / 2), (larg / 2, -alto / 2), (larg / 2, alto / 2), (-larg / 2, alto / 2)])
    q = np.array(Polygon(q).buffer(-0.012).buffer(0.012).exterior.coords)[:-1]
    anel_ = p + q[:, :1] * b[:, 0] + q[:, 1:] * b[:, 1] + n * fio * 0.6
    a = tubo(anel_, fio, 8, volta=True)
    c = tubo(np.array([p + b[:, 0] * -larg * 0.45 + n * fio, p + b[:, 0] * larg * 0.52 + n * fio * 1.8]), fio * 0.6, 6)
    return junta([a, c])


def linha_em_volta(o, f, n=None):
    """A linha onde `f` = 0 na superfície: serve de costura sem cortar o pano."""
    q = marca(copia(o), f)
    bm = bmesh.new()
    bm.from_mesh(q.data)
    co = np.array([v.co[:] for v in bm.verts])
    val = np.abs(np.asarray(f(co), float))
    es = [(e.verts[0].co[:], e.verts[1].co[:]) for e in bm.edges if val[e.verts[0].index] < 2e-3 and val[e.verts[1].index] < 2e-3]
    bm.free()
    bpy.data.objects.remove(q)
    return [np.array(e) for e in es]


__all__ = [n for n in dir() if not n.startswith("__")]
