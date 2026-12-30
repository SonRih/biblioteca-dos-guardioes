"""Rosto (peças do app) e cabelo em mechas grandes."""

import json
import struct

from oficina import *  # noqa: F403


def le(path):
    """As malhas de um .glb do app: pontos, faces, cor linear e acabamento."""
    raw = Path(path).read_bytes()
    size = struct.unpack("<I", raw[12:16])[0]
    doc, blob = json.loads(raw[20 : 20 + size]), raw[28 + size :]
    kinds = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32}
    wide = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}

    def read(i):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        t, n = np.dtype(kinds[a["componentType"]]), wide[a["type"]]
        step = v.get("byteStride", t.itemsize * n)
        at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        rows = np.frombuffer(blob, np.uint8, count=step * (a["count"] - 1) + t.itemsize * n, offset=at)
        rows = np.r_[rows, np.zeros(step - t.itemsize * n, np.uint8)].reshape(-1, step)[:, : t.itemsize * n]
        out = np.frombuffer(rows.tobytes(), t).reshape(-1, n).astype(float)
        return out / np.iinfo(t).max if a.get("normalized") else out

    node = doc["nodes"][0]
    parts = []
    for prim in doc["meshes"][0]["primitives"]:
        at = prim["attributes"]
        p = read(at["POSITION"]) * node["scale"][0] + node["translation"]
        n = read(at["NORMAL"])
        z = lambda a: np.c_[a[:, 0], -a[:, 2], a[:, 1]]  # noqa: E731
        parts.append((z(p), read(prim["indices"]).astype(int).reshape(-1, 3), read(at["COLOR_0"]), read(at["_ACABAMENTO"]), z(n), doc["materials"][prim["material"]]["name"]))
    return parts


PECAS = Path("/tmp/kk")
PELE = le(PECAS / "pele.glb")[0]
_alto = PELE[0][PELE[0][:, 2] > B.chin[2] + 0.12]
ALTO, FUNDO = _alto[:, 2].max(), B.chin[2]
CENTRO = np.array([0, (_alto[:, 1].min() + _alto[:, 1].max()) / 2, FUNDO + 0.58 * (ALTO - FUNDO)])
_ray = BVHTree.FromPolygons([tuple(v) for v in PELE[0]], [tuple(f) for f in PELE[1]])


def cranio(az, el):
    """O ponto da cabeça na direção pedida (graus): az 0 é a frente e cresce para a esquerda dela; el 90 é o alto."""
    a, e = math.radians(az), math.radians(el)
    way = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])
    hit = _ray.ray_cast(Vector(CENTRO + way * 1.2), Vector(-way), 1.2)[0]
    return np.array(hit) if hit else CENTRO + way * 0.2, way


def mecha(a, b, largura, solta=0.10, sobe=0.0, meio=None, grossa=0.42, torce=0.0, rente=0.018, n=22, ponta=None):
    """Uma mecha da raiz `a` à ponta `b` (az, el): sai rente ao crânio e se solta até `solta`; `sobe` levanta a ponta."""
    ts = np.linspace(0, 1, n)
    path = []
    for t in ts:
        if meio:
            az = (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * meio[0] + t * t * b[0]
            el = (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * meio[1] + t * t * b[1]
        else:
            az, el = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        if el > 90:
            az, el = az + 180, 180 - el
        p, way = cranio(az, el)
        r = max(np.linalg.norm(p - CENTRO), 0.17)
        path.append(CENTRO + way * (r + rente + solta * t**1.7) + np.array([0, 0, sobe * t**2]))
    path = np.array(path)
    for _ in range(4):
        path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
    if ponta is not None:
        path += np.linspace(0, 1, n)[:, None] ** 2 * np.array(ponta)
    tang = np.gradient(path, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True)
    verts, faces, uv = [], [], []
    m = 10
    ang = np.linspace(0, 2 * math.pi, m, endpoint=False)
    # Lente com quina: chata por dentro, com uma crista por fora.
    for i, (p, t) in enumerate(zip(path, tang)):
        out = p - CENTRO
        out -= t * (out @ t)
        out /= np.linalg.norm(out)
        side = np.cross(t, out)
        k = torce * ts[i]
        side, out = side * math.cos(k) + out * math.sin(k), out * math.cos(k) - side * math.sin(k)
        w = largura * (0.62 + 0.38 * math.sin(min(ts[i] / 0.45, 1) * math.pi / 2)) * (1 - max(ts[i] - 0.38, 0) / 0.62) ** 0.80 + 0.0012
        c, s = np.cos(ang), np.sin(ang)
        high = np.where(s > 0, s**1.5 if False else np.abs(s) ** 1.35, -0.35 * np.abs(s))
        verts += list(p + w * c[:, None] * side + w * grossa * high[:, None] * out)
        uv += [(k_ / m, ts[i]) for k_ in range(m)]
    for i in range(n - 1):
        for k in range(m):
            faces.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    faces.append(tuple(range((n - 1) * m, n * m)))
    obj = objeto(verts, faces, "mecha")
    uv_grade(obj, m, np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))], largura * 2.6)
    layer = obj.data.attributes.new("fio", "FLOAT_VECTOR", "POINT")
    seed = (a[0] * 13.7 + b[1] * 7.1) % 10
    layer.data.foreach_set("vector", np.array([(u, v, seed) for u, v in uv], np.float32).ravel())
    return obj


