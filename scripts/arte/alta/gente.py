"""Quatro pessoas diferentes a partir da malha livre (CC0) do MakeHuman: ossatura, rosto, físico e expressões.

python scripts/arte/alta/gente.py <makehuman/data> <pasta de saída> [nomes…]
"""

import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
CORPO = dict(np.load(AQUI.parent / "dados/corpo.npz"))
OSSOS = [str(b) for b in CORPO["bones"]]


def par(nome, w):
    """O mesmo ajuste nos dois lados."""
    return {f"{nome.replace('*', 'l')}": w, f"{nome.replace('*', 'r')}": w}


EXPRESSOES = {
    "piscar": {"eye-left-closure": 1.0, "eye-right-closure": 1.0},
    "raiva": {"eyebrows-left-down": 1.0, "eyebrows-right-down": 1.0, "nose-compression": 0.6, "mouth-depression": 0.35, "eye-left-slit": 0.25, "eye-right-slit": 0.25, "nose-left-elevation": 0.4, "nose-right-elevation": 0.4},
    "sorriso": {"mouth-corner-puller": 0.9, "eye-left-slit": 0.15, "eye-right-slit": 0.15, "eyebrows-left-up": 0.2, "eyebrows-right-up": 0.2},
    "grito": {"mouth-open": 0.8, "mouth-upward-retraction": 0.6, "eyebrows-left-down": 1.0, "eyebrows-right-down": 1.0, "nose-compression": 0.7, "eye-left-opened-up": 0.3, "eye-right-opened-up": 0.3},
    "desdem": {"mouth-corner-puller": 0.35, "eyebrows-left-extern-up": 0.8, "eyebrows-right-down": 0.7, "eye-left-slit": 0.35, "eye-right-slit": 0.35, "mouth-elevation": 0.3},
}

GENTE = {
    # Herói: homem maduro, queixo largo, nariz reto e forte, olhos profundos. Ombros de quem carrega um escudo.
    "heroi": {
        "sexo": "male",
        "idade": 0.22,
        "corpo": {"maxmuscle-averageweight": 0.85, "maxmuscle-minweight": 0.15},
        "ajuste": {"torso/torso-vshape-incr": 0.5, "neck/neck-scale-horiz-incr": 0.35, "head/head-square": 0.12, "head/head-rectangular": 0.30, "chin/chin-width-incr": 0.30, "chin/chin-bones-incr": 0.5, "chin/chin-prominent-incr": 0.45, "chin/chin-height-incr": 0.15, "nose/nose-greek-incr": 0.4, "nose/nose-width1-incr": 0.15, "nose/nose-scale-vert-incr": 0.15, "eyebrows/eyebrows-trans-down": 0.45, "eyebrows/eyebrows-trans-forward": 0.5, "eyebrows/eyebrows-angle-down": 0.15, "mouth/mouth-scale-horiz-incr": 0.2, "mouth/mouth-upperlip-volume-decr": 0.4, "forehead/forehead-temple-decr": 0.2, **par("cheek/*-cheek-bones-incr", 0.55), **par("cheek/*-cheek-volume-decr", 0.45), **par("eyes/*-eye-corner2-up", 0.15), **par("eyes/*-eye-height2-incr", 0.5)},
        "olho": 1.26, "cabeca": 1.05, "altura": 1.05, "perna": 1.10, "ombro": 1.06, "humor": {"raiva": 0.16},
    },
    # Vilão: alto, seco, ossos à mostra; rosto comprido, maçãs cavadas, boca larga e fina.
    "vilao": {
        "sexo": "male",
        "idade": 0.45,
        "corpo": {"maxmuscle-minweight": 1.0},
        "ajuste": {"head/head-scale-vert-incr": 0.5, "head/head-scale-horiz-decr": 0.55, "head/head-invertedtriangular": 0.55, "head/head-fat-decr": 0.9, "chin/chin-height-incr": 0.35, "chin/chin-width-decr": 0.45, "chin/chin-prominent-incr": 0.6, "chin/chin-triangle": 0.5, "nose/nose-hump-incr": 0.55, "nose/nose-scale-vert-incr": 0.4, "nose/nose-width2-decr": 0.5, "nose/nose-point-down": 0.45, "eyebrows/eyebrows-trans-down": 0.8, "eyebrows/eyebrows-trans-forward": 0.9, "eyebrows/eyebrows-angle-down": 0.6, "mouth/mouth-scale-horiz-incr": 0.75, "mouth/mouth-upperlip-volume-decr": 0.8, "mouth/mouth-lowerlip-volume-decr": 0.7, "mouth/mouth-angles-down": 0.3, "mouth/mouth-laugh-lines-in": 0.7, **par("cheek/*-cheek-bones-incr", 1.0), **par("cheek/*-cheek-volume-decr", 1.0), **par("cheek/*-cheek-inner-decr", 0.8), **par("eyes/*-eye-push1-in", 0.4), **par("eyes/*-eye-corner2-up", 0.5), **par("ears/*-ear-shape-pointed", 1.0), "torso/torso-scale-vert-incr": 0.25},
        "olho": 1.06, "cabeca": 0.98, "altura": 1.17, "perna": 1.18, "ombro": 1.10, "braco": 1.10, "humor": {"desdem": 0.45, "raiva": 0.25},
    },
    # Lutador: jovem, feições angulosas, olhos grandes e sobrancelha grossa; tronco de atleta à mostra.
    "lutador": {
        "sexo": "male",
        "idade": 0.0,
        "corpo": {"maxmuscle-averageweight": 0.78, "maxmuscle-minweight": 0.50},
        "ajuste": {"torso/torso-vshape-incr": 0.45, "torso/torso-muscle-pectoral-incr": 0.35, "head/head-diamond": 0.18, "head/head-oval": 0.2, "head/head-age-decr": 0.12, "chin/chin-width-decr": 0.25, "chin/chin-triangle": 0.35, "chin/chin-prominent-incr": 0.2, "nose/nose-scale-vert-decr": 0.35, "nose/nose-scale-horiz-decr": 0.3, "nose/nose-point-up": 0.4, "eyebrows/eyebrows-angle-down": 0.35, "eyebrows/eyebrows-trans-down": 0.25, "mouth/mouth-scale-horiz-incr": 0.35, **par("cheek/*-cheek-bones-incr", 0.35), **par("cheek/*-cheek-volume-decr", 0.35), **par("eyes/*-eye-corner2-up", 0.45), **par("eyes/*-eye-height2-incr", 0.7), **par("eyes/*-eye-height1-incr", 0.4)},
        "olho": 1.42, "cabeca": 1.10, "altura": 1.0, "perna": 1.08, "ombro": 1.02, "humor": {"desdem": 0.30, "raiva": 0.20},
    },
    # Agente: mulher atlética, rosto em coração, maçãs altas, olhos puxados e boca cheia.
    "agente": {
        "sexo": "female",
        "idade": 0.0,
        "corpo": {"averagemuscle-averageweight": 0.30, "averagemuscle-minweight": 0.40, "maxmuscle-minweight": 0.30},
        "ajuste": {"head/head-invertedtriangular": 0.40, "head/head-oval": 0.3, "chin/chin-width-decr": 0.40, "chin/chin-triangle": 0.25, "nose/nose-scale-horiz-decr": 0.4, "nose/nose-scale-vert-decr": 0.25, "nose/nose-point-up": 0.25, "nose/nose-width1-decr": 0.3, "mouth/mouth-scale-horiz-decr": 0.12, "mouth/mouth-lowerlip-volume-incr": 0.35, "mouth/mouth-cupidsbow-incr": 0.4, "eyebrows/eyebrows-angle-down": 0.15, **par("cheek/*-cheek-bones-incr", 0.45), **par("cheek/*-cheek-volume-decr", 0.30), **par("eyes/*-eye-corner2-up", 0.7), **par("eyes/*-eye-height2-incr", 0.8), **par("eyes/*-eye-height3-incr", 0.4)},
        "olho": 1.42, "cabeca": 1.09, "altura": 0.97, "perna": 1.13, "ombro": 1.0, "humor": {"desdem": 0.25},
    },
}


