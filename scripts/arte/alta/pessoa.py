"""O rosto de cada um: pele pintada, olhos com volume, cílios, sobrancelha, dentes, e cabelo penteado por guias."""

from oficina import *  # noqa: F403
from rua import veste

S = F.ALTURA
_CIMA = np.array([0, 0, B.lift])  # a pose encosta a sola no chão


def do_repouso(p):
    """Da malha original para a pose: a cabeça só anda junto, sem girar."""
    return np.asarray(p, float) * S + _CIMA + _desvio


_testa = np.argmax(B.neck * (EU["verts"][:, 2]))
_desvio = B.verts[_testa] - EU["verts"][_testa] * S - _CIMA
EXPR = [k[2:] for k in EU if k.startswith("x_")]
MOVE = {n: EU[f"x_{n}"].astype(float) * S for n in EXPR}
CABECA = B.neck > 0.85
_t = B.verts[CABECA]
OLHO = {1: np.r_[do_repouso(EU["olho_e"][:3]), EU["olho_e"][3] * S], -1: np.r_[do_repouso(EU["olho_d"][:3]), EU["olho_d"][3] * S]}
_boca = do_repouso(EU["dente"]).mean(0)
ALTO = _t[:, 2].max()
FUNDO = B.verts[(B.neck > 0.6) & (B.verts[:, 1] < _boca[1] + 0.02)][:, 2].min() if ((B.neck > 0.6) & (B.verts[:, 1] < _boca[1] + 0.02)).any() else _boca[2] - 0.09
QUEIXO = _boca[2] - 0.095
TAM = ALTO - QUEIXO  # do queixo ao alto
CENTRO = np.array([0, (_t[:, 1].min() + _t[:, 1].max()) / 2 + 0.01, OLHO[1][2] + TAM * 0.10])
_ray = BVHTree.FromPolygons([tuple(v) for v in B.verts], FACES)
_perto = cKDTree(B.verts)


def cranio(az, el):
    """Ponto e direção na cabeça; az 0 é a frente e cresce para a esquerda dela; el 90 é o alto."""
    a, e = math.radians(az), math.radians(el)
    way = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])
    hit = _ray.ray_cast(Vector(CENTRO + way * 1.0), Vector(-way), 1.0)
    return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (CENTRO + way * 0.15, way)


def expressa(obj):
    """O que está grudado no rosto acompanha as expressões."""
    d, i = _perto.query(pontos(obj), 6)
    w = 1 / (d + 0.004)
    w /= w.sum(1, keepdims=True)
    for n in EXPR:
        a = obj.data.attributes.new(f"x_{n}", "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", (MOVE[n][i] * w[..., None]).sum(1).astype(np.float32).ravel())
    return obj


def _cor(obj, rgb):
    layer = obj.data.attributes.new("tinta", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.c_[rgb, np.ones(len(rgb))].astype(np.float32).ravel())
    return obj


def mancha(p, c, r, forca=1.0):
    """Uma mancha macia em volta de `c`, com raio por eixo."""
    d = np.linalg.norm((p - np.asarray(c)) / np.asarray(r), axis=1)
    return np.clip(1 - d, 0, 1) ** 1.0 * forca


