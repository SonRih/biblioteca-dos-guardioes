"""python barbas.py [nomes…] — barbas e bigodes, na cor do cabelo e presos ao rosto: acompanham cada expressão."""

import sys

from fios import *  # noqa: F403

D = np.load(ARTE / "corpo.npz")
EXPR = [str(x) for x in D["expressoes"]]
ROSTO = D["rosto_co"]
MOVE = {n: D[f"rosto_x_{n}"] for n in EXPR}
_perto = cKDTree(ROSTO)
_ray = BVHTree.FromPolygons([tuple(p) for p in ROSTO], [tuple(map(int, t)) for t in D["rosto_tri"]])
# a boca: o meio do lábio e a meia largura, medidos onde o rosto se abre quando ela fala
_abre = np.linalg.norm(MOVE["b_gargalhada"], axis=1)
_b = ROSTO[(_abre > np.percentile(_abre, 97)) & (ROSTO[:, 1] < -0.10)]
BOCA = np.array([0, _b[:, 1].min(), float(np.median(_b[:, 2]))])
MEIA = 0.040
BASE = BOCA[2] - QUEIXO  # do lábio ao queixo


def pele(x, z):
    hit = _ray.ray_cast(Vector((x, -1.2, z)), Vector((0, 1, 0)), 3)
    return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (None, None)


def onde(p):
    """Para o lado (1 é o canto da boca) e para baixo (1 é o queixo)."""
    return abs(p[0]) / MEIA, (BOCA[2] - p[2]) / BASE


def bochecha(p, corte=0.0):
    """A linha de cima da barba: sobe do canto da boca até a orelha."""
    dx, dz = onde(p)
    return dz > np.interp(dx, (0, 0.9, 1.3, 2.4, 3.4, 4.2), (0.28, 0.28, 0.05, -0.30, -1.1, -2.4)) + corte


def bigode_(p):
    dx, dz = onde(p)
    return -0.62 < dz < -0.16 + dx * 0.12 and dx < 1.25


def pelos(c, dentro, comp, n, larg=0.0105, rumo=None, seg=5, junto=0.0115, grossa=0.45):
    """Espalha fios onde `dentro(p)` vale. `comp`: tamanho, ou função do ponto."""
    r, feitos = c.rnd, []
    for _ in range(max(n * 16, 9000)):
        lado = r.uniform() < 0.45
        if lado:  # a lateral do rosto quase não se vê de frente: sorteia de lado
            s = r.choice([-1, 1])
            y, z = r.uniform(ROSTO[:, 1].min(), 0.04), r.uniform(QUEIXO - 0.03, BOCA[2] + 0.20)
            hit = _ray.ray_cast(Vector((s * 1.0, y, z)), Vector((-s, 0, 0)), 2)
            p, m = (np.array(hit[0]), np.array(hit[1])) if hit[0] else (None, None)
        else:
            p, m = pele(r.uniform(-1, 1) * TAM * 0.30, r.uniform(QUEIXO - 0.03, BOCA[2] + 0.12))
        if p is None or not dentro(p) or any(np.linalg.norm(p - q) < junto for q, _ in feitos[-900:]):
            continue
        feitos.append((p, m))
        if len(feitos) >= n:
            break
    for p, m in sorted(feitos, key=lambda f: f[0][2]):
        d = np.array(rumo(p) if rumo else (-p[0] * 1.2, -0.25, -1.0), float)
        d = _un(d - m * (d @ m) * 0.75)
        k = (comp(p) if callable(comp) else comp) * r.uniform(0.82, 1.2)
        t = np.linspace(0, 1, 12)[:, None]
        q = p - m * 0.002 + m * min(0.013, k * 0.18) * np.sin(np.minimum(t * 1.7, 1.5)) + d * k * t + np.array([0, 0.018, 0]) * t**2 * min(k / 0.1, 1.5)
        c.tufos.append({"p": refaz(q, 40), "solto": False, "peso": 0.01})
        c.fita(q, larg * r.uniform(0.85, 1.25), grossa, r.normal(0, 0.10), 0.35, 0.05, tufo=len(c.tufos) - 1, escuro=r.uniform(-0.05, 0.15), seg=seg)
    return c


def bigode(c, comp=0.055, n=8, larg=0.0095, cai=0.034, sobe=0.0, alto=0.021):
    """Dois lados que nascem do meio e descem (ou sobem, com `sobe`) até o canto da boca."""
    r = c.rnd
    for s in (1, -1):
        for k in range(n):
            f, pts = k / max(n - 1, 1), []
            for t in np.linspace(0, 1, 14):
                x = s * (0.003 + f * comp * 0.45 + t * (comp - f * comp * 0.30))
                z = BOCA[2] + alto + 0.007 * (1 - f) - cai * t**1.8 + sobe * max(t - 0.55, 0) ** 1.5 - 0.003 * f
                p, m = pele(x, z)
                if p is None:
                    break
                pts.append(p + m * (0.003 + 0.008 * math.sin(min(t * 2, 1.4)) + (0.02 * max(t - 0.6, 0) if sobe else 0)))
            if len(pts) == 14:
                c.tufos.append({"p": refaz(np.array(pts), 40), "solto": False, "peso": 0.01})
                c.fita(np.array(pts), larg, 0.55, 0, 0.45, 0.05, tufo=len(c.tufos) - 1, escuro=r.uniform(-0.05, 0.12), seg=8)
    return c


