"""O corpo do app numa pose, para a oficina das skins lendárias vestir (`alta/oficina.py`): pontos, juntas e a superfície em volta
de cada parte.

A malha é a CC0 (domínio público) do MakeHuman, já reduzida em `dados/corpo.npz`: pontos, faces, esqueleto e pesos.
"""

import math
from pathlib import Path

import numpy as np

from base import *  # noqa: F403

ALTURA = 1.76  # da malha, em metros, para a cena
SOLA = 0.035
DADOS = np.load(Path(__file__).parent / "dados/corpo.npz")
OSSOS = [str(b) for b in DADOS["bones"]]
OSSO = {b: i for i, b in enumerate(OSSOS)}
ORDEM = []  # cada osso depois do pai dele
while len(ORDEM) < len(OSSOS):
    ORDEM += [i for i, p in enumerate(DADOS["parent"]) if i not in ORDEM and (p < 0 or p in ORDEM)]


# ---------------------------------------------------------------------------
# Corpo e poses
# ---------------------------------------------------------------------------


def turn_to(a, b):
    """A menor rotação que leva a direção `a` a `b`."""
    a, b = np.array(a, float), np.array(b, float)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -0.9999:
        return np.diag([-1.0, -1.0, 1.0])
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def turn_about(axis, degrees):
    return np.array(Matrix.Rotation(math.radians(degrees), 3, Vector(axis)))


def frame(forward, up):
    f = np.array(forward, float) / np.linalg.norm(forward)
    u = np.array(up, float) - f * (np.array(up, float) @ f)
    u /= np.linalg.norm(u)
    return np.stack([f, u, np.cross(f, u)], 1)


def two_bones(start, target, first, second, hint):
    """O cotovelo de um braço que alcança `target`, dobrado para o lado de `hint`."""
    start, target = np.array(start), np.array(target)
    way = target - start
    size = min(np.linalg.norm(way), (first + second) * 0.995)
    way = way / np.linalg.norm(way)
    along = (first**2 - second**2 + size**2) / (2 * size)
    out = math.sqrt(max(first**2 - along**2, 0))
    side = np.array(hint, float) - way * (np.array(hint, float) @ way)
    return start + way * along + side / np.linalg.norm(side) * out, start + way * size