def pele(mask, cor, labio, sombra=0.5, blush=0.35, extra=None, olheira=0.5, fina=False):
    """A pele à mostra: tom com sangue nas pontas, lábio, olho fundo e o que `extra(p, rgb)` pintar."""
    keep = [f for f in FACES if all(mask[i] for i in f)]
    use = sorted({i for f in keep for i in f})
    at = {i: k for k, i in enumerate(use)}
    p = B.verts[use]
    obj = objeto(p, [[at[i] for i in f] for f in keep], "pele")
    if fina:  # tronco à mostra: mais pontos para a pintura do músculo
        divide(obj, 1)
        p = pontos(obj)
        borda_ = np.clip((B.neck[_perto.query(p)[1]] - 0.35) / 0.15, 0, 1)
        move(obj, p - normais(obj) * (0.005 * borda_)[:, None])  # some por baixo da pele do pescoço
        p = pontos(obj)
    base = np.tile(np.asarray(cor, float), (len(p), 1))
    mix = lambda rgb, k, c: rgb * (1 - k[:, None]) + np.asarray(c, float) * k[:, None]  # noqa: E731
    sangue = np.asarray(cor) * np.array([1.02, 0.62, 0.55])
    fundo = np.asarray(cor) * np.array([0.60, 0.40, 0.42])
    rgb = base
    for s in (1, -1):
        e = OLHO[s]
        rgb = mix(rgb, mancha(p, e[:3] + [s * 0.052, -0.02, -0.075], (0.075, 0.12, 0.052), blush), sangue)
        rgb = mix(rgb, mancha(p, e[:3] + [s * 0.004, -0.03, 0.020], (e[3] * 2.0, 0.08, e[3] * 1.25), sombra), fundo)
        rgb = mix(rgb, mancha(p, e[:3] + [0, -0.03, -0.030], (e[3] * 1.7, 0.08, e[3] * 0.9), olheira * 0.6), fundo)
    nariz = p[np.argmin(np.where(np.abs(p[:, 0]) < 0.03, p[:, 1], 9))]
    rgb = mix(rgb, mancha(p, nariz, (0.040, 0.05, 0.030), blush * 0.7), sangue)
    lado = np.abs(p[:, 0])
    rgb = mix(rgb, np.clip((lado - TAM * 0.27) / 0.03, 0, 1) * (p[:, 2] > QUEIXO) * blush * 0.6, sangue)  # orelha
    # lábio: a faixa saliente em volta do corte da boca
    frente = p[:, 1] < _boca[1] - 0.004
    corte = LABIO
    dz = (p[:, 2] - corte[2]) / np.where(p[:, 2] > corte[2], corte[4], corte[5])
    dx = p[:, 0] / corte[3]
    k = np.clip((1.02 - np.sqrt(dz**2 + dx**2)) / 0.18, 0, 1) * frente
    rgb = mix(rgb, k * labio[1], labio[0])
    if extra:
        rgb = extra(p, rgb, mix)
    _cor(obj, np.clip(rgb, 0, 1))
    obj["cor"], obj["tipo"] = "#ffffff", "pele"
    if fina:
        obj["presa"] = "fina"
        return obj
    for n in EXPR:
        a = obj.data.attributes.new(f"x_{n}", "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", MOVE[n][use].astype(np.float32).ravel())
    obj["presa"] = "corpo"
    ids = obj.data.attributes.new("vivo", "INT", "POINT")
    ids.data.foreach_set("value", use)
    return obj


def _largura(z):
    """Meia largura da boca: até onde a expressão de boca aberta separa os lábios."""
    m = np.linalg.norm(MOVE["grito"], axis=1)
    near = CABECA & (np.abs(B.verts[:, 2] - z) < 0.010) & (B.verts[:, 1] < _boca[1] + 0.03)
    x = np.abs(B.verts[near][:, 0])
    k = m[near] > m[near].max() * 0.45
    return float(np.clip(x[k].max() if k.any() else 0.05, 0.036, 0.066)) * 0.92


def _labio():
    """Onde está a boca: altura do corte, largura e altura de cada lábio (medidos na malha)."""
    move = np.linalg.norm(MOVE["grito"], axis=1)
    near = np.where((np.abs(B.verts[:, 0]) < 0.012) & CABECA & (B.verts[:, 1] < _boca[1]) & (np.abs(B.verts[:, 2] - _boca[2]) < 0.07))[0]
    p = B.verts[near]
    order = np.argsort(p[:, 2])
    dz = MOVE["grito"][near][order][:, 2]
    zs = p[order][:, 2]
    k = int(np.argmax(np.diff(dz))) if len(dz) > 2 else 0
    corte = (zs[k] + zs[min(k + 1, len(zs) - 1)]) / 2
    _ = move
    return np.array([0, 0, corte, _largura(corte), 0.0165 * TAM / 0.45, 0.021 * TAM / 0.45])


LABIO = _labio()