def nova(s=3, rasgo=0.80):
    return Cabeleira(*TONS, s, rasgo)


def mede(curto, longo_, largo=1.0):
    """Mais comprida no queixo que nas costeletas."""

    def f(p):
        dx, dz = onde(p)
        return longo_ * float(np.interp(dx / largo, (0, 1.2, 2.6, 4), (1, 0.85, curto / longo_, curto / longo_ * 0.8))) * float(np.interp(dz, (-1.5, 0.2, 1), (0.6, 0.8, 1)))

    return f


FEITAS = {
    "bigode": lambda: bigode(nova(), 0.058, 9, 0.0095),
    "bigodao": lambda: bigode(nova(), 0.080, 9, 0.0100, 0.040, 0.20),
    "fino": lambda: bigode(nova(), 0.050, 4, 0.0050, 0.026, alto=0.014),
    "cavanhaque": lambda: bigode(pelos(nova(), lambda p: onde(p)[0] < 1.30 and (onde(p)[1] > 0.30 or (1.02 < onde(p)[0] and onde(p)[1] > -0.25)), 0.050, 110), 0.052, 8),
    "ancora": lambda: bigode(pelos(nova(), lambda p: (onde(p)[0] < 0.30 and onde(p)[1] > 0.28) or (onde(p)[0] < 2.2 and onde(p)[1] > 0.80 - onde(p)[0] * 0.10), 0.036, 100), 0.050, 6, 0.007),
    "mosca": lambda: pelos(nova(), lambda p: onde(p)[0] < 0.42 and 0.26 < onde(p)[1] < 0.85, 0.030, 40, junto=0.006),
    "costeleta": lambda: pelos(nova(), lambda p: onde(p)[0] > 2.6 and bochecha(p, -0.5) and onde(p)[1] < 0.10, 0.034, 220, 0.0085, seg=3, junto=0.007),
    "suicas": lambda: pelos(nova(), lambda p: onde(p)[0] > 1.55 and bochecha(p, -0.2), 0.062, 210, 0.0100, rumo=lambda p: (p[0] * 0.8, -0.5, -0.7)),
    "curta": lambda: bigode(pelos(nova(), bochecha, 0.040, 330, 0.0090, seg=3, junto=0.0095), 0.050, 7, 0.0085),
    "cerrada": lambda: bigode(pelos(nova(), bochecha, mede(0.045, 0.095), 300), 0.054, 8),
    "longa": lambda: bigode(pelos(nova(), bochecha, mede(0.055, 0.260), 280, 0.0125, seg=7), 0.060, 9, 0.0105),
    "lenhador": lambda: bigode(pelos(nova(), bochecha, mede(0.085, 0.160, 1.5), 320, 0.0125, rumo=lambda p: (p[0] * 0.5, -0.30, -1.0), seg=6), 0.062, 10, 0.0110),
}


def trancada():
    from cabelos import Corte  # a trança do cabelo serve aqui

    c = Corte(3, 0.80, beira=None)
    bigode(pelos(c, bochecha, mede(0.050, 0.105), 280, 0.0115), 0.062, 9, 0.0105)
    p, _ = pele(0, QUEIXO + 0.012)
    a = p + [0, -0.010, -0.050]
    c.tranca_(curva([a, a + [0, -0.012, -0.08], a + [0, 0.004, -0.17], a + [0, 0.020, -0.25]], 40), 0.026, solto=False, afina=0.6, ponta=0.05)
    return c


FEITAS["trancada"] = trancada


def grava_barba(nome, c):
    h = c.pronto(1)
    g, n = Glb(), len(h["co"])
    d, i = _perto.query(h["co"], 6)
    w = 1 / (d + 0.004)
    w /= w.sum(1, keepdims=True)
    morfos = {m: yup((MOVE[m][i] * w[..., None]).sum(1)) for m in EXPR}
    morfos = {m: v for m, v in morfos.items() if np.abs(v).max() > 1e-3}
    J4, W4 = np.zeros((n, 4), int), np.zeros((n, 4), int)
    W4[:, 0] = 255
    mat = {"name": "mecha", "doubleSided": True, "extras": {"rasgo": round(float(h["rasgo"]), 3)}, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.5}}
    cor = np.c_[np.sqrt(np.clip(h["cor"], 0, 1)), h["ao"]]
    g.malha(nome, mat, yup(h["co"]), yup(h["no"]), np.c_[h["uv"][:, 0] / 5, np.clip(h["uv"][:, 1], 0, 1)], J4, W4, h["tri"], cor, morfos, {"_FIO": (np.round(yup(h["fio"]) * 127).astype(np.int8), "VEC3", 5120, True)})
    size = g.grava(SAIDA / f"{nome}.glb", {"ossos": ["head"]})
    print("BARBA", nome, len(h["tri"]), "triângulos", round(size / 1e6, 2), "MB", flush=True)


if __name__ == "__main__":
    for n in sys.argv[1:] or FEITAS:
        limpa()
        grava_barba(f"barba-{n}", FEITAS[n]())