def cabelo():
    """O corte do herói: topo em chamas para trás, franja partida e lateral curta."""
    rnd = np.random.default_rng(5)
    g = lambda s: float(rnd.normal(0, s))  # noqa: E731
    out = []
    # nuca e lados, de baixo para cima: mechas curtas que se abrem
    for el, count, wide, drop, off in ((-6, 9, 0.050, 32, 0.035), (12, 11, 0.056, 36, 0.05), (30, 12, 0.062, 38, 0.07), (46, 12, 0.066, 38, 0.09)):
        for i in range(count):
            az = 84 + (276 - 84) * i / (count - 1) + g(3)
            back = (180 - az) * 0.14
            out.append(mecha((az, el + g(3)), (az + g(7) + back, el - drop + g(6)), wide + g(0.006), off + abs(g(0.025)), torce=g(0.3)))
    for s in (-1, 1):  # costeletas
        out.append(mecha((s * 70, 20), (s * 64, -30), 0.034, 0.012, meio=(s * 74, -4)))
        out.append(mecha((s * 80, 34), (s * 74, -22), 0.044, 0.026))
        out.append(mecha((s * 58, 50), (s * 68, -6), 0.046, 0.036, meio=(s * 76, 26)))
        out.append(mecha((s * 92, 40), (s * 96, -10), 0.050, 0.055))
    # o topo: penteado para trás e para o lado, com volume e pontas soltas
    for el, count, span, wide, lift, up, back in ((50, 9, 104, 0.060, 0.09, 0.03, 0.05), (62, 9, 100, 0.066, 0.11, 0.055, 0.09), (74, 8, 100, 0.070, 0.12, 0.07, 0.13), (86, 7, 120, 0.070, 0.12, 0.06, 0.15)):
        for i in range(count):
            f = i / (count - 1) * 2 - 1
            az = f * span + g(4)
            reach = 30 + g(6)
            out.append(mecha((az, el - 8), (az + f * 16 + 10 + g(6), el + reach - abs(f) * 34), wide + g(0.007), lift + g(0.025), up * (1 - abs(f) * 0.5) + abs(g(0.02)), ponta=(0.03 + g(0.02), back + g(0.03), 0), torce=g(0.35)))
    # a franja: poucas pontas grandes, com espaço para os olhos
    risca = 18
    for a0, a1, el, w, solta, m in (
        (risca - 6, 9, -6, 0.036, 0.030, (4, 48)),
        (risca - 12, -9, 0, 0.042, 0.040, (-4, 54)),
        (risca - 18, -31, -9, 0.044, 0.045, (-26, 54)),
        (risca - 28, -50, -20, 0.044, 0.040, (-50, 48)),
        (risca + 4, 27, 1, 0.040, 0.040, (30, 52)),
        (risca + 14, 46, -12, 0.042, 0.040, (50, 48)),
        (risca + 24, 62, -26, 0.036, 0.035, (66, 40)),
        (risca - 9, 0, 14, 0.028, 0.065, (-2, 58)),
        (risca + 9, 37, 14, 0.028, 0.065, (36, 56)),
        (risca - 16, -20, 12, 0.030, 0.070, (-18, 60)),
    ):
        out.append(mecha((a0, 72), (a1, el), w, solta, meio=m, rente=0.022, torce=g(0.2)))
    fio = np.concatenate([np.array([d.vector[:] for d in o.data.attributes["fio"].data]) for o in out])
    whole = junta(out, "cabelo")
    layer = whole.data.attributes.new("fio", "FLOAT_VECTOR", "POINT")
    layer.data.foreach_set("vector", fio.astype(np.float32).ravel())
    touca = objeto(PELE[0], PELE[1], "touca")
    tira(touca, lambda p: not (p[2] > FUNDO + 0.06 and acima(p)))
    move(touca, pontos(touca) + normais(touca) * 0.010)
    return whole, touca


def acima(p):
    """Dentro da linha do cabelo."""
    d = np.array(p) - CENTRO
    az = abs(math.degrees(math.atan2(d[0], -d[1])))
    el = math.degrees(math.atan2(d[2], math.hypot(d[0], d[1])))
    return el > np.interp(az, (0, 40, 62, 74, 80, 100, 130, 180), (46, 42, 30, -4, -10, 6, -22, -34))