def olhos(iris, fundo="#f2eee9", pupila="#0b0a10", tamanho=0.50, fenda=False, olha=(0.0, 0.0)):
    """Globo com a íris funda, anel escuro, claridade embaixo e dois brilhos."""
    out = []
    cor, branco, negro = linear_(iris), linear_(fundo), linear_(pupila)
    for s in (1, -1):
        c, r = OLHO[s][:3], OLHO[s][3] * 0.985
        rings, segs = 54, 72
        verts, rgb, faces = [], [], []
        gaze = np.array([olha[0] - s * 0.05, -1, olha[1]])
        gaze /= np.linalg.norm(gaze)
        u = np.cross(gaze, [0, 0, 1.0])
        u /= np.linalg.norm(u)
        w = np.cross(u, gaze)
        lim = math.radians(100)
        ir = math.asin(tamanho)
        for i in range(rings + 1):
            t = (i / rings) ** 0.9 * lim
            for k in range(segs):
                a = 2 * math.pi * k / segs
                x, y = math.sin(t) * math.cos(a), math.sin(t) * math.sin(a)
                q = min(t / ir, 9)
                deep = 0.10 * (1 - q**2) if q < 1 else 0  # a íris é um prato
                verts.append(c + r * (u * x + w * y + gaze * (math.cos(t) - deep)))
                if q < 1:
                    pq = abs(math.cos(a)) * q / 0.16 + abs(math.sin(a)) * q / 0.85 if fenda else q / 0.40
                    raio = 0.5 + 0.5 * math.sin(a * 17) * math.sin(a * 7 + 1)
                    luz = np.clip(0.5 - y / tamanho * 0.75, 0, 1)
                    col = cor * (0.40 + 1.25 * luz**1.4) * (0.85 + 0.25 * raio)
                    col = col * (1 - 0.80 * np.clip((q - 0.80) / 0.14, 0, 1))
                    col = negro if pq < 1 else col * (0.35 + 0.65 * min((pq - 1) / 0.25, 1))
                    for bx, by, br in ((-0.36, 0.40, 0.21), (0.32, -0.42, 0.10)):
                        if math.hypot(x / tamanho - bx, y / tamanho - by) < br:
                            col = np.array([1.0, 1.0, 1.0]) * 1.0
                else:
                    borda = np.clip((q - 1) / 0.06, 0, 1)
                    canto = np.clip((abs(x) - 0.70) / 0.35, 0, 1)
                    col = (cor * 0.05) * (1 - borda) + branco * borda * (1 - canto * np.array([0.10, 0.38, 0.36]))
                rgb.append(col * (1 - 0.55 * np.clip((y - 0.10) / 0.45, 0, 1)))  # sombra da pálpebra
        for i in range(rings):
            for k in range(segs):
                faces.append((i * segs + k, i * segs + (k + 1) % segs, (i + 1) * segs + (k + 1) % segs, (i + 1) * segs + k))
        obj = objeto(verts, faces, "olho")
        _para_fora_(obj)
        _cor(obj, np.clip(np.array(rgb), 0, 1))
        obj["cor"], obj["tipo"], obj["presa"] = "#ffffff", "olho", "head"
        out.append(obj)
    return out