class Pose:
    """O corpo numa pose: pontos, juntas e a superfície em volta de cada parte."""

    def __init__(self, name, fist=True, corpo=""):
        s, self.name = ALTURA, name  # `corpo`: "" é o neutro, onde as peças são modeladas; "_m" e "_f", os do app
        self.rest = DADOS["verts" + corpo].astype(float) * s
        head, tail = DADOS["head" + corpo].astype(float) * s, DADOS["tail" + corpo].astype(float) * s
        self.seated = name in ("esq", "dir")
        world = {}
        j = lambda b: head[OSSO[b]]  # noqa: E731
        d = lambda b: tail[OSSO[b]] - head[OSSO[b]]  # noqa: E731
        self.target = {}
        inner = 1 if name == "esq" else -1
        for tag, side in (("L", 1), ("R", -1)):
            shoulder = j(f"upperarm01.{tag}")
            upper = np.linalg.norm(j(f"lowerarm01.{tag}") - shoulder)
            lower = np.linalg.norm(j(f"wrist.{tag}") - j(f"lowerarm01.{tag}"))
            drop = np.array([-side * 0.012, 0, -0.03])
            if self.seated:
                goal, hint = ((side * 0.80, -0.44, 2.21), (side * 0.3, 0.1, -1)) if side == inner else ((side * 0.17, -0.60, 1.83), (side, 0.3, -0.5))
            elif side == -1:
                goal, hint = (-0.52, -0.48, 1.76), (-1, 0.55, -0.7)
            elif name == "vitoria":
                goal, hint = (0.72, -0.2, 2.92), (1, -0.1, -0.35)
            else:
                goal, hint = (0.46, -0.42, 1.66), (1, 0.6, -0.5)
            elbow, wrist = two_bones(shoulder + drop, goal, upper, lower, hint)
            world[f"upperarm01.{tag}"] = turn_to(j(f"lowerarm01.{tag}") - shoulder, elbow - shoulder - drop)
            world[f"lowerarm01.{tag}"] = turn_to(j(f"wrist.{tag}") - j(f"lowerarm01.{tag}"), wrist - elbow)
            # A mão: os dedos seguem o antebraço, e o polegar fica para cima, para segurar um cabo em pé.
            finger = j(f"finger3-1.{tag}") - j(f"wrist.{tag}")
            across = j(f"finger2-1.{tag}") - j(f"finger5-1.{tag}")
            fore = wrist - elbow
            reach = fore / np.linalg.norm(fore) + np.array([0, -0.55, 0.0]) + (np.array([-side * 0.25, 0, 0]) if not self.seated else 0)
            up = (0, 0.15, 1) if not (name == "vitoria" and side == 1) else (-side * 1.0, -0.2, 0.25)
            if name == "vitoria" and side == 1:
                reach = np.array([0.05, -0.25, 1.0])
            world[f"wrist.{tag}"] = frame(reach, up) @ frame(finger, across).T
            full = world[f"wrist.{tag}"] @ world[f"lowerarm01.{tag}"].T
            axis, angle = Matrix(full.tolist()).to_quaternion().to_axis_angle()
            world[f"lowerarm02.{tag}"] = np.array(Matrix.Rotation(angle * 0.5, 3, axis)) @ world[f"lowerarm01.{tag}"]
            if fist:
                knuckle = np.cross(across, finger)
                knuckle /= np.linalg.norm(knuckle)
                palm = knuckle if (j(f"finger1-3.{tag}") - j(f"wrist.{tag}")) @ knuckle > 0 else -knuckle
                bend = np.cross(finger, palm)
                for f in range(2, 6):
                    total = 0
                    for k, a in enumerate((72, 88, 58), 1):
                        total += a
                        world[f"finger{f}-{k}.{tag}"] = world[f"wrist.{tag}"] @ turn_about(bend, total)
                total = 0
                for k, a in enumerate((10, 34, 40), 1):
                    total += a
                    world[f"finger1-{k}.{tag}"] = world[f"wrist.{tag}"] @ turn_about(np.cross(d(f"finger1-1.{tag}"), palm * 0.9 - across / np.linalg.norm(across) * 0.75), total)
            hip, knee, foot = j(f"upperleg01.{tag}"), j(f"lowerleg01.{tag}"), j(f"foot.{tag}")
            if self.seated:
                world[f"upperleg01.{tag}"] = turn_to(knee - hip, (side * 0.16, -1, 0.0))
                world[f"lowerleg01.{tag}"] = turn_to(foot - knee, (side * 0.02, -0.16, -1))
                world[f"foot.{tag}"] = np.eye(3)
            else:
                lean = 0.062 if side == 1 else 0.012
                world[f"upperleg01.{tag}"] = turn_to(knee - hip, (side * lean, -0.05 if side == -1 else -0.02, -1))
                world[f"lowerleg01.{tag}"] = turn_to(foot - knee, (side * lean * 0.9, 0.05, -1))
                world[f"foot.{tag}"] = turn_about((0, 0, 1), side * 9)
        moved, spin = {}, {}
        for i in ORDEM:
            bone, p = OSSOS[i], DADOS["parent"][i]
            up_ = OSSOS[p] if p >= 0 else None
            spin[bone] = world.get(bone, spin[up_] if up_ else np.eye(3))
            moved[bone] = head[i] if up_ is None else moved[up_] + spin[up_] @ (head[i] - head[p])
        mats = np.array([np.c_[spin[b], moved[b] - spin[b] @ head[i]] for i, b in enumerate(OSSOS)])
        w, k = DADOS["ww"].astype(float), DADOS["wi"]
        blend = (mats[k] * w[..., None, None]).sum(1)
        self.verts = np.einsum("nij,nj->ni", blend[..., :3], self.rest) + blend[..., 3]
        self.lift = SOLA - self.verts[:, 2].min()
        self.verts[:, 2] += self.lift
        self.j = {b: moved[b] + [0, 0, self.lift] for b in OSSOS}
        self.end = {b: moved[b] + spin[b] @ d(b) + [0, 0, self.lift] for b in OSSOS}
        self.spin = spin
        share = lambda *names: (w * np.isin(k, [i for i, b in enumerate(OSSOS) if b.startswith(names)])).sum(1)  # noqa: E731
        self.arm = share("upperarm", "lowerarm", "wrist", "metacarpal", "finger")
        self.hand = share("wrist", "metacarpal", "finger")
        self.leg = share("upperleg", "lowerleg", "foot", "toe")
        self.shin = share("lowerleg", "foot", "toe")
        self.foot = share("foot", "toe")
        self.fore = share("lowerarm")
        self.neck = share("neck", "head")
        self.side = np.sign(self.rest[:, 0])
        self.trunk = self.arm < 0.5
        if self.seated:
            self.trunk &= self.leg < 0.6
        self.palm = {side: self.grip(tag) for tag, side in (("L", 1), ("R", -1))}
        self._hulls = {}
        c, h_ = self.j["neck03"], self.j["head"]
        self.chin = np.array([0, h_[1] + 0.045, c[2] - 0.085])

    def grip(self, tag):
        """O meio do cabo que a mão fechada segura."""
        knuckles = np.mean([self.j[f"finger{f}-2.{tag}"] for f in (2, 3, 4, 5)], 0)
        tips = np.mean([self.end[f"finger{f}-3.{tag}"] for f in (2, 3, 4, 5)], 0)
        return (knuckles + tips) / 2

    def hull(self, mask, z, band=0.035, n=120, center=(0, 0)):
        """Raio da silhueta, sem reentrâncias, em cada direção; 0 é a frente e cresce para a direita."""
        key = (mask, round(z, 3), band, center)
        if key in self._hulls:
            return self._hulls[key]
        chosen = {"tronco": self.trunk, "quadril": self.arm < 0.5, "pescoco": self.neck > 0.3, "perna1": (self.leg > 0.5) & (self.side > 0), "perna-1": (self.leg > 0.5) & (self.side < 0)}[mask]
        spots = self.verts[chosen]
        size = band
        near = spots[np.abs(spots[:, 2] - z) < size]
        while len(near) < 14 and size < 1.2:
            size *= 1.5
            near = spots[np.abs(spots[:, 2] - z) < size]
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        ways = np.c_[np.sin(a), -np.cos(a)]
        far = ((near[:, :2] - center) @ ways.T).max(0)
        c = np.cos(a[:, None] - a[None])
        r = np.where(c > 0.12, far[None] / np.maximum(c, 0.12), 99).min(1)
        for _ in range(2):
            r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
        self._hulls[key] = np.maximum(r, 0.01)
        return self._hulls[key]

    def radius(self, mask, z, angle, center=(0, 0)):
        """O mesmo raio, entre duas alturas vizinhas, para o pano não ter degraus."""
        low = math.floor(z / 0.04) * 0.04
        t = (z - low) / 0.04
        r = self.hull(mask, low, center=center) * (1 - t) + self.hull(mask, low + 0.04, center=center) * t
        turn = np.linspace(0, 2 * math.pi, len(r) + 1)
        return np.interp(np.mod(angle, 2 * math.pi), turn, np.r_[r, r[0]])