class Fonte:
    def __init__(self, pasta):
        self.d = Path(pasta)
        verts, group, self.g = [], None, {}
        for line in open(self.d / "3dobjs/base.obj"):
            if line.startswith("v "):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("g "):
                group = line.split()[1]
            elif line.startswith("f "):
                self.g.setdefault(group, []).append([int(t.split("/")[0]) - 1 for t in line.split()[1:]])
        self.v = np.array(verts)
        rig = json.load(open(self.d / "rigs/default.mhskel"))
        self.juntas, self.ossos = rig["joints"], rig["bones"]
        self.usa = np.unique(np.array(self.g["body"]))

    def alvo(self, nome):
        out = np.zeros_like(self.v)
        for line in open(self.d / "targets" / f"{nome}.target"):
            if line[0] != "#" and line.strip():
                i, *p = line.split()
                out[int(i)] = [float(x) for x in p]
        return out


def suave(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def cria(f, nome):
    q = GENTE[nome]
    s, velho = q["sexo"], q["idade"]
    v = f.v.copy()
    for etnia, w in (("caucasian", 0.5), ("asian", 0.5)):
        v += f.alvo(f"macrodetails/{etnia}-{s}-young") * w * (1 - velho) + f.alvo(f"macrodetails/{etnia}-{s}-old") * w * velho
    for k, w in q["corpo"].items():
        v += f.alvo(f"macrodetails/universal-{s}-young-{k}") * w
    v += f.alvo(f"macrodetails/proportions/{s}-young-averagemuscle-averageweight-idealproportions") * 0.8
    for k, w in q["ajuste"].items():
        if w:
            v += f.alvo(k) * w
    expr = {}
    for k, partes in EXPRESSOES.items():
        expr[k] = sum(f.alvo(f"expression/units/caucasian/{p}") * w for p, w in partes.items())
    for k, w in q["humor"].items():  # a expressão de repouso já é dele
        v += expr[k] * w
    # proporção de anime: pernas longas, olhos maiores
    hip = -0.1
    low = v[:, 1] < hip
    v[low, 1] = hip + (v[low, 1] - hip) * q["perna"]
    olhos = {}
    k = q["olho"]
    for lado, tag in ((1, "l"), (-1, "r")):
        ball = np.unique(np.array(f.g[f"helper-{tag}-eye"]))
        c = v[ball].mean(0)
        r = np.linalg.norm(v[ball] - c, axis=1).max()
        d = (v - c) / np.array([1.25, 1.0, 1.2])
        w = suave(1.0 - (np.linalg.norm(d, axis=1) - r * 1.15) / (r * 1.5))
        w[ball] = 1
        grow = np.array([k, 1 + (k - 1) * 1.15, 1 + (k - 1) * 0.55])
        v = v + (v - c) * (grow - 1) * w[:, None]
        for e in expr.values():
            e += e * (grow - 1) * w[:, None]
        olhos[lado] = (c, r * k)
    c = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1) / 10  # noqa: E731
    pos = {n: v[ix].mean(0) for n, ix in f.juntas.items()}
    body = c(v[f.usa])
    z0 = body[:, 2].min()
    body[:, 2] -= z0
    head = c(np.array([pos[f.ossos[b]["head"]] for b in OSSOS]))
    tail = c(np.array([pos[f.ossos[b]["tail"]] for b in OSSOS]))
    head[:, 2] -= z0
    tail[:, 2] -= z0
    i = OSSOS.index
    # altura: a do corpo do app vezes a dele
    k = CORPO["head_m"][i("neck03")][2] / head[i("neck03")][2] * q["altura"]
    body, head, tail = body * k, head * k, tail * k
    out = {n: c(e[f.usa]) * k for n, e in expr.items()}
    balls = {}
    for lado, (at, r) in olhos.items():
        p = c(at)
        balls[lado] = np.r_[(p - [0, 0, z0]) * k, r / 10 * k]
    extra = {}
    for nome_, grupos in (("cilio", [f"helper-{t}-eyelashes-{n}" for t in "lr" for n in (1, 2)]), ("dente", ["helper-upper-teeth", "helper-lower-teeth"]), ("lingua", ["helper-tongue"])):
        faces = [q_ for g_ in grupos for q_ in f.g[g_]]
        ids = np.unique(np.array(faces))
        at = {a: b for b, a in enumerate(ids)}
        extra[nome_] = (c(v[ids]) - [0, 0, z0]) * k
        extra[nome_ + "_f"] = np.array([[at[a] for a in q_] for q_ in faces])
        for n, e in expr.items():
            extra[f"{nome_}_x_{n}"] = c(e[ids]) * k
    # cabeça um pouco maior ou menor, a partir da nuca
    w = np.zeros(len(body))
    for a in range(4):
        w += CORPO["ww"][:, a] * np.isin(CORPO["wi"][:, a], [i("head"), i("neck03")])
    pivot = head[i("neck03")].copy()
    s = q["cabeca"] - 1
    grow = lambda p: p + (p - pivot) * s  # noqa: E731
    body = body + (body - pivot) * s * w[:, None]
    for n in out:
        out[n] = out[n] * (1 + s * w[:, None])
    for lado in balls:
        balls[lado] = np.r_[grow(balls[lado][:3]), balls[lado][3] * (1 + s)]
    for n in ("cilio", "dente", "lingua"):
        extra[n] = grow(extra[n])
        for m in expr:
            extra[f"{n}_x_{m}"] = extra[f"{n}_x_{m}"] * (1 + s)
    head[i("head")], tail[i("head")] = grow(head[i("head")]), grow(tail[i("head")])
    # ombros mais abertos
    o = q["ombro"]
    arm = np.zeros(len(body))
    side = [n for n in range(len(OSSOS)) if OSSOS[n].startswith(("upperarm", "lowerarm", "wrist", "metacarpal", "finger", "shoulder"))]
    for a in range(4):
        arm += CORPO["ww"][:, a] * np.isin(CORPO["wi"][:, a], side)
    push = abs(head[i("upperarm01.L")][0]) * (o - 1)
    body[:, 0] += np.sign(body[:, 0]) * push * arm
    head[side, 0] += np.sign(head[side, 0]) * push
    tail[side, 0] += np.sign(tail[side, 0]) * push
    return {"verts": body, "head": head, "tail": tail, "olho_e": balls[1], "olho_d": balls[-1], **extra, **{f"x_{n}": e for n, e in out.items()}}


if __name__ == "__main__":
    f = Fonte(sys.argv[1])
    for n in sys.argv[3:] or GENTE:
        p = cria(f, n)
        np.savez_compressed(Path(sys.argv[2]) / f"{n}.npz", **{k: np.asarray(a, np.int32 if k.endswith('_f') else np.float32) for k, a in p.items()})
        print(n, "altura", p["verts"][:, 2].max().round(3), "olho", p["olho_e"].round(3))