def _para_fora_(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.dot(f.calc_center_median() - Vector(pontos(obj).mean(0))) for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    liso(obj)


def linear_(h):
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _pronto(nome, cor, tipo, esp, vale=None):
    p = do_repouso(EU[nome])
    obj = objeto(p, [f for f in EU[nome + "_f"] if vale is None or all(vale(p[i]) for i in f)], nome)
    for n in EXPR:
        a = obj.data.attributes.new(f"x_{n}", "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", (EU[f"{nome}_x_{n}"] * S).astype(np.float32).ravel())
    if esp:
        espessa(obj, esp, 0)
    return veste(obj, cor, tipo, presa="head")


def cilios(cor="#120e14", peso=1.0):
    """A linha grossa da pálpebra de cima e a fina de baixo, a partir do contorno real do olho."""
    out = [_pronto("cilio", cor, "traco", 0.0022, lambda q: q[2] > OLHO[1][2])]
    for s in (1, -1):
        edge = _palpebra(s)
        for cima, linha in edge.items():
            n = len(linha)
            t = np.linspace(0, 1, n)
            fat = (0.0046 if cima else 0.0013) * peso * np.sin(np.clip(t * 0.86 + 0.10, 0, 1) * math.pi) ** 0.5
            fat = fat * (0.65 + 0.75 * t if cima else 0.6 + 0.6 * t)
            if cima:  # o canto de fora passa do olho
                tip = linha[-1] + (linha[-1] - linha[-4]) * 0.85 + [0, 0.004, 0.006]
                linha = np.r_[linha, [tip]]
                fat = np.r_[fat, 0.0006]
            obj = tubo(linha, np.maximum(fat, 0.0005), 8, "traco")
            out.append(expressa(veste(obj, cor, "traco", presa="head")))
    return out


def _palpebra(s):
    """Contorno da abertura: onde a pele encontra o globo, visto de frente."""
    c, r = OLHO[s][:3], OLHO[s][3]
    out = {True: [], False: []}
    xs = np.linspace(-1.5, 1.5, 90) * r
    top, low = [], []
    for x in xs:
        zs = np.linspace(-1.1, 1.1, 90) * r
        see = []
        for z in zs:
            hit = _ray.ray_cast(Vector((c[0] + x, c[1] - 0.5, c[2] + z)), Vector((0, 1, 0)), 2)
            ball = c[1] - math.sqrt(max(r * r - x * x - z * z, 0)) if x * x + z * z < r * r else 9
            see.append((hit[0] is None or hit[0].y > ball - 0.0005) and ball < 9)
        ids = np.where(see)[0]
        if len(ids) > 2:
            low.append((x, zs[ids[0]]))
            top.append((x, zs[ids[-1]]))
    for cima, line in ((True, top), (False, low)):
        line = np.array(line if s > 0 else line[::-1])
        for _ in range(6):
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
        pts = []
        for x, z in line:
            hit = _ray.ray_cast(Vector((c[0] + x, c[1] - 0.5, c[2] + z + (0.004 if cima else -0.003))), Vector((0, 1, 0)), 2)
            y = hit[0].y if hit[0] else c[1] - r
            pts.append((c[0] + x, min(y, c[1] - math.sqrt(max(r * r - x * x - z * z, 0))) - 0.001, c[2] + z + (0.002 if cima else -0.001)))
        out[cima] = np.array(pts)
        for _ in range(4):
            out[cima][1:-1] = (out[cima][:-2] + 2 * out[cima][1:-1] + out[cima][2:]) / 4
    return out


def sobrancelhas(cor, grossa=0.013, dentro=0.0, fora=0.0, alto=0.0, comprida=1.0, falha=None):
    """Um traço de pincel por olho: cheio perto do nariz, em ponta do outro lado. `falha`: (lado, de, até)."""
    out = []
    for s in (1, -1):
        c, r = OLHO[s][:3], OLHO[s][3]
        arc = []
        for t in np.linspace(0, 1, 40):
            x = c[0] - s * r * 0.86 + s * r * 2.15 * comprida * t
            z = c[2] + r * (0.80 + alto) + r * (0.42 * math.sin(min(t / 0.75, 1) * math.pi / 2) - 0.50 * max(t - 0.66, 0)) + dentro * (1 - t) + fora * t
            hit = _ray.ray_cast(Vector((x, c[1] - 0.6, z)), Vector((0, 1, 0)), 2)
            arc.append((np.array(hit[0]), np.array(hit[1])) if hit[0] else arc[-1])
        p, n = np.array([a for a, _ in arc]), np.array([b for _, b in arc])
        for _ in range(8):
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
            n[1:-1] = (n[:-2] + 2 * n[1:-1] + n[2:]) / 4
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        tang = np.gradient(p, axis=0)
        tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
        up = np.cross(n, tang)
        up *= np.sign(up[:, 2:3] + 1e-9)
        t = np.linspace(0, 1, 40)
        wide = grossa * (0.72 + 0.28 * np.sin(np.minimum(t / 0.22, 1) * math.pi / 2)) * np.clip(1 - np.maximum(t - 0.22, 0) / 0.78, 0, 1) ** 0.85
        partes = [(0.0, 1.0)] if not (falha and s == falha[0]) else [(0.0, falha[1]), (falha[2], 1.0)]
        for a, b in partes:
            k = (t >= a) & (t <= b)
            out.append(expressa(veste(_fita((p + n * 0.0035)[k], up[k], n[k], wide[k], 0.0022), cor, "traco", presa="head")))
    return out


def _fita(p, lado, fora, larg, alto):
    """Um fio largo: chato embaixo, arredondado em cima."""
    prof = [(-1, 0), (-0.55, 0.75), (0, 1), (0.55, 0.75), (1, 0), (0, -0.3)]
    m, verts, faces = len(prof), [], []
    for a, u, n, w in zip(p, lado, fora, np.maximum(larg, 0.0004)):
        verts += [a + u * x * w + n * y * alto * min(1, w / 0.004) for x, y in prof]
    for i in range(len(p) - 1):
        for k in range(m):
            faces.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    obj = objeto(verts, faces, "fita")
    uv_grade(obj, m, np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))], float(np.max(larg)) * 2.6)
    _para_fora_(obj)
    return obj


def boca():
    """Dentes e língua, para quando ela abrir."""
    return [_pronto("dente", "#efe9df", "dente", 0), _pronto("lingua", "#8d3b3d", "traco", 0)]


# ---------------------------------------------------------------------------
# Cabelo por guias: cada mecha nasce no couro, segue um fluxo, sente o peso e não entra no corpo.
# ---------------------------------------------------------------------------

_obst = [_ray]


def desvia_de(obj):
    """O cabelo também cai por cima desta peça."""
    _obst.append(BVHTree.FromPolygons([tuple(p) for p in pontos(obj)], [tuple(p.vertices) for p in obj.data.polygons]))


def guia(az, el, rumo, comp, peso=0.3, solta=0.02, onda=0.0, fase=0.0, passos=26, vento=(0, 0, 0), rente=0.010):
    """O caminho de uma mecha: `rumo` é a direção de saída (x, y, z); `peso` puxa para baixo; negativo ergue."""
    p, n = cranio(az, el)
    d = np.asarray(rumo, float)
    d = d - n * min(d @ n, 0)
    d /= np.linalg.norm(d)
    path = [p - n * 0.004]
    step = comp / passos
    q = p + n * rente
    for i in range(passos):
        t = i / passos
        d = d + np.array([0, 0, -peso]) * (0.25 + t) * 0.30 + np.asarray(vento) * t * 0.12
        d /= np.linalg.norm(d)
        q = q + d * step
        lift = rente + solta * min(t * 2.2, 1)
        for tree in _obst:
            at, m, _, _ = tree.find_nearest(Vector(q))
            if at is None:
                continue
            m = np.array(m)
            gap = (q - np.array(at)) @ m
            if gap < lift and np.linalg.norm(q - np.array(at)) < 0.16:
                q = np.array(at) + m * lift
                d = d - m * min(d @ m, 0)
                d /= np.linalg.norm(d) + 1e-9
        path.append(q.copy())
    path = np.array(path)
    for _ in range(3):
        path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
    if onda:
        t = np.linspace(0, 1, len(path))
        tang = np.gradient(path, axis=0)
        tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
        side = np.cross(tang, path - CENTRO)
        side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
        path = path + side * (np.sin(t * 7 + fase) * onda * t)[:, None]
    return path


def mecha(path, larg, grossa=0.36, torce=0.0, afina=0.42, semente=0.0, sulcos=True):
    """Mecha larga com crista e dois sulcos, que termina em ponta."""
    n = len(path)
    ts = np.linspace(0, 1, n)
    tang = np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    prof = [(-1, 0.0), (-0.72, 0.52), (-0.40, 0.70), (-0.30, 0.62), (0.05, 1.0), (0.36, 0.72), (0.46, 0.78), (0.76, 0.46), (1, 0.0), (0.4, -0.30), (-0.4, -0.30)] if sulcos else [(-1, 0), (-0.86, 0.42), (-0.55, 0.78), (-0.18, 0.97), (0.22, 0.96), (0.58, 0.76), (0.87, 0.40), (1, 0), (0.45, -0.28), (-0.45, -0.28)]
    m, verts, faces, fio = len(prof), [], [], []
    last = None
    for i, (p, t) in enumerate(zip(path, tang)):
        out = p - CENTRO
        out[2] *= 0.6
        out = out - t * (out @ t)
        if last is not None:
            out = out / (np.linalg.norm(out) + 1e-9) * 0.35 + (last - t * (last @ t)) * 0.65
        out /= np.linalg.norm(out) + 1e-9
        last = out
        side = np.cross(t, out)
        k = torce * ts[i]
        a, b = side * math.cos(k) + out * math.sin(k), out * math.cos(k) - side * math.sin(k)
        w = larg * (0.55 + 0.45 * math.sin(min(ts[i] / 0.35, 1) * math.pi / 2)) * max(1 - max(ts[i] - afina, 0) / (1 - afina), 0) ** 0.75 + 0.0007
        verts += [p + a * x * w + b * y * w * grossa for x, y in prof]
        fio += [(k_ / m, ts[i], semente) for k_ in range(m)]
    for i in range(n - 1):
        for k in range(m):
            faces.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    faces.append(tuple(range((n - 1) * m, n * m)))
    faces.append(tuple(range(m))[::-1])
    obj = objeto(verts, faces, "mecha")
    uv_grade(obj, m, np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))], larg * 2.5)
    layer = obj.data.attributes.new("fio", "FLOAT_VECTOR", "POINT")
    layer.data.foreach_set("vector", np.array(fio, np.float32).ravel())
    return obj


def lamina_de_cabelo(az, el, rumo, comp, larg, peso=0.3, solta=0.03, torce=0.0, afina=0.18, grossa=0.36, semente=0.0):
    """Mecha larga de desenho: caminho bem liso, sem sulcos, da raiz cheia à ponta fina."""
    path = guia(az, el, rumo, comp, peso, solta, passos=22)
    for _ in range(16):
        path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
    return mecha(path, larg, grossa, torce, afina, semente=semente, sulcos=False)


def penteado(mechas, cor, ponta, presa="head"):
    fio = np.concatenate([np.array([d.vector[:] for d in o.data.attributes["fio"].data]) for o in mechas])
    whole = junta(mechas, "cabelo")
    layer = whole.data.attributes.new("fio", "FLOAT_VECTOR", "POINT")
    layer.data.foreach_set("vector", fio.astype(np.float32).ravel())
    return veste(whole, cor, "cabelo", ponta=ponta, presa=presa, max=26000)


def couro(linha, cor, off=0.006):
    """A base do cabelo: `linha(az)` dá a altura (graus) em que ele começa."""
    ok = []
    for p, k in zip(B.verts, CABECA):
        d = p - CENTRO
        ok.append(k and math.degrees(math.atan2(d[2], math.hypot(d[0], d[1]))) > linha(math.degrees(math.atan2(d[0], -d[1]))))
    ear = (np.abs(B.verts[:, 0]) > TAM * 0.262) & (B.verts[:, 2] < CENTRO[2] + 0.02)
    obj = casca(np.array(ok) & ~ear, off, "couro", 1)
    return veste(obj, cor, "cabelo", ponta=cor, presa="head", max=3000)


def barba(cor, ponta, comp=0.135, n=120):
    """Barba cheia em mechas que se cobrem de baixo para cima, e bigode em duas asas."""
    rnd = np.random.default_rng(3)
    out = []
    zl = LABIO[2]
    raiz = []
    for i in range(n * 6):
        x = rnd.uniform(-1, 1) * TAM * 0.27
        z = QUEIXO - 0.045 + rnd.uniform(0, 1) * 0.24
        hit = _ray.ray_cast(Vector((x, CENTRO[1] - 0.9, z)), Vector((0, 1, 0)), 2)
        if hit[0] is None or hit[1].y > 0.45:
            continue
        p, m = np.array(hit[0]), np.array(hit[1])
        dx = abs(p[0]) / LABIO[3]
        if p[2] > zl - 0.026 + max(dx - 0.95, 0) * 0.085 or p[2] > zl + 0.16:
            continue
        if any(np.linalg.norm(p - q) < 0.0195 for q, _ in raiz):
            continue
        raiz.append((p, m))
    for p, m in sorted(raiz, key=lambda r: r[0][2])[:n]:
        dx = abs(p[0]) / LABIO[3]
        down = np.array([-p[0] * 1.2, -0.30, -1.0])
        down = down - m * (down @ m) * 0.75
        down /= np.linalg.norm(down)
        size = comp * rnd.uniform(0.85, 1.15) * np.interp(dx, (0, 1, 2.4), (1.15, 1.0, 0.50))
        ts = np.linspace(0, 1, 10)
        path = p - m * 0.002 + m * (0.014 * np.sin(np.minimum(ts * 1.7, 1.5)))[:, None] + down * (size * ts)[:, None] + np.array([0, 0.018, 0]) * (ts**2)[:, None]
        out.append(mecha(path, 0.0225 * rnd.uniform(0.85, 1.15), 0.30, rnd.normal(0, 0.10), 0.40, semente=rnd.uniform(0, 9), sulcos=False))
    for s in (1, -1):  # bigode
        for k in range(4):
            f = k / 3
            pts = []
            for t in np.linspace(0, 1, 10):
                x = s * (0.004 + f * 0.030 + t * (LABIO[3] * 1.05 - f * 0.018))
                z = zl + 0.021 + 0.007 * (1 - f) - 0.030 * t**1.8 - 0.004 * f
                hit = _ray.ray_cast(Vector((x, CENTRO[1] - 0.9, z)), Vector((0, 1, 0)), 2)
                if hit[0] is None:
                    break
                pts.append(np.array(hit[0]) + np.array(hit[1]) * (0.003 + 0.007 * math.sin(min(t * 2, 1.4))))
            if len(pts) == 10:
                out.append(mecha(np.array(pts), 0.0150, 0.38, 0, 0.45, semente=k + s, sulcos=False))
    whole = penteado(out, cor, ponta)
    whole["max"] = 14000
    return expressa(whole)
